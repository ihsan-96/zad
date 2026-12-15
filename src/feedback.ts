/**
 * Tester feedback: a short form anyone can fill after trying Zad, stored in D1 and shown in the operator console.
 * It is the record behind "who tested it and what we learned" in the hackathon milestones.
 */
import { db, logEvent } from "./db.ts";
import { lang, t } from "./i18n.ts";
import { appFrame } from "./appFrame.ts";
import { alert, badge, empty, esc, icon, when } from "./ui.ts";

const ROLES = ["seller", "visitor", "family", "other"] as const;
const SELLER_TRIED = ["signup", "add_photo", "add_voice", "add_type", "orders", "qr"] as const;
const VISITOR_TRIED = ["search", "save", "order", "spot"] as const;
const TRIED = [...SELLER_TRIED, ...VISITOR_TRIED, "seller_chat", "whatsapp"] as const;
const WOULD = ["yes", "maybe", "no"] as const;
const EXP = ["none", "first", "few", "many"] as const;
const REACH = ["whatsapp", "instagram", "calls", "shop", "none"] as const;
const ROLE_ICON: Record<string, string> = { seller: "store", visitor: "user", family: "users", other: "message" };

const CSS = `<style>
.progress{display:flex;align-items:center;gap:10px;font-size:13px;color:var(--text-3);margin:4px 2px 14px}
.progress .bar{flex:1;height:4px;border-radius:2px;background:var(--border);overflow:hidden}
.progress .bar i{display:block;height:100%;background:var(--brand);transition:width .25s}
.fq h1{font-size:22px;line-height:1.35}
.fq .lead{margin-top:4px}
.fq fieldset{border:0;padding:0;margin:24px 0 0;min-width:0}
.fq .q{display:block;width:100%;font-weight:600;font-size:16px;line-height:1.45;margin:0 0 10px;padding:0}
.fq .roles{display:grid;gap:10px;margin-top:20px}
.roles label{position:relative;display:block}
.roles input{position:absolute;opacity:0;pointer-events:none}
.roles .rc{display:flex;align-items:center;gap:14px;padding:14px 16px;border:1px solid var(--border-strong);border-radius:16px;background:var(--surface);cursor:pointer}
.roles .ic{flex:none;width:44px;height:44px;border-radius:12px;background:var(--subtle);color:var(--text-2);display:grid;place-items:center}
.roles b{display:block;font-size:16px}
.roles small{display:block;color:var(--text-3);font-size:13.5px;margin-top:2px;line-height:1.45}
.roles input:checked+.rc{border-color:var(--brand);background:var(--brand-soft)}
.roles input:checked+.rc .ic{background:var(--brand);color:#fff}
.roles input:focus-visible+.rc{box-shadow:var(--focus)}
.pick{display:flex;flex-wrap:wrap;gap:8px}
.pick label{position:relative}
.pick input{position:absolute;opacity:0;pointer-events:none}
.pick span{display:inline-flex;align-items:center;min-height:44px;padding:0 16px;border-radius:99px;border:1px solid var(--border-strong);background:var(--surface);font-size:15px;cursor:pointer;user-select:none}
.pick input:checked+span{border-color:var(--brand);background:var(--brand-soft);color:var(--brand);font-weight:600}
.pick input:focus-visible+span{box-shadow:var(--focus)}
.scale{display:grid;grid-template-columns:repeat(5,1fr);gap:8px}
.scale label{position:relative}
.scale input{position:absolute;opacity:0;pointer-events:none}
.scale span{display:grid;place-items:center;height:54px;border-radius:14px;border:1px solid var(--border-strong);background:var(--surface);font-size:19px;font-weight:600;cursor:pointer}
.scale input:checked+span{border-color:var(--brand);background:var(--brand);color:#fff}
.scale input:focus-visible+span{box-shadow:var(--focus)}
.ends{display:flex;justify-content:space-between;font-size:12.5px;color:var(--text-3);margin-top:6px}
.fq .f{margin-top:16px}
.fq .f:first-child{margin-top:0}
.fq .check{margin-top:18px}
html.js .fq [data-step]{display:none}
html.js .fq [data-step].on{display:block}
html.js .fq .tried-opt{display:none}
html.js .fq .tried-opt.on{display:inline-block}
</style>`;

const fbFrame = (pageTitle: string, body: string, o: { bottom?: string; strings?: string[]; description?: string } = {}) =>
	appFrame(pageTitle, CSS + body, { area: "visitor", back: "/", title: esc(t("fb.link")), bottom: o.bottom, strings: o.strings, description: o.description });

