/**
 * Visitor accounts: a phone number and a 4-digit PIN. Signing up and signing in are the same step: a new number
 * creates the account, a known number checks the PIN. The session is the buyer's token in an HttpOnly cookie.
 * Anyone can save stalls before signing in; signing in carries those saves into the account.
 */
import { env } from "cloudflare:workers";
import { cleanText, db, logEvent, normalisePhone, randomToken, type Buyer } from "./db.ts";

export const SESSION = "zad_buyer";
const MAX_FAILS = 5;

export interface Account extends Buyer {
	pin_hash: string | null;
	pin_fails: number;
	locked_until: string | null;
}

export const signedIn = (b: Account | null): b is Account => Boolean(b?.pin_hash);

export function sessionToken(req: Request): string | null {
	return new RegExp(`(?:^|;\\s*)${SESSION}=([0-9a-f]+)`).exec(req.headers.get("cookie") ?? "")?.[1] ?? null;
}

export async function currentBuyer(req: Request): Promise<Account | null> {
	const tok = sessionToken(req);
	if (!tok) return null;
	return db().prepare("SELECT * FROM buyers WHERE token = ?").bind(tok).first<Account>();
}

export function withSession(res: Response, token: string | null) {
	const r = new Response(res.body, res);
	r.headers.append(
		"set-cookie",
		token
			? `${SESSION}=${token}; Path=/; Max-Age=31536000; HttpOnly; Secure; SameSite=Lax`
			: `${SESSION}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax`,
	);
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
export async function accountExists(rawPhone: string): Promise<{ phone: string | null; exists: boolean }> {
	const phone = normalisePhone(rawPhone);
	if (!phone || !/^971\d{8,9}$/.test(phone)) return { phone: null, exists: false };
	const b = await db().prepare("SELECT id FROM buyers WHERE phone = ? AND pin_hash IS NOT NULL").bind(phone).first();
	return { phone, exists: Boolean(b) };
}

export type AuthResult = { ok: true; token: string; created: boolean } | { ok: false; error: "phone" | "pin" | "name" | "wrong" | "locked" };

/** Signs in, or creates the account. Moves the current anonymous buyer's saves into the account. */
export async function signInOrUp(v: { phone: string; pin: string; name?: string }, current: Account | null): Promise<AuthResult> {
	const phone = normalisePhone(v.phone);
	if (!phone || !/^971\d{8,9}$/.test(phone)) return { ok: false, error: "phone" };
	if (!/^\d{4}$/.test(v.pin)) return { ok: false, error: "pin" };
	let acct = await db().prepare("SELECT * FROM buyers WHERE phone = ? AND pin_hash IS NOT NULL").bind(phone).first<Account>();
	let created = false;
	if (acct) {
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
		if (current && !current.pin_hash) {
			// Turn this browser's anonymous buyer into the account, keeping its saves.
			await db().prepare("UPDATE buyers SET phone = ?, name = ?, pin_hash = ? WHERE id = ?").bind(phone, name, pin, current.id).run();
			acct = (await db().prepare("SELECT * FROM buyers WHERE id = ?").bind(current.id).first<Account>())!;
		} else {
			const tok = randomToken();
			await db().prepare("INSERT INTO buyers (token, phone, name, pin_hash) VALUES (?, ?, ?, ?)").bind(tok, phone, name, pin).run();
			acct = (await db().prepare("SELECT * FROM buyers WHERE token = ?").bind(tok).first<Account>())!;
		}
		created = true;
		await logEvent("signup", {}, undefined, acct.id);
	}
	if (current && current.id !== acct.id && !current.pin_hash) {
		await db().prepare("INSERT OR IGNORE INTO saved (buyer_id, seller_id, created_at) SELECT ?, seller_id, created_at FROM saved WHERE buyer_id = ?").bind(acct.id, current.id).run();
		await db().prepare("DELETE FROM saved WHERE buyer_id = ?").bind(current.id).run();
	}
	if (!created) await logEvent("signin", {}, undefined, acct.id);
	return { ok: true, token: acct.token, created };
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
