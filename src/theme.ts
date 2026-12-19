/**
 * Look-and-feel previews layered over the base design: "label" (Souq label: packaging-style stall labels, Sadu edges,
 * printed dunes) and "art" (Fine art + halftone: painted Liwa header, quiet ivory cards, ink buttons).
 * Both are light-first. "art" is the default; ?theme=label|art|base previews another look and is kept in the zad_theme cookie.
 * Only CSS and one stamp graphic change; markup and flows are the same for every theme.
 */
import { getTheme, isPreview } from "./i18n.ts";

export type Theme = "base" | "label" | "art";
export const THEMES: Theme[] = ["base", "label", "art"];
export const isTheme = (v: unknown): v is Theme => typeof v === "string" && (THEMES as string[]).includes(v);

export function pickTheme(req: Request, url: URL): { theme: Theme; fromQuery: boolean } {
	const q = url.searchParams.get("theme");
	if (isTheme(q)) return { theme: q, fromQuery: true };
	const c = /(?:^|;\s*)zad_theme=([a-z]+)/.exec(req.headers.get("cookie") ?? "")?.[1];
	return { theme: isTheme(c) ? c : "art", fromQuery: false };
}
export const themeCookie = (th: Theme) => `zad_theme=${th}; Path=/; Max-Age=2592000; SameSite=Lax; Secure`;
export const theme = (): Theme => getTheme() as Theme;

/** Extra Google Fonts families for the theme. */
export const themeFonts = () => (theme() === "label" ? "&family=Anton&family=Lalezar" : "");

/** A round stamp for a stall header (label theme only). */
export function stamp(text = "AL DHAFRA · ZAD · AL DHAFRA · ZAD ·") {
	if (theme() !== "label") return "";
	return `<svg class="stamp" viewBox="0 0 100 100" aria-hidden="true"><defs><path id="stampPath" d="M50 50m-36 0a36 36 0 1 1 72 0a36 36 0 1 1-72 0"/></defs><circle cx="50" cy="50" r="49"/><text class="ring"><textPath href="#stampPath">${text}</textPath></text><text class="c" x="50" y="62" text-anchor="middle">ز</text></svg>`;
}

/** Small switcher shown while previewing a theme, so the looks can be compared on the same page. */
export function themeSwitch() {
	const cur = theme();
	if (!isPreview()) return "";
	const names: Record<Theme, string> = { base: "Current", label: "Souq label", art: "Fine art" };
	return `<nav class="tswitch" aria-label="Design preview"><span>Design preview</span>${THEMES.map((x) => `<a href="?theme=${x}"${x === cur ? ' aria-current="true"' : ""}>${names[x]}</a>`).join("")}</nav>`;
}

const SWITCH_CSS = `.tswitch{display:flex;justify-content:center;align-items:center;gap:2px;padding:5px 8px;background:#1c1712}
.tswitch span{color:#bfae98;font:500 11.5px "IBM Plex Sans",sans-serif;margin-inline-end:6px}
.tswitch a{color:#f6ead4;font:600 12px/1 "IBM Plex Sans",sans-serif;padding:7px 11px;border-radius:99px;text-decoration:none;white-space:nowrap}
.tswitch a[aria-current]{background:#f6ead4;color:#1c1712}`;

/* Shared light palette: sand-white grounds, ivory surfaces, warm ink text. */
const LIGHT = `:root{--bg:#fbf6ec;--surface:#fffdf8;--subtle:#f5ecdc;--hover:#efe3cf;--border:#eadcc6;--border-strong:#d6c3a5;--text:#2a1a10;--text-2:#665242;--text-3:#94806c}
body[data-app] .tabbar,.actionbar{background:#fffdf8;backdrop-filter:none}
.sheet-panel{background:#fffdf8}`;

