/**
 * The seller's shop: the web twin of the WhatsApp channel, as mobile-first app screens (same frame as visitors).
 * Tabs: Shop (what to do next), Add (photo, voice or typing), Orders, QR. Account (shop details, PIN, sign out)
 * from the app bar. Signed in by a session (phone + PIN, or a one-time private link from WhatsApp).
 */
import { appFrame } from "./appFrame.ts";
import { orderCode, type Order, type OrderItem, type Product, type Seller } from "./db.ts";
import { arabicDay, nextPickupDate } from "./delivery.ts";
import { lang, queryParam, t } from "./i18n.ts";
import { displayName, EMIRATES, statusBadge } from "./pages.ts";
import { aed, alert, badge, day, esc, icon, waMode, waNumber, waPretty, when, type Tab } from "./ui.ts";
import { whatsappConfigured } from "./whatsapp.ts";

export type ShopTab = "home" | "add" | "orders" | "qr" | "account";

export interface ChatMessage {
	direction: string;
	kind: string | null;
	body: string | null;
	created_at: string;
}

interface Base {
	seller: Seller & { pin_hash?: string | null };
	base: string;
	pending: number;
}

export const UNITS = ["kg", "box", "piece", "jar", "bottle", "litre", "pack"] as const;

const R = "/seller/shop";
const pickup = () => (lang() === "ar" ? arabicDay(nextPickupDate()) : day(nextPickupDate()));
const unitText = (u: string | null) => (u ? ((UNITS as readonly string[]).includes(u) ? t(`unit.${u}`) : u) : "");
const shopName = (s: Seller) => (s.name || s.name_ar ? displayName(s) : t("chat.noName"));

const CSS = `<style>
.status-row{display:flex;justify-content:space-between;align-items:center;gap:10px;margin:2px 2px 12px}
.status-row .nm{font-size:20px;font-weight:600;line-height:1.3;overflow-wrap:anywhere}
.checklist{list-style:none;margin:0;padding:0}
.checklist li{display:flex;gap:14px;align-items:center;padding:14px 16px;border-top:1px solid var(--border)}
.checklist li:first-child{border-top:0}
.checklist .n{flex:none;width:30px;height:30px;border-radius:50%;display:grid;place-items:center;font-weight:600;font-size:14px;background:var(--subtle);border:1px solid var(--border-strong)}
.checklist li.done .n{background:var(--success);border-color:var(--success);color:#fff}
.checklist li.done .ttl{color:var(--text-3);text-decoration:line-through}
.checklist .ttl{font-weight:600;font-size:15px}
.checklist .sub{font-size:13px;color:var(--text-2);margin-top:2px}
.checklist a{display:flex;gap:14px;align-items:center;flex:1;min-width:0;color:inherit;text-decoration:none}
.ways{display:grid;gap:10px}
.way{display:flex;align-items:center;gap:14px;width:100%;padding:14px 16px;border:1px solid var(--border-strong);border-radius:14px;background:var(--surface);font:inherit;text-align:start;color:var(--text);cursor:pointer;position:relative}
.way:hover{background:var(--subtle)}
.way .ic{width:46px;height:46px;border-radius:12px;display:grid;place-items:center;background:var(--brand-soft);color:var(--brand);flex:none}
.way b{font-size:15.5px;display:block}
.way small{font-size:13px;color:var(--text-2);display:block;margin-top:2px}
.way.rec{border-color:var(--danger);background:var(--danger-soft)}
.way.rec .ic{background:var(--danger);color:#fff}
.way input[type=file]{position:absolute;inset:0;opacity:0;cursor:pointer}
.reply{display:flex;gap:10px;align-items:flex-start;margin-bottom:14px}
.reply .av{flex:none;width:32px;height:32px;border-radius:9px;background:var(--brand);color:#fff;display:grid;place-items:center;font-family:var(--font-ar);font-weight:700}
.reply .bub-in{background:var(--surface);border:1px solid var(--border);border-radius:14px;padding:10px 13px;white-space:pre-wrap;overflow-wrap:anywhere;font-size:15px}
.prod{display:flex;gap:12px;align-items:center;padding:14px 16px;border-top:1px solid var(--border)}
.prod:first-child{border-top:0}
.prod .nm{font-weight:600;font-size:15px}
.prod .pr{font-size:14px;color:var(--text-2);margin-top:3px}
.prod .acts{margin-inline-start:auto;display:flex;gap:6px;flex:none;align-items:center}
.prod .acts form{display:inline}
.inline-price{display:flex;gap:6px;margin-top:8px}
.inline-price .input{height:40px;width:120px}
.busy-over{position:fixed;inset:0;background:rgba(247,247,245,.88);backdrop-filter:blur(2px);z-index:70;display:none;place-items:center;text-align:center;padding:24px}
.busy-over.show{display:grid}
.busy-over .spin{width:34px;height:34px;border-width:3px;color:var(--brand);margin:0 auto 14px;display:block}
.qrbox{max-width:280px;margin:0 auto}
.qrbox svg{width:100%;height:auto;display:block}
.log .bub{max-width:86%;margin-top:8px}
.log .me{margin-inline-start:auto;text-align:end}
.log .bub-in{display:inline-block;padding:8px 11px;border-radius:12px;font-size:14px;white-space:pre-wrap;overflow-wrap:anywhere;text-align:start}
.log .me .bub-in{background:var(--brand-soft);border:1px solid var(--brand-border)}
.log .zad .bub-in{background:var(--surface);border:1px solid var(--border)}
.log .tm{font-size:11px;color:var(--text-3);margin-top:2px}
.prod.tap{cursor:pointer;width:100%;background:none;border-left:0;border-right:0;border-bottom:0;font:inherit;color:inherit;text-align:start}
.prod.tap:hover{background:var(--subtle)}
.prod .chev{color:var(--text-3);flex:none}
.zreply{display:none;gap:10px;align-items:flex-start;margin-bottom:14px;padding:12px 14px;border:1px solid var(--brand-border);background:var(--brand-soft);border-radius:14px}
.zreply.show{display:flex}
.zreply .av{flex:none;width:30px;height:30px;border-radius:9px;background:var(--brand);color:#fff;display:grid;place-items:center;font-family:var(--font-ar);font-weight:700}
.zreply .txt{flex:1;min-width:0;white-space:pre-wrap;overflow-wrap:anywhere;font-size:15px}
.seg{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.seg label{position:relative}
.seg input{position:absolute;opacity:0;pointer-events:none}
.seg span{display:grid;place-items:center;height:46px;border-radius:12px;border:1px solid var(--border-strong);background:var(--surface);font-size:15px;cursor:pointer}
.seg input:checked+span{border-color:var(--brand);background:var(--brand-soft);color:var(--brand);font-weight:600}
.linkrow-card{display:flex;align-items:center;gap:12px;padding:14px 16px;border:1px solid var(--border);border-radius:14px;background:var(--surface);color:inherit;text-decoration:none;margin-top:16px}
.linkrow-card .ic{flex:none;width:40px;height:40px;border-radius:12px;background:var(--subtle);display:grid;place-items:center;color:var(--text-2)}
.chat{display:flex;flex-direction:column;gap:2px;padding-bottom:8px}
</style>`;

