import type { Order, OrderItem, Product, Seller } from "./db.ts";
import { arabicDay, deliveryFeeAed, nextPickupDate } from "./delivery.ts";
import { aed, alert, ar, badge, day, empty, esc, icon, monogram, shell, when } from "./ui.ts";

export { esc };

/** Kept for simple pages (not found, errors): a centred message in the standard frame. */
export function layout(title: string, body: string, opts: { dir?: "rtl" | "ltr" } = {}) {
	return shell(title, `<main class="page page-narrow">${body}</main>`, opts);
}

export function notFoundPage(what = "Page") {
	return shell(
		`${what} not found · Zad`,
		`<main class="page page-narrow"><div class="panel">${empty(
			"search",
			`${esc(what)} not found`,
			"The link may be old or mistyped. Search the festival to find the stall you are looking for.",
			`<a class="btn btn-primary" href="/">${icon("search")}Search the festival</a>`,
		)}</div></main>`,
	);
}

/* ---------------------------------------------------------------- pieces */

const sellerBadge = (s: Seller) => (s.claimed ? badge("Seller on Zad", "success", "badge") : badge("Added by visitors", "neutral", "users"));

const displayName = (s: Seller) => s.name ?? s.name_ar ?? "Stall";

function nameBlock(s: Seller) {
	const main = displayName(s);
	const isArabicOnly = !s.name && !!s.name_ar;
	return `${isArabicOnly ? ar(main) : esc(main)}${s.name_ar && s.name && s.name !== s.name_ar ? ar(s.name_ar) : ""}`;
}

export function stallCard(s: Seller, photo?: string | null) {
	return `<a class="stall" href="/s/${esc(s.slug)}">
${photo ? `<img class="thumb" src="/media/${esc(photo)}" alt="" loading="lazy">` : monogram(s.name ?? s.name_ar)}
<div class="stall-body">
<div class="stall-name">${nameBlock(s)}</div>
${s.about ? `<div class="stall-about">${esc(s.about)}</div>` : ""}
<div class="meta">${s.zone ? `<span>${icon("pin", 13)}${esc(s.zone)}</span>` : ""}${s.town ? `<span>${icon("home", 13)}${esc(s.town)}</span>` : ""}${sellerBadge(s)}</div>
</div>${icon("chevronRight", 18)}</a>`;
}

/* ------------------------------------------------------------------ home */

const SUGGESTIONS = ["Sukkari dates under 50 dirhams", "Sidr honey", "Sadu cushion", "Oud and bakhoor", "عسل سدر"];

