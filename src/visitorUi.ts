/**
 * The visitor app: mobile-first screens that fill the viewport, a fixed app bar, bottom tabs and sticky actions.
 * Screens: Find (search + categories + stalls), Stall, Checkout, Sign in, My stalls (saved), Orders, Order, Account.
 * Works at the festival (find a stall now) and after it (order again from home).
 */
import type { Account } from "./account.ts";
import { orderCode, type Order, type OrderItem, type Product, type Seller } from "./db.ts";
import { deliveryFeeAed } from "./delivery.ts";
import { clientStrings, t } from "./i18n.ts";
import { EMIRATES, names, priceLine, productName, statusBadge, statusLong, track, txt } from "./pages.ts";
import { aed, alert, badge, day, esc, icon, langMenu, monogram, shell, when, type Tab } from "./ui.ts";

export type VTab = "find" | "saved" | "orders" | "account";

const signedIn = (b: Account | null) => Boolean(b?.pin_hash);

function tabsFor(cur: VTab | null, b: Account | null): Tab[] {
	const tabs: Tab[] = [
		{ href: "/", icon: "search", label: t("v.tab.find"), current: cur === "find" },
		{ href: "/saved", icon: "heart", label: t("v.tab.saved"), current: cur === "saved" },
	];
	if (signedIn(b)) tabs.push({ href: "/orders", icon: "package", label: t("v.tab.orders"), current: cur === "orders" });
	tabs.push(
		signedIn(b)
			? { href: "/account", icon: "user", label: t("v.tab.account"), current: cur === "account" }
			: { href: "/signin", icon: "user", label: t("v.tab.signin"), current: cur === "account", auth: true },
	);
	return tabs;
}

interface ScreenOpts {
	tab: VTab | null;
	buyer: Account | null;
	/** Back button target; when set the screen is a pushed screen with a title. */
	back?: string;
	title?: string;
	actions?: string;
	/** Sticky bottom action bar; replaces the tab bar on pushed screens. */
	bottom?: string;
	strings?: string[];
	description?: string;
	/** The sign-in page itself does not need the sheet. */
	noSheet?: boolean;
}

/** The app frame for every visitor screen. */
export function screen(pageTitle: string, body: string, o: ScreenOpts) {
	const bar = o.back
		? `<header class="appbar"><div class="appbar-in">
<a class="ib" href="${esc(o.back)}" data-back aria-label="${esc(t("v.back"))}">${icon("arrowLeft", 22, "flip")}</a>
<div class="appbar-title">${o.title ?? ""}</div>
<div class="appbar-act">${o.actions ?? ""}</div></div></header>`
		: `<header class="appbar"><div class="appbar-in">
<a class="logo" href="/"><span class="logo-mark" aria-hidden="true">ز</span><span class="logo-txt">${t("v.brand")}<small>${esc(t("v.brandSub"))}</small></span></a>
<div class="appbar-act">${o.actions ?? ""}${langMenu()}</div></div></header>`;
	const sheet = !signedIn(o.buyer) && !o.noSheet;
	return shell(pageTitle, `${o.bottom ? `<div class="actionbar"><div class="actionbar-in">${o.bottom}</div></div>` : ""}<main class="app-main" id="top">${body}</main>${sheet ? authSheet() : ""}${BACK_JS}`, {
		topbar: bar,
		noFooter: true,
		tabs: o.bottom ? undefined : tabsFor(o.tab, o.buyer),
		focus: Boolean(o.bottom),
		extraHead: APP_CSS,
		clientStrings: clientStrings(["v.saved", "v.unsaved", "v.saveFail", "stall.copied", ...(sheet ? AUTH_STRINGS : []), ...(o.strings ?? [])]),
		description: o.description,
	}).replace("<body", `<body data-app${o.bottom ? " data-action" : ""}`);
}

/** Back goes where the visitor came from on this site (skipping sign-in), else to the screen's parent. */
const BACK_JS = `<script>window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});document.querySelectorAll('[data-back]').forEach(a=>a.addEventListener('click',e=>{try{const r=document.referrer?new URL(document.referrer):null;
if(r&&r.origin===location.origin&&!r.pathname.startsWith('/signin')&&!r.pathname.endsWith('/checkout')&&r.pathname!==location.pathname&&history.length>1){e.preventDefault();history.back()}}catch(x){}}))</script>`;

const APP_CSS = `<style>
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
.linkrow .i:last-child{margin-inline-start:auto;color:var(--text-3)}
.addstall{margin-top:22px;text-align:center}
.addstall>summary{list-style:none;display:inline-flex}.addstall>summary::-webkit-details-marker{display:none}
.addstall[open]>summary{display:none}
.track{margin-top:6px}
.btn[disabled]{opacity:.45;pointer-events:none}
[dir=ltr] .fwd{transform:scaleX(-1)}
</style>`;

/* ------------------------------------------------------------------ shared */

const CATS: [string, string][] = [
	["dates", "dates|تمر|khlas|sukkari|خلاص|سكري|rutab|رطب"],
	["honey", "honey|عسل|sidr|samar|سدر|سمر"],
	["food", "food|sweet|cake|luqaimat|حلو|أكل|حلويات|خبز|لقيمات"],
	["perfume", "perfume|bukhoor|bakhoor|oud|بخور|عود|عطر|دهن"],
	["crafts", "craft|sadu|basket|palm|سدو|خوص|سلة|حرف"],
	["clothes", "cloth|kandura|abaya|ملابس|كندورة|عباية"],
	["livestock", "camel|goat|milk|cheese|livestock|حليب|ماعز|ناقة|ألبان|جبن"],
];

