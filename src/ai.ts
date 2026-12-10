import { env } from "cloudflare:workers";

export const MODELS = {
	speech: "@cf/openai/whisper-large-v3-turbo",
	vision: "@cf/meta/llama-3.2-11b-vision-instruct",
	agent: "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
} as const;

const ai = () => env.AI as any;

function toBase64(bytes: Uint8Array): string {
	let s = "";
	const chunk = 0x8000;
	for (let i = 0; i < bytes.length; i += chunk) {
		s += String.fromCharCode(...bytes.subarray(i, i + chunk));
	}
	return btoa(s);
}

/** Voice note (any format WhatsApp sends, e.g. ogg/opus) to text. */
export async function transcribe(audio: ArrayBuffer): Promise<{ text: string; language?: string }> {
	const res = await ai().run(MODELS.speech, { audio: toBase64(new Uint8Array(audio)) });
	return { text: (res?.text ?? "").trim(), language: res?.transcription_info?.language };
}

/** Product photo to a draft listing. */
export async function describeProduct(image: ArrayBuffer, caption?: string): Promise<{
	name_en: string;
	name_ar: string;
	description: string;
}> {
	const prompt = `You are cataloguing a product photographed by a small seller in Al Dhafra, UAE (dates, honey, oud, bukhoor, Sadu weaving, Talli, sweets, spices, farm produce).
${caption ? `The seller's caption: "${caption}".` : ""}
Reply with JSON only: {"name_en": short English product name, "name_ar": short Arabic product name, "description": one factual English sentence a buyer would find useful}. Name date varieties (Khlas, Sukkari, Fard, Lulu, Khenaizi...) only if the caption says so.`;
	const run = (p: string) =>
		ai().run(MODELS.vision, { image: Array.from(new Uint8Array(image)), prompt: p, max_tokens: 300 });
	let res: any;
	try {
		res = await run(prompt);
	} catch (e) {
		// Meta's licence for this model must be accepted once per account.
		if (String(e).includes("agree")) {
			await ai().run(MODELS.vision, { prompt: "agree" });
			res = await run(prompt);
		} else throw e;
	}
	const parsed = parseJson(res?.response ?? res?.description ?? "");
	return {
		name_en: parsed?.name_en ?? "Product",
		name_ar: parsed?.name_ar ?? "منتج",
		description: parsed?.description ?? "",
	};
}

export interface ChatMessage {
	role: "system" | "user" | "assistant";
	content: string;
}

/** Runs the agent model and returns parsed JSON (with a schema when the model supports it). */
export async function agentJson<T>(messages: ChatMessage[], schema: object, maxTokens = 900): Promise<T> {
	let res: any;
	try {
		res = await ai().run(MODELS.agent, {
			messages,
			max_tokens: maxTokens,
			temperature: 0.2,
			response_format: { type: "json_schema", json_schema: schema },
		});
	} catch {
		res = await ai().run(MODELS.agent, { messages, max_tokens: maxTokens, temperature: 0.2 });
	}
	const r = res?.response;
	if (r && typeof r === "object") return r as T;
	const parsed = parseJson(String(r ?? ""));
	if (!parsed) throw new Error("Agent returned no JSON");
	return parsed as T;
}

export function parseJson(s: string): any {
	if (!s) return null;
	try {
		return JSON.parse(s);
	} catch {
		const m = s.match(/\{[\s\S]*\}/);
		if (!m) return null;
		try {
			return JSON.parse(m[0]);
		} catch {
			return null;
		}
	}
}
