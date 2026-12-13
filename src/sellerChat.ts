/**
 * The seller's web chat: the web twin of the WhatsApp channel. Everything a seller can do on WhatsApp
 * (voice notes, photos, text, confirming or declining orders) works here too, through the same agent.
 * A seller reaches it through a secret link: /seller/chat/<web_key>.
 */
import type { Order, OrderItem, Product, Seller } from "./db.ts";
import { arabicDay, nextPickupDate } from "./delivery.ts";
import { clientStrings, lang, t } from "./i18n.ts";
import { displayName } from "./pages.ts";
import { aed, alert, badge, day, empty, esc, icon, shell, when } from "./ui.ts";

export interface ChatMessage {
	direction: string;
	kind: string | null;
	body: string | null;
	created_at: string;
}

/** Start page: a seller without WhatsApp opens a shop on the web. */
export function sellerChatStartPage() {
	return shell(
		`${t("chat.startTitle")} · Zad`,
		`<main class="page page-narrow">
<div class="panel"><div class="panel-body stack" style="--gap:14px">
<div class="eyebrow">${esc(t("sel.eyebrow"))}</div>
<h1>${esc(t("chat.startTitle"))}</h1>
<p class="muted">${esc(t("chat.startLead"))}</p>
<ol class="steps small">
<li>${esc(t("chat.start1"))}</li>
<li>${esc(t("chat.start2"))}</li>
<li>${esc(t("chat.start3"))}</li>
</ol>
<form method="post" action="/seller/chat"><input type="text" name="website" class="hidden" tabindex="-1" autocomplete="off" aria-hidden="true">
<button class="btn btn-primary btn-lg">${icon("store", 18)}${esc(t("chat.startBtn"))}</button></form>
<p class="faint small">${esc(t("chat.startWa"))}</p>
<div id="back" class="hidden">${alert(`<a href="#" id="backA">${esc(t("chat.back"))}</a>`, "info")}</div>
<script>try{const k=localStorage.getItem('zadSellerKey');if(k){document.getElementById('backA').href='/seller/chat/'+k;document.getElementById('back').classList.remove('hidden')}}catch(e){}</script>
</div></div>
</main>`,
		{ area: "seller", nav: "sellers", description: t("chat.startLead") },
	);
}

const bubbleText = (m: ChatMessage) => {
	if (m.kind === "button") {
		const b = String(m.body ?? "").match(/^(confirm|decline):(\d+)$/);
		if (b) return t(b[1] === "confirm" ? "chat.didConfirm" : "chat.didDecline", { id: b[2] });
	}
	if (m.kind === "audio") return `${t("chat.voice")}${m.body ? `: ${m.body}` : ""}`;
	if (m.body === "[photo]") return t("chat.photo");
	if (m.kind === "image") return `${t("chat.photo")}${m.body ? `: ${m.body}` : ""}`;
	return m.body ?? "";
};

function orderCard(o: Order & { emirate: string }, key: string) {
	const items = JSON.parse(o.items) as OrderItem[];
	const act = (what: string) => `/seller/chat/${esc(key)}/order/${what}/${o.id}`;
	return `<article class="task urgent">
<div class="task-head"><div><div class="task-title">${esc(t("chat.orderTitle", { id: o.id }))}</div>
<div class="meta" style="margin-top:4px"><span>${icon("pin", 13)}<bdi>${esc(o.emirate ?? "")}</bdi></span><span>${icon("clock", 13)}${when(o.created_at)}</span></div></div></div>
<div class="task-body"><div class="lines small">${items
		.map((i) => `<div><span dir="auto">${i.qty} × ${esc(i.name)}</span><span>${i.price_aed ? aed(i.price_aed * i.qty) : "—"}</span></div>`)
		.join("")}
<div style="border-top:1px solid var(--border);margin-top:4px;padding-top:6px;font-weight:600"><span>${esc(t("chat.total"))}</span><span>${aed(o.subtotal_aed)}</span></div></div>
<p class="small muted" style="margin-top:10px">${esc(t("chat.pickup", { day: lang() === "ar" ? arabicDay(nextPickupDate()) : day(nextPickupDate()) }))}</p></div>
<div class="task-foot"><div class="cluster">
<form method="post" action="${act("confirm")}"><button class="btn btn-success btn-sm">${icon("check", 14)}${esc(t("chat.confirm"))}</button></form>
<form method="post" action="${act("decline")}"><button class="btn btn-danger-ghost btn-sm">${icon("x", 14)}${esc(t("chat.decline"))}</button></form>
</div></div></article>`;
}