const heartBtn = (slug: string | null, saved: boolean) =>
	slug
		? `<button type="button" class="ib${saved ? " on" : ""}" data-save="${esc(slug)}" aria-pressed="${saved}" aria-label="${esc(t(saved ? "v.unsave" : "v.save"))}">${icon(saved ? "heartFill" : "heart", 22)}</button>`
		: "";

/** A stall row: picture, names, town and what it sells, with a heart to save it. */
export function stallRow(s: Seller, photo: string | null, products: Product[], saved: boolean) {
	const [title, alt] = names(s.name, s.name_ar);
	const sells = products
		.slice(0, 4)
		.map((p) => productName(p)[0])
		.join(" · ");
	const search = [s.name, s.name_ar, s.town, s.about, s.sells, ...products.flatMap((p) => [p.name_en, p.name_ar])].filter(Boolean).join(" ").toLowerCase();
	return `<div class="row" data-slug="${esc(s.slug)}" data-text="${esc(search)}">
<a href="/s/${esc(s.slug)}">${photo ? `<img class="ph" src="/media/${esc(photo)}" alt="" loading="lazy">` : monogram(title, "md")}
<span style="min-width:0;flex:1"><span class="nm">${txt(title)}</span>${alt ? `<span class="alt">${txt(alt)}</span>` : ""}
<span class="sub" style="display:block">${s.town ? `<bdi>${esc(s.town)}</bdi>${sells ? " · " : ""}` : ""}${sells ? `<span dir="auto">${esc(sells)}</span>` : ""}</span>
${s.source === "demo" ? `<span class="tags">${badge(esc(t("badge.demo")), "warning")}</span>` : ""}</span></a>
${heartBtn(s.slug, saved)}</div>`;
}

const SAVE_JS = `<script>
document.addEventListener('click',async e=>{const b=e.target.closest('[data-save]');if(!b)return;e.preventDefault();
const on=b.getAttribute('aria-pressed')!=='true';b.setAttribute('aria-pressed',on);b.classList.toggle('on',on);
const r=await fetch('/api/save',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({slug:b.dataset.save})}).then(r=>r.json()).catch(()=>null);
if(!r||r.error){b.setAttribute('aria-pressed',!on);b.classList.toggle('on',!on);toast(tr('v.saveFail'));return}
b.innerHTML=r.saved?${JSON.stringify(icon("heartFill", 22))}:${JSON.stringify(icon("heart", 22))};toast(tr(r.saved?'v.saved':'v.unsaved'));
if(!r.saved&&b.closest('[data-unsave-removes]'))b.closest('.row').remove()});
</script>`;

/* -------------------------------------------------------------------- find */

export function findScreen(o: {
	buyer: Account | null;
	stalls: { s: Seller; photo: string | null; products: Product[] }[];
	saved: Set<number>;
	spotForm: string;
}) {
	const list = o.stalls.length
		? `<div class="rows" id="list">${o.stalls.map((x) => stallRow(x.s, x.photo, x.products, o.saved.has(x.s.id))).join("")}</div>
<p id="none" class="empty-s hidden">${esc(t("v.noMatch"))}</p>`
		: `<div class="rows"><div class="empty-s">${icon("store", 30)}<h3>${esc(t("home.empty.title"))}</h3><p>${esc(t("v.emptyBody"))}</p></div></div>`;
	return screen(
		t("home.title"),
		`<form class="searchbox" id="ask" role="search">
<label class="sfield">${icon("search", 20)}<span class="sr">${esc(t("home.searchLabel"))}</span>
<input id="q" name="q" type="search" autocomplete="off" enterkeyhint="search" placeholder="${esc(t("v.searchPh"))}">
<button class="go" aria-label="${esc(t("home.searchBtn"))}"><span class="spin"></span>${icon("arrowLeft", 18, "fwd")}</button></label>
<div class="cats" role="group" aria-label="${esc(t("v.cats"))}">${CATS.map(([k, re]) => `<button type="button" class="cat" data-re="${esc(re)}" aria-pressed="false">${esc(t(`sells.${k}`))}</button>`).join("")}</div>
</form>
<div id="answer" class="answer hidden" aria-live="polite"></div>
<div class="intro" id="intro"><div><b>${esc(t("v.atFest"))}</b>${esc(t("v.atFestBody"))}</div><div><b>${esc(t("v.atHome"))}</b>${esc(t("v.atHomeBody"))}</div></div>
<div class="sect"><h2>${esc(t("home.stalls"))} <span class="count" id="count">${o.stalls.length}</span></h2></div>
${list}
<details class="addstall" id="addStall"><summary class="btn btn-ghost">${icon("camera", 18)}${esc(t("spot.open"))}</summary>
<div style="text-align:start;margin-top:10px">${o.spotForm}</div></details>
${SAVE_JS}
<script>
const HINTS=tr('v.hints').split('|');let hi=0;const qq=document.getElementById('q');setInterval(()=>{if(document.activeElement===qq||qq.value)return;hi=(hi+1)%HINTS.length;qq.placeholder=HINTS[hi]},2800);
const rows=[...document.querySelectorAll('#list .row')],q=document.getElementById('q'),ans=document.getElementById('answer'),cnt=document.getElementById('count'),none=document.getElementById('none');
let cat=null,only=null;
function apply(){const s=q.value.trim().toLowerCase();let n=0;rows.forEach(r=>{const tx=r.dataset.text;const ok=(only?only.includes(r.dataset.slug):(!s||tx.includes(s)))&&(!cat||new RegExp(cat,'i').test(tx));r.classList.toggle('hidden',!ok);if(ok)n++});cnt.textContent=n;if(none)none.classList.toggle('hidden',n>0)}
q.addEventListener('input',()=>{only=null;ans.classList.add('hidden');apply()});
document.querySelectorAll('.cat').forEach(c=>c.onclick=()=>{const on=c.getAttribute('aria-pressed')!=='true';document.querySelectorAll('.cat').forEach(x=>x.setAttribute('aria-pressed','false'));c.setAttribute('aria-pressed',on);cat=on?c.dataset.re:null;apply()});
document.getElementById('ask').onsubmit=async e=>{e.preventDefault();const v=q.value.trim();if(!v)return;const b=e.target.querySelector('.go');busy(b,true);q.blur();
const r=await fetch('/api/ask',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({q:v})}).then(r=>r.json()).catch(()=>({}));busy(b,false);
ans.classList.remove('hidden');ans.classList.toggle('err',!r.answer);ans.textContent=r.answer||tr('home.searchDown');only=r.slugs&&r.slugs.length?r.slugs:null;apply();document.getElementById('intro').classList.add('hidden')};
document.querySelectorAll('a[href="#addStall"]').forEach(a=>a.onclick=()=>{document.getElementById('addStall').open=true});
</script>`,
		{ tab: "find", buyer: o.buyer, strings: ["v.hints", "home.searchDown", "spot.reading", "spot.failed", "spot.btn", "spot.added", "spot.theStall", "spot.drop"], description: t("shell.desc") },
	);
}

