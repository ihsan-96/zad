/**
 * The app frame shared by every mobile-first screen (visitors and sellers): a sticky app bar (logo or back + title),
 * the content column, an optional fixed action bar, optional bottom tabs, sheets, and Back that returns where you came from.
 */
import { clientStrings, t } from "./i18n.ts";
import { esc, icon, langMenu, langToggle, shell, type Tab } from "./ui.ts";

export interface FrameOpts {
	area: "visitor" | "seller";
	/** Back button target; makes this a pushed screen with a title. */
	back?: string;
	title?: string;
	/** Where the logo points, and the line under the brand name. */
	home?: string;
	brandSub?: string;
	actions?: string;
	/** Fixed bottom action bar (replaces the tabs). */
	bottom?: string;
	tabs?: Tab[] | null;
	/** Extra markup after the content (sheets). */
	extra?: string;
	strings?: string[];
	description?: string;
}

export function appFrame(pageTitle: string, body: string, o: FrameOpts) {
	const lang = o.area === "seller" ? langToggle() : langMenu();
	const bar = o.back
		? `<header class="appbar"><div class="appbar-in">
<a class="ib" href="${esc(o.back)}" data-back aria-label="${esc(t("v.back"))}">${icon("arrowLeft", 22, "flip")}</a>
<div class="appbar-title">${o.title ?? ""}</div>
<div class="appbar-act">${o.actions ?? ""}${lang}</div></div></header>`
		: `<header class="appbar"><div class="appbar-in">
<a class="logo" href="${esc(o.home ?? "/")}"><span class="logo-mark" aria-hidden="true">ز</span><span class="logo-txt">${t("v.brand")}<small>${esc(o.brandSub ?? t("v.brandSub"))}</small></span></a>
<div class="appbar-act">${o.actions ?? ""}${lang}</div></div></header>`;
	return shell(pageTitle, `${o.bottom ? `<div class="actionbar"><div class="actionbar-in">${o.bottom}</div></div>` : ""}<main class="app-main" id="top">${body}</main>${o.extra ?? ""}${BACK_JS}`, {
		area: o.area === "seller" ? "seller" : undefined,
		topbar: bar,
		noFooter: true,
		tabs: o.bottom ? undefined : (o.tabs ?? undefined),
		focus: Boolean(o.bottom) || !o.tabs,
		extraHead: APP_CSS,
		clientStrings: clientStrings(["v.saved", "v.unsaved", "v.saveFail", "stall.copied", ...(o.strings ?? [])]),
		description: o.description,
	}).replace("<body", `<body data-app${o.bottom ? " data-action" : ""}`);
}

/** Back goes where the visitor came from on this site (skipping sign-in), else to the screen's parent. */
export const BACK_JS = `<script>window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});document.querySelectorAll('[data-back]').forEach(a=>a.addEventListener('click',e=>{try{const r=document.referrer?new URL(document.referrer):null;
if(r&&r.origin===location.origin&&!r.pathname.startsWith('/signin')&&!r.pathname.endsWith('/checkout')&&r.pathname!==location.pathname&&history.length>1){e.preventDefault();history.back()}}catch(x){}}))</script>`;

