import { env } from "cloudflare:workers";

export const MODELS = {
	speech: "@cf/openai/whisper-large-v3-turbo",
	agent: "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
} as const;

const ai = () => env.AI as any;

/** Workers AI fails now and then under load (rate limits, timeouts): retry with a short backoff before giving up. */
export async function runAI(model: string, input: unknown, tries = 3): Promise<any> {
	let last: unknown;
	for (let i = 0; i < tries; i++) {
		try {
			return await ai().run(model as any, input);
		} catch (e) {
			last = e;
			await new Promise((r) => setTimeout(r, 400 * 2 ** i));
		}
	}
	throw last;
}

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
	const res = await runAI(MODELS.speech, { audio: toBase64(new Uint8Array(audio)) });
	return { text: (res?.text ?? "").trim(), language: res?.transcription_info?.language };
}

export interface ChatMessage {
	role: "system" | "user" | "assistant";
	content: string;
}

/** Runs the agent model and returns parsed JSON (with a schema when the model supports it). */
export async function agentJson<T>(messages: ChatMessage[], _schema: object, maxTokens = 900, model: string = MODELS.agent): Promise<T> {
	// Strict json_schema mode made Llama drop array content (empty "actions"), so we ask
	// for JSON in the prompt and parse it, retrying once if the output is not JSON.
	let raw = "";
	for (let attempt = 0; attempt < 2; attempt++) {
		const res: any = await runAI(model, { messages, max_tokens: maxTokens, temperature: attempt ? 0 : 0.2 });
		const r = res?.response;
		if (r && typeof r === "object") return trimKeys(r) as T;
		raw = String(r ?? "");
		const parsed = parseJson(raw);
		if (parsed) return parsed as T;
	}
	throw new Error(`Agent returned no JSON: ${raw.slice(0, 220)}`);
}

/** Escapes raw control characters inside JSON strings: the model sometimes puts a real line break in a string. */
function escapeControlInStrings(s: string): string {
	let out = "";
	let inStr = false;
	let esc = false;
	for (const ch of s) {
		if (inStr) {
			if (esc) esc = false;
			else if (ch === "\\") esc = true;
			else if (ch === '"') inStr = false;
			else if (ch < " ") {
				out += ch === "\n" ? "\\n" : ch === "\t" ? "\\t" : "";
				continue;
			}
		} else if (ch === '"') inStr = true;
		out += ch;
	}
	return out;
}

/** Keys come back as "\nreply" now and then: trim every key so they read as written. */
function trimKeys(v: any): any {
	if (Array.isArray(v)) return v.map(trimKeys);
	if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k.trim(), trimKeys(x)]));
	return v;
}

export function parseJson(s: string): any {
	if (!s) return null;
	// Known slips: '],{"reply":…' (an extra "{" before reply), and a missing final "}".
	const repaired = s.replace(/\]\s*,\s*\{\s*"(\s*reply)"/g, '],"$1"').replace(/\}\s*\}\s*$/, "}");
	const tries = [s, s.match(/\{[\s\S]*\}/)?.[0], repaired, repaired.match(/\{[\s\S]*\}/)?.[0], repaired.trimEnd().endsWith('"') ? repaired + "}" : null].filter(Boolean) as string[];
	for (const t of tries) {
		for (const candidate of [t, escapeControlInStrings(t)]) {
			try {
				return trimKeys(JSON.parse(candidate));
			} catch {}
		}
	}
	return null;
}
