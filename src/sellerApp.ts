/**
 * The seller's shop on the web: the web twin of the WhatsApp channel, built for phones.
 * Four tabs (bottom bar on phones): Shop (what to do next), Add (photo, voice or typing), Orders, QR.
 * Reached through a secret link /seller/shop/<web_key>, which this phone also remembers in a cookie.
 */
import { orderCode, type Order, type OrderItem, type Product, type Seller } from "./db.ts";
import { arabicDay, nextPickupDate } from "./delivery.ts";
import { clientStrings, lang, t } from "./i18n.ts";
import { displayName, statusBadge } from "./pages.ts";
import { aed, alert, badge, day, empty, esc, icon, shell, when, type Tab } from "./ui.ts";

export type ShopTab = "home" | "add" | "orders" | "qr";

export interface ChatMessage {
	direction: string;
	kind: string | null;
	body: string | null;
	created_at: string;
}

interface Base {
	seller: Seller;
	key: string;
	base: string;
	pending: number;
}

export const UNITS = ["kg", "box", "piece", "jar", "bottle", "litre", "pack"] as const;

const root = (key: string) => `/seller/shop/${key}`;
const pickup = () => (lang() === "ar" ? arabicDay(nextPickupDate()) : day(nextPickupDate()));
const unitText = (u: string | null) => (u ? ((UNITS as readonly string[]).includes(u) ? t(`unit.${u}`) : u) : "");

function frame(b: Base, tab: ShopTab, title: string, body: string, scripts = "", strings: string[] = []) {
	const r = root(b.key);
	const tabs: Tab[] = [
		{ href: r, icon: "store", label: t("shop.tab.home"), current: tab === "home" },
		{ href: `${r}/add`, icon: "plus", label: t("shop.tab.add"), current: tab === "add" },
		{ href: `${r}/orders`, icon: "inbox", label: t("shop.tab.orders"), current: tab === "orders", badge: b.pending },
		{ href: `${r}/qr`, icon: "qr", label: t("shop.tab.qr"), current: tab === "qr" },
	];
	const s = b.seller;
	const live = s.status === "live" && s.slug;
	return shell(
		`${title} · ${s.name || s.name_ar ? displayName(s) : "Zad"}`,
		`${SHOP_CSS}<main class="page shop">
<div class="shop-head"><div style="min-width:0"><div class="eyebrow">${esc(t("chat.eyebrow"))}</div><div class="shop-name" dir="auto">${esc(s.name || s.name_ar ? displayName(s) : t("chat.noName"))}</div></div>
${live ? badge(esc(t("shop.live")), "success", "checkCircle") : badge(esc(t("shop.notLive")), "warning")}</div>
${body}
</main>${scripts}`,
		{ area: "seller", tabs, home: r, clientStrings: clientStrings(strings) },
	);
}

