import type { Order, OrderItem, Product, Seller } from "./db.ts";
import { arabicDay, nextPickupDate } from "./delivery.ts";

export const esc = (s: unknown) =>
	String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

const CSS = `
:root{--sand:#f6efe3;--dune:#e3c9a0;--ink:#2b2118;--muted:#7a6a58;--accent:#b5562b;--ok:#2f7a4b;--card:#fffaf2}
*{box-sizing:border-box}body{margin:0;font-family:system-ui,-apple-system,"Segoe UI",Tahoma,sans-serif;background:var(--sand);color:var(--ink);line-height:1.45}
header{background:var(--ink);color:var(--sand);padding:14px 18px;display:flex;align-items:center;justify-content:space-between}
header a{color:var(--sand);text-decoration:none}.brand{font-weight:800;font-size:20px;letter-spacing:.5px}.brand small{font-weight:400;opacity:.75;font-size:13px;margin-inline-start:8px}
main{max-width:760px;margin:0 auto;padding:16px}
.card{background:var(--card);border:1px solid var(--dune);border-radius:14px;padding:14px;margin:12px 0}
h1{font-size:22px;margin:6px 0}h2{font-size:17px;margin:4px 0 8px}
.muted{color:var(--muted);font-size:14px}
input,select,textarea,button{font:inherit;border-radius:10px;border:1px solid var(--dune);padding:10px;width:100%;background:#fff}
button{background:var(--accent);color:#fff;border:0;font-weight:700;cursor:pointer}button.secondary{background:#fff;color:var(--accent);border:1px solid var(--accent)}
button:disabled{opacity:.6}
.row{display:flex;gap:8px}.row>*{flex:1}
.stall{display:flex;gap:12px;align-items:flex-start;text-decoration:none;color:inherit}
.thumb{width:64px;height:64px;border-radius:10px;object-fit:cover;background:var(--dune);flex:none}
.tag{display:inline-block;font-size:12px;padding:2px 8px;border-radius:99px;background:var(--dune);margin-inline-end:4px}
.tag.ok{background:#d6ecdc;color:var(--ok)}
.product{display:flex;gap:10px;align-items:center;padding:8px 0;border-top:1px dashed var(--dune)}
.product:first-child{border-top:0}.product .qty{width:70px;flex:none}
.answer{font-size:16px}
.hidden{display:none}
footer{text-align:center;color:var(--muted);font-size:13px;padding:24px}
`;

export function layout(title: string, body: string, opts: { dir?: "rtl" | "ltr" } = {}) {
	return `<!doctype html><html lang="en" dir="${opts.dir ?? "ltr"}"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title>
<style>${CSS}</style></head><body>
<header><a class="brand" href="/">Zad زاد<small>Liwa, after the visit</small></a><a href="/me" id="meLink">My stalls ★</a></header>
<main>${body}</main>
<footer>Zad · Tatweer Hackathon 2026 · Al Dhafra · <a href="https://github.com/ihsan-96/zad">open source</a></footer>
<script>
const zadToken=()=>localStorage.getItem('zadToken');
const setToken=t=>{if(t)localStorage.setItem('zadToken',t)};
document.getElementById('meLink').href='/me/'+(zadToken()||'new');
</script></body></html>`;
}

export function stallCard(s: Seller, photo?: string | null) {
	return `<a class="stall card" href="/s/${esc(s.slug)}">
<img class="thumb" src="${photo ? "/media/" + esc(photo) : "data:image/gif;base64,R0lGODlhAQABAAAAACw="}" alt="">
<div><h2>${esc(s.name ?? s.name_ar ?? "Stall")}${s.name_ar && s.name !== s.name_ar ? ` <span class="muted">${esc(s.name_ar)}</span>` : ""}</h2>
<div class="muted">${esc(s.about ?? "")}</div>
<div>${s.zone ? `<span class="tag">📍 ${esc(s.zone)}</span>` : ""}${s.claimed ? `<span class="tag ok">Seller on Zad</span>` : `<span class="tag">Spotted by visitors</span>`}</div></div></a>`;
}

