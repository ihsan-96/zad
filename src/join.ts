/**
 * Seller sign-up: the one link we send to sellers (/join). One question per screen, one clear button,
 * Arabic first. Nothing to read before the seller decides.
 */
import { t } from "./i18n.ts";
import { alert, esc, icon, shell } from "./ui.ts";

export const TOWNS = ["Liwa", "Mezaira'a", "Madinat Zayed", "Ghayathi", "Ruwais", "Sila", "other"] as const;
export const SELLS = ["dates", "honey", "food", "perfume", "crafts", "clothes", "livestock", "other"] as const;

const FLOW_CSS = `<style>
.flow{max-width:520px;margin:0 auto;padding:24px 18px 40px}
.flow h1{font-size:26px;line-height:1.3}
.flow .lead{color:var(--text-2);font-size:16px;margin-top:10px}
.benefits{list-style:none;margin:22px 0 0;padding:0;display:grid;gap:12px}
.benefits li{display:flex;gap:12px;align-items:flex-start;font-size:15.5px}
.benefits .ic{flex:none;width:38px;height:38px;border-radius:10px;background:var(--brand-soft);color:var(--brand);display:grid;place-items:center}
.ask{margin-top:26px;padding:20px;border:1px solid var(--border);border-radius:var(--r-lg);background:var(--surface);box-shadow:var(--sh-sm)}
.ask h2{font-size:18px;line-height:1.4}
.ask .btn{width:100%}
.ask .btn+.btn{margin-top:10px}
.btn-xl{--h:54px;font-size:16.5px;font-weight:600;border-radius:10px}
.stepper-top{display:flex;align-items:center;gap:10px;font-size:13px;color:var(--text-3);margin-bottom:14px}
.stepper-top .bar{flex:1;height:4px;border-radius:2px;background:var(--border);overflow:hidden}
.stepper-top .bar i{display:block;height:100%;background:var(--brand)}
.pick{display:flex;flex-wrap:wrap;gap:8px}
.pick label{position:relative}
.pick input{position:absolute;opacity:0;pointer-events:none}
.pick span{display:inline-flex;align-items:center;min-height:42px;padding:0 15px;border-radius:99px;border:1px solid var(--border-strong);background:var(--surface);font-size:15px;cursor:pointer;user-select:none}
.pick input:checked+span{border-color:var(--brand);background:var(--brand-soft);color:var(--brand);font-weight:600}
.pick input:focus-visible+span{box-shadow:var(--focus)}
.flow .field+.field,.flow fieldset{margin-top:20px}
.flow fieldset{border:0;padding:0;min-width:0}
.flow .input{height:48px;font-size:16px}
.cta-bar{position:sticky;bottom:0;margin:24px -18px 0;padding:12px 18px calc(12px + env(safe-area-inset-bottom));background:linear-gradient(to top,var(--bg) 75%,transparent)}
.cta-bar .btn{width:100%}
.note{font-size:13px;color:var(--text-3);margin-top:10px;text-align:center}
</style>`;

const page = (title: string, body: string) => shell(`${title} · Zad`, `${FLOW_CSS}<main class="flow">${body}</main>`, { area: "seller", focus: true, home: "/join" });

/** Step 0: the invite. What Zad does in three lines, then one question. */
export function joinPage(existingKey: string | null) {
	return page(
		t("join.title"),
		`${existingKey ? `<div style="margin-bottom:18px">${alert(`<a href="/seller/shop/${esc(existingKey)}"><b>${esc(t("join.haveShop"))}</b></a>`, "success")}</div>` : ""}
<div class="eyebrow">${esc(t("join.eyebrow"))}</div>
<h1 style="margin-top:8px">${esc(t("join.h1"))}</h1>
<ul class="benefits">
<li><span class="ic">${icon("qr", 20)}</span><span>${esc(t("join.b1"))}</span></li>
<li><span class="ic">${icon("home", 20)}</span><span>${esc(t("join.b2"))}</span></li>
<li><span class="ic">${icon("truck", 20)}</span><span>${esc(t("join.b3"))}</span></li>
</ul>
<div class="ask">
<h2>${esc(t("join.q"))}</h2>
<div style="margin-top:16px">
<a class="btn btn-primary btn-xl" href="/join/shop">${esc(t("join.yes"))}</a>
<a class="btn btn-secondary btn-xl" href="/join/later">${esc(t("join.no"))}</a>
</div>
<p class="note">${esc(t("join.free"))}</p>
</div>`,
	);
}

