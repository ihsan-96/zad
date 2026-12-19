import { themeFonts, themeHead, themeSwitch } from "./theme.ts";
import { env } from "cloudflare:workers";
/**
 * Zad design system: tokens, components and icons shared by every page.
 * Plain CSS and inline SVG, no build step and no client framework.
 * Direction-aware: every layout rule uses logical properties, so Arabic and Urdu mirror correctly.
 */
import { LANG_CODES, LANGS, dir, hrefIn, lang, locale, t } from "./i18n.ts";

export const esc = (s: unknown) =>
	String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/* ------------------------------------------------------------------ icons */

const ICONS: Record<string, string> = {
	search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
	camera: '<path d="M14.5 4h-5L7.5 6.5H4a2 2 0 0 0-2 2V18a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V8.5a2 2 0 0 0-2-2h-3.5z"/><circle cx="12" cy="13" r="3.5"/>',
	pin: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
	home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
	star: '<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3 6.4 20.2l1.1-6.2L3 9.6l6.2-.9z"/>',
	phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/>',
	phoneOff: '<path d="M10.7 13.3a16 16 0 0 0 3.4 2.6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.4 19.4 0 0 1-3.3-2.7m-2.6-3.4A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9"/><path d="M22 2 2 22"/>',
	message: '<path d="M21 11.5a8.4 8.4 0 0 1-12.3 7.4L3 21l2-5.5A8.4 8.4 0 1 1 21 11.5Z"/>',
	check: '<path d="M20 6 9 17l-5-5"/>',
	checkCircle: '<circle cx="12" cy="12" r="9"/><path d="m8.5 12 2.5 2.5 5-5"/>',
	x: '<path d="M18 6 6 18M6 6l12 12"/>',
	xCircle: '<circle cx="12" cy="12" r="9"/><path d="m15 9-6 6m0-6 6 6"/>',
	truck: '<path d="M14 18V6a1 1 0 0 0-1-1H3a1 1 0 0 0-1 1v11a1 1 0 0 0 1 1h1m10 0h-4m4 0h1m4 0h2a1 1 0 0 0 1-1v-4.6a1 1 0 0 0-.2-.6L19 9.4a1 1 0 0 0-.8-.4H14"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="18" r="2"/>',
	package: '<path d="m7.5 4.3 9 5.2M21 8v8a2 2 0 0 1-1 1.7l-7 4a2 2 0 0 1-2 0l-7-4A2 2 0 0 1 3 16V8a2 2 0 0 1 1-1.7l7-4a2 2 0 0 1 2 0l7 4A2 2 0 0 1 21 8Z"/><path d="M3.3 7 12 12l8.7-5M12 22V12"/>',
	clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
	upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/>',
	chevronRight: '<path d="m9 18 6-6-6-6"/>',
	chevronLeft: '<path d="m15 18-6-6 6-6"/>',
	store: '<path d="M3 9 4.5 4h15L21 9M3 9v11h18V9M3 9h18M9 20v-6h6v6"/>',
	badge: '<path d="M12 2.5 14.6 4l3-.2.9 2.9 2.4 1.8-1 2.8 1 2.8-2.4 1.8-.9 2.9-3-.2L12 21.5 9.4 20l-3 .2-.9-2.9-2.4-1.8 1-2.8-1-2.8 2.4-1.8.9-2.9 3 .2z"/><path d="m8.8 12 2.2 2.2 4.2-4.4"/>',
	users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
	qr: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM20 14v.01M14 20h.01M17 17h3v3h-3z"/>',
	printer: '<path d="M6 9V3h12v6M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="7"/>',
	info: '<circle cx="12" cy="12" r="9"/><path d="M12 16v-4M12 8h.01"/>',
	alert: '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0ZM12 9v4M12 17h.01"/>',
	link: '<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>',
	share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/>',
	wallet: '<path d="M19 7V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-3"/><path d="M21 11h-5a2 2 0 0 0 0 4h5z"/>',
	globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18 14 14 0 0 1 0-18"/>',
	inbox: '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.5 5.1 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.5-6.9A2 2 0 0 0 16.8 4H7.2a2 2 0 0 0-1.7 1.1Z"/>',
	repeat: '<path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14M7 22l-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>',
	sparkle: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4"/>',
	terminal: '<path d="m4 17 6-6-6-6M12 19h8"/>',
	grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
	external: '<path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
	copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
	mic: '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0M12 17v4M8 21h8"/>',
	send: '<path d="m22 2-7 20-4-9-9-4 20-7z"/><path d="M22 2 11 13"/>',
	paperclip: '<path d="m21.4 11.1-9.2 9.2a6 6 0 0 1-8.5-8.5l9.2-9.2a4 4 0 0 1 5.7 5.7l-9.2 9.2a2 2 0 0 1-2.8-2.8l8.5-8.5"/>',
	stop: '<rect x="6" y="6" width="12" height="12" rx="2"/>',
	heart: '<path d="M19.5 12.6 12 20l-7.5-7.4A4.9 4.9 0 0 1 12 6a4.9 4.9 0 0 1 7.5 6.6z"/>',
	heartFill: '<path fill="currentColor" d="M19.5 12.6 12 20l-7.5-7.4A4.9 4.9 0 0 1 12 6a4.9 4.9 0 0 1 7.5 6.6z"/>',
	user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
	logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
	arrowLeft: '<path d="M19 12H5M12 19l-7-7 7-7"/>',
	filter: '<path d="M3 5h18M6 12h12M10 19h4"/>',
	minus: '<path d="M5 12h14"/>',
	plus: '<path d="M12 5v14M5 12h14"/>',
	github: '<path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.1-1.3-.3-2.5-1-3.5.3-1.2.3-2.4 0-3.5 0 0-1 0-3 1.5a10.3 10.3 0 0 0-5.5 0C7.5 2 6.5 2 6.5 2c-.3 1.1-.3 2.3 0 3.5a5.4 5.4 0 0 0-1 3.5c0 3.5 3 5.5 6 5.5-.4.5-.7 1-.8 1.6-.2.6-.2 1.3-.2 1.9v4"/><path d="M9 18c-4.5 2-5-2-7-2"/>',
};

export const icon = (name: keyof typeof ICONS | string, size = 16, cls = "") =>
	`<svg class="i${cls ? " " + cls : ""}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] ?? ""}</svg>`;

/* ------------------------------------------------------------- formatting */

/** Money in the reader's language: "AED 35" / "35 درهم" / "35 درہم". Digits stay Latin, as on UAE price tags. */
export const aed = (n: number | null | undefined) => {
	if (n == null) return "—";
	const v = Number(n).toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
	const l = lang();
	return l === "ar" ? `${v} درهم` : l === "ur" ? `${v} درہم` : `AED ${v}`;
};

