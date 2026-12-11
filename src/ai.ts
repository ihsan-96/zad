import { env } from "cloudflare:workers";

export const MODELS = {
	speech: "@cf/openai/whisper-large-v3-turbo",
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

export interface ChatMessage {
	role: "system" | "user" | "assistant";
	content: string;
}

/** Runs the agent model and returns parsed JSON (with a schema when the model supports it). */
export async function agentJson<T>(messages: ChatMessage[], _schema: object, maxTokens = 900, model: string = MODELS.agent): Promise<T> {
	// Strict json_schema mode made Llama drop array content (empty "actions"), so we ask
	// for JSON in the prompt and parse it, retrying once if the output is not JSON.
	for (let attempt = 0; attempt < 2; attempt++) {
		const res: any = await ai().run(model as any, { messages, max_tokens: maxTokens, temperature: attempt ? 0 : 0.2 });
		const r = res?.response;
		if (r && typeof r === "object") return r as T;
		const parsed = parseJson(String(r ?? ""));
		if (parsed) return parsed as T;
	}
	throw new Error("Agent returned no JSON");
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
