import { env } from "cloudflare:workers";
import qrcode from "qrcode-generator";
import { cleanText, db, ensureSchema, logEvent, normalisePhone, productsFor, sellerBySlug, sellerByWebKey, type Order, type OrderItem, type Product, type Seller } from "./db.ts";
import { EMIRATES, consolePage, signInHelpPanel, homePage, mePage, notFoundPage, orderPage, qrPage, sellerHomePage, stallCard, stallPage } from "./pages.ts";
import { whatsappConfigured } from "./whatsapp.ts";
import {
	declineOrder,
	expireStaleOrders,
	handleOrderButton,
	handleSellerMessage,
	hostConfirm,
	hostNoAnswer,
	lastAgentOutput,
	maybeGoLive,
	signUpSeller,
} from "./seller.ts";
import { shopAccountPage, shopAddPage, shopHomePage, shopMessagesPage, shopOrdersPage, shopQrPage, UNITS, type ChatMessage } from "./sellerApp.ts";
import { currentSeller, endSellerSession, sellerSignIn, setSellerPin, startSellerSession, useLinkKey } from "./sellerAuth.ts";
import { joinLaterPage, joinPage, joinShopPage, LATER_REASONS, loginHelpPage, sellerLoginPage, SELLS, TOWNS } from "./join.ts";
import { readFreeText, signInHelp } from "./signin.ts";
import { fillAllNames, fillNames } from "./names.ts";
import { accountExists, anonymousBuyer, currentBuyer, endSession, savedIds, signedIn, signInOrUp, startSession, toggleSaved, withAnon, type Account } from "./account.ts";
import { itemNameMap, accountScreen, checkoutScreen, findScreen, orderScreen, ordersScreen, savedScreen, signinScreen, spotForm, stallScreen } from "./visitorUi.ts";
import { esc } from "./ui.ts";
import { feedbackPage, feedbackPanel, recentFeedback, saveFeedback } from "./feedback.ts";
import { lastReaderError } from "./vision.ts";
import { lang, langCookie, pickLang, t, withLang, type Lang } from "./i18n.ts";
import { pickTheme, themeCookie } from "./theme.ts";
import { ask, getOrCreateBuyer, placeOrder, savedStalls, saveStall, spot, UnreadablePhoto, UnsafeContent } from "./visitor.ts";
import { downloadMedia, parseWebhook, sendText } from "./whatsapp.ts";
import { allowInbound, cleanPrice, cleanPublic, unsafePublic, verifyMetaSignature } from "./guard.ts";

const html = (body: string, status = 200) =>
	new Response(body, { status, headers: { "content-type": "text/html; charset=utf-8" } });
const json = (data: unknown, status = 200) =>
	new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json" } });
const MAX_UPLOAD = 8 * 1024 * 1024; // KV values can be up to 25 MB

/** This phone remembers the seller's shop for a year, so /seller/shop and /join find it again. */
function withSellerCookie(res: Response, key: string) {
	const r = new Response(res.body, res);
	r.headers.append("set-cookie", `zad_seller=${key}; Path=/; Max-Age=31536000; HttpOnly; Secure; SameSite=Lax`);
	return r;
}

/** This browser remembers the buyer's orders and saved stalls, so "My orders" works without the private link. */
function withBuyerCookie(res: Response, token: string) {
	const r = new Response(res.body, res);
	r.headers.append("set-cookie", `zad_buyer=${token}; Path=/; Max-Age=31536000; HttpOnly; Secure; SameSite=Lax`);
	return r;
}

function isAdmin(url: URL) {
	return Boolean(env.ADMIN_KEY) && url.searchParams.get("key") === env.ADMIN_KEY;
}

async function firstPhoto(sellerId: number): Promise<string | null> {
	const p = await db()
		.prepare("SELECT photo_key FROM products WHERE seller_id = ? AND photo_key IS NOT NULL ORDER BY id LIMIT 1")
		.bind(sellerId)
		.first<{ photo_key: string }>();
	if (p) return p.photo_key;
	const e = await db()
		.prepare("SELECT json_extract(data, '$.photo') AS k FROM events WHERE kind = 'spot' AND seller_id = ? ORDER BY id LIMIT 1")
		.bind(sellerId)
		.first<{ k: string | null }>();
	return e?.k ?? null;
}

