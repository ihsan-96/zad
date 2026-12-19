import { appFrame } from "./appFrame.ts";
import type { Order, OrderItem, Product, Seller } from "./db.ts";
import { arabicDay, deliveryFeeAed, nextPickupDate } from "./delivery.ts";
import { arabicFirst, clientStrings, queryParam, t, tl } from "./i18n.ts";
import { aed, alert, ar, badge, day, empty, esc, icon, monogram, shell, waMode, waNumber, waPretty, when } from "./ui.ts";

export { esc };

/** Kept for simple pages (not found, errors): a centred message in the standard frame. */
export function layout(title: string, body: string) {
	return shell(title, `<main class="page page-narrow">${body}</main>`);
}

export function notFoundPage(what: "page" | "stall" | "order" = "page") {
	const title = t(`nf.${what}`);
	return appFrame(
		`${title} · Zad`,
		`<div class="rows" style="margin-top:8px">${empty("search", esc(title), esc(t("nf.body")), `<a class="btn btn-primary" href="/">${icon("search")}${esc(t("nf.cta"))}</a>`)}</div>`,
		{ area: "visitor", back: "/", title: esc(title) },
	);
}

/* ---------------------------------------------------------------- pieces */

const isArabic = (s: string | null | undefined) => /[؀-ۿ]/.test(String(s ?? ""));

/** Text that may be Arabic: wrapped so it shapes and runs right-to-left inside any page. */
export const txt = (s: string | null | undefined) => (isArabic(s) ? ar(s) : `<bdi>${esc(s)}</bdi>`);

const sellerBadge = (s: Seller) =>
	s.source === "demo" ? badge(esc(t("badge.demo")), "warning", "info") : s.claimed ? badge(esc(t("badge.onZad")), "success", "badge") : badge(esc(t("badge.byVisitors")), "neutral", "users");

/** The stall's name in the reader's script first: Arabic for Arabic and Urdu readers, Latin for everyone else. */
export const names = (en: string | null | undefined, arName: string | null | undefined): [string, string | null] => {
	// Older rows may hold Arabic in the English slot: treat it as the Arabic name.
	if (en && isArabic(en)) [en, arName] = [null, arName ?? en];
	const a = arName && arName !== en ? arName : null;
	if (arabicFirst()) return [a ?? en ?? t("common.stall"), a && en ? en : null];
	return [en ?? a ?? t("common.stall"), en && a ? a : null];
};

export const displayName = (s: Seller) => names(s.name, s.name_ar)[0];

function nameBlock(s: Seller) {
	const [main, alt] = names(s.name, s.name_ar);
	return `${txt(main)}${alt ? `<span class="alt">${txt(alt)}</span>` : ""}`;
}

export const productName = (p: Product) => names(p.name_en, p.name_ar);

export const unitLabel = (u: string | null | undefined) => {
	if (!u) return "";
	const key = `unit.${u.toLowerCase()}`;
	const v = t(key);
	return v === key ? u : v;
};

export const priceLine = (price: number | null, unit: string | null) =>
	price ? `<b>${aed(price)}</b>${unit ? ` <span class="faint">/ ${esc(unitLabel(unit))}</span>` : ""}` : esc(t("stall.priceOnRequest"));

export function stallCard(s: Seller, photo?: string | null) {
	return `<a class="stall" href="/s/${esc(s.slug)}">
${photo ? `<img class="thumb" src="/media/${esc(photo)}" alt="" loading="lazy">` : monogram(displayName(s))}
<div class="stall-body">
<div class="stall-name">${nameBlock(s)}</div>
${s.about ? `<div class="stall-about" dir="auto">${esc(s.about)}</div>` : ""}
<div class="meta">${s.zone ? `<span>${icon("pin", 13)}<bdi>${esc(s.zone)}</bdi></span>` : ""}${s.town ? `<span>${icon("home", 13)}<bdi>${esc(s.town)}</bdi></span>` : ""}${sellerBadge(s)}</div>
</div>${icon("chevronRight", 18, "flip")}</a>`;
}

/* ------------------------------------------------------------------ home */