/** D1 stores UTC as "YYYY-MM-DD HH:MM:SS"; show it in UAE time. */
export function when(utc: string | null | undefined, withTime = true) {
	if (!utc) return "—";
	const d = new Date(utc.includes("T") ? utc : utc.replace(" ", "T") + "Z");
	if (Number.isNaN(d.getTime())) return esc(utc);
	return d.toLocaleString(lang() === "en" ? "en-GB" : locale(), {
		timeZone: "Asia/Dubai",
		day: "numeric",
		month: "short",
		...(withTime ? { hour: "2-digit", minute: "2-digit", hour12: false } : {}),
	});
}

/** "Thu 17 Dec" for 2026-12-17. */
export function day(iso: string | null | undefined) {
	if (!iso) return "—";
	const d = new Date(`${iso}T00:00:00Z`);
	if (Number.isNaN(d.getTime())) return esc(iso);
	return d.toLocaleDateString(lang() === "en" ? "en-GB" : locale(), { timeZone: "UTC", weekday: "long", day: "numeric", month: "short" });
}

/* ------------------------------------------------------------- components */

type Tone = "neutral" | "success" | "warning" | "danger" | "info" | "brand";

/** Zad's WhatsApp number and its state, from the worker config (WA_MODE, WA_NUMBER): switching to the real number needs no code change. */
export const waMode = (): "test" | "live" | "off" => {
	const m = String(env.WA_MODE ?? "off");
	return m === "live" || m === "test" ? m : "off";
};
export const waNumber = () => String(env.WA_NUMBER ?? "").replace(/\D/g, "");
export const waPretty = () => {
	const n = waNumber();
	return n.startsWith("971") ? `+971 ${n.slice(3, 5)} ${n.slice(5, 8)} ${n.slice(8)}` : n.startsWith("1") ? `+1 ${n.slice(1, 4)} ${n.slice(4, 7)} ${n.slice(7)}` : `+${n}`;
};

export const badge = (text: string, tone: Tone = "neutral", ico?: string) =>
	`<span class="badge badge-${tone}">${ico ? icon(ico, 12) : `<span class="dot"></span>`}${text}</span>`;

export const alert = (body: string, tone: Exclude<Tone, "brand"> = "info", title?: string) =>
	`<div class="alert alert-${tone}" role="${tone === "danger" ? "alert" : "status"}">${icon(tone === "success" ? "checkCircle" : tone === "danger" ? "xCircle" : tone === "warning" ? "alert" : "info", 18)}<div>${title ? `<div class="alert-title">${title}</div>` : ""}<div>${body}</div></div></div>`;

export const empty = (ico: string, title: string, body = "", action = "") =>
	`<div class="empty">${icon(ico, 22)}<div class="empty-title">${title}</div>${body ? `<p>${body}</p>` : ""}${action}</div>`;

/** Arabic text inline: right-to-left with the Arabic face. */
export const ar = (s: unknown, tag = "span", cls = "") => `<${tag} lang="ar" dir="rtl" class="ar${cls ? " " + cls : ""}">${esc(s)}</${tag}>`;

/** Initials tile when a stall has no photo yet. */
export function monogram(name: string | null | undefined, size: "sm" | "md" | "lg" = "md") {
	const n = String(name ?? "").trim();
	const letters = /[؀-ۿ]/.test(n)
		? n.replace(/^ال/, "").slice(0, 1)
		: n
				.split(/\s+/)
				.filter(Boolean)
				.slice(0, 2)
				.map((w) => w[0]!.toUpperCase())
				.join("");
	const hue = [...n].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 5, 0);
	return `<div class="mono mono-${size} mono-h${hue}" aria-hidden="true">${esc(letters || "Z")}</div>`;
}

/* ------------------------------------------------------------------ shell */

/** Latin and Arabic faces always; the script of the current language (Devanagari, Nastaliq, Malayalam) only when needed. */
const fontsHref = () => {
	const extra = LANGS[lang()].font;
	return `https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;500;600;700&family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&family=IBM+Plex+Mono:wght@400;500${extra ? `&family=${extra}` : ""}${themeFonts()}&display=swap`;
};