/** A bottom sheet with a form; opened by any [data-sheet="id"] button. */
function sheet(id: string, title: string, body: string) {
	return `<div class="sheet" id="${id}" aria-hidden="true"><div class="sheet-bg" data-close></div>
<div class="sheet-panel" role="dialog" aria-modal="true" aria-labelledby="${id}T"><div class="sheet-grip" aria-hidden="true"></div>
<div class="cluster" style="justify-content:space-between"><h2 id="${id}T" style="font-size:19px">${esc(title)}</h2><button type="button" class="ib" data-close aria-label="${esc(t("v.close"))}">${icon("x", 20)}</button></div>
<div style="margin-top:12px">${body}</div></div></div>`;
}
const SHEET_JS = `<script>
document.addEventListener('click',e=>{const o=e.target.closest('[data-sheet]');if(o){e.preventDefault();const s=document.getElementById(o.dataset.sheet);s.classList.add('open');s.setAttribute('aria-hidden','false');const i=s.querySelector('input:not([type=hidden])');if(i)setTimeout(()=>i.focus(),250);return}
const c=e.target.closest('[data-close]');if(c){const s=c.closest('.sheet');s.classList.remove('open');s.setAttribute('aria-hidden','true')}});
document.addEventListener('keydown',e=>{if(e.key==='Escape')document.querySelectorAll('.sheet.open').forEach(s=>s.classList.remove('open'))});
</script>`;

function pinSheet() {
	return sheet(
		"pinSheet",
		t("shop.pinTitle"),
		`<p class="muted small">${esc(t("shop.pinLead"))}</p>
<form method="post" action="${R}/pin" id="pinF" novalidate>
<div class="f"><label class="label" for="np">${esc(t("v.createPin"))}</label><input class="input pin" id="np" name="pin" type="password" inputmode="numeric" autocomplete="new-password" maxlength="4" dir="ltr" required></div>
<div class="f"><label class="label" for="np2">${esc(t("v.confirmPin"))}</label><input class="input pin" id="np2" name="pin2" type="password" inputmode="numeric" autocomplete="new-password" maxlength="4" dir="ltr" required></div>
<button class="btn btn-primary btn-block" style="--h:50px;margin-top:16px;border-radius:12px;font-weight:600">${esc(t("shop.save"))}</button></form>
<script>document.getElementById('pinF').onsubmit=e=>{const f=e.target;if(!/^\\d{4}$/.test(f.pin.value)){e.preventDefault();toast(tr('v.errPin'));return}if(f.pin.value!==f.pin2.value){e.preventDefault();f.pin2.value='';toast(tr('v.pinMismatch'))}}</script>`,
	);
}