export function homePage(stalls: { s: Seller; photo: string | null }[]) {
	return shell(
		t("home.title"),
		`<section class="hero"><div class="hero-in">
<div class="eyebrow">${esc(t("home.eyebrow"))}</div>
<h1 style="margin-top:10px">${esc(t("home.h1"))}</h1>
<p class="lead">${esc(t("home.lead"))}</p>
<form id="ask" class="search" role="search">
${icon("search", 20)}
<label class="sr" for="q">${esc(t("home.searchLabel"))}</label>
<input id="q" name="q" autocomplete="off" enterkeyhint="search" placeholder="${esc(t("home.placeholder"))}" required>
<button class="btn btn-primary btn-lg" style="--h:42px"><span class="spin"></span><span class="t">${esc(t("home.searchBtn"))}</span></button>
</form>
<div class="chips"><span class="faint small">${esc(t("home.try"))}</span>${tl("home.suggest")
			.map((x) => `<button type="button" class="chip" dir="auto">${esc(x)}</button>`)
			.join("")}</div>
<div id="answer" class="answer hidden" aria-live="polite"><div class="answer-box"><div class="answer-label">${icon("search", 13)}${esc(t("home.answer"))}</div><div class="answer-text" dir="auto"></div></div><div class="hits"></div></div>
<div class="facts">
<span>${icon("wallet")}${esc(t("home.fact.pay"))}</span>
<span>${icon("truck")}${esc(t("home.fact.courier"))}</span>
<span>${icon("globe")}${esc(t("home.fact.langs"))}</span>
</div>
</div></section>

<main class="page"><div class="grid-main">
<section aria-labelledby="stallsH">
<div class="section-title"><h2 id="stallsH">${esc(t("home.stalls"))}<span class="count">${stalls.length}</span></h2>
${stalls.length > 5 ? `<div class="input-icon" style="width:240px">${icon("search", 15)}<input class="input" id="filter" placeholder="${esc(t("home.filter"))}" aria-label="${esc(t("home.filter"))}" style="height:34px"></div>` : ""}</div>
${
	stalls.length
		? `<div class="list" id="stallList">${stalls.map((x) => stallCard(x.s, x.photo)).join("")}</div><p id="noMatch" class="muted small hidden" style="padding:12px 4px">${esc(t("home.noMatch"))}</p>`
		: `<div class="panel">${empty("store", esc(t("home.empty.title")), esc(t("home.empty.body")), `<a class="btn btn-secondary" href="#addStall">${icon("camera", 16)}${esc(t("spot.open"))}</a>`)}</div>`
}
</section>

<aside class="sticky">
<div class="panel"><div class="panel-head"><h3>${esc(t("how.title"))}</h3></div><div class="panel-body">
<ol class="steps">
<li><b>${esc(t("how.1t"))}</b>${esc(t("how.1b"))}</li>
<li><b>${esc(t("how.2t"))}</b>${esc(t("how.2b"))}</li>
<li><b>${esc(t("how.3t"))}</b>${esc(t("how.3b"))}</li>
</ol>
</div></div>
</aside>
</div>

<details class="addstall" id="addStall">
<summary class="btn btn-secondary btn-lg">${icon("camera", 18)}${esc(t("spot.open"))}</summary>
<div style="margin-top:14px">
<form id="spot" class="panel">
<div class="panel-head"><div><h2>${esc(t("spot.title"))}</h2><p>${esc(t("spot.sub"))}</p></div></div>
<div class="panel-body">
<label class="drop" id="drop">
<input type="file" name="photo" accept="image/*" capture="environment" required aria-label="${esc(t("spot.photoLabel"))}">
${icon("camera", 22)}<img class="drop-preview" alt="">
<span class="drop-title">${esc(t("spot.drop"))}</span><span class="drop-hint">${esc(t("spot.dropHint"))}</span>
</label>
<div class="field" style="margin-top:14px"><label class="label" for="zone">${esc(t("spot.where"))} <span class="opt">${esc(t("common.optional"))}</span></label><input class="input" id="zone" name="zone" dir="auto" placeholder="${esc(t("spot.wherePh"))}"></div>
<div class="field"><label class="label" for="note">${esc(t("spot.note"))} <span class="opt">${esc(t("common.optional"))}</span></label><input class="input" id="note" name="note" dir="auto" placeholder="${esc(t("spot.notePh"))}"></div>
<button class="btn btn-primary btn-block" style="margin-top:16px"><span class="spin"></span>${icon("upload")}<span class="t">${esc(t("spot.btn"))}</span></button>
<div id="spotResult" style="margin-top:12px" aria-live="polite"></div>
</div>
<div class="panel-foot small muted">${esc(t("spot.foot"))}</div>
</form>
</div>
</details>
</main>
<style>.addstall{max-width:560px;margin:32px auto 0;text-align:center}.addstall>summary{list-style:none;display:inline-flex}.addstall>summary::-webkit-details-marker{display:none}.addstall[open]>summary{display:none}.addstall form{text-align:start}</style>

<script>
document.querySelectorAll('a[href="#addStall"]').forEach(a=>a.onclick=()=>{document.getElementById('addStall').open=true});
const askF=document.getElementById('ask');
async function runAsk(){const b=askF.querySelector('button');busy(b,true);
const r=await fetch('/api/ask',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({q:askF.q.value})}).then(r=>r.json()).catch(()=>({answer:'',html:''}));
busy(b,false);const box=document.getElementById('answer');box.classList.remove('hidden');box.querySelector('.answer-box').classList.toggle('alert-danger',!r.answer);box.querySelector('.answer-text').textContent=r.answer||tr('home.searchDown');
box.querySelector('.hits').innerHTML=r.html?'<div class="list">'+r.html+'</div>':''}
askF.onsubmit=e=>{e.preventDefault();runAsk()};
document.querySelectorAll('.chip').forEach(c=>c.onclick=()=>{askF.q.value=c.textContent;runAsk()});
const filter=document.getElementById('filter');if(filter)filter.oninput=()=>{const q=filter.value.trim().toLowerCase();let n=0;
document.querySelectorAll('#stallList .stall').forEach(a=>{const hit=!q||a.textContent.toLowerCase().includes(q);a.classList.toggle('hidden',!hit);if(hit)n++});
document.getElementById('noMatch').classList.toggle('hidden',n>0)};
const drop=document.getElementById('drop'),file=drop.querySelector('input');
file.onchange=()=>{const f=file.files[0];drop.classList.toggle('has',!!f);if(f){drop.querySelector('.drop-title').textContent=f.name;drop.querySelector('.drop-preview').src=URL.createObjectURL(f)}};
['dragenter','dragover'].forEach(t=>drop.addEventListener(t,()=>drop.classList.add('over')));['dragleave','drop'].forEach(t=>drop.addEventListener(t,()=>drop.classList.remove('over')));
document.getElementById('spot').onsubmit=async e=>{e.preventDefault();const b=e.target.querySelector('button');busy(b,true,tr('spot.reading'));
const out=document.getElementById('spotResult');out.innerHTML='';
const r=await fetch('/api/spot',{method:'POST',body:new FormData(e.target)}).then(r=>r.json()).catch(()=>({error:tr('spot.failed')}));
busy(b,false,tr('spot.btn'));
if(r.error){out.innerHTML=${JSON.stringify(alert("<span></span>", "danger"))};out.querySelector('span').textContent=r.error;return}
out.innerHTML=${JSON.stringify(alert('<span class="m"></span> <a class="n"></a>', "success"))};
const a=out.querySelector('a.n');a.href='/s/'+r.slug;a.textContent=r.name||tr('spot.theStall');out.querySelector('.m').textContent=tr('spot.added',{name:r.name||tr('spot.theStall'),n:r.added});
e.target.reset();drop.classList.remove('has');drop.querySelector('.drop-title').textContent=tr('spot.drop')};
</script>`,
		{ nav: "search", clientStrings: clientStrings(["home.searchDown", "spot.reading", "spot.failed", "spot.btn", "spot.added", "spot.theStall", "spot.drop"]) },
	);
}

/* ----------------------------------------------------------------- stall */

/** Stored values stay in English (they reach couriers and the seller template); only the labels are translated. */
export const EMIRATES: [string, string][] = [
	["Abu Dhabi", "em.abudhabi"],
	["Al Dhafra", "em.dhafra"],
	["Al Ain", "em.alain"],
	["Dubai", "em.dubai"],
	["Sharjah", "em.sharjah"],
	["Ajman", "em.ajman"],
	["Umm Al Quwain", "em.uaq"],
	["Ras Al Khaimah", "em.rak"],
	["Fujairah", "em.fujairah"],
];