export const CSS = `
:root{
--bg:#f7f7f5;--surface:#fff;--subtle:#f2f1ee;--hover:#ecebe7;
--border:#e4e2dd;--border-strong:#d3d0c9;
--text:#1a1917;--text-2:#55524c;--text-3:#86827a;
--brand:#9a3b16;--brand-hover:#7f3011;--brand-soft:#fbf1ec;--brand-border:#f0d6c8;
--success:#15703f;--success-soft:#ecf7f0;--success-border:#c7e6d3;
--warning:#9a5b00;--warning-soft:#fdf6e7;--warning-border:#f1dcae;
--danger:#b42318;--danger-soft:#fdf0ef;--danger-border:#f5c9c4;
--info:#1d4f91;--info-soft:#eef4fc;--info-border:#cbdcf3;
--r-sm:6px;--r:8px;--r-lg:12px;
--sh-xs:0 1px 2px rgba(20,18,15,.05);--sh-sm:0 1px 3px rgba(20,18,15,.07),0 1px 2px rgba(20,18,15,.04);--sh-md:0 6px 16px -4px rgba(20,18,15,.1),0 2px 4px rgba(20,18,15,.04);
--font:"IBM Plex Sans","IBM Plex Sans Arabic",ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif;
--font-ar:"IBM Plex Sans Arabic","IBM Plex Sans",ui-sans-serif,system-ui,sans-serif;
--mono:"IBM Plex Mono",ui-monospace,SFMono-Regular,Menlo,monospace;
--focus:0 0 0 3px rgba(154,59,22,.22);
}
*,*::before,*::after{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;min-height:100vh;display:flex;flex-direction:column;font-family:var(--font);font-size:15px;line-height:1.5;color:var(--text);background:var(--bg);-webkit-font-smoothing:antialiased;text-rendering:optimizeLegibility}
[lang=ar],.ar{font-family:var(--font-ar)}
html[lang=hi]{--font:"IBM Plex Sans","Noto Sans Devanagari",ui-sans-serif,system-ui,sans-serif}
html[lang=ml]{--font:"IBM Plex Sans","Noto Sans Malayalam",ui-sans-serif,system-ui,sans-serif}
html[lang=ur]{--font:"Noto Nastaliq Urdu","IBM Plex Sans Arabic",ui-sans-serif,system-ui,sans-serif}
html[lang=ur] body{line-height:2.05;font-size:16px}
html[lang=ur] h1,html[lang=ur] h2,html[lang=ur] h3{line-height:1.9}
html[lang=ur] .logo-txt{font-family:"IBM Plex Sans Arabic",ui-sans-serif,system-ui,sans-serif;line-height:1.35}html[lang=ur] .logo-txt small{line-height:1.5}
html[lang=ur] .btn,html[lang=ur] .badge,html[lang=ur] .chip{line-height:1.6;height:auto;min-height:var(--h,22px);padding-block:4px}
html[lang=ar] body{line-height:1.7}
/* Letter-spacing and capitals are Latin conventions: they break joined scripts and mean nothing in Indic ones. */
html:not([lang=en]) .eyebrow,html:not([lang=en]) .answer-label,html:not([lang=en]) h1,html:not([lang=en]) h2,html:not([lang=en]) h3,html:not([lang=en]) .logo,html:not([lang=en]) .hero h1{letter-spacing:0!important;text-transform:none!important}
[dir=rtl] .flip,[dir=rtl] .crumbs .i{transform:scaleX(-1)}
[lang=ar] h1,[lang=ar] h2,[lang=ar] h3,[lang=ar] .eyebrow,.ar .eyebrow,h1.ar,[lang=ar].eyebrow{letter-spacing:0;text-transform:none}
img{max-width:100%;display:block}
a{color:var(--brand);text-decoration:none}a:hover{text-decoration:underline;text-underline-offset:2px}
h1,h2,h3,h4{margin:0;font-weight:600;letter-spacing:-.011em;line-height:1.25}
h1{font-size:26px}h2{font-size:18px}h3{font-size:15px}
p{margin:0}
.i{flex:none;vertical-align:middle}
.hidden{display:none!important}
.skip:focus{position:fixed;inset-inline-start:12px;top:12px;width:auto;height:auto;clip:auto;z-index:60;background:var(--surface);padding:8px 12px;border-radius:var(--r-sm);box-shadow:var(--focus)}
.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.muted{color:var(--text-2)}.faint{color:var(--text-3)}.small{font-size:13px}.xs{font-size:12px}
.num{font-variant-numeric:tabular-nums}.mono-t{font-family:var(--mono);font-size:13px}
.stack>*+*{margin-top:var(--gap,12px)}
.cluster{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.between{display:flex;justify-content:space-between;align-items:center;gap:12px}

/* topbar */
.topbar{background:var(--surface);border-bottom:1px solid var(--border);position:sticky;top:0;z-index:20}
.topbar-in{max-width:1160px;margin:0 auto;height:60px;padding:0 20px;display:flex;align-items:center;gap:20px}
.logo{display:flex;align-items:center;gap:10px;color:var(--text);font-weight:600;font-size:16px;letter-spacing:-.01em}
.logo:hover{text-decoration:none}
.logo-mark{width:30px;height:30px;border-radius:7px;background:var(--brand);color:#fff;display:grid;place-items:center;font-family:var(--font-ar);font-weight:700;font-size:17px;line-height:1;padding-bottom:3px}
.logo-sub{color:var(--text-3);font-weight:400;font-size:13px;padding-inline-start:12px;border-inline-start:1px solid var(--border);margin-inline-start:2px}
.nav{display:flex;gap:2px;margin-inline-start:auto}
.nav a{display:flex;align-items:center;gap:7px;padding:7px 11px;border-radius:var(--r-sm);color:var(--text-2);font-size:14px;font-weight:500}
.nav a:hover{background:var(--subtle);color:var(--text);text-decoration:none}
.nav a[aria-current=page]{color:var(--text);background:var(--subtle)}
@media (max-width:720px){.logo-sub{display:none}.nav a span{display:none}.nav a{padding:8px}.topbar-in{padding:0 14px;gap:10px}}

/* language switcher (works without JavaScript: a details menu of plain links) */
.langs{position:relative}
.lang-toggle{display:grid;place-items:center;min-width:40px;height:36px;padding:0 10px;border-radius:var(--r-sm);border:1px solid var(--border);color:var(--text);font-size:14px;font-weight:600;margin-inline-start:auto}
.nav+.lang-toggle{margin-inline-start:0}
.lang-toggle:hover{background:var(--subtle);text-decoration:none}
.lang-toggle[lang=ar]{font-family:var(--font-ar);font-size:17px}
.langs summary .lcode{font-weight:600;font-size:13.5px;min-width:16px;text-align:center}
.langs summary{display:flex;align-items:center;gap:6px;height:36px;padding:0 10px;border-radius:var(--r-sm);border:1px solid var(--border);color:var(--text-2);font-size:14px;font-weight:500;cursor:pointer;list-style:none;user-select:none}
.langs summary::-webkit-details-marker{display:none}
.langs summary:hover{background:var(--subtle);color:var(--text)}
.langs summary:focus-visible{outline:0;box-shadow:var(--focus)}
.langs[open] summary{background:var(--subtle);color:var(--text)}
.langs-menu{position:absolute;inset-inline-end:0;top:calc(100% + 6px);min-width:180px;background:var(--surface);border:1px solid var(--border);border-radius:var(--r);box-shadow:var(--sh-md);padding:6px;z-index:40}
.langs-menu a{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:9px 10px;border-radius:var(--r-sm);color:var(--text);font-size:15px;min-height:40px}
.langs-menu a:hover{background:var(--subtle);text-decoration:none}
.langs-menu a[aria-current=true]{background:var(--brand-soft);color:var(--brand);font-weight:600}
.langs-menu .code{font-size:12px;color:var(--text-3);font-family:var(--mono)}
@media (max-width:720px){.langs summary{padding:0 9px}}

/* layout */
.page{width:100%;max-width:1160px;margin:0 auto;padding:28px 20px 56px}
.page-narrow{max-width:760px}
.page-head{display:flex;justify-content:space-between;align-items:flex-end;gap:16px;margin-bottom:20px;flex-wrap:wrap}
.page-head p{margin-top:4px}
.eyebrow{font-size:12px;font-weight:600;letter-spacing:.06em;text-transform:uppercase;color:var(--text-3)}
.crumbs{display:flex;align-items:center;gap:6px;font-size:13px;color:var(--text-3);margin-bottom:14px}
.crumbs a{color:var(--text-2)}
.grid-main{display:grid;grid-template-columns:minmax(0,1fr) 360px;gap:24px;align-items:start}
.sticky{position:sticky;top:80px}
@media (max-width:960px){.grid-main{grid-template-columns:minmax(0,1fr)}.sticky{position:static}}
.section-title{display:flex;align-items:center;justify-content:space-between;gap:6px 12px;margin:0 0 12px;flex-wrap:wrap}
.section-title h2{white-space:nowrap}
.section-title h2{font-size:16px}
.count{display:inline-block;min-width:22px;padding:1px 7px;border-radius:99px;background:var(--subtle);border:1px solid var(--border);font-size:12px;font-weight:500;color:var(--text-2);text-align:center;margin-inline-start:6px;vertical-align:2px}

/* surfaces */
.panel{background:var(--surface);border:1px solid var(--border);border-radius:var(--r-lg);box-shadow:var(--sh-xs)}
.panel-head{padding:16px 20px;border-bottom:1px solid var(--border);display:flex;justify-content:space-between;align-items:center;gap:12px}
.panel-head h2,.panel-head h3{font-size:15px}
.panel-head p{font-size:13px;color:var(--text-2);margin-top:2px}
.panel-body{padding:20px}
.panel-foot{padding:14px 20px;border-top:1px solid var(--border);background:var(--subtle);border-radius:0 0 var(--r-lg) var(--r-lg)}
.panel+.panel{margin-top:16px}
.divider{height:1px;background:var(--border);margin:16px 0;border:0}

/* buttons */
.btn{--h:38px;display:inline-flex;align-items:center;justify-content:center;gap:8px;height:var(--h);padding:0 14px;border-radius:var(--r-sm);border:1px solid transparent;font:inherit;font-size:14px;font-weight:500;line-height:1;cursor:pointer;white-space:nowrap;text-decoration:none!important;transition:background .12s,border-color .12s,box-shadow .12s,color .12s}
.btn:focus-visible{outline:0;box-shadow:var(--focus)}
.btn:disabled,.btn[aria-busy=true]{opacity:.6;cursor:not-allowed}
.btn-primary{background:var(--brand);color:#fff;box-shadow:var(--sh-xs),inset 0 1px 0 rgba(255,255,255,.08)}.btn-primary:hover{background:var(--brand-hover)}
.btn-secondary{background:var(--surface);color:var(--text);border-color:var(--border-strong);box-shadow:var(--sh-xs)}.btn-secondary:hover{background:var(--subtle)}
.btn-ghost{background:transparent;color:var(--text-2)}.btn-ghost:hover{background:var(--subtle);color:var(--text)}
.btn-success{background:var(--success);color:#fff}.btn-success:hover{filter:brightness(.93)}
.btn-danger-ghost{background:var(--surface);color:var(--danger);border-color:var(--border-strong)}.btn-danger-ghost:hover{background:var(--danger-soft);border-color:var(--danger-border)}
.btn-sm{--h:32px;padding:0 10px;font-size:13px}
.btn-lg{--h:46px;padding:0 20px;font-size:15px}
.btn-block{width:100%}
.btn .spin{display:none}.btn[aria-busy=true] .spin{display:inline-block}.btn[aria-busy=true] .i:not(.spin){display:none}
.spin{width:14px;height:14px;border-radius:50%;border:2px solid currentColor;border-right-color:transparent;animation:spin .7s linear infinite}
@keyframes spin{to{transform:rotate(360deg)}}

/* forms */
.field{display:block}.field+.field{margin-top:14px}
.label{display:block;font-size:13px;font-weight:500;color:var(--text);margin-bottom:6px}
.label .opt{font-weight:400;color:var(--text-3)}
.hint{font-size:12px;color:var(--text-3);margin-top:5px}
.input,.select,.textarea{display:block;width:100%;height:40px;padding:0 12px;font:inherit;font-size:14px;color:var(--text);background:var(--surface);border:1px solid var(--border-strong);border-radius:var(--r-sm);box-shadow:var(--sh-xs);transition:border-color .12s,box-shadow .12s;appearance:none;-webkit-appearance:none}
.textarea{height:auto;min-height:76px;padding:10px 12px;resize:vertical;line-height:1.45}
.select{padding-inline-end:34px;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' fill='none' stroke='%2386827a' stroke-width='2' stroke-linecap='round' viewBox='0 0 24 24'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E");background-repeat:no-repeat;background-position:right 10px center}
[dir=rtl] .select{background-position:left 10px center}
.input::placeholder,.textarea::placeholder{color:var(--text-3)}
.input:hover,.select:hover,.textarea:hover{border-color:#bdb9b0}
.input:focus,.select:focus,.textarea:focus{outline:0;border-color:var(--brand);box-shadow:var(--focus)}
input[type=file].input{height:auto;padding:6px}
input[type=file]::file-selector-button{font:inherit;font-size:13px;font-weight:500;height:28px;padding:0 10px;margin-inline-end:10px;border:1px solid var(--border-strong);border-radius:5px;background:var(--surface);color:var(--text);cursor:pointer}
input[type=file]::file-selector-button:hover{background:var(--subtle)}
.row2{display:grid;grid-template-columns:1fr 1fr;gap:12px}.row2>.field+.field{margin-top:0}
@media (max-width:560px){.row2{grid-template-columns:1fr}.row2>.field+.field{margin-top:14px}}
.check{display:flex;gap:10px;align-items:flex-start;font-size:14px;color:var(--text-2);cursor:pointer}
.check input{width:16px;height:16px;margin:2px 0 0;accent-color:var(--brand);flex:none}
.input-icon{position:relative}.input-icon .i{position:absolute;inset-inline-start:12px;top:50%;transform:translateY(-50%);color:var(--text-3);pointer-events:none}
.input-icon .input{padding-inline-start:36px}

/* search hero */
.hero{background:var(--surface);border-bottom:1px solid var(--border)}
.hero-in{max-width:1160px;margin:0 auto;padding:44px 20px 36px}
.hero h1{font-size:34px;letter-spacing:-.022em;max-width:640px}
.hero .lead{font-size:16px;color:var(--text-2);max-width:620px;margin-top:10px}
.search{display:flex;align-items:center;gap:8px;max-width:720px;margin-top:24px;background:var(--surface);border:1px solid var(--border-strong);border-radius:10px;padding:5px 5px 5px 14px;box-shadow:var(--sh-sm);transition:border-color .12s,box-shadow .12s}
[dir=rtl] .search{padding:5px 14px 5px 5px}
.search:focus-within{border-color:var(--brand);box-shadow:var(--focus),var(--sh-sm)}
.search .i{color:var(--text-3)}
.search input{flex:1;min-width:0;border:0;outline:0;font:inherit;font-size:16px;height:42px;background:transparent;color:var(--text)}
.search input::placeholder{color:var(--text-3)}
.chips{display:flex;flex-wrap:wrap;gap:8px;margin-top:14px;align-items:center}
.chip{display:inline-flex;align-items:center;gap:6px;height:30px;padding:0 12px;border-radius:99px;border:1px solid var(--border);background:var(--surface);color:var(--text-2);font:inherit;font-size:13px;cursor:pointer;transition:background .12s,border-color .12s}
.chip:hover{background:var(--subtle);border-color:var(--border-strong);color:var(--text)}
.facts{display:flex;flex-wrap:wrap;gap:8px 24px;margin-top:26px;padding-top:20px;border-top:1px solid var(--border);font-size:13px;color:var(--text-2)}
.facts span{display:inline-flex;align-items:center;gap:8px}.facts .i{color:var(--text-3)}
@media (max-width:720px){.hero-in{padding:28px 16px 24px}.hero h1{font-size:26px}.hero .lead{font-size:15px}.search input{font-size:16px;height:40px}}

.answer{margin-top:20px;max-width:720px}
.answer-box{border:1px solid var(--border);border-radius:10px;background:var(--subtle);padding:14px 16px}
.answer-label{display:flex;align-items:center;gap:6px;font-size:12px;font-weight:600;letter-spacing:.04em;text-transform:uppercase;color:var(--text-3);margin-bottom:6px}
.answer-text{font-size:15px;color:var(--text)}
.answer .list{margin-top:12px}

/* stall rows */
.list{background:var(--surface);border:1px solid var(--border);border-radius:var(--r-lg);overflow:hidden;box-shadow:var(--sh-xs)}
.stall{display:flex;gap:14px;align-items:center;padding:14px 16px;color:inherit;border-top:1px solid var(--border);transition:background .12s}
.stall:first-child{border-top:0}
.stall:hover{background:#fbfbfa;text-decoration:none}
.stall-body{flex:1;min-width:0}
.stall-name{display:flex;align-items:baseline;flex-wrap:wrap;gap:4px 10px;font-weight:600;font-size:15px;color:var(--text)}
.alt{color:var(--text-2);font-weight:400;font-size:.92em}
.stall-name .ar{font-weight:500;color:var(--text-2);font-size:14px}
.stall-about{color:var(--text-2);font-size:13.5px;margin-top:2px;display:-webkit-box;-webkit-line-clamp:1;-webkit-box-orient:vertical;overflow:hidden}
.meta{display:flex;flex-wrap:wrap;align-items:center;gap:6px 14px;margin-top:6px;font-size:13px;color:var(--text-3)}
.meta>span{display:inline-flex;align-items:center;gap:5px}
.stall>.i{color:var(--text-3)}
[dir=rtl] .stall>.i{transform:scaleX(-1)}
.thumb{width:52px;height:52px;border-radius:var(--r);object-fit:cover;flex:none;border:1px solid var(--border)}
.mono{display:grid;place-items:center;flex:none;border-radius:var(--r);font-weight:600;letter-spacing:.02em;border:1px solid rgba(0,0,0,.04)}
.mono-sm{width:40px;height:40px;font-size:14px}.mono-md{width:52px;height:52px;font-size:17px}.mono-lg{width:72px;height:72px;font-size:24px;border-radius:var(--r-lg)}
.mono-h0{background:#f6ece4;color:#8a4a24}.mono-h1{background:#eaf0ea;color:#3d6346}.mono-h2{background:#ecedf4;color:#454c7a}.mono-h3{background:#f4efe1;color:#7a6326}.mono-h4{background:#eeeceb;color:#5a5550}

/* badges */
.badge{display:inline-flex;align-items:center;gap:5px;height:22px;padding:0 8px;border-radius:99px;font-size:12px;font-weight:500;white-space:nowrap;border:1px solid}
.badge .dot{width:6px;height:6px;border-radius:50%;background:currentColor}
.badge-neutral{background:var(--subtle);color:var(--text-2);border-color:var(--border)}
.badge-success{background:var(--success-soft);color:var(--success);border-color:var(--success-border)}
.badge-warning{background:var(--warning-soft);color:var(--warning);border-color:var(--warning-border)}
.badge-danger{background:var(--danger-soft);color:var(--danger);border-color:var(--danger-border)}
.badge-info{background:var(--info-soft);color:var(--info);border-color:var(--info-border)}
.badge-brand{background:var(--brand-soft);color:var(--brand);border-color:var(--brand-border)}

/* alerts */
.alert{display:flex;gap:10px;align-items:flex-start;padding:12px 14px;border-radius:var(--r);border:1px solid;font-size:13.5px;line-height:1.5}
.alert>.i{margin-top:1px}
.alert-title{font-weight:600;margin-bottom:2px}
.alert-info{background:var(--info-soft);border-color:var(--info-border);color:#1e3a63}.alert-info>.i{color:var(--info)}
.alert-success{background:var(--success-soft);border-color:var(--success-border);color:#0f4a2b}.alert-success>.i{color:var(--success)}
.alert-warning{background:var(--warning-soft);border-color:var(--warning-border);color:#6b4000}.alert-warning>.i{color:var(--warning)}
.alert-danger{background:var(--danger-soft);border-color:var(--danger-border);color:#7a1a12}.alert-danger>.i{color:var(--danger)}
.alert-neutral{background:var(--subtle);border-color:var(--border);color:var(--text-2)}

/* empty states */
.empty{text-align:center;padding:36px 20px;color:var(--text-2)}
.empty>.i{color:var(--text-3);padding:10px;box-sizing:content-box;border:1px solid var(--border);border-radius:10px;background:var(--surface);box-shadow:var(--sh-xs)}
.empty-title{font-weight:600;color:var(--text);margin-top:12px}
.empty p{font-size:14px;margin:4px auto 0;max-width:360px}
.empty .btn{margin-top:14px}

/* dropzone */
.drop{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;gap:6px;padding:22px 16px;border:1.5px dashed var(--border-strong);border-radius:var(--r);background:var(--subtle);cursor:pointer;transition:border-color .12s,background .12s}
.drop:hover,.drop.over{border-color:var(--brand);background:var(--brand-soft)}
.drop input{position:absolute;inset:0;opacity:0;cursor:pointer;width:100%}
.drop .i{color:var(--text-2)}
.drop-title{font-size:14px;font-weight:500}
.drop-hint{font-size:12px;color:var(--text-3)}
.drop.has .drop-title{color:var(--brand)}
.drop-preview{width:100%;max-height:160px;object-fit:cover;border-radius:var(--r-sm);display:none}
.drop.has .drop-preview{display:block}.drop.has>.i{display:none}

/* steps */
.steps{list-style:none;margin:0;padding:0;counter-reset:s}
.steps li{position:relative;padding-inline-start:36px;padding-bottom:16px;font-size:14px;color:var(--text-2);counter-increment:s}
.steps li:last-child{padding-bottom:0}
.steps li::before{content:counter(s);position:absolute;inset-inline-start:0;top:0;width:24px;height:24px;border-radius:50%;background:var(--subtle);border:1px solid var(--border-strong);display:grid;place-items:center;font-size:12px;font-weight:600;color:var(--text)}
.steps li::after{content:"";position:absolute;inset-inline-start:11.5px;top:28px;bottom:4px;width:1px;background:var(--border)}
.steps li:last-child::after{display:none}
.steps b{display:block;color:var(--text);font-weight:600;margin-bottom:1px}

/* stall header */
.stall-head{display:flex;gap:18px;align-items:flex-start}
.stall-head .thumb{width:72px;height:72px;border-radius:var(--r-lg)}
.stall-title{display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 12px}
.stall-title .ar{font-size:20px;font-weight:500;color:var(--text-2)}
.stall-actions{display:flex;gap:8px;margin-inline-start:auto;flex:none}
@media (max-width:720px){.stall-head{flex-wrap:wrap}.stall-actions{margin-inline-start:0;width:100%}.stall-actions .btn{flex:1}.stall-title h1{font-size:22px}}
.gallery{display:flex;gap:8px;overflow-x:auto;padding:16px 20px;border-top:1px solid var(--border);scroll-snap-type:x mandatory}
.gallery img{height:132px;width:auto;border-radius:var(--r);border:1px solid var(--border);scroll-snap-align:start}

/* products */
.prod{display:flex;align-items:center;gap:14px;padding:14px 20px;border-top:1px solid var(--border)}
.prod:first-child{border-top:0}
.prod.off{opacity:.55}
.prod .thumb{width:44px;height:44px}
.prod-body{flex:1;min-width:0}
.prod-name{font-weight:500;display:flex;flex-wrap:wrap;gap:2px 8px;align-items:baseline}
.prod-name .ar{color:var(--text-2);font-size:14px;font-weight:400}
.prod-price{font-size:13.5px;color:var(--text-2);margin-top:1px}
.prod-price b{color:var(--text);font-weight:600}
.stepper{display:inline-flex;align-items:center;border:1px solid var(--border-strong);border-radius:var(--r-sm);background:var(--surface);box-shadow:var(--sh-xs);flex:none;overflow:hidden}
.stepper button{width:34px;height:34px;display:grid;place-items:center;border:0;background:transparent;color:var(--text-2);cursor:pointer}
.stepper button:hover:not(:disabled){background:var(--subtle);color:var(--text)}
.stepper button:disabled{opacity:.35;cursor:not-allowed}
.stepper input{width:38px;height:34px;border:0;border-inline:1px solid var(--border);text-align:center;font:inherit;font-size:14px;font-weight:500;color:var(--text);background:transparent;-moz-appearance:textfield;font-variant-numeric:tabular-nums}
.stepper input::-webkit-inner-spin-button,.stepper input::-webkit-outer-spin-button{-webkit-appearance:none;margin:0}
.stepper input:focus{outline:0;background:var(--brand-soft)}

/* summary */
.sum{width:100%;border-collapse:collapse;font-size:14px}
.sum td{padding:5px 0;vertical-align:top}
.sum td:last-child{text-align:end;white-space:nowrap;font-variant-numeric:tabular-nums}
.sum .tot td{border-top:1px solid var(--border);padding-top:12px;margin-top:6px;font-weight:600;font-size:15px}
.sum .sub td{color:var(--text-2)}
.lines{font-size:14px}
.lines div{display:flex;justify-content:space-between;gap:12px;padding:3px 0}
.lines div span:last-child{font-variant-numeric:tabular-nums;white-space:nowrap}

.mobilebar{display:none}
@media (max-width:960px){
.mobilebar{display:flex;position:fixed;left:0;right:0;bottom:0;z-index:30;background:var(--surface);border-top:1px solid var(--border);padding:10px 16px calc(10px + env(safe-area-inset-bottom));align-items:center;justify-content:space-between;gap:12px;box-shadow:0 -4px 12px rgba(20,18,15,.06);transform:translateY(110%);visibility:hidden;transition:transform .18s}
.mobilebar.show{transform:none;visibility:visible}
body.has-bar{padding-bottom:80px}
}

/* bottom tab bar (phones) */
.tabbar{display:none}
@media (max-width:720px){
body.has-tabs .topbar .nav{display:none}
body.has-tabs .langs,body.has-tabs .lang-toggle{margin-inline-start:auto}
.tabbar{display:grid;grid-auto-flow:column;grid-auto-columns:1fr;position:fixed;left:0;right:0;bottom:0;z-index:35;background:rgba(255,255,255,.97);backdrop-filter:blur(8px);border-top:1px solid var(--border);padding-bottom:env(safe-area-inset-bottom)}
.tabbar a{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;min-height:58px;padding:6px 2px;color:var(--text-3);font-size:11.5px;font-weight:500;line-height:1.2;text-align:center}
.tabbar a:hover{text-decoration:none;color:var(--text)}
.tabbar a[aria-current=page]{color:var(--brand)}
.tabbar a[aria-current=page]::before{content:"";position:absolute;top:0;left:28%;right:28%;height:2px;border-radius:2px;background:var(--brand)}
.tabbar .dot{position:absolute;top:4px;inset-inline-start:calc(50% + 5px);min-width:18px;height:18px;padding:0 5px;border-radius:9px;background:var(--danger);color:#fff;font-size:11px;font-weight:600;display:grid;place-items:center}
body.has-tabs{padding-bottom:calc(60px + env(safe-area-inset-bottom))}
body.has-tabs .mobilebar{bottom:calc(58px + env(safe-area-inset-bottom))}
body.has-tabs.has-bar{padding-bottom:calc(140px + env(safe-area-inset-bottom))}
}

/* order timeline */
.track{display:grid;grid-template-columns:repeat(5,1fr);gap:0;margin:4px 0 0;padding:0;list-style:none}
.track li{position:relative;text-align:center;font-size:12.5px;color:var(--text-3);padding-top:32px}
.track li::before{content:"";position:absolute;top:11px;left:0;right:0;height:2px;background:var(--border)}
.track li:first-child::before{left:50%}.track li:last-child::before{right:50%}
[dir=rtl] .track li:first-child::before{left:0;right:50%}[dir=rtl] .track li:last-child::before{right:0;left:50%}
.track .node{position:absolute;top:0;left:50%;transform:translateX(-50%);width:24px;height:24px;border-radius:50%;background:var(--surface);border:2px solid var(--border-strong);display:grid;place-items:center;color:#fff;z-index:1}
.track .done{color:var(--text-2)}.track .done::before{background:var(--success)}
.track .done .node{background:var(--success);border-color:var(--success)}
.track .now{color:var(--text);font-weight:600}
.track .now .node{border-color:var(--brand);box-shadow:0 0 0 4px var(--brand-soft)}
.track .now .node::after{content:"";width:8px;height:8px;border-radius:50%;background:var(--brand)}
.track .now::before{background:linear-gradient(90deg,var(--success) 50%,var(--border) 50%)}
[dir=rtl] .track .now::before{background:linear-gradient(270deg,var(--success) 50%,var(--border) 50%)}
@media (max-width:560px){.track li{font-size:11px;padding-top:30px}}

/* key-value */
.kv{display:grid;grid-template-columns:auto 1fr;gap:8px 20px;font-size:14px;margin:0}
.kv dt{color:var(--text-3)}.kv dd{margin:0;color:var(--text)}

/* tables */
.table-wrap{overflow-x:auto}
.table{width:100%;border-collapse:collapse;font-size:13.5px}
.table th{text-align:start;font-size:12px;font-weight:500;color:var(--text-3);padding:10px 16px;background:var(--subtle);border-bottom:1px solid var(--border);white-space:nowrap}
.table td{padding:12px 16px;border-bottom:1px solid var(--border);vertical-align:top}
.table tr:last-child td{border-bottom:0}
.table tbody tr:hover{background:#fbfbfa}
.table .r{text-align:end}
.table .nowrap{white-space:nowrap}

@media (max-width:640px){
.table-stack thead{display:none}
.table-stack,.table-stack tbody,.table-stack tr,.table-stack td{display:block;width:100%}
.table-stack tr{display:flex;flex-wrap:wrap;align-items:center;gap:6px 12px;padding:12px 16px;border-bottom:1px solid var(--border)}
.table-stack tr:last-child{border-bottom:0}
.table-stack td{width:auto;padding:0;border:0;text-align:start}
.table-stack td.r{margin-inline-start:auto}
.table-stack td:empty{display:none}
}
/* KPI tiles */
.kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:12px}
.kpi{background:var(--surface);border:1px solid var(--border);border-radius:var(--r-lg);padding:14px 16px;box-shadow:var(--sh-xs)}
.kpi-label{font-size:12.5px;color:var(--text-2);display:flex;align-items:center;gap:6px}
.kpi-label .i{color:var(--text-3)}
.kpi-value{font-size:24px;font-weight:600;letter-spacing:-.02em;margin-top:6px;font-variant-numeric:tabular-nums}

/* host task cards */
.task{background:var(--surface);border:1px solid var(--border);border-radius:var(--r-lg);box-shadow:var(--sh-xs);overflow:hidden}
.task+.task{margin-top:12px}
.task.urgent{border-inline-start:3px solid var(--danger)}
.task.waiting{border-inline-start:3px solid var(--info)}
.task-head{padding:14px 18px;display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap}
.task-title{font-weight:600}
.task-body{padding:0 18px 14px}
.task-foot{padding:12px 18px;border-top:1px solid var(--border);background:var(--subtle)}
.task-actions{display:grid;grid-template-columns:1fr 1fr auto;gap:8px;align-items:end}
.task-actions .input{height:34px;font-size:13px}
.task-alt{display:flex;gap:8px;margin-top:8px}
@media (max-width:720px){.task-actions{grid-template-columns:1fr}}
details.script{margin-top:10px;border:1px solid var(--border);border-radius:var(--r);background:var(--surface)}
details.script summary{cursor:pointer;padding:8px 12px;font-size:13px;font-weight:500;color:var(--text-2);list-style:none;display:flex;align-items:center;gap:6px}
details.script summary::-webkit-details-marker{display:none}
details.script summary::before{content:"";width:6px;height:6px;border-right:1.5px solid currentColor;border-bottom:1.5px solid currentColor;transform:rotate(-45deg);transition:transform .12s;margin-inline-end:2px}
details.script[open] summary::before{transform:rotate(45deg)}
details.script p{padding:0 12px 12px;font-size:15px;line-height:1.8;color:var(--text)}
.out{font-family:var(--mono);font-size:12.5px;white-space:pre-wrap;background:#1d1c1a;color:#e9e7e2;border-radius:var(--r);padding:12px 14px;margin-top:12px;max-height:280px;overflow:auto}
.out:empty{display:none}

/* footer */
.foot{border-top:1px solid var(--border);background:var(--surface);margin-top:auto}
.foot-in{max-width:1160px;margin:0 auto;padding:22px 20px;display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;font-size:13px;color:var(--text-3)}
.foot-in a{color:var(--text-2);display:inline-flex;align-items:center;gap:6px}

/* toast */
.toast{position:fixed;left:50%;bottom:24px;transform:translate(-50%,20px);opacity:0;background:#1d1c1a;color:#fff;padding:10px 16px;border-radius:var(--r);font-size:14px;box-shadow:var(--sh-md);transition:opacity .18s,transform .18s;z-index:50;pointer-events:none;display:flex;align-items:center;gap:8px}
.toast.show{opacity:1;transform:translate(-50%,0)}

/* print (QR poster) */
.poster{max-width:520px;margin:0 auto;text-align:center}
.poster .qr{width:100%;max-width:340px;margin:24px auto;padding:16px;border:1px solid var(--border);border-radius:var(--r-lg);background:#fff}
.poster .qr svg{width:100%;height:auto;display:block}
@media print{.topbar,.foot,.noprint{display:none!important}body{background:#fff}.page{padding:0}.panel{border:0;box-shadow:none}}

@media (pointer:coarse){.stepper button{width:44px;height:44px}.stepper input{height:44px;width:44px}.nav a{min-height:44px;min-width:44px;justify-content:center}.chip{height:36px}.btn-sm{--h:40px}}
@media (prefers-reduced-motion:reduce){*{transition:none!important;animation:none!important}}
`;

