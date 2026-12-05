/**
 * Cour d'hiver : le moment commun de l'hiver, avant l'économie. Le MJ tient la cour (objet « Cour ») ;
 * chaque joueur y porte ses affaires depuis l'assistant d'hiver (état d'hiver du chevalier,
 * `state.court.requests`) ; le MJ les juge sur la fiche de la cour ; le résultat revient au chevalier
 * (drapeau `courtResults`, lu par l'assistant, l'économie et la chronique).
 * Cour royale : le roi tient la cour, les chevaliers y suivent leur seigneur ; une affaire s'adresse
 * au seigneur ou au roi.
 */
import { PDVF, SYSTEM_ID } from "../config.mjs";
import { COURT, aidAmount, favorHonorLoss, giveLordGlory, dowryFavor, knightingGlory } from "./court-tables.mjs";
import * as E from "./engine.mjs";
import { domainsOf, liegeChainOf, setHolder, addFavor, suzerainName } from "../documents/domains.mjs";
import { resolveFollowers, removeFollower, convertNpcToKnight } from "../documents/followers.mjs";
import * as Money from "./money.mjs";
import * as V from "../rules/peasants.mjs";
import { shiftAttitude } from "../rules/peasants.mjs";
import { perform as feastPerform } from "../feast/engine.mjs";
import { writeChronicleSection, esc, answerHtml } from "./chronicle.mjs";

const L = (k) => game.i18n.localize(k);
const F = (k, d) => game.i18n.format(k, d);
export const RESULTS_FLAG = "courtResults";

/* -------------------------------------------- */
/*  Lecture                                      */
/* -------------------------------------------- */

export function courtsOf(year) {
  return (game.items?.filter(i => i.type === "cour" && (!year || Number(i.system.year) === Number(year))) ?? []);
}

/** La cour où le chevalier est convoqué cette année (la dernière créée s'il y en a plusieurs). */
export function courtFor(actor, year) {
  return courtsOf(year).filter(c => c.system.attendees.some(a => a.uuid === actor.uuid)).at(-1) ?? null;
}

/** Ce que la cour a décidé pour le chevalier (drapeau), pour l'année donnée. */
export function resultsOf(actor, year) {
  const r = actor?.getFlag?.(SYSTEM_ID, RESULTS_FLAG);
  return r && Number(r.year) === Number(year) ? r : null;
}

/** Nom du seigneur à qui l'on s'adresse : le sien, ou le roi à une cour royale. */
export function lordName(actor, court = null, to = "lord") {
  const s = court?.system;
  if (s?.royal && to === "king") return s.hostName || L("PDVF.WinterCourt.TheKing");
  const own = actor.system.biography?.lord || (domainsOf(actor)[0] ? suzerainName(domainsOf(actor)[0]) : "");
  return own || (!s?.royal ? s?.hostName : "") || L("PDVF.Domain.TheLord");
}

function hostActor(court) {
  return court.system.host ? fromUuidSync(court.system.host) : null;
}

/** Demandes des joueurs (état d'hiver) et affaires du MJ, par chevalier. */
export function affairsOf(court, actor) {
  const s = court.system;
  const judged = s.affairs.filter(a => a.knight === actor.uuid);
  const requests = (E.getState(actor, Number(s.year)).court?.requests ?? [])
    .filter(r => !judged.some(a => a.id === r.id))
    .map(r => ({ ...r, knight: actor.uuid, source: "player", status: "pending", outcome: "", lines: [] }));
  return [...judged, ...requests];
}

/* -------------------------------------------- */
/*  Côté joueur : porter une affaire             */
/* -------------------------------------------- */

export function courtState(state) {
  state.court ??= { requests: [], answers: {}, newsAnswer: "", chronicled: false };
  state.court.requests ??= [];
  state.court.answers ??= {};
  return state.court;
}

export function addRequest(state, { kind, to = "lord", plea = "", params = {} }) {
  if (!COURT.kinds[kind]?.player) return state;
  courtState(state).requests.push({ id: foundry.utils.randomID(), kind, to: to === "king" ? "king" : "lord", plea: String(plea).slice(0, 2000), params });
  state.court.chronicled = false;
  return state;
}

export function removeRequest(state, id, results) {
  if (results?.affairs?.some(a => a.id === id && a.status === "done")) return state;
  const c = courtState(state);
  c.requests = c.requests.filter(r => r.id !== id);
  return state;
}