const SHOP_CSS = `<style>
.shop{max-width:760px}
.shop-head{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:18px}
.shop-name{font-size:22px;font-weight:600;line-height:1.3;margin-top:2px;overflow-wrap:anywhere}
.btn-xl{--h:52px;font-size:16px;font-weight:600;border-radius:10px}
.checklist{list-style:none;margin:0;padding:0}
.checklist li{display:flex;gap:14px;align-items:center;padding:16px 20px;border-top:1px solid var(--border)}
.checklist li:first-child{border-top:0}
.checklist .n{flex:none;width:30px;height:30px;border-radius:50%;display:grid;place-items:center;font-weight:600;font-size:14px;background:var(--subtle);border:1px solid var(--border-strong)}
.checklist li.done .n{background:var(--success);border-color:var(--success);color:#fff}
.checklist li.done .ttl{color:var(--text-3);text-decoration:line-through}
.checklist .ttl{font-weight:600;font-size:15px}
.checklist .sub{font-size:13px;color:var(--text-2);margin-top:2px}
.checklist .go{margin-inline-start:auto;flex:none}
.ways{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}
@media (max-width:560px){.ways{grid-template-columns:1fr}}
.way{display:flex;flex-direction:column;align-items:flex-start;gap:6px;width:100%;padding:16px;border:1px solid var(--border-strong);border-radius:12px;background:var(--surface);box-shadow:var(--sh-xs);font:inherit;text-align:start;color:var(--text);cursor:pointer;position:relative}
@media (max-width:560px){.way{flex-direction:row;align-items:center;gap:14px;padding:14px 16px}}
.way:hover{background:var(--subtle)}
.way .ic{width:44px;height:44px;border-radius:12px;display:grid;place-items:center;background:var(--brand-soft);color:var(--brand);flex:none}
.way b{font-size:15.5px;display:block}
.way small{font-size:13px;color:var(--text-2);display:block;margin-top:2px}
.way.rec{border-color:var(--danger);background:var(--danger-soft)}
.way.rec .ic{background:var(--danger);color:#fff}
.way input[type=file]{position:absolute;inset:0;opacity:0;cursor:pointer}
.reply{display:flex;gap:10px;align-items:flex-start}
.reply .av{flex:none;width:32px;height:32px;border-radius:8px;background:var(--brand);color:#fff;display:grid;place-items:center;font-family:var(--font-ar);font-weight:700}
.reply .bub-in{background:var(--surface);border:1px solid var(--border);border-radius:12px;padding:10px 13px;white-space:pre-wrap;overflow-wrap:anywhere;font-size:15px;box-shadow:var(--sh-xs)}
.prod{display:flex;gap:12px;align-items:center;padding:14px 20px;border-top:1px solid var(--border)}
.prod:first-child{border-top:0}
.prod .nm{font-weight:600;font-size:15px}
.prod .pr{font-size:14px;color:var(--text-2);margin-top:2px}
.prod .acts{margin-inline-start:auto;display:flex;gap:6px;flex:none;align-items:center}
.prod .acts form{display:inline}
.inline-price{display:flex;gap:6px;margin-top:8px}
.inline-price .input{height:38px;width:110px}
.busy-over{position:fixed;inset:0;background:rgba(247,247,245,.86);backdrop-filter:blur(2px);z-index:50;display:none;place-items:center;text-align:center;padding:24px}
.busy-over.show{display:grid}
.busy-over .spin{width:34px;height:34px;border-width:3px;color:var(--brand);margin:0 auto 14px;display:block}
.qrbox{max-width:300px;margin:0 auto}
.qrbox svg{width:100%;height:auto;display:block}
.log .bub{max-width:86%;margin-top:8px}
.log .me{margin-inline-start:auto;text-align:end}
.log .bub-in{display:inline-block;padding:8px 11px;border-radius:10px;font-size:14px;white-space:pre-wrap;overflow-wrap:anywhere;text-align:start}
.log .me .bub-in{background:var(--brand-soft);border:1px solid var(--brand-border)}
.log .zad .bub-in{background:var(--surface);border:1px solid var(--border)}
.log .tm{font-size:11px;color:var(--text-3);margin-top:2px}
</style>`;

/* ------------------------------------------------------------------ home */

