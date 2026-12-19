import { env } from "cloudflare:workers";

const SCHEMA = [
	`CREATE TABLE IF NOT EXISTS sellers (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		phone TEXT UNIQUE,
		slug TEXT UNIQUE,
		name TEXT,
		name_ar TEXT,
		town TEXT,
		zone TEXT,
		instagram TEXT,
		about TEXT,
		source TEXT DEFAULT 'seller',
		claimed INTEGER DEFAULT 0,
		lang TEXT DEFAULT 'ar',
		fee_payer TEXT DEFAULT 'buyer',
		status TEXT DEFAULT 'onboarding',
		created_at TEXT DEFAULT (datetime('now'))
	)`,
	`CREATE TABLE IF NOT EXISTS products (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		seller_id INTEGER NOT NULL,
		name_ar TEXT,
		name_en TEXT,
		description TEXT,
		unit TEXT,
		price_aed REAL,
		stock REAL,
		photo_key TEXT,
		status TEXT DEFAULT 'live',
		updated_at TEXT DEFAULT (datetime('now'))
	)`,
	`CREATE TABLE IF NOT EXISTS buyers (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		token TEXT UNIQUE NOT NULL,
		name TEXT,
		phone TEXT,
		emirate TEXT,
		address TEXT,
		lang TEXT,
		consent_updates INTEGER DEFAULT 0,
		created_at TEXT DEFAULT (datetime('now'))
	)`,
	`CREATE TABLE IF NOT EXISTS orders (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		seller_id INTEGER NOT NULL,
		buyer_id INTEGER NOT NULL,
		items TEXT NOT NULL,
		subtotal_aed REAL NOT NULL,
		delivery_fee_aed REAL NOT NULL,
		fee_payer TEXT NOT NULL,
		pickup_date TEXT,
		status TEXT DEFAULT 'pending',
		courier_ref TEXT,
		source TEXT,
		created_at TEXT DEFAULT (datetime('now')),
		updated_at TEXT DEFAULT (datetime('now'))
	)`,
	`CREATE TABLE IF NOT EXISTS messages (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		seller_id INTEGER,
		direction TEXT,
		kind TEXT,
		body TEXT,
		created_at TEXT DEFAULT (datetime('now'))
	)`,
	`CREATE TABLE IF NOT EXISTS feedback (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		role TEXT,
		about TEXT,
		tried TEXT,
		easy INTEGER,
		would_use TEXT,
		worked TEXT,
		confusing TEXT,
		missing TEXT,
		contact TEXT,
		quote_ok INTEGER DEFAULT 0,
		lang TEXT,
		created_at TEXT DEFAULT (datetime('now'))
	)`,
	`CREATE TABLE IF NOT EXISTS events (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		kind TEXT NOT NULL,
		seller_id INTEGER,
		buyer_id INTEGER,
		data TEXT,
		created_at TEXT DEFAULT (datetime('now'))
	)`,
];