export function homePage(stalls: { s: Seller; photo: string | null }[]) {
	return shell(
		"Zad · Liwa Festival stalls, after the visit",
		`<section class="hero"><div class="hero-in">
<div class="eyebrow">Liwa International Festival · Al Dhafra</div>
<h1 style="margin-top:10px">Find the stall. Order again from home.</h1>
<p class="lead">Search dates, honey, oud, Sadu and gifts from the festival, then buy from the same family after you leave. Ask in English or Arabic.</p>
<form id="ask" class="search" role="search">
${icon("search", 20)}
<label class="sr" for="q">Search the festival</label>
<input id="q" name="q" autocomplete="off" placeholder="Sukkari dates under 50 dirhams, عسل سدر, a Sadu gift…" required>
<button class="btn btn-primary btn-lg" style="--h:42px"><span class="spin"></span><span class="t">Search</span></button>
</form>
<div class="chips"><span class="faint small">Try</span>${SUGGESTIONS.map((x) => `<button type="button" class="chip"${/[؀-ۿ]/.test(x) ? ' lang="ar" dir="rtl"' : ""}>${esc(x)}</button>`).join("")}</div>
<div id="answer" class="answer hidden" aria-live="polite"><div class="answer-box"><div class="answer-label">${icon("search", 13)}Answer</div><div class="answer-text"></div></div><div class="hits"></div></div>
<div class="facts">
<span>${icon("wallet")}Pay the seller directly. Zad never holds your money.</span>
<span>${icon("truck")}Courier from Al Dhafra every Thursday and Sunday</span>
<span>${icon("globe")}Works in English and Arabic</span>
</div>
</div></section>

<main class="page"><div class="grid-main">
<section aria-labelledby="stallsH">
<div class="section-title"><h2 id="stallsH">Stalls<span class="count">${stalls.length}</span></h2>
${stalls.length > 5 ? `<div class="input-icon" style="width:240px">${icon("search", 15)}<input class="input" id="filter" placeholder="Filter stalls" aria-label="Filter stalls" style="height:34px"></div>` : ""}</div>
${
	stalls.length
		? `<div class="list" id="stallList">${stalls.map((x) => stallCard(x.s, x.photo)).join("")}</div><p id="noMatch" class="muted small hidden" style="padding:12px 4px">No stalls match that filter.</p>`
		: `<div class="panel">${empty("store", "No stalls yet", "Be the first to add one: take a photo of a stall or its price board.")}</div>`
}
</section>

<aside class="sticky">
<form id="spot" class="panel">
<div class="panel-head"><div><h2>Add a stall</h2><p>Photograph a stall, a price board or a product.</p></div></div>
<div class="panel-body">
<label class="drop" id="drop">
<input type="file" name="photo" accept="image/*" capture="environment" required aria-label="Photo of the stall">
${icon("camera", 22)}<img class="drop-preview" alt="">
<span class="drop-title">Take or choose a photo</span><span class="drop-hint">JPG or PNG, up to 8 MB</span>
</label>
<div class="field" style="margin-top:14px"><label class="label" for="zone">Where is it? <span class="opt">(optional)</span></label><input class="input" id="zone" name="zone" placeholder="Liwa Village souq, farmers' market…"></div>
<div class="field"><label class="label" for="note">Note <span class="opt">(optional)</span></label><input class="input" id="note" name="note" placeholder="Anything that helps others find it"></div>
<button class="btn btn-primary btn-block" style="margin-top:16px"><span class="spin"></span>${icon("upload")}<span class="t">Add stall</span></button>
<div id="spotResult" style="margin-top:12px" aria-live="polite"></div>
</div>
<div class="panel-foot small muted">Zad reads the stall name, products and prices from the photo, so other visitors can find it and order later.</div>
</form>

<div class="panel"><div class="panel-head"><h3>How ordering works</h3></div><div class="panel-body">
<ol class="steps">
<li><b>Order from the stall page</b>Pick what you want and where it should go.</li>
<li><b>The seller confirms</b>They check the price and stock, usually the same day.</li>
<li><b>Courier delivers</b>Collected in Al Dhafra on Thursday or Sunday, with you the next day.</li>
</ol>
</div></div>
</aside>
</div></main>

<script>
const askF=document.getElementById('ask');
async function runAsk(){const b=askF.querySelector('button');busy(b,true);
const r=await fetch('/api/ask',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({q:askF.q.value})}).then(r=>r.json()).catch(()=>({answer:'Something went wrong. Please try again.',html:''}));
busy(b,false);const box=document.getElementById('answer');box.classList.remove('hidden');box.querySelector('.answer-box').classList.toggle('alert-danger',!r.answer);box.querySelector('.answer-text').textContent=r.answer||'Search is not available right now. Please try again, or browse the stalls below.';
box.querySelector('.hits').innerHTML=r.html?'<div class="list">'+r.html+'</div>':''}
askF.onsubmit=e=>{e.preventDefault();runAsk()};
document.querySelectorAll('.chip').forEach(c=>c.onclick=()=>{askF.q.value=c.textContent;runAsk()});
const filter=document.getElementById('filter');if(filter)filter.oninput=()=>{const q=filter.value.trim().toLowerCase();let n=0;
document.querySelectorAll('#stallList .stall').forEach(a=>{const hit=!q||a.textContent.toLowerCase().includes(q);a.classList.toggle('hidden',!hit);if(hit)n++});
document.getElementById('noMatch').classList.toggle('hidden',n>0)};
const drop=document.getElementById('drop'),file=drop.querySelector('input');
file.onchange=()=>{const f=file.files[0];drop.classList.toggle('has',!!f);if(f){drop.querySelector('.drop-title').textContent=f.name;drop.querySelector('.drop-preview').src=URL.createObjectURL(f)}};
['dragenter','dragover'].forEach(t=>drop.addEventListener(t,()=>drop.classList.add('over')));['dragleave','drop'].forEach(t=>drop.addEventListener(t,()=>drop.classList.remove('over')));
document.getElementById('spot').onsubmit=async e=>{e.preventDefault();const b=e.target.querySelector('button');busy(b,true,'Reading the photo…');
const out=document.getElementById('spotResult');out.innerHTML='';
const r=await fetch('/api/spot',{method:'POST',body:new FormData(e.target)}).then(r=>r.json()).catch(()=>({error:'Upload failed. Check your connection and try again.'}));
busy(b,false,'Add stall');
if(r.error){out.innerHTML=${JSON.stringify(alert("<span></span>", "danger"))};out.querySelector('span').textContent=r.error;return}
out.innerHTML=${JSON.stringify(alert('Added <a class="n"></a> with <span class="c"></span> product(s). Thank you.', "success"))};
const a=out.querySelector('a.n');a.href='/s/'+r.slug;a.textContent=r.name||'the stall';out.querySelector('.c').textContent=r.added;
e.target.reset();drop.classList.remove('has');drop.querySelector('.drop-title').textContent='Take or choose a photo'};
</script>`,
		{ nav: "search" },
	);
}

/* ----------------------------------------------------------------- stall */

const EMIRATES = ["Abu Dhabi", "Al Dhafra", "Al Ain", "Dubai", "Sharjah", "Ajman", "Umm Al Quwain", "Ras Al Khaimah", "Fujairah"];

