import { env } from "cloudflare:workers";
import { agentJson } from "./ai.ts";
import {
	db,
	logEvent,
	normalisePhone,
	orderRef,
	randomToken,
	sellerBySlug,
	sellerByPhone,
	slugify,
	type Buyer,
	type OrderItem,
	type Product,
	type Seller,
} from "./db.ts";
import { arabicDay, deliveryFeeAed, nextPickupDate } from "./delivery.ts";
import { t } from "./i18n.ts";
import { extractStall } from "./vision.ts";
import { sendTemplate, sendText } from "./whatsapp.ts";

/** All stalls that visitors can find, with their products, in one compact text block. */
async function indexText(): Promise<{ text: string; stalls: Seller[] }> {
	const stalls = (
		await db().prepare("SELECT * FROM sellers WHERE status IN ('live','listed') ORDER BY id").all<Seller>()
	).results;
	const products = (
		await db().prepare("SELECT * FROM products WHERE status IN ('live','draft','sold_out') ORDER BY seller_id, id").all<Product>()
	).results;
	const lines = stalls.map((s) => {
		const ps = products
			.filter((p) => p.seller_id === s.id)
			.map((p) => `${p.name_en ?? ""}${p.name_ar ? ` (${p.name_ar})` : ""}${p.price_aed ? ` ${p.price_aed} AED${p.unit ? "/" + p.unit : ""}` : ""}${p.status === "sold_out" ? " [sold out]" : ""}`)
			.join("; ");
		return `[${s.id}] ${s.name ?? s.name_ar ?? "Unnamed stall"}${s.name_ar && s.name ? ` / ${s.name_ar}` : ""} · zone: ${s.zone ?? "?"} · town: ${s.town ?? "?"} · ${s.about ?? ""} · sells: ${ps || "unknown"}`;
	});
	return { text: lines.join("\n"), stalls };
}

const ASK_SCHEMA = {
	type: "object",
	properties: {
		answer: { type: "string" },
		stall_ids: { type: "array", items: { type: "integer" } },
	},
	required: ["answer", "stall_ids"],
};

/** The model drifts to English on Urdu and Malayalam questions unless told the language by name. */
function replyLanguage(q: string): string {
	if (/[\u0D00-\u0D7F]/.test(q)) return "Malayalam. Dates are ഈന്തപ്പഴം (Khlas and Sukkari are kinds of ഈന്തപ്പഴം), honey is തേൻ";
	if (/[\u0900-\u097F]/.test(q)) return "Hindi";
	if (/[\u0600-\u06FF]/.test(q)) return /[ٹڈڑںےۓہھگک]/.test(q) ? "Urdu. Dates are کھجور, honey is شہد, a jar is جار" : "Arabic (Gulf dialect is fine). A jar is علبة";
	return "English";
}

export async function ask(question: string): Promise<{ answer: string; stalls: Seller[] }> {
	const { text, stalls } = await indexText();
	const res = await agentJson<{ answer: string; stall_ids: number[] }>(
		[
			{
				role: "system",
				content: `You help visitors of Liwa International Festival (Tal Moreeb, Al Dhafra, 11 Dec 2026 – 2 Jan 2027) and people who visited it find local stalls and sellers, and buy from them again after going home.
Answer from the stall index only. Never invent stalls, prices or locations. If nothing matches, say plainly that no listed stall has it yet and suggest adding a stall by photo; never claim that other or "several" stalls have it.
Match by meaning across languages before deciding nothing matches: first work out in English what the visitor wants. Glossary: Khlas, Sukkari, Fard, Khenaizi, Barhi, Medjool and "تمر/rutab" are all dates (खजूर, کھجور, ഈന്തപ്പഴം); Sidr and Samr are honey (शहद, شہد, തേൻ); oud chips, bakhoor and dukhoon are incense (अगरबत्ती/ऊद, عود, ഊദ്/കുന്തിരിക്കം); Sadu is hand-woven Bedouin textile.
Keep product names as the stall lists them (e.g. "Khlas"), do not translate them into new words.
Reply in ${replyLanguage(question)}. Reply only in that language, in 1–3 short, friendly sentences that name the stall and its price. Mention the zone or town only when known; never write '?' or 'unknown'. and list the matching stall ids (best first, at most 6).
Return only JSON, no other text: {"answer": "...", "stall_ids": [3, 7]}
Stall index (id, name, zone in the festival, town, description, products):
${text || "(empty — no stalls yet)"}`,
			},
			{ role: "user", content: question.slice(0, 500) },
		],
		ASK_SCHEMA,
		500,
	);
	await logEvent("search", { q: question.slice(0, 200), hits: res.stall_ids?.length ?? 0 });
	const picked = (res.stall_ids ?? []).map((id) => stalls.find((s) => s.id === id)).filter(Boolean) as Seller[];
	return { answer: res.answer, stalls: picked };
}

