/**
 * Seller sign-up and sign-in: the one link we send to sellers (/join). Mobile-first app screens, one question per
 * screen, the main button fixed at the bottom, Arabic first. Steps: 1 your shop, 2 your number and PIN, 3 products.
 */
import { appFrame } from "./appFrame.ts";
import { t } from "./i18n.ts";
import { alert, badge, esc, icon, waMode, waNumber } from "./ui.ts";
import { whatsappConfigured } from "./whatsapp.ts";

export const TOWNS = ["Liwa", "Mezaira'a", "Madinat Zayed", "Ghayathi", "Ruwais", "Sila", "other"] as const;
export const SELLS = ["dates", "honey", "food", "perfume", "crafts", "clothes", "livestock", "other"] as const;
export const LATER_REASONS = ["busy", "have_customers", "no_delivery", "not_sure", "other"] as const;

const CSS = `<style>
.hero-j h1{font-size:25px;line-height:1.3;margin-top:6px}
.benefits{list-style:none;margin:18px 0 0;padding:0;display:grid;gap:12px}
.benefits li{display:flex;gap:12px;align-items:center;font-size:15.5px;background:var(--surface);border:1px solid var(--border);border-radius:14px;padding:12px 14px}
.benefits .ic{flex:none;width:40px;height:40px;border-radius:12px;background:var(--brand-soft);color:var(--brand);display:grid;place-items:center}
.ask h2{font-size:18px;line-height:1.4}
.progress{display:flex;align-items:center;gap:10px;font-size:13px;color:var(--text-3);margin:4px 2px 14px}
.progress .bar{flex:1;height:4px;border-radius:2px;background:var(--border);overflow:hidden}
.progress .bar i{display:block;height:100%;background:var(--brand)}
.pick{display:flex;flex-wrap:wrap;gap:8px}
.pick label{position:relative}
.pick input{position:absolute;opacity:0;pointer-events:none}
.pick span{display:inline-flex;align-items:center;min-height:42px;padding:0 15px;border-radius:99px;border:1px solid var(--border-strong);background:var(--surface);font-size:15px;cursor:pointer;user-select:none}
.pick input:checked+span{border-color:var(--brand);background:var(--brand-soft);color:var(--brand);font-weight:600}
.pick input:focus-visible+span{box-shadow:var(--focus)}
fieldset{border:0;padding:0;margin:0;min-width:0}
.other-in{display:none;margin-top:10px}.other-in.show{display:block}
</style>`;

const page = (title: string, body: string, o: { back?: string; bottom?: string; strings?: string[] } = {}) =>
	appFrame(`${title} · Zad`, CSS + body, { area: "seller", back: o.back, title: o.back ? esc(title) : undefined, home: "/join", brandSub: t("join.eyebrow"), bottom: o.bottom, strings: o.strings });

/** The invite: what Zad does in three lines, then one question. */
export function joinPage(signedInShop: boolean) {
	return page(
		t("join.title"),
		`${signedInShop ? `<div style="margin-bottom:14px">${alert(`<a href="/seller/shop"><b>${esc(t("join.haveShop"))}</b></a>`, "success")}</div>` : ""}
<div class="hero-j"><div class="eyebrow">${esc(t("join.eyebrow"))}</div><h1>${esc(t("join.h1"))}</h1></div>
<ul class="benefits">
<li><span class="ic">${icon("qr", 20)}</span><span>${esc(t("join.b1"))}</span></li>
<li><span class="ic">${icon("home", 20)}</span><span>${esc(t("join.b2"))}</span></li>
<li><span class="ic">${icon("truck", 20)}</span><span>${esc(t("join.b3"))}</span></li>
</ul>
<section class="card ask"><h2>${esc(t("join.q"))}</h2><p class="small muted" style="margin-top:6px">${esc(t("join.free"))}</p>
<a class="btn btn-ghost btn-block" href="/join/later" style="margin-top:12px">${esc(t("join.no"))}</a></section>
${signedInShop ? "" : `<p class="small muted" style="text-align:center;margin-top:16px">${esc(t("login.have"))} <a href="/seller/login" style="display:inline-flex;align-items:center;min-height:44px;padding:0 6px"><b>${esc(t("login.signIn"))}</b></a></p>`}`,
		{ bottom: `<a class="btn btn-primary" href="/join/shop">${esc(t("join.yes"))}</a>` },
	);
}