export function stallPage(s: Seller, products: Product[], photos: string[], _baseUrl: string) {
	const live = products.filter((p) => p.status !== "removed");
	const fee = deliveryFeeAed();
	const sellerPays = s.fee_payer === "seller";
	const cover = photos[0];
	const product = (p: Product) => {
		const off = p.status === "sold_out";
		return `<div class="prod${off ? " off" : ""}">
${p.photo_key ? `<img class="thumb" src="/media/${esc(p.photo_key)}" alt="" loading="lazy">` : ""}
<div class="prod-body"><div class="prod-name">${p.name_en ? esc(p.name_en) : ar(p.name_ar)}${p.name_ar && p.name_en ? ar(p.name_ar) : ""}</div>
<div class="prod-price">${p.price_aed ? `<b>${aed(p.price_aed)}</b>${p.unit ? ` / ${esc(p.unit)}` : ""}` : "Price on request"}${off ? ` · ${badge("Sold out", "neutral")}` : ""}</div></div>
<div class="stepper" role="group" aria-label="Quantity of ${esc(p.name_en ?? p.name_ar)}">
<button type="button" data-step="-1" aria-label="Less" disabled>${icon("minus", 15)}</button>
<input class="qty" type="number" inputmode="numeric" min="0" max="99" value="0" data-id="${p.id}" data-price="${p.price_aed ?? ""}" data-name="${esc(p.name_en ?? p.name_ar)}" aria-label="Quantity"${off ? " disabled" : ""}>
<button type="button" data-step="1" aria-label="More"${off ? " disabled" : ""}>${icon("plus", 15)}</button>
</div></div>`;
	};

	return shell(
		`${displayName(s)} · Zad`,
		`<main class="page">
<nav class="crumbs" aria-label="Breadcrumb"><a href="/">Stalls</a>${icon("chevronRight", 14)}<span>${esc(displayName(s))}</span></nav>

<section class="panel">
<div class="panel-body stall-head">
${cover ? `<img class="thumb" src="/media/${esc(cover)}" alt="">` : monogram(s.name ?? s.name_ar, "lg")}
<div style="flex:1;min-width:0">
<div class="stall-title"><h1>${s.name ? esc(s.name) : ar(s.name_ar)}</h1>${s.name_ar && s.name && s.name !== s.name_ar ? ar(s.name_ar) : ""}</div>
${s.about ? `<p class="muted" style="margin-top:6px;max-width:640px">${esc(s.about)}</p>` : ""}
<div class="meta" style="margin-top:10px">${s.zone ? `<span>${icon("pin", 14)}${esc(s.zone)}</span>` : ""}${s.town ? `<span>${icon("home", 14)}${esc(s.town)}</span>` : ""}${s.instagram ? `<span>${icon("link", 14)}${esc(s.instagram)}</span>` : ""}${sellerBadge(s)}</div>
</div>
<div class="stall-actions">
<button type="button" class="btn btn-secondary" id="share">${icon("share")}Share</button>
<button type="button" class="btn btn-secondary" id="save">${icon("star")}<span class="t">Save stall</span></button>
</div>
</div>
${photos.length > 1 ? `<div class="gallery">${photos.map((p) => `<img src="/media/${esc(p)}" alt="Photo of the stall" loading="lazy">`).join("")}</div>` : ""}
</section>

<form id="order" style="margin-top:20px" novalidate>
<div class="grid-main">
<div>
<section class="panel">
<div class="panel-head"><div><h2>Products<span class="count">${live.length}</span></h2>${live.length ? "<p>Set a quantity for each item you want.</p>" : ""}</div></div>
${
	s.claimed || !live.length
		? ""
		: `<div style="padding:16px 20px 0">${alert("Prices were read from a visitor's photo and may have changed. The seller confirms the final price before anything is sent, and you pay only then.", "warning", "Prices to be confirmed")}</div>`
}
<div${s.claimed || !live.length ? "" : ' style="margin-top:8px"'}>${live.length ? live.map(product).join("") : empty("package", "No products listed yet", "Describe what you want in the note and the seller will reply with a price.")}</div>
</section>

<section class="panel" id="checkout">
<div class="panel-head"><div><h2>Delivery details</h2><p>${s.claimed ? "The seller gets your order on WhatsApp." : "A Zad host passes your order to the seller."}</p></div></div>
<div class="panel-body">
<div class="field"><label class="label" for="note">Anything else? <span class="opt">(optional)</span></label><textarea class="textarea" id="note" name="note" rows="2" placeholder="e.g. the 2 kg Khlas box I bought on 12 Dec"></textarea></div>
<div class="row2" style="margin-top:14px"><div class="field"><label class="label" for="name">Your name</label><input class="input" id="name" name="name" autocomplete="name" required></div>
<div class="field"><label class="label" for="phone">Mobile number</label><input class="input" id="phone" name="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="05X XXX XXXX" required></div></div>
<div class="row2" style="margin-top:14px"><div class="field"><label class="label" for="emirate">Emirate</label><select class="select" id="emirate" name="emirate" required><option value="">Select</option>${EMIRATES.map((e) => `<option>${e}</option>`).join("")}</select></div>
<div class="field"><label class="label" for="address">Address</label><input class="input" id="address" name="address" autocomplete="street-address" placeholder="Area, building, street" required></div></div>
<label class="check" style="margin-top:16px"><input type="checkbox" name="consent"> Tell me when this seller has a new harvest or season news. You can stop any time.</label>
</div>
</section>
</div>

<aside class="sticky">
<section class="panel">
<div class="panel-head"><h2>Your order</h2></div>
<div class="panel-body">
<div id="lines" class="lines"><p class="muted small">${live.length ? "No items yet. Use + next to a product." : "Describe what you want in the note."}</p></div>
<table class="sum" style="margin-top:12px">
<tr class="sub"><td>Subtotal</td><td id="subtotal">${aed(0)}</td></tr>
<tr class="sub"><td>Delivery${sellerPays ? "" : " (about)"}</td><td>${sellerPays ? "Paid by seller" : aed(fee)}</td></tr>
<tr class="tot"><td>Estimated total</td><td id="total">${aed(sellerPays ? 0 : fee)}</td></tr>
</table>
<button class="btn btn-primary btn-lg btn-block" id="send" style="margin-top:16px"><span class="spin"></span><span class="t">Send order</span></button>
<div id="orderResult" style="margin-top:12px" aria-live="polite"></div>
</div>
<div class="panel-foot">
<div class="stack small muted" style="--gap:8px">
<div class="cluster" style="flex-wrap:nowrap;align-items:flex-start">${icon("wallet", 15)}<span>You pay the seller directly, cash on delivery or by their payment link. Zad never holds your money.</span></div>
<div class="cluster" style="flex-wrap:nowrap;align-items:flex-start">${icon("truck", 15)}<span>Courier collects in Al Dhafra on the next Thursday or Sunday run, delivered the next day.</span></div>
</div></div>
</section>
</aside>
</div>
</form>
</main>
<div class="mobilebar" id="mbar"><div><div class="small muted"><span id="mCount">0</span> item(s)</div><div style="font-weight:600" id="mTotal" class="num">${aed(0)}</div></div><a class="btn btn-primary" href="#checkout">Checkout</a></div>

<script>
const SLUG=${JSON.stringify(s.slug)},FEE=${sellerPays ? 0 : fee};
const fmt=n=>'AED '+Number(n).toLocaleString('en-US',{maximumFractionDigits:2});
const f=document.getElementById('order'),qtys=[...f.querySelectorAll('.qty')];
function recalc(){let sub=0,n=0,html='';qtys.forEach(i=>{const q=Math.max(0,Math.min(99,parseInt(i.value)||0));i.value=q;
const st=i.closest('.stepper');st.querySelector('[data-step="-1"]').disabled=q<=0;
if(q>0){n+=q;const p=parseFloat(i.dataset.price);const line=isNaN(p)?null:p*q;if(line)sub+=line;
html+='<div><span></span><span>'+(line==null?'Price on request':fmt(line))+'</span></div>'}});
const L=document.getElementById('lines');L.innerHTML=html||${JSON.stringify(`<p class="muted small">${live.length ? "No items yet. Use + next to a product." : "Describe what you want in the note."}</p>`)};
let k=0;qtys.forEach(i=>{const q=+i.value;if(q>0){L.children[k].firstChild.textContent=q+' × '+i.dataset.name;k++}});
document.getElementById('subtotal').textContent=fmt(sub);document.getElementById('total').textContent=fmt(sub+FEE);
document.getElementById('mCount').textContent=n;document.getElementById('mTotal').textContent=fmt(sub+FEE);
const bar=document.getElementById('mbar');bar.classList.toggle('show',n>0);document.body.classList.toggle('has-bar',n>0)}
f.addEventListener('click',e=>{const b=e.target.closest('[data-step]');if(!b)return;const i=b.parentNode.querySelector('.qty');i.value=(+i.value||0)+(+b.dataset.step);recalc()});
qtys.forEach(i=>i.addEventListener('input',recalc));recalc();
const saveB=document.getElementById('save');
saveB.onclick=async()=>{busy(saveB,true);const r=await fetch('/api/save',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({token:zadToken(),slug:SLUG})}).then(r=>r.json()).catch(()=>({}));
busy(saveB,false);if(!r.token){toast('Could not save. Try again.');return}setToken(r.token);saveB.querySelector('.t').textContent='Saved';saveB.classList.add('btn-ghost');if(meLink)meLink.href='/me/'+r.token;toast('Saved to My stalls')};
document.getElementById('share').onclick=async()=>{const u=location.origin+'/s/'+SLUG;if(navigator.share){try{await navigator.share({title:document.title,url:u})}catch(e){}}else{await navigator.clipboard.writeText(u).catch(()=>{});toast('Link copied')}};
f.onsubmit=async e=>{e.preventDefault();const out=document.getElementById('orderResult');out.innerHTML='';
const bad=[...f.querySelectorAll('[required]')].find(x=>!x.value.trim());if(bad){bad.focus();bad.reportValidity&&bad.reportValidity();return}
const items=qtys.map(i=>({product_id:+i.dataset.id,qty:+i.value})).filter(i=>i.qty>0);
if(!items.length&&!f.note.value.trim()){out.innerHTML=${JSON.stringify(alert("Add at least one product, or describe what you want in the note.", "warning"))};return}
const b=document.getElementById('send');busy(b,true,'Sending…');
const body={token:zadToken(),slug:SLUG,items,note:f.note.value,name:f.name.value,phone:f.phone.value,emirate:f.emirate.value,address:f.address.value,consent_updates:f.consent.checked};
const r=await fetch('/api/order',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}).then(r=>r.json()).catch(()=>({error:'Could not send the order. Check your connection and try again.'}));
busy(b,false,'Send order');
if(r.error){out.innerHTML=${JSON.stringify(alert("<span></span>", "danger"))};out.querySelector('span').textContent=r.error;return}
setToken(r.token);out.innerHTML=${JSON.stringify(alert('<span class="n"></span> <a class="l">Track your order</a>', "success", "Order sent"))};
out.querySelector('.n').textContent='Order #'+r.orderId+' is with the seller. You pay nothing until they confirm.';out.querySelector('a.l').href=r.link;
b.classList.add('hidden')};
</script>`,
		{ nav: "search", description: s.about ?? undefined },
	);
}

