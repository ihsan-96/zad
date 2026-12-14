import { env } from "cloudflare:workers";
import { agentJson, transcribe } from "./ai.ts";
import { extractStall } from "./vision.ts";
import {
	db,
	logEvent,
	productsFor,
	sellerById,
	sellerByPhone,
	randomToken,
	slugify,
	type Order,
	type OrderItem,
	type Product,
	type Seller,
} from "./db.ts";
import { bookCourier, nextPickupDate, runSummary } from "./delivery.ts";

/** Who is talking: a WhatsApp number, or a seller already known from the web chat link. */
export type SellerWho = { phone: string; sellerId?: undefined } | { sellerId: number; phone?: undefined };

export type SellerInput = SellerWho & {
	kind: "text" | "audio" | "image" | "other";
	text?: string;
	audio?: ArrayBuffer;
	image?: ArrayBuffer;
	imageMime?: string;
	caption?: string;
};

interface Action {
	type: "set_shop" | "upsert_product" | "set_stock" | "remove_product" | "confirm_order" | "decline_order";
	product_id?: number | null;
	order_id?: number | null;
	name?: string | null;
	name_en?: string | null;
	town?: string | null;
	about?: string | null;
	name_ar?: string | null;
	unit?: string | null;
	price_aed?: number | null;
	stock?: number | null;
	description?: string | null;
	reason?: string | null;
}

const ACTION_SCHEMA = {
	type: "object",
	properties: {
		actions: {
			type: "array",
			items: {
				type: "object",
				properties: {
					type: {
						type: "string",
						enum: ["set_shop", "upsert_product", "set_stock", "remove_product", "confirm_order", "decline_order"],
					},
					product_id: { type: ["integer", "null"] },
					order_id: { type: ["integer", "null"] },
					name: { type: ["string", "null"] },
					name_en: { type: ["string", "null"] },
					town: { type: ["string", "null"] },
					about: { type: ["string", "null"] },
					name_ar: { type: ["string", "null"] },
					unit: { type: ["string", "null"] },
					price_aed: { type: ["number", "null"] },
					stock: { type: ["number", "null"] },
					description: { type: ["string", "null"] },
					reason: { type: ["string", "null"] },
				},
				required: ["type"],
			},
		},
		reply: { type: "string" },
	},
	required: ["actions", "reply"],
};

async function getOrCreateSeller(phone: string): Promise<Seller> {
	let s = await sellerByPhone(phone);
	if (s && !s.claimed) {
		await db().prepare("UPDATE sellers SET claimed = 1 WHERE id = ?").bind(s.id).run();
		await logEvent("seller_claimed", {}, s.id);
	}
	if (!s) {
		await db().prepare("INSERT INTO sellers (phone, claimed) VALUES (?, 1)").bind(phone).run();
		s = (await sellerByPhone(phone))!;
		await logEvent("seller_joined", {}, s.id);
	}
	return s;
}

async function sellerFor(who: SellerWho): Promise<Seller> {
	if (who.sellerId !== undefined) {
		const s = await sellerById(who.sellerId);
		if (!s) throw new Error("seller not found");
		return s;
	}
	return getOrCreateSeller(who.phone);
}

/**
 * Sign-up from /join. A new number gets a new shop. A number we already know from a stall a visitor added
 * (not yet claimed by anyone) is claimed by the seller. A number that already has an active shop is refused,
 * since we cannot check who is typing it: the seller gets the link on WhatsApp or from a host instead.
 */
export async function signUpSeller(v: { name: string; phone: string; town: string | null; sells: string[] }): Promise<{ key?: string; taken?: boolean }> {
	const existing = await sellerByPhone(v.phone);
	const key = randomToken(16);
	const isAr = /[\u0600-\u06FF]/.test(v.name);
	if (existing) {
		if (existing.claimed) {
			await logEvent("signup_taken", {}, existing.id);
			return { taken: true };
		}
		await db()
			.prepare(
				`UPDATE sellers SET claimed = 1, web_key = ?, wants_after = 'yes', sells = ?, town = COALESCE(?, town),
				 name = COALESCE(name, ?), name_ar = COALESCE(name_ar, ?) WHERE id = ?`,
			)
			.bind(key, v.sells.join(","), v.town, isAr ? null : v.name, isAr ? v.name : null, existing.id)
			.run();
		await logEvent("seller_claimed", { via: "join" }, existing.id);
		return { key };
	}
	const r = await db()
		.prepare(
			"INSERT INTO sellers (phone, name, name_ar, town, claimed, source, web_key, wants_after, sells) VALUES (?, ?, ?, ?, 1, 'join', ?, 'yes', ?) RETURNING id",
		)
		.bind(v.phone, isAr ? null : v.name, isAr ? v.name : null, v.town, key, v.sells.join(","))
		.first<{ id: number }>();
	await db().prepare("UPDATE sellers SET slug = ? WHERE id = ?").bind(await uniqueSlug(v.name, r!.id), r!.id).run();
	await logEvent("seller_joined", { via: "join", sells: v.sells, town: v.town }, r!.id);
	return { key };
}