export interface JoinValues {
	name?: string;
	phone?: string;
	town?: string;
	townOther?: string;
	sells?: string[];
	sellsOther?: string;
}

/** Steps 1 and 2 in one form: the shop, then the number and PIN. Without JavaScript both show at once. */
export function joinShopPage(v: JoinValues = {}, error = "", step: 1 | 2 = 1) {
	return page(
		t("join.shopTitle"),
		`<form method="post" action="/join/shop" id="f" novalidate>
<input type="text" name="website" class="hidden" tabindex="-1" autocomplete="off" aria-hidden="true">
${error ? `<div style="margin-bottom:12px">${alert(error, "danger")}</div>` : ""}
<section id="s1">
<div class="progress"><span>${esc(t("join.step", { n: 1, of: 3 }))}</span><span class="bar"><i style="width:33%"></i></span></div>
<h1 style="font-size:22px">${esc(t("join.shopTitle"))}</h1><p class="muted" style="margin-top:4px">${esc(t("join.shopLead"))}</p>
<div class="card">
<div class="f"><label class="label" for="name">${esc(t("join.name"))}</label><input class="input" id="name" name="name" required maxlength="60" dir="auto" autocomplete="organization" value="${esc(v.name ?? "")}" placeholder="${esc(t("join.namePh"))}"></div>
<fieldset class="f"><legend class="label">${esc(t("join.town"))}</legend><div class="pick">
${TOWNS.map((x) => `<label><input type="radio" name="town" value="${esc(x)}"${v.town === x ? " checked" : ""}><span>${esc(t(`town.${x}`))}</span></label>`).join("")}</div>
<input class="input other-in" id="townOther" name="town_other" maxlength="60" dir="auto" value="${esc(v.townOther ?? "")}" placeholder="${esc(t("join.townOtherPh"))}" aria-label="${esc(t("join.townOtherPh"))}"></fieldset>
<fieldset class="f"><legend class="label">${esc(t("join.sells"))} <span class="opt">${esc(t("common.optional"))}</span></legend><div class="pick">
${SELLS.map((x) => `<label><input type="checkbox" name="sells" value="${x}"${v.sells?.includes(x) ? " checked" : ""}><span>${esc(t(`sells.${x}`))}</span></label>`).join("")}</div>
<input class="input other-in" id="sellsOther" name="sells_other" maxlength="60" dir="auto" value="${esc(v.sellsOther ?? "")}" placeholder="${esc(t("join.sellsOtherPh"))}" aria-label="${esc(t("join.sellsOtherPh"))}"></fieldset>
</div></section>
<section id="s2">
<div class="progress"><span>${esc(t("join.step", { n: 2, of: 3 }))}</span><span class="bar"><i style="width:66%"></i></span></div>
<h1 style="font-size:22px">${esc(t("join.numberTitle"))}</h1><p class="muted" style="margin-top:4px">${esc(t("join.numberLead"))}</p>
<div class="card">
<div class="f"><label class="label" for="phone">${esc(t("join.phone"))}</label><input class="input" id="phone" name="phone" type="tel" inputmode="tel" required maxlength="20" dir="ltr" autocomplete="tel" value="${esc(v.phone ?? "")}" placeholder="05X XXX XXXX"><div class="hint">${esc(t("join.phoneHint"))}</div></div>
<div class="f"><label class="label" for="pin">${esc(t("v.createPin"))}</label><input class="input pin" id="pin" name="pin" type="password" inputmode="numeric" autocomplete="new-password" pattern="[0-9]{4}" maxlength="4" dir="ltr" required></div>
<div class="f"><label class="label" for="pin2">${esc(t("v.confirmPin"))}</label><input class="input pin" id="pin2" name="pin2" type="password" inputmode="numeric" autocomplete="new-password" pattern="[0-9]{4}" maxlength="4" dir="ltr" required><div class="hint">${esc(t("join.pinHint"))}</div></div>
</div>
<p class="small muted" style="text-align:center;margin-top:12px">${esc(t("join.privacy"))}</p>
</section>
</form>
<script>
(()=>{const f=document.getElementById('f'),s1=document.getElementById('s1'),s2=document.getElementById('s2'),btn=document.getElementById('next');let step=${step};
function others(){[['town','townOther'],['sells','sellsOther']].forEach(([n,id])=>{const on=!!f.querySelector('input[name='+n+'][value=other]:checked'),el=document.getElementById(id);el.classList.toggle('show',on);el.required=on})}
function show(){s1.classList.toggle('hidden',step!==1);s2.classList.toggle('hidden',step!==2);btn.querySelector('.t').textContent=tr(step===1?'v.continue':'join.create');window.scrollTo(0,0)}
f.addEventListener('change',others);others();show();
['pin','pin2'].forEach(n=>f[n].addEventListener('input',()=>{f[n].value=f[n].value.replace(/\\D/g,'').slice(0,4)}));
document.querySelector('[data-back]').addEventListener('click',e=>{if(step===2){e.preventDefault();e.stopImmediatePropagation();step=1;show()}},true);
btn.onclick=()=>{if(step===1){if(!f.name.value.trim()){f.name.focus();f.name.reportValidity();return}const o=f.querySelector('.other-in.show');if(o&&!o.value.trim()){o.focus();return}step=2;show();f.phone.focus();return}
if(!f.phone.value.trim()){f.phone.focus();f.phone.reportValidity();return}if(!/^\\d{4}$/.test(f.pin.value)){f.pin.focus();toast(tr('v.errPin'));return}
if(f.pin2.value!==f.pin.value){f.pin2.value='';f.pin2.focus();toast(tr('v.pinMismatch'));return}busy(btn,true);f.submit()};
})();
</script>`,
		{
			back: "/join",
			bottom: `<button type="button" class="btn btn-primary" id="next"><span class="spin"></span><span class="t">${esc(t("v.continue"))}</span></button>`,
			strings: ["v.continue", "join.create", "v.errPin", "v.pinMismatch"],
		},
	);
}