/* ----------------------------------------------------------------- order */

const STATUS: Record<string, string> = {
	pending: "Waiting for the seller to confirm the order and the price",
	confirmed: "Confirmed by the seller",
	booked: "Confirmed · courier booked",
	shipped: "On the way",
	delivered: "Delivered",
	declined: "The seller couldn't take this order",
	expired: "The seller didn't answer in time, so this order was closed. Nothing to pay.",
};

const STATUS_SHORT: Record<string, [string, "neutral" | "success" | "warning" | "danger" | "info" | "brand"]> = {
	pending: ["Awaiting seller", "warning"],
	confirmed: ["Confirmed", "info"],
	booked: ["Courier booked", "info"],
	shipped: ["On the way", "brand"],
	delivered: ["Delivered", "success"],
	declined: ["Declined", "danger"],
	expired: ["Closed", "neutral"],
};

export const statusBadge = (st: string) => {
	const [t, tone] = STATUS_SHORT[st] ?? [st, "neutral"];
	return badge(esc(t), tone);
};

const STEPS = ["Placed", "Seller confirms", "Courier booked", "On the way", "Delivered"];
const STEP_AT: Record<string, number> = { pending: 1, confirmed: 2, booked: 3, shipped: 4, delivered: 5 };

function track(status: string) {
	const at = STEP_AT[status];
	if (at == null) return "";
	return `<ol class="track" aria-label="Order progress">${STEPS.map((label, i) => {
		const cls = i < at ? "done" : i === at ? "now" : "";
		return `<li class="${cls}"${i === at ? ' aria-current="step"' : ""}><span class="node">${i < at ? icon("check", 13) : ""}</span>${label}</li>`;
	}).join("")}</ol>`;
}