export function stallPage(s: Seller, products: Product[], photos: string[], _baseUrl: string) {
	const live = products.filter((p) => p.status !== "removed");
	const fee = deliveryFeeAed();
	const sellerPays = s.fee_payer === "seller";
	const cover = photos[0];
	const [title, titleAlt] = names(s.name, s.name_ar);
	const product = (p: Product) => {
		const off = p.status === "sold_out";
		const [pn, pnAlt] = productName(p);
		return `<div class="prod${off ? " off" : ""}">
${p.photo_key ? `<img class="thumb" src="/media/${esc(p.photo_key)}" alt="" loading="lazy">` : ""}
<div class="prod-body"><div class="prod-name">${txt(pn)}${pnAlt ? `<span class="alt">${txt(pnAlt)}</span>` : ""}</div>
<div class="prod-price">${priceLine(p.price_aed, p.unit)}${off ? ` · ${badge(esc(t("stall.soldOut")), "neutral")}` : ""}</div></div>
<div class="stepper" role="group" aria-label="${esc(t("stall.qtyOf", { name: pn }))}">
<button type="button" data-step="-1" aria-label="${esc(t("stall.less"))}" disabled>${icon("minus", 15)}</button>
<input class="qty" type="number" inputmode="numeric" min="0" max="99" value="0" data-id="${p.id}" data-price="${p.price_aed ?? ""}" data-name="${esc(pn)}" aria-label="${esc(t("stall.qty"))}"${off ? " disabled" : ""}>
<button type="button" data-step="1" aria-label="${esc(t("stall.more"))}"${off ? " disabled" : ""}>${icon("plus", 15)}</button>
</div></div>`;
	};
	const noItems = `<p class="muted small">${esc(live.length ? t("co.noItems") : t("co.noItemsNote"))}</p>`;

	return shell(
		`${title} · Zad`,
		`<main class="page">
<nav class="crumbs" aria-label="${esc(t("stall.crumbs"))}"><a href="/">${esc(t("home.stalls"))}</a>${icon("chevronRight", 14)}<span>${txt(title)}</span></nav>

<section class="panel">
<div class="panel-body stall-head">
${cover ? `<img class="thumb" src="/media/${esc(cover)}" alt="${esc(t("stall.photoAlt"))}">` : monogram(title, "lg")}
<div style="flex:1;min-width:0">
<div class="stall-title"><h1>${txt(title)}</h1>${titleAlt ? txt(titleAlt) : ""}</div>
${s.about ? `<p class="muted" dir="auto" style="margin-top:6px;max-width:640px">${esc(s.about)}</p>` : ""}
<div class="meta" style="margin-top:10px">${s.zone ? `<span>${icon("pin", 14)}<bdi>${esc(s.zone)}</bdi></span>` : ""}${s.town ? `<span>${icon("home", 14)}<bdi>${esc(s.town)}</bdi></span>` : ""}${s.instagram ? `<span>${icon("link", 14)}<bdi>${esc(s.instagram)}</bdi></span>` : ""}${sellerBadge(s)}</div>
${s.source === "demo" ? `<div style="margin-top:12px">${alert(esc(t("demo.notice")), "warning")}</div>` : ""}
</div>
<div class="stall-actions">
<button type="button" class="btn btn-secondary" id="share">${icon("share")}${esc(t("stall.share"))}</button>
<button type="button" class="btn btn-secondary" id="save">${icon("star")}<span class="t">${esc(t("stall.save"))}</span></button>
</div>
</div>
${photos.length > 1 ? `<div class="gallery">${photos.map((p) => `<img src="/media/${esc(p)}" alt="${esc(t("stall.photoAlt"))}" loading="lazy">`).join("")}</div>` : ""}
</section>

<form id="order" style="margin-top:20px" novalidate>
<div class="grid-main">
<div>
<section class="panel">
<div class="panel-head"><div><h2>${esc(t("stall.products"))}<span class="count">${live.length}</span></h2>${live.length ? `<p>${esc(t("stall.setQty"))}</p>` : ""}</div></div>
${s.claimed || !live.length ? "" : `<div style="padding:16px 20px 0">${alert(esc(t("stall.pricesBody")), "warning", esc(t("stall.pricesTitle")))}</div>`}
<div${s.claimed || !live.length ? "" : ' style="margin-top:8px"'}>${live.length ? live.map(product).join("") : empty("package", esc(t("stall.noProducts")), esc(t("stall.noProductsBody")))}</div>
</section>

<section class="panel" id="checkout">
<div class="panel-head"><div><h2>${esc(t("co.title"))}</h2><p>${esc(s.claimed ? t("co.viaWa") : t("co.viaHost"))}</p></div></div>
<div class="panel-body">
<div class="field"><label class="label" for="note">${esc(t("co.note"))} <span class="opt">${esc(t("common.optional"))}</span></label><textarea class="textarea" id="note" name="note" rows="2" dir="auto" placeholder="${esc(t("co.notePh"))}"></textarea></div>
<div class="row2" style="margin-top:14px"><div class="field"><label class="label" for="name">${esc(t("co.name"))}</label><input class="input" id="name" name="name" autocomplete="name" dir="auto" required></div>
<div class="field"><label class="label" for="phone">${esc(t("co.phone"))}</label><input class="input" id="phone" name="phone" type="tel" inputmode="tel" autocomplete="tel" dir="ltr" placeholder="05X XXX XXXX" required></div></div>
<div class="row2" style="margin-top:14px"><div class="field"><label class="label" for="emirate">${esc(t("co.emirate"))}</label><select class="select" id="emirate" name="emirate" required><option value="">${esc(t("co.select"))}</option>${EMIRATES.map(([v, k]) => `<option value="${esc(v)}">${esc(t(k))}</option>`).join("")}</select></div>
<div class="field"><label class="label" for="address">${esc(t("co.address"))}</label><input class="input" id="address" name="address" autocomplete="street-address" dir="auto" placeholder="${esc(t("co.addressPh"))}" required></div></div>
<label class="check" style="margin-top:16px"><input type="checkbox" name="consent"> ${esc(t("co.consent"))}</label>
</div>
</section>
</div>

<aside class="sticky">
<section class="panel">
<div class="panel-head"><h2>${esc(t("co.yourOrder"))}</h2></div>
<div class="panel-body">
<div id="lines" class="lines">${noItems}</div>
<table class="sum" style="margin-top:12px">
<tr class="sub"><td>${esc(t("co.subtotal"))}</td><td id="subtotal">${aed(0)}</td></tr>
<tr class="sub"><td>${esc(sellerPays ? t("co.delivery") : t("co.deliveryAbout"))}</td><td>${sellerPays ? esc(t("co.sellerPays")) : aed(fee)}</td></tr>
<tr class="tot"><td>${esc(t("co.estTotal"))}</td><td id="total">${aed(sellerPays ? 0 : fee)}</td></tr>
</table>
<button class="btn btn-primary btn-lg btn-block" id="send" style="margin-top:16px"><span class="spin"></span><span class="t">${esc(t("co.send"))}</span></button>
<div id="orderResult" style="margin-top:12px" aria-live="polite"></div>
</div>
<div class="panel-foot">
<div class="stack small muted" style="--gap:8px">
<div class="cluster" style="flex-wrap:nowrap;align-items:flex-start">${icon("wallet", 15)}<span>${esc(t("co.payDirect"))}</span></div>
<div class="cluster" style="flex-wrap:nowrap;align-items:flex-start">${icon("truck", 15)}<span>${esc(t("co.courier"))}</span></div>
</div></div>
</section>
</aside>
</div>
</form>
</main>
<div class="mobilebar" id="mbar"><div><div class="small muted" id="mCount"></div><div style="font-weight:600" id="mTotal" class="num">${aed(0)}</div></div><a class="btn btn-primary" href="#checkout">${esc(t("co.checkout"))}</a></div>

<script>
const SLUG=${JSON.stringify(s.slug)},FEE=${sellerPays ? 0 : fee},ZERO=${JSON.stringify(aed(0))};
const fmt=n=>ZERO.replace('0',Number(n).toLocaleString('en-US',{maximumFractionDigits:2}));
const f=document.getElementById('order'),qtys=[...f.querySelectorAll('.qty')];
function recalc(){let sub=0,n=0,html='';qtys.forEach(i=>{const q=Math.max(0,Math.min(99,parseInt(i.value)||0));i.value=q;
const st=i.closest('.stepper');st.querySelector('[data-step="-1"]').disabled=q<=0;
if(q>0){n+=q;const p=parseFloat(i.dataset.price);const line=isNaN(p)?null:p*q;if(line)sub+=line;
html+='<div><span dir="auto"></span><span>'+(line==null?tr('stall.priceOnRequest'):fmt(line))+'</span></div>'}});
const L=document.getElementById('lines');L.innerHTML=html||${JSON.stringify(noItems)};
let k=0;qtys.forEach(i=>{const q=+i.value;if(q>0){L.children[k].firstChild.textContent=q+' × '+i.dataset.name;k++}});
document.getElementById('subtotal').textContent=fmt(sub);document.getElementById('total').textContent=fmt(sub+FEE);
document.getElementById('mCount').textContent=tr('co.items',{n});document.getElementById('mTotal').textContent=fmt(sub+FEE);
const bar=document.getElementById('mbar');bar.classList.toggle('show',n>0);document.body.classList.toggle('has-bar',n>0)}
f.addEventListener('click',e=>{const b=e.target.closest('[data-step]');if(!b)return;const i=b.parentNode.querySelector('.qty');i.value=(+i.value||0)+(+b.dataset.step);recalc()});
qtys.forEach(i=>i.addEventListener('input',recalc));recalc();
const saveB=document.getElementById('save');
saveB.onclick=async()=>{busy(saveB,true);const r=await fetch('/api/save',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({token:zadToken(),slug:SLUG})}).then(r=>r.json()).catch(()=>({}));
busy(saveB,false);if(!r.token){toast(tr('stall.saveFail'));return}setToken(r.token);saveB.querySelector('.t').textContent=tr('stall.saved');saveB.classList.add('btn-ghost');document.querySelectorAll('#meLink,[data-id=meLink]').forEach(a=>a.href='/me/'+r.token);toast(tr('stall.savedToast'))};
document.getElementById('share').onclick=async()=>{const u=location.origin+'/s/'+SLUG;if(navigator.share){try{await navigator.share({title:document.title,url:u})}catch(e){}}else{await navigator.clipboard.writeText(u).catch(()=>{});toast(tr('stall.copied'))}};
f.onsubmit=async e=>{e.preventDefault();const out=document.getElementById('orderResult');out.innerHTML='';
const bad=[...f.querySelectorAll('[required]')].find(x=>!x.value.trim());if(bad){bad.focus();bad.reportValidity&&bad.reportValidity();return}
const items=qtys.map(i=>({product_id:+i.dataset.id,qty:+i.value})).filter(i=>i.qty>0);
if(!items.length&&!f.note.value.trim()){out.innerHTML=${JSON.stringify(alert(esc(t("co.needItem")), "warning"))};return}
const b=document.getElementById('send');busy(b,true,tr('co.sending'));
const body={token:zadToken(),slug:SLUG,items,note:f.note.value,name:f.name.value,phone:f.phone.value,emirate:f.emirate.value,address:f.address.value,consent_updates:f.consent.checked};
const r=await fetch('/api/order',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}).then(r=>r.json()).catch(()=>({error:tr('co.failed')}));
busy(b,false,tr('co.send'));
if(r.error){out.innerHTML=${JSON.stringify(alert("<span></span>", "danger"))};out.querySelector('span').textContent=r.error;return}
setToken(r.token);out.innerHTML=${JSON.stringify(alert(`<span class="n"></span> <a class="l">${esc(t("co.track"))}</a>`, "success", esc(t("co.sentTitle"))))};
out.querySelector('.n').textContent=tr('co.sentBody',{id:r.orderId});out.querySelector('a.l').href=r.link;
b.classList.add('hidden')};
</script>`,
		{
			nav: "search",
			description: s.about ?? undefined,
			clientStrings: clientStrings([
				"stall.priceOnRequest",
				"co.items",
				"stall.saveFail",
				"stall.saved",
				"stall.savedToast",
				"stall.copied",
				"co.sending",
				"co.failed",
				"co.send",
				"co.sentBody",
			]),
		},
	);
}