/* ------------------------------------------------------------------- stall */

export function stallScreen(o: { buyer: Account | null; s: Seller; products: Product[]; photos: string[]; saved: boolean }) {
	const s = o.s;
	const [title, alt] = names(s.name, s.name_ar);
	const live = o.products.filter((p) => p.status !== "removed");
	const prow = (p: Product) => {
		const off = p.status === "sold_out" || !p.price_aed;
		const [pn, pnAlt] = productName(p);
		return `<div class="prow${p.status === "sold_out" ? " off" : ""}">
${p.photo_key ? `<img class="ph" src="/media/${esc(p.photo_key)}" alt="" loading="lazy">` : ""}
<div style="min-width:0;flex:1"><div class="nm">${txt(pn)}</div>${pnAlt ? `<div class="alt">${txt(pnAlt)}</div>` : ""}
<div class="pr">${priceLine(p.price_aed, p.unit)}${p.status === "sold_out" ? ` · ${badge(esc(t("stall.soldOut")), "neutral")}` : ""}</div></div>
${
	off
		? ""
		: `<div class="add" data-id="${p.id}" data-price="${p.price_aed}"><button type="button" class="plus">${esc(t("v.add"))}</button>
<div class="qbox"><button type="button" data-d="-1" aria-label="${esc(t("stall.less"))}">${icon("minus", 16)}</button><output>0</output><button type="button" data-d="1" aria-label="${esc(t("stall.more"))}">${icon("plus", 16)}</button></div></div>`
}</div>`;
	};
	return screen(
		`${title} · Zad`,
		`<section class="hero-s">${o.photos[0] ? `<img class="cover" src="/media/${esc(o.photos[0])}" alt="${esc(t("stall.photoAlt"))}">` : `<div class="band"></div>`}
<div class="in">${o.photos[0] ? "" : monogram(title, "lg")}
<h1>${txt(title)}</h1>${alt ? `<div class="alt">${txt(alt)}</div>` : ""}
<div class="meta">${s.town ? `<span>${icon("pin", 14)}<bdi>${esc(s.town)}</bdi></span>` : ""}${s.zone ? `<span>${icon("grid", 14)}<bdi>${esc(s.zone)}</bdi></span>` : ""}${
			s.source === "demo" ? badge(esc(t("badge.demo")), "warning") : s.claimed ? badge(esc(t("badge.onZad")), "success") : badge(esc(t("badge.byVisitors")), "neutral")
		}</div>
${s.about ? `<p class="muted" dir="auto" style="margin-top:10px;font-size:14.5px">${esc(s.about)}</p>` : ""}
</div></section>
${s.source === "demo" ? `<div style="margin-top:12px">${alert(esc(t("demo.notice")), "warning")}</div>` : ""}
${!s.claimed && live.length && s.source !== "demo" ? `<div style="margin-top:12px">${alert(esc(t("stall.pricesBody")), "warning", esc(t("stall.pricesTitle")))}</div>` : ""}
<div class="sect"><h2>${esc(t("stall.products"))} <span class="count">${live.length}</span></h2></div>
<div class="rows">${live.length ? live.map(prow).join("") : `<div class="empty-s">${icon("package", 28)}<h3>${esc(t("stall.noProducts"))}</h3><p>${esc(t("stall.noProductsBody"))}</p></div>`}</div>
<div class="card small muted" style="display:grid;gap:8px">
<div class="cluster" style="flex-wrap:nowrap;align-items:flex-start;gap:8px">${icon("wallet", 16)}<span>${esc(t("co.payDirect"))}</span></div>
<div class="cluster" style="flex-wrap:nowrap;align-items:flex-start;gap:8px">${icon("truck", 16)}<span>${esc(t("co.courier"))}</span></div></div>
${SAVE_JS}
<script>
const KEY='zadCart:'+${JSON.stringify(s.slug)},cart=JSON.parse(sessionStorage.getItem(KEY)||'{}'),ZERO=${JSON.stringify(aed(0))};
const fmt=n=>ZERO.replace('0',Number(n).toLocaleString('en-US',{maximumFractionDigits:2}));
function render(){let n=0,sum=0;document.querySelectorAll('.add').forEach(a=>{const q=cart[a.dataset.id]||0;a.classList.toggle('has',q>0);a.querySelector('output').textContent=q;n+=q;sum+=q*Number(a.dataset.price)});
document.getElementById('cN').textContent=tr('co.items',{n});document.getElementById('cT').textContent=fmt(sum);document.getElementById('go').toggleAttribute('disabled',n===0);sessionStorage.setItem(KEY,JSON.stringify(cart))}
document.querySelectorAll('.add').forEach(a=>{const id=a.dataset.id;a.querySelector('.plus').onclick=()=>{cart[id]=1;render()};a.querySelectorAll('[data-d]').forEach(b=>b.onclick=()=>{cart[id]=Math.max(0,Math.min(99,(cart[id]||0)+Number(b.dataset.d)));if(!cart[id])delete cart[id];render()})});
document.getElementById('share').onclick=async()=>{const url=location.origin+'/s/'+${JSON.stringify(s.slug)};if(navigator.share){try{await navigator.share({title:document.title,url})}catch(e){}}else{await navigator.clipboard.writeText(url).catch(()=>{});toast(tr('stall.copied'))}};
render();
</script>`,
		{
			tab: null,
			buyer: o.buyer,
			back: "/",
			title: txt(title),
			actions: `<button type="button" class="ib" id="share" aria-label="${esc(t("stall.share"))}">${icon("share", 20)}</button>${heartBtn(s.slug, o.saved)}`,
			bottom: `<div class="sum"><small id="cN"></small><b id="cT">${aed(0)}</b></div><a class="btn btn-primary" id="go" href="/s/${esc(s.slug)}/checkout"${signedIn(o.buyer) ? "" : ` data-auth data-next="/s/${esc(s.slug)}/checkout"`} disabled>${esc(t("v.continue"))}</a>`,
			strings: ["co.items"],
		},
	);
}

