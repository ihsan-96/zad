/**
 * Tester feedback: a short form anyone can fill after trying Zad, stored in D1 and shown in the operator console.
 * It is the record behind "who tested it and what we learned" in the hackathon milestones.
 */
import { db, logEvent } from "./db.ts";
import { lang, t } from "./i18n.ts";
import { appFrame } from "./appFrame.ts";
import { alert, badge, empty, esc, icon, when } from "./ui.ts";

/** Feedback screens use the app frame: a back button and the page title in the app bar. */
const fbFrame = (pageTitle: string, body: string, _o?: { description?: string }) =>
	appFrame(pageTitle, body.replace('<main class="page page-narrow">', "<div>").replace(/<\/main>(?![\s\S]*<\/main>)/, "</div>"), {
		area: "visitor",
		back: "/",
		title: esc(t("fb.link")),
		description: _o?.description,
	});

const ROLES = ["visitor", "seller", "family", "other"] as const;
const TRIED = ["search", "spot", "order", "seller_chat", "whatsapp"] as const;
const WOULD = ["yes", "maybe", "no"] as const;

const radio = (name: string, value: string, label: string, checked = false, required = false) =>
	`<label class="opt-card"><input type="radio" name="${name}" value="${esc(value)}"${checked ? " checked" : ""}${required ? " required" : ""}><span>${esc(label)}</span></label>`;

export function feedbackPage(as: string | null, done = false, error = "") {
	if (done)
		return fbFrame(
			`${t("fb.thanksTitle")} · Zad`,
			`<main class="page page-narrow"><div class="panel"><div class="panel-body stack" style="--gap:12px;text-align:center;padding:40px 24px">
<div style="color:var(--success)">${icon("checkCircle", 40)}</div>
<h1>${esc(t("fb.thanksTitle"))}</h1><p class="muted">${esc(t("fb.thanksBody"))}</p>
<div class="cluster" style="justify-content:center;margin-top:8px"><a class="btn btn-secondary" href="/">${icon("search")}${esc(t("fb.backSite"))}</a></div>
</div></div></main>`,
		);
	const role = ROLES.includes(as as never) ? as : null;
	return fbFrame(
		`${t("fb.title")} · Zad`,
		`<main class="page page-narrow">
<div class="page-head"><div><div class="eyebrow">Zad · Tatweer 2026</div><h1 style="margin-top:4px">${esc(t("fb.title"))}</h1><p class="muted">${esc(t("fb.lead"))}</p></div></div>
${error ? `<div style="margin-bottom:16px">${alert(esc(error), "danger")}</div>` : ""}
<form class="panel" method="post" action="/feedback">
<input type="text" name="website" class="hidden" tabindex="-1" autocomplete="off" aria-hidden="true">
<div class="panel-body stack" style="--gap:22px">

<fieldset><legend class="label">${esc(t("fb.role"))}</legend><div class="opt-grid">
${ROLES.map((r) => radio("role", r, t(`fb.role.${r}`), r === role, true)).join("")}</div></fieldset>

<div class="field"><label class="label" for="about">${esc(t("fb.about"))} <span class="opt">${esc(t("common.optional"))}</span></label>
<input class="input" id="about" name="about" maxlength="120" dir="auto" placeholder="${esc(t("fb.aboutPh"))}"></div>

<fieldset><legend class="label">${esc(t("fb.tried"))}</legend><div class="opt-grid">
${TRIED.map((x) => `<label class="opt-card"><input type="checkbox" name="tried" value="${x}"><span>${esc(t(`fb.tried.${x}`))}</span></label>`).join("")}</div></fieldset>

<fieldset><legend class="label">${esc(t("fb.easy"))}</legend>
<div class="opt-grid five">${[1, 2, 3, 4, 5].map((n) => radio("easy", String(n), String(n), false, true)).join("")}</div>
<div class="between xs faint" style="margin-top:6px"><span>${esc(t("fb.easy1"))}</span><span>${esc(t("fb.easy5"))}</span></div></fieldset>

<fieldset><legend class="label">${esc(t("fb.would"))}</legend><div class="opt-grid">
${WOULD.map((w) => radio("would_use", w, t(`fb.would.${w}`), false, true)).join("")}</div></fieldset>

<div class="field"><label class="label" for="worked">${esc(t("fb.worked"))}</label><textarea class="textarea" id="worked" name="worked" rows="3" maxlength="1500" dir="auto"></textarea></div>
<div class="field"><label class="label" for="confusing">${esc(t("fb.confusing"))}</label><textarea class="textarea" id="confusing" name="confusing" rows="3" maxlength="1500" dir="auto"></textarea></div>
<div class="field"><label class="label" for="missing">${esc(t("fb.missing"))} <span class="opt">${esc(t("common.optional"))}</span></label><textarea class="textarea" id="missing" name="missing" rows="2" maxlength="1500" dir="auto"></textarea></div>
<div class="field"><label class="label" for="contact">${esc(t("fb.contact"))} <span class="opt">${esc(t("common.optional"))}</span></label><input class="input" id="contact" name="contact" maxlength="120" dir="auto"><div class="hint">${esc(t("fb.contactHint"))}</div></div>

<label class="check"><input type="checkbox" name="quote_ok" value="1" checked><span>${esc(t("fb.quote"))}</span></label>
</div>
<div class="panel-foot"><button class="btn btn-primary btn-lg">${icon("send", 16)}${esc(t("fb.send"))}</button></div>
</form>
</main>
<style>
fieldset{border:0;margin:0;padding:0;min-width:0}
.opt-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:8px}
.opt-grid.five{grid-template-columns:repeat(5,1fr)}
.opt-card{display:flex;align-items:center;gap:10px;min-height:42px;padding:8px 12px;border:1px solid var(--border-strong);border-radius:var(--r-sm);background:var(--surface);cursor:pointer;font-size:14px;transition:border-color .12s,background .12s}
.opt-grid.five .opt-card{justify-content:center}
.opt-card:hover{background:var(--subtle)}
.opt-card input{accent-color:var(--brand);margin:0;flex:none}
.opt-grid.five .opt-card input{position:absolute;opacity:0;pointer-events:none}
.opt-card:has(input:checked){border-color:var(--brand);background:var(--brand-soft)}
.opt-card:has(input:focus-visible){box-shadow:var(--focus)}
.between{display:flex;justify-content:space-between;gap:12px}
</style>`,
		{ description: t("fb.lead") },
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
	const r = await db()
		.prepare(
			"INSERT INTO feedback (role, about, tried, easy, would_use, worked, confusing, missing, contact, quote_ok, lang) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id",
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
${block(esc(t("fb.worked")), f.worked)}${block(esc(t("fb.confusing")), f.confusing)}${block(esc(t("fb.missing")), f.missing)}${f.contact ? block(esc(t("fb.contact")), f.contact) : ""}
</div>`;
				})
				.join("")
		: empty("message", esc(t("con.noFeedback")))
}
</section>`;
}