function frame(b: Base, tab: ShopTab, title: string, body: string, o: { scripts?: string; strings?: string[]; extra?: string; back?: string; bottom?: string } = {}) {
	const tabs: Tab[] = [
		{ href: R, icon: "store", label: t("shop.tab.home"), current: tab === "home" },
		{ href: `${R}/add`, icon: "plus", label: t("shop.tab.add"), current: tab === "add" },
		{ href: `${R}/orders`, icon: "inbox", label: t("shop.tab.orders"), current: tab === "orders", badge: b.pending },
		{ href: `${R}/qr`, icon: "qr", label: t("shop.tab.qr"), current: tab === "qr" },
	];
	return appFrame(`${title} · ${shopName(b.seller)}`, CSS + body + (o.scripts ?? ""), {
		area: "seller",
		back: o.back,
		title: o.back ? esc(title) : undefined,
		home: R,
		brandSub: shopName(b.seller),
		actions: tab === "account" ? "" : `<a class="ib" href="${R}/account" aria-label="${esc(t("shop.account"))}">${icon("user", 21)}</a>`,
		tabs: o.back ? null : tabs,
		bottom: o.bottom,
		extra: (b.seller.pin_hash ? "" : pinSheet()) + (o.extra ?? "") + SHEET_JS,
		strings: ["v.errPin", "v.pinMismatch", ...(o.strings ?? [])],
	});
}

/* ------------------------------------------------------------------ home */

/** The no-app promise: sellers can run the shop by WhatsApp voice notes and photos. Hidden when WhatsApp is off. */
function waCard() {
	if (waMode() === "off" || !whatsappConfigured()) return "";
	return `<section class="card" style="margin-top:12px"><b>${esc(t("shop.waTitle"))}</b><p class="small muted" style="margin-top:4px">${esc(t("shop.waBody"))}</p>
<a class="btn btn-success btn-block" style="--h:48px;border-radius:12px;margin-top:12px" href="https://wa.me/${waNumber()}" target="_blank" rel="noopener">${icon("message", 18)}${esc(t("shop.waOpen"))} <bdi dir="ltr">${waPretty()}</bdi></a>${
		waMode() === "test" ? `<p class="faint small" style="margin-top:8px">${badge(esc(t("sel.waTest")), "warning")} ${esc(t("sel.waTestNote"))}</p>` : ""
	}</section>`;
}

export function shopHomePage(b: Base & { fresh: boolean; liveProducts: number; draftProducts: number; qrSeen: boolean }) {
	const s = b.seller;
	const live = s.status === "live" && s.slug;
	const steps = [
		{
			done: b.liveProducts > 0,
			title: t("shop.s1"),
			sub: b.liveProducts > 0 ? t("shop.s1done", { n: b.liveProducts }) : b.draftProducts ? t("shop.s1draft", { n: b.draftProducts }) : t("shop.s1sub"),
			href: `${R}/add`,
			cta: t("shop.s1cta"),
		},
		{ done: b.qrSeen && b.liveProducts > 0, title: t("shop.s2"), sub: t("shop.s2sub"), href: `${R}/qr`, cta: t("shop.s2cta") },
		{ done: false, title: t("shop.s3"), sub: b.pending ? t("shop.s3wait", { n: b.pending }) : t("shop.s3sub"), href: `${R}/orders`, cta: b.pending ? t("shop.s3cta") : t("shop.s3see") },
	];
	const next = b.pending ? steps[2] : (steps.slice(0, 2).find((x) => !x.done) ?? null);
	return frame(
		b,
		"home",
		t("shop.tab.home"),
		`<div class="status-row"><span class="nm" dir="auto">${esc(shopName(s))}</span>${live ? badge(esc(t("shop.live")), "success", "checkCircle") : badge(esc(t("shop.notLive")), "warning")}</div>
${b.fresh ? `<div style="margin-bottom:12px">${alert(esc(t("shop.readyBody")), "success", esc(t("shop.ready")))}</div>` : ""}
${next ? `<a class="btn btn-primary btn-block" style="--h:52px;font-size:16px;font-weight:600;border-radius:12px;margin-bottom:12px" href="${next.href}">${esc(next.cta)}</a>` : ""}
${
	s.pin_hash
		? ""
		: `<section class="card" style="border-color:var(--warning-border);background:var(--warning-soft);margin-top:0;margin-bottom:12px"><b>${esc(t("shop.pinTitle"))}</b><p class="small muted" style="margin-top:4px">${esc(t("shop.pinLead"))}</p>
<button type="button" class="btn btn-primary btn-sm" data-sheet="pinSheet" style="margin-top:10px">${esc(t("shop.pinSet"))}</button></section>`
}
<section class="rows"><ol class="checklist">${steps
			.map(
				(x, i) => `<li class="${x.done ? "done" : ""}"><a href="${x.href}"><span class="n">${x.done ? icon("check", 16) : i + 1}</span>
<span style="min-width:0;flex:1"><span class="ttl" style="display:block">${esc(x.title)}</span><span class="sub" style="display:block">${esc(x.sub)}</span></span>${icon("chevronRight", 16, "flip")}</a></li>`,
			)
			.join("")}</ol></section>
${waCard()}
<section class="card small muted" style="display:grid;gap:8px">
<div class="cluster" style="gap:8px;flex-wrap:nowrap;align-items:flex-start">${icon("wallet", 16)}<span>${esc(t("shop.howPaid"))}</span></div>
<div class="cluster" style="gap:8px">${icon("message", 16)}<a href="/feedback?as=seller">${esc(t("shop.feedback"))}</a></div></section>`,
	);
}

