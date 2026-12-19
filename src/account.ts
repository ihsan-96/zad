/**
 * Visitor accounts: a phone number and a 4-digit PIN. Signing up and signing in are the same step: a new number
 * creates the account, a known number checks the PIN. The session is the buyer's token in an HttpOnly cookie.
 * Anyone can save stalls before signing in; signing in carries those saves into the account.
 */
import { env } from "cloudflare:workers";
import { cleanText, db, logEvent, normalisePhone, randomToken, type Buyer } from "./db.ts";

/** Signed-in session (random id, hash stored server-side) and, before sign-in, an anonymous buyer for saved stalls. */
export const SESSION = "zad_s";
const ANON = "zad_anon";
const SESSION_DAYS = 180;
const MAX_FAILS = 5;

export interface Account extends Buyer {
	pin_hash: string | null;
	pin_fails: number;
	locked_until: string | null;
}

export const signedIn = (b: Account | null): b is Account => Boolean(b?.pin_hash);

const cookie = (req: Request, name: string) => new RegExp(`(?:^|;\\s*)${name}=([0-9a-f]+)`).exec(req.headers.get("cookie") ?? "")?.[1] ?? null;

async function sha256(v: string) {
	const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(v));
	return Array.from(new Uint8Array(d), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** The signed-in buyer (from a live session), else this browser's anonymous buyer, else null. */
export async function currentBuyer(req: Request): Promise<Account | null> {
	const sid = cookie(req, SESSION);
	if (sid) {
		const b = await db()
			.prepare("SELECT b.* FROM sessions s JOIN buyers b ON b.id = s.buyer_id WHERE s.id_hash = ? AND s.expires_at > datetime('now') AND b.pin_hash IS NOT NULL")
			.bind(await sha256(sid))
			.first<Account>();
		if (b) return b;
	}
	const anon = cookie(req, ANON);
	if (anon) return db().prepare("SELECT * FROM buyers WHERE token = ? AND pin_hash IS NULL").bind(anon).first<Account>();
	return null;
}

const set = (name: string, value: string, days: number) =>
	`${name}=${value}; Path=/; Max-Age=${days * 86400}; HttpOnly; Secure; SameSite=Lax`;

/** Starts a new session for the buyer (a fresh id on every sign-in) and forgets the anonymous cookie. */
export async function startSession(res: Response, buyerId: number): Promise<Response> {
	const a = new Uint8Array(32);
	crypto.getRandomValues(a);
	const sid = Array.from(a, (b) => b.toString(16).padStart(2, "0")).join("");
	await db()
		.prepare(`INSERT INTO sessions (id_hash, buyer_id, expires_at) VALUES (?, ?, datetime('now', '+${SESSION_DAYS} days'))`)
		.bind(await sha256(sid), buyerId)
		.run();
	await db().prepare("DELETE FROM sessions WHERE expires_at < datetime('now')").run();
	const r = new Response(res.body, res);
	r.headers.append("set-cookie", set(SESSION, sid, SESSION_DAYS));
	r.headers.append("set-cookie", set(ANON, "", 0));
	return r;
}

/** Signs out: deletes the session on the server and clears the cookies. */
export async function endSession(req: Request, res: Response): Promise<Response> {
	const sid = cookie(req, SESSION);
	if (sid) await db().prepare("DELETE FROM sessions WHERE id_hash = ?").bind(await sha256(sid)).run();
	const r = new Response(res.body, res);
	r.headers.append("set-cookie", set(SESSION, "", 0));
	r.headers.append("set-cookie", set(ANON, "", 0));
	return r;
}

/** Remembers this browser's anonymous buyer (for saving stalls before sign-in). */
export function withAnon(res: Response, token: string) {
	const r = new Response(res.body, res);
	r.headers.append("set-cookie", set(ANON, token, 365));
	return r;
}

/** An anonymous buyer for saving stalls before sign-in. */
export async function anonymousBuyer(): Promise<Account> {
	const tok = randomToken();
	await db().prepare("INSERT INTO buyers (token) VALUES (?)").bind(tok).run();
	return (await db().prepare("SELECT * FROM buyers WHERE token = ?").bind(tok).first<Account>())!;
}

async function hashPin(phone: string, pin: string) {
	const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`pin:${phone}:${pin}:${env.ADMIN_KEY ?? ""}`));
	return Array.from(new Uint8Array(d), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Whether a number already has an account (decides "enter your PIN" or "create a PIN"). */
export async function accountExists(rawPhone: string): Promise<{ phone: string | null; exists: boolean; reset?: boolean }> {
	const phone = normalisePhone(rawPhone);
	if (!phone || !/^971\d{8,9}$/.test(phone)) return { phone: null, exists: false };
	const b = await db().prepare("SELECT id, pin_hash FROM buyers WHERE phone = ? AND pin_hash IS NOT NULL").bind(phone).first<{ id: number; pin_hash: string }>();
	return { phone, exists: Boolean(b), reset: b?.pin_hash === "reset" };
}

export type AuthResult = { ok: true; buyerId: number; created: boolean } | { ok: false; error: "phone" | "pin" | "name" | "wrong" | "locked" | "mismatch" };

/** Signs in, or creates the account. Moves the current anonymous buyer's saves into the account. */
export async function signInOrUp(v: { phone: string; pin: string; pin2?: string; name?: string }, current: Account | null, retried = false): Promise<AuthResult> {
	const phone = normalisePhone(v.phone);
	if (!phone || !/^971\d{8,9}$/.test(phone)) return { ok: false, error: "phone" };
	if (!/^\d{4}$/.test(v.pin)) return { ok: false, error: "pin" };
	let acct = await db().prepare("SELECT * FROM buyers WHERE phone = ? AND pin_hash IS NOT NULL").bind(phone).first<Account>();
	let created = false;
	if (acct && acct.pin_hash === "reset") {
		// The new PIN is typed twice (pin2), so a typo can't become it.
		if (v.pin2 !== v.pin) return { ok: false, error: "mismatch" };
		// A host reset this PIN: the PIN typed now becomes the new one, and the account (orders, saves) is kept.
		await db().prepare("UPDATE buyers SET pin_hash = ?, pin_fails = 0, locked_until = NULL WHERE id = ?").bind(await hashPin(phone, v.pin), acct.id).run();
		await logEvent("pin_set_after_reset", {}, undefined, acct.id);
	} else if (acct) {
		if (acct.locked_until && acct.locked_until > new Date().toISOString()) return { ok: false, error: "locked" };
		if (acct.pin_hash !== (await hashPin(phone, v.pin))) {
			const fails = (acct.pin_fails ?? 0) + 1;
			const lock = fails >= MAX_FAILS ? new Date(Date.now() + 15 * 60_000).toISOString() : null;
			await db().prepare("UPDATE buyers SET pin_fails = ?, locked_until = ? WHERE id = ?").bind(lock ? 0 : fails, lock, acct.id).run();
			await logEvent("signin_failed", { locked: Boolean(lock) }, undefined, acct.id);
			return { ok: false, error: lock ? "locked" : "wrong" };
		}
		await db().prepare("UPDATE buyers SET pin_fails = 0, locked_until = NULL WHERE id = ?").bind(acct.id).run();
	} else {
		const name = cleanText(v.name, 60);
		if (!name) return { ok: false, error: "name" };
		const pin = await hashPin(phone, v.pin);
		try {
			if (current && !current.pin_hash) {
				// Turn this browser's anonymous buyer into the account, keeping its saves.
				await db().prepare("UPDATE buyers SET phone = ?, name = ?, pin_hash = ? WHERE id = ?").bind(phone, name, pin, current.id).run();
				acct = (await db().prepare("SELECT * FROM buyers WHERE id = ?").bind(current.id).first<Account>())!;
			} else {
				const tok = randomToken();
				await db().prepare("INSERT INTO buyers (token, phone, name, pin_hash) VALUES (?, ?, ?, ?)").bind(tok, phone, name, pin).run();
				acct = (await db().prepare("SELECT * FROM buyers WHERE token = ?").bind(tok).first<Account>())!;
			}
		} catch (e) {
			// Two sign-ups for the same number at once (a double tap): the unique index let only one through,
			// so this one becomes a sign-in to that account, which checks the PIN.
			if (!retried && /UNIQUE/i.test(String(e))) return signInOrUp(v, current, true);
			throw e;
		}
		created = true;
		await logEvent("signup", {}, undefined, acct.id);
	}
	if (current && current.id !== acct.id && !current.pin_hash) {
		await db().prepare("INSERT OR IGNORE INTO saved (buyer_id, seller_id, created_at) SELECT ?, seller_id, created_at FROM saved WHERE buyer_id = ?").bind(acct.id, current.id).run();
		await db().prepare("DELETE FROM saved WHERE buyer_id = ?").bind(current.id).run();
	}
	if (!created) await logEvent("signin", {}, undefined, acct.id);
	return { ok: true, buyerId: acct.id, created };
}

/* ------------------------------------------------------------- saved stalls */

export async function toggleSaved(buyerId: number, sellerId: number): Promise<boolean> {
	const had = await db().prepare("SELECT 1 FROM saved WHERE buyer_id = ? AND seller_id = ?").bind(buyerId, sellerId).first();
	if (had) {
		await db().prepare("DELETE FROM saved WHERE buyer_id = ? AND seller_id = ?").bind(buyerId, sellerId).run();
		return false;
	}
	await db().prepare("INSERT OR IGNORE INTO saved (buyer_id, seller_id) VALUES (?, ?)").bind(buyerId, sellerId).run();
	await logEvent("save", {}, sellerId, buyerId);
	return true;
}

export async function savedIds(buyerId: number | null | undefined): Promise<Set<number>> {
	if (!buyerId) return new Set();
	const r = await db().prepare("SELECT seller_id FROM saved WHERE buyer_id = ?").bind(buyerId).all<{ seller_id: number }>();
	return new Set(r.results.map((x) => x.seller_id));
}