/* ----------------------------------------------------------------- order */

const STATUS_TONE: Record<string, "neutral" | "success" | "warning" | "danger" | "info" | "brand"> = {
	pending: "warning",
	confirmed: "info",
	booked: "info",
	shipped: "brand",
	delivered: "success",
	declined: "danger",
	expired: "neutral",
};

export const statusLong = (st: string) => (STATUS_TONE[st] ? t(`status.${st}`) : st);

export const statusBadge = (st: string) => badge(esc(STATUS_TONE[st] ? t(`short.${st}`) : st), STATUS_TONE[st] ?? "neutral");

const STEPS = ["step.placed", "step.confirms", "step.booked", "step.shipped", "step.delivered"];
// The step the order has reached: it is highlighted, earlier steps are ticked; a delivered order ticks every step.
const STEP_AT: Record<string, number> = { pending: 0, confirmed: 1, booked: 2, shipped: 3, delivered: 5 };

export function track(status: string) {
	const at = STEP_AT[status];
	if (at == null) return "";
	return `<ol class="track" aria-label="${esc(t("order.progress"))}">${STEPS.map((key, i) => {
		const cls = i < at ? "done" : i === at ? "now" : "";
		return `<li class="${cls}"${i === at ? ' aria-current="step"' : ""}><span class="node">${i < at ? icon("check", 13) : ""}</span>${esc(t(key))}</li>`;
	}).join("")}</ol>`;
}

export function orderPage(o: Order, s: Seller, token: string) {
	const items = JSON.parse(o.items) as OrderItem[];
	const ended = o.status === "declined" || o.status === "expired";
	const title = t("order.title", { id: o.id });
	return shell(
		`${title} · Zad`,
		`<main class="page page-narrow">
<nav class="crumbs" aria-label="${esc(t("stall.crumbs"))}"><a href="/me/${esc(token)}">${esc(t("order.myOrders"))}</a>${icon("chevronRight", 14)}<span>${esc(title)}</span></nav>
<div class="page-head"><div><div class="cluster"><h1>${esc(title)}</h1>${statusBadge(o.status)}</div>
<p class="muted">${t("order.from", { stall: `<a href="/s/${esc(s.slug)}">${txt(displayName(s))}</a>` })}${s.town ? `, <bdi>${esc(s.town)}</bdi>` : ""}</p></div></div>
<p class="small muted" style="margin:-8px 0 16px">${icon("package", 14)} <a href="/me/${esc(token)}">${esc(t("order.findLater"))}</a></p>
<script>setToken(${JSON.stringify(token)});document.querySelectorAll('#meLink,[data-id=meLink]').forEach(a=>a.href='/me/'+${JSON.stringify(token)})</script>

<section class="panel">
<div class="panel-body">
<div style="font-weight:600;margin-bottom:${ended ? "0" : "18px"}">${esc(statusLong(o.status))}</div>
${ended ? `<div style="margin-top:12px">${alert(esc(o.status === "expired" ? t("order.endedExpired") : t("order.endedDeclined")), "neutral")}</div>` : track(o.status)}
</div>
${o.pickup_date && !ended ? `<div class="panel-foot small cluster">${icon("truck", 15)}<span>${t("order.pickup", { day: `<b>${esc(day(o.pickup_date))}</b>` })}</span></div>` : ""}
</section>

<section class="panel">
<div class="panel-head"><h2>${esc(t("order.items"))}</h2></div>
<div class="table-wrap"><table class="table">
<thead><tr><th>${esc(t("order.item"))}</th><th class="r">${esc(t("order.qty"))}</th><th class="r">${esc(t("order.unit"))}</th></tr></thead>
<tbody>${items.map((i) => `<tr><td>${txt(i.name)}</td><td class="r num">${i.qty}</td><td class="r num">${i.price_aed ? aed(i.price_aed) : `<span class="faint">${esc(t("order.onRequest"))}</span>`}</td></tr>`).join("") || `<tr><td colspan="3" class="muted">${esc(t("order.seeNote"))}</td></tr>`}</tbody>
</table></div>
<div class="panel-body" style="border-top:1px solid var(--border)">
${o.status === "pending" ? `<div style="margin-bottom:14px">${alert(esc(t("order.pendingPrice")), "info")}</div>` : ""}
<table class="sum">
<tr class="sub"><td>${esc(t("co.subtotal"))}${o.price_confirmed ? ` <span class="faint small">· ${esc(t("order.confirmedBySeller"))}</span>` : ""}</td><td>${aed(o.subtotal_aed)}</td></tr>
<tr class="sub"><td>${esc(t("co.deliveryAbout"))}</td><td>${o.fee_payer === "seller" ? esc(t("co.sellerPays")) : aed(o.delivery_fee_aed)}</td></tr>
<tr class="tot"><td>${esc(t("order.totalPay"))}</td><td>${aed(o.subtotal_aed + (o.fee_payer === "seller" ? 0 : o.delivery_fee_aed))}</td></tr>
</table>
</div>
</section>

<div class="cluster" style="margin-top:20px"><a class="btn btn-secondary" href="/me/${esc(token)}">${icon("star")}${esc(t("order.all"))}</a><a class="btn btn-ghost" href="/s/${esc(s.slug)}">${icon("store")}${esc(t("order.visit"))}</a></div>
<div style="margin-top:20px">${alert(`${esc(t("fb.orderAsk"))} <a href="/feedback?as=visitor">${esc(t("fb.link"))}</a>`, "info")}</div>
</main>`,
		{ nav: "me" },
	);
}