export function homePage(stalls: { s: Seller; photo: string | null }[]) {
	return layout(
		"Zad · Liwa Festival stalls",
		`<div class="card">
<h1>Ask the festival</h1>
<p class="muted">Find dates, honey, oud, Sadu, karak and gifts at Liwa International Festival — and buy again from the same family after you go home. Ask in any language.</p>
<form id="ask"><div class="row"><input name="q" placeholder="e.g. Sukkari dates under 50 dirhams · عسل سدر · Sadu gift" required><button style="flex:0 0 90px">Ask</button></div></form>
<div id="answer" class="hidden"><p class="answer"></p><div class="hits"></div></div>
</div>

<div class="card">
<h2>📸 Add a stall</h2>
<p class="muted">Snap a stall, its price board or a product. Zad reads the name, products and prices so other visitors can find it, and so you can order again later.</p>
<form id="spot">
<input type="file" name="photo" accept="image/*" capture="environment" required>
<div class="row" style="margin-top:8px"><input name="zone" placeholder="Where? (e.g. Liwa Village souq, farmers' market)"><input name="note" placeholder="Note (optional)"></div>
<button style="margin-top:8px">Add stall</button></form>
<p id="spotResult" class="muted"></p>
</div>

<h2 style="margin-top:20px">Stalls (${stalls.length})</h2>
${stalls.map((x) => stallCard(x.s, x.photo)).join("") || `<p class="muted">No stalls yet. Be the first to add one.</p>`}

<script>
document.getElementById('ask').onsubmit=async e=>{e.preventDefault();const b=e.target.querySelector('button');b.disabled=true;
const r=await fetch('/api/ask',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({q:e.target.q.value})}).then(r=>r.json()).catch(()=>({answer:'Something went wrong, try again.',stalls:[]}));
b.disabled=false;const box=document.getElementById('answer');box.classList.remove('hidden');box.querySelector('.answer').textContent=r.answer;box.querySelector('.hits').innerHTML=r.html||''};
document.getElementById('spot').onsubmit=async e=>{e.preventDefault();const b=e.target.querySelector('button');b.disabled=true;b.textContent='Reading the photo…';
const fd=new FormData(e.target);const r=await fetch('/api/spot',{method:'POST',body:fd}).then(r=>r.json()).catch(()=>({error:'Upload failed'}));
b.disabled=false;b.textContent='Add stall';const out=document.getElementById('spotResult');
if(r.error){out.textContent=r.error;return}out.innerHTML='Added <a href="/s/'+r.slug+'">'+r.name+'</a> with '+r.added+' product(s). Thank you!'};
</script>`,
	);
}