const choice = (type: "radio" | "checkbox", name: string, value: string, label: string, checked = false, cls = "") =>
	`<label${cls ? ` class="${cls}"` : ""}><input type="${type}" name="${name}" value="${esc(value)}"${checked ? " checked" : ""}><span>${esc(label)}</span></label>`;

const head = (n: number, title: string, lead = "") =>
	`<div class="progress"><span class="pn">${esc(t("fb.step", { n, of: 5 }))}</span><span class="bar"><i style="width:${n * 20}%"></i></span></div>
<h1>${esc(title)}</h1>${lead ? `<p class="muted lead">${esc(lead)}</p>` : ""}`;

/** One question per screen, like the sign-up flow. Sellers get two extra questions about how they sell today. */
export function feedbackPage(as: string | null, done = false, error = "") {
	if (done)
		return fbFrame(
			`${t("fb.thanksTitle")} · Zad`,
			`<div style="text-align:center;padding-top:48px"><div style="color:var(--success)">${icon("checkCircle", 52)}</div>
<h1 style="margin-top:14px;font-size:24px">${esc(t("fb.thanksTitle"))}</h1><p class="muted" style="margin-top:8px">${esc(t("fb.thanksBody"))}</p></div>`,
			{ bottom: `<a class="btn btn-secondary" href="/">${esc(t("fb.backSite"))}</a>` },
		);
	const role = ROLES.includes(as as never) ? as : null;
	return fbFrame(
		`${t("fb.title")} · Zad`,
		`<script>document.documentElement.classList.add('js')</script>
<form method="post" action="/feedback${lang() === "en" ? "" : `?lang=${lang()}`}" id="f" class="fq" novalidate>
<input type="text" name="website" class="hidden" tabindex="-1" autocomplete="off" aria-hidden="true">
${error ? `<div style="margin-bottom:12px">${alert(esc(error), "danger")}</div>` : ""}

<section data-step="1">${head(1, t("fb.whoTitle"), t("fb.lead"))}
<fieldset class="roles"><legend class="sr">${esc(t("fb.whoTitle"))}</legend>
${ROLES.map((r) => `<label><input type="radio" name="role" value="${r}"${r === role ? " checked" : ""}><span class="rc"><span class="ic">${icon(ROLE_ICON[r], 22)}</span><span><b>${esc(t(`fb.role.${r}`))}</b>${r === "other" ? "" : `<small>${esc(t(`fb.role.${r}Sub`))}</small>`}</span></span></label>`).join("")}
</fieldset></section>

<section data-step="2">${head(2, t("fb.tried"), t("fb.triedSub"))}
<div class="pick" style="margin-top:16px">
${SELLER_TRIED.map((x) => choice("checkbox", "tried", x, t(`fb.tried.${x}`), false, "tried-opt for-seller")).join("")}
${VISITOR_TRIED.map((x) => choice("checkbox", "tried", x, t(`fb.tried.${x}`), false, "tried-opt for-visitor")).join("")}
</div></section>

<section data-step="3">${head(3, t("fb.easyQ"))}
<fieldset style="margin-top:16px"><legend class="sr">${esc(t("fb.easyQ"))}</legend><div class="scale">${[1, 2, 3, 4, 5].map((n) => choice("radio", "easy", String(n), String(n))).join("")}</div>
<div class="ends"><span>${esc(t("fb.easy1"))}</span><span>${esc(t("fb.easy5"))}</span></div></fieldset>
<fieldset><legend class="q" data-would>${esc(t("fb.would"))}</legend><div class="pick">${WOULD.map((w) => choice("radio", "would_use", w, t(`fb.would.${w}`))).join("")}</div></fieldset>
</section>

<section data-step="4" data-seller>${head(4, t("fb.expTitle"))}
<fieldset><legend class="q">${esc(t("fb.exp"))}</legend><div class="pick">${EXP.map((x) => choice("radio", "exp", x, t(`fb.exp.${x}`))).join("")}</div></fieldset>
<fieldset><legend class="q">${esc(t("fb.reach"))} <span class="opt">${esc(t("common.optional"))}</span></legend><div class="pick">${REACH.map((x) => choice("checkbox", "reach", x, t(`fb.reach.${x}`))).join("")}</div></fieldset>
</section>

<section data-step="5">${head(5, t("fb.wordsTitle"), t("fb.wordsLead"))}
<div class="card" style="margin-top:16px">
<div class="f"><label class="label" for="worked">${esc(t("fb.worked"))}</label><textarea class="textarea" id="worked" name="worked" rows="3" maxlength="1500" dir="auto"></textarea></div>
<div class="f"><label class="label" for="confusing">${esc(t("fb.confusing"))}</label><textarea class="textarea" id="confusing" name="confusing" rows="3" maxlength="1500" dir="auto"></textarea></div>
<div class="f"><label class="label" for="missing">${esc(t("fb.missing"))}</label><textarea class="textarea" id="missing" name="missing" rows="2" maxlength="1500" dir="auto"></textarea></div>
<div class="f"><label class="label" for="about">${esc(t("fb.about"))} <span class="opt">${esc(t("common.optional"))}</span></label><input class="input" id="about" name="about" maxlength="120" dir="auto" placeholder="${esc(t("fb.aboutPh"))}"></div>
<div class="f"><label class="label" for="contact">${esc(t("fb.contact"))} <span class="opt">${esc(t("common.optional"))}</span></label><input class="input" id="contact" name="contact" maxlength="120" dir="auto"><div class="hint">${esc(t("fb.contactHint"))}</div></div>
<label class="check"><input type="checkbox" name="quote_ok" value="1" checked><span>${esc(t("fb.quote"))}</span></label>
</div></section>
</form>
<script>
(()=>{
const f=document.getElementById('f'),btn=document.getElementById('next'),secs=[...f.querySelectorAll('[data-step]')];let i=0;
const role=()=>(f.querySelector('input[name=role]:checked')||{}).value||'';
const seller=()=>role()==='seller'||role()==='family';
const flow=()=>secs.filter(s=>!s.hasAttribute('data-seller')||seller());
function show(){const fl=flow(),n=fl.length;secs.forEach(s=>s.classList.toggle('on',s===fl[i]));
fl.forEach((s,k)=>{s.querySelector('.pn').textContent=tr('fb.step').replace('{n}',k+1).replace('{of}',n);s.querySelector('.bar i').style.width=((k+1)/n*100)+'%'});
const r=role();f.querySelectorAll('.tried-opt').forEach(o=>o.classList.toggle('on',r==='other'||o.classList.contains(seller()?'for-seller':'for-visitor')));
f.querySelector('[data-would]').textContent=tr(seller()?'fb.wouldSeller':'fb.would');
btn.querySelector('.t').textContent=tr(i===n-1?'fb.send':'v.continue');btn.classList.toggle('hidden',i===0&&!r);window.scrollTo(0,0)}
const need=(name)=>{if(f.querySelector('input[name='+name+']:checked'))return true;toast(tr('fb.pickOne'));return false};
function next(){const cur=flow()[i].dataset.step;
if(cur==='1'&&!need('role'))return;if(cur==='3'&&!(need('easy')&&need('would_use')))return;
if(i===flow().length-1){busy(btn,true);f.submit();return}i++;show()}
f.addEventListener('change',e=>{if(e.target.name==='role'){show();setTimeout(next,220)}});
btn.onclick=next;
document.querySelector('[data-back]').addEventListener('click',e=>{if(i>0){e.preventDefault();e.stopImmediatePropagation();i--;show()}},true);
${role ? "i=1;" : ""}show();
})();
</script>`,
		{
			bottom: `<button type="button" class="btn btn-primary" id="next"><span class="spin"></span><span class="t">${esc(t("v.continue"))}</span></button>`,
			strings: ["fb.step", "fb.send", "v.continue", "fb.would", "fb.wouldSeller", "fb.pickOne"],
			description: t("fb.lead"),
		},
	);
}

