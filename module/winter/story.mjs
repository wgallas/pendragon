/**
 * Récit de l'hiver hors des terres : l'événement personnel (et, plus tard, les scénarios en solo)
 * écrivent leur section dans la chronique de l'hiver (voir chronicle.mjs).
 */
import { winterEvent } from "./events.mjs";
import { writeChronicleSection, esc, answerHtml } from "./chronicle.mjs";
import * as E from "./engine.mjs";

const L = (k) => game.i18n.localize(k);
const F = (k, d) => game.i18n.format(k, d);

/** La question posée après le résultat de l'événement (texte de la table). */
export function eventQuestion(state) {
  return E.eventOutcome(state.event)?.q ?? "";
}

/** Section « L'événement de l'hiver » de la chronique. */
export function eventSectionHtml(actor, state) {
  const e = state.event;
  if (!e?.outcome) return "";
  const ev = winterEvent(e.roll);
  const out = E.eventOutcome(e);
  const tested = actor.getRollable(E.resolveKey(actor, e.key))?.label ?? "";
  const parts = [`<h2>${esc(L("PDVF.Story.EventTitle"))}</h2>`];
  const head = [esc(ev ? L(`PDVF.Winter.Event.${ev.roll}`) : ""), esc(F("PDVF.Story.EventTest", { label: tested, outcome: L(`PDVF.Outcome.${e.outcome}`) }))];
  if (e.opposite) head.push(esc(`${e.opposite.label} : ${L(`PDVF.Outcome.${e.opposite.outcome}`)}`));
  parts.push(`<p><strong>${head.shift()}</strong> — ${head.join(" · ")}</p>`);
  if (out?.text && e.active !== false) parts.push(`<p>${esc(out.text)}</p>`);
  const results = (e.applied ?? []).map(i => e.results?.[i]).filter(Boolean);
  if (results.length) parts.push(`<p>${esc(results.join(" ; "))}</p>`);
  if (out?.q) parts.push(`<p><em>${esc(out.q)}</em></p>${answerHtml(e.answer)}`);
  return parts.join("");
}

/** Inscrit (ou réinscrit) l'événement dans la chronique de l'hiver. */
export async function writeEventChronicle(actor, state) {
  const html = eventSectionHtml(actor, state);
  if (!html) return state;
  await writeChronicleSection(actor, state.year, "event", html);
  state.event.chronicled = true;
  return state;
}