/** Choix proposés au joueur pour une affaire (faveurs dues, domaines, écuyers, captifs, voisins…). */
export function requestChoices(actor) {
  const s = actor.system;
  const favors = (s.favors ?? []).map((f, i) => ({ f, i })).filter(({ f }) => f.direction === "due" && !f.settled)
    .map(({ f, i }) => ({ value: String(i), label: `F${f.value} — ${f.who || "?"}${f.reason ? ` (${f.reason})` : ""}` }));
  const domains = domainsOf(actor).map(d => ({ value: d.uuid, label: d.name }));
  const squires = resolveFollowers(actor).filter(f => f.actor?.type === "pnj" && f.actor.system.category === "squire")
    .map(f => ({ value: f.uuid, label: f.actor.name }));
  const captives = (actor.getFlag(SYSTEM_ID, "ransoms") ?? []).filter(x => x.status === "pending").map(x => ({ value: x.id, label: x.name }));
  const neighbors = domainsOf(actor).flatMap(d => (d.system.neighbors ?? []).map((n, i) => ({ value: `${d.uuid}#${i}`, label: `${n.name}${n.holding ? ` (${n.holding})` : ""}` })));
  const offices = PDVF.offices.list.filter(o => o.group !== "family").map(o => ({ value: o.id, label: L(`PDVF.Office.${o.id}`) }));
  return { favors, domains, squires, captives, neighbors, offices };
}

/* -------------------------------------------- */
/*  Côté MJ : convocation, jugements             */
/* -------------------------------------------- */

/** Chevaliers à convoquer : ceux des joueurs, et les vassaux du domaine de l'hôte (même lointains). */
export function summonable(court) {
  const host = court.system.hostDomain;
  return game.actors.filter(a => a.type === "chevalier" && !a.system.dates?.died).filter(a => {
    if (a.hasPlayerOwner) return true;
    if (!host) return false;
    return domainsOf(a).some(d => liegeChainOf(d).some(l => l.uuid === host));
  });
}

async function setAffairs(court, affairs) {
  await court.update({ "system.affairs": affairs });
}

export async function addAttendee(court, uuid) {
  const list = foundry.utils.deepClone(court._source.system.attendees);
  if (list.some(a => a.uuid === uuid)) return;
  list.push({ uuid, present: true, excuse: "", absence: "" });
  await court.update({ "system.attendees": list });
  const actor = fromUuidSync(uuid);
  if (actor) await mirror(court, actor);
}

export async function summonAll(court) {
  for (const a of summonable(court)) await addAttendee(court, a.uuid);
}

export async function removeAttendee(court, uuid) {
  const list = court._source.system.attendees.filter(a => a.uuid !== uuid);
  await court.update({ "system.attendees": list });
  const actor = fromUuidSync(uuid);
  if (actor && resultsOf(actor, court.system.year)?.court === court.uuid) await actor.unsetFlag(SYSTEM_ID, RESULTS_FLAG);
}

export async function setPresence(court, uuid, present, excuse = null) {
  const list = foundry.utils.deepClone(court._source.system.attendees);
  const a = list.find(x => x.uuid === uuid);
  if (!a) return;
  a.present = !!present;
  if (excuse !== null) a.excuse = String(excuse);
  if (a.present) a.absence = "";
  await court.update({ "system.attendees": list });
  const actor = fromUuidSync(uuid);
  if (actor) await mirror(court, actor);
}

/** Affaire ouverte par le MJ (offrir une épouse, une charge, un fief ; porter une querelle). */
export async function openAffair(court, { knight, kind, to = "lord", params = {} }) {
  if (!COURT.kinds[kind]?.gm || !knight) return;
  const affairs = foundry.utils.deepClone(court._source.system.affairs);
  affairs.push({ id: foundry.utils.randomID(), kind, knight, source: "gm", to, plea: "", params, status: "pending", outcome: "", lines: [] });
  await setAffairs(court, affairs);
  const actor = fromUuidSync(knight);
  if (actor) await mirror(court, actor);
}

export async function dropAffair(court, id) {
  const affairs = court._source.system.affairs.filter(a => !(a.id === id && a.status !== "done"));
  await setAffairs(court, affairs);
}

/** Le seigneur demande une aide à ses vassaux présents (selon leurs manoirs). */
export async function demandAid(court, { occasion, perManor }) {
  const occ = COURT.occasions[occasion] ? occasion : "knighting";
  const per = Math.max(0, Number(String(perManor).replace(",", ".")) || 0);
  await court.update({ "system.aidDue": { occasion: occ, perManor: per } });
  const affairs = foundry.utils.deepClone(court._source.system.affairs);
  const touched = [];
  for (const att of court.system.attendees) {
    if (!att.present) continue;
    const actor = fromUuidSync(att.uuid);
    if (!actor) continue;
    const manors = domainsOf(actor).reduce((n, d) => n + (Number(d.system.manors) || 1), 0);
    const amount = aidAmount(manors, per);
    if (!amount || affairs.some(a => a.kind === "aidDue" && a.knight === actor.uuid && a.status !== "done")) continue;
    affairs.push({ id: foundry.utils.randomID(), kind: "aidDue", knight: actor.uuid, source: "gm", to: court.system.royal ? "king" : "lord",
      plea: "", params: { occasion: occ, amount, manors }, status: "pending", outcome: "", lines: [] });
    touched.push(actor);
  }
  await setAffairs(court, affairs);
  for (const a of touched) await mirror(court, a);
  return touched.length;
}