export function shopHomePage(
	b: Base & { fresh: boolean; liveProducts: number; draftProducts: number; qrSeen: boolean; orders: number },
) {
	const r = root(b.key);
	const s = b.seller;
	const link = `${b.base}${r}`;
	const steps = [
		{
			done: b.liveProducts > 0,
			title: t("shop.s1"),
			sub: b.liveProducts > 0 ? t("shop.s1done", { n: b.liveProducts }) : b.draftProducts ? t("shop.s1draft", { n: b.draftProducts }) : t("shop.s1sub"),
			href: `${r}/add`,
			cta: t("shop.s1cta"),
		},
		{ done: b.qrSeen && b.liveProducts > 0, title: t("shop.s2"), sub: t("shop.s2sub"), href: `${r}/qr`, cta: t("shop.s2cta") },
		{
			done: false,
			title: t("shop.s3"),
			sub: b.pending ? t("shop.s3wait", { n: b.pending }) : t("shop.s3sub"),
			href: `${r}/orders`,
			cta: b.pending ? t("shop.s3cta") : t("shop.s3see"),
		},
	];
	// Waiting orders come first: a buyer is waiting. Otherwise the first unfinished setup step.
	const next = b.pending ? steps[2] : (steps.slice(0, 2).find((x) => !x.done) ?? null);
	const waText = encodeURIComponent(`${t("shop.waSelf")}\n${link}`);
	return frame(
		b,
		"home",
		t("shop.tab.home"),
		`${
			b.fresh
				? `<section class="panel" style="border-color:var(--success-border);margin-bottom:16px"><div class="panel-body">
<div class="cluster" style="gap:10px;color:var(--success)">${icon("checkCircle", 22)}<b style="font-size:17px;color:var(--text)">${esc(t("shop.ready"))}</b></div>
<p class="muted" style="margin-top:8px">${esc(t("shop.saveLink"))}</p>
<div style="display:grid;gap:8px;margin-top:14px">
${s.phone ? `<a class="btn btn-success btn-xl" href="https://wa.me/${esc(s.phone)}?text=${waText}" target="_blank" rel="noopener">${icon("message", 18)}${esc(t("shop.sendMe"))}</a>` : ""}
<button type="button" class="btn btn-secondary btn-xl" id="copyLink">${icon("copy", 18)}${esc(t("chat.copy"))}</button></div>
<p class="faint small" style="margin-top:10px">${esc(t("shop.remember"))}</p>
</div></section>`
				: ""
		}
${next ? `<a class="btn btn-primary btn-xl btn-block" href="${next.href}" style="margin-bottom:16px">${esc(next.cta)}${icon("chevronRight", 18, "flip")}</a>` : ""}
<section class="panel">
<div class="panel-head"><div><h2>${esc(t("shop.stepsTitle"))}</h2><p>${esc(t("shop.stepsSub"))}</p></div></div>
<ol class="checklist">${steps
			.map(
				(x, i) => `<li class="${x.done ? "done" : ""}"><span class="n">${x.done ? icon("check", 16) : i + 1}</span>
<div style="min-width:0"><div class="ttl">${esc(x.title)}</div><div class="sub">${esc(x.sub)}</div></div>
<a class="btn btn-secondary btn-sm go" href="${x.href}" aria-label="${esc(x.cta)}">${icon("chevronRight", 16, "flip")}</a></li>`,
			)
			.join("")}</ol>
</section>
<section class="panel" style="margin-top:16px"><div class="panel-body small muted stack" style="--gap:8px">
<div class="cluster" style="gap:8px">${icon("info", 16)}<span>${esc(t("shop.howPaid"))}</span></div>
<div class="cluster" style="gap:8px">${icon("link", 16)}<span>${esc(t("chat.private"))}</span> <button type="button" class="btn btn-ghost btn-sm" id="copyLink2">${esc(t("chat.copy"))}</button></div>
<div class="cluster" style="gap:8px">${icon("message", 16)}<a href="/feedback?as=seller">${esc(t("shop.feedback"))}</a></div>
</div></section>`,
		`<script>const L=${JSON.stringify(link)};["copyLink","copyLink2"].forEach(id=>{const b=document.getElementById(id);if(b)b.onclick=()=>navigator.clipboard.writeText(L).then(()=>toast(tr('chat.copied')))});</script>`,
		["chat.copied"],
	);
}

/* ------------------------------------------------------------------- add */