/** The seller's secret web chat link, made on first request. */
export async function webLink(sellerId: number, baseUrl: string): Promise<string> {
	const s = await sellerById(sellerId);
	let key = s?.web_key;
	if (!key) {
		key = randomToken(16);
		await db().prepare("UPDATE sellers SET web_key = ? WHERE id = ?").bind(key, sellerId).run();
	}
	return `${baseUrl}/seller/shop/${key}`;
}

export async function pendingOrders(sellerId: number) {
	const r = await db()
		.prepare(
			`SELECT o.*, b.emirate AS emirate FROM orders o JOIN buyers b ON b.id = o.buyer_id
			 WHERE o.seller_id = ? AND o.status = 'pending' ORDER BY o.id`,
		)
		.bind(sellerId)
		.all<Order & { emirate: string }>();
	return r.results;
}

function describeState(s: Seller, products: Product[], orders: (Order & { emirate: string })[]): string {
	const prod = products.length
		? products
				.map(
					(p) =>
						`#${p.id} [${p.status}] ${p.name_ar ?? ""} / ${p.name_en ?? ""} · unit: ${p.unit ?? "?"} · price: ${p.price_aed ?? "?"} AED · stock: ${p.stock ?? "?"}${p.photo_key ? " · has photo" : ""}`,
				)
				.join("\n")
		: "(no products yet)";
	const ord = orders.length
		? orders
				.map((o) => {
					const items = (JSON.parse(o.items) as OrderItem[]).map((i) => `${i.qty} × ${i.name}`).join(", ");
					return `Order #${o.id} (code ${o.ref ?? o.id}; say the code, not the number, to the seller): ${items} · ${o.subtotal_aed} AED · to ${o.emirate}`;
				})
				.join("\n")
		: "(none)";
	return `Shop: ${s.name ?? "(no name yet)"} · town: ${s.town ?? "(unknown)"} · status: ${s.status}
Products:
${prod}
Orders waiting for the seller's confirmation:
${ord}`;
}

const SYSTEM = `You are Zad, the shop assistant of a small seller in Al Dhafra (Liwa, Mezaira'a, Madinat Zayed, Ghayathi, Ruwais...). The seller talks to you on WhatsApp, usually by voice note in Gulf Arabic. Visitors who met the seller at Liwa Festival buy from the seller's Zad shop after they go home.

Your job: turn what the seller says into catalogue and order actions, then reply briefly.
Rules:
- Reply in the language the seller used (Gulf Arabic by default). Short, warm, plain. No emojis beyond one at most.
- Only act on what the seller clearly said. Never invent prices, stock or products. If the price or unit of a product is missing, ask for it.
- Sellers are busy and may only forward text or screenshots. Never demand answers; ask at most one short question, only if something essential (like a price) is missing.
- If the shop has no name, use the name the seller mentions or ask once (set_shop). Give name_en as an English transliteration.
- upsert_product: use product_id to update an existing or draft product; leave it null to add a new one. Prices are in AED per unit (e.g. per kg, per box, per jar, per piece). Always fill both name_ar and name_en.
- set_stock with stock 0 means sold out.
- Stock (quantity) is optional. Record it when the seller gives it. If they did not, you may add one short optional line (e.g. "if you like, tell me how many you have"), but never wait for it: the product goes live with just a price.
- confirm_order / decline_order (with order_id) only for orders listed as waiting. Example: one order #4 waiting and the seller says "ok send it" → {"actions":[{"type":"confirm_order","order_id":4}],"reply":"..."}.
- Only, and only when the seller clearly accepts or refuses that order (if several are waiting and the seller is ambiguous, ask which).
- If the seller asks what to do, explain: send products by voice or photo with price, and confirm orders when they arrive.
Return only JSON, no other text. Example: the seller says "the shop is Bait Al Tamr in Mezaira'a, Khlas 35 a kilo, I have 20 kilos" →
{"actions":[{"type":"set_shop","name":"بيت التمر","name_en":"Bait Al Tamr","town":"Mezaira'a"},{"type":"upsert_product","product_id":null,"name_ar":"تمر خلاص","name_en":"Khlas dates","unit":"kg","price_aed":35,"stock":20}],"reply":"تمام، سجلت خلاص 35 درهم للكيلو (20 كيلو)."}
Include one action for every product, price, stock change or order decision in the message.`;