export function stallPage(s: Seller, products: Product[], photos: string[], baseUrl: string) {
	const live = products.filter((p) => p.status !== "removed");
	return layout(
		`${s.name ?? "Stall"} · Zad`,
		`<div class="card">
<h1>${esc(s.name ?? s.name_ar ?? "Stall")}</h1>${s.name_ar && s.name !== s.name_ar ? `<div style="font-size:18px">${esc(s.name_ar)}</div>` : ""}
<p class="muted">${esc(s.about ?? "")}</p>
<div>${s.zone ? `<span class="tag">📍 ${esc(s.zone)}</span>` : ""}${s.town ? `<span class="tag">🏡 ${esc(s.town)}</span>` : ""}${s.instagram ? `<span class="tag">IG ${esc(s.instagram)}</span>` : ""}${s.claimed ? `<span class="tag ok">Seller on Zad</span>` : `<span class="tag">Spotted by visitors · a Zad host contacts the seller for you</span>`}</div>
${photos.length ? `<div style="display:flex;gap:8px;overflow:auto;margin-top:10px">${photos.map((p) => `<img src="/media/${esc(p)}" style="height:120px;border-radius:10px">`).join("")}</div>` : ""}
<div style="margin-top:10px"><button class="secondary" id="save">★ Save this stall</button></div>
</div>

<form id="order" class="card">
<h2>Order${s.claimed ? "" : " (we pass it to the seller)"}</h2>
${s.claimed ? "" : `<p class="muted">Prices were read from a visitor's photo and may have changed. The seller confirms the final price before anything is sent, and you pay only then.</p>`}
${
	live.length
		? live
				.map(
					(p) => `<div class="product">${p.photo_key ? `<img class="thumb" src="/media/${esc(p.photo_key)}">` : ""}
<div style="flex:1"><b>${esc(p.name_en ?? p.name_ar)}</b>${p.name_ar && p.name_en ? ` <span class="muted">${esc(p.name_ar)}</span>` : ""}<br>
<span class="muted">${p.price_aed ? `AED ${p.price_aed}${p.unit ? " / " + esc(p.unit) : ""}` : "Price on request"}${p.status === "sold_out" ? " · sold out" : ""}</span></div>
<input class="qty" type="number" min="0" max="99" value="0" data-id="${p.id}" ${p.status === "sold_out" ? "disabled" : ""}></div>`,
				)
				.join("")
		: `<p class="muted">No products listed yet.</p>`
}
<textarea name="note" rows="2" placeholder="Anything else? e.g. 'the 2 kg Khlas box I bought on 12 Dec'" style="margin-top:8px"></textarea>
<div class="row" style="margin-top:8px"><input name="name" placeholder="Your name" required><input name="phone" placeholder="Mobile (05…)" required></div>
<div class="row" style="margin-top:8px"><select name="emirate" required><option value="">Emirate</option>${["Abu Dhabi", "Al Dhafra", "Al Ain", "Dubai", "Sharjah", "Ajman", "Umm Al Quwain", "Ras Al Khaimah", "Fujairah"].map((e) => `<option>${e}</option>`).join("")}</select><input name="address" placeholder="Area, building, street" required></div>
<label class="muted" style="display:block;margin-top:8px"><input type="checkbox" name="consent" style="width:auto"> Tell me when this seller has new harvest or season news (you can stop any time)</label>
<p class="muted">Delivery by courier on the next Thursday or Sunday run from Al Dhafra, about AED 35. You pay the seller directly (cash on delivery or their payment link). Zad never holds your money.</p>
<button>Send order</button><p id="orderResult"></p>
</form>
<script>
document.getElementById('save').onclick=async()=>{const r=await fetch('/api/save',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({token:zadToken(),slug:${JSON.stringify(s.slug)}})}).then(r=>r.json());setToken(r.token);document.getElementById('save').textContent='★ Saved — find it under My stalls';document.getElementById('meLink').href='/me/'+r.token};
document.getElementById('order').onsubmit=async e=>{e.preventDefault();const f=e.target,b=f.querySelector('button:last-of-type');b.disabled=true;
const items=[...f.querySelectorAll('.qty')].map(i=>({product_id:+i.dataset.id,qty:+i.value})).filter(i=>i.qty>0);
const body={token:zadToken(),slug:${JSON.stringify(s.slug)},items,note:f.note.value,name:f.name.value,phone:f.phone.value,emirate:f.emirate.value,address:f.address.value,consent_updates:f.consent.checked};
const r=await fetch('/api/order',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}).then(r=>r.json());b.disabled=false;
const out=document.getElementById('orderResult');if(r.error){out.textContent=r.error;return}setToken(r.token);out.innerHTML='Order #'+r.orderId+' sent. <a href="'+r.link+'">Track it here</a>.'};
</script>`,
	);
}

const STATUS: Record<string, string> = {
	pending: "Waiting for the seller to confirm the order and the price",
	confirmed: "Confirmed by the seller",
	booked: "Confirmed · courier booked",
	shipped: "On the way",
	delivered: "Delivered",
	declined: "The seller couldn't take this order",
	expired: "The seller didn't answer in time, so this order was closed. Nothing to pay.",
};

export function orderPage(o: Order, s: Seller, token: string) {
	const items = JSON.parse(o.items) as OrderItem[];
	return layout(
		`Order #${o.id} · Zad`,
		`<div class="card"><h1>Order #${o.id}</h1><p><b>${esc(STATUS[o.status] ?? o.status)}</b></p>
<p class="muted">From <a href="/s/${esc(s.slug)}">${esc(s.name ?? "stall")}</a>${s.town ? ", " + esc(s.town) : ""}</p>
${items.map((i) => `<div>${i.qty} × ${esc(i.name)}${i.price_aed ? ` · AED ${i.price_aed}` : ""}</div>`).join("")}
${o.status === "pending" ? `<p class="muted">Price to be confirmed by the seller. You don't pay anything until they confirm.</p>` : ""}
<p>Subtotal AED ${o.subtotal_aed}${o.price_confirmed ? " (confirmed by the seller)" : ""} · delivery about AED ${o.delivery_fee_aed} (${o.fee_payer === "seller" ? "paid by the seller" : "paid by you"})</p>
${o.pickup_date ? `<p>Courier pickup in Al Dhafra on <b>${esc(o.pickup_date)}</b>, delivered the next day.</p>` : ""}
<p><a href="/me/${esc(token)}">All my stalls and orders</a></p></div>`,
	);
}

export function mePage(token: string, stalls: Seller[], orders: (Order & { slug: string; name: string })[]) {
	return layout(
		"My stalls · Zad",
		`<h1>My stalls</h1><p class="muted">Bookmark this page — it is your private link. Stalls you saved or ordered from stay here after the festival.</p>