/* ---------------------------------------------------------------- checkout */

export function checkoutScreen(o: { buyer: Account; s: Seller; products: Product[] }) {
	const s = o.s;
	const [title] = names(s.name, s.name_ar);
	const fee = deliveryFeeAed();
	const sellerPays = s.fee_payer === "seller";
	const b = o.buyer;
	const prods = Object.fromEntries(o.products.filter((p) => p.price_aed && p.status === "live").map((p) => [p.id, { n: productName(p)[0], p: p.price_aed }]));
	return screen(
		`${t("co.title")} · Zad`,
		`<form id="co" novalidate>
<section class="card"><h2>${esc(t("co.yourOrder"))}</h2><div id="lines" class="small"></div>
<div class="kv" style="margin-top:8px"><span>${esc(t("co.subtotal"))}</span><span id="sub" class="num"></span></div>
<div class="kv"><span>${esc(sellerPays ? t("co.delivery") : t("co.deliveryAbout"))}</span><span class="num">${sellerPays ? esc(t("co.sellerPays")) : aed(fee)}</span></div>
<div class="kv t"><span>${esc(t("co.estTotal"))}</span><span id="tot" class="num"></span></div>
<a href="/s/${esc(s.slug)}" class="small" style="display:inline-block;margin-top:10px">${esc(t("v.editItems"))}</a></section>
<section class="card"><h2>${esc(t("co.title"))}</h2>
<div class="f"><label class="label" for="name">${esc(t("co.name"))}</label><input class="input" id="name" name="name" autocomplete="name" dir="auto" required value="${esc(b.name ?? "")}"></div>
<div class="f"><label class="label" for="emirate">${esc(t("co.emirate"))}</label><select class="select" id="emirate" name="emirate" required><option value="">${esc(t("co.select"))}</option>${EMIRATES.map(([v, k]) => `<option value="${esc(v)}"${b.emirate === v ? " selected" : ""}>${esc(t(k))}</option>`).join("")}</select></div>
<div class="f"><label class="label" for="address">${esc(t("co.address"))}</label><input class="input" id="address" name="address" autocomplete="street-address" dir="auto" placeholder="${esc(t("co.addressPh"))}" required value="${esc(b.address ?? "")}"></div>
<div class="f"><label class="label" for="note">${esc(t("co.note"))} <span class="opt">${esc(t("common.optional"))}</span></label><textarea class="textarea" id="note" name="note" rows="2" dir="auto" placeholder="${esc(t("co.notePh"))}"></textarea></div>
<p class="small muted" style="margin-top:12px">${icon("phone", 14)} ${esc(t("v.callOn", { phone: `+${b.phone ?? ""}` }))}</p>
<label class="check" style="margin-top:12px"><input type="checkbox" name="consent"${b.consent_updates ? " checked" : ""}> ${esc(t("co.consent"))}</label>
</section>
<p class="small muted" style="margin-top:12px">${icon("wallet", 14)} ${esc(t("co.payDirect"))}</p>
</form>
<script>
const SLUG=${JSON.stringify(s.slug)},P=${JSON.stringify(prods)},FEE=${sellerPays ? 0 : fee},ZERO=${JSON.stringify(aed(0))};
const fmt=n=>ZERO.replace('0',Number(n).toLocaleString('en-US',{maximumFractionDigits:2}));
const cart=JSON.parse(sessionStorage.getItem('zadCart:'+SLUG)||'{}');let sub=0,html='';
for(const id in cart){if(!P[id]||!cart[id])continue;sub+=cart[id]*P[id].p;html+='<div class="kv"><span dir="auto">'+cart[id]+' × '+P[id].n.replace(/</g,'&lt;')+'</span><span class="num">'+fmt(cart[id]*P[id].p)+'</span></div>'}
if(!sub)location.replace('/s/'+SLUG);
document.getElementById('lines').innerHTML=html;document.getElementById('sub').textContent=fmt(sub);document.getElementById('tot').textContent=fmt(sub+FEE);document.getElementById('pT').textContent=fmt(sub+FEE);
document.getElementById('place').onclick=async()=>{const f=document.getElementById('co');const bad=[...f.querySelectorAll('[required]')].find(x=>!x.value.trim());if(bad){bad.focus();bad.reportValidity&&bad.reportValidity();return}
const b=document.getElementById('place');busy(b,true);
const items=Object.keys(cart).filter(id=>P[id]&&cart[id]>0).map(id=>({product_id:+id,qty:cart[id]}));
const r=await fetch('/api/order',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({slug:SLUG,items,note:f.note.value,name:f.name.value,emirate:f.emirate.value,address:f.address.value,consent_updates:f.consent.checked})}).then(r=>r.json()).catch(()=>({error:tr('co.failed')}));
if(r.signin){if(window.openAuth){busy(b,false);openAuth(location.pathname)}else location.href='/signin?next='+encodeURIComponent(location.pathname);return}
if(r.error){busy(b,false);toast(r.error);return}
sessionStorage.removeItem('zadCart:'+SLUG);location.replace(r.link)};
</script>`,
		{
			tab: null,
			buyer: o.buyer,
			back: `/s/${s.slug}`,
			title: `${esc(t("co.title"))} · ${txt(title)}`,
			bottom: `<div class="sum"><small>${esc(t("co.estTotal"))}</small><b id="pT">${aed(0)}</b></div><button type="button" class="btn btn-primary" id="place"><span class="spin"></span><span class="t">${esc(t("v.place"))}</span></button>`,
			strings: ["co.failed"],
		},
	);
}