/** "Not now": one optional tap to say why, and an optional number to ask again next season. */
export function joinLaterPage(done = false) {
	if (done)
		return page(
			t("later.thanks"),
			`<div style="text-align:center;padding-top:40px"><div style="color:var(--success)">${icon("checkCircle", 48)}</div>
<h1 style="margin-top:12px;font-size:24px">${esc(t("later.thanks"))}</h1><p class="muted" style="margin-top:6px">${esc(t("later.thanksBody"))}</p></div>`,
			{ bottom: `<a class="btn btn-secondary" href="/join">${esc(t("later.changed"))}</a>` },
		);
	return page(
		t("later.title"),
		`<h1 style="font-size:22px;margin-top:4px">${esc(t("later.title"))}</h1><p class="muted" style="margin-top:4px">${esc(t("later.lead"))}</p>
<form method="post" action="/join/later" id="f" class="card">
<fieldset><legend class="label">${esc(t("later.why"))} <span class="opt">${esc(t("common.optional"))}</span></legend><div class="pick">
${LATER_REASONS.map((x) => `<label><input type="checkbox" name="reason" value="${x}"><span>${esc(t(`later.r.${x}`))}</span></label>`).join("")}</div></fieldset>
<div class="f" style="margin-top:16px"><label class="label" for="phone">${esc(t("later.phone"))} <span class="opt">${esc(t("common.optional"))}</span></label>
<input class="input" id="phone" name="phone" type="tel" inputmode="tel" maxlength="20" dir="ltr" placeholder="05X XXX XXXX"></div>
</form>`,
		{ back: "/join", bottom: `<button class="btn btn-primary" form="f">${esc(t("later.send"))}</button>` },
	);
}

