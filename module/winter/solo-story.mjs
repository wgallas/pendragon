/**
 * Récit des scénarios en solo : une question après chaque résultat marquant (activité testée,
 * saison perdue dans les bois, épisode de folie, pèlerinage), la réponse du joueur, et la section
 * « solo » de la chronique de l'hiver. Les questions se déduisent des résultats déjà gardés :
 * rien n'est tiré au hasard, et un hiver commencé avant cette version reçoit aussi ses questions.
 */
import { writeChronicleSection, esc, answerHtml } from "./chronicle.mjs";

const L = (k) => game.i18n.localize(k);
const F = (k, d) => game.i18n.format(k, d);
const Q = "PDVF.Story.Solo";

/** Ton d'une activité : bon (plus de critiques que d'échecs critiques), mauvais, ou ordinaire. */
export function activityTone(act) {
  const out = (act.results ?? []).map(r => r.outcome);
  if (act.special === "illness") {
    const o = out[0];
    return o === "fumble" ? "bad" : (o === "critical" || o === "success") ? "good" : "plain";
  }
  const crit = out.filter(o => o === "critical").length;
  const fum = out.filter(o => o === "fumble").length;
  return crit > fum ? "good" : fum > crit ? "bad" : "plain";
}

/** Question posée après une activité testée (rien pour la fausse alerte). */
export function activityQuestion(act) {
  if (!act?.tested || act.type === "falseAlarm") return "";
  return L(`${Q}.Act.${act.type}.${activityTone(act)}`);
}

export function seasonQuestion(season) {
  return season?.id ? L(`${Q}.Lost.${season.id}`) : "";
}

export function madnessQuestion(run) {
  return run?.extra?.roll ? L(`${Q}.Madness.${run.extra.roll}`) : "";
}

export function pilgrimageQuestion(run, siteName) {
  const o = run?.extra?.devotion;
  return o ? F(`${Q}.Pilgrim.${o}`, { site: siteName || L(`${Q}.ThePlace`) }) : "";
}

/** Range une réponse : cible « act:<id> », « season:<n> » ou « run ». */
export function setSoloAnswer(state, runId, target, value) {
  const run = state.solo?.runs?.find(r => r.id === runId);
  if (!run) return state;
  const [kind, id] = String(target ?? "run").split(":");
  if (kind === "act") { const a = run.activities.find(x => x.id === id); if (a) a.answer = value; }
  else if (kind === "season") { const s = run.extra?.seasons?.[Number(id)]; if (s) s.answer = value; }
  else { run.extra ??= {}; run.extra.answer = value; }
  return state;
}

/** Y a-t-il quelque chose à raconter ? */
export function hasSoloStory(state) {
  return (state.solo?.runs ?? []).some(r => r.activities.some(a => a.tested) || r.extra?.seasons?.length || r.extra?.devotion || r.kind === "madness");
}

function qa(q, answer) {
  return q ? `<p><em>${esc(q)}</em></p>${answerHtml(answer)}` : "";
}

/**
 * Section « solo » de la chronique.
 * @param {object} info  { title(kind), activityTitle(act), siteName(run), madnessText(run), lostText(id), outcome(o), extra(run) }
 */
export function soloSectionHtml(state, info) {
  const runs = (state.solo?.runs ?? []).filter(r => r.activities.some(a => a.tested) || r.extra?.seasons?.length || r.extra?.devotion || r.kind === "madness");
  if (!runs.length) return "";
  const parts = [`<h2>${esc(L(`${Q}.Title`))}</h2>`];
  for (const run of runs) {
    parts.push(`<h3>${esc(info.title(run))}</h3>`);
    if (run.reason) parts.push(`<p class="pdvf-chronicle-why">${esc(F(`${Q}.Why`, { reason: L(`PDVF.Solo.Reason.${run.reason}`) }))}</p>`);
    if (run.kind === "madness") parts.push(`<p>${esc(info.madnessText(run))}</p>${qa(madnessQuestion(run), run.extra.answer)}`);
    for (const act of run.activities) {
      if (!act.tested) continue;
      const res = (act.results ?? []).map(r => `${r.label} : ${info.outcome(r.outcome)}`).join(" · ");
      const extra = info.extra(act);
      parts.push(`<p><strong>${esc(info.activityTitle(act))}</strong>${res ? ` — ${esc(res)}` : ""}${extra ? `. ${esc(extra)}` : ""}</p>`);
      parts.push(qa(activityQuestion(act), act.answer));
    }
    (run.extra?.seasons ?? []).forEach((s, i) => {
      parts.push(`<p><strong>${esc(F("PDVF.Solo.SeasonTitle", { season: s.season }))}</strong> — ${esc(info.lostText(s.id))}</p>`);
      parts.push(qa(seasonQuestion(s), s.answer));
    });
    if (run.kind === "lost" && run.done) parts.push(`<p>${esc(info.lostStatus(run))}</p>`);
    if (run.kind === "pilgrimage" && run.extra?.devotion) {
      const site = info.siteName(run);
      const bits = [site];
      if (run.extra.motive) bits.push(L(`PDVF.Solo.Motive.${run.extra.motive}`));
      bits.push(`${L("PDVF.Solo.Devotion")} : ${info.outcome(run.extra.devotion)}`);
      parts.push(`<p>${esc(bits.filter(Boolean).join(" · "))}</p>`);
      if (run.extra.chosen?.length) parts.push(`<p>${esc(run.extra.chosen.map(m => L(`PDVF.Solo.Miracle.${m}`)).join(" ; "))}</p>`);
      parts.push(qa(pilgrimageQuestion(run, site), run.extra.answer));
    }
  }
  return parts.join("");
}

export async function writeSoloChronicle(actor, state, info) {
  const html = soloSectionHtml(state, info);
  if (!html) return state;
  await writeChronicleSection(actor, state.year, "solo", html);
  state.solo.chronicled = true;
  return state;
}