async function route(req: Request, ctx: ExecutionContext): Promise<Response> {
	const url = new URL(req.url);
	const base = url.origin;
	const path = url.pathname;
	const m = (re: RegExp) => path.match(re);

	// Forms and APIs only accept posts from this site (the WhatsApp webhook comes from Meta's servers without an Origin).
	if (req.method === "POST" && path !== "/seller/whatsapp") {
		const origin = req.headers.get("origin");
		if (origin && origin !== url.origin) return new Response("forbidden", { status: 403 });
	}

	// ---- WhatsApp webhook (seller channel) ----
	if (path === "/seller/whatsapp" && req.method === "GET") {
		const ok =
			url.searchParams.get("hub.mode") === "subscribe" && url.searchParams.get("hub.verify_token") === env.WA_VERIFY_TOKEN;
		return ok ? new Response(url.searchParams.get("hub.challenge") ?? "") : new Response("forbidden", { status: 403 });
	}
	if (path === "/seller/whatsapp" && req.method === "POST") {
		// Only Meta can post here: the body must carry Meta's signature, made with the app secret.
		const raw = await req.text();
		const secret = env.WA_APP_SECRET && env.WA_APP_SECRET !== "none" ? env.WA_APP_SECRET : null;
		if (secret && !(await verifyMetaSignature(raw, req.headers.get("x-hub-signature-256"), secret))) {
			ctx.waitUntil(logEvent("webhook_rejected", { reason: "bad signature" }));
			return new Response("forbidden", { status: 403 });
		}
		if (!secret) console.warn("WA_APP_SECRET is not set: WhatsApp webhook signatures are not checked");
		let payload: unknown = null;
		try {
			payload = JSON.parse(raw);
		} catch {}
		const msgs = parseWebhook(payload);
		// Reply after acknowledging, so WhatsApp does not retry.
		ctx.waitUntil(
			(async () => {
				for (const msg of msgs) {
					try {
						if (msg.id) {
							const fresh = await db().prepare("INSERT OR IGNORE INTO wa_seen (id) VALUES (?)").bind(msg.id).run();
							if (!fresh.meta.changes) continue; // a retry of a message already handled
						}
						const gate = await allowInbound(msg.from);
						if (!gate.ok) {
							if (gate.notice)
								await sendText(
									msg.from,
									"وصلتنا رسائل كثيرة من هذا الرقم، بنرد عليك بعد شوي.\nWe've had a lot of messages from this number. We'll reply again a bit later.",
								);
							continue;
						}
						let audio: ArrayBuffer | undefined, image: ArrayBuffer | undefined, imageMime: string | undefined;
						if (msg.mediaId && msg.kind === "audio") audio = (await downloadMedia(msg.mediaId)).bytes;
						if (msg.mediaId && msg.kind === "image") {
							const d = await downloadMedia(msg.mediaId);
							image = d.bytes;
							imageMime = d.mime;
						}
						const replies = msg.payload
							? await handleOrderButton({ phone: msg.from }, msg.payload, base)
							: await handleSellerMessage(
									{ phone: msg.from, kind: msg.kind, text: msg.text, audio, image, imageMime, caption: msg.caption },
									base,
								);
						let delivered = true;
						for (const r of replies) delivered = (await sendText(msg.from, r)) && delivered;
						// Meta's test number can't answer phones outside its list: put the sender in the hosts' call list instead of dropping them.
						if (!delivered) {
							const seen = await db()
								.prepare("SELECT 1 FROM events WHERE kind = 'wa_unreachable' AND json_extract(data, '$.phone') = ? AND created_at > datetime('now', '-1 day')")
								.bind(msg.from)
								.first();
							if (!seen) await logEvent("wa_unreachable", { phone: msg.from });
						}
						const who = await db().prepare("SELECT id FROM sellers WHERE phone = ?").bind(msg.from).first<{ id: number }>();
						if (who) await fillNames(who.id);
					} catch (e) {
						console.error("seller message failed", e);
						await logEvent("handler_error", { phone: msg.from, kind: msg.kind, error: String((e as Error)?.message ?? e).slice(0, 300) }).catch(() => undefined);
						await sendText(msg.from, "عذراً، صار خطأ. حاول مرة ثانية بعد شوي.\nSorry, something went wrong. Please try again in a moment.");
					}
				}
			})(),
		);
		return new Response("ok");
	}

	// ---- Visitor app ----
	const buyer = await currentBuyer(req);
	/** Live stalls with a photo and their products, for lists. */
	const withProducts = async (stalls: Seller[]) => {
		if (!stalls.length) return [];
		const ids = stalls.map((x) => x.id);
		const prods = (
			await db()
				.prepare(`SELECT * FROM products WHERE status IN ('live','sold_out') AND seller_id IN (${ids.map(() => "?").join(",")}) ORDER BY id`)
				.bind(...ids)
				.all<Product>()
		).results;
		return Promise.all(stalls.map(async (x) => ({ s: x, photo: await firstPhoto(x.id), products: prods.filter((p) => p.seller_id === x.id) })));
	};
	if (path === "/" && req.method === "GET") {
		const stalls = (
			await db().prepare("SELECT * FROM sellers WHERE status IN ('live','listed') AND COALESCE(source, '') != 'test' ORDER BY claimed DESC, id DESC LIMIT 200").all<Seller>()
		).results;
		return html(findScreen({ buyer, stalls: await withProducts(stalls), saved: await savedIds(buyer?.id), spotForm: spotForm() }));
	}

	if (path === "/api/ask" && req.method === "POST") {
		const { q } = (await req.json().catch(() => ({}))) as { q?: string };
		if (!q?.trim()) return json({ error: t("err.ask") }, 400);
		const r = await ask(q);
		return json({ answer: r.answer, slugs: r.stalls.map((x) => x.slug) });
	}

	if (path === "/api/spot" && req.method === "POST") {
		const fd = await req.formData();
		const file = fd.get("photo") as unknown as File | null;
		if (!file || typeof file === "string" || !file.size) return json({ error: t("err.photo") }, 400);
		if (file.size > MAX_UPLOAD) return json({ error: t("err.photoBig") }, 400);
		const r = await spot(await file.arrayBuffer(), file.type || "image/jpeg", String(fd.get("note") ?? "") || undefined, String(fd.get("zone") ?? "") || undefined).catch((e) => {
			if (e instanceof UnsafeContent || e instanceof UnreadablePhoto) return e;
			throw e;
		});
		if (r instanceof UnsafeContent) return json({ error: t("err.photoUnsafe") }, 400);
		if (r instanceof UnreadablePhoto) return json({ error: t("err.photoUnreadable") }, 400);
		ctx.waitUntil(fillNames(r.stall.id));
		return json({ slug: r.stall.slug, name: r.stall.name, added: r.added, ...(isAdmin(url) ? { read: r.read, readerError: lastReaderError.value } : {}) });
	}

	let mm = m(/^\/seller\/qr\/([\w-]+)$/);
	if (mm) {
		const s = await sellerBySlug(mm[1]);
		if (!s) return html(notFoundPage("stall"), 404);
		const qr = qrcode(0, "M");
		qr.addData(`${base}/s/${s.slug}`);
		qr.make();
		return html(qrPage(s, qr.createSvgTag({ scalable: true, margin: 2 }), `${base}/s/${s.slug}`));
	}

	mm = m(/^\/s\/([\w-]+)(\/checkout)?$/);
	if (mm) {
		const st = await sellerBySlug(mm[1]);
		if (!st || st.status === "hidden") return html(notFoundPage("stall"), 404);
		const products = (
			// Drafts (no price yet) can't be ordered, so the stall page leaves them out; search still finds the stall by them.
			await db().prepare("SELECT * FROM products WHERE seller_id = ? AND status IN ('live','sold_out') ORDER BY id").bind(st.id).all<Product>()
		).results;
		if (mm[2]) {
			if (!signedIn(buyer)) return Response.redirect(`${base}/signin?next=${encodeURIComponent(path)}`, 303);
			return html(checkoutScreen({ buyer: buyer!, s: st, products }));
		}
		const photos = (
			await db().prepare("SELECT json_extract(data, '$.photo') AS k FROM events WHERE kind = 'spot' AND seller_id = ? ORDER BY id DESC LIMIT 6").bind(st.id).all<{ k: string }>()
		).results
			.map((r) => r.k)
			.filter(Boolean);
		ctx.waitUntil(logEvent("stall_view", {}, st.id));
		return html(stallScreen({ buyer, s: st, products, photos, saved: (await savedIds(buyer?.id)).has(st.id) }));
	}

	if (path.startsWith("/media/")) {
		const key = decodeURIComponent(path.slice("/media/".length));
		if (!/^(products|spots)\//.test(key)) return new Response("not found", { status: 404 });
		const obj = await env.MEDIA.getWithMetadata<{ contentType?: string }>(key, "arrayBuffer");
		if (!obj.value) return new Response("not found", { status: 404 });
		return new Response(obj.value, {
			headers: { "content-type": obj.metadata?.contentType ?? "image/jpeg", "cache-control": "public, max-age=86400" },
		});
	}

	if (path === "/api/save" && req.method === "POST") {
		const { slug } = (await req.json().catch(() => ({}))) as { slug?: string };
		const st = slug ? await sellerBySlug(slug) : null;
		if (!st) return json({ error: "No stall" }, 400);
		const who = buyer ?? (await anonymousBuyer());
		const saved = await toggleSaved(who.id, st.id);
		return buyer ? json({ saved }) : withAnon(json({ saved }), who.token);
	}

	if (path === "/api/order" && req.method === "POST") {
		if (!signedIn(buyer)) return json({ signin: true }, 401);
		try {
			const body = (await req.json()) as Record<string, unknown>;
			const r = await placeOrder({ ...(body as any), token: buyer!.token, phone: buyer!.phone ?? "" }, base);
			return json({ ref: r.ref, link: `${base}/o/${r.ref}` });
		} catch (e) {
			return json({ error: (e as Error).message }, 400);
		}
	}

	mm = m(/^\/o\/([A-Z0-9]{4}-[A-Z0-9]{4})$/i);
	if (mm) {
		// Only the buyer who placed it can open an order; its code alone is not enough.
		const o = await db()
			.prepare("SELECT o.* FROM orders o WHERE o.ref = ? AND o.buyer_id = ?")
			.bind(mm[1].toUpperCase(), buyer?.id ?? -1)
			.first<Order>();
		if (!o) return signedIn(buyer) ? html(notFoundPage("order"), 404) : Response.redirect(`${base}/signin?next=${encodeURIComponent(path)}`, 303);
		const st = (await db().prepare("SELECT * FROM sellers WHERE id = ?").bind(o.seller_id).first<Seller>())!;
		const its = (await db().prepare("SELECT * FROM products WHERE seller_id = ?").bind(o.seller_id).all<Product>()).results;
		return html(orderScreen({ buyer, order: o, s: st, itemNames: itemNameMap(its) }));
	}

	if (path === "/saved") {
		const stalls = buyer
			? (
					await db()
						.prepare("SELECT s.* FROM saved v JOIN sellers s ON s.id = v.seller_id WHERE v.buyer_id = ? AND s.status != 'hidden' ORDER BY v.created_at DESC")
						.bind(buyer.id)
						.all<Seller>()
				).results
			: [];
		return html(savedScreen({ buyer, stalls: await withProducts(stalls) }));
	}
	if (path === "/orders") {
		if (!signedIn(buyer)) return Response.redirect(`${base}/signin?next=/orders`, 303);
		const orders = (
			await db()
				.prepare("SELECT o.*, s.slug AS slug, s.name AS name, s.name_ar AS name_ar FROM orders o JOIN sellers s ON s.id = o.seller_id WHERE o.buyer_id = ? ORDER BY o.id DESC")
				.bind(buyer!.id)
				.all<Order & { slug: string; name: string | null; name_ar: string | null }>()
		).results;
		const its = (
			await db().prepare("SELECT p.* FROM products p WHERE p.seller_id IN (SELECT seller_id FROM orders WHERE buyer_id = ?)").bind(buyer!.id).all<Product>()
		).results;
		return html(ordersScreen({ buyer: buyer!, orders, itemNames: itemNameMap(its) }));
	}
	if (path === "/account") {
		if (!signedIn(buyer)) return Response.redirect(`${base}/signin?next=/account`, 303);
		if (req.method === "POST") {
			const fd = await req.formData();
			const name = cleanText(fd.get("name"), 60) || buyer!.name;
			const emirate = EMIRATES.some(([v]) => v === fd.get("emirate")) ? String(fd.get("emirate")) : null;
			await db().prepare("UPDATE buyers SET name = ?, emirate = ?, address = ? WHERE id = ?").bind(name, emirate, cleanText(fd.get("address"), 300) || null, buyer!.id).run();
			return Response.redirect(`${base}/account?saved=1`, 303);
		}
		return html(accountScreen({ buyer: buyer!, saved: url.searchParams.has("saved") }));
	}
	if (path === "/signin") {
		const next = url.searchParams.get("next") ?? "/";
		const safeNext = /^\/[\w\-/?=&.%]*$/.test(next) && !next.startsWith("//") ? next : "/";
		if (signedIn(buyer)) return Response.redirect(`${base}${safeNext}`, 303);
		return html(signinScreen({ buyer, next: safeNext }));
	}
	if (path === "/api/auth/check" && req.method === "POST") {
		const { phone } = (await req.json().catch(() => ({}))) as { phone?: string };
		const r = await accountExists(phone ?? "");
		return json({ ok: Boolean(r.phone), exists: r.exists, reset: r.reset ?? false });
	}
	if (path === "/api/auth" && req.method === "POST") {
		const v = (await req.json().catch(() => ({}))) as { phone?: string; pin?: string; pin2?: string; name?: string };
		const r = await signInOrUp({ phone: v.phone ?? "", pin: v.pin ?? "", pin2: v.pin2, name: v.name }, buyer);
		if (!r.ok)
			return json({ error: { phone: "v.errPhone", pin: "v.errPin", name: "v.errName", wrong: "v.wrong", locked: "v.locked", mismatch: "v.pinMismatch" }[r.error] }, 400);
		return startSession(json({ ok: true, created: r.created }), r.buyerId);
	}
	if (path === "/signout" && req.method === "POST") return endSession(req, Response.redirect(`${base}/`, 303));
	if (path === "/me" || path.startsWith("/me/")) return Response.redirect(`${base}/${signedIn(buyer) ? "orders" : "saved"}`, 303);

	// ---- Tester feedback ----
	if (path === "/feedback" && req.method === "GET") {
		return html(feedbackPage(url.searchParams.get("as"), url.searchParams.has("done")));
	}
	if (path === "/feedback" && req.method === "POST") {
		const fd = await req.formData();
		const err = await saveFeedback(fd);
		if (err) return html(feedbackPage(String(fd.get("role") ?? ""), false, err), 400);
		return Response.redirect(`${base}/feedback?done=1${lang() === "en" ? "" : `&lang=${lang()}`}`, 303);
	}

	// ---- Sellers: sign-up (/join), sign-in (phone + PIN), and the shop, all behind a seller session ----
	const seller = await currentSeller(req);
	if (path === "/seller" || path === "/seller/") return Response.redirect(`${base}${seller ? "/seller/shop" : "/join"}`, 303);
	if (path === "/join" || path === "/join/") {
		ctx.waitUntil(logEvent("join_view", { lang: lang() }));
		return html(joinPage(Boolean(seller)));
	}
	if (path === "/join/shop" && req.method === "GET") return html(joinShopPage());
	if (path === "/join/shop" && req.method === "POST") {
		const fd = await req.formData();
		if (fd.get("website")) return Response.redirect(`${base}/join`, 303);
		const v = {
			name: String(fd.get("name") ?? "").trim().slice(0, 60),
			phone: String(fd.get("phone") ?? "").trim(),
			town: String(fd.get("town") ?? ""),
			townOther: cleanText(fd.get("town_other")),
			sells: fd.getAll("sells").map(String).filter((x) => (SELLS as readonly string[]).includes(x)),
			sellsOther: cleanText(fd.get("sells_other")),
		};
		const pin = String(fd.get("pin") ?? ""), pin2 = String(fd.get("pin2") ?? "");
		const phone = normalisePhone(v.phone);
		if (!v.name) return html(joinShopPage(v, esc(t("join.errName")), 1), 400);
		if (!phone || !/^9715\d{8}$/.test(phone)) return html(joinShopPage(v, esc(t("join.errPhone")), 2), 400);
		if (!/^\d{4}$/.test(pin)) return html(joinShopPage(v, esc(t("v.errPin")), 2), 400);
		if (pin !== pin2) return html(joinShopPage(v, esc(t("v.pinMismatch")), 2), 400);
		const town = (TOWNS as readonly string[]).includes(v.town) && v.town !== "other" ? v.town : null;
		const r = await signUpSeller({ name: v.name, phone, town, sells: v.sells });
		if (r.taken) return html(joinShopPage(v, `${esc(t("join.errTaken"))} <a href="/seller/login">${esc(t("join.signInNow"))}</a>`, 2), 409);
		const id = (await db().prepare("SELECT id FROM sellers WHERE web_key = ?").bind(r.key!).first<{ id: number }>())!.id;
		await setSellerPin(id, pin);
		// Read what the seller typed for "elsewhere" / "something else" after the response, so sign-up stays instant.
		ctx.waitUntil(fillNames(id));
		if (v.town === "other" && v.townOther) ctx.waitUntil(readFreeText(id, "town", v.townOther));
		if (v.sells.includes("other") && v.sellsOther) ctx.waitUntil(readFreeText(id, "sells", v.sellsOther));
		return startSellerSession(Response.redirect(`${base}/seller/shop?new=1`, 303), id);
	}
	if (path === "/join/later" && req.method === "GET") return html(joinLaterPage(url.searchParams.has("done")));
	if (path === "/join/later" && req.method === "POST") {
		const fd = await req.formData();
		const reasons = fd.getAll("reason").map(String).filter((x) => (LATER_REASONS as readonly string[]).includes(x));
		await logEvent("join_declined", { reasons, phone: normalisePhone(String(fd.get("phone") ?? "")) });
		return Response.redirect(`${base}/join/later?done=1`, 303);
	}

	if (path === "/seller/login" && req.method === "GET") {
		if (seller) return Response.redirect(`${base}/seller/shop`, 303);
		return html(sellerLoginPage());
	}
	if (path === "/seller/login" && req.method === "POST") {
		const fd = await req.formData();
		const raw = String(fd.get("phone") ?? "").slice(0, 20);
		const r = await sellerSignIn(raw, String(fd.get("pin") ?? ""));
		if (r.ok) return startSellerSession(Response.redirect(`${base}/seller/shop`, 303), r.seller.id);
		const msg = {
			phone: esc(t("join.errPhone")),
			pin: esc(t("v.errPin")),
			wrong: esc(t("v.wrong")),
			locked: esc(t("v.locked")),
			nopin: esc(t("login.noPin")),
			noshop: `${esc(t("login.noShop"))} <a href="/join">${esc(t("login.create"))}</a>`,
		}[r.error];
		return html(sellerLoginPage(raw, msg), 400);
	}
	if (path === "/seller/login/help" && req.method === "POST") {
		const phone = normalisePhone(String((await req.formData()).get("phone") ?? ""));
		if (!phone) return html(sellerLoginPage("", esc(t("join.errPhone"))), 400);
		await signInHelp(phone);
		return html(loginHelpPage(phone));
	}

	// A private link (from WhatsApp "link" or a host): signs in once, then the link is replaced.
	mm = m(/^\/seller\/(?:shop|chat)\/([0-9a-f]{24,64})(\/.*)?$/);
	if (mm) {
		const s2 = await useLinkKey(mm[1]);
		if (!s2) return html(sellerLoginPage("", esc(t("login.linkUsed"))), 410);
		return startSellerSession(Response.redirect(`${base}/seller/shop${mm[2] && /^\/(add|orders|qr|account)$/.test(mm[2]) ? mm[2] : ""}`, 303), s2.id);
	}

	mm = m(/^\/seller\/shop(?:\/(add|messages|orders|qr|account|send|product|pin|signout|order\/(confirm|decline)\/(\d+)|product\/(\d+)\/(sold|live|remove|price|edit)))?\/?$/);
	if (mm) {
		if (!seller) return Response.redirect(`${base}/seller/login`, 303);
		const s = seller;
		const sub = mm[1] ?? "";
		const back = (to = "") => Response.redirect(`${base}/seller/shop${to}`, 303);
		const pendingN = async () =>
			(await db().prepare("SELECT COUNT(*) AS n FROM orders WHERE seller_id = ? AND status = 'pending'").bind(s.id).first<{ n: number }>())?.n ?? 0;

		if (req.method === "GET") {
			const b = { seller: s, base, pending: await pendingN() };
			if (sub === "add")
				return html(shopAddPage({ ...b, products: await productsFor(s.id, true), added: url.searchParams.get("added"), saved: url.searchParams.has("saved") }));
			if (sub === "messages") {
				const messages = (
					await db()
						.prepare("SELECT * FROM (SELECT direction, kind, body, created_at, id FROM messages WHERE seller_id = ? ORDER BY id DESC LIMIT 60) ORDER BY id")
						.bind(s.id)
						.all<ChatMessage>()
				).results;
				return html(shopMessagesPage({ ...b, messages }));
			}
			if (sub === "orders") {
				const all = (
					await db()
						.prepare("SELECT o.*, b.emirate AS emirate FROM orders o LEFT JOIN buyers b ON b.id = o.buyer_id WHERE o.seller_id = ? ORDER BY o.id DESC LIMIT 40")
						.bind(s.id)
						.all<Order & { emirate: string }>()
				).results;
				return html(shopOrdersPage({ ...b, waiting: all.filter((o) => o.status === "pending").reverse(), past: all.filter((o) => o.status !== "pending") }));
			}
			if (sub === "qr") {
				let svg: string | null = null;
				const shopLink = s.status === "live" && s.slug ? `${base}/s/${s.slug}` : null;
				if (shopLink) {
					const qr = qrcode(0, "M");
					qr.addData(shopLink);
					qr.make();
					svg = qr.createSvgTag({ scalable: true, margin: 2 });
					ctx.waitUntil(logEvent("seller_qr_view", {}, s.id));
				}
				return html(shopQrPage({ ...b, svg, shopLink }));
			}
			if (sub === "account") return html(shopAccountPage({ ...b, saved: url.searchParams.get("saved") }));
			if (!sub) {
				const counts = await db()
					.prepare("SELECT SUM(status IN ('live','sold_out')) AS live, SUM(status = 'draft') AS draft FROM products WHERE seller_id = ?")
					.bind(s.id)
					.first<{ live: number | null; draft: number | null }>();
				const qrSeen = Boolean(await db().prepare("SELECT 1 FROM events WHERE seller_id = ? AND kind = 'seller_qr_view' LIMIT 1").bind(s.id).first());
				return html(shopHomePage({ ...b, fresh: url.searchParams.has("new"), liveProducts: counts?.live ?? 0, draftProducts: counts?.draft ?? 0, qrSeen }));
			}
			return new Response("method not allowed", { status: 405 });
		}

		if (req.method !== "POST") return new Response("method not allowed", { status: 405 });
		if (sub === "signout") return endSellerSession(req, Response.redirect(`${base}/join`, 303));
		if (sub === "pin") {
			const fd = await req.formData();
			const pin = String(fd.get("pin") ?? "");
			if (pin !== String(fd.get("pin2") ?? "") || !(await setSellerPin(s.id, pin))) return back("/account");
			return back("/account?saved=1");
		}
		if (sub === "account") {
			const fd = await req.formData();
			const name = cleanPublic(cleanText(fd.get("name"), 60), 60);
			const town = cleanPublic(cleanText(fd.get("town"), 60), 40);
			if (await unsafePublic(name, town)) return back("/account?error=words");
			const isAr = /[؀-ۿ]/.test(name ?? "");
			const same = name && (name === s.name || name === s.name_ar);
			if (name && !same)
				// The other language is made again from the new name (below), so it never shows the old name.
				await db()
					.prepare("UPDATE sellers SET name = ?, name_ar = ?, town = ? WHERE id = ?")
					.bind(isAr ? null : name, isAr ? name : null, town, s.id)
					.run();
			else await db().prepare("UPDATE sellers SET town = ? WHERE id = ?").bind(town, s.id).run();
			await fillNames(s.id);
			return back("/account?saved=1");
		}
		if (sub === "send") {
			const fd = await req.formData();
			const file = fd.get("file") as unknown as File | null;
			const hasFile = Boolean(file && typeof file !== "string" && file.size > 0);
			if (hasFile && file!.size > MAX_UPLOAD) return json({ error: t("err.photoBig") }, 400);
			const isAudio = hasFile && (file!.type.startsWith("audio/") || /\.(webm|m4a|ogg|mp3|wav|opus)$/i.test(file!.name));
			const text = String(fd.get("text") ?? "").slice(0, 2000);
			if (!hasFile && !text.trim()) return json({ error: t("chat.empty") }, 400);
			const bytes = hasFile ? await file!.arrayBuffer() : undefined;
			const replies = await handleSellerMessage(
				{
					sellerId: s.id,
					kind: hasFile ? (isAudio ? "audio" : "image") : "text",
					text,
					audio: isAudio ? bytes : undefined,
					image: hasFile && !isAudio ? bytes : undefined,
					imageMime: hasFile && !isAudio ? file!.type || "image/jpeg" : undefined,
					caption: hasFile ? text || undefined : undefined,
				},
				base,
			);
			ctx.waitUntil(logEvent("web_seller_message", { kind: hasFile ? (isAudio ? "audio" : "image") : "text" }, s.id));
			ctx.waitUntil(fillNames(s.id));
			return json({ replies });
		}
		if (sub === "product") {
			const fd = await req.formData();
			const name = cleanPublic(cleanText(fd.get("name"), 80), 80);
			const priceRaw = String(fd.get("price") ?? "").trim();
			// No price yet: saved as a draft (not shown to visitors) until the seller adds one. Never live at AED 0.
			const price = priceRaw === "" ? null : cleanPrice(priceRaw);
			const unit = String(fd.get("unit") ?? "piece");
			if (!name || (priceRaw !== "" && price === null)) return back("/add?error=invalid");
			if (await unsafePublic(name)) return back("/add?error=words");
			const isAr = /[؀-ۿ]/.test(name);
			await db()
				.prepare("INSERT INTO products (seller_id, name_ar, name_en, unit, price_aed, status) VALUES (?, ?, ?, ?, ?, ?)")
				.bind(s.id, isAr ? name : null, isAr ? null : name, (UNITS as readonly string[]).includes(unit) ? unit : "piece", price, price === null ? "draft" : "live")
				.run();
			await logEvent("catalogue_update", { via: "web_form" }, s.id);
			ctx.waitUntil(fillNames(s.id));
			await maybeGoLive(s.id, base);
			return back(`/add?added=${encodeURIComponent(name)}`);
		}
		if (mm[4]) {
			const pid = Number(mm[4]);
			const own = await db().prepare("SELECT id FROM products WHERE id = ? AND seller_id = ?").bind(pid, s.id).first();
			if (own) {
				if (mm[5] === "sold") await db().prepare("UPDATE products SET status = 'sold_out', updated_at = datetime('now') WHERE id = ?").bind(pid).run();
				if (mm[5] === "live") await db().prepare("UPDATE products SET status = 'live', updated_at = datetime('now') WHERE id = ?").bind(pid).run();
				if (mm[5] === "remove") await db().prepare("UPDATE products SET status = 'removed', updated_at = datetime('now') WHERE id = ?").bind(pid).run();
				if (mm[5] === "edit") {
					const fd = await req.formData();
					let ar = cleanPublic(cleanText(fd.get("name_ar"), 80), 80);
					let en = cleanPublic(cleanText(fd.get("name_en"), 80), 80);
					const old = await db().prepare("SELECT name_ar, name_en FROM products WHERE id = ?").bind(pid).first<{ name_ar: string | null; name_en: string | null }>();
					// Only one name changed: the other still describes the old product, so make it again from the new one.
					if (old && en !== old.name_en && ar === old.name_ar) ar = null;
					else if (old && ar !== old.name_ar && en === old.name_en) en = null;
					if (await unsafePublic(ar, en)) return back("/add?error=words");
					const priceRaw = String(fd.get("price") ?? "").trim();
					const price = priceRaw === "" ? null : Number(priceRaw);
					const stockRaw = String(fd.get("stock") ?? "").trim();
					const stock = stockRaw === "" ? null : Math.max(0, Math.floor(Number(stockRaw)));
					const unit = String(fd.get("unit") ?? "piece");
					const status = fd.get("status") === "sold_out" ? "sold_out" : "live";
					const valid = (ar || en) && (price === null || (Number.isFinite(price) && price > 0 && price <= 50_000)) && (stock === null || Number.isFinite(stock));
					if (!valid) return back("/add?error=invalid");
					{
						await db()
							.prepare("UPDATE products SET name_ar = ?, name_en = ?, price_aed = ?, unit = ?, stock = ?, status = ?, updated_at = datetime('now') WHERE id = ?")
							.bind(ar, en, price, (UNITS as readonly string[]).includes(unit) ? unit : "piece", stock, price === null ? "draft" : status, pid)
							.run();
						await fillNames(s.id);
						await maybeGoLive(s.id, base);
					}
					await logEvent("catalogue_update", { via: "web_edit", product_id: pid }, s.id);
					return back("/add?saved=1");
				}
				if (mm[5] === "price") {
					const price = cleanPrice(String((await req.formData()).get("price") ?? "").trim());
					if (price === null) return back("/add?error=invalid");
					if (price)
						await db()
							.prepare("UPDATE products SET price_aed = ?, unit = COALESCE(unit, 'piece'), status = 'live', updated_at = datetime('now') WHERE id = ?")
							.bind(price, pid)
							.run();
					await maybeGoLive(s.id, base);
				}
				await logEvent("catalogue_update", { via: "web_" + mm[5], product_id: pid }, s.id);
			}
			return back("/add");
		}
		if (mm[2]) {
			const fd = await req.formData().catch(() => null);
			const totalRaw = String(fd?.get("total") ?? "").trim();
			const total = totalRaw === "" ? null : cleanPrice(totalRaw);
			if (totalRaw !== "" && total === null) return back("/orders?error=total");
			const replies = await handleOrderButton({ sellerId: s.id }, `${mm[2]}:${mm[3]}`, base, { lang: lang() === "ar" ? "ar" : "en", total });
			for (const r of replies)
				await db().prepare("INSERT INTO messages (seller_id, direction, kind, body) VALUES (?, 'out', 'text', ?)").bind(s.id, r).run();
			return back("/orders");
		}
		return new Response("not found", { status: 404 });
	}

	// ---- Operator console (Zad host) ----
	if (path === "/seller/console") {
		if (!isAdmin(url)) return new Response("forbidden", { status: 403 });
		const orders = (
			await db()
				.prepare(
					`SELECT o.*, s.name AS stall, s.name_ar AS stall_ar, s.phone AS seller_phone, s.claimed, s.town, s.zone, b.emirate,
					 CAST((julianday('now') - julianday(o.created_at)) * 24 AS INTEGER) AS age_h
					 FROM orders o JOIN sellers s ON s.id = o.seller_id JOIN buyers b ON b.id = o.buyer_id ORDER BY o.id DESC LIMIT 60`,
				)
				.all<any>()
		).results.map((o) => ({ ...o, itemList: JSON.parse(o.items) as OrderItem[] }));
		const messages = (await db().prepare("SELECT * FROM messages ORDER BY id DESC LIMIT 40").all<any>()).results;
		const stats = (
			await db().prepare("SELECT kind, COUNT(*) AS n FROM events GROUP BY kind ORDER BY n DESC").all<{ kind: string; n: number }>()
		).results.reduce((a: Record<string, number>, r) => ((a[r.kind] = r.n), a), {});
		const money = await db()
			.prepare("SELECT COUNT(*) AS orders, COALESCE(SUM(subtotal_aed),0) AS aed FROM orders WHERE status IN ('confirmed','booked','shipped','delivered')")
			.first<{ orders: number; aed: number }>();
		const help = (
			await db()
				.prepare(
					`SELECT e.created_at, e.kind, json_extract(e.data, '$.phone') AS phone, s.name, s.name_ar, s.web_key FROM events e LEFT JOIN sellers s ON s.id = e.seller_id
					 WHERE e.kind IN ('login_help', 'wa_unreachable', 'guard_pause', 'human_help', 'seller_deleted') AND e.created_at > datetime('now', '-3 days') ORDER BY e.id DESC LIMIT 20`,
				)
				.all<{ created_at: string; kind: string; phone: string; name: string | null; name_ar: string | null; web_key: string | null }>()
		).results;
		const feedbackHtml = feedbackPanel(await recentFeedback(), url.searchParams.get("key")!);
		return html(
			consolePage(url.searchParams.get("key")!, {
				orders,
				messages,
				helpHtml: signInHelpPanel(help),
				feedbackHtml,
				stats: { ...stats, confirmed_orders: money?.orders, aed_to_sellers: money?.aed },
			}),
		);
	}

	if (path === "/seller/console/feedback.json") {
		if (!isAdmin(url)) return json({ error: "forbidden" }, 403);
		return json(await recentFeedback(500));
	}

	mm = m(/^\/seller\/console\/(confirm|decline|noanswer)\/(\d+)$/);
	if (mm && req.method === "POST") {
		if (!isAdmin(url)) return new Response("forbidden", { status: 403 });
		const fd = await req.formData().catch(() => null);
		const note = String(fd?.get("note") ?? "").trim().slice(0, 300) || null;
		const totalRaw = String(fd?.get("total") ?? "").trim();
		const orderId = Number(mm[2]);
		const consoleUrl = `${base}/seller/console?key=${encodeURIComponent(url.searchParams.get("key")!)}`;
		const total = totalRaw === "" ? null : cleanPrice(totalRaw);
		if (mm[1] === "confirm" && totalRaw !== "" && total === null) return Response.redirect(`${consoleUrl}&error=total`, 303);
		if (mm[1] === "confirm" && !(await hostConfirm(orderId, total, note, base))) return Response.redirect(`${consoleUrl}&error=total`, 303);
		else if (mm[1] === "noanswer") await hostNoAnswer(orderId, note);
		else {
			const o = await db().prepare("SELECT * FROM orders WHERE id = ?").bind(orderId).first<Order>();
			if (o) await declineOrder(o.seller_id, o.id, note ?? "seller declined on the phone", "host");
		}
		return Response.redirect(`${base}/seller/console?key=${encodeURIComponent(url.searchParams.get("key")!)}`, 303);
	}

	// Delivery progress after the courier is booked.
	mm = m(/^\/seller\/console\/order\/(\d+)\/(booked|shipped|delivered)$/);
	if (mm && req.method === "POST") {
		if (!isAdmin(url)) return new Response("forbidden", { status: 403 });
		// "booked": a host booked the courier (Quiqup dashboard or phone); an optional "courier_ref" is kept.
		if (mm[2] === "booked") {
			const ref = cleanPublic(String((await req.formData().catch(() => null))?.get("courier_ref") ?? ""), 60);
			await db().prepare("UPDATE orders SET status = 'booked', courier_ref = COALESCE(?, courier_ref), updated_at = datetime('now') WHERE id = ? AND status = 'confirmed'").bind(ref, Number(mm[1])).run();
			await logEvent("order_booked", { order_id: Number(mm[1]), by: "host" });
			return Response.redirect(`${base}/seller/console?key=${encodeURIComponent(url.searchParams.get("key")!)}`, 303);
		}
		const from = mm[2] === "shipped" ? ["confirmed", "booked"] : ["confirmed", "booked", "shipped"];
		const r = await db()
			.prepare(`UPDATE orders SET status = ?, updated_at = datetime('now') WHERE id = ? AND status IN (${from.map(() => "?").join(",")})`)
			.bind(mm[2], Number(mm[1]), ...from)
			.run();
		if (r.meta.changes) await logEvent(`order_${mm[2]}`, { order_id: Number(mm[1]), by: "host" });
		return Response.redirect(`${base}/seller/console?key=${encodeURIComponent(url.searchParams.get("key")!)}`, 303);
	}

	// A visitor forgot their PIN and a host checked it's them: the next sign-in sets a new PIN, keeping the account.
	if (path === "/seller/console/buyer/reset-pin" && req.method === "POST") {
		if (!isAdmin(url)) return new Response("forbidden", { status: 403 });
		const phone = normalisePhone(String((await req.formData()).get("phone") ?? ""));
		const r = phone
			? await db().prepare("UPDATE buyers SET pin_hash = 'reset', pin_fails = 0, locked_until = NULL WHERE phone = ? AND pin_hash IS NOT NULL").bind(phone).run()
			: null;
		await logEvent("pin_reset", { phone, found: Boolean(r?.meta.changes) });
		return Response.redirect(`${base}/seller/console?key=${encodeURIComponent(url.searchParams.get("key")!)}&reset=${r?.meta.changes ? "ok" : "none"}`, 303);
	}

	if (path === "/seller/console/fill-names" && req.method === "POST") {
		if (!isAdmin(url)) return json({ error: "forbidden" }, 403);
		return json({ sellers: await fillAllNames() });
	}

	// Host tools for test data: mark a stall as a demo (labelled for visitors) or hide it from the site.
	mm = m(/^\/seller\/console\/stall\/([\w-]+)\/(demo|hide)$/);
	if (mm && req.method === "POST") {
		if (!isAdmin(url)) return json({ error: "forbidden" }, 403);
		const st = await sellerBySlug(mm[1]);
		if (!st) return json({ error: "no stall" }, 404);
		if (mm[2] === "demo") {
			const fd = await req.formData().catch(() => null);
			const name = String(fd?.get("name") ?? "").trim();
			await db().prepare("UPDATE sellers SET source = 'demo', phone = NULL, name = COALESCE(NULLIF(?, ''), name) WHERE id = ?").bind(name, st.id).run();
		} else {
			await db().prepare("UPDATE sellers SET status = 'hidden', phone = NULL, web_key = NULL WHERE id = ?").bind(st.id).run();
		}
		await logEvent(`stall_${mm[2]}`, {}, st.id);
		return json({ ok: true, slug: st.slug, action: mm[2] });
	}

	if (path === "/seller/console/simulate" && req.method === "POST") {
		if (!isAdmin(url)) return json({ error: "forbidden" }, 403);
		const fd = await req.formData();
		const phone = String(fd.get("phone") ?? "").replace(/\D/g, "");
		if (!phone) return json({ error: "phone needed" }, 400);
		const file = fd.get("file") as unknown as File | null;
		const hasFile = file && typeof file !== "string" && file.size > 0;
		const isAudio = hasFile && file!.type.startsWith("audio/");
		const replies = await handleSellerMessage(
			{
				phone,
				kind: hasFile ? (isAudio ? "audio" : "image") : "text",
				text: String(fd.get("text") ?? ""),
				audio: isAudio ? await file!.arrayBuffer() : undefined,
				image: hasFile && !isAudio ? await file!.arrayBuffer() : undefined,
				imageMime: hasFile && !isAudio ? file!.type : undefined,
				caption: hasFile ? String(fd.get("text") ?? "") || undefined : undefined,
			},
			base,
		);
		return json({ replies, agent: lastAgentOutput.value });
	}

	if (path === "/health") return json({ ok: true });
	return html(notFoundPage(), 404);
}

export default {
	async fetch(req, _env, ctx) {
		await ensureSchema();
		const url = new URL(req.url);
		let picked = pickLang(req, url);
		// Sellers are Al Dhafra locals: the sign-up link and their shop open in Arabic unless they picked a language before.
		const sellerFacing = url.pathname.startsWith("/join") || url.pathname.startsWith("/seller/shop");
		if (sellerFacing && !picked.fromQuery && !/(?:^|;\s*)zad_lang=/.test(req.headers.get("cookie") ?? "")) picked = { lang: "ar", fromQuery: true };
		// Seller pages and the console are written in English and Arabic; other choices read them in English.
		// The feedback form opens in English unless the link names a language.
		if (url.pathname === "/feedback" && !picked.fromQuery) picked = { lang: "en", fromQuery: false };
		const sellerArea = url.pathname.startsWith("/seller") || url.pathname.startsWith("/join");
		const lang: Lang = sellerArea && picked.lang !== "ar" ? "en" : picked.lang;
		const look = pickTheme(req, url);
		const preview = look.fromQuery || /(?:^|;\s*)zad_theme=/.test(req.headers.get("cookie") ?? "");
		return withLang(lang, url, async () => {
			let res: Response;
			try {
				res = await route(req, ctx);
			} catch (e) {
				console.error(e);
				res = json({ error: t("err.generic"), detail: String((e as Error)?.message ?? e).slice(0, 200) }, 500);
			}
			const ct = res.headers.get("content-type") ?? "";
			if (picked.fromQuery || look.fromQuery || ct.startsWith("text/html")) {
				res = new Response(res.body, res);
				if (picked.fromQuery) res.headers.append("set-cookie", langCookie(picked.lang));
				if (look.fromQuery) res.headers.append("set-cookie", themeCookie(look.theme));
				// Pages differ by language: keep caches from serving one reader's language to another.
				if (ct.startsWith("text/html")) res.headers.set("vary", "Cookie, Accept-Language");
			}
			return res;
		}, { theme: look.theme, preview });
	},
	async scheduled(_controller, _env, ctx) {
		await ensureSchema();
		ctx.waitUntil(expireStaleOrders().then((n) => n && console.log(`expired ${n} unanswered orders`)));
		ctx.waitUntil(db().prepare("DELETE FROM wa_inbound WHERE created_at < datetime('now', '-2 days')").run());
		ctx.waitUntil(db().prepare("DELETE FROM wa_seen WHERE created_at < datetime('now', '-3 days')").run());
	},
} satisfies ExportedHandler;