const CLIENT = `
document.addEventListener('click',e=>{document.querySelectorAll('details.langs[open]').forEach(d=>{if(!d.contains(e.target))d.removeAttribute('open')})});
document.addEventListener('keydown',e=>{if(e.key==='Escape')document.querySelectorAll('details.langs[open]').forEach(d=>{d.removeAttribute('open');d.querySelector('summary').focus()})});
const T=window.ZAD_T||{};const tr=(k,v)=>{let s=T[k]||k;for(const n in (v||{}))s=s.split('{'+n+'}').join(v[n]);return s};
function busy(b,on,label){if(!b)return;b.disabled=on;b.setAttribute('aria-busy',on?'true':'false');if(label!=null){const t=b.querySelector('.t');if(t)t.textContent=label}}
function toast(msg){let t=document.querySelector('.toast');if(!t){t=document.createElement('div');t.className='toast';t.setAttribute('role','status');document.body.appendChild(t)}t.textContent=msg;t.classList.add('show');clearTimeout(t._h);t._h=setTimeout(()=>t.classList.remove('show'),2400)}
`;

export type Area = "visitor" | "seller" | "console";

export interface ShellOpts {
	dir?: "rtl" | "ltr";
	area?: Area;
	/** Which nav item is current. */
	nav?: "search" | "me" | "sellers" | "console";
	/** Console key, so console nav links keep working. */
	consoleKey?: string;
	description?: string;
	/** Translated strings the page's scripts need (see clientStrings in i18n.ts). */
	clientStrings?: Record<string, string>;
	/** Navigation items: the top nav on desktop and the bottom tab bar on phones. Defaults to the visitor items. */
	tabs?: Tab[];
	/** A focused step (sign-up): no navigation, so the one action on the page stands out. */
	focus?: boolean;
	/** Where the logo points. */
	home?: string;
	/** Extra tags for <head> (page styles). */
	extraHead?: string;
	/** Replaces the standard top bar (app-style screens draw their own). */
	topbar?: string;
	/** Hides the footer (app-style screens). */
	noFooter?: boolean;
}