const DUNE = `radial-gradient(circle,rgba(91,26,31,.28) 1.1px,transparent 1.6px) 0 0/6px 6px,radial-gradient(ellipse 120% 60% at 12% 100%,#e2aa6a 0 42%,transparent 43%),radial-gradient(ellipse 110% 55% at 96% 106%,#edc287 0 48%,transparent 49%),linear-gradient(#f9e6c4,#f2d29e)`;
/* A painted Liwa scene: sky, sun, three ridges of dunes, and a fine dot screen over it (after the Auren shot by Keitoto). */
const PAINT = `radial-gradient(circle,rgba(120,70,30,.13) 1px,transparent 1.6px) 0 0/5px 5px,radial-gradient(ellipse 75% 36% at 8% 96%,#b46f38 0 62%,transparent 64%),radial-gradient(ellipse 85% 40% at 100% 102%,#9c5e36 0 62%,transparent 64%),radial-gradient(ellipse 100% 30% at 58% 78%,#d49b5e 0 62%,transparent 65%),radial-gradient(ellipse 140% 22% at 28% 66%,#e8c08b 0 62%,transparent 66%),radial-gradient(ellipse 120% 18% at 88% 62%,#efd2a3 0 62%,transparent 66%),radial-gradient(circle at 76% 32%,#fff5de 0 15px,rgba(255,242,214,.6) 16px,transparent 46px),linear-gradient(#e6e5da,#f6e8cd 52%,#f1d2a1)`;
const SADU = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='7'%3E%3Crect width='16' height='7' fill='%23fffdf8'/%3E%3Cpath d='M0 7 4 0 8 7Z' fill='%238f1d14'/%3E%3Cpath d='M8 7 12 0 16 7Z' fill='%232a1a10'/%3E%3C/svg%3E") repeat-x`;

/* Latin-only display treatment: Anton has no Arabic, Devanagari or Malayalam, and capitals mean nothing there. */
const LAT = `:is(html[lang=en],html[lang=tl])`;
const MONO = LAT;

const LABEL = `${LIGHT}
:root{--brand:#5b1a1f;--brand-hover:#46130f;--brand-soft:#f8ebe3;--brand-border:#e6c9bd;--focus:0 0 0 3px rgba(91,26,31,.22);--saffron:#f2a33a;--saffron-ink:#3a0f12;--sage:#b9c79f;--ochre:#a8560c;--display:Anton,"IBM Plex Sans",sans-serif;--display-ar:Lalezar,"IBM Plex Sans Arabic",sans-serif}
.appbar{background:${DUNE};border-bottom:0;backdrop-filter:none}
.logo-mark{background:var(--saffron);color:var(--brand);border-radius:50%}
.logo-txt{color:var(--brand);font-size:18px}
${LAT} .logo-txt{font:400 22px/1 var(--display);letter-spacing:.01em}
.logo-txt small{color:#7a5a3f;font:12px "IBM Plex Sans",sans-serif;margin-top:2px}
.appbar .ib,.appbar-title{color:var(--brand)}
${LAT} .appbar-title{font:400 19px var(--display);letter-spacing:.01em;text-transform:uppercase}
.langs summary{background:#fffdf8;border:1.5px solid var(--brand);color:var(--brand)}
.searchbox{background:${DUNE};background-position:0 -56px,0 -56px,0 -56px,0 -56px;padding-bottom:16px}
.sfield{border:2px solid var(--brand);border-radius:99px;background:#fffdf8;box-shadow:none}
.sfield .go{background:var(--saffron);color:var(--saffron-ink);border-radius:50%}
.cat{background:#fffdf8;border:1.5px solid var(--brand);color:var(--brand);font-weight:600}
.cat[aria-pressed=true]{background:var(--brand);color:#fbf6ec;border-color:var(--brand)}
.intro div{background:#fffdf8;border:1.5px dashed #d9bfa0}
.sect h2{color:var(--brand);font-size:18px}
${LAT} .sect h2{font:400 22px var(--display);text-transform:uppercase;letter-spacing:.01em}
.sect .count,.count{background:var(--saffron);color:var(--saffron-ink);border:0;font-weight:700}
.rows{background:transparent;border:0;border-radius:0;overflow:visible;display:grid;grid-template-columns:minmax(0,1fr);gap:12px}
.row{background:#fffdf8;border:2px solid var(--brand)!important;border-radius:18px;padding:14px 8px 18px 14px;overflow:hidden;box-shadow:0 8px 16px -12px rgba(60,20,10,.5)}
[dir=rtl] .row{padding:14px 14px 18px 8px}
.row::after{content:"";position:absolute;left:0;right:0;bottom:0;height:7px;background:${SADU}}
.row .nm{color:var(--brand);font-size:18px;font-weight:700}
${LAT} .row .nm{font:400 25px/1.02 var(--display);text-transform:uppercase;letter-spacing:.005em}
.row .alt{display:block;margin:2px 0 0;font:400 19px/1.35 var(--display-ar);color:var(--ochre)}
.row .alt,.hero-s .alt{--font-ar:var(--display-ar)}
.row .sub{color:#6a5442}
.row .ph,.row .mono{border-radius:50%;width:60px;height:60px}
.mono{background:var(--saffron)!important;color:var(--brand)!important;font-family:var(--display-ar)}
${LAT} .mono{font-family:var(--display)}
.ib.on{color:#c2361f}
.hero-s{background:transparent;border:0;margin:-12px -16px 0;position:relative}
.hero-s .band{height:150px;background:${DUNE}}
.hero-s .cover{aspect-ratio:16/10}
.hero-s .in{position:relative;margin:-64px 16px 0;background:#fffdf8;border:2px solid var(--brand);border-radius:20px;padding:16px 16px 22px;box-shadow:0 14px 24px -14px rgba(60,20,10,.55);overflow:hidden}
.hero-s .in::after{content:"";position:absolute;left:0;right:0;bottom:0;height:7px;background:${SADU}}
.hero-s .mono{margin:0 0 4px;width:64px;height:64px;border-radius:50%;border:0;font-size:28px}
.hero-s h1{color:var(--brand);font-size:24px;padding-inline-end:76px}
${LAT} .hero-s h1{font:400 34px/1 var(--display);text-transform:uppercase;letter-spacing:.005em}
.hero-s .alt{font:400 23px/1.35 var(--display-ar);color:var(--ochre);margin-top:4px}
.stamp{position:absolute;top:12px;inset-inline-end:12px;width:68px;height:68px}
.stamp circle{fill:var(--sage)}.stamp .ring{font:700 9.5px "IBM Plex Sans",sans-serif;fill:#2a1a10}.stamp .c{font:400 30px Lalezar,sans-serif;fill:var(--brand)}
@media (prefers-reduced-motion:no-preference){.stamp{animation:spin 40s linear infinite}}
.prow{background:#fffdf8;border:1px solid #e6d5bb!important;border-radius:16px;position:relative;padding-inline-start:20px;overflow:hidden}
.prow::before{content:"";position:absolute;inset-inline-start:0;top:0;bottom:0;width:7px;background:repeating-linear-gradient(180deg,#8f1d14 0 7px,#2a1a10 7px 14px)}
.prow .nm{font-size:15.5px}.prow .pr b,.prow .pr{color:var(--brand);font-weight:700}
.prow .ph{border-radius:50%}
.add .plus{background:var(--saffron);border:0;color:var(--saffron-ink);font-weight:700;box-shadow:0 2px 0 #b8741f}
.qbox{border:1.5px solid var(--brand);background:#fdf0d9}
.qbox button,.qbox output{color:var(--brand)}
.card{background:#fffdf8;border:1.5px solid #e3cfb1;border-radius:18px}
.card h2{color:var(--brand)}
.card h1{color:var(--brand)}
${LAT} .card h1{font:400 28px/1.05 var(--display)!important;letter-spacing:.01em}
${LAT} .card h2{font:400 20px var(--display);text-transform:uppercase;letter-spacing:.01em}
.actionbar{border-top:2px solid var(--brand)}
.actionbar .btn-primary{background:var(--brand);border-radius:16px}
${LAT} .actionbar .sum b{font:400 22px var(--display);letter-spacing:.01em;color:var(--brand)}
.btn-primary{background:var(--brand)}
body[data-app] .tabbar{border-top:2px solid var(--brand)}
body[data-app] .tabbar a[aria-current=page]{color:var(--brand)}
body[data-app] .tabbar a[aria-current=page]::before{height:4px;background:var(--saffron);left:32%;right:32%}
.ocard .nm{color:var(--brand)}
`;