/* ------------------------------------------------------------------- add */

const bubbleText = (m: ChatMessage) => {
	if (m.kind === "button") {
		const x = String(m.body ?? "").match(/^(confirm|decline):([\w-]+)$/);
		if (x) return t(x[1] === "confirm" ? "chat.didConfirm" : "chat.didDecline", { id: x[2] });
	}
	if (m.kind === "audio") return `${t("chat.voice")}${m.body ? `: ${m.body}` : ""}`;
	if (m.body === "[photo]") return t("chat.photo");
	if (m.kind === "image") return `${t("chat.photo")}${m.body ? `: ${m.body}` : ""}`;
	return m.body ?? "";
};

/** The safety check refused the words of a save (the save redirects with ?error=words). */
const SAVE_ERRORS: Record<string, string> = { words: "shop.errWords", invalid: "shop.errInvalid", total: "shop.errTotal" };
const wordsError = () => {
	const k = SAVE_ERRORS[queryParam("error") ?? ""];
	return k ? `<div style="margin-bottom:12px">${alert(esc(t(k)), "danger")}</div>` : "";
};

/** Saves wait for the other-language name to be rewritten (1 to 2 s): show the save button as busy until the page changes. */
const SAVE_BUSY = `<script>document.addEventListener('submit',e=>{const f=e.target;if(e.defaultPrevented||!f.matches('form[method=post]'))return;const b=e.submitter||f.querySelector('button:not([type=button])');if(!b)return;if(!b.querySelector('.spin'))b.insertAdjacentHTML('afterbegin','<span class="spin"></span>');setTimeout(()=>busy(b,true),0)})</script>`;