async function sessionGlory(actor, value) {
  if (!value) return;
  await actor.update({ "system.glory.session": (Number(actor.system.glory?.session) || 0) + value });
}

async function homageDelta(actor, delta, lines) {
  const key = E.resolveKey(actor, "passion:homage");
  if (!key) return false;
  await actor.adjustPassion(key, delta);
  lines.push(F("PDVF.WinterCourt.Line.PassionDelta", { label: actor.getRollable(key)?.label ?? "", delta: delta > 0 ? `+${delta}` : `${delta}` }));
  return true;
}

async function checkAll(actor, keys, lines) {
  const done = await E.checkKeys(actor, keys.filter(k => k.startsWith("passion:") ? !!E.resolveKey(actor, k) : !!actor.getRollable(k)));
  if (done.length) lines.push(F("PDVF.WinterCourt.Line.Checked", { list: done.join(", ") }));
}

function neighborRef(ref) {
  const [uuid, i] = String(ref ?? "").split("#");
  const domain = uuid ? fromUuidSync(uuid) : null;
  const index = Number(i);
  return domain?.system?.neighbors?.[index] ? { domain, index, n: domain.system.neighbors[index] } : null;
}

async function shiftNeighbor(ref, delta, lines) {
  const nb = neighborRef(ref);
  if (!nb) return;
  const rows = foundry.utils.deepClone(nb.domain._source.system.neighbors);
  const before = rows[nb.index].attitude;
  rows[nb.index].attitude = shiftAttitude(before || "neutral", delta, PDVF.manor.attitudes);
  await nb.domain.update({ "system.neighbors": rows });
  if (rows[nb.index].attitude !== before) {
    lines.push(F("PDVF.WinterCourt.Line.Neighbor", { name: rows[nb.index].name, attitude: L(`PDVF.Manor.Attitude.${rows[nb.index].attitude}`) }));
  }
}

/**
 * Jugement d'une affaire par chaque type. Chaque fonction renvoie { outcome, lines, params? } ou null.
 * ctx : { court, affair, actor, decision, data, lord, year }
 */