export const APP_CSS = `<style>
.sheet{position:fixed;inset:0;z-index:60;visibility:hidden}
.sheet.open{visibility:visible}
.sheet-bg{position:absolute;inset:0;background:rgba(20,18,15,.42);opacity:0;transition:opacity .2s}
.sheet.open .sheet-bg{opacity:1}
.sheet-panel{position:absolute;left:0;right:0;bottom:0;margin:0 auto;max-width:560px;max-height:92dvh;overflow:auto;background:var(--surface);border-radius:20px 20px 0 0;padding:10px 18px calc(18px + env(safe-area-inset-bottom));box-shadow:0 -10px 30px rgba(20,18,15,.18);transform:translateY(100%);transition:transform .25s cubic-bezier(.2,.8,.2,1)}
.sheet.open .sheet-panel{transform:none}
.sheet-grip{width:40px;height:4px;border-radius:2px;background:var(--border-strong);margin:0 auto 12px}
body[data-app]{background:var(--bg)}
.appbar{position:sticky;top:0;z-index:30;background:rgba(255,255,255,.96);backdrop-filter:saturate(1.4) blur(10px);border-bottom:1px solid var(--border)}
.appbar-in{max-width:720px;margin:0 auto;height:56px;padding:0 8px 0 14px;display:flex;align-items:center;gap:8px}
.appbar .logo{display:flex;align-items:center;gap:10px;color:var(--text);text-decoration:none}
.logo-txt{display:flex;flex-direction:column;line-height:1.15;font-weight:600;font-size:16px}
.logo-txt small{font-weight:400;font-size:12px;color:var(--text-3)}
.appbar-title{flex:1;min-width:0;font-weight:600;font-size:16px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.appbar-act{margin-inline-start:auto;display:flex;align-items:center;gap:4px}
.ib{display:grid;place-items:center;width:44px;height:44px;border-radius:12px;border:0;background:transparent;color:var(--text);cursor:pointer;flex:none}
.ib:hover{background:var(--subtle);text-decoration:none}
.ib.on{color:var(--danger)}
.app-main{width:100%;max-width:720px;margin:0 auto;padding:12px 16px 28px;min-height:calc(100dvh - 56px)}
body[data-app] .tabbar{display:grid;grid-auto-flow:column;grid-auto-columns:1fr;position:fixed;left:0;right:0;bottom:0;z-index:35;margin:0 auto;max-width:720px;background:rgba(255,255,255,.97);backdrop-filter:blur(8px);border-top:1px solid var(--border);border-left:1px solid var(--border);border-right:1px solid var(--border);padding-bottom:env(safe-area-inset-bottom)}
body[data-app] .tabbar a{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;min-height:58px;padding:6px 2px;color:var(--text-3);font-size:11.5px;font-weight:500;line-height:1.2;text-align:center;text-decoration:none}
body[data-app] .tabbar a:hover{color:var(--text)}
body[data-app] .tabbar a[aria-current=page]{color:var(--brand)}
body[data-app] .tabbar a[aria-current=page]::before{content:"";position:absolute;top:0;left:28%;right:28%;height:2px;border-radius:2px;background:var(--brand)}
body[data-app] .tabbar .i{width:22px;height:22px}
body[data-app] .tabbar .dot{position:absolute;top:4px;inset-inline-start:calc(50% + 5px);min-width:18px;height:18px;padding:0 5px;border-radius:9px;background:var(--danger);color:#fff;font-size:11px;font-weight:600;display:grid;place-items:center}
@media (max-width:720px){body[data-app] .tabbar{border-left:0;border-right:0}}
body[data-app].has-tabs{padding-bottom:calc(64px + env(safe-area-inset-bottom))}
body[data-action]{padding-bottom:calc(84px + env(safe-area-inset-bottom))}
.actionbar{position:fixed;left:0;right:0;bottom:0;z-index:35;background:rgba(255,255,255,.97);backdrop-filter:blur(8px);border-top:1px solid var(--border);padding:10px 16px calc(10px + env(safe-area-inset-bottom))}
.actionbar-in{max-width:688px;margin:0 auto;display:flex;align-items:center;gap:12px}
.actionbar .btn{--h:50px;font-size:16px;font-weight:600;border-radius:12px;flex:1}
.actionbar .sum{display:flex;flex-direction:column;line-height:1.25;min-width:0}
.actionbar .sum small{color:var(--text-3);font-size:12.5px}
.actionbar .sum b{font-size:17px;font-variant-numeric:tabular-nums}
.searchbox{position:sticky;top:56px;z-index:20;margin:-12px -16px 0;padding:12px 16px 10px;background:var(--bg)}
.sfield{display:flex;align-items:center;gap:8px;height:50px;padding:0 6px 0 14px;border-radius:14px;background:var(--surface);border:1px solid var(--border-strong);box-shadow:var(--sh-sm)}
[dir=rtl] .sfield{padding:0 14px 0 6px}
.sfield:focus-within{border-color:var(--brand);box-shadow:var(--focus)}
.sfield input{flex:1;min-width:0;border:0;outline:0;background:transparent;font:inherit;font-size:16px;color:var(--text);height:100%}
.sfield .go .spin{display:none}.sfield .go[aria-busy=true] .spin{display:block;color:#fff}.sfield .go[aria-busy=true] .i{display:none}
.sfield .go{width:40px;height:40px;border-radius:10px;border:0;background:var(--brand);color:#fff;display:grid;place-items:center;cursor:pointer;flex:none}
.cats{display:flex;gap:8px;overflow-x:auto;scrollbar-width:none;margin:10px -16px 0;padding:0 16px 2px}
.cats::-webkit-scrollbar{display:none}
.cat{flex:none;height:36px;padding:0 14px;border-radius:99px;border:1px solid var(--border-strong);background:var(--surface);font:inherit;font-size:14px;color:var(--text-2);cursor:pointer;white-space:nowrap}
.cat[aria-pressed=true]{background:var(--text);border-color:var(--text);color:#fff}
.intro{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:14px}
.intro div{background:var(--surface);border:1px solid var(--border);border-radius:14px;padding:12px 14px;font-size:13.5px;color:var(--text-2);line-height:1.4}
.intro b{display:block;color:var(--text);font-size:14px;margin-bottom:2px}
.answer{margin-top:14px;background:var(--surface);border:1px solid var(--border);border-radius:14px;padding:12px 14px;font-size:14.5px}
.answer.err{border-color:var(--danger-border);background:var(--danger-soft)}
.sect{display:flex;align-items:baseline;justify-content:space-between;margin:20px 2px 8px}
.sect h2{font-size:16px}
.rows{background:var(--surface);border:1px solid var(--border);border-radius:16px;overflow:hidden}
.row{display:flex;align-items:center;gap:12px;padding:12px 8px 12px 14px;border-top:1px solid var(--border);position:relative}
[dir=rtl] .row{padding:12px 14px 12px 8px}
.row:first-child{border-top:0}
.row>a{display:flex;align-items:center;gap:12px;flex:1;min-width:0;color:inherit;text-decoration:none}
.row .ph{width:56px;height:56px;border-radius:12px;object-fit:cover;flex:none}
.row .mono{width:56px;height:56px;border-radius:12px;font-size:22px}
.row .nm{font-weight:600;font-size:15.5px;line-height:1.3}
.row .alt{font-weight:400;color:var(--text-3);font-size:13px;margin-inline-start:6px}
.row .sub{font-size:13px;color:var(--text-2);margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.row .tags{display:flex;gap:6px;flex-wrap:wrap;margin-top:5px}
.row .tags .badge{font-size:11px}
.empty-s{text-align:center;padding:36px 20px;color:var(--text-2)}
.empty-s .i{color:var(--text-3);margin-bottom:10px}
.empty-s h3{font-size:16px;color:var(--text);margin-bottom:4px}
.hero-s{margin:-12px -16px 0;background:var(--surface);border-bottom:1px solid var(--border)}
.hero-s .cover{width:100%;aspect-ratio:16/9;object-fit:cover;display:block}
.hero-s .band{height:96px;background:linear-gradient(135deg,var(--brand-soft),#f6e7df)}
.hero-s .in{padding:0 16px 16px}
.hero-s .mono{width:72px;height:72px;border-radius:18px;font-size:30px;margin-top:-36px;border:3px solid var(--surface)}
.hero-s h1{font-size:22px;margin-top:10px;line-height:1.3}
.hero-s .alt{color:var(--text-3);font-size:15px;margin-top:2px}
.hero-s .meta{display:flex;gap:6px 14px;flex-wrap:wrap;margin-top:8px;font-size:13.5px;color:var(--text-2)}
.hero-s .meta span{display:inline-flex;align-items:center;gap:5px}
.prow{display:flex;align-items:center;gap:12px;padding:14px;border-top:1px solid var(--border)}
.prow:first-child{border-top:0}
.prow .ph{width:52px;height:52px;border-radius:10px;object-fit:cover;flex:none}
.prow .nm{font-weight:600;font-size:15px}
.prow .alt{color:var(--text-3);font-size:13px}
.prow .pr{font-size:14px;margin-top:2px}
.prow.off{opacity:.55}
.add{margin-inline-start:auto;flex:none}
.add .plus{height:38px;padding:0 16px;border-radius:99px;border:1px solid var(--brand);background:var(--surface);color:var(--brand);font:inherit;font-weight:600;font-size:14px;cursor:pointer}
.qbox{display:none;align-items:center;border:1px solid var(--brand);border-radius:99px;overflow:hidden;background:var(--brand-soft)}
.add.has .plus{display:none}.add.has .qbox{display:flex}
.qbox button{width:38px;height:38px;border:0;background:transparent;color:var(--brand);display:grid;place-items:center;cursor:pointer}
.qbox output{min-width:22px;text-align:center;font-weight:700;color:var(--brand);font-variant-numeric:tabular-nums}
.card{background:var(--surface);border:1px solid var(--border);border-radius:16px;padding:16px;margin-top:12px}
.card h2{font-size:16px;margin-bottom:10px}
.kv{display:flex;justify-content:space-between;gap:12px;padding:4px 0;font-size:14.5px}
.kv.t{font-weight:700;font-size:16px;border-top:1px solid var(--border);margin-top:6px;padding-top:10px}
.f{margin-top:14px}.f:first-child{margin-top:0}
.f .input,.f .select{height:48px;font-size:16px;border-radius:12px}
.f .textarea{font-size:16px;border-radius:12px}
.pin{font-size:30px!important;letter-spacing:.6em;text-align:center;height:62px!important;font-variant-numeric:tabular-nums}
.ocard{display:block;padding:14px 16px;border-top:1px solid var(--border);color:inherit;text-decoration:none}
.ocard:first-child{border-top:0}
.ocard .top{display:flex;justify-content:space-between;gap:10px;align-items:center}
.ocard .nm{font-weight:600}
.ocard .sub{font-size:13px;color:var(--text-2);margin-top:3px}
.linkrow{display:flex;align-items:center;gap:12px;padding:15px 16px;border-top:1px solid var(--border);color:var(--text);text-decoration:none;font-size:15px;background:none;border-left:0;border-right:0;border-bottom:0;width:100%;font:inherit;cursor:pointer;text-align:start}
.linkrow:first-child{border-top:0}
.linkrow>.i:last-child:not(:first-child){margin-inline-start:auto;color:var(--text-3)}
.rows>form>.linkrow{border-top:1px solid var(--border)}.rows>form:first-child>.linkrow{border-top:0}
.addstall{margin-top:22px;text-align:center}
.addstall>summary{list-style:none;display:inline-flex}.addstall>summary::-webkit-details-marker{display:none}
.addstall[open]>summary{display:none}
.track{margin-top:6px}
.btn[disabled]{opacity:.45;pointer-events:none}
/* Tap targets: 40px minimum on the busiest controls, 44px on touch screens. */
.cat{height:40px}.prow .add .plus{height:40px!important}.sfield .go{width:44px;height:44px}
@media (pointer:coarse){.cat{height:44px}.prow .add .plus{height:44px!important}.prow .qbox button{width:44px!important;height:44px!important}}
.hello{font-size:21px;line-height:1.3;font-weight:600;letter-spacing:-.01em;margin:18px 2px 0}
.hello+.intro{margin-top:10px}
/* Malayalam words are long: smaller labels so the order tracker and tab bar don't collide. */
html[lang=ml] .track li{font-size:10.5px;overflow-wrap:anywhere}
html[lang=ml] body[data-app] .tabbar a{font-size:10.5px}
.app-main .btn-block{white-space:normal;text-align:center;height:auto;min-height:var(--h);padding-block:8px;line-height:1.3}
.app-main>div[style*="display:grid"]{grid-template-columns:minmax(0,1fr)}
[dir=ltr] .fwd{transform:scaleX(-1)}
</style>`;