/* -------------------------------------------------------------------- me */

export function mePage(token: string, stalls: Seller[], orders: (Order & { slug: string; name: string; name_ar?: string | null })[]) {
	return shell(
		`${t("me.title")} · Zad`,
		`<main class="page">
<div class="page-head"><div><h1>${esc(t("me.title"))}</h1><p class="muted">${esc(t("me.lead"))}</p></div>
<button type="button" class="btn btn-secondary" id="copyLink">${icon("copy")}${esc(t("me.copy"))}</button></div>
${alert(esc(t("me.privBody")), "info", esc(t("me.privTitle")))}

<div class="grid-main" style="margin-top:24px">
<section>
<div class="section-title"><h2>${esc(t("me.orders"))}<span class="count">${orders.length}</span></h2></div>
${
	orders.length
		? `<div class="panel"><div class="table-wrap"><table class="table table-stack">
<thead><tr><th>${esc(t("me.colOrder"))}</th><th>${esc(t("me.colStall"))}</th><th>${esc(t("me.colItems"))}</th><th>${esc(t("me.colStatus"))}</th><th class="r"></th></tr></thead><tbody>
${orders
	.map(
		(o) => `<tr><td class="nowrap"><a href="/o/${o.id}?t=${esc(token)}">#${o.id}</a><div class="faint xs">${when(o.created_at, false)}</div></td>
<td>${o.slug ? `<a href="/s/${esc(o.slug)}" style="color:inherit">${txt(names(o.name, o.name_ar ?? null)[0])}</a>` : txt(names(o.name, o.name_ar ?? null)[0])}</td>
<td class="muted" dir="auto">${(JSON.parse(o.items) as OrderItem[]).map((i) => `${i.qty} × ${esc(i.name)}`).join(", ") || "—"}</td>
<td>${statusBadge(o.status)}</td>
<td class="r"><form method="post" action="/api/again/${o.id}?t=${esc(token)}"><button class="btn btn-secondary btn-sm">${icon("repeat", 14)}${esc(t("me.again"))}</button></form></td></tr>`,
	)
	.join("")}
</tbody></table></div></div>`
		: `<div class="panel">${empty("package", esc(t("me.noOrders")), esc(t("me.noOrdersBody")))}</div>`
}
</section>
<aside>
<div class="section-title"><h2>${esc(t("me.saved"))}<span class="count">${stalls.length}</span></h2></div>
${stalls.length ? `<div class="list">${stalls.map((s) => stallCard(s)).join("")}</div>` : `<div class="panel">${empty("star", esc(t("me.noSaved")), esc(t("me.noSavedBody")), `<a class="btn btn-secondary btn-sm" href="/">${esc(t("me.browse"))}</a>`)}</div>`}
</aside>
</div>
</main>
<script>setToken(${JSON.stringify(token)});document.getElementById('copyLink').onclick=async()=>{await navigator.clipboard.writeText(location.origin+'/me/'+${JSON.stringify(token)}).catch(()=>{});toast(tr('me.copied'))};</script>`,
		{ nav: "me", clientStrings: clientStrings(["me.copied"]) },
	);
}

/* --------------------------------------------------------------- console */

const STAT_LABELS: Record<string, [string, string]> = {
	confirmed_orders: ["con.k.confirmed", "checkCircle"],
	aed_to_sellers: ["con.k.aed", "wallet"],
	order_placed: ["con.k.placed", "package"],
	stall_view: ["con.k.views", "store"],
	search: ["con.k.searches", "search"],
	spot: ["con.k.spots", "camera"],
};

/** Event names are operator jargon; shown in English only. */
const EVENT_LABELS: Record<string, string> = {
	stall_view: "Stall views",
	search: "Searches",
	spot: "Stalls photographed by visitors",
	save: "Stalls saved",
	order_placed: "Orders placed",
	order_confirmed: "Orders confirmed by seller",
	order_declined: "Orders declined",
	order_expired: "Orders closed unanswered",
	seller_notified: "Sellers notified on WhatsApp",
	host_call_needed: "Host calls needed",
	host_confirmed: "Confirmed by host call",
	host_no_answer: "Host calls unanswered",
	reorder: "Same-again orders",
	seller_joined: "Sellers joined",
	seller_claimed: "Stalls claimed by seller",
	seller_live: "Shops gone live",
	catalogue_update: "Catalogue updates",
	image_dump: "Seller photos",
	voice_note: "Seller voice notes",
};

const humanize = (k: string) => EVENT_LABELS[k] ?? k.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());