export function shopAddPage(b: Base & { products: Product[]; added?: string | null; saved?: boolean }) {
	const prodRow = (p: Product) =>
		`<button type="button" class="prod tap" data-sheet="edit${p.id}"><div style="min-width:0;flex:1">
<div class="nm" dir="auto">${esc(p.name_ar ?? p.name_en ?? "")}${p.name_en && p.name_ar ? ` <span class="faint xs" style="font-weight:400">${esc(p.name_en)}</span>` : ""}</div>
<div class="pr">${
			p.price_aed != null
				? `${aed(p.price_aed)}${p.unit ? ` / ${esc(unitText(p.unit))}` : ""}${p.stock != null ? ` · ${esc(t("shop.inStock", { n: p.stock }))}` : ""} · ${p.status === "sold_out" ? badge(esc(t("chat.pSold")), "neutral") : badge(esc(t("chat.pLive")), "success")}`
				: badge(esc(t("shop.needsPrice")), "warning")
		}</div></div><span class="chev">${icon("chevronRight", 18, "flip")}</span></button>`;
	const editSheet = (p: Product) =>
		sheet(
			`edit${p.id}`,
			t("shop.edit"),
			`<form method="post" action="${R}/product/${p.id}/edit" novalidate>
<div class="f"><label class="label" for="na${p.id}">${esc(t("shop.nameAr"))}</label><input class="input" id="na${p.id}" name="name_ar" maxlength="80" dir="rtl" value="${esc(p.name_ar ?? "")}"></div>
<div class="f"><label class="label" for="ne${p.id}">${esc(t("shop.nameEn"))}</label><input class="input" id="ne${p.id}" name="name_en" maxlength="80" dir="ltr" value="${esc(p.name_en ?? "")}"></div>
<div class="row2" style="margin-top:14px"><div class="f" style="margin-top:0"><label class="label" for="pp${p.id}">${esc(t("shop.priceAed"))}</label><input class="input num" id="pp${p.id}" name="price" type="number" inputmode="decimal" step="0.5" min="0" value="${p.price_aed ?? ""}"></div>
<div class="f" style="margin-top:0"><label class="label" for="pu${p.id}">${esc(t("shop.pUnit"))}</label><select class="select" id="pu${p.id}" name="unit">${UNITS.map((u) => `<option value="${u}"${(p.unit ?? "piece") === u ? " selected" : ""}>${esc(t(`unit.${u}`))}</option>`).join("")}</select></div></div>
<div class="f"><label class="label" for="ps${p.id}">${esc(t("shop.stock"))} <span class="opt">${esc(t("common.optional"))}</span></label><input class="input num" id="ps${p.id}" name="stock" type="number" inputmode="numeric" min="0" step="1" value="${p.stock ?? ""}"></div>
<div class="f"><div class="seg">
<label><input type="radio" name="status" value="live"${p.status !== "sold_out" ? " checked" : ""}><span>${esc(t("shop.available"))}</span></label>
<label><input type="radio" name="status" value="sold_out"${p.status === "sold_out" ? " checked" : ""}><span>${esc(t("shop.soldOut"))}</span></label></div></div>
<button class="btn btn-primary btn-block" style="--h:50px;margin-top:18px;border-radius:12px;font-weight:600">${esc(t("shop.save"))}</button></form>
<form method="post" action="${R}/product/${p.id}/remove" style="margin-top:8px"><button class="btn btn-ghost btn-block" style="color:var(--danger)">${esc(t("shop.remove"))}</button></form>`,
		);
	const live = b.products.filter((p) => p.status !== "removed");
	const typeSheet = sheet(
		"typeSheet",
		t("shop.wType"),
		`<form method="post" action="${R}/product" novalidate id="typeF">
<div class="f"><label class="label" for="pn">${esc(t("shop.pName"))}</label><input class="input" id="pn" name="name" required maxlength="80" dir="auto" placeholder="${esc(t("shop.pNamePh"))}"></div>
<div class="row2" style="margin-top:14px"><div class="f" style="margin-top:0"><label class="label" for="pp">${esc(t("shop.priceAed"))}</label><input class="input num" id="pp" name="price" type="number" inputmode="decimal" step="0.5" min="0" required></div>
<div class="f" style="margin-top:0"><label class="label" for="pu">${esc(t("shop.pUnit"))}</label><select class="select" id="pu" name="unit">${UNITS.map((u) => `<option value="${u}">${esc(t(`unit.${u}`))}</option>`).join("")}</select></div></div>
<button class="btn btn-primary btn-block" style="--h:50px;margin-top:16px;border-radius:12px;font-weight:600">${esc(t("shop.addProduct"))}</button></form>`,
	);
	return frame(
		b,
		"add",
		t("shop.tab.add"),
		`${b.added ? `<div style="margin-bottom:12px">${alert(esc(t("shop.addedOne", { name: b.added })), "success")}</div>` : ""}
${b.saved ? `<div style="margin-bottom:12px">${alert(esc(t("shop.savedOne")), "success")}</div>` : ""}
${wordsError()}${SAVE_BUSY}
<div class="zreply" id="zreply" role="status"><span class="av">ز</span><div class="txt" id="zreplyT" dir="auto"></div><button type="button" class="ib" id="zreplyX" aria-label="${esc(t("v.close"))}">${icon("x", 18)}</button></div>
<h1 style="font-size:20px;margin:2px 2px 4px">${esc(t("shop.addTitle"))}</h1>
<p class="muted small" style="margin:0 2px 12px">${esc(t("shop.addSub"))}</p>
<div class="ways">
<label class="way"><span class="ic">${icon("camera", 22)}</span><span><b>${esc(t("shop.wPhoto"))}</b><small>${esc(t("shop.wPhotoSub"))}</small></span><input type="file" id="photo" accept="image/*" aria-label="${esc(t("shop.wPhoto"))}"></label>
<button type="button" class="way" id="mic"><span class="ic">${icon("mic", 22)}</span><span><b id="micT">${esc(t("shop.wVoice"))}</b><small id="micS">${esc(t("shop.wVoiceSub"))}</small></span></button>
<button type="button" class="way" data-sheet="typeSheet"><span class="ic">${icon("plus", 22)}</span><span><b>${esc(t("shop.wType"))}</b><small>${esc(t("shop.wTypeSub"))}</small></span></button>
</div>
<div class="sect"><h2>${esc(t("chat.shop"))} <span class="count">${live.length}</span></h2>${live.length ? `<p class="small muted" style="margin-top:2px">${esc(t("shop.tapEdit"))}</p>` : ""}</div>
<section class="rows">${live.length ? live.map(prodRow).join("") : `<div class="empty-s">${icon("package", 28)}<p>${esc(t("chat.noProducts"))}</p></div>`}</section>
<a class="linkrow-card" href="${R}/messages"><span class="ic">${icon("message", 20)}</span><span style="flex:1;min-width:0"><b>${esc(t("shop.talk"))}</b><span class="small muted" style="display:block;margin-top:2px">${esc(t("shop.talkSub"))}</span></span>${icon("chevronRight", 18, "flip")}</a>
<div class="busy-over" id="over"><div><span class="spin"></span><b id="overT">${esc(t("shop.reading"))}</b><p class="muted small" style="margin-top:6px">${esc(t("shop.readingSub"))}</p></div></div>`,
		{
			extra: typeSheet + live.map(editSheet).join(""),
			strings: ["chat.failed", "chat.noMic", "shop.reading", "shop.thinking", "shop.listening", "shop.stop", "shop.recording", "shop.wVoice", "shop.tooShort"],
			scripts: `<script>${SEND_JS}
try{const r=sessionStorage.getItem('zadReply');if(r){sessionStorage.removeItem('zadReply');document.getElementById('zreplyT').textContent=r;document.getElementById('zreply').classList.add('show')}}catch(e){}
document.getElementById('zreplyX').onclick=()=>document.getElementById('zreply').classList.remove('show');
document.getElementById('photo').onchange=e=>{const f=e.target.files[0];if(!f)return;const fd=new FormData();fd.append('file',f);send(fd,tr('shop.reading'))};
const mic=document.getElementById('mic'),micT=document.getElementById('micT'),micS=document.getElementById('micS');let rec=null,chunks=[],timer=null;
mic.onclick=async()=>{
if(rec&&rec.state==='recording'){rec.stop();return}
if(!navigator.mediaDevices||!window.MediaRecorder){toast(tr('chat.noMic'));return}
let stream;try{stream=await navigator.mediaDevices.getUserMedia({audio:true})}catch(e){toast(tr('chat.noMic'));return}
const type=['audio/webm;codecs=opus','audio/webm','audio/mp4','audio/ogg;codecs=opus'].find(t=>MediaRecorder.isTypeSupported&&MediaRecorder.isTypeSupported(t));
rec=new MediaRecorder(stream,type?{mimeType:type}:undefined);chunks=[];
rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
rec.onstop=()=>{clearInterval(timer);stream.getTracks().forEach(t=>t.stop());mic.classList.remove('rec');const blob=new Blob(chunks,{type:rec.mimeType||'audio/webm'});
if(blob.size<1500){micT.textContent=tr('shop.wVoice');micS.textContent=tr('shop.tooShort');return}
const fd=new FormData();fd.append('file',blob,'voice.'+(blob.type.includes('mp4')?'m4a':'webm'));send(fd,tr('shop.listening'))};
rec.start();mic.classList.add('rec');const t0=Date.now();micT.textContent=tr('shop.stop');
const tick=()=>{const s=Math.floor((Date.now()-t0)/1000);micS.textContent=tr('shop.recording')+' '+Math.floor(s/60)+':'+String(s%60).padStart(2,'0')};tick();timer=setInterval(tick,500)};
</script>`,
		},
	);
}