export function orderPage(o: Order, s: Seller, token: string) {
	const items = JSON.parse(o.items) as OrderItem[];
	const ended = o.status === "declined" || o.status === "expired";
	return shell(
		`Order #${o.id} · Zad`,
		`<main class="page page-narrow">
<nav class="crumbs" aria-label="Breadcrumb"><a href="/me/${esc(token)}">My orders</a>${icon("chevronRight", 14)}<span>Order #${o.id}</span></nav>
<div class="page-head"><div><div class="cluster"><h1>Order #${o.id}</h1>${statusBadge(o.status)}</div>
<p class="muted">From <a href="/s/${esc(s.slug)}">${esc(displayName(s))}</a>${s.town ? `, ${esc(s.town)}` : ""}</p></div></div>

<section class="panel">
<div class="panel-body">
<div style="font-weight:600;margin-bottom:${ended ? "0" : "18px"}">${esc(STATUS[o.status] ?? o.status)}</div>
${ended ? `<div style="margin-top:12px">${alert(o.status === "expired" ? "Nothing was charged. You can order again from the stall page." : "Nothing was charged. Try another stall with a similar product.", "neutral")}</div>` : track(o.status)}
</div>
${o.pickup_date && !ended ? `<div class="panel-foot small cluster">${icon("truck", 15)}<span>Courier pickup in Al Dhafra on <b>${day(o.pickup_date)}</b>, delivered the next day.</span></div>` : ""}
</section>

<section class="panel">
<div class="panel-head"><h2>Items</h2></div>
<div class="table-wrap"><table class="table">
<thead><tr><th>Item</th><th class="r">Qty</th><th class="r">Unit price</th></tr></thead>
<tbody>${items.map((i) => `<tr><td>${esc(i.name)}</td><td class="r num">${i.qty}</td><td class="r num">${i.price_aed ? aed(i.price_aed) : '<span class="faint">On request</span>'}</td></tr>`).join("") || `<tr><td colspan="3" class="muted">See the note sent with the order.</td></tr>`}</tbody>
</table></div>
<div class="panel-body" style="border-top:1px solid var(--border)">
${o.status === "pending" ? `<div style="margin-bottom:14px">${alert("Price to be confirmed by the seller. You don't pay anything until they confirm.", "info")}</div>` : ""}
<table class="sum">
<tr class="sub"><td>Subtotal${o.price_confirmed ? ` <span class="faint small">· confirmed by the seller</span>` : ""}</td><td>${aed(o.subtotal_aed)}</td></tr>
<tr class="sub"><td>Delivery (about)</td><td>${o.fee_payer === "seller" ? "Paid by the seller" : aed(o.delivery_fee_aed)}</td></tr>
<tr class="tot"><td>Total to pay the seller</td><td>${aed(o.subtotal_aed + (o.fee_payer === "seller" ? 0 : o.delivery_fee_aed))}</td></tr>
</table>
</div>
</section>

<div class="cluster" style="margin-top:20px"><a class="btn btn-secondary" href="/me/${esc(token)}">${icon("star")}All my stalls and orders</a><a class="btn btn-ghost" href="/s/${esc(s.slug)}">${icon("store")}Visit the stall</a></div>
</main>`,
		{ nav: "me" },
	);
}

/* -------------------------------------------------------------------- me */

export function mePage(token: string, stalls: Seller[], orders: (Order & { slug: string; name: string })[]) {
	return shell(
		"My stalls · Zad",
		`<main class="page">
<div class="page-head"><div><h1>My stalls</h1><p class="muted">Stalls you saved or ordered from stay here after the festival.</p></div>
<button type="button" class="btn btn-secondary" id="copyLink">${icon("copy")}Copy my private link</button></div>
${alert("This page has no password. Bookmark it or keep the link, and don't share it: anyone with the link can see your orders.", "info", "Your private link")}

<div class="grid-main" style="margin-top:24px">
<section>
<div class="section-title"><h2>Orders<span class="count">${orders.length}</span></h2></div>
${
	orders.length
		? `<div class="panel"><div class="table-wrap"><table class="table table-stack">
<thead><tr><th>Order</th><th>Stall</th><th>Items</th><th>Status</th><th class="r"></th></tr></thead><tbody>
${orders
	.map(
		(o) => `<tr><td class="nowrap"><a href="/o/${o.id}?t=${esc(token)}">#${o.id}</a><div class="faint xs">${when(o.created_at, false)}</div></td>
<td>${o.slug ? `<a href="/s/${esc(o.slug)}" style="color:inherit">${esc(o.name)}</a>` : esc(o.name)}</td>
<td class="muted">${(JSON.parse(o.items) as OrderItem[]).map((i) => `${i.qty} × ${esc(i.name)}`).join(", ") || "—"}</td>
<td>${statusBadge(o.status)}</td>
<td class="r"><form method="post" action="/api/again/${o.id}?t=${esc(token)}"><button class="btn btn-secondary btn-sm">${icon("repeat", 14)}Same again</button></form></td></tr>`,
	)
	.join("")}
</tbody></table></div></div>`
		: `<div class="panel">${empty("package", "No orders yet", "When you order from a stall, you can follow it here and order the same again in one tap.")}</div>`
}
</section>
<aside>
<div class="section-title"><h2>Saved stalls<span class="count">${stalls.length}</span></h2></div>
${stalls.length ? `<div class="list">${stalls.map((s) => stallCard(s)).join("")}</div>` : `<div class="panel">${empty("star", "Nothing saved yet", "Tap Save stall on any stall page to keep it here.", `<a class="btn btn-secondary btn-sm" href="/">Browse stalls</a>`)}</div>`}
</aside>
</div>
</main>
<script>setToken(${JSON.stringify(token)});document.getElementById('copyLink').onclick=async()=>{await navigator.clipboard.writeText(location.origin+'/me/'+${JSON.stringify(token)}).catch(()=>{});toast('Private link copied')};</script>`,
		{ nav: "me" },
	);
}