export interface JoinValues {
	name?: string;
	phone?: string;
	town?: string;
	sells?: string[];
}

/** Step 1: shop name, mobile number, town, and (optionally) what they sell. */
export function joinShopPage(v: JoinValues = {}, error = "") {
	return page(
		t("join.shopTitle"),
		`<div class="stepper-top"><span>${esc(t("join.step", { n: 1, of: 2 }))}</span><span class="bar"><i style="width:50%"></i></span></div>
<h1>${esc(t("join.shopTitle"))}</h1>
<p class="lead">${esc(t("join.shopLead"))}</p>
${error ? `<div style="margin-top:16px">${alert(error, "danger")}</div>` : ""}
<form method="post" action="/join/shop" style="margin-top:20px" id="f">
<input type="text" name="website" class="hidden" tabindex="-1" autocomplete="off" aria-hidden="true">
<div class="field"><label class="label" for="name">${esc(t("join.name"))}</label>
<input class="input" id="name" name="name" required maxlength="60" dir="auto" autocomplete="organization" value="${esc(v.name ?? "")}" placeholder="${esc(t("join.namePh"))}"></div>
<div class="field"><label class="label" for="phone">${esc(t("join.phone"))}</label>
<input class="input" id="phone" name="phone" type="tel" inputmode="tel" required maxlength="20" dir="ltr" autocomplete="tel" value="${esc(v.phone ?? "")}" placeholder="05X XXX XXXX">
<div class="hint">${esc(t("join.phoneHint"))}</div></div>
<fieldset><legend class="label">${esc(t("join.town"))}</legend><div class="pick">
${TOWNS.map((x) => `<label><input type="radio" name="town" value="${esc(x)}"${v.town === x ? " checked" : ""}><span>${esc(t(`town.${x}`))}</span></label>`).join("")}</div></fieldset>
<fieldset><legend class="label">${esc(t("join.sells"))} <span class="opt">${esc(t("common.optional"))}</span></legend><div class="pick">
${SELLS.map((x) => `<label><input type="checkbox" name="sells" value="${x}"${v.sells?.includes(x) ? " checked" : ""}><span>${esc(t(`sells.${x}`))}</span></label>`).join("")}</div></fieldset>
<div class="cta-bar"><button class="btn btn-primary btn-xl"><span class="spin"></span><span class="t">${esc(t("join.create"))}</span></button>
<p class="note">${esc(t("join.privacy"))}</p></div>
</form>
<script>document.getElementById('f').addEventListener('submit',e=>busy(e.target.querySelector('button'),true))</script>`,
	);
}

const LATER_REASONS = ["busy", "have_customers", "no_delivery", "not_sure", "other"] as const;

/** "Not now": one optional tap to say why, and an optional number to ask again next season. */
export function joinLaterPage(done = false) {
	if (done)
		return page(
			t("later.thanks"),
			`<div style="text-align:center;padding-top:30px"><div style="color:var(--success)">${icon("checkCircle", 44)}</div>
<h1 style="margin-top:12px">${esc(t("later.thanks"))}</h1><p class="lead">${esc(t("later.thanksBody"))}</p>
<a class="btn btn-secondary btn-xl" style="margin-top:24px;width:100%" href="/join">${esc(t("later.changed"))}</a></div>`,
		);
	return page(
		t("later.title"),
		`<h1>${esc(t("later.title"))}</h1>
<p class="lead">${esc(t("later.lead"))}</p>
<form method="post" action="/join/later" style="margin-top:20px">
<fieldset style="margin-top:0"><legend class="label">${esc(t("later.why"))} <span class="opt">${esc(t("common.optional"))}</span></legend><div class="pick">
${LATER_REASONS.map((x) => `<label><input type="checkbox" name="reason" value="${x}"><span>${esc(t(`later.r.${x}`))}</span></label>`).join("")}</div></fieldset>
<div class="field"><label class="label" for="phone">${esc(t("later.phone"))} <span class="opt">${esc(t("common.optional"))}</span></label>
<input class="input" id="phone" name="phone" type="tel" inputmode="tel" maxlength="20" dir="ltr" placeholder="05X XXX XXXX"></div>
<div class="cta-bar"><button class="btn btn-primary btn-xl">${esc(t("later.send"))}</button></div>
</form>`,
	);
}

export { LATER_REASONS };