/** Shared by Add and Messages: send to the agent, keep its reply for one showing, reload. */
const SEND_JS = `const SEND=${JSON.stringify(`${R}/send`)};
const over=document.getElementById('over'),overT=document.getElementById('overT');
async function send(fd,label,keep){overT.textContent=label;over.classList.add('show');
const res=await fetch(SEND,{method:'POST',body:fd}).then(r=>r.json()).catch(()=>({error:tr('chat.failed')}));
if(res.error){over.classList.remove('show');toast(res.error);return}
if(!keep)try{sessionStorage.setItem('zadReply',(res.replies||[]).join('\\n\\n'))}catch(e){}
location.reload()}`;

/* -------------------------------------------------------------- messages */

/** The whole conversation with Zad on its own screen, newest at the bottom, with the box to write. */
export function shopMessagesPage(b: Base & { messages: ChatMessage[] }) {
	return frame(
		b,
		"add",
		t("shop.talk"),
		`<p class="muted small" style="margin:0 2px 12px">${esc(t("shop.talkSub"))}</p>
<div class="log chat" id="log">${
			b.messages.length
				? b.messages
						.map((m) => `<div class="bub ${m.direction === "in" ? "me" : "zad"}"><div class="bub-in" dir="auto">${esc(bubbleText(m))}</div><div class="tm">${when(m.created_at)}</div></div>`)
						.join("")
				: `<p class="small muted">${esc(t("chat.hello"))}</p>`
		}</div>
<div class="busy-over" id="over"><div><span class="spin"></span><b id="overT">${esc(t("shop.thinking"))}</b></div></div>`,
		{
			back: `${R}/add`,
			bottom: `<form id="say" style="display:flex;gap:8px;width:100%"><input class="input" name="text" id="sayT" dir="auto" maxlength="1000" placeholder="${esc(t("shop.sayPh"))}" style="height:48px;flex:1;min-width:0;font-size:16px;border-radius:12px"><button class="btn btn-primary" style="--h:48px;width:52px;flex:none;padding:0" aria-label="${esc(t("chat.send"))}">${icon("send", 18)}</button></form>`,
			strings: ["chat.failed", "shop.thinking"],
			scripts: `<script>${SEND_JS}
window.scrollTo(0,document.body.scrollHeight);
document.getElementById('say').onsubmit=e=>{e.preventDefault();const v=document.getElementById('sayT').value.trim();if(!v)return;const fd=new FormData();fd.append('text',v);send(fd,tr('shop.thinking'),true)};
</script>`,
		},
	);
}