const ART = `${LIGHT}
:root{--brand:#1c1712;--brand-hover:#000;--brand-soft:#f1ebe0;--brand-border:#d9cbb4;--focus:0 0 0 3px rgba(28,23,18,.2);--ochre:#9a5a2b}
.appbar{background:${PAINT};background-size:100% 230px;border-bottom:0;backdrop-filter:none}
.logo-mark{background:#1c1712;color:#fbf6ec;border-radius:10px}
.logo-txt{color:#1c1712}
.logo-txt small{color:#5d4a3a;font-size:11.5px}
.searchbox{background:${PAINT};background-size:100% 230px;background-position:0 -56px;padding-bottom:22px}
.sfield{border:0;border-radius:16px;background:rgba(255,253,248,.96);box-shadow:0 10px 24px -12px rgba(40,25,10,.45)}
.sfield .go{background:#1c1712;border-radius:12px}
.cat{background:rgba(255,253,248,.92);border:0;color:#1c1712;box-shadow:0 2px 6px -3px rgba(40,25,10,.35)}
.cat[aria-pressed=true]{background:#1c1712;color:#fbf6ec}
.intro div{background:#fffdf8;border:1px solid var(--border)}
.sect h2{font-size:19px;font-weight:600;letter-spacing:-.01em}
.sect .count,.count{background:transparent;border:1px solid var(--border-strong)}
.rows{background:transparent;border:0;overflow:visible;display:grid;grid-template-columns:minmax(0,1fr);gap:10px}
.row{background:#fffdf8;border:1px solid #e6d9c5!important;border-radius:18px;box-shadow:0 10px 22px -16px rgba(40,25,10,.45)}
.row .nm{font-size:17px;font-weight:600;letter-spacing:-.01em}
.row .alt{display:block;margin:1px 0 0;font-size:15px;color:var(--ochre);font-weight:600}
.row .sub{font-size:12.5px;color:#6e5a48}
.row .ph,.row .mono{border-radius:14px}
.mono{background:#f3ebde!important;color:#1c1712!important;border:1px solid #e0d2bc;font-weight:600}
.hero-s{background:transparent;border:0;position:relative}
.hero-s .band{height:210px;background:${PAINT}}
.hero-s .cover{aspect-ratio:16/10;filter:sepia(.15) saturate(.9)}
.hero-s .cover+.in::before{content:"";position:absolute;left:0;right:0;top:-100%;height:100%;pointer-events:none}
.hero-s .in{position:relative;margin:-56px 16px 0;background:#fffdf8;border:1px solid #e6d9c5;border-radius:20px;padding:18px;box-shadow:0 18px 32px -18px rgba(40,25,10,.5)}
.hero-s .mono{margin:-50px 0 8px;width:68px;height:68px;border-radius:18px;border:3px solid #fffdf8}
.hero-s h1{font-size:26px;letter-spacing:-.015em}
.hero-s .alt{font-size:18px;color:var(--ochre);font-weight:600}
.hero-s .meta{font-size:13px}
/* Products: one compact list card, a row per product, name and Arabic name on one line. */
.rows:has(>.prow){display:block;background:#fffdf8;border:1px solid #e6d9c5;border-radius:18px;overflow:hidden;box-shadow:0 10px 22px -18px rgba(40,25,10,.45)}
.prow{background:transparent;border:0!important;border-top:1px solid #efe5d5!important;border-radius:0;padding:9px 10px 9px 14px;gap:10px}
[dir=rtl] .prow{padding:9px 14px 9px 10px}
.prow:first-child{border-top:0!important}
.prow>div:not(.add){display:flex;flex-wrap:wrap;align-items:baseline;column-gap:8px}
.prow .nm{font-size:15px}
.prow .alt{font-size:13.5px;color:var(--ochre)}
.prow .pr{flex-basis:100%;font-size:13px;margin-top:1px}
.prow .ph{width:40px;height:40px;border-radius:10px}
.prow .add .plus{height:34px;padding:0 14px;font-size:13.5px}
.prow .qbox button{width:34px;height:34px}
.add .plus{background:#1c1712;border-color:#1c1712;color:#fbf6ec}
.qbox{border-color:#1c1712;background:#f1ebe0}.qbox button,.qbox output{color:#1c1712}
.card{background:#fffdf8;border:1px solid #e6d9c5;border-radius:18px}
.actionbar{border-top:1px solid var(--border)}
.actionbar .btn-primary{background:#1c1712;border-radius:14px}
.actionbar .sum b{font-weight:600}
body[data-app] .tabbar a[aria-current=page]{color:#1c1712}
body[data-app] .tabbar a[aria-current=page]::before{background:var(--ochre);height:3px}


/* Plex Mono has only Latin letters: Arabic, Urdu, Hindi and Malayalam would fall apart in it, so the mono details are for English and Tagalog only. */
${MONO} .hero-s .meta,${MONO} .prow .pr,${MONO} .actionbar .sum b,${MONO} .kv .num,${MONO} .ocard .sub,${MONO} .count{font-family:var(--mono)}
${MONO} .prow .pr{font-size:12.5px}
/* Orders list as cards, like the stall rows. */
.rows:has(>.ocard){display:grid;gap:10px}
.ocard{background:#fffdf8;border:1px solid #e6d9c5!important;border-radius:18px;box-shadow:0 10px 22px -16px rgba(40,25,10,.45)}
/* On wide screens the painted header reaches both edges, not just the 720px column. */
body[data-app]{overflow-x:clip}
@media (min-width:721px){.searchbox::before,.hero-s .band::before{content:"";position:absolute;top:0;bottom:0;left:-100vw;right:-100vw;background:inherit;z-index:-1}.hero-s .band{position:relative;isolation:isolate}}
`;

export function themeHead() {
	const th = theme();
	const css = th === "label" ? LABEL : th === "art" ? ART : "";
	return css || isPreview() ? `<style>${css}${SWITCH_CSS}</style>` : "";
}