const RESOLVE = {
  async aid({ decision, lord }) {
    return decision === "grant" ? { outcome: "granted", lines: [F("PDVF.WinterCourt.Line.AidGranted", { lord })] }
      : { outcome: "refused", lines: [F("PDVF.WinterCourt.Line.AidRefused", { lord })] };
  },

  async favor({ actor, affair, decision, data, lord }) {
    if (decision !== "grant") return { outcome: "refused", lines: [F("PDVF.WinterCourt.Line.FavorRefused", { lord })] };
    const p = affair.params ?? {};
    const lines = [];
    const pounds = Math.max(0, Number(String(data.pounds ?? "").replace(",", ".")) || 0);
    if (data.gift) lines.push(F("PDVF.WinterCourt.Line.Gift", { lord, gift: String(data.gift) }));
    if (pounds) { await E.addPounds(actor, pounds); lines.push(F("PDVF.WinterCourt.Line.Pounds", { pounds: String(pounds).replace(".", ",") })); }
    if (p.how === "money") {
      const loss = favorHonorLoss(p.amount);
      if (loss) { await actor.adjustPassion("honor", -loss); lines.push(F("PDVF.WinterCourt.Line.HonorLoss", { n: loss })); }
    }
    const favors = foundry.utils.deepClone(actor._source.system.favors ?? []);
    const f = favors[Number(p.favor)];
    if (f && data.settle !== false && data.settle !== "false") { f.settled = true; await actor.update({ "system.favors": favors }); lines.push(F("PDVF.WinterCourt.Line.FavorSettled", { value: f.value })); }
    return { outcome: p.how === "money" ? "money" : "gift", lines };
  },

  async marriage({ actor, affair, decision, data, lord, year }) {
    const p = affair.params ?? {};
    if (decision === "delay") return { outcome: "delayed", lines: [F("PDVF.WinterCourt.Line.MarriageDelayed", { lord })] };
    if (decision !== "grant") return { outcome: "refused", lines: [F("PDVF.WinterCourt.Line.MarriageRefused", { lord })] };
    const lines = [];
    const kind = p.kind || "bride";
    const spouse = String(data.spouse || p.name || "").trim();
    if (data.answer === "spurn" && kind !== "ward") {
      lines.push(F("PDVF.WinterCourt.Line.Spurned", { name: spouse || "?" }));
      await homageDelta(actor, -1, lines);
      return { outcome: "spurned", lines };
    }
    const cash = Math.max(0, Number(String(data.cash ?? "").replace(",", ".")) || 0);
    const land = Math.max(0, Number(String(data.land ?? "").replace(",", ".")) || 0);
    const favor = data.favor !== undefined && data.favor !== "" ? Math.max(0, Number(data.favor) || 0) : dowryFavor(land, cash);
    if (kind === "ward") lines.push(F("PDVF.WinterCourt.Line.Ward", { name: spouse || "?", lord }));
    else {
      const sp = actor.system.family?.spouse;
      if (sp?.name && sp.alive) lines.push(F("PDVF.WinterCourt.Line.AlreadyMarried", { name: sp.name }));
      else {
        await actor.update({ "system.family.spouse": { name: spouse || L("PDVF.WinterCourt.Bride"), born: null, con: 13, barren: false, alive: true } });
        lines.push(F("PDVF.WinterCourt.Line.Married", { name: spouse || L("PDVF.WinterCourt.Bride"), year }));
      }
    }
    if (cash) { await E.addPounds(actor, cash); lines.push(F("PDVF.WinterCourt.Line.DowryCash", { pounds: String(cash).replace(".", ",") })); }
    if (land) lines.push(F("PDVF.WinterCourt.Line.DowryLand", { pounds: String(land).replace(".", ",") }));
    if (favor) {
      await addFavor(actor, { direction: "owed", who: lord, value: favor, reason: F("PDVF.WinterCourt.FavorMarriage", { year }) });
      lines.push(F("PDVF.WinterCourt.Line.FavorOwed", { lord, value: favor }));
    }
    return { outcome: kind === "ward" ? "ward" : "married", lines };
  },

  async office({ actor, decision, data, lord, year, court }) {
    if (decision !== "grant") return { outcome: "refused", lines: [F("PDVF.WinterCourt.Line.OfficeRefused", { lord })] };
    const office = data.office;
    const domain = data.domain ? fromUuidSync(data.domain) : null;
    if (!domain || !PDVF.offices.list.some(o => o.id === office)) return null;
    const label = L(`PDVF.Office.${office}`);
    if (data.answer === "decline") {
      await sessionGlory(actor, COURT.refuseTitleGlory);
      return { outcome: "declined", lines: [F("PDVF.WinterCourt.Line.Declined", { what: label, glory: COURT.refuseTitleGlory })] };
    }
    const rows = foundry.utils.deepClone(domain._source.system.offices ?? []);
    rows.push({ office, uuid: actor.uuid, name: actor.name, since: year, notes: court.name });
    await domain.update({ "system.offices": rows });
    return { outcome: "appointed", lines: [F("PDVF.WinterCourt.Line.Appointed", { office: label, domain: domain.name })] };
  },

  async homage({ actor, affair, decision, data, lord }) {
    if (decision !== "grant") return { outcome: "refused", lines: [F("PDVF.WinterCourt.Line.HomageRefused", { lord })] };
    const domain = fromUuidSync(data.domain || affair.params?.domain || "");
    if (!domain) return null;
    const lines = [];
    if (data.answer === "decline") {
      await sessionGlory(actor, COURT.refuseTitleGlory);
      return { outcome: "declined", lines: [F("PDVF.WinterCourt.Line.Declined", { what: domain.name, glory: COURT.refuseTitleGlory })] };
    }
    if (domain.system.holder !== actor.uuid) {
      await setHolder(domain, actor, F("PDVF.WinterCourt.Granted", { lord }));
      lines.push(F("PDVF.WinterCourt.Line.FiefGranted", { domain: domain.name, lord }));
    }
    lines.push(F("PDVF.WinterCourt.Line.Sworn", { lord, domain: domain.name }));
    const key = E.resolveKey(actor, "passion:homage");
    if (key) { await actor.markExperience(key); lines.push(F("PDVF.WinterCourt.Line.Checked", { list: actor.getRollable(key)?.label ?? "" })); }
    else {
      const r = await new Roll(COURT.newPassion.replace(/D/g, "d")).evaluate();
      const passions = foundry.utils.deepClone(actor._source.system.passions ?? []);
      const name = F("PDVF.WinterCourt.HomagePassion", { lord });
      passions.push({ court: "fidelitas", name, value: r.total, xp: false });
      await actor.update({ "system.passions": passions });
      lines.push(F("PDVF.WinterCourt.Line.NewPassion", { name, value: r.total }));
    }
    return { outcome: "sworn", lines };
  },

  async knighting({ actor, affair, decision, lord, court }) {
    const npc = fromUuidSync(affair.params?.squire ?? "");
    if (decision !== "grant") return { outcome: "refused", lines: [F("PDVF.WinterCourt.Line.KnightingRefused", { lord, name: npc?.name ?? "?" })] };
    if (!npc) return null;
    const knight = await convertNpcToKnight(npc);
    if (!knight) return null;
    const f = resolveFollowers(actor).find(x => x.uuid === npc.uuid);
    if (f) await removeFollower(actor, f.index);
    const host = hostActor(court);
    const glory = knightingGlory(host?.system?.gloryTotal ?? 0);
    return { outcome: "knighted", lines: [F("PDVF.WinterCourt.Line.Knighted", { name: npc.name, lord, glory })] };
  },

  async ransom({ actor, affair, decision, data, lord, year }) {
    const p = affair.params ?? {};
    const pounds = Math.max(0, Number(String(data.amount ?? "").replace(",", ".")) || 0);
    if (p.captive === "own") {
      if (decision !== "grant") return { outcome: "ownRefused", lines: [F("PDVF.WinterCourt.Line.OwnRefused", { lord })] };
      return { outcome: "ownPaid", lines: [F("PDVF.WinterCourt.Line.OwnPaid", { lord, pounds: String(pounds).replace(".", ",") })], params: { ...p, paid: pounds } };
    }
    const x = (actor.getFlag(SYSTEM_ID, "ransoms") ?? []).find(y => y.id === p.captive);
    if (!x) return null;
    if (decision !== "grant") return { outcome: "kept", lines: [F("PDVF.WinterCourt.Line.CaptiveKept", { name: x.name })] };
    const payer = ["broker", "king", "captive"].includes(data.payer) ? data.payer : "broker";
    await Money.collectRansom(actor, { year }, x.id, { amount: pounds, payer });
    const after = (actor.getFlag(SYSTEM_ID, "ransoms") ?? []).find(y => y.id === x.id);
    return { outcome: "sold", lines: [F("PDVF.WinterCourt.Line.CaptiveSold", { name: x.name, lord, take: String(+((after?.received ?? 0) / 240).toFixed(2)).replace(".", ",") })] };
  },

  async aidDue({ actor, affair, decision, lord }) {
    const p = affair.params ?? {};
    const amount = Number(p.amount) || 0;
    const lines = [];
    if (decision === "pay") {
      await E.addPounds(actor, -amount);
      const glory = giveLordGlory(amount);
      await sessionGlory(actor, glory);
      lines.push(F("PDVF.WinterCourt.Line.AidPaid", { lord, pounds: String(amount).replace(".", ","), glory }));
      await checkAll(actor, COURT.giveLord.checks, lines);
      return { outcome: "paid", lines };
    }
    if (decision === "levy") {
      const legit = COURT.occasions[p.occasion]?.legit;
      lines.push(L(legit ? "PDVF.WinterCourt.Line.LevyCustom" : "PDVF.WinterCourt.Line.LevyHarsh"));
      if (!legit) {
        const C = PDVF.manor.village;
        for (const d of domainsOf(actor)) {
          let pp = V.peasantsOf(d.system, C);
          const r = await new Roll(C.newPassion.replace(/D/g, "d")).evaluate();
          const o = V.sour(pp, { ...C.squeeze, newHate: r.total }, C);
          await d.update({ "system.peasants": o.p });
          lines.push(`${d.name} : ${F(`PDVF.Manor.Village.Change.${o.change}`, { value: o.p.hate || o.p.love })}`);
        }
      }
      return { outcome: "levied", lines };
    }
    lines.push(F("PDVF.WinterCourt.Line.AidDueRefused", { lord }));
    await homageDelta(actor, -1, lines);
    return { outcome: "refused", lines };
  },

  async quarrel({ actor, affair, decision, data, lord }) {
    const p = affair.params ?? {};
    const lines = [];
    const against = p.against || neighborRef(p.neighbor)?.n?.name || "?";
    switch (decision) {
      case "favor":
        lines.push(F("PDVF.WinterCourt.Line.QuarrelWon", { lord, against }));
        await shiftNeighbor(p.neighbor, -1, lines);
        return { outcome: "won", lines };
      case "against":
        lines.push(F("PDVF.WinterCourt.Line.QuarrelLost", { lord, against }));
        if (data.bow === "protest") {
          await checkAll(actor, ["trait.modest.right"], lines);
          await homageDelta(actor, -1, lines);
          return { outcome: "protested", lines };
        }
        await checkAll(actor, ["passion:homage"], lines);
        return { outcome: "bowed", lines };
      case "reconcile":
        lines.push(F("PDVF.WinterCourt.Line.Reconciled", { against }));
        await shiftNeighbor(p.neighbor, 1, lines);
        await checkAll(actor, ["trait.forgiving.left"], lines);
        return { outcome: "reconciled", lines };
      case "duelWon": {
        const glory = Math.max(0, Number(data.glory) || 0);
        await sessionGlory(actor, glory);
        lines.push(F("PDVF.WinterCourt.Line.DuelWon", { against, glory }));
        await shiftNeighbor(p.neighbor, -1, lines);
        return { outcome: "duelWon", lines };
      }
      case "duelLost":
        await actor.adjustPassion("honor", -1);
        lines.push(F("PDVF.WinterCourt.Line.DuelLost", { against }));
        return { outcome: "duelLost", lines };
    }
    return null;
  }
};