/* ---------------------------------------------------------------- orders */

export function shopOrdersPage(b: Base & { waiting: (Order & { emirate: string })[]; past: (Order & { emirate: string })[] }) {
	// Product lines, then the buyer's note (stored as an item with product_id 0) as its own line.
	const items = (o: Order) =>
		(JSON.parse(o.items) as OrderItem[])
			.map((i) =>
				i.product_id === 0
					? `<p class="small muted" dir="auto" style="margin:4px 0">${icon("message", 13)} ${esc(i.name.replace(/^ملاحظة:\s*|^Note:\s*/i, ""))}</p>`
					: `<div class="kv"><span dir="auto">${i.qty} × ${esc(i.name)}</span><span class="num">${i.price_aed ? aed(i.price_aed * i.qty) : "—"}</span></div>`,
			)
			.join("");
	const place = (e: string | null | undefined) => {
		const k = EMIRATES.find(([v]) => v.toLowerCase() === String(e ?? "").toLowerCase())?.[1];
		return k ? t(k) : (e ?? "");
	};
	const card = (o: Order & { emirate: string }) => `<article class="card" style="border-color:var(--warning-border)">
<div class="cluster" style="justify-content:space-between"><h2 style="margin:0">${esc(t("chat.orderTitle", { id: orderCode(o) }))}</h2>${badge(esc(t("shop.new")), "warning")}</div>
<p class="small muted" style="margin-top:4px">${icon("pin", 13)} <bdi>${esc(place(o.emirate))}</bdi> · ${when(o.created_at)}</p>
<div style="margin-top:10px">${items(o)}<div class="kv t"><span>${esc(t("chat.total"))}</span><span class="num">${aed(o.subtotal_aed)}</span></div></div>
<p class="small muted" style="margin-top:10px">${icon("truck", 14)} ${esc(t("chat.pickup", { day: pickup() }))}</p>
<div style="display:grid;grid-template-columns:2fr 1fr;gap:8px;margin-top:12px">
<button type="button" class="btn btn-success btn-block" data-sheet="ok${o.id}" style="--h:50px;font-weight:600;border-radius:12px">${icon("check", 18)}${esc(t("chat.confirm"))}</button>
<button type="button" class="btn btn-danger-ghost btn-block" data-sheet="no${o.id}" style="--h:50px;border-radius:12px">${esc(t("chat.decline"))}</button></div></article>`;
	// Confirming asks for the final total (prefilled with the listed prices); declining asks once more, because it can't be undone.
	const sheets = (o: Order) =>
		sheet(
			`ok${o.id}`,
			t("shop.confirmTitle", { id: orderCode(o) }),
			`<form method="post" action="${R}/order/confirm/${o.id}">
<div class="f"><label class="label" for="tot${o.id}">${esc(t("shop.finalTotal"))}</label><input class="input num" id="tot${o.id}" name="total" type="number" inputmode="decimal" min="1" max="50000" step="0.5" required value="${o.subtotal_aed > 0 ? o.subtotal_aed : ""}" dir="ltr"></div>
<p class="small muted" style="margin-top:8px">${esc(t(o.subtotal_aed > 0 ? "shop.finalHint" : "shop.noPriceYet"))}</p>
<button class="btn btn-success btn-block" style="--h:52px;font-weight:600;border-radius:12px;margin-top:16px">${icon("check", 18)}${esc(t("shop.confirmBtn"))}</button></form>`,
		) +
		sheet(
			`no${o.id}`,
			t("shop.declineTitle", { id: orderCode(o) }),
			`<p class="muted">${esc(t("shop.declineBody"))}</p>
<form method="post" action="${R}/order/decline/${o.id}"><button class="btn btn-block" style="--h:52px;font-weight:600;border-radius:12px;margin-top:16px;background:var(--danger);color:#fff">${esc(t("shop.declineBtn"))}</button></form>
<button type="button" class="btn btn-ghost btn-block" data-close style="--h:48px;margin-top:8px">${esc(t("shop.keepOrder"))}</button>`,
		);
	return frame(
		b,
		"orders",
		t("shop.tab.orders"),
		`${wordsError()}<div class="sect" style="margin-top:4px"><h2 style="font-size:20px">${esc(t("chat.waiting"))} <span class="count">${b.waiting.length}</span></h2></div>
${b.waiting.length ? b.waiting.map(card).join("") : `<div class="rows"><div class="empty-s">${icon("inbox", 30)}<h3>${esc(t("chat.noOrders"))}</h3><p>${esc(t("shop.noOrdersBody"))}</p></div></div>`}
${
	b.past.length
		? `<div class="sect"><h2>${esc(t("shop.past"))}</h2></div><section class="rows">${b.past
				.map(
					(o) =>
						`<div class="prod"><div style="min-width:0;flex:1"><div class="nm">${esc(orderCode(o))} · ${aed(o.subtotal_aed)}</div><div class="pr"><bdi>${esc(place(o.emirate))}</bdi> · ${when(o.created_at, false)}</div></div><div class="acts">${statusBadge(o.status)}</div></div>`,
				)
				.join("")}</section>`
		: ""
}${SAVE_BUSY}`,
		{ extra: b.waiting.map(sheets).join("") },
	);
}