/** Columns added after the first deploy. Each runs once; "duplicate column" errors mean it already ran. */
const UPGRADES = [
	"ALTER TABLE feedback ADD COLUMN exp TEXT",
	"ALTER TABLE feedback ADD COLUMN reach TEXT",
	"ALTER TABLE orders ADD COLUMN host_attempts INTEGER DEFAULT 0",
	"ALTER TABLE orders ADD COLUMN host_note TEXT",
	"ALTER TABLE orders ADD COLUMN price_confirmed INTEGER DEFAULT 0",
	"ALTER TABLE orders ADD COLUMN notified_via TEXT",
	// Secret link for the seller's web chat (the web twin of the WhatsApp channel).
	"ALTER TABLE sellers ADD COLUMN web_key TEXT",
	"CREATE UNIQUE INDEX IF NOT EXISTS sellers_web_key ON sellers(web_key)",
	// Sign-up answers: does the seller want to keep selling after the festival, and what they sell.
	"ALTER TABLE sellers ADD COLUMN wants_after TEXT",
	"ALTER TABLE sellers ADD COLUMN sells TEXT",
	// Free text a seller typed for "something else" / "elsewhere", with the AI's reading of it: {"raw","en","ar"}.
	"ALTER TABLE sellers ADD COLUMN sells_other TEXT",
	"ALTER TABLE sellers ADD COLUMN town_other TEXT",
	// Visitor accounts: phone + 4-digit PIN, and stalls they saved (hearted).
	"ALTER TABLE buyers ADD COLUMN pin_hash TEXT",
	"ALTER TABLE buyers ADD COLUMN pin_fails INTEGER DEFAULT 0",
	"ALTER TABLE buyers ADD COLUMN locked_until TEXT",
	"CREATE INDEX IF NOT EXISTS buyers_phone ON buyers(phone)",
	// Public order code (e.g. K7Q4-M2XP): shown to people and used in links, so order numbers can't be guessed or counted.
	"ALTER TABLE orders ADD COLUMN ref TEXT",
	"UPDATE orders SET ref = substr(upper(hex(randomblob(2))),1,4) || '-' || substr(upper(hex(randomblob(2))),1,4) WHERE ref IS NULL",
	"CREATE UNIQUE INDEX IF NOT EXISTS orders_ref ON orders(ref)",
	// Visitor sessions: the cookie holds a random id; only its hash is stored. Signing out deletes the row.
	`CREATE TABLE IF NOT EXISTS sessions (
		id_hash TEXT PRIMARY KEY,
		buyer_id INTEGER NOT NULL,
		created_at TEXT DEFAULT (datetime('now')),
		expires_at TEXT NOT NULL
	)`,
	"CREATE INDEX IF NOT EXISTS sessions_buyer ON sessions(buyer_id)",
	// Seller accounts: PIN and sessions (same design as visitors).
	"ALTER TABLE sellers ADD COLUMN pin_hash TEXT",
	"ALTER TABLE sellers ADD COLUMN pin_fails INTEGER DEFAULT 0",
	"ALTER TABLE sellers ADD COLUMN locked_until TEXT",
	// Every WhatsApp message received, for per-phone rate limits (rows older than 2 days are pruned by the hourly cron).
	`CREATE TABLE IF NOT EXISTS wa_inbound (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		phone TEXT NOT NULL,
		created_at TEXT DEFAULT (datetime('now'))
	)`,
	"CREATE INDEX IF NOT EXISTS wa_inbound_phone ON wa_inbound(phone, created_at)",
	// The buyer's contact as given for this order: editing the account later doesn't change past orders.
	"ALTER TABLE orders ADD COLUMN buyer_name TEXT",
	"ALTER TABLE orders ADD COLUMN buyer_phone TEXT",
	"ALTER TABLE orders ADD COLUMN buyer_emirate TEXT",
	"ALTER TABLE orders ADD COLUMN buyer_address TEXT",
	// The order as the visitor placed it, when the seller confirmed less (not enough stock): JSON of the original items.
	"ALTER TABLE orders ADD COLUMN adjusted_from TEXT",
	// One visitor account per phone number (anonymous buyers have no PIN and may share none).
	"CREATE UNIQUE INDEX IF NOT EXISTS buyers_phone_account ON buyers(phone) WHERE pin_hash IS NOT NULL",
	// WhatsApp message ids already handled: Meta retries a webhook it thinks failed, which must not add products twice.
	`CREATE TABLE IF NOT EXISTS wa_seen (
		id TEXT PRIMARY KEY,
		created_at TEXT DEFAULT (datetime('now'))
	)`,
	// Sign-in links sent on WhatsApp stop working 10 minutes after they were sent (NULL: a host's link, no expiry).
	"ALTER TABLE sellers ADD COLUMN web_key_expires TEXT",
	`CREATE TABLE IF NOT EXISTS seller_sessions (
		id_hash TEXT PRIMARY KEY,
		seller_id INTEGER NOT NULL,
		created_at TEXT DEFAULT (datetime('now')),
		expires_at TEXT NOT NULL
	)`,
	`CREATE TABLE IF NOT EXISTS saved (
		buyer_id INTEGER NOT NULL,
		seller_id INTEGER NOT NULL,
		created_at TEXT DEFAULT (datetime('now')),
		PRIMARY KEY (buyer_id, seller_id)
	)`,
	`CREATE TABLE IF NOT EXISTS login_codes (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		phone TEXT NOT NULL,
		code_hash TEXT NOT NULL,
		attempts INTEGER DEFAULT 0,
		used INTEGER DEFAULT 0,
		expires_at TEXT NOT NULL,
		created_at TEXT DEFAULT (datetime('now'))
	)`,
];

let ready: Promise<void> | null = null;

export function db(): D1Database {
	return env.DB;
}

/** Creates tables on first use, so no migration step is needed to deploy. */
export async function ensureSchema(): Promise<void> {
	if (!ready) {
		ready = env.DB.batch(SCHEMA.map((s) => env.DB.prepare(s))).then(async () => {
			for (const u of UPGRADES) await env.DB.prepare(u).run().catch(() => undefined);
		});
	}
	return ready;
}

export interface Seller {
	id: number;
	phone: string | null;
	slug: string | null;
	name: string | null;
	name_ar: string | null;
	town: string | null;
	zone: string | null;
	instagram: string | null;
	source: string;
	claimed: number;
	about: string | null;
	lang: string;
	fee_payer: string;
	status: string;
	web_key: string | null;
	wants_after: string | null;
	sells: string | null;
	sells_other: string | null;
	town_other: string | null;
}

export interface Product {
	id: number;
	seller_id: number;
	name_ar: string | null;
	name_en: string | null;
	description: string | null;
	unit: string | null;
	price_aed: number | null;
	stock: number | null;
	photo_key: string | null;
	status: string;
}

export interface OrderItem {
	product_id: number;
	name: string;
	qty: number;
	unit: string | null;
	price_aed: number;
}