/** Juge une affaire (demande d'un joueur ou affaire du MJ). */
export async function resolve(court, id, decision, data = {}) {
  const s = court.system;
  let affair = s.affairs.find(a => a.id === id);
  let actor = affair ? fromUuidSync(affair.knight) : null;
  if (!affair) {
    for (const att of s.attendees) {
      const a = fromUuidSync(att.uuid);
      const r = a ? affairsOf(court, a).find(x => x.id === id) : null;
      if (r) { affair = r; actor = a; break; }
    }
  }
  if (!affair || !actor || affair.status === "done" || !RESOLVE[affair.kind]) return null;
  const lord = lordName(actor, court, affair.to);
  const out = await RESOLVE[affair.kind]({ court, affair, actor, decision, data, lord, year: Number(s.year) });
  if (!out) return null;
  const affairs = foundry.utils.deepClone(court._source.system.affairs).filter(a => a.id !== id);
  affairs.push({ id, kind: affair.kind, knight: actor.uuid, source: affair.source, to: affair.to ?? "lord", plea: affair.plea ?? "",
    params: out.params ?? affair.params ?? {}, status: "done", outcome: out.outcome, lines: out.lines });
  await setAffairs(court, affairs);
  await mirror(court, actor);
  await E.postLines(actor, L(`PDVF.WinterCourt.Kind.${affair.kind}`), out.lines, court.name);
  return out;
}