/* -------------------------------------------------------------------- QR */

export function shopQrPage(b: Base & { svg: string | null; shopLink: string | null }) {
	const s = b.seller;
	if (!b.svg || !b.shopLink)
		return frame(
			b,
			"qr",
			t("shop.tab.qr"),
			`<div class="rows" style="margin-top:4px"><div class="empty-s">${icon("qr", 30)}<h3>${esc(t("shop.qrNotYet"))}</h3><p>${esc(t("shop.qrNotYetBody"))}</p>
<a class="btn btn-primary" style="margin-top:14px" href="${R}/add">${esc(t("shop.s1cta"))}</a></div></div>`,
		);
	const share = encodeURIComponent(`${s.name_ar ?? s.name ?? ""}\n${t("shop.shareText")}\n${b.shopLink}`);
	return frame(
		b,
		"qr",
		t("shop.tab.qr"),
		`<section class="card" style="text-align:center;margin-top:4px"><p class="muted">${esc(t("shop.qrLead"))}</p>
<div class="qrbox" style="margin-top:14px">${b.svg}</div>
<p class="mono-t faint" dir="ltr" style="margin-top:10px;overflow-wrap:anywhere">${esc(b.shopLink)}</p></section>
<div style="display:grid;gap:10px;margin-top:12px">
<a class="btn btn-primary btn-block" style="--h:50px;border-radius:12px;font-weight:600" href="/seller/qr/${esc(s.slug)}">${icon("printer", 18)}${esc(t("shop.print"))}</a>
<a class="btn btn-success btn-block" style="--h:50px;border-radius:12px;font-weight:600" href="https://wa.me/?text=${share}" target="_blank" rel="noopener">${icon("share", 18)}${esc(t("shop.share"))}</a>
<a class="btn btn-secondary btn-block" style="--h:50px;border-radius:12px" href="/s/${esc(s.slug)}" target="_blank" rel="noopener">${icon("external", 18)}${esc(t("chat.viewShop"))}</a></div>`,
	);
}

/* --------------------------------------------------------------- account */

export function shopAccountPage(b: Base & { saved?: string | null }) {
	const s = b.seller;
	return frame(
		b,
		"account",
		t("shop.account"),
		`${b.saved ? `<div style="margin-bottom:12px">${alert(esc(t("v.savedDetails")), "success")}</div>` : ""}${wordsError()}${SAVE_BUSY}
<form class="card" method="post" action="${R}/account" style="margin-top:4px"><h2>${esc(t("shop.details"))}</h2>
<div class="f"><label class="label" for="sn">${esc(t("join.name"))}</label><input class="input" id="sn" name="name" dir="auto" maxlength="60" required value="${esc(s.name_ar ?? s.name ?? "")}"></div>
<div class="f"><label class="label" for="st">${esc(t("join.town"))}</label><input class="input" id="st" name="town" dir="auto" maxlength="60" value="${esc(s.town ?? "")}"></div>
<p class="small muted" style="margin-top:10px" dir="ltr">${s.phone ? `+${esc(s.phone)}` : ""}</p>
<button class="btn btn-primary btn-block" style="--h:48px;margin-top:12px;border-radius:12px">${esc(t("v.save2"))}</button></form>
<nav class="rows" style="margin-top:12px">
<button type="button" class="linkrow" data-sheet="pinSheet">${icon("badge", 18)}${esc(s.pin_hash ? t("shop.pinChange") : t("shop.pinSet"))}${icon("chevronRight", 16, "flip")}</button>
${s.slug && s.status === "live" ? `<a class="linkrow" href="/s/${esc(s.slug)}" target="_blank" rel="noopener">${icon("external", 18)}${esc(t("chat.viewShop"))}${icon("chevronRight", 16, "flip")}</a>` : ""}
<a class="linkrow" href="/feedback?as=seller">${icon("message", 18)}${esc(t("fb.link"))}${icon("chevronRight", 16, "flip")}</a>
<form method="post" action="${R}/signout"><button class="linkrow" style="color:var(--danger)">${icon("logout", 18)}${esc(t("v.signout"))}</button></form>
</nav>`,
		{ back: R, extra: s.pin_hash ? pinSheet() : "" },
	);
}