export function shopAddPage(b: Base & { products: Product[]; messages: ChatMessage[]; added?: string | null }) {
	const r = root(b.key);
	const lastReply = [...b.messages].reverse().find((m) => m.direction === "out");
	const prodRow = (p: Product) => {
		const nm = p.name_ar ?? p.name_en ?? "";
		const act = (what: string, label: string, cls = "btn-secondary") =>
			`<form method="post" action="${r}/product/${p.id}/${what}"><button class="btn ${cls} btn-sm">${esc(label)}</button></form>`;
		return `<div class="prod"><div style="min-width:0;flex:1">
<div class="nm" dir="auto">${esc(nm)}${p.name_en && p.name_ar ? ` <span class="faint xs" style="font-weight:400">${esc(p.name_en)}</span>` : ""}</div>
${
	p.price_aed != null
		? `<div class="pr">${aed(p.price_aed)}${p.unit ? ` / ${esc(unitText(p.unit))}` : ""} · ${p.status === "sold_out" ? badge(esc(t("chat.pSold")), "neutral") : badge(esc(t("chat.pLive")), "success")}</div>`
		: `<div class="pr">${badge(esc(t("shop.needsPrice")), "warning")}</div>
<form method="post" action="${r}/product/${p.id}/price" class="inline-price"><input class="input num" name="price" type="number" inputmode="decimal" step="0.5" min="0" required placeholder="${esc(t("shop.priceAed"))}"><button class="btn btn-primary btn-sm" style="height:38px">${esc(t("shop.save"))}</button></form>`
}</div>
<div class="acts">${p.price_aed != null ? (p.status === "sold_out" ? act("live", t("shop.available")) : act("sold", t("shop.soldOut"))) : ""}${act("remove", "×", "btn-ghost")}</div></div>`;
	};
	const live = b.products.filter((p) => p.status !== "removed");
	return frame(
		b,
		"add",
		t("shop.tab.add"),
		`${b.added ? `<div style="margin-bottom:14px">${alert(esc(t("shop.addedOne", { name: b.added })), "success")}</div>` : ""}
${
	lastReply
		? `<div class="reply" style="margin-bottom:16px"><span class="av">ز</span><div class="bub-in" dir="auto">${esc(lastReply.body)}</div></div>`
		: ""
}
<h2 style="font-size:17px;margin-bottom:4px">${esc(t("shop.addTitle"))}</h2>
<p class="muted small" style="margin-bottom:14px">${esc(t("shop.addSub"))}</p>
<div class="ways">
<label class="way"><span class="ic">${icon("camera", 22)}</span><span><b>${esc(t("shop.wPhoto"))}</b><small>${esc(t("shop.wPhotoSub"))}</small></span><input type="file" id="photo" accept="image/*" aria-label="${esc(t("shop.wPhoto"))}"></label>
<button type="button" class="way" id="mic"><span class="ic">${icon("mic", 22)}</span><span><b id="micT">${esc(t("shop.wVoice"))}</b><small id="micS">${esc(t("shop.wVoiceSub"))}</small></span></button>
<button type="button" class="way" id="typeBtn"><span class="ic">${icon("plus", 22)}</span><span><b>${esc(t("shop.wType"))}</b><small>${esc(t("shop.wTypeSub"))}</small></span></button>
</div>

<form method="post" action="${r}/product" class="panel hidden" id="typeForm" style="margin-top:14px">
<div class="panel-body">
<div class="field"><label class="label" for="pn">${esc(t("shop.pName"))}</label><input class="input" id="pn" name="name" required maxlength="80" dir="auto" placeholder="${esc(t("shop.pNamePh"))}"></div>
<div class="row2" style="margin-top:14px">
<div class="field"><label class="label" for="pp">${esc(t("shop.priceAed"))}</label><input class="input num" id="pp" name="price" type="number" inputmode="decimal" step="0.5" min="0" required></div>
<div class="field"><label class="label" for="pu">${esc(t("shop.pUnit"))}</label><select class="select" id="pu" name="unit">${UNITS.map((u) => `<option value="${u}">${esc(t(`unit.${u}`))}</option>`).join("")}</select></div>
</div></div>
<div class="panel-foot"><button class="btn btn-primary btn-xl btn-block">${esc(t("shop.addProduct"))}</button></div>
</form>

<section class="panel" style="margin-top:20px">
<div class="panel-head"><div><h2>${esc(t("chat.shop"))}<span class="count">${live.length}</span></h2><p>${esc(t("shop.listSub"))}</p></div></div>
${live.length ? live.map(prodRow).join("") : `<div class="panel-body small muted">${esc(t("chat.noProducts"))}</div>`}
</section>

<details class="panel" style="margin-top:16px"><summary class="panel-head" style="cursor:pointer;list-style:none"><div><h2>${esc(t("shop.talk"))}</h2><p>${esc(t("shop.talkSub"))}</p></div>${icon("message", 18)}</summary>
<div class="panel-body">
<div class="log">${
			b.messages.length
				? b.messages
						.slice(-30)
						.map((m) => `<div class="bub ${m.direction === "in" ? "me" : "zad"}"><div class="bub-in" dir="auto">${esc(bubbleText(m))}</div><div class="tm">${when(m.created_at)}</div></div>`)
						.join("")
				: `<p class="small muted">${esc(t("chat.hello"))}</p>`
		}</div>
<form id="say" style="display:flex;gap:8px;margin-top:14px"><input class="input" name="text" id="sayT" dir="auto" maxlength="1000" placeholder="${esc(t("shop.sayPh"))}" style="height:44px"><button class="btn btn-primary" style="--h:44px">${icon("send", 18)}<span class="sr">${esc(t("chat.send"))}</span></button></form>
</div></details>

<div class="busy-over" id="over"><div><span class="spin"></span><b id="overT">${esc(t("shop.reading"))}</b><p class="muted small" style="margin-top:6px">${esc(t("shop.readingSub"))}</p></div></div>`,
		`<script>
const SEND=${JSON.stringify(`${r}/send`)};
const over=document.getElementById('over'),overT=document.getElementById('overT');
async function send(fd,label){overT.textContent=label;over.classList.add('show');
const res=await fetch(SEND,{method:'POST',body:fd}).then(r=>r.json()).catch(()=>({error:tr('chat.failed')}));
if(res.error){over.classList.remove('show');toast(res.error);return}
location.reload()}
document.getElementById('photo').onchange=e=>{const f=e.target.files[0];if(!f)return;const fd=new FormData();fd.append('file',f);send(fd,tr('shop.reading'))};
const tf=document.getElementById('typeForm');document.getElementById('typeBtn').onclick=()=>{tf.classList.toggle('hidden');if(!tf.classList.contains('hidden'))document.getElementById('pn').focus()};
document.getElementById('say').onsubmit=e=>{e.preventDefault();const v=document.getElementById('sayT').value.trim();if(!v)return;const fd=new FormData();fd.append('text',v);send(fd,tr('shop.thinking'))};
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
		["chat.failed", "chat.noMic", "shop.reading", "shop.thinking", "shop.listening", "shop.stop", "shop.recording", "shop.wVoice", "shop.tooShort"],
	);
}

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

/* ---------------------------------------------------------------- orders */

export function shopOrdersPage(b: Base & { waiting: (Order & { emirate: string })[]; past: (Order & { emirate: string })[] }) {
	const r = root(b.key);
	const items = (o: Order) =>
		(JSON.parse(o.items) as OrderItem[])
			.map((i) => `<div><span dir="auto">${i.qty} × ${esc(i.name)}</span><span>${i.price_aed ? aed(i.price_aed * i.qty) : "—"}</span></div>`)
			.join("");
	const card = (o: Order & { emirate: string }) => `<article class="panel" style="margin-bottom:14px;border-color:var(--warning-border)">
<div class="panel-head"><div><h2>${esc(t("chat.orderTitle", { id: orderCode(o) }))}</h2><p>${icon("pin", 13)} <bdi>${esc(o.emirate ?? "")}</bdi> · ${when(o.created_at)}</p></div>${badge(esc(t("shop.new")), "warning")}</div>
<div class="panel-body"><div class="lines">${items(o)}
<div style="border-top:1px solid var(--border);margin-top:6px;padding-top:8px;font-weight:600"><span>${esc(t("chat.total"))}</span><span>${aed(o.subtotal_aed)}</span></div></div>
<p class="small muted" style="margin-top:12px">${icon("truck", 14)} ${esc(t("chat.pickup", { day: pickup() }))}</p></div>
<div class="panel-foot" style="display:grid;grid-template-columns:2fr 1fr;gap:8px">
<form method="post" action="${r}/order/confirm/${o.id}"><button class="btn btn-success btn-xl btn-block">${icon("check", 18)}${esc(t("chat.confirm"))}</button></form>
<form method="post" action="${r}/order/decline/${o.id}"><button class="btn btn-danger-ghost btn-xl btn-block">${esc(t("chat.decline"))}</button></form>
</div></article>`;
	return frame(
		b,
		"orders",
		t("shop.tab.orders"),
		`<h2 style="font-size:17px;margin-bottom:12px">${esc(t("chat.waiting"))}<span class="count">${b.waiting.length}</span></h2>
${b.waiting.length ? b.waiting.map(card).join("") : `<div class="panel">${empty("inbox", esc(t("chat.noOrders")), esc(t("shop.noOrdersBody")))}</div>`}
${
	b.past.length
		? `<section class="panel" style="margin-top:20px"><div class="panel-head"><h2>${esc(t("shop.past"))}</h2></div>
${b.past
	.map(
		(o) =>
			`<div class="prod"><div style="min-width:0;flex:1"><div class="nm">${esc(orderCode(o))} · ${aed(o.subtotal_aed)}</div><div class="pr"><bdi>${esc(o.emirate ?? "")}</bdi> · ${when(o.created_at, false)}</div></div><div class="acts">${statusBadge(o.status)}</div></div>`,
	)
	.join("")}</section>`
		: ""
}`,
	);
}

/* -------------------------------------------------------------------- QR */

export function shopQrPage(b: Base & { svg: string | null; shopLink: string | null }) {
	const r = root(b.key);
	const s = b.seller;
	if (!b.svg || !b.shopLink)
		return frame(
			b,
			"qr",
			t("shop.tab.qr"),
			`<div class="panel">${empty("qr", esc(t("shop.qrNotYet")), esc(t("shop.qrNotYetBody")), `<a class="btn btn-primary btn-xl" href="${r}/add">${esc(t("shop.s1cta"))}</a>`)}</div>`,
		);
	const share = encodeURIComponent(`${s.name_ar ?? s.name ?? ""}\n${t("shop.shareText")}\n${b.shopLink}`);
	return frame(
		b,
		"qr",
		t("shop.tab.qr"),
		`<section class="panel"><div class="panel-body" style="text-align:center">
<p class="muted">${esc(t("shop.qrLead"))}</p>
<div class="qrbox" style="margin-top:14px">${b.svg}</div>
<p class="mono-t faint" dir="ltr" style="margin-top:10px;overflow-wrap:anywhere">${esc(b.shopLink)}</p>
</div>
<div class="panel-foot" style="display:grid;gap:8px">
<a class="btn btn-primary btn-xl" href="/seller/qr/${esc(s.slug)}">${icon("printer", 18)}${esc(t("shop.print"))}</a>
<a class="btn btn-success btn-xl" href="https://wa.me/?text=${share}" target="_blank" rel="noopener">${icon("share", 18)}${esc(t("shop.share"))}</a>
<a class="btn btn-secondary btn-xl" href="/s/${esc(s.slug)}" target="_blank" rel="noopener">${icon("external", 18)}${esc(t("chat.viewShop"))}</a>
</div></section>`,
	);
}