export const lastAgentOutput: { value: unknown } = { value: null };

export async function handleSellerMessage(input: SellerInput, baseUrl: string): Promise<string[]> {
	const seller = await sellerFor(input);
	const replies: string[] = [];
	let text = input.text?.trim() ?? "";
	let draftNote = "";

	if (input.kind === "audio" && input.audio) {
		const t = await transcribe(input.audio);
		text = t.text;
		await logEvent("voice_note", { chars: text.length, language: t.language }, seller.id);
		if (!text) return ["لم أسمع الرسالة بوضوح، ممكن تعيدها؟"];
	}

	if (input.kind === "image" && input.image) {
		const key = `products/${seller.id}/${Date.now()}`;
		await env.MEDIA.put(key, input.image, { metadata: { contentType: input.imageMime ?? "image/jpeg" } });
		const x = await extractStall(input.image, input.imageMime ?? "image/jpeg", input.caption);
		if (!seller.name && (x.stall_name || x.stall_name_ar)) {
			await db()
				.prepare("UPDATE sellers SET name = ?, name_ar = ?, about = COALESCE(about, ?), instagram = COALESCE(instagram, ?), slug = COALESCE(slug, ?) WHERE id = ?")
				.bind(x.stall_name ?? x.stall_name_ar, x.stall_name_ar, x.about, x.instagram, await uniqueSlug(x.stall_name ?? "shop", seller.id), seller.id)
				.run();
		}
		const added: string[] = [];
		for (const [i, p] of x.products.entries()) {
			const status = p.price_aed ? "live" : "draft";
			if (p.price_aed && !p.unit) p.unit = "piece";
			await db()
				.prepare("INSERT INTO products (seller_id, name_ar, name_en, unit, price_aed, description, photo_key, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
				.bind(seller.id, p.name_ar, p.name_en, p.unit, p.price_aed, p.description, x.products.length === 1 || i === 0 ? key : null, status)
				.run();
			added.push(`${p.name_ar ?? p.name_en}${p.price_aed ? ` · ${p.price_aed} درهم` : ""}`);
		}
		await logEvent("image_dump", { products: x.products.length }, seller.id);
		draftNote = added.length
			? `The seller just sent an image (photo or screenshot). These products were read from it and added (draft if price or unit missing): ${added.join("; ")}.`
			: "The seller sent an image but no product could be read from it.";
		text = input.caption?.trim() ?? "";
	}

	if (input.kind === "other") return ["أرسل رسالة صوتية أو نص أو صورة المنتج، وأنا أرتب المتجر."];

	await db()
		.prepare("INSERT INTO messages (seller_id, direction, kind, body) VALUES (?, 'in', ?, ?)")
		.bind(seller.id, input.kind, text || (draftNote ? "[photo]" : ""))
		.run();

	// "link" / "رابط": the seller wants to manage the shop from a browser too.
	if (input.kind === "text" && /^(web|link|web link|website|رابط|الرابط|رابط الموقع|الموقع)[\s.!؟?]*$/i.test(text)) {
		const reply = `هذا رابط محلك على الإنترنت، تقدر تسوي فيه كل شي تسويه هنا في واتساب. لا تشاركه مع أحد:\n${await webLink(seller.id, baseUrl)}`;
		await db().prepare("INSERT INTO messages (seller_id, direction, kind, body) VALUES (?, 'out', 'text', ?)").bind(seller.id, reply).run();
		return [reply];
	}

	const products = await productsFor(seller.id, true);
	const orders = await pendingOrders(seller.id);

	// Most sellers answer an order with one word. Handle that without the model.
	const yes = /^(تمام|اوكي|أوكي|ok|okay|yes|نعم|ايوا|ايوه|زين|مؤكد|موافق|تم|👍|✅)[\s.!،]*$/i;
	const no = /^(لا|no|ما عندي|خلص|مافي|ما في|❌)[\s.!،]*$/i;
	if (input.kind === "text" && orders.length === 1 && (yes.test(text) || no.test(text))) {
		const o = orders[0];
		const reply = yes.test(text)
			? ((await confirmOrder(seller.id, o.id, baseUrl)) ?? "تم.")
			: (await db().prepare("UPDATE orders SET status = 'declined', updated_at = datetime('now') WHERE id = ?").bind(o.id).run(),
				await logEvent("order_declined", { order_id: o.id }, seller.id, o.buyer_id),
				`تمام، اعتذرنا للزبون عن الطلب ${o.ref ?? o.id}.`);
		lastAgentOutput.value = { shortcut: yes.test(text) ? "confirm" : "decline", order_id: o.id };
		await db().prepare("INSERT INTO messages (seller_id, direction, kind, body) VALUES (?, 'out', 'text', ?)").bind(seller.id, reply).run();
		return [reply];
	}
	const result = await agentJson<{ actions: Action[]; reply: string }>(
		[
			{ role: "system", content: SYSTEM },
			{
				role: "user",
				content: `${describeState(seller, products, orders)}
${draftNote}

Seller's message${input.kind === "audio" ? " (transcribed from a voice note)" : ""}: ${text || "(no text, only the photo)"}`,
			},
		],
		ACTION_SCHEMA,
	);
	lastAgentOutput.value = result;

	const notes: string[] = [];
	for (const a of result.actions ?? []) {
		try {
			const n = await applyAction(seller.id, a, products, baseUrl);
			if (n) notes.push(n);
		} catch (e) {
			console.error("action failed", a, e);
		}
	}

	if (input.kind === "audio") replies.push(`🎙️ «${text}»`);
	replies.push([result.reply, ...notes].filter(Boolean).join("\n\n"));

	const golive = await maybeGoLive(seller.id, baseUrl);
	if (golive) replies.push(golive);

	for (const r of replies) {
		await db()
			.prepare("INSERT INTO messages (seller_id, direction, kind, body) VALUES (?, 'out', 'text', ?)")
			.bind(seller.id, r)
			.run();
	}
	return replies;
}

async function applyAction(sellerId: number, a: Action, products: Product[], baseUrl: string): Promise<string | null> {
	const owned = (id?: number | null) => products.find((p) => p.id === id);
	switch (a.type) {
		case "set_shop": {
			const s = await sellerById(sellerId);
			let slug = s?.slug;
			if (!slug && (a.name_en || a.name)) {
				slug = await uniqueSlug(a.name_en || a.name || "shop", sellerId);
			}
			// "name" is the English name, "name_ar" the Arabic one; the agent may give either or both.
			const isAr = (x?: string | null) => /[\u0600-\u06FF]/.test(x ?? "");
			const nameAr = isAr(a.name) ? a.name : isAr(a.name_ar) ? a.name_ar : null;
			const nameEn = a.name_en && !isAr(a.name_en) ? a.name_en : a.name && !isAr(a.name) ? a.name : null;
			await db()
				.prepare(
					"UPDATE sellers SET name = COALESCE(?, name), name_ar = COALESCE(?, name_ar), town = COALESCE(?, town), about = COALESCE(?, about), slug = COALESCE(?, slug) WHERE id = ?",
				)
				.bind(nameEn, nameAr, a.town ?? null, a.about ?? null, slug ?? null, sellerId)
				.run();
			return null;
		}
		case "upsert_product": {
			const existing = owned(a.product_id);
			if (existing) {
				const price = a.price_aed ?? existing.price_aed;
				const unit = a.unit ?? existing.unit ?? (price ? "piece" : null);
				const status = existing.status === "draft" && price && unit ? "live" : existing.status;
				await db()
					.prepare(
						`UPDATE products SET name_ar = COALESCE(?, name_ar), name_en = COALESCE(?, name_en), unit = ?, price_aed = ?,
						 stock = COALESCE(?, stock), description = COALESCE(?, description), status = ?, updated_at = datetime('now') WHERE id = ?`,
					)
					.bind(a.name_ar ?? null, a.name_en ?? null, unit, price, a.stock ?? null, a.description ?? null, status, existing.id)
					.run();
			} else {
				if (a.price_aed && !a.unit) a.unit = "piece";
				const status = a.price_aed ? "live" : "draft";
				await db()
					.prepare(
						"INSERT INTO products (seller_id, name_ar, name_en, unit, price_aed, stock, description, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
					)
					.bind(sellerId, a.name_ar ?? null, a.name_en ?? null, a.unit ?? null, a.price_aed ?? null, a.stock ?? null, a.description ?? null, status)
					.run();
			}
			await logEvent("catalogue_update", { product_id: a.product_id ?? null }, sellerId);
			return null;
		}
		case "set_stock": {
			if (!owned(a.product_id) || a.stock == null) return null;
			await db()
				.prepare("UPDATE products SET stock = ?, status = CASE WHEN ? <= 0 THEN 'sold_out' ELSE 'live' END, updated_at = datetime('now') WHERE id = ?")
				.bind(a.stock, a.stock, a.product_id!)
				.run();
			return null;
		}
		case "remove_product": {
			if (!owned(a.product_id)) return null;
			await db().prepare("UPDATE products SET status = 'removed' WHERE id = ?").bind(a.product_id!).run();
			return null;
		}
		case "confirm_order":
			return confirmOrder(sellerId, a.order_id ?? 0, baseUrl);
		case "decline_order": {
			await declineOrder(sellerId, a.order_id ?? 0, a.reason ?? null, "seller");
			return null;
		}
	}
	return null;
}

export async function confirmOrder(sellerId: number, orderId: number, baseUrl: string): Promise<string | null> {
	const pickup = nextPickupDate();
	const r = await db()
		.prepare(
			"UPDATE orders SET status = 'confirmed', price_confirmed = 1, pickup_date = ?, updated_at = datetime('now') WHERE id = ? AND seller_id = ? AND status = 'pending'",
		)
		.bind(pickup, orderId, sellerId)
		.run();
	if (!r.meta.changes) return null;
	const order = (await db().prepare("SELECT * FROM orders WHERE id = ?").bind(orderId).first<Order>())!;
	// Reduce stock for the confirmed items.
	for (const it of JSON.parse(order.items) as OrderItem[]) {
		await db()
			.prepare(
				"UPDATE products SET stock = CASE WHEN stock IS NULL THEN NULL ELSE MAX(stock - ?, 0) END, status = CASE WHEN stock IS NOT NULL AND stock - ? <= 0 THEN 'sold_out' ELSE status END WHERE id = ?",
			)
			.bind(it.qty, it.qty, it.product_id)
			.run();
	}
	const booking = await bookCourier(orderId);
	await db().prepare("UPDATE orders SET courier_ref = ?, status = 'booked' WHERE id = ?").bind(booking.ref, orderId).run();
	await logEvent("order_confirmed", { order_id: orderId, pickup, courier: booking.mode }, sellerId, order.buyer_id);
	const run = await runSummary(pickup);
	const seller = await sellerById(sellerId);
	const mine = run.find((x) => x.town === seller?.town);
	const together = mine && mine.orders > 1 ? ` (${mine.orders} طلبات من ${seller?.town} في نفس الرحلة)` : "";
	return `✅ الطلب ${order.ref ?? orderId} مؤكد. الاستلام يوم ${pickup}${together}. جهّز الطرد وسيمر المندوب.`;
}

export async function maybeGoLive(sellerId: number, baseUrl: string): Promise<string | null> {
	const s = await sellerById(sellerId);
	if (!s || s.status === "live" || !s.name || !s.slug) return null;
	const live = await db()
		.prepare("SELECT COUNT(*) AS n FROM products WHERE seller_id = ? AND status = 'live'")
		.bind(sellerId)
		.first<{ n: number }>();
	if (!live?.n) return null;
	await db().prepare("UPDATE sellers SET status = 'live' WHERE id = ?").bind(sellerId).run();
	await logEvent("seller_live", {}, sellerId);
	return `🎉 متجرك جاهز: ${baseUrl}/s/${s.slug}
رمز QR للطباعة عند البسطة: ${baseUrl}/seller/qr/${s.slug}
أي زائر يمسح الرمز يقدر يطلب منك بعد ما يرجع بيته.
تبي تدير محلك من المتصفح بعد؟ اكتب «رابط».`;
}

async function uniqueSlug(name: string, sellerId: number): Promise<string> {
	const base = slugify(name) || "shop";
	const taken = await db().prepare("SELECT id FROM sellers WHERE slug = ? AND id != ?").bind(base, sellerId).first();
	return taken ? `${base}-${sellerId}` : base;
}

export async function declineOrder(sellerId: number, orderId: number, reason: string | null, by: "seller" | "host" | "timeout") {
	const status = by === "timeout" ? "expired" : "declined";
	const r = await db()
		.prepare(`UPDATE orders SET status = ?, host_note = COALESCE(?, host_note), updated_at = datetime('now') WHERE id = ? AND seller_id = ? AND status = 'pending'`)
		.bind(status, reason, orderId, sellerId)
		.run();
	if (r.meta.changes) await logEvent(by === "timeout" ? "order_expired" : "order_declined", { order_id: orderId, reason, by }, sellerId);
	return Boolean(r.meta.changes);
}

/** A seller tapped "تأكيد الطلب" or "أعتذر عن الطلب" on the new-order template. Tapping also claims a visitor-added stall. */
export async function handleOrderButton(who: SellerWho, payload: string, baseUrl: string): Promise<string[]> {
	const m = payload.match(/^(confirm|decline):(\d+)$/);
	if (!m) return [];
	const seller = await sellerFor(who);
	const orderId = Number(m[2]);
	const order = await db().prepare("SELECT * FROM orders WHERE id = ? AND seller_id = ?").bind(orderId, seller.id).first<Order>();
	await db()
		.prepare("INSERT INTO messages (seller_id, direction, kind, body) VALUES (?, 'in', 'button', ?)")
		.bind(seller.id, `${m[1]}:${order?.ref ?? orderId}`)
		.run();
	if (!order) return ["ما لقيت هذا الطلب عندك. إذا في مشكلة، رد هنا ومضيف زاد يتواصل معك."];
	if (order.status !== "pending") return [`الطلب ${order.ref ?? orderId} تم التعامل معه من قبل (${order.status}).`];
	if (m[1] === "confirm") {
		const msg = await confirmOrder(seller.id, orderId, baseUrl);
		return [msg ?? "تم.", ...(seller.status === "live" ? [] : ["تقدر ترسل لنا أي وقت صورة أسعارك أو رسالة صوتية، ونحدّث محلك."])];
	}
	await declineOrder(seller.id, orderId, "seller tapped decline", "seller");
	return ["ولا يهمك، بلغنا الزبون."];
}

/** Host outcomes from the console call queue. */
export async function hostConfirm(orderId: number, finalSubtotal: number | null, note: string | null, baseUrl: string) {
	const o = await db().prepare("SELECT * FROM orders WHERE id = ?").bind(orderId).first<Order>();
	if (!o || o.status !== "pending") return;
	if (finalSubtotal !== null && Number.isFinite(finalSubtotal) && finalSubtotal >= 0) {
		await db().prepare("UPDATE orders SET subtotal_aed = ? WHERE id = ?").bind(finalSubtotal, orderId).run();
	}
	await confirmOrder(o.seller_id, orderId, baseUrl);
	await db().prepare("UPDATE orders SET host_note = ? WHERE id = ?").bind(note, orderId).run();
	await logEvent("host_confirmed", { order_id: orderId, price_changed: finalSubtotal !== null && finalSubtotal !== o.subtotal_aed }, o.seller_id, o.buyer_id);
}

export async function hostNoAnswer(orderId: number, note: string | null) {
	const o = await db().prepare("SELECT * FROM orders WHERE id = ?").bind(orderId).first<Order>();
	if (!o || o.status !== "pending") return;
	await db()
		.prepare("UPDATE orders SET host_attempts = host_attempts + 1, host_note = COALESCE(?, host_note), updated_at = datetime('now') WHERE id = ?")
		.bind(note, orderId)
		.run();
	await logEvent("host_no_answer", { order_id: orderId, attempt: (o.host_attempts ?? 0) + 1 }, o.seller_id, o.buyer_id);
}

/** Orders nobody confirmed within 24 hours are closed, so the buyer is not left waiting. Runs from the cron trigger. */
export async function expireStaleOrders(): Promise<number> {
	const stale = (
		await db()
			.prepare("SELECT id, seller_id FROM orders WHERE status = 'pending' AND created_at < datetime('now', '-24 hours')")
			.all<{ id: number; seller_id: number }>()
	).results;
	for (const o of stale) await declineOrder(o.seller_id, o.id, "no answer within 24 hours", "timeout");
	return stale.length;
}