/** Absence à la cour : excusée, ou le chevalier teste son Hommage. */
export async function judgeAbsence(court, uuid, excused) {
  const actor = fromUuidSync(uuid);
  const list = foundry.utils.deepClone(court._source.system.attendees);
  const att = list.find(a => a.uuid === uuid);
  if (!actor || !att || att.present) return;
  const lines = [];
  if (excused) { att.absence = "excused"; lines.push(F("PDVF.WinterCourt.Line.Excused", { excuse: att.excuse || "—" })); }
  else {
    const key = E.resolveKey(actor, "passion:homage");
    const t = key ? await E.test(actor, key, { title: L("PDVF.WinterCourt.Kind.absence"), subtitle: court.name }) : null;
    if (t && ["critical", "success"].includes(t.outcome)) {
      await actor.markExperience(key);
      att.absence = "remorse";
      lines.push(L("PDVF.WinterCourt.Line.Remorse"));
    } else {
      att.absence = "estranged";
      lines.push(L("PDVF.WinterCourt.Line.Estranged"));
      if (key) await homageDelta(actor, -1, lines);
    }
  }
  await court.update({ "system.attendees": list });
  await mirror(court, actor);
  await E.postLines(actor, L("PDVF.WinterCourt.Kind.absence"), lines, court.name);
}

export async function publishNews(court) {
  await court.update({ "system.published": true });
  await mirrorAll(court);
}

export async function closeCourt(court, closed = true) {
  await court.update({ "system.closed": !!closed });
  await mirrorAll(court);
}

/** Festin de Noël : un objet « Festin » avec les chevaliers présents. */
export async function createFeast(court) {
  const s = court.system;
  const existing = s.feast ? fromUuidSync(s.feast) : null;
  if (existing) { existing.sheet?.render(true); return existing; }
  const hostDomain = s.hostDomain ? fromUuidSync(s.hostDomain) : null;
  const size = s.royal ? "royal" : (COURT.feastSize[hostDomain?.system?.rank] ?? "medium");
  const feast = await Item.implementation.create({
    name: F("PDVF.WinterCourt.FeastName", { name: court.name }), type: "festin", folder: court.folder?.id ?? null,
    system: { size, rounds: PDVF.feast.sizes[size].rounds, year: s.year, place: s.place, host: s.hostName }
  });
  for (const a of s.attendees.filter(x => x.present)) await feastPerform(feast, "addGuest", { uuid: a.uuid }, game.user.id);
  await court.update({ "system.feast": feast.uuid });
  feast.sheet?.render(true);
  return feast;
}