export interface Order {
	id: number;
	seller_id: number;
	buyer_id: number;
	items: string;
	subtotal_aed: number;
	buyer_name?: string | null;
	buyer_phone?: string | null;
	buyer_emirate?: string | null;
	buyer_address?: string | null;
	adjusted_from?: string | null;
	delivery_fee_aed: number;
	fee_payer: string;
	pickup_date: string | null;
	status: string;
	courier_ref: string | null;
	created_at: string;
	host_attempts: number;
	host_note: string | null;
	price_confirmed: number;
	notified_via: string | null;
	ref: string | null;
}

export interface Buyer {
	id: number;
	token: string;
	name: string | null;
	phone: string | null;
	emirate: string | null;
	address: string | null;
	lang: string | null;
	consent_updates: number;
}

export async function sellerByPhone(phone: string) {
	return db().prepare("SELECT * FROM sellers WHERE phone = ?").bind(phone).first<Seller>();
}

export async function sellerBySlug(slug: string) {
	return db().prepare("SELECT * FROM sellers WHERE slug = ?").bind(slug).first<Seller>();
}

export async function sellerByWebKey(key: string) {
	if (!/^[0-9a-f]{24,64}$/.test(key)) return null;
	return db().prepare("SELECT * FROM sellers WHERE web_key = ?").bind(key).first<Seller>();
}

export async function sellerById(id: number) {
	return db().prepare("SELECT * FROM sellers WHERE id = ?").bind(id).first<Seller>();
}

export async function liveSellers() {
	const r = await db().prepare("SELECT * FROM sellers WHERE status = 'live' ORDER BY id").all<Seller>();
	return r.results;
}

/** Normalises UAE numbers to international digits (9715XXXXXXXX). */
export function normalisePhone(raw: string | null | undefined): string | null {
	if (!raw) return null;
	let d = raw.replace(/\D/g, "");
	if (d.startsWith("00")) d = d.slice(2);
	if (d.startsWith("05") && d.length === 10) d = "971" + d.slice(1);
	if (d.startsWith("5") && d.length === 9) d = "971" + d;
	return d.length >= 9 ? d : null;
}

export async function productsFor(sellerId: number, includeDrafts = false) {
	const r = await db()
		.prepare(
			`SELECT * FROM products WHERE seller_id = ? AND status ${includeDrafts ? "IN ('live','draft','sold_out')" : "IN ('live','sold_out')"} ORDER BY id`,
		)
		.bind(sellerId)
		.all<Product>();
	return r.results;
}

export async function logEvent(kind: string, data: Record<string, unknown> = {}, sellerId?: number, buyerId?: number) {
	await db()
		.prepare("INSERT INTO events (kind, seller_id, buyer_id, data) VALUES (?, ?, ?, ?)")
		.bind(kind, sellerId ?? null, buyerId ?? null, JSON.stringify(data))
		.run();
}

/** Rough Arabic → Latin letters, so a shop link reads "bait-al-tamr" even when the AI transliteration isn't available. */
const AR_LATIN: Record<string, string> = {
	ا: "a", أ: "a", إ: "i", آ: "a", ء: "", ئ: "e", ؤ: "o", ب: "b", ت: "t", ث: "th", ج: "j", ح: "h", خ: "kh", د: "d", ذ: "dh",
	ر: "r", ز: "z", س: "s", ش: "sh", ص: "s", ض: "d", ط: "t", ظ: "z", ع: "a", غ: "gh", ف: "f", ق: "q", ك: "k", ل: "l", م: "m",
	ن: "n", ه: "h", ة: "a", و: "w", ي: "y", ى: "a", گ: "g", چ: "ch", پ: "p", ڤ: "v",
};
export function latinize(s: string): string {
	return s
		.replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
		.replace(/(^|\s)(لل|ال)/g, (_m, sp, art) => `${sp}${art === "لل" ? "lil-" : "al-"}`) // \b doesn't see Arabic letters
		.replace(/[\u064B-\u0652\u0640]/g, "") // vowel marks, tatweel
		.replace(/[\u0600-\u06FF]/g, (c) => AR_LATIN[c] ?? "");
}

export function slugify(s: string): string {
	const base = latinize(s)
		.toLowerCase()
		.normalize("NFKD")
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-|-$/g, "");
	return base || "shop";
}

export function randomToken(bytes = 12): string {
	const a = new Uint8Array(bytes);
	crypto.getRandomValues(a);
	return Array.from(a, (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Cleans free text typed by a user before it is stored or shown to a model: no markup, no control characters, one line. */
export function cleanText(raw: unknown, max = 60): string {
	return String(raw ?? "")
		.replace(/<[^>]*>/g, " ")
		.replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, " ")
		.replace(/[{}<>`]/g, " ")
		.replace(/\s+/g, " ")
		.trim()
		.slice(0, max);
}

/** A random order code like K7Q4-M2XP, without look-alike characters (0/O, 1/I/L). About 10^12 possibilities. */
export function orderRef(): string {
	const abc = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
	const a = new Uint8Array(8);
	crypto.getRandomValues(a);
	const c = Array.from(a, (b) => abc[b % abc.length]).join("");
	return `${c.slice(0, 4)}-${c.slice(4)}`;
}

/** How an order is named to people: its code, never the internal number. */
export const orderCode = (o: { ref?: string | null; id: number }) => o.ref ?? String(o.id);