export function consolePage(key: string, data: { orders: any[]; messages: any[]; stats: any; feedbackHtml?: string; helpHtml?: string }) {
	const k = encodeURIComponent(key);
	const all = (data.stats ?? {}) as Record<string, number | null>;
	const headline = Object.keys(STAT_LABELS).map((name) => [name, all[name] ?? 0] as const);
	const events = Object.entries(all).filter(([name, v]) => v != null && name !== "confirmed_orders" && name !== "aed_to_sellers") as [string, number][];
	// Oldest first: the order closest to closing by itself (24 h) is the one to call now.
	const pending = data.orders.filter((o) => o.status === "pending").sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)));
	return shell(
		`${t("con.title")} · Zad`,
		`<main class="page">
<div class="page-head"><div><div class="eyebrow">${esc(t("con.eyebrow"))}</div><h1 style="margin-top:4px">${esc(t("con.title"))}</h1></div>
<div class="cluster">${pending.length ? badge(esc(t("con.pending", { n: pending.length })), "warning") : badge(esc(t("con.clear")), "success")}<a class="btn btn-secondary btn-sm" href="/seller/console?key=${k}">${icon("repeat", 14)}${esc(t("con.refresh"))}</a></div></div>

<div class="kpis">${headline
			.map(([name, v]) => {
				const [label, ico] = STAT_LABELS[name]!;
				return `<div class="kpi"><div class="kpi-label">${icon(ico, 14)}${esc(t(label))}</div><div class="kpi-value">${Number(v).toLocaleString("en-US")}</div></div>`;
			})
			.join("")}</div>

<div class="grid-main" style="margin-top:24px">
<div>
${data.helpHtml ?? ""}
${hostQueue(key, pending)}
${deliveryQueue(key, data.orders)}

<section class="panel" style="margin-top:24px">
<div class="panel-head"><div><h2>${esc(t("con.allOrders"))}</h2><p>${esc(t("con.latest", { n: 60 }))}</p></div></div>
${
	data.orders.length
		? `<div class="table-wrap"><table class="table table-stack"><thead><tr><th>#</th><th>${esc(t("con.colStall"))}</th><th>${esc(t("con.colStatus"))}</th><th class="r">${esc(t("con.colSubtotal"))}</th><th>${esc(t("con.colPlaced"))}</th><th>${esc(t("con.colNote"))}</th></tr></thead><tbody>
${data.orders
	.map(
		(o) => `<tr><td class="num">${o.id}</td><td>${txt(names(o.stall, o.stall_ar)[0])}</td><td>${statusBadge(o.status)}${o.price_confirmed ? `<div class="faint xs" style="margin-top:4px">${esc(t("con.priceConfirmed"))}</div>` : ""}</td>
<td class="r num">${aed(o.subtotal_aed)}</td><td class="nowrap muted">${when(o.created_at)}</td><td class="muted small" dir="auto">${esc(o.host_note ?? "")}</td></tr>`,
	)
	.join("")}</tbody></table></div>`
		: empty("inbox", esc(t("con.noOrders")))
}
</section>
${data.feedbackHtml ?? ""}
</div>

<aside>
${resetPinPanel(key)}
<form id="sim" class="panel">
<div class="panel-head"><div><h2>${esc(t("con.sim"))}</h2><p>${esc(t("con.simSub"))}</p></div>${icon("terminal", 18)}</div>
<div class="panel-body">
<div class="field"><label class="label" for="simPhone">${esc(t("con.simPhone"))}</label><input class="input mono-t" id="simPhone" name="phone" dir="ltr" placeholder="9715XXXXXXXX" required></div>
<div class="field"><label class="label" for="simText">${esc(t("con.simText"))}</label><textarea class="textarea" id="simText" name="text" rows="3" dir="auto" placeholder="${esc(t("con.simTextPh"))}"></textarea></div>
<div class="field"><label class="label" for="simFile">${esc(t("con.simFile"))} <span class="opt">${esc(t("common.optional"))}</span></label><input class="input" id="simFile" type="file" name="file" accept="image/*,audio/*"></div>
<button class="btn btn-primary btn-block" style="margin-top:14px"><span class="spin"></span>${icon("message")}<span class="t">${esc(t("con.simSend"))}</span></button>
<pre id="simOut" class="out" dir="auto"></pre>
</div></form>

<section class="panel" style="margin-top:16px">
<div class="panel-head"><div><h2>${esc(t("con.messages"))}</h2><p>${esc(t("con.latest", { n: 40 }))}</p></div></div>
${
	data.messages.length
		? `<div style="max-height:520px;overflow:auto">${data.messages
				.map(
					(m) => `<div style="padding:12px 20px;border-top:1px solid var(--border)">
<div class="between xs faint"><span class="cluster" style="gap:6px">${m.direction === "in" ? badge(esc(t("con.in")), "info") : badge(esc(t("con.out")), "neutral")}${esc(t("con.seller", { id: m.seller_id }))}${m.kind && m.kind !== "text" ? ` · ${esc(m.kind)}` : ""}</span><span>${when(m.created_at)}</span></div>
<div class="small" dir="auto" style="margin-top:6px;white-space:pre-wrap;word-break:break-word">${esc(m.body)}</div></div>`,
				)
				.join("")}</div>`
		: empty("message", esc(t("con.noMessages")))
}
</section>

<section class="panel" style="margin-top:16px">
<div class="panel-head"><div><h2>${esc(t("con.events"))}</h2><p>${esc(t("con.eventsSub"))}</p></div></div>
${
	events.length
		? `<table class="table"><tbody>${events.map(([name, v]) => `<tr><td>${esc(humanize(name))}</td><td class="r num" style="font-weight:600">${Number(v).toLocaleString("en-US")}</td></tr>`).join("")}</tbody></table>`
		: empty("grid", esc(t("con.noEvents")))
}
</section>
</aside>
</div>
</main>
<script>document.getElementById('sim').onsubmit=async e=>{e.preventDefault();const b=e.target.querySelector('button');busy(b,true);const out=document.getElementById('simOut');out.textContent='';
const r=await fetch('/seller/console/simulate?key=${k}',{method:'POST',body:new FormData(e.target)}).then(r=>r.json()).catch(()=>({error:'Request failed'}));
busy(b,false);out.textContent=(r.replies||[r.error]).join('\\n\\n')}</script>`,
		{ area: "console", nav: "console", consoleKey: key },
	);
}

/** Pending orders a Zad host has to look after: who to call, what to say, and one tap to record the outcome. */
/** Who to deliver to. Orders keep the buyer's details from the time of ordering; older orders fall back to the buyer row. */
function buyerLine(o: any) {
	const name = o.buyer_name ?? o.name ?? null;
	const phone = o.buyer_phone ?? o.phone ?? null;
	const where = [o.buyer_address ?? o.address ?? null, o.buyer_emirate ?? o.emirate ?? null].filter(Boolean).join(", ");
	if (!name && !phone && !where) return "";
	const parts = [
		name ? `<span dir="auto">${esc(name)}</span>` : "",
		phone ? `<a href="tel:+${esc(phone)}"><bdi dir="ltr">+${esc(phone)}</bdi></a>` : "",
		where ? `<span dir="auto">${esc(where)}</span>` : "",
	].filter(Boolean);
	return `<p class="small" style="margin-top:10px">${icon("user", 14)} <b>${esc(t("con.buyer"))}:</b> ${parts.join(" · ")}</p>`;
}

/** Confirmed orders on their way to the buyer: the host books the courier, then marks each step so the buyer's tracker moves. */
function deliveryQueue(key: string, orders: any[]) {
	const live = orders.filter((o) => o.status === "confirmed" || o.status === "booked" || o.status === "shipped");
	if (!live.length) return "";
	const act = (o: any, what: string) => `/seller/console/order/${o.id}/${what}?key=${encodeURIComponent(key)}`;
	return `<div class="section-title" style="margin-top:24px"><h2>${esc(t("con.toDeliver"))}<span class="count">${live.length}</span></h2><span class="faint small">${esc(t("con.toDeliverNote"))}</span></div>
${live
	.map(
		(o) => `<article class="task waiting"><div class="task-head"><div><div class="task-title">${esc(o.ref ?? "#" + o.id)} · ${txt(names(o.stall, o.stall_ar)[0])}</div>
<div class="meta" style="margin-top:4px"><span>${aed(o.subtotal_aed)}</span>${o.town ? `<span>${icon("home", 13)}<bdi>${esc(o.town)}</bdi></span>` : ""}</div></div>${statusBadge(o.status)}</div>
<div class="task-body">${buyerLine(o)}${
			o.adjusted_from
				? (() => {
						try {
							const was = (JSON.parse(o.adjusted_from) as OrderItem[]).filter((i) => i.product_id > 0);
							return `<p class="small muted" style="margin-top:6px">${icon("info", 13)} ${esc(t("con.changed"))}: <span dir="auto">${esc(was.map((i) => `${i.qty} × ${i.name}`).join("، "))}</span></p>`;
						} catch {
							return "";
						}
					})()
				: ""
		}</div>
<div class="task-foot cluster">${o.status === "confirmed" ? `<form method="post" action="${act(o, "booked")}" class="cluster" style="gap:6px"><input class="input" name="courier_ref" placeholder="${esc(t("con.courierRef"))}" style="height:34px;width:190px;font-size:13px" dir="ltr"><button class="btn btn-secondary btn-sm">${icon("truck", 14)}${esc(t("con.markBooked"))}</button></form>` : ""}${o.status !== "shipped" ? `<form method="post" action="${act(o, "shipped")}"><button class="btn btn-secondary btn-sm">${icon("truck", 14)}${esc(t("con.markShipped"))}</button></form>` : ""}<form method="post" action="${act(o, "delivered")}"><button class="btn btn-success btn-sm">${icon("check", 14)}${esc(t("con.markDelivered"))}</button></form></div></article>`,
	)
	.join("")}`;
}