/** Ce que la cour a décidé pour un chevalier, recopié sur lui (lu par son assistant). */
export async function mirror(court, actor) {
  const s = court.system;
  const att = s.attendees.find(a => a.uuid === actor.uuid);
  if (!att) return;
  const affairs = s.affairs.filter(a => a.knight === actor.uuid).map(a => ({
    id: a.id, kind: a.kind, to: a.to, source: a.source, plea: a.plea, status: a.status, outcome: a.outcome, lines: a.lines,
    params: a.kind === "ransom" || a.kind === "aidDue" ? a.params : {}
  }));
  const aidAffair = affairs.find(a => a.kind === "aid" && a.status === "done");
  const own = affairs.find(a => a.kind === "ransom" && a.outcome === "ownPaid");
  const data = {
    year: Number(s.year), court: court.uuid, name: court.name, royal: s.royal, hostName: s.hostName, place: s.place, closed: s.closed,
    present: att.present, absence: att.absence,
    published: s.published, news: s.published ? s.news : "", visitors: s.published ? s.visitors : "",
    feast: !!s.feast,
    aid: att.absence === "estranged" ? "refused" : (aidAffair?.outcome ?? ""),
    ownRansom: own ? { pounds: Number(own.params?.paid) || 0 } : null,
    affairs
  };
  await actor.setFlag(SYSTEM_ID, RESULTS_FLAG, data);
}

export async function mirrorAll(court) {
  for (const att of court.system.attendees) {
    const a = fromUuidSync(att.uuid);
    if (a) await mirror(court, a);
  }
}

/** Nouvelle cour pour l'année d'hiver (créée depuis le tableau de suivi). */
export async function createCourt({ year, royal = false } = {}) {
  const court = await Item.implementation.create({
    name: royal ? F("PDVF.WinterCourt.RoyalName", { year }) : F("PDVF.WinterCourt.DefaultName", { year }), type: "cour",
    system: { year, royal }
  });
  court.sheet?.render(true);
  return court;
}

/** Étape de la cour dans l'assistant : la cour où l'on est convoqué, ses affaires portées, ce qui a été jugé. */
export function stepContext(actor, st) {
  const c = courtState(st);
  const res = resultsOf(actor, st.year);
  const judged = new Map((res?.affairs ?? []).map(a => [a.id, a]));
  const choices = requestChoices(actor);
  const mine = c.requests.map(r => {
    const a = judged.get(r.id) ?? { ...r, status: "pending", lines: [] };
    const v = affairView(actor, { ...r, ...a, params: { ...r.params, ...(a.params ?? {}) } });
    return { ...v, removable: !v.done && !res?.closed, question: affairQuestion(a), answer: c.answers[r.id] ?? "" };
  });
  const others = (res?.affairs ?? []).filter(a => a.source === "gm").map(a => {
    const v = affairView(actor, a);
    return { ...v, question: affairQuestion(a), answer: c.answers[a.id] ?? "" };
  });
  const kinds = Object.entries(COURT.kinds).filter(([, k]) => k.player).map(([id]) => ({ value: id, label: L(`PDVF.WinterCourt.Kind.${id}`), hint: L(`PDVF.WinterCourt.Hint.${id}`) }));
  return {
    summoned: !!res, res, royal: !!res?.royal, present: res?.present !== false, closed: !!res?.closed,
    header: res ? [res.name, res.hostName, res.place].filter(Boolean).join(" · ") : "",
    absenceLabel: res && !res.present ? L(`PDVF.WinterCourt.Absence.${res.absence || "pending"}`) : "",
    absenceQuestion: res ? absenceQuestion(res) : "", absenceAnswer: c.answers.absence ?? "",
    news: res?.news ?? "", visitors: res?.visitors ?? "", newsQuestion: res?.published && (res.news || res.visitors) ? L("PDVF.Story.Court.News") : "",
    newsAnswer: c.newsAnswer ?? "",
    mine, others, kinds, choices, canAdd: !!res && res.present !== false && !res.closed,
    hasChoices: { favors: choices.favors.length > 0, domains: choices.domains.length > 0, squires: choices.squires.length > 0, captives: choices.captives.length > 0, neighbors: choices.neighbors.length > 0 },
    chronicled: !!c.chronicled, story: !!res && (res.closed || res.affairs.some(a => a.status === "done") || !res.present),
    feast: !!res?.feast
  };
}

/* -------------------------------------------- */
/*  Récit                                        */
/* -------------------------------------------- */

/** Question posée après une affaire jugée. */
export function affairQuestion(a) {
  if (a?.status !== "done" || !a.outcome) return "";
  const key = `PDVF.Story.Court.${a.kind}.${a.outcome}`;
  return game.i18n.has(key) ? L(key) : "";
}