export interface Tab {
	href: string;
	icon: string;
	label: string;
	current?: boolean;
	/** A count shown on the tab, e.g. orders waiting. */
	badge?: number;
	id?: string;
	/** Opens the sign-in sheet instead of navigating (the link still works without JavaScript). */
	auth?: boolean;
}

function tabsFor(o: ShellOpts): Tab[] | null {
	if (o.focus || o.area === "console") return null;
	if (o.tabs) return o.tabs;
	if (o.area === "seller") return null;
	return [
		{ href: "/", icon: "search", label: t("nav.search"), current: o.nav === "search" },
		{ href: "/me", icon: "package", label: t("nav.me"), current: o.nav === "me", id: "meLink" },
	];
}

function tabBar(tabs: Tab[]) {
	return `<nav class="tabbar" aria-label="${t("nav.main")}">${tabs
		.map(
			(x) =>
				`<a href="${esc(x.href)}"${x.current ? ' aria-current="page"' : ""}${x.id ? ` data-id="${x.id}"` : ""}${x.auth ? " data-auth" : ""}>${icon(x.icon, 22)}<span>${esc(x.label)}</span>${x.badge ? `<b class="dot">${x.badge}</b>` : ""}</a>`,
		)
		.join("")}</nav>`;
}

function navFor(o: ShellOpts) {
	const cur = (k: string) => (o.nav === k ? ' aria-current="page"' : "");
	if (o.focus) return `<span style="margin-inline-start:auto"></span>`;
	if (o.tabs)
		return `<nav class="nav" aria-label="${t("nav.main")}">${o.tabs
			.map((x) => `<a href="${esc(x.href)}"${x.current ? ' aria-current="page"' : ""}>${icon(x.icon)}<span>${esc(x.label)}</span>${x.badge ? `<b class="count">${x.badge}</b>` : ""}</a>`)
			.join("")}</nav>`;
	if (o.area === "console") {
		const k = encodeURIComponent(o.consoleKey ?? "");
		return `<nav class="nav" aria-label="${t("nav.main")}">
<a href="/seller/console?key=${k}"${cur("console")}>${icon("grid")}<span>${t("nav.dashboard")}</span></a>
<a href="/seller">${icon("store")}<span>${t("nav.sellerPage")}</span></a>
<a href="/">${icon("external")}<span>${t("nav.visitorSite")}</span></a></nav>`;
	}
	return `<nav class="nav" aria-label="${t("nav.main")}">
<a href="/"${cur("search")}>${icon("search")}<span>${t("nav.search")}</span></a>
<a href="/me" id="meLink"${cur("me")}>${icon("package")}<span>${t("nav.me")}</span></a></nav>`;
}