const clip = (v: unknown, n: number) => String(v ?? "").trim().slice(0, n) || null;

/** Saves one response. Returns an error message for the reader, or null when saved. */
export async function saveFeedback(fd: FormData): Promise<string | null> {
	if (String(fd.get("website") ?? "")) return null; // bots fill the hidden field; pretend it worked
	const role = String(fd.get("role") ?? "");
	const easy = Number(fd.get("easy"));
	const would = String(fd.get("would_use") ?? "");
	if (!ROLES.includes(role as never) || !(easy >= 1 && easy <= 5) || !WOULD.includes(would as never)) return t("fb.err");
	const tried = fd.getAll("tried").map(String).filter((x) => TRIED.includes(x as never));
	const exp = String(fd.get("exp") ?? "");
	const reach = fd.getAll("reach").map(String).filter((x) => REACH.includes(x as never));
	const r = await db()
		.prepare(
			"INSERT INTO feedback (role, about, tried, easy, would_use, worked, confusing, missing, contact, quote_ok, lang, exp, reach) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id",
		)
		.bind(
			role,
			clip(fd.get("about"), 120),
			JSON.stringify(tried),
			easy,
			would,
			clip(fd.get("worked"), 1500),
			clip(fd.get("confusing"), 1500),
			clip(fd.get("missing"), 1500),
			clip(fd.get("contact"), 120),
			fd.get("quote_ok") ? 1 : 0,
			lang(),
			EXP.includes(exp as never) ? exp : null,
			reach.length ? JSON.stringify(reach) : null,
		)
		.first<{ id: number }>();
	await logEvent("feedback", { id: r?.id, role, easy, would });
	return null;
}