export function absenceQuestion(results) {
  const key = `PDVF.Story.Court.absence.${results?.absence || "none"}`;
  return results && !results.present && game.i18n.has(key) ? L(key) : "";
}

/** Section « La cour d'hiver » de la chronique. */
export function courtSectionHtml(actor, state, results) {
  if (!results) return "";
  const c = courtState(state);
  const parts = [`<h2>${esc(results.royal ? L("PDVF.Story.Court.RoyalTitle") : L("PDVF.Story.Court.Title"))}</h2>`];
  const where = [results.name, results.hostName, results.place].filter(Boolean).join(" · ");
  if (where) parts.push(`<p><strong>${esc(where)}</strong></p>`);
  if (!results.present) {
    parts.push(`<p>${esc(L(`PDVF.WinterCourt.Absence.${results.absence || "pending"}`))}</p>`);
    const q = absenceQuestion(results);
    if (q) parts.push(`<p><em>${esc(q)}</em></p>${answerHtml(c.answers.absence)}`);
    return parts.join("");
  }
  if (results.news) parts.push(`<p>${esc(L("PDVF.WinterCourt.News"))} : ${esc(results.news)}</p>`);
  if (results.visitors) parts.push(`<p>${esc(L("PDVF.WinterCourt.Visitors"))} : ${esc(results.visitors)}</p>`);
  if (results.published && (results.news || results.visitors)) parts.push(`<p><em>${esc(L("PDVF.Story.Court.News"))}</em></p>${answerHtml(c.newsAnswer)}`);
  for (const a of results.affairs.filter(x => x.status === "done")) {
    const to = results.royal && a.to === "king" ? ` (${L("PDVF.WinterCourt.ToKing")})` : "";
    parts.push(`<h3>${esc(L(`PDVF.WinterCourt.Kind.${a.kind}`) + to)}</h3>`);
    if (a.plea) parts.push(`<p>« ${esc(a.plea)} »</p>`);
    if (a.lines?.length) parts.push(`<p>${esc(a.lines.join(" "))}</p>`);
    const q = affairQuestion(a);
    if (q) parts.push(`<p><em>${esc(q)}</em></p>${answerHtml(c.answers[a.id])}`);
  }
  if (results.feast) parts.push(`<p>${esc(L("PDVF.WinterCourt.FeastHeld"))}</p>`);
  return parts.join("");
}

export async function writeCourtChronicle(actor, state) {
  const results = resultsOf(actor, state.year);
  const html = courtSectionHtml(actor, state, results);
  if (!html) return state;
  await writeChronicleSection(actor, state.year, "court", html);
  courtState(state).chronicled = true;
  return state;
}

/** Tout ce qui est utile à la fiche (ou à l'assistant) pour une affaire. */
export function affairView(actor, a, { court = null, isGM = false } = {}) {
  const p = a.params ?? {};
  const bits = [];
  switch (a.kind) {
    case "favor": {
      const f = actor.system.favors?.[Number(p.favor)];
      if (f) bits.push(`F${f.value} — ${f.who || "?"}${f.reason ? ` (${f.reason})` : ""}`);
      bits.push(L(`PDVF.WinterCourt.How.${p.how || "gift"}`) + (p.how === "money" && p.amount ? ` : ${p.amount} £` : ""));
      break;
    }
    case "marriage": bits.push(L(`PDVF.WinterCourt.Marriage.${p.kind || "bride"}`) + (p.name ? ` : ${p.name}` : "")); break;
    case "office": if (p.office) bits.push(L(`PDVF.Office.${p.office}`)); break;
    case "homage": if (p.domain) bits.push(fromUuidSync(p.domain)?.name ?? ""); break;
    case "knighting": if (p.squire) bits.push(fromUuidSync(p.squire)?.name ?? ""); break;
    case "ransom": {
      if (p.captive === "own") bits.push(L("PDVF.WinterCourt.OwnRansom"));
      else bits.push((actor.getFlag(SYSTEM_ID, "ransoms") ?? []).find(x => x.id === p.captive)?.name ?? "?");
      break;
    }
    case "aidDue": bits.push(`${L(`PDVF.WinterCourt.Occasion.${p.occasion}`)} : ${String(p.amount).replace(".", ",")} £`); break;
    case "quarrel": bits.push(p.against || neighborRef(p.neighbor)?.n?.name || ""); break;
  }
  return {
    ...a, title: L(`PDVF.WinterCourt.Kind.${a.kind}`), detail: bits.filter(Boolean).join(" · "), done: a.status === "done",
    toKing: !!court?.system?.royal && a.to === "king", isGM,
    is: { [a.kind]: true }
  };
}