export function sellerChatPage(o: {
	seller: Seller;
	key: string;
	messages: ChatMessage[];
	orders: (Order & { emirate: string })[];
	products: Product[];
	base: string;
	fresh: boolean;
}) {
	const s = o.seller;
	const link = `${o.base}/seller/chat/${o.key}`;
	const shopName = s.name || s.name_ar ? displayName(s) : t("chat.noName");
	const live = s.status === "live" && s.slug;
	const productRow = (p: Product) =>
		`<tr><td><span dir="auto">${esc(p.name_ar ?? p.name_en ?? "")}</span>${p.name_en && p.name_ar ? `<div class="faint xs">${esc(p.name_en)}</div>` : ""}</td>
<td class="r num nowrap">${p.price_aed != null ? `${aed(p.price_aed)}${p.unit ? ` <span class="faint xs">/ ${esc(p.unit)}</span>` : ""}` : `<span class="faint">${esc(t("chat.noPrice"))}</span>`}</td>
<td>${p.status === "live" ? badge(esc(t("chat.pLive")), "success") : p.status === "sold_out" ? badge(esc(t("chat.pSold")), "neutral") : badge(esc(t("chat.pDraft")), "warning")}</td></tr>`;

	const msgs = o.messages.length
		? o.messages
				.map(
					(m) => `<div class="bub ${m.direction === "in" ? "me" : "zad"}"><div class="bub-in" dir="auto">${esc(bubbleText(m))}</div><div class="bub-t">${when(m.created_at)}</div></div>`,
				)
				.join("")
		: `<div class="bub zad"><div class="bub-in" dir="auto">${esc(t("chat.hello"))}</div></div>`;

	return shell(
		`${shopName} · Zad`,
		`<main class="page">
${o.fresh ? `<div style="margin-bottom:16px">${alert(`${esc(t("chat.saveLink"))}<div class="cluster" style="margin-top:8px"><code class="mono-t" dir="ltr" style="overflow-wrap:anywhere;min-width:0;flex:1 1 240px">${esc(link)}</code><button type="button" class="btn btn-secondary btn-sm" id="copyLink">${icon("copy", 14)}${esc(t("chat.copy"))}</button></div>`, "warning", t("chat.saveLinkTitle"))}</div>` : ""}
<div class="page-head"><div><div class="eyebrow">${esc(t("chat.eyebrow"))}</div><h1 style="margin-top:4px" dir="auto">${esc(shopName)}</h1></div>
<div class="cluster">${live ? badge(esc(t("chat.live")), "success", "checkCircle") : badge(esc(t("chat.notLive")), "warning")}</div></div>

<div class="grid-main">
<section class="panel chat">
<div class="panel-head"><div><h2>${esc(t("chat.title"))}</h2><p>${esc(t("chat.sub"))}</p></div>${icon("message", 18)}</div>
<div class="chat-log" id="log">${msgs}</div>
<form class="chat-box" id="box" enctype="multipart/form-data">
<div id="att" class="small muted hidden"></div>
<div class="chat-row">
<label class="btn btn-secondary chat-ic" title="${esc(t("chat.attach"))}">${icon("paperclip", 18)}<span class="sr">${esc(t("chat.attach"))}</span><input type="file" name="file" id="file" accept="image/*,audio/*" class="sr"></label>
<textarea class="textarea" name="text" id="text" rows="1" dir="auto" placeholder="${esc(t("chat.placeholder"))}"></textarea>
<button type="button" class="btn btn-secondary chat-ic" id="mic" title="${esc(t("chat.record"))}">${icon("mic", 18)}<span class="sr">${esc(t("chat.record"))}</span></button>
<button class="btn btn-primary chat-ic" id="send" title="${esc(t("chat.send"))}"><span class="spin"></span>${icon("send", 18)}<span class="sr">${esc(t("chat.send"))}</span></button>
</div>
<div class="hint">${esc(t("chat.hint"))}</div>
</form>
</section>

<aside class="stack" style="--gap:16px">
<section>
<div class="section-title"><h2>${esc(t("chat.waiting"))}<span class="count">${o.orders.length}</span></h2></div>
${o.orders.length ? o.orders.map((x) => orderCard(x, o.key)).join("") : `<div class="panel">${empty("inbox", esc(t("chat.noOrders")), esc(t("chat.noOrdersBody")))}</div>`}
</section>

<section class="panel">
<div class="panel-head"><div><h2>${esc(t("chat.shop"))}</h2><p>${esc(t("chat.shopSub", { n: o.products.length }))}</p></div>${icon("store", 18)}</div>
${
	o.products.length
		? `<div class="table-wrap"><table class="table"><tbody>${o.products.map(productRow).join("")}</tbody></table></div>`
		: `<div class="panel-body small muted">${esc(t("chat.noProducts"))}</div>`
}
${
	live
		? `<div class="panel-foot cluster"><a class="btn btn-secondary btn-sm" href="/s/${esc(s.slug)}" target="_blank" rel="noopener">${icon("external", 14)}${esc(t("chat.viewShop"))}</a><a class="btn btn-secondary btn-sm" href="/seller/qr/${esc(s.slug)}">${icon("qr", 14)}${esc(t("chat.qr"))}</a></div>`
		: ""
}
</section>
<p class="small faint">${icon("info", 14)} ${esc(t("chat.private"))} <a href="/feedback?as=seller">${esc(t("fb.link"))}</a></p>
</aside>
</div>
</main>
<style>
.chat{display:flex;flex-direction:column;min-height:560px}
.chat-log{flex:1;padding:16px 20px;overflow:auto;max-height:62vh;display:flex;flex-direction:column;gap:10px;background:var(--subtle)}
.bub{max-width:82%;display:flex;flex-direction:column}
.bub.me{align-self:flex-end;align-items:flex-end}.bub.zad{align-self:flex-start;align-items:flex-start}
.bub-in{padding:9px 12px;border-radius:12px;white-space:pre-wrap;word-break:break-word;font-size:14.5px;box-shadow:var(--sh-xs)}
.bub.me .bub-in{background:var(--brand-soft);border:1px solid var(--brand-border)}
.bub.zad .bub-in{background:var(--surface);border:1px solid var(--border)}
.bub-t{font-size:11px;color:var(--text-3);margin-top:3px}
.bub.pending .bub-in{opacity:.6}
.chat-box{padding:12px 16px;border-top:1px solid var(--border)}
.chat-row{display:flex;gap:8px;align-items:flex-end}
.chat-row .textarea{min-height:40px;height:40px;max-height:160px;resize:none}
.chat-ic{--h:40px;width:40px;padding:0;flex:none}
#mic.rec{background:var(--danger);color:#fff;border-color:var(--danger)}
</style>
<script>
const KEY=${JSON.stringify(o.key)};
const log=document.getElementById('log');log.scrollTop=log.scrollHeight;
const cp=document.getElementById('copyLink');if(cp)cp.onclick=()=>navigator.clipboard.writeText(location.origin+'/seller/chat/'+KEY).then(()=>toast(tr('chat.copied')));
try{localStorage.setItem('zadSellerKey',KEY)}catch(e){}
const box=document.getElementById('box'),txt=document.getElementById('text'),file=document.getElementById('file'),att=document.getElementById('att'),sendB=document.getElementById('send'),mic=document.getElementById('mic');
let blob=null;
txt.addEventListener('input',()=>{txt.style.height='40px';txt.style.height=Math.min(txt.scrollHeight,160)+'px'});
txt.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();box.requestSubmit()}});
file.onchange=()=>{blob=null;const f=file.files[0];att.textContent=f?tr('chat.attached',{name:f.name}):'';att.classList.toggle('hidden',!f)};
function bubble(text){const d=document.createElement('div');d.className='bub me pending';const i=document.createElement('div');i.className='bub-in';i.dir='auto';i.textContent=text;d.appendChild(i);log.appendChild(d);log.scrollTop=log.scrollHeight}
async function send(){
const fd=new FormData(box);
if(blob){fd.delete('file');fd.append('file',blob,'voice.'+(blob.type.includes('mp4')?'m4a':'webm'))}
const hasFile=blob||(file.files[0]&&file.files[0].size);
if(!txt.value.trim()&&!hasFile)return;
bubble(blob?tr('chat.voice'):hasFile?(tr('chat.photo')+(txt.value.trim()?': '+txt.value.trim():'')):txt.value.trim());
busy(sendB,true);mic.disabled=true;
const r=await fetch('/seller/chat/'+KEY+'/send',{method:'POST',body:fd}).then(r=>r.json()).catch(()=>({error:tr('chat.failed')}));
if(r.error){busy(sendB,false);mic.disabled=false;toast(r.error);return}
location.reload();
}
box.onsubmit=e=>{e.preventDefault();send()};
let rec=null,chunks=[];
mic.onclick=async()=>{
if(rec&&rec.state==='recording'){rec.stop();return}
if(!navigator.mediaDevices||!window.MediaRecorder){toast(tr('chat.noMic'));return}
let stream;try{stream=await navigator.mediaDevices.getUserMedia({audio:true})}catch(e){toast(tr('chat.noMic'));return}
const type=['audio/webm;codecs=opus','audio/webm','audio/mp4','audio/ogg;codecs=opus'].find(t=>MediaRecorder.isTypeSupported&&MediaRecorder.isTypeSupported(t));
rec=new MediaRecorder(stream,type?{mimeType:type}:undefined);chunks=[];
rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
rec.onstop=()=>{stream.getTracks().forEach(t=>t.stop());mic.classList.remove('rec');blob=new Blob(chunks,{type:rec.mimeType||'audio/webm'});file.value='';send()};
rec.start();mic.classList.add('rec');toast(tr('chat.recording'))};
</script>`,
		{
			area: "seller",
			nav: "sellers",
			clientStrings: clientStrings(["chat.copied", "chat.attached", "chat.voice", "chat.photo", "chat.failed", "chat.noMic", "chat.recording"]),
		},
	);
}
