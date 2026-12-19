/**
 * Seller accounts: phone number + 4-digit PIN (set at sign-up), and server-side sessions like visitors have.
 * A private link from WhatsApp ("link") or from a host signs the seller in once, then is replaced with a new one,
 * so a link that leaks (browser history, a forwarded message) stops working after it was used.
 * A link sent on WhatsApp also expires after 10 minutes: having the seller's WhatsApp is the proof of who they are.
 */
import { env } from "cloudflare:workers";
import { db, logEvent, normalisePhone, randomToken, type Seller } from "./db.ts";

export const SELLER_SESSION = "zad_ss";
const DAYS = 180;
const MAX_FAILS = 5;

export interface SellerAccount extends Seller {
	pin_hash: string | null;
	pin_fails: number;
	locked_until: string | null;
}

const cookie = (req: Request, name: string) => new RegExp(`(?:^|;\\s*)${name}=([0-9a-f]+)`).exec(req.headers.get("cookie") ?? "")?.[1] ?? null;
const set = (name: string, value: string, days: number) => `${name}=${value}; Path=/; Max-Age=${days * 86400}; HttpOnly; Secure; SameSite=Lax`;

async function sha256(v: string) {
	const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(v));
	return Array.from(new Uint8Array(d), (b) => b.toString(16).padStart(2, "0")).join("");
}
const pinHash = (sellerId: number, pin: string) => sha256(`seller-pin:${sellerId}:${pin}:${env.ADMIN_KEY ?? ""}`);

export async function currentSeller(req: Request): Promise<SellerAccount | null> {
	const sid = cookie(req, SELLER_SESSION);
	if (!sid) return null;
	return db()
		.prepare("SELECT s.* FROM seller_sessions x JOIN sellers s ON s.id = x.seller_id WHERE x.id_hash = ? AND x.expires_at > datetime('now') AND s.status != 'hidden'")
		.bind(await sha256(sid))
		.first<SellerAccount>();
}

export async function startSellerSession(res: Response, sellerId: number): Promise<Response> {
	const a = new Uint8Array(32);
	crypto.getRandomValues(a);
	const sid = Array.from(a, (b) => b.toString(16).padStart(2, "0")).join("");
	await db()
		.prepare(`INSERT INTO seller_sessions (id_hash, seller_id, expires_at) VALUES (?, ?, datetime('now', '+${DAYS} days'))`)
		.bind(await sha256(sid), sellerId)
		.run();
	await db().prepare("DELETE FROM seller_sessions WHERE expires_at < datetime('now')").run();
	const r = new Response(res.body, res);
	r.headers.append("set-cookie", set(SELLER_SESSION, sid, DAYS));
	r.headers.append("set-cookie", set("zad_seller", "", 0)); // the old link-cookie
	return r;
}

export async function endSellerSession(req: Request, res: Response): Promise<Response> {
	const sid = cookie(req, SELLER_SESSION);
	if (sid) await db().prepare("DELETE FROM seller_sessions WHERE id_hash = ?").bind(await sha256(sid)).run();
	const r = new Response(res.body, res);
	r.headers.append("set-cookie", set(SELLER_SESSION, "", 0));
	return r;
}

/** Uses a private link once: returns the seller and gives them a fresh link key. */
export async function useLinkKey(key: string): Promise<SellerAccount | null> {
	if (!/^[0-9a-f]{24,64}$/.test(key)) return null;
	const s = await db()
		.prepare("SELECT * FROM sellers WHERE web_key = ? AND status != 'hidden' AND (web_key_expires IS NULL OR web_key_expires > datetime('now'))")
		.bind(key)
		.first<SellerAccount>();
	if (!s) return null;
	await db().prepare("UPDATE sellers SET web_key = ?, web_key_expires = NULL WHERE id = ?").bind(randomToken(16), s.id).run();
	await logEvent("seller_link_used", {}, s.id);
	return s;
}

export async function setSellerPin(sellerId: number, pin: string) {
	if (!/^\d{4}$/.test(pin)) return false;
	await db().prepare("UPDATE sellers SET pin_hash = ?, pin_fails = 0, locked_until = NULL WHERE id = ?").bind(await pinHash(sellerId, pin), sellerId).run();
	await logEvent("seller_pin_set", {}, sellerId);
	return true;
}

export type SellerSignIn = { ok: true; seller: SellerAccount } | { ok: false; error: "phone" | "pin" | "wrong" | "locked" | "nopin" | "noshop" };

export async function sellerSignIn(rawPhone: string, pin: string): Promise<SellerSignIn> {
	const phone = normalisePhone(rawPhone);
	if (!phone || !/^971\d{8,9}$/.test(phone)) return { ok: false, error: "phone" };
	if (!/^\d{4}$/.test(pin)) return { ok: false, error: "pin" };
	const s = await db().prepare("SELECT * FROM sellers WHERE phone = ? AND status != 'hidden'").bind(phone).first<SellerAccount>();
	if (!s || !s.claimed) return { ok: false, error: "noshop" };
	if (!s.pin_hash) return { ok: false, error: "nopin" };
	if (s.locked_until && s.locked_until > new Date().toISOString()) return { ok: false, error: "locked" };
	if (s.pin_hash !== (await pinHash(s.id, pin))) {
		const fails = (s.pin_fails ?? 0) + 1;
		const lock = fails >= MAX_FAILS ? new Date(Date.now() + 15 * 60_000).toISOString() : null;
		await db().prepare("UPDATE sellers SET pin_fails = ?, locked_until = ? WHERE id = ?").bind(lock ? 0 : fails, lock, s.id).run();
		return { ok: false, error: lock ? "locked" : "wrong" };
	}
	await db().prepare("UPDATE sellers SET pin_fails = 0, locked_until = NULL WHERE id = ?").bind(s.id).run();
	await logEvent("seller_signed_in", {}, s.id);
	return { ok: true, seller: s };
}