${stalls.map((s) => stallCard(s)).join("") || `<p class="muted">Nothing saved yet. Tap ★ on a stall.</p>`}
<h2 style="margin-top:20px">Orders</h2>
${
	orders
		.map(
			(o) => `<div class="card"><a href="/o/${o.id}?t=${esc(token)}">#${o.id}</a> · ${esc(o.name)} · ${esc(STATUS[o.status] ?? o.status)}
<div class="muted">${(JSON.parse(o.items) as OrderItem[]).map((i) => `${i.qty} × ${esc(i.name)}`).join(", ")}</div>
<form method="post" action="/api/again/${o.id}?t=${esc(token)}"><button class="secondary" style="margin-top:6px">Same again</button></form></div>`,
		)
		.join("") || `<p class="muted">No orders yet.</p>`
}
<script>setToken(${JSON.stringify(token)})</script>`,
	);
}

export function consolePage(key: string, data: { orders: any[]; messages: any[]; stats: any }) {
	return layout(
		"Zad console",
		`<h1>Operator console</h1>
<div class="card"><b>Pilot numbers</b><pre style="white-space:pre-wrap">${esc(JSON.stringify(data.stats, null, 2))}</pre></div>
<div class="card"><h2>Seller dump (test without WhatsApp)</h2>
<form id="sim"><input name="phone" placeholder="Seller phone, e.g. 9715xxxxxxxx" required>
<textarea name="text" rows="2" placeholder="Text the seller sent" style="margin-top:6px"></textarea>
<input type="file" name="file" accept="image/*,audio/*" style="margin-top:6px"><button style="margin-top:6px">Send as seller</button></form>
<pre id="simOut" style="white-space:pre-wrap"></pre></div>
${hostQueue(key, data.orders.filter((o) => o.status === "pending"))}
<div class="card"><h2>All orders</h2>${data.orders
			.map(
				(o) => `<div class="muted">#${o.id} · ${esc(o.stall ?? o.stall_ar)} · ${esc(STATUS[o.status] ?? o.status)} · AED ${o.subtotal_aed}${o.price_confirmed ? " · price confirmed" : ""}${o.host_note ? " · " + esc(o.host_note) : ""}</div>`,
			)
			.join("") || "<p class='muted'>None</p>"}</div>
<div class="card"><h2>Seller messages</h2>${data.messages.map((m) => `<div class="muted">${esc(m.created_at)} · ${esc(m.direction)} · seller ${esc(m.seller_id)}: ${esc(m.body)}</div>`).join("")}</div>
<script>document.getElementById('sim').onsubmit=async e=>{e.preventDefault();const fd=new FormData(e.target);document.getElementById('simOut').textContent='…';
const r=await fetch('/seller/console/simulate?key=${encodeURIComponent(key)}',{method:'POST',body:fd}).then(r=>r.json());document.getElementById('simOut').textContent=(r.replies||[r.error]).join('\\n\\n')}</script>`,
	);
}

/** Pending orders a Zad host has to look after: who to call, what to say, and one tap to record the outcome. */
function hostQueue(key: string, pending: any[]) {
	if (!pending.length) return `<div class="card"><h2>Call queue</h2><p class="muted">Nothing waiting. 🎉</p></div>`;
	const pickup = arabicDay(nextPickupDate());
	const card = (o: any) => {
		const items = (o.itemList as OrderItem[]).map((i) => `${i.qty} × ${i.name}${i.price_aed ? ` (${i.price_aed} درهم)` : ""}`);
		const stall = o.stall_ar ?? o.stall ?? "المحل";
		const reached =
			o.notified_via === "template" || o.notified_via === "text"
				? `<span class="tag ok">Seller got it on WhatsApp</span>`
				: `<span class="tag" style="background:#fde2e1">Host must call</span>`;
		const left = Math.max(0, 24 - (o.age_h ?? 0));
		const script = `السلام عليكم، معك ___ من زاد. زبون من ${o.emirate ?? "الإمارات"} شاف محلك «${stall}» في مهرجان ليوا ويبي يطلب: ${items.join("، ")}. حسب الأسعار اللي عندنا المجموع ${o.subtotal_aed} درهم. هل السعر صحيح وتقدر تجهز الطلب؟ المندوب يمر عليك يوم ${pickup} ويستلم الطرد، والزبون يدفع لك مباشرة. وإذا حاب، أرسل لنا صورة أسعارك على واتساب ونحدّث محلك.`;
		const act = (what: string) => `/seller/console/${what}/${o.id}?key=${esc(key)}`;
		return `<div class="card" style="border:1px solid #e5ddd0">