/* --------------------------------------------------------------- console */

const STAT_LABELS: Record<string, [string, string]> = {
	confirmed_orders: ["Confirmed orders", "checkCircle"],
	aed_to_sellers: ["AED to sellers", "wallet"],
	order_placed: ["Orders placed", "package"],
	stall_view: ["Stall views", "store"],
	search: ["Searches", "search"],
	spot: ["Stalls photographed", "camera"],
};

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

export function consolePage(key: string, data: { orders: any[]; messages: any[]; stats: any }) {
	const k = encodeURIComponent(key);
	const all = (data.stats ?? {}) as Record<string, number | null>;
	const headline = Object.keys(STAT_LABELS).map((name) => [name, all[name] ?? 0] as const);
	const events = Object.entries(all).filter(([name, v]) => v != null && name !== "confirmed_orders" && name !== "aed_to_sellers") as [string, number][];
	const pending = data.orders.filter((o) => o.status === "pending");
	return shell(
		"Console · Zad",
		`<main class="page">
<div class="page-head"><div><div class="eyebrow">Operations</div><h1 style="margin-top:4px">Pilot dashboard</h1></div>
<div class="cluster">${pending.length ? badge(`${pending.length} pending`, "warning") : badge("Queue clear", "success")}<a class="btn btn-secondary btn-sm" href="/seller/console?key=${k}">${icon("repeat", 14)}Refresh</a></div></div>

<div class="kpis">${headline
			.map(([name, v]) => {
				const [label, ico] = STAT_LABELS[name]!;
				return `<div class="kpi"><div class="kpi-label">${icon(ico, 14)}${esc(label)}</div><div class="kpi-value">${Number(v).toLocaleString("en-US")}</div></div>`;
			})
			.join("")}</div>

<div class="grid-main" style="margin-top:24px">
<div>
${hostQueue(key, pending)}

<section class="panel" style="margin-top:24px">
<div class="panel-head"><div><h2>All orders</h2><p>Latest 60</p></div></div>
${
	data.orders.length
		? `<div class="table-wrap"><table class="table table-stack"><thead><tr><th>#</th><th>Stall</th><th>Status</th><th class="r">Subtotal</th><th>Placed</th><th>Note</th></tr></thead><tbody>
${data.orders
	.map(
		(o) => `<tr><td class="num">${o.id}</td><td>${o.stall ? esc(o.stall) : ar(o.stall_ar)}</td><td>${statusBadge(o.status)}${o.price_confirmed ? `<div class="faint xs" style="margin-top:4px">Price confirmed</div>` : ""}</td>
<td class="r num">${aed(o.subtotal_aed)}</td><td class="nowrap muted">${when(o.created_at)}</td><td class="muted small">${esc(o.host_note ?? "")}</td></tr>`,
	)
	.join("")}</tbody></table></div>`
		: empty("inbox", "No orders yet")
}
</section>
</div>

<aside>
<form id="sim" class="panel">
<div class="panel-head"><div><h2>Seller simulator</h2><p>Test the seller agent without WhatsApp.</p></div>${icon("terminal", 18)}</div>
<div class="panel-body">
<div class="field"><label class="label" for="simPhone">Seller phone</label><input class="input mono-t" id="simPhone" name="phone" placeholder="9715XXXXXXXX" required></div>
<div class="field"><label class="label" for="simText">Message</label><textarea class="textarea" id="simText" name="text" rows="3" placeholder="What the seller sent"></textarea></div>
<div class="field"><label class="label" for="simFile">Image or voice note <span class="opt">(optional)</span></label><input class="input" id="simFile" type="file" name="file" accept="image/*,audio/*"></div>
<button class="btn btn-primary btn-block" style="margin-top:14px"><span class="spin"></span>${icon("message")}<span class="t">Send as seller</span></button>
<pre id="simOut" class="out"></pre>
</div></form>

<section class="panel" style="margin-top:16px">
<div class="panel-head"><div><h2>Seller messages</h2><p>Latest 40</p></div></div>
${
	data.messages.length
		? `<div style="max-height:520px;overflow:auto">${data.messages
				.map(
					(m) => `<div style="padding:12px 20px;border-top:1px solid var(--border)">
<div class="between xs faint"><span class="cluster" style="gap:6px">${m.direction === "in" ? badge("In", "info") : badge("Out", "neutral")}Seller ${esc(m.seller_id)}${m.kind && m.kind !== "text" ? ` · ${esc(m.kind)}` : ""}</span><span>${when(m.created_at)}</span></div>
<div class="small" dir="auto" style="margin-top:6px;white-space:pre-wrap;word-break:break-word">${esc(m.body)}</div></div>`,
				)
				.join("")}</div>`
		: empty("message", "No messages yet")
}
</section>

<section class="panel" style="margin-top:16px">
<div class="panel-head"><div><h2>Event counts</h2><p>Everything logged since launch</p></div></div>
${
	events.length
		? `<table class="table"><tbody>${events.map(([name, v]) => `<tr><td>${esc(humanize(name))}</td><td class="r num" style="font-weight:600">${Number(v).toLocaleString("en-US")}</td></tr>`).join("")}</tbody></table>`
		: empty("grid", "No events yet")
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
function hostQueue(key: string, pending: any[]) {
	const head = (n: number) =>
		`<div class="section-title"><h2>Call queue<span class="count">${n}</span></h2><span class="faint small">Orders close by themselves 24 hours after they were placed if nobody confirms.</span></div>`;
	if (!pending.length) return `${head(0)}<div class="panel">${empty("checkCircle", "Nothing waiting", "Every order has an answer from its seller.")}</div>`;
	const pickup = arabicDay(nextPickupDate());
	const card = (o: any, urgent: boolean) => {
		const items = (o.itemList as OrderItem[]).map((i) => `${i.qty} × ${i.name}${i.price_aed ? ` (${i.price_aed} درهم)` : ""}`);
		const stall = o.stall_ar ?? o.stall ?? "المحل";
		const reached =
			o.notified_via === "template" || o.notified_via === "text"
				? badge("Seller got it on WhatsApp", "info", "message")
				: badge("Host must call", "danger", "phone");
		const left = Math.max(0, 24 - (o.age_h ?? 0));
		const script = `السلام عليكم، معك ___ من زاد. زبون من ${o.emirate ?? "الإمارات"} شاف محلك «${stall}» في مهرجان ليوا ويبي يطلب: ${items.join("، ")}. حسب الأسعار اللي عندنا المجموع ${o.subtotal_aed} درهم. هل السعر صحيح وتقدر تجهز الطلب؟ المندوب يمر عليك يوم ${pickup} ويستلم الطرد، والزبون يدفع لك مباشرة. وإذا حاب، أرسل لنا صورة أسعارك على واتساب ونحدّث محلك.`;
		const act = (what: string) => `/seller/console/${what}/${o.id}?key=${esc(key)}`;
		return `<article class="task ${urgent ? "urgent" : "waiting"}">
<div class="task-head">
<div><div class="task-title">#${o.id} · ${o.stall ? esc(o.stall) : ar(o.stall_ar)}</div>
<div class="meta" style="margin-top:4px">${o.town ? `<span>${icon("home", 13)}${esc(o.town)}</span>` : ""}${o.zone ? `<span>${icon("pin", 13)}${esc(o.zone)}</span>` : ""}<span>${icon("clock", 13)}${left}h left</span><span>${icon("phone", 13)}${o.host_attempts ?? 0} call tries</span></div></div>
<div class="cluster">${reached}${o.claimed ? "" : badge("Visitor-added stall", "neutral", "users")}</div>
</div>
<div class="task-body">
<div class="lines small">${(o.itemList as OrderItem[]).map((i) => `<div><span>${i.qty} × ${esc(i.name)}</span><span>${i.price_aed ? aed(i.price_aed * i.qty) : "—"}</span></div>`).join("")}
<div style="border-top:1px solid var(--border);margin-top:4px;padding-top:6px;font-weight:600"><span>Listed total · buyer in ${esc(o.emirate ?? "?")}</span><span>${aed(o.subtotal_aed)}</span></div></div>
<div class="cluster" style="margin-top:12px">${
			o.seller_phone
				? `<a class="btn btn-secondary btn-sm" href="tel:+${esc(o.seller_phone)}">${icon("phone", 14)}Call +${esc(o.seller_phone)}</a><a class="btn btn-secondary btn-sm" href="https://wa.me/${esc(o.seller_phone)}" target="_blank" rel="noopener">${icon("message", 14)}WhatsApp</a>`
				: `<span class="small muted">${icon("info", 14)} No phone on file: visit the stall${o.zone ? ` (${esc(o.zone)})` : ""} or ask the festival desk.</span>`
		}</div>
<details class="script"><summary>What to say (Arabic)</summary><p dir="rtl" lang="ar" style="text-align:right">${esc(script)}</p></details>
</div>
<div class="task-foot">
<form method="post" action="${act("confirm")}" class="task-actions">
<div><label class="label xs" for="t${o.id}">Final total if the price changed</label><input class="input num" id="t${o.id}" name="total" type="number" step="0.5" min="0" placeholder="AED"></div>
<div><label class="label xs" for="n${o.id}">Note <span class="opt">(optional)</span></label><input class="input" id="n${o.id}" name="note"></div>
<button class="btn btn-success btn-sm" style="height:34px">${icon("check", 14)}Seller confirmed</button></form>
<div class="task-alt">
<form method="post" action="${act("noanswer")}"><button class="btn btn-secondary btn-sm">${icon("phoneOff", 14)}No answer</button></form>
<form method="post" action="${act("decline")}"><button class="btn btn-danger-ghost btn-sm">${icon("x", 14)}Seller declined</button></form></div>
</div>
</article>`;
	};
	const urgent = pending.filter((o) => o.notified_via !== "template" && o.notified_via !== "text");
	const waiting = pending.filter((o) => o.notified_via === "template" || o.notified_via === "text");
	return `${head(pending.length)}
${urgent.map((o) => card(o, true)).join("")}
${waiting.length ? `<h3 class="faint small" style="margin:20px 0 10px;font-weight:500">Sent on WhatsApp, waiting for the seller</h3>${waiting.map((o) => card(o, false)).join("")}` : ""}`;
}

/* ---------------------------------------------------------------- seller */

export function sellerHomePage(o: { whatsapp: boolean; found: Seller | null; query: string | null }) {
	const wa = "https://wa.me/15556430741";
	return shell(
		"Zad for sellers · زاد للبائعين",
		`<section class="hero"><div class="hero-in" style="display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:40px;align-items:start" id="sellerHero">
<div lang="ar" dir="rtl" class="ar">
<div class="eyebrow" style="font-size:13px">مهرجان ليوا · الظفرة</div>
<h1 style="margin-top:10px;font-size:32px;line-height:1.35">زوارك يطلبون منك بعد المهرجان</h1>
<p class="lead" style="line-height:1.8">ما تحتاج تطبيق ولا موقع. أرسل لنا على واتساب وإحنا نرتب متجرك.</p>
<div class="cluster" style="margin-top:22px">${
			o.whatsapp
				? `<a class="btn btn-primary btn-lg" href="${wa}">${icon("message", 18)}راسلنا على واتساب</a><span class="faint small" dir="ltr">+1 555 643 0741 · تجريبي</span>`
				: `<span class="badge badge-neutral">رقم واتساب زاد قريباً</span><span class="muted small">إلى ذلك الحين، كلّم مضيف زاد في منطقتك.</span>`
		}</div>
</div>
<div class="panel"><div class="panel-body">
<ol class="steps ar" lang="ar" dir="rtl">
<li><b>أرسل أي شي عندك</b>رسالة صوتية، نص، صورة البسطة، لوحة الأسعار أو لقطة شاشة من انستغرام.</li>
<li><b>رد بكلمة وحدة</b>لما يجيك طلب: «تمام» للتأكيد أو «لا» للاعتذار.</li>
<li><b>المندوب يستلم</b>يمر عليك يوم الخميس أو الأحد ويستلم الطرد. الزبون يدفع لك مباشرة.</li>
</ol>
</div></div>
</div></section>

<main class="page"><div class="grid-main">
<section class="panel">
<div class="panel-head"><h2>Zad for sellers</h2>${o.whatsapp ? `<a class="btn btn-secondary btn-sm" href="${wa}">${icon("message", 14)}WhatsApp Zad</a>` : ""}</div>
<div class="panel-body stack" style="--gap:14px">
<p>Visitors who met you at Liwa Festival can order from you after they go home. No app, no website.</p>
<ol class="steps" style="margin-top:18px">
<li><b>Send Zad anything you have</b>A voice note, text, a photo of your stall or price board, or an Instagram screenshot. Zad builds your shop.</li>
<li><b>Reply with one word</b>When an order comes, confirm or decline.</li>
<li><b>A courier collects</b>On Thursday or Sunday. The buyer pays you directly.</li>
</ol>
</div>
<div class="panel-foot small muted cluster">${icon("wallet", 15)}Zad never holds your money and takes no commission during the pilot.</div>
</section>

<aside>
<form class="panel" method="get" action="/seller">
<div class="panel-head"><div><h2>Print your QR code</h2><p><bdi lang="ar" dir="rtl" class="ar">اطبع رمز QR لمحلك</bdi></p></div>${icon("qr", 18)}</div>
<div class="panel-body">
<label class="label" for="stall">Stall link name</label>
<div class="cluster" style="flex-wrap:nowrap"><input class="input mono-t" id="stall" name="stall" placeholder="bait-al-tamr" value="${esc(o.query ?? "")}"><button class="btn btn-primary">Find</button></div>
<div class="hint">The part after /s/ in your shop link.</div>
${
	o.query
		? `<div style="margin-top:14px">${
				o.found
					? alert(`<a href="/seller/qr/${esc(o.found.slug)}">Open the QR poster for ${esc(displayName(o.found))}</a>`, "success")
					: alert("No stall with that link. Check the spelling, or ask a Zad host.", "warning")
			}</div>`
		: ""
}
</div></form>
</aside>
</div></main>
<style>@media (max-width:860px){#sellerHero{grid-template-columns:1fr!important;gap:24px!important}}</style>`,
		{ area: "seller", nav: "sellers", description: "Sell to Liwa Festival visitors after they go home. No app: send Zad a WhatsApp message." },
	);
}

/* -------------------------------------------------------------------- QR */

export function qrPage(s: Seller, svg: string, link: string) {
	return shell(
		`QR · ${displayName(s)}`,
		`<main class="page page-narrow"><div class="panel"><div class="panel-body poster">
<div class="eyebrow">Zad · زاد</div>
<h1 style="margin-top:8px;font-size:30px">${s.name ? esc(s.name) : ar(s.name_ar)}</h1>
${s.name_ar && s.name && s.name !== s.name_ar ? `<div style="font-size:24px;margin-top:4px">${ar(s.name_ar)}</div>` : ""}
<div class="qr">${svg}</div>
<div style="font-size:18px;font-weight:600">Scan to buy again after the festival</div>
<div style="font-size:18px;margin-top:4px">${ar("امسح الرمز لتطلب منّا بعد المهرجان")}</div>
<p class="mono-t faint" style="margin-top:14px">${esc(link)}</p>
<div class="cluster noprint" style="justify-content:center;margin-top:20px"><button class="btn btn-primary" onclick="window.print()">${icon("printer")}Print</button><a class="btn btn-secondary" href="/s/${esc(s.slug)}">${icon("store")}View the shop</a></div>
</div></div></main>`,
		{ area: "seller", nav: "sellers" },
	);
}