/* ----------------------------------------------------------------- sign in */

/**
 * Sign in or sign up: phone, then PIN (new numbers also give a name and confirm the PIN).
 * Used inside the bottom sheet on every screen, and as a full page for links that need sign-in.
 * After success: go to `next` (replacing this step in history) or reload the current screen.
 */
function authBlock(next: string | null) {
	return `<form id="auth" novalidate autocomplete="on">
<div class="f" id="stPhone"><label class="label" for="phone">${esc(t("co.phone"))}</label><input class="input" id="phone" name="phone" type="tel" inputmode="tel" autocomplete="tel" dir="ltr" placeholder="05X XXX XXXX" required></div>
<div id="stPin" class="hidden">
<p class="small muted" id="who" style="margin-top:14px"></p>
<div class="f hidden" id="nameF"><label class="label" for="name">${esc(t("co.name"))}</label><input class="input" id="name" name="name" autocomplete="name" dir="auto"></div>
<div class="f"><label class="label" for="pin" id="pinL"></label><input class="input pin" id="pin" name="pin" type="password" inputmode="numeric" autocomplete="current-password" pattern="[0-9]{4}" maxlength="4" dir="ltr"></div>
<div class="f hidden" id="pin2F"><label class="label" for="pin2">${esc(t("v.confirmPin"))}</label><input class="input pin" id="pin2" name="pin2" type="password" inputmode="numeric" autocomplete="new-password" pattern="[0-9]{4}" maxlength="4" dir="ltr"></div>
<p class="small muted" id="pinHint" style="margin-top:8px"></p>
<button type="button" class="btn btn-ghost btn-sm" id="change" style="margin-top:6px">${esc(t("v.otherNumber"))}</button>
</div>
<div id="err" class="hidden" style="margin-top:12px"></div>
<button type="submit" class="btn btn-primary btn-block" id="authGo" style="--h:52px;font-size:16px;font-weight:600;border-radius:12px;margin-top:18px"><span class="spin"></span><span class="t">${esc(t("v.continue"))}</span></button>
<p class="small muted" style="margin-top:10px;text-align:center">${esc(t("v.signinWhy"))}</p>
</form>
<script>
(()=>{let NEXT=${JSON.stringify(next)};const f=document.getElementById('auth'),btn=document.getElementById('authGo'),err=document.getElementById('err');let step='phone',exists=false;
window.zadAuthNext=v=>{NEXT=v};
function showErr(m){err.innerHTML=${JSON.stringify(alert("<span></span>", "danger"))};err.querySelector('span').textContent=m;err.classList.remove('hidden')}
async function go(){err.classList.add('hidden');
if(step==='phone'){const ph=f.phone.value.trim();if(!ph){f.phone.focus();return}busy(btn,true);
const r=await fetch('/api/auth/check',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({phone:ph})}).then(r=>r.json()).catch(()=>({}));busy(btn,false);
if(!r.ok){showErr(tr('v.errPhone'));return}exists=r.exists;step='pin';document.getElementById('stPin').classList.remove('hidden');f.phone.readOnly=true;
document.getElementById('nameF').classList.toggle('hidden',exists);document.getElementById('pin2F').classList.toggle('hidden',exists);f.pin.autocomplete=exists?'current-password':'new-password';
document.getElementById('who').textContent=tr(exists?'v.welcomeBack':'v.newHere');document.getElementById('pinL').textContent=tr(exists?'v.enterPin':'v.createPin');document.getElementById('pinHint').textContent=tr(exists?'v.pinForgot':'v.pinRemember');
btn.querySelector('.t').textContent=tr(exists?'v.signin':'v.createAcc');(exists?f.pin:f.name).focus();return}
const pin=f.pin.value.trim();if(!/^\\d{4}$/.test(pin)){showErr(tr('v.errPin'));f.pin.focus();return}if(!exists&&!f.name.value.trim()){f.name.focus();return}
if(!exists&&f.pin2.value!==pin){if(f.pin2.value.length===4){showErr(tr('v.pinMismatch'));f.pin2.value=''}f.pin2.focus();return}
busy(btn,true);const r=await fetch('/api/auth',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({phone:f.phone.value,pin,name:f.name.value})}).then(r=>r.json()).catch(()=>({error:'v.errGeneric'}));
if(r.ok){if(!NEXT)location.reload();else if(document.getElementById('authSheet'))location.href=NEXT;else location.replace(NEXT);return}busy(btn,false);showErr(tr(r.error||'v.errGeneric'))}
f.onsubmit=e=>{e.preventDefault();go()};
f.pin.addEventListener('input',()=>{f.pin.value=f.pin.value.replace(/\\D/g,'').slice(0,4);if(f.pin.value.length===4){if(exists)go();else f.pin2.focus()}});
f.pin2.addEventListener('input',()=>{f.pin2.value=f.pin2.value.replace(/\\D/g,'').slice(0,4);if(f.pin2.value.length===4&&f.name.value.trim())go()});
document.getElementById('change').onclick=()=>{step='phone';f.phone.readOnly=false;document.getElementById('stPin').classList.add('hidden');f.pin.value='';f.pin2.value='';btn.querySelector('.t').textContent=tr('v.continue');f.phone.focus()};
})();
</script>`;
}