<div><b>#${o.id} · ${esc(o.stall ?? o.stall_ar)}</b>${o.town ? ` · ${esc(o.town)}` : ""}${o.zone ? ` · 📍 ${esc(o.zone)}` : ""} ${reached}
${o.claimed ? "" : `<span class="tag">Visitor-added stall</span>`} <span class="tag">${left}h left · ${o.host_attempts ?? 0} call tries</span></div>
<div class="muted" style="margin:6px 0">${items.map(esc).join("<br>")}<br>Listed total AED ${o.subtotal_aed} · buyer in ${esc(o.emirate ?? "?")}</div>
${
	o.seller_phone
		? `<div class="row"><a class="tag" href="tel:+${esc(o.seller_phone)}">📞 Call +${esc(o.seller_phone)}</a> <a class="tag" href="https://wa.me/${esc(o.seller_phone)}" target="_blank">💬 WhatsApp</a></div>`
		: `<p class="muted">No phone on file: visit the stall${o.zone ? ` (${esc(o.zone)})` : ""} or ask the festival desk.</p>`
}
<details style="margin:6px 0"><summary>What to say (Arabic)</summary><p dir="rtl" style="text-align:right">${esc(script)}</p></details>
<form method="post" action="${act("confirm")}" class="row" style="margin-top:6px">
<input name="total" type="number" step="0.5" min="0" placeholder="Final total if the price changed (AED)" style="flex:1">
<input name="note" placeholder="Note (optional)" style="flex:1">
<button style="flex:0 0 150px">✅ Seller confirmed</button></form>
<div class="row" style="margin-top:6px">
<form method="post" action="${act("noanswer")}" style="flex:1"><button class="secondary">📵 No answer</button></form>
<form method="post" action="${act("decline")}" style="flex:1"><button class="secondary">❌ Seller declined</button></form></div>
</div>`;
	};
	const urgent = pending.filter((o) => o.notified_via !== "template" && o.notified_via !== "text");
	const waiting = pending.filter((o) => o.notified_via === "template" || o.notified_via === "text");
	return `<div class="card"><h2>Call queue</h2><p class="muted">Orders close by themselves 24 hours after they were placed if nobody confirms. A seller who taps the WhatsApp button doesn't need a call.</p></div>
${urgent.map(card).join("")}
${waiting.length ? `<h3>Sent on WhatsApp, waiting for the seller</h3>${waiting.map(card).join("")}` : ""}`;
}

export function sellerHomePage(o: { whatsapp: boolean; found: Seller | null; query: string | null }) {
	return layout(
		"Zad for sellers · للبائعين",
		`<div class="card" dir="rtl" style="text-align:right">
<h1>زاد للبائعين</h1>
<p>زوار مهرجان ليوا يقدرون يطلبون منك بعد ما يرجعون بيوتهم. ما تحتاج تطبيق ولا موقع.</p>
<ul>
<li>أرسل لنا على واتساب أي شي عندك: رسالة صوتية، نص، صورة البسطة، لوحة الأسعار أو لقطة شاشة من انستغرام. نحن نرتب متجرك.</li>
<li>لما يجيك طلب، رد بكلمة وحدة: «تمام» للتأكيد أو «لا» للاعتذار.</li>
<li>المندوب يمر عليك يوم الخميس أو الأحد ويستلم الطرد. الزبون يدفع لك مباشرة.</li>
</ul>
<p class="muted">${o.whatsapp ? "رقم واتساب زاد (تجريبي): <a href='https://wa.me/15556430741'>+1 555 643 0741</a>" : "رقم واتساب زاد قريباً. إلى ذلك الحين، كلّم مضيف زاد في منطقتك."}</p>
</div>
<div class="card">
<h2>Zad for sellers</h2>
<p>Visitors who met you at Liwa Festival can order from you after they go home. No app, no website. Send Zad anything you have on WhatsApp (a voice note, text, a photo of your stall or price board, an Instagram screenshot) and Zad builds your shop. When an order comes, reply with one word. A courier collects on Thursday or Sunday, and the buyer pays you directly.</p>
</div>
<form class="card" method="get" action="/seller">
<h2>Print your QR code · اطبع رمز QR</h2>
<p class="muted">Enter your stall link name (the part after /s/ in your shop link).</p>
<div class="row"><input name="stall" placeholder="e.g. bait-al-tamr-1" value="${esc(o.query ?? "")}"><button style="flex:0 0 120px">Find</button></div>
${o.query ? (o.found ? `<p><a href="/seller/qr/${esc(o.found.slug)}">QR for ${esc(o.found.name ?? o.found.name_ar)}</a></p>` : `<p class="muted">No stall with that link.</p>`) : ""}
</form>`,
	);
}