/** Seller sign-in: phone and PIN. */
export function sellerLoginPage(phone = "", error = "") {
	return page(
		t("login.title"),
		`<h1 style="font-size:22px;margin-top:4px">${esc(t("login.title"))}</h1><p class="muted" style="margin-top:4px">${esc(t("login.leadPin"))}</p>
${error ? `<div style="margin-top:12px">${alert(error, "danger")}</div>` : ""}
<form method="post" action="/seller/login" id="f" class="card" novalidate>
<div class="f"><label class="label" for="phone">${esc(t("join.phone"))}</label><input class="input" id="phone" name="phone" type="tel" inputmode="tel" required maxlength="20" dir="ltr" autocomplete="tel" value="${esc(phone)}" placeholder="05X XXX XXXX"${phone ? "" : " autofocus"}></div>
<div class="f"><label class="label" for="pin">${esc(t("v.enterPin"))}</label><input class="input pin" id="pin" name="pin" type="password" inputmode="numeric" autocomplete="current-password" pattern="[0-9]{4}" maxlength="4" dir="ltr" required${phone ? " autofocus" : ""}></div>
</form>
<section class="card small">${
			waMode() !== "off" && whatsappConfigured()
				? `<a class="btn btn-success btn-block" href="https://wa.me/${waNumber()}?text=${encodeURIComponent(t("login.waText"))}" target="_blank" rel="noopener">${icon("message", 16)}${esc(t("login.wa"))}</a><p class="muted" style="margin-top:8px">${esc(t("login.waHint"))}</p>${
						waMode() === "test" ? `<p class="faint" style="margin-top:6px">${badge(esc(t("sel.waTest")), "warning")} ${esc(t("sel.waTestNote"))}</p>` : ""
					}`
				: `<button class="btn btn-secondary btn-block" type="button" disabled aria-disabled="true">${icon("message", 16)}${esc(t("login.wa"))}</button><div style="margin-top:8px;text-align:center">${badge(esc(t("common.soon")), "info")}</div>`
		}</section>
<section class="card small"><b>${esc(t("login.forgot"))}</b><p class="muted" style="margin-top:4px">${esc(t("login.forgotBody"))}</p>
<form method="post" action="/seller/login/help" style="margin-top:10px"><input type="hidden" name="phone" id="helpPhone" value="${esc(phone)}"><button class="btn btn-secondary btn-block">${icon("phone", 16)}${esc(t("login.callMe"))}</button></form></section>
<p class="small muted" style="text-align:center;margin-top:16px">${esc(t("login.new"))} <a href="/join"><b>${esc(t("login.create"))}</b></a></p>
<script>const f=document.getElementById('f');f.pin.addEventListener('input',()=>{f.pin.value=f.pin.value.replace(/\\D/g,'').slice(0,4);if(f.pin.value.length===4&&f.phone.value.trim()){busy(document.getElementById('go'),true);f.submit()}});
f.phone.addEventListener('input',()=>{document.getElementById('helpPhone').value=f.phone.value});f.addEventListener('submit',()=>busy(document.getElementById('go'),true));</script>`,
		{ back: "/join", bottom: `<button class="btn btn-primary" id="go" form="f"><span class="spin"></span><span class="t">${esc(t("login.open"))}</span></button>` },
	);
}

/** A host will call: the seller could not sign in. */
export function loginHelpPage(phone: string) {
	return page(
		t("login.helpTitle"),
		`<div style="text-align:center;padding-top:40px"><div style="color:var(--brand)">${icon("phone", 44)}</div>
<h1 style="margin-top:12px;font-size:24px">${esc(t("login.helpTitle"))}</h1>
<p class="muted" style="margin-top:6px">${esc(t("login.helpBody2"))} <bdi dir="ltr">+${esc(phone)}</bdi></p></div>`,
		{ back: "/seller/login", bottom: `<a class="btn btn-secondary" href="/seller/login">${esc(t("login.tryAgain"))}</a>` },
	);
}