const AUTH_STRINGS = ["v.pinMismatch", "v.errPhone", "v.errPin", "v.errGeneric", "v.welcomeBack", "v.newHere", "v.enterPin", "v.createPin", "v.pinForgot", "v.pinRemember", "v.signin", "v.createAcc", "v.continue", "v.wrong", "v.locked", "v.errName"];

/** The bottom sheet: on every screen for signed-out visitors. Any link with data-auth opens it. */
function authSheet() {
	return `<div class="sheet" id="authSheet" aria-hidden="true"><div class="sheet-bg" data-close></div>
<div class="sheet-panel" role="dialog" aria-modal="true" aria-labelledby="authT">
<div class="sheet-grip" aria-hidden="true"></div>
<div class="cluster" style="justify-content:space-between;align-items:flex-start"><div><h2 id="authT" style="font-size:20px">${esc(t("v.signinTitle"))}</h2><p class="muted small" style="margin-top:4px">${esc(t("v.signinLead"))}</p></div>
<button type="button" class="ib" data-close aria-label="${esc(t("v.close"))}">${icon("x", 20)}</button></div>
<div style="margin-top:14px">${authBlock(null)}</div></div></div>
<script>
(()=>{const sh=document.getElementById('authSheet');
window.openAuth=next=>{window.zadAuthNext(next||null);sh.classList.add('open');sh.setAttribute('aria-hidden','false');setTimeout(()=>document.getElementById('phone').focus(),250)};
const close=()=>{sh.classList.remove('open');sh.setAttribute('aria-hidden','true')};
sh.querySelectorAll('[data-close]').forEach(x=>x.onclick=close);document.addEventListener('keydown',e=>{if(e.key==='Escape')close()});
document.addEventListener('click',e=>{const a=e.target.closest('[data-auth]');if(!a)return;e.preventDefault();openAuth(a.dataset.next||null)});
})();
</script>`;
}

export function signinScreen(o: { buyer: Account | null; next: string }) {
	return screen(
		`${t("v.signinTitle")} · Zad`,
		`<div style="padding:8px 2px 0"><h1 style="font-size:24px">${esc(t("v.signinTitle"))}</h1><p class="muted" style="margin-top:6px">${esc(t("v.signinLead"))}</p></div>
<div class="card">${authBlock(o.next)}</div>`,
		{ tab: "account", buyer: o.buyer, back: "/", title: esc(t("v.signinTitle")), noSheet: true, strings: AUTH_STRINGS },
	);
}

/* ---------------------------------------------------------------- my stalls */

export function savedScreen(o: { buyer: Account | null; stalls: { s: Seller; photo: string | null; products: Product[] }[] }) {
	return screen(
		`${t("v.tab.saved")} · Zad`,
		`<div class="sect" style="margin-top:6px"><h2 style="font-size:20px">${esc(t("v.tab.saved"))}</h2></div>
${
	o.stalls.length
		? `<div class="rows" data-unsave-removes>${o.stalls.map((x) => stallRow(x.s, x.photo, x.products, true)).join("")}</div>`
		: `<div class="rows"><div class="empty-s">${icon("heart", 30)}<h3>${esc(t("me.noSaved"))}</h3><p>${esc(t("v.savedEmpty"))}</p><a class="btn btn-primary" style="margin-top:14px" href="/">${esc(t("me.browse"))}</a></div></div>`
}
${!signedIn(o.buyer) && o.stalls.length ? `<p class="small muted" style="margin-top:12px;text-align:center"><a href="/signin?next=/saved" data-auth>${esc(t("v.signinToKeep"))}</a></p>` : ""}
${SAVE_JS}`,
		{ tab: "saved", buyer: o.buyer },
	);
}

/* ------------------------------------------------------------------ orders */

