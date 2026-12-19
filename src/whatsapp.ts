import { env } from "cloudflare:workers";

const GRAPH = "https://graph.facebook.com/v21.0";

export function whatsappConfigured(): boolean {
	const set = (v?: string) => Boolean(v && v !== "none");
	return set(env.WA_TOKEN) && set(env.WA_PHONE_NUMBER_ID);
}

/** Sends a text message. Returns false (and never throws) when WhatsApp is not set up or refuses. */
export async function sendText(to: string, body: string): Promise<boolean> {
	if (!whatsappConfigured()) return false;
	const res = await fetch(`${GRAPH}/${env.WA_PHONE_NUMBER_ID}/messages`, {
		method: "POST",
		headers: { Authorization: `Bearer ${env.WA_TOKEN}`, "Content-Type": "application/json" },
		body: JSON.stringify({
			messaging_product: "whatsapp",
			to,
			type: "text",
			text: { body: body.slice(0, 4000), preview_url: true },
		}),
	});
	if (!res.ok) console.error("WhatsApp send failed", res.status, await res.text());
	return res.ok;
}

/**
 * Sends an approved message template. Needed to reach a seller who has not messaged Zad in the last 24 hours.
 * Template parameters may not contain new lines, so they are flattened. Returns false (never throws) on failure.
 */
export async function sendTemplate(
	to: string,
	name: string,
	lang: string,
	bodyParams: string[],
	buttonPayloads: string[] = [],
): Promise<boolean> {
	if (!whatsappConfigured()) return false;
	const flat = (v: string) => v.replace(/\s+/g, " ").trim().slice(0, 900) || "-";
	const components: any[] = [{ type: "body", parameters: bodyParams.map((t) => ({ type: "text", text: flat(t) })) }];
	buttonPayloads.forEach((payload, index) =>
		components.push({ type: "button", sub_type: "quick_reply", index: String(index), parameters: [{ type: "payload", payload }] }),
	);
	const res = await fetch(`${GRAPH}/${env.WA_PHONE_NUMBER_ID}/messages`, {
		method: "POST",
		headers: { Authorization: `Bearer ${env.WA_TOKEN}`, "Content-Type": "application/json" },
		body: JSON.stringify({ messaging_product: "whatsapp", to, type: "template", template: { name, language: { code: lang }, components } }),
	});
	if (!res.ok) console.error("WhatsApp template failed", res.status, await res.text());
	return res.ok;
}

/** Downloads a media file (voice note, photo) sent to the business number. */
export async function downloadMedia(mediaId: string): Promise<{ bytes: ArrayBuffer; mime: string }> {
	const meta = await fetch(`${GRAPH}/${mediaId}`, { headers: { Authorization: `Bearer ${env.WA_TOKEN}` } });
	if (!meta.ok) throw new Error(`media lookup ${meta.status}`);
	const { url, mime_type } = (await meta.json()) as { url: string; mime_type: string };
	const file = await fetch(url, { headers: { Authorization: `Bearer ${env.WA_TOKEN}` } });
	if (!file.ok) throw new Error(`media download ${file.status}`);
	return { bytes: await file.arrayBuffer(), mime: mime_type };
}

export interface IncomingMessage {
	from: string;
	/** WhatsApp's message id (wamid...), used to ignore Meta's retries of the same message. */
	id?: string;
	kind: "text" | "audio" | "image" | "other";
	text?: string;
	mediaId?: string;
	caption?: string;
	/** Set when the seller taps a quick-reply button on a template, e.g. "confirm:12". */
	payload?: string;
}

/** Extracts messages from a WhatsApp webhook payload. */
export function parseWebhook(payload: any): IncomingMessage[] {
	const out: IncomingMessage[] = [];
	for (const entry of payload?.entry ?? []) {
		for (const change of entry?.changes ?? []) {
			for (const m of change?.value?.messages ?? []) {
				if (m.type === "text") out.push({ from: m.from, id: m.id, kind: "text", text: m.text?.body });
				else if (m.type === "audio") out.push({ from: m.from, id: m.id, kind: "audio", mediaId: m.audio?.id });
				// An audio file sent with "attach → document" (WhatsApp Desktop can't send a file as a voice note).
				else if (m.type === "document" && /^audio\//.test(m.document?.mime_type ?? ""))
					out.push({ from: m.from, id: m.id, kind: "audio", mediaId: m.document?.id });
				else if (m.type === "image")
					out.push({ from: m.from, id: m.id, kind: "image", mediaId: m.image?.id, caption: m.image?.caption });
				else if (m.type === "button")
					out.push({ from: m.from, id: m.id, kind: "text", text: m.button?.text, payload: m.button?.payload });
				else if (m.type === "interactive")
					out.push({
						from: m.from,
						id: m.id,
						kind: "text",
						text: m.interactive?.button_reply?.title ?? m.interactive?.list_reply?.title,
					});
				else out.push({ from: m.from, id: m.id, kind: "other" });
			}
		}
	}
	return out;
}
