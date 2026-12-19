import { env } from "cloudflare:workers";
import { db } from "./db.ts";

/**
 * Courier runs for remote Al Dhafra towns. Quiqup's published fee schedule serves
 * Liwa, Ruwais, Ghayathi and Zayed City (Madinat Zayed) on Thursdays and Sundays.
 */
export const RUN_DAYS = [0, 4]; // Sunday, Thursday (getUTCDay)

export const REMOTE_TOWNS = ["Liwa", "Mezaira'a", "Madinat Zayed", "Ruwais", "Ghayathi", "Mirfa", "Sila", "Delma"];

/** Next run date that leaves at least one full day after the order is confirmed. */
export function nextPickupDate(from = new Date()): string {
	const d = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate()));
	d.setUTCDate(d.getUTCDate() + 2);
	while (!RUN_DAYS.includes(d.getUTCDay())) d.setUTCDate(d.getUTCDate() + 1);
	return d.toISOString().slice(0, 10);
}

const AR_DAYS = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];

/** "الخميس 17/12" for 2026-12-17. */
/** "Tuesday 22 Dec", for sellers who write to Zad in English. */
export function englishDay(isoDate: string): string {
	return new Date(`${isoDate}T00:00:00Z`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "short", timeZone: "UTC" });
}

export function arabicDay(isoDate: string): string {
	const d = new Date(`${isoDate}T00:00:00Z`);
	return `${AR_DAYS[d.getUTCDay()]} ${d.getUTCDate()}/${d.getUTCMonth() + 1}`;
}

export function deliveryFeeAed(): number {
	const n = Number(env.DELIVERY_FEE_AED);
	return Number.isFinite(n) ? n : 35;
}

/** Orders from the same town grouped on the same pickup run: one collection, many parcels. */
export async function runSummary(pickupDate: string) {
	const r = await db()
		.prepare(
			`SELECT s.town AS town, COUNT(*) AS orders, COUNT(DISTINCT o.seller_id) AS sellers
			 FROM orders o JOIN sellers s ON s.id = o.seller_id
			 WHERE o.pickup_date = ? AND o.status IN ('confirmed','booked')
			 GROUP BY s.town`,
		)
		.bind(pickupDate)
		.all<{ town: string; orders: number; sellers: number }>();
	return r.results;
}

/**
 * Books the courier. Until a Quiqup API key is issued this returns a manual booking
 * reference and the operator books by hand; the order flow is identical either way.
 */
export async function bookCourier(orderId: number): Promise<{ ref: string; mode: "api" | "manual" }> {
	if (!env.QUIQUP_API_KEY || env.QUIQUP_API_KEY === "none") return { ref: `MANUAL-${orderId}`, mode: "manual" };
	// Quiqup integration is enabled once the account and API key are confirmed.
	return { ref: `PENDING-API-${orderId}`, mode: "api" };
}