export function ordersScreen(o: { buyer: Account; orders: (Order & { slug: string; name: string | null; name_ar: string | null })[]; itemNames: Map<number, string> }) {
	return screen(
		`${t("v.tab.orders")} · Zad`,
		`<div class="sect" style="margin-top:6px"><h2 style="font-size:20px">${esc(t("v.tab.orders"))}</h2></div>
${
	o.orders.length
		? `<div class="rows">${o.orders
				.map((x) => {
					const items = (JSON.parse(x.items) as OrderItem[]).filter((i) => i.product_id > 0);
					const label = (i: OrderItem) => o.itemNames.get(i.product_id) ?? i.name;
					return `<a class="ocard" href="/o/${esc(orderCode(x))}"><div class="top"><span class="nm">${txt(names(x.name, x.name_ar)[0])}</span>${statusBadge(x.status)}</div>
<div class="sub">${esc(orderCode(x))} · ${when(x.created_at, false)} · ${aed(x.subtotal_aed)}</div>
<div class="sub" dir="auto">${esc(items.map((i) => `${i.qty} × ${label(i)}`).join(", "))}</div></a>`;
				})
				.join("")}</div>`
		: `<div class="rows"><div class="empty-s">${icon("package", 30)}<h3>${esc(t("me.noOrders"))}</h3><p>${esc(t("v.ordersEmpty"))}</p><a class="btn btn-primary" style="margin-top:14px" href="/">${esc(t("me.browse"))}</a></div></div>`
}`,
		{ tab: "orders", buyer: o.buyer },
	);
}

export function orderScreen(o: { buyer: Account | null; order: Order; s: Seller; itemNames: Map<number, string> }) {
	const x = o.order;
	const s = o.s;
	const items = JSON.parse(x.items) as OrderItem[];
	const ended = x.status === "declined" || x.status === "expired";
	const note = items.find((i) => i.product_id === 0);
	return screen(
		`${t("order.title", { id: orderCode(x) })} · Zad`,
		`<section class="card" style="margin-top:4px">
<div class="cluster" style="justify-content:space-between"><h1 style="font-size:20px">${esc(t("order.title", { id: orderCode(x) }))}</h1>${statusBadge(x.status)}</div>
<p class="muted small" style="margin-top:4px">${t("order.from", { stall: `<a href="/s/${esc(s.slug)}">${txt(names(s.name, s.name_ar)[0])}</a>` })} · ${when(x.created_at)}</p>
<div style="font-weight:600;margin-top:14px">${esc(statusLong(x.status))}</div>
${ended ? `<div style="margin-top:10px">${alert(esc(x.status === "expired" ? t("order.endedExpired") : t("order.endedDeclined")), "neutral")}</div>` : track(x.status)}
${x.pickup_date && !ended ? `<p class="small muted" style="margin-top:12px">${icon("truck", 14)} ${t("order.pickup", { day: `<b>${esc(day(x.pickup_date))}</b>` })}</p>` : ""}
</section>
${s.source === "demo" ? `<div style="margin-top:12px">${alert(esc(t("demo.notice")), "warning")}</div>` : ""}
<section class="card"><h2>${esc(t("order.items"))}</h2>
${items
	.filter((i) => i.product_id > 0)
	.map((i) => `<div class="kv"><span dir="auto">${i.qty} × ${esc(o.itemNames.get(i.product_id) ?? i.name)}</span><span class="num">${i.price_aed ? aed(i.price_aed * i.qty) : esc(t("order.onRequest"))}</span></div>`)
	.join("")}
${note ? `<p class="small muted" dir="auto" style="margin-top:8px">${esc(note.name)}</p>` : ""}
<div class="kv" style="margin-top:6px"><span>${esc(t("co.subtotal"))}</span><span class="num">${aed(x.subtotal_aed)}</span></div>
<div class="kv"><span>${esc(t("co.deliveryAbout"))}</span><span class="num">${x.fee_payer === "seller" ? esc(t("co.sellerPays")) : aed(x.delivery_fee_aed)}</span></div>
<div class="kv t"><span>${esc(t("order.totalPay"))}</span><span class="num">${aed(x.subtotal_aed + (x.fee_payer === "seller" ? 0 : x.delivery_fee_aed))}</span></div>
${x.status === "pending" ? `<p class="small muted" style="margin-top:10px">${esc(t("order.pendingPrice"))}</p>` : ""}
</section>
<div style="display:grid;gap:10px;margin-top:14px">
<button type="button" class="btn btn-secondary btn-block" style="--h:48px" id="again">${icon("repeat", 16)}${esc(t("me.again"))}</button>
<script>document.getElementById('again').onclick=()=>{sessionStorage.setItem('zadCart:'+${JSON.stringify(s.slug)},${JSON.stringify(JSON.stringify(Object.fromEntries(items.filter((i) => i.product_id > 0).map((i) => [i.product_id, i.qty]))))});location.href='/s/'+${JSON.stringify(s.slug)}+'/checkout'}</script>
<a class="btn btn-ghost btn-block" href="/feedback?as=visitor">${esc(t("fb.orderAsk"))}</a></div>`,
		{ tab: "orders", buyer: o.buyer, back: signedIn(o.buyer) ? "/orders" : "/", title: esc(t("order.title", { id: orderCode(x) })) },
	);
}

/* ----------------------------------------------------------------- account */