export interface FeedbackRow {
	id: number;
	role: string;
	about: string | null;
	tried: string;
	easy: number;
	would_use: string;
	worked: string | null;
	confusing: string | null;
	missing: string | null;
	contact: string | null;
	quote_ok: number;
	lang: string;
	exp: string | null;
	reach: string | null;
	created_at: string;
}

export async function recentFeedback(limit = 50) {
	return (await db().prepare("SELECT * FROM feedback ORDER BY id DESC LIMIT ?").bind(limit).all<FeedbackRow>()).results;
}

/** Console panel: every response, newest first. English labels: the console is read by the Zad team. */
export function feedbackPanel(rows: FeedbackRow[], key: string) {
	const k = encodeURIComponent(key);
	const tone = (w: string) => (w === "yes" ? "success" : w === "maybe" ? "warning" : "danger");
	const block = (label: string, v: string | null) =>
		v ? `<div style="margin-top:8px"><div class="xs faint">${label}</div><div class="small" dir="auto" style="white-space:pre-wrap">${esc(v)}</div></div>` : "";
	return `<section class="panel" style="margin-top:24px">
<div class="panel-head"><div><h2>${esc(t("con.feedback"))}<span class="count">${rows.length}</span></h2><p>${esc(t("con.feedbackSub"))}</p></div>
<div class="cluster"><a class="btn btn-secondary btn-sm" href="/feedback" target="_blank" rel="noopener">${icon("external", 14)}${esc(t("con.feedbackForm"))}</a><a class="btn btn-secondary btn-sm" href="/seller/console/feedback.json?key=${k}">${icon("copy", 14)}JSON</a></div></div>
${
	rows.length
		? rows
				.map((f) => {
					const tried = (JSON.parse(f.tried || "[]") as string[]).map((x) => t(`fb.tried.${x}`)).join(", ");
					return `<div style="padding:14px 20px;border-top:1px solid var(--border)">
<div class="between xs faint"><span class="cluster" style="gap:6px">${badge(esc(t(`fb.role.${f.role}`)), "info")}${badge(`${f.easy}/5`, f.easy >= 4 ? "success" : f.easy >= 3 ? "warning" : "danger")}${badge(esc(t(`fb.would.${f.would_use}`)), tone(f.would_use))}${f.quote_ok ? "" : badge("no quote", "neutral")}</span><span>#${f.id} · ${when(f.created_at)} · ${esc(f.lang)}</span></div>
${f.about ? `<div class="small" style="margin-top:6px;font-weight:500" dir="auto">${esc(f.about)}</div>` : ""}
${tried ? `<div class="xs muted" style="margin-top:4px">${esc(tried)}</div>` : ""}
${f.exp ? `<div class="xs muted" style="margin-top:4px">${esc(t("fb.exp"))} ${esc(t(`fb.exp.${f.exp}`))}</div>` : ""}
${f.reach ? `<div class="xs muted" style="margin-top:4px">${esc(t("fb.reach"))} ${esc((JSON.parse(f.reach) as string[]).map((x) => t(`fb.reach.${x}`)).join(", "))}</div>` : ""}
${block(esc(t("fb.worked")), f.worked)}${block(esc(t("fb.confusing")), f.confusing)}${block(esc(t("fb.missing")), f.missing)}${f.contact ? block(esc(t("fb.contact")), f.contact) : ""}
</div>`;
				})
				.join("")
		: empty("message", esc(t("con.noFeedback")))
}
</section>`;
}