/** Forgotten visitor PIN: after calling the number to check it's them, the host clears the PIN; the next sign-in sets a new one. */
function resetPinPanel(key: string) {
	const r = queryParam("reset");
	return `<form class="panel" method="post" action="/seller/console/buyer/reset-pin?key=${encodeURIComponent(key)}" style="margin-bottom:16px">
<div class="panel-head"><div><h2>${esc(t("con.resetTitle"))}</h2><p>${esc(t("con.resetBody"))}</p></div>${icon("user", 18)}</div>
<div class="panel-body">${r === "ok" ? alert(esc(t("con.resetOk")), "success") : r === "none" ? alert(esc(t("con.resetNone")), "warning") : ""}
<div class="field"${r ? ' style="margin-top:12px"' : ""}><label class="label" for="rpPhone">${esc(t("co.phone"))}</label><input class="input" id="rpPhone" name="phone" type="tel" inputmode="tel" dir="ltr" placeholder="05X XXX XXXX" required></div>
<button class="btn btn-secondary btn-block" style="margin-top:12px">${esc(t("con.resetBtn"))}</button></div></form>`;
}

function hostQueue(key: string, pending: any[]) {
	const head = (n: number) =>
		`<div class="section-title"><h2>${esc(t("con.queue"))}<span class="count">${n}</span></h2><span class="faint small">${esc(t("con.queueNote"))}</span></div>`;
	if (!pending.length) return `${head(0)}<div class="panel">${empty("checkCircle", esc(t("con.nothing")), esc(t("con.nothingBody")))}</div>`;
	const pickup = arabicDay(nextPickupDate());
	const card = (o: any, urgent: boolean) => {
		// The call script is always Arabic: it is read aloud to Al Dhafra sellers.
		const products = (o.itemList as OrderItem[]).filter((i) => i.product_id > 0);
		const noteText = ((o.itemList as OrderItem[]).find((i) => i.product_id === 0)?.name ?? "").replace(/^ملاحظة:\s*/, "");
		const items = products.map((i) => `${i.qty} × ${i.name}${i.price_aed ? ` (${i.price_aed} درهم)` : ""}`);
		const stall = o.stall_ar ?? o.stall ?? "المحل";
		const reached =
			o.notified_via === "template" || o.notified_via === "text"
				? badge(esc(t("con.gotWa")), "info", "message")
				: badge(esc(t("con.mustCall")), "danger", "phone");
		const left = Math.max(0, 24 - (o.age_h ?? 0));
		const script =
			o.subtotal_aed > 0
				? `السلام عليكم، معك ___ من زاد. زبون من ${o.emirate ?? "الإمارات"} شاف محلك «${stall}» في مهرجان ليوا ويبي يطلب: ${items.join("، ")}.${noteText ? ` وكتب: ${noteText}.` : ""} حسب الأسعار اللي عندنا المجموع ${o.subtotal_aed} درهم. هل السعر صحيح وتقدر تجهز الطلب؟ المندوب يمر عليك يوم ${pickup} ويستلم الطرد، والزبون يدفع لك مباشرة. وإذا حاب، أرسل لنا صورة أسعارك على واتساب ونحدّث محلك.`
				: `السلام عليكم، معك ___ من زاد. زبون من ${o.emirate ?? "الإمارات"} شاف محلك «${stall}» في مهرجان ليوا ويسأل عن: ${noteText}. كم السعر، وتقدر تجهز الطلب؟ المندوب يمر عليك يوم ${pickup} ويستلم الطرد، والزبون يدفع لك مباشرة.`;
		const act = (what: string) => `/seller/console/${what}/${o.id}?key=${esc(key)}`;
		return `<article class="task ${urgent ? "urgent" : "waiting"}">
<div class="task-head">
<div><div class="task-title">${esc(o.ref ?? "#" + o.id)} · ${txt(names(o.stall, o.stall_ar)[0])}</div>
<div class="meta" style="margin-top:4px">${o.town ? `<span>${icon("home", 13)}<bdi>${esc(o.town)}</bdi></span>` : ""}${o.zone ? `<span>${icon("pin", 13)}<bdi>${esc(o.zone)}</bdi></span>` : ""}<span>${icon("clock", 13)}${esc(t("con.left", { n: left }))}</span><span>${icon("phone", 13)}${esc(t("con.tries", { n: o.host_attempts ?? 0 }))}</span></div></div>
<div class="cluster">${reached}${o.claimed ? "" : badge(esc(t("con.visitorStall")), "neutral", "users")}</div>
</div>
<div class="task-body">
<div class="lines small">${products.map((i) => `<div><span dir="auto">${i.qty} × ${esc(i.name)}</span><span>${i.price_aed ? aed(i.price_aed * i.qty) : "—"}</span></div>`).join("")}${noteText ? `<p class="muted" dir="auto" style="margin:4px 0">${icon("message", 13)} ${esc(noteText)}</p>` : ""}
<div style="border-top:1px solid var(--border);margin-top:4px;padding-top:6px;font-weight:600"><span>${esc(t("con.listedTotal", { emirate: o.emirate ?? "?" }))}</span><span>${aed(o.subtotal_aed)}</span></div></div>
${buyerLine(o)}
<div class="cluster" style="margin-top:12px">${
			o.seller_phone
				? `<a class="btn btn-secondary btn-sm" href="tel:+${esc(o.seller_phone)}">${icon("phone", 14)}<bdi>${esc(t("con.call", { phone: `+${o.seller_phone}` }))}</bdi></a><a class="btn btn-secondary btn-sm" href="https://wa.me/${esc(o.seller_phone)}" target="_blank" rel="noopener">${icon("message", 14)}WhatsApp</a>`
				: `<span class="small muted">${icon("info", 14)} ${esc(t("con.noPhone", { zone: o.zone ? ` (${o.zone})` : "" }))}</span>`
		}</div>
<details class="script"><summary>${esc(t("con.script"))}</summary><p dir="rtl" lang="ar" style="text-align:right">${esc(script)}</p></details>
</div>
<div class="task-foot">
<form method="post" action="${act("confirm")}" class="task-actions">
<div><label class="label xs" for="t${o.id}">${esc(t("con.finalTotal"))}</label><input class="input num" id="t${o.id}" name="total" type="number" step="0.5" min="0" placeholder="AED"></div>
<div><label class="label xs" for="n${o.id}">${esc(t("con.note"))} <span class="opt">${esc(t("common.optional"))}</span></label><input class="input" id="n${o.id}" name="note" dir="auto"></div>
<button class="btn btn-success btn-sm" style="height:34px">${icon("check", 14)}${esc(t("con.confirmed"))}</button></form>
<div class="task-alt">
<form method="post" action="${act("noanswer")}"><button class="btn btn-secondary btn-sm">${icon("phoneOff", 14)}${esc(t("con.noAnswer"))}</button></form>
<form method="post" action="${act("decline")}"><button class="btn btn-danger-ghost btn-sm">${icon("x", 14)}${esc(t("con.declined"))}</button></form></div>
</div>
</article>`;
	};
	const urgent = pending.filter((o) => o.notified_via !== "template" && o.notified_via !== "text");
	const waiting = pending.filter((o) => o.notified_via === "template" || o.notified_via === "text");
	return `${head(pending.length)}
${urgent.map((o) => card(o, true)).join("")}
${waiting.length ? `<h3 class="faint small" style="margin:20px 0 10px;font-weight:500">${esc(t("con.waiting"))}</h3>${waiting.map((o) => card(o, false)).join("")}` : ""}`;
}