export function accountScreen(o: { buyer: Account; saved?: boolean }) {
	const b = o.buyer;
	return screen(
		`${t("v.tab.account")} · Zad`,
		`<section class="card" style="display:flex;gap:14px;align-items:center;margin-top:4px">${monogram(b.name ?? "?", "md")}
<div><div style="font-weight:600;font-size:17px" dir="auto">${esc(b.name ?? "")}</div><div class="muted small" dir="ltr">+${esc(b.phone ?? "")}</div></div></section>
${o.saved ? `<div style="margin-top:12px">${alert(esc(t("v.savedDetails")), "success")}</div>` : ""}
<form class="card" method="post" action="/account"><h2>${esc(t("v.deliveryDefaults"))}</h2>
<div class="f"><label class="label" for="name">${esc(t("co.name"))}</label><input class="input" id="name" name="name" dir="auto" required maxlength="60" value="${esc(b.name ?? "")}"></div>
<div class="f"><label class="label" for="emirate">${esc(t("co.emirate"))}</label><select class="select" id="emirate" name="emirate"><option value="">${esc(t("co.select"))}</option>${EMIRATES.map(([v, k]) => `<option value="${esc(v)}"${b.emirate === v ? " selected" : ""}>${esc(t(k))}</option>`).join("")}</select></div>
<div class="f"><label class="label" for="address">${esc(t("co.address"))}</label><input class="input" id="address" name="address" dir="auto" maxlength="300" value="${esc(b.address ?? "")}" placeholder="${esc(t("co.addressPh"))}"></div>
<button class="btn btn-primary btn-block" style="--h:48px;margin-top:14px">${esc(t("v.save2"))}</button></form>
<nav class="rows" style="margin-top:12px">
<a class="linkrow" href="/orders">${icon("package", 18)}${esc(t("v.tab.orders"))}${icon("chevronRight", 16, "flip")}</a>
<a class="linkrow" href="/saved">${icon("heart", 18)}${esc(t("v.tab.saved"))}${icon("chevronRight", 16, "flip")}</a>
<a class="linkrow" href="/feedback">${icon("message", 18)}${esc(t("fb.link"))}${icon("chevronRight", 16, "flip")}</a>
<form method="post" action="/signout"><button class="linkrow" style="color:var(--danger)">${icon("logout", 18)}${esc(t("v.signout"))}</button></form>
</nav>
<p class="small faint" style="text-align:center;margin-top:18px">${esc(t("foot.built"))} · <a href="/seller">${esc(t("nav.sellers"))}</a></p>`,
		{ tab: "account", buyer: b, actions: `<form method="post" action="/signout" style="display:inline"><button class="ib" aria-label="${esc(t("v.signout"))}" title="${esc(t("v.signout"))}">${icon("logout", 20)}</button></form>` },
	);
}

/** "Add a stall you visited": a visitor's photo of a stall or price board becomes a listing. */
export function spotForm() {
	return `<form id="spot" class="card" style="margin-top:0">
<h2>${esc(t("spot.title"))}</h2><p class="small muted" style="margin:-4px 0 12px">${esc(t("spot.sub"))}</p>
<label class="drop" id="drop"><input type="file" name="photo" accept="image/*" required aria-label="${esc(t("spot.photoLabel"))}">
${icon("camera", 22)}<img class="drop-preview" alt=""><span class="drop-title">${esc(t("spot.drop"))}</span><span class="drop-hint">${esc(t("spot.dropHint"))}</span></label>
<div class="f"><label class="label" for="zone">${esc(t("spot.where"))} <span class="opt">${esc(t("common.optional"))}</span></label><input class="input" id="zone" name="zone" dir="auto" placeholder="${esc(t("spot.wherePh"))}"></div>
<div class="f"><label class="label" for="note">${esc(t("spot.note"))} <span class="opt">${esc(t("common.optional"))}</span></label><input class="input" id="note" name="note" dir="auto" placeholder="${esc(t("spot.notePh"))}"></div>
<button class="btn btn-primary btn-block" style="--h:48px;margin-top:14px"><span class="spin"></span>${icon("upload")}<span class="t">${esc(t("spot.btn"))}</span></button>
<div id="spotResult" style="margin-top:12px" aria-live="polite"></div>
<p class="small muted" style="margin-top:10px">${esc(t("spot.foot"))}</p></form>
<script>
const drop=document.getElementById('drop'),file=drop.querySelector('input');
file.onchange=()=>{const f=file.files[0];drop.classList.toggle('has',!!f);if(f){drop.querySelector('.drop-title').textContent=f.name;drop.querySelector('.drop-preview').src=URL.createObjectURL(f)}};
document.getElementById('spot').onsubmit=async e=>{e.preventDefault();if(!file.files[0]){toast(tr('spot.drop'));return}const b=e.target.querySelector('button');busy(b,true,tr('spot.reading'));
const out=document.getElementById('spotResult');out.innerHTML='';
const r=await fetch('/api/spot',{method:'POST',body:new FormData(e.target)}).then(r=>r.json()).catch(()=>({error:tr('spot.failed')}));
busy(b,false,tr('spot.btn'));
if(r.error){out.innerHTML=${JSON.stringify(alert("<span></span>", "danger"))};out.querySelector('span').textContent=r.error;return}
out.innerHTML=${JSON.stringify(alert('<span class="m"></span> <a class="n"></a>', "success"))};
const a=out.querySelector('a.n');a.href='/s/'+r.slug;a.textContent=r.name||tr('spot.theStall');out.querySelector('.m').textContent=tr('spot.added',{name:r.name||tr('spot.theStall'),n:r.added});
e.target.reset();drop.classList.remove('has');drop.querySelector('.drop-title').textContent=tr('spot.drop')};
</script>`;
}

/** Product names in the reader's language for the items of some orders (orders store one name at the time of ordering). */
export function itemNameMap(products: Product[]): Map<number, string> {
	return new Map(products.map((p) => [p.id, productName(p)[0]]));
}