/** A visitor (or Zad host, or the seller) photographs a stall, board or screenshot. */
export async function spot(image: ArrayBuffer, mime: string, note: string | undefined, zone: string | undefined) {
	const x = await extractStall(image, mime, note);
	const phone = normalisePhone(x.phone);
	let stall: Seller | null = phone ? await sellerByPhone(phone) : null;
	if (!stall && x.stall_name) {
		stall = await db()
			.prepare("SELECT * FROM sellers WHERE lower(name) = lower(?) OR (name_ar IS NOT NULL AND name_ar = ?)")
			.bind(x.stall_name, x.stall_name_ar ?? "")
			.first<Seller>();
	}
	if (!stall) {
		const name = x.stall_name ?? x.stall_name_ar ?? (note?.slice(0, 60) || "Stall at Liwa Festival");
		const r = await db()
			.prepare(
				"INSERT INTO sellers (phone, name, name_ar, zone, instagram, about, source, status) VALUES (?, ?, ?, ?, ?, ?, 'visitor', 'listed') RETURNING id",
			)
			.bind(phone, name, x.stall_name_ar, zone ?? null, x.instagram, x.about)
			.first<{ id: number }>();
		await db().prepare("UPDATE sellers SET slug = ? WHERE id = ?").bind(`${slugify(name)}-${r!.id}`, r!.id).run();
		stall = (await db().prepare("SELECT * FROM sellers WHERE id = ?").bind(r!.id).first<Seller>())!;
	} else {
		await db()
			.prepare("UPDATE sellers SET zone = COALESCE(zone, ?), instagram = COALESCE(instagram, ?), about = COALESCE(about, ?), phone = COALESCE(phone, ?) WHERE id = ?")
			.bind(zone ?? null, x.instagram, x.about, phone, stall.id)
			.run();
	}
	const key = `spots/${stall.id}/${Date.now()}`;
	await env.MEDIA.put(key, image, { metadata: { contentType: mime } });
	const existing = (await db().prepare("SELECT lower(name_en) AS n FROM products WHERE seller_id = ?").bind(stall.id).all<{ n: string }>()).results.map((r) => r.n);
	let added = 0;
	for (const [i, p] of x.products.entries()) {
		if (existing.includes(p.name_en.toLowerCase())) {
			if (p.price_aed)
				await db()
					.prepare("UPDATE products SET price_aed = ?, unit = COALESCE(?, unit), updated_at = datetime('now') WHERE seller_id = ? AND lower(name_en) = lower(?)")
					.bind(p.price_aed, p.unit, stall.id, p.name_en)
					.run();
			continue;
		}
		await db()
			.prepare("INSERT INTO products (seller_id, name_ar, name_en, unit, price_aed, description, photo_key, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
			.bind(stall.id, p.name_ar, p.name_en, p.unit, p.price_aed, p.description, i === 0 ? key : null, p.price_aed ? "live" : "draft")
			.run();
		added++;
	}
	if (!added && !x.products.length) {
		await db().prepare("UPDATE sellers SET about = COALESCE(about, ?) WHERE id = ?").bind(note ?? null, stall.id).run();
	}
	await db().prepare("INSERT INTO events (kind, seller_id, data) VALUES ('spot', ?, ?)").bind(stall.id, JSON.stringify({ added, photo: key })).run();
	return { stall: (await db().prepare("SELECT * FROM sellers WHERE id = ?").bind(stall.id).first<Seller>())!, added, read: x };
}

export async function getOrCreateBuyer(token?: string | null): Promise<Buyer> {
	if (token) {
		const b = await db().prepare("SELECT * FROM buyers WHERE token = ?").bind(token).first<Buyer>();
		if (b) return b;
	}
	const t = randomToken();
	await db().prepare("INSERT INTO buyers (token) VALUES (?)").bind(t).run();
	return (await db().prepare("SELECT * FROM buyers WHERE token = ?").bind(t).first<Buyer>())!;
}

export async function saveStall(token: string | null, slug: string) {
	const buyer = await getOrCreateBuyer(token);
	const stall = await sellerBySlug(slug);
	if (!stall) return { buyer, saved: false };
	await db()
		.prepare("INSERT INTO events (kind, seller_id, buyer_id, data) VALUES ('save', ?, ?, '{}')")
		.bind(stall.id, buyer.id)
		.run();
	return { buyer, saved: true };
}

export async function savedStalls(buyerId: number) {
	const r = await db()
		.prepare(
			`SELECT DISTINCT s.* FROM events e JOIN sellers s ON s.id = e.seller_id
			 WHERE e.buyer_id = ? AND e.kind IN ('save','order_placed') ORDER BY e.id DESC`,
		)
		.bind(buyerId)
		.all<Seller>();
	return r.results;
}

export interface OrderRequest {
	token?: string | null;
	slug: string;
	items: { product_id: number; qty: number }[];
	note?: string;
	name: string;
	phone: string;
	emirate: string;
	address: string;
	consent_updates?: boolean;
}

export async function placeOrder(req: OrderRequest, baseUrl: string) {
	const stall = await sellerBySlug(req.slug);
	if (!stall) throw new Error(t("nf.stall"));
	if (!req.name || !req.phone || !req.emirate || !req.address) throw new Error(t("err.fields"));
	const products = (
		await db().prepare("SELECT * FROM products WHERE seller_id = ?").bind(stall.id).all<Product>()
	).results;
	const items: OrderItem[] = [];
	for (const it of req.items ?? []) {
		const p = products.find((x) => x.id === Number(it.product_id));
		const qty = Math.max(0, Math.min(99, Number(it.qty) || 0));
		if (!p || !qty) continue;
		items.push({ product_id: p.id, name: p.name_ar ?? p.name_en ?? "item", qty, unit: p.unit, price_aed: p.price_aed ?? 0 });
	}
	if (!items.length && !req.note?.trim()) throw new Error(t("co.needItem"));
	const buyer = await getOrCreateBuyer(req.token);
	await db()
		.prepare("UPDATE buyers SET name = ?, phone = ?, emirate = ?, address = ?, consent_updates = ? WHERE id = ?")
		.bind(req.name.slice(0, 80), normalisePhone(req.phone) ?? req.phone.slice(0, 20), req.emirate, req.address.slice(0, 300), req.consent_updates ? 1 : 0, buyer.id)
		.run();
	const subtotal = items.reduce((a, i) => a + i.qty * i.price_aed, 0);
	const fee = deliveryFeeAed();
	const allItems = req.note?.trim()
		? [...items, { product_id: 0, name: `ملاحظة: ${req.note.trim().slice(0, 300)}`, qty: 1, unit: null, price_aed: 0 }]
		: items;
	const r = await db()
		.prepare(
			"INSERT INTO orders (seller_id, buyer_id, items, subtotal_aed, delivery_fee_aed, fee_payer, status, source, ref) VALUES (?, ?, ?, ?, ?, ?, 'pending', 'web', ?) RETURNING id, ref",
		)
		.bind(stall.id, buyer.id, JSON.stringify(allItems), subtotal, fee, stall.fee_payer || "buyer", orderRef())
		.first<{ id: number; ref: string }>();
	const orderId = r!.id;
	const ref = r!.ref;
	await logEvent("order_placed", { order_id: orderId, subtotal, items: items.length }, stall.id, buyer.id);

	const via = await notifySellerOfOrder(stall, orderId, ref, allItems, subtotal, req.emirate);
	const notified = via !== null;
	await db().prepare("UPDATE orders SET notified_via = ? WHERE id = ?").bind(via ?? "host", orderId).run();
	await logEvent(notified ? "seller_notified" : "host_call_needed", { order_id: orderId, via }, stall.id, buyer.id);
	return { orderId, ref, buyer, subtotal, fee, notified, link: `${baseUrl}/o/${ref}` };
}

/**
 * Tells the seller about a new order. WhatsApp only allows free text within 24 hours of the seller's last message;
 * outside that window (always, for a stall a visitor added) it needs the approved "zad_new_order" template, whose
 * buttons come back as "confirm:<id>" / "decline:<id>". Returns how the seller was reached, or null if a host must call.
 */
export async function notifySellerOfOrder(
	stall: Seller,
	orderId: number,
	ref: string,
	items: OrderItem[],
	subtotal: number,
	emirate: string,
): Promise<"text" | "template" | null> {
	if (!stall.phone) return null;
	const lines = items.map((i) => `${i.qty} × ${i.name}${i.price_aed ? ` (${i.price_aed} درهم)` : ""}`);
	const pickup = arabicDay(nextPickupDate());
	emirate = EMIRATE_AR[emirate] ?? emirate;
	const recent = await db()
		.prepare("SELECT 1 FROM messages WHERE seller_id = ? AND direction = 'in' AND created_at > datetime('now', '-23 hours') LIMIT 1")
		.bind(stall.id)
		.first();
	if (recent) {
		const ok = await sendText(
			stall.phone,
			`🛍️ طلب جديد ${ref} من زبون في ${emirate}:\n${lines.map((l) => "• " + l).join("\n")}\nالمجموع ${subtotal} درهم حسب الأسعار المسجلة. المندوب يمر عليك يوم ${pickup}.\nرد بـ «تمام» للتأكيد أو «لا» للاعتذار.`,
		);
		if (ok) return "text";
	}
	const ok = await sendTemplate(
		stall.phone,
		"zad_new_order",
		"ar",
		[ref, stall.name_ar ?? stall.name ?? "محلك", emirate, lines.join("، "), String(subtotal), pickup],
		[`confirm:${orderId}`, `decline:${orderId}`],
	);
	return ok ? "template" : null;
}

/** Sellers read order messages in Arabic. */
const EMIRATE_AR: Record<string, string> = {
	"Abu Dhabi": "أبوظبي",
	"Al Dhafra": "الظفرة",
	"Al Ain": "العين",
	Dubai: "دبي",
	Sharjah: "الشارقة",
	Ajman: "عجمان",
	"Umm Al Quwain": "أم القيوين",
	"Ras Al Khaimah": "رأس الخيمة",
	Fujairah: "الفجيرة",
};