/* ---------------------------------------------------------------- seller */

export function sellerHomePage(o: { whatsapp: boolean; found: Seller | null; query: string | null }) {
	const wa = `https://wa.me/${waNumber()}`;
	const mode = o.whatsapp ? waMode() : "off";
	return shell(
		`${t("sel.title")} · Zad`,
		`<section class="hero"><div class="hero-in seller-hero">
<div>
<div class="eyebrow">${esc(t("sel.eyebrow"))}</div>
<h1 style="margin-top:10px">${esc(t("sel.h1"))}</h1>
<p class="lead">${esc(t("sel.lead"))}</p>
<div class="cluster" style="margin-top:22px"><a class="btn btn-primary btn-lg" href="/join">${icon("store", 18)}${esc(t("sel.create"))}</a><a class="btn btn-secondary btn-lg" href="/seller/shop">${esc(t("sel.mine"))}</a></div>
${
	mode === "live"
		? `<p class="faint small" style="margin-top:12px">${esc(t("sel.orWa"))} <a href="${wa}"><bdi dir="ltr">${waPretty()}</bdi></a></p>`
		: mode === "test"
			? `<p class="faint small" style="margin-top:12px">${esc(t("sel.orWa"))} <a href="${wa}"><bdi dir="ltr">${waPretty()}</bdi></a> ${badge(esc(t("sel.waTest")), "warning")}</p><p class="faint small" style="margin-top:4px">${esc(t("sel.waTestNote"))}</p>`
			: `<p class="faint small cluster" style="margin-top:12px;gap:8px">${badge(esc(t("common.soon")), "info", "message")}<span>${esc(t("sel.waSoon"))}</span></p>`
}
</div>
<div class="panel"><div class="panel-head"><h2>${esc(t("sel.howTitle"))}</h2></div><div class="panel-body">
<ol class="steps">
<li><b>${esc(t("sel.1t"))}</b>${esc(t("sel.1b"))}</li>
<li><b>${esc(t("sel.2t"))}</b>${esc(t("sel.2b"))}</li>
<li><b>${esc(t("sel.3t"))}</b>${esc(t("sel.3b"))}</li>
</ol>
</div><div class="panel-foot small muted cluster">${icon("wallet", 15)}${esc(t("sel.noFee"))}</div></div>
</div></section>

<main class="page page-narrow">
<form class="panel" method="get" action="/seller">
<div class="panel-head"><div><h2>${esc(t("sel.qrTitle"))}</h2><p>${esc(t("sel.qrSub"))}</p></div>${icon("qr", 18)}</div>
<div class="panel-body">
<label class="label" for="stall">${esc(t("sel.qrLabel"))}</label>
<div class="cluster" style="flex-wrap:nowrap"><input class="input mono-t" id="stall" name="stall" dir="ltr" placeholder="bait-al-tamr" value="${esc(o.query ?? "")}"><button class="btn btn-primary">${esc(t("sel.find"))}</button></div>
<div class="hint">${esc(t("sel.qrHint"))}</div>
${
	o.query
		? `<div style="margin-top:14px">${
				o.found
					? alert(`<a href="/seller/qr/${esc(o.found.slug)}">${esc(t("sel.qrOpen", { name: displayName(o.found) }))}</a>`, "success")
					: alert(esc(t("sel.qrNone")), "warning")
			}</div>`
		: ""
}
</div></form>
</main>
<style>.seller-hero{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:40px;align-items:start}@media (max-width:860px){.seller-hero{grid-template-columns:1fr;gap:24px}}</style>`,
		{ area: "seller", nav: "sellers", description: t("sel.desc") },
	);
}

/* -------------------------------------------------------------------- QR */

/** The printed poster is always bilingual: it hangs at a stall that every kind of visitor walks past. */
export function qrPage(s: Seller, svg: string, link: string) {
	return shell(
		`QR · ${displayName(s)}`,
		`<main class="page page-narrow"><div class="panel"><div class="panel-body poster">
<div class="eyebrow">Zad · زاد</div>
<h1 style="margin-top:8px;font-size:30px">${s.name_ar ? ar(s.name_ar) : esc(s.name)}</h1>
${s.name && s.name_ar && s.name !== s.name_ar ? `<div style="font-size:22px;margin-top:4px">${esc(s.name)}</div>` : ""}
<div class="qr">${svg}</div>
<div style="font-size:20px">${ar("امسح الرمز لتطلب منّا بعد المهرجان")}</div>
<div style="font-size:17px;font-weight:600;margin-top:4px" lang="en" dir="ltr">Scan to buy again after the festival</div>
<p class="mono-t faint" style="margin-top:14px" dir="ltr">${esc(link)}</p>
<div class="cluster noprint" style="justify-content:center;margin-top:20px"><button class="btn btn-primary" onclick="window.print()">${icon("printer")}${esc(t("qr.print"))}</button><a class="btn btn-secondary" href="/s/${esc(s.slug)}">${icon("store")}${esc(t("qr.view"))}</a></div>
</div></div></main>`,
		{ area: "seller", nav: "sellers" },
	);
}

/** Sellers who could not get a sign-in code: a host calls them, checks who they are, and sends the shop link. */
export function signInHelpPanel(rows: { created_at: string; phone: string; name: string | null; name_ar: string | null; web_key: string | null; kind?: string | null }[]) {
	if (!rows.length) return "";
	return `<section class="panel" style="margin-top:24px;border-color:var(--warning-border)">
<div class="panel-head"><div><h2>${esc(t("con.signin"))}<span class="count">${rows.length}</span></h2><p>${esc(t("con.signinSub"))}</p></div>${icon("phone", 18)}</div>
${rows
	.map(
		(r) => `<div style="padding:12px 20px;border-top:1px solid var(--border)" class="between small"><span>${r.kind ? `${badge(esc(t(`con.kind.${r.kind}`)), r.kind === "human_help" || r.kind === "login_help" ? "warning" : "neutral")} ` : ""}<b dir="auto">${esc(r.name_ar ?? r.name ?? "—")}</b> · <a href="tel:+${esc(r.phone)}" dir="ltr">+${esc(r.phone)}</a> · <a href="https://wa.me/${esc(r.phone)}" target="_blank" rel="noopener">WhatsApp</a>${r.web_key ? ` · <a href="/seller/shop/${esc(r.web_key)}" target="_blank" rel="noopener">${esc(t("con.shopLink"))}</a>` : ""}</span><span class="faint">${when(r.created_at)}</span></div>`,
	)
	.join("")}</section>`;
}
