/**
 * Zad translations. One request = one language, chosen from ?lang=, then the zad_lang cookie,
 * then the browser's Accept-Language, then English. Pages call t("key") and never hold
 * language state themselves: the language travels with the request through AsyncLocalStorage.
 *
 * Adding a language: add it to LANGS, then add its strings below. Any missing string falls back
 * to English, so a partial translation never breaks a page.
 */
import { AsyncLocalStorage } from "node:async_hooks";
import { STRINGS } from "./strings.ts";
import { TL } from "./strings-tl.ts";

for (const [k, v] of Object.entries(TL)) if (STRINGS[k]) STRINGS[k].tl = v;

export const LANGS = {
	en: { name: "English", dir: "ltr", locale: "en-AE", font: null },
	ar: { name: "العربية", dir: "rtl", locale: "ar-AE-u-nu-latn", font: null },
	hi: { name: "हिन्दी", dir: "ltr", locale: "hi-IN-u-nu-latn", font: "Noto+Sans+Devanagari:wght@400;500;600;700" },
	ur: { name: "اردو", dir: "rtl", locale: "ur-PK-u-nu-latn", font: "Noto+Nastaliq+Urdu:wght@400;600;700" },
	ml: { name: "മലയാളം", dir: "ltr", locale: "ml-IN-u-nu-latn", font: "Noto+Sans+Malayalam:wght@400;500;600;700" },
	tl: { name: "Tagalog", dir: "ltr", locale: "fil-PH", font: null },
} as const;

export type Lang = keyof typeof LANGS;
export const LANG_CODES = Object.keys(LANGS) as Lang[];
export const isLang = (v: unknown): v is Lang => typeof v === "string" && v in LANGS;

interface Ctx {
	lang: Lang;
	url: URL;
	/** Design look (see theme.ts) and whether the visitor is previewing one. */
	theme?: string;
	preview?: boolean;
}
const store = new AsyncLocalStorage<Ctx>();

export const withLang = <T>(lang: Lang, url: URL, fn: () => T, look?: { theme: string; preview: boolean }): T => store.run({ lang, url, ...look }, fn);
export const getTheme = () => store.getStore()?.theme ?? "art";
export const isPreview = () => Boolean(store.getStore()?.preview);
/** A query parameter of the current request (for messages a redirect carries, such as ?error=). */
export const queryParam = (k: string) => store.getStore()?.url.searchParams.get(k) ?? null;
export const lang = (): Lang => store.getStore()?.lang ?? "en";
export const dir = () => LANGS[lang()].dir;
export const locale = () => LANGS[lang()].locale;
export const isRtl = () => dir() === "rtl";
/** Arabic-script UI (Arabic, Urdu): show Arabic product and stall names first. */
export const arabicFirst = () => lang() === "ar" || lang() === "ur";

/** Picks the language for a request. Returns whether it came from ?lang= (so the cookie should be set). */
export function pickLang(req: Request, url: URL): { lang: Lang; fromQuery: boolean } {
	const q = url.searchParams.get("lang");
	if (isLang(q)) return { lang: q, fromQuery: true };
	const cookie = /(?:^|;\s*)zad_lang=([a-z]{2})/.exec(req.headers.get("cookie") ?? "")?.[1];
	if (isLang(cookie)) return { lang: cookie, fromQuery: false };
	for (const part of (req.headers.get("accept-language") ?? "").split(",")) {
		const raw = part.trim().toLowerCase();
		if (raw.startsWith("fil") || raw.startsWith("tl")) return { lang: "tl", fromQuery: false };
		const code = raw.slice(0, 2);
		if (isLang(code)) return { lang: code, fromQuery: false };
	}
	return { lang: "en", fromQuery: false };
}

export const langCookie = (l: Lang) => `zad_lang=${l}; Path=/; Max-Age=31536000; SameSite=Lax; Secure`;

/** The current page's URL in another language (keeps the path and every other query parameter). */
export function hrefIn(l: Lang): string {
	const u = new URL(store.getStore()?.url ?? "https://zad.invalid/");
	u.searchParams.set("lang", l);
	return u.pathname + u.search;
}

type Vars = Record<string, string | number>;

/** Translates a key. {name}-style placeholders are filled from vars (already-escaped HTML is the caller's job). */
export function t(key: string, vars?: Vars): string {
	const entry = STRINGS[key];
	let s = entry ? (entry[lang()] ?? entry.en) : key;
	if (vars) for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
	return s;
}

/** A list value (e.g. search suggestions), split on "|". */
export const tl = (key: string) => t(key).split("|");

/** Strings the browser scripts need, for the current language. */
export function clientStrings(keys: string[]): Record<string, string> {
	return Object.fromEntries(keys.map((k) => [k, t(k)]));
}