/** Seller pages and the console have two languages: one short button that switches to the other. */
export function langToggle() {
	const other = lang() === "ar" ? "en" : "ar";
	return `<a class="lang-toggle" href="${esc(hrefIn(other))}" hreflang="${other}" lang="${other}" aria-label="${other === "en" ? "English" : "العربية"}">${other === "en" ? "EN" : "ع"}</a>`;
}

/** Language menu: native names, current one marked, each link keeps the page and its query. */
/** Short label on the language button: Latin codes, or the script's own letter where that reads better. */
const SHORT: Record<string, string> = { en: "EN", ar: "ع", hi: "हि", ur: "اردو", ml: "മ", tl: "TL" };

export function langMenu(only?: readonly string[]) {
	const codes = LANG_CODES.filter((c) => !only || only.includes(c));
	const cur = lang();
	return `<details class="langs"><summary aria-label="${t("lang.label")}: ${LANGS[cur].name}">${icon("globe")}<span class="lcode" lang="${cur}">${SHORT[cur] ?? cur.toUpperCase()}</span></summary>
<div class="langs-menu" role="list">${codes
		.map(
			(c) =>
				`<a role="listitem" href="${esc(hrefIn(c))}" hreflang="${c}"${c === cur ? ' aria-current="true"' : ""}><span lang="${c}" dir="${LANGS[c].dir}">${LANGS[c].name}</span><span class="code">${c.toUpperCase()}</span></a>`,
		)
		.join("")}</div></details>`;
}

/** The page frame: top bar, main area and footer. Language and direction come from the request. */
export function shell(title: string, body: string, o: ShellOpts = {}) {
	const sub = o.area === "console" ? t("shell.sub.console") : o.area === "seller" ? t("shell.sub.seller") : t("shell.sub.visitor");
	// Seller pages and the console are written in English and Arabic only.
	const langs = o.area === "seller" || o.area === "console" ? ["en", "ar"] : undefined;
	const l = lang();
	const tabs = tabsFor(o);
	return `<!doctype html><html lang="${l}" dir="${dir()}"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(o.description ?? t("shell.desc"))}">
<meta name="theme-color" content="#ffffff">
${(langs ?? LANG_CODES).map((c) => `<link rel="alternate" hreflang="${c}" href="${esc(hrefIn(c as never))}">`).join("")}
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='7' fill='%239a3b16'/%3E%3Ctext x='16' y='22' font-family='Arial' font-size='18' font-weight='700' fill='white' text-anchor='middle'%3E%D8%B2%3C/text%3E%3C/svg%3E">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="${fontsHref()}">
<style>${CSS}</style>
${o.extraHead ?? ""}
${themeHead()}
<script>window.ZAD_T=${JSON.stringify(o.clientStrings ?? {}).replace(/</g, "\\u003c")};${CLIENT}</script></head><body${tabs ? ' class="has-tabs"' : ""}>
${themeSwitch()}<a class="sr skip" href="#main">${t("a11y.skip")}</a>
${o.topbar ?? `<header class="topbar"><div class="topbar-in">
<a class="logo" href="${o.home ? esc(o.home) : o.area === "console" ? `/seller/console?key=${encodeURIComponent(o.consoleKey ?? "")}` : o.area === "seller" ? "/seller" : "/"}"><span class="logo-mark" aria-hidden="true">ز</span>${l === "ar" || l === "ur" ? "زاد" : "Zad"}<span class="logo-sub">${sub}</span></a>
${navFor(o)}
${langs ? langToggle() : langMenu()}
</div></header>`}
<div id="main"></div>
${body}
${o.noFooter ? "" : `<footer class="foot"><div class="foot-in">
<span>${t("foot.built")}</span>
<span class="cluster" style="gap:18px"><a href="/feedback">${t("fb.link")}</a><a href="/seller">${t("nav.sellers")}</a><a href="https://github.com/ihsan-96/zad">${icon("github", 14)}${t("foot.source")}</a></span>
</div></footer>`}
${tabs ? tabBar(tabs) : ""}
</body></html>`;
}
