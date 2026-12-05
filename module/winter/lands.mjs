/**
 * Phase d'hiver, étape 4 : revenus des terres (Livre des Nobles, chap. 3).
 * La rente fait vivre la maisonnée ; chaque domaine teste sa Gestion pour les fonds privés
 * (Table 3.2), puis viennent les paysans, la charité, les gages et l'entretien des embellissements.
 * Les embellissements donnent aussi leurs tests annuels, juste avant les tests d'expérience.
 * L'état est gardé dans celui de l'hiver (state.lands, state.enhChecks).
 */
import { PDVF, SYSTEM_ID } from "../config.mjs";
import * as R from "../rules/domains.mjs";
import * as V from "../rules/peasants.mjs";
import { compareOpposed } from "../rules/resolution.mjs";
import { rollPlain } from "../dice/tests.mjs";
import { domainsOf, domainById, checkLabel, officeHolder } from "../documents/domains.mjs";
import { postLines, resolveKey, checkKeys, updateLinked } from "./engine.mjs";
import { writeChronicleSection, esc, answerHtml } from "./chronicle.mjs";

const L = (k) => game.i18n.localize(k);
const F = (k, d) => game.i18n.format(k, d);
const M = () => PDVF.manor;
const D = 240;
const num = (v) => String(Math.round(v * 100) / 100).replace(".", ",");

function lands(state) {
  state.lands ??= { rolls: {}, gentleUsed: false, peasants: null, done: false };
  // Récit pas à pas : l'année (temps, ravages), puis la récolte, puis la terre ; questions et réponses.
  state.lands.years ??= {};
  state.lands.reveal ??= {};
  state.lands.questions ??= {};
  state.lands.answers ??= {};
  return state.lands;
}

/**
 * Une question tirée au hasard parmi les variantes « prefix.1 », « prefix.2 »… (clé gardée dans l'état,
 * pour que la même question reste affichée).
 */
function pickQuestion(prefix) {
  const keys = [];
  for (let i = 1; i <= 9 && game.i18n.has(`${prefix}.${i}`); i++) keys.push(`${prefix}.${i}`);
  return keys.length ? keys[Math.floor(Math.random() * keys.length)] : "";
}

function ask(st, domainId, beat, prefix) {
  st.questions[domainId] ??= {};
  st.questions[domainId][beat] ??= pickQuestion(prefix);
}

/** Variante de question selon ce que l'année a apporté. */
function yearCase(y) {
  if (y.waste) return "waste";
  if (y.war && y.war !== "none") return `war.${y.war}`;
  if (y.pestilence && y.pestilence !== "none") return "pestilence";
  if (y.brownie && y.brownie !== "none") return `brownie.${y.brownie}`;
  return `weather.${y.weather || "normal"}`;
}

/**
 * Hiver commencé avant le récit des terres : l'année se déduit du test déjà fait, et la terre
 * de son résultat.
 */
function upgrade(st, domain) {
  const r = st.rolls[domain.id];
  if (!r || r.waste) return;
  st.years[domain.id] ??= { war: r.war ?? "none", weather: r.weather ?? "normal", weatherDie: r.weatherDie ?? 0, brownie: r.brownie ?? "none", pestilence: r.pestilence ?? "none" };
  st.reveal[domain.id] ??= 2;
  r.land ??= R.nextLand(domain.system.land, r.outcome, r.war ?? "none", M());
}

function landCase(l) {
  if (l.becameWaste) return "wasteNow";
  if (l.waste) return "waste";
  if (l.ravage) return "ravaged";
  if (l.delta > 0) return "up";
  if (l.delta < 0) return "down";
  return "same";
}

function isPagan(actor) {
  return (actor.system.biography?.religion || "christian") !== "christian";
}

/** Total des manoirs tenus (les revenus « par manoir » de la p. 69). */
export function manorCount(actor) {
  return domainsOf(actor).reduce((s, d) => s + Math.max(1, Number(d.system.manors) || 1), 0);
}

/** Qui peut tester la Gestion d'un domaine : le chevalier (avec le bonus de Lettres), ses intendants, un autre. */
export function rollersFor(actor, domain) {
  const s = actor.system;
  const stew = Number(actor.getRollable?.("skill.stewardship")?.value ?? s.skills?.stewardship?.value) || 0;
  const lit = R.literacyBonus(s.skills?.literacy?.value);
  const out = [{ id: "knight", name: actor.name, value: stew + lit, label: F("PDVF.Manor.Winter.Knight", { value: stew + lit }) }];
  domain.system.professionals.forEach((p, i) => {
    if (p.type !== "steward") return;
    const name = p.name || L("PDVF.Manor.Professional.steward");
    out.push({ id: `pro.${i}`, name, value: p.skill, label: F("PDVF.Manor.Winter.StewardOpt", { name, value: p.skill }) });
  });
  // Le sénéchal et l'intendant du domaine (charges de la maison), s'ils ont une fiche.
  for (const row of domain.system.offices ?? []) {
    if (!PDVF.offices.stewards.includes(row.office) || !row.uuid) continue;
    const a = globalThis.fromUuidSync?.(row.uuid);
    if (!a || a.uuid === actor.uuid) continue;
    const v = Number(a.getRollable?.("skill.stewardship")?.value ?? a.system?.skills?.stewardship?.value) || 0;
    const name = `${a.name} (${L(`PDVF.Office.${row.office}`)})`;
    out.push({ id: `office.${row.uuid}`, name: a.name, value: v, label: F("PDVF.Manor.Winter.StewardOpt", { name, value: v }) });
  }
  const st = domain.system.steward;
  if (st?.name && st.skill > 0 && !out.some(o => o.name === st.name)) {
    out.push({ id: "steward", name: st.name, value: st.skill, label: F("PDVF.Manor.Winter.StewardOpt", { name: st.name, value: st.skill }) });
  }
  out.push({ id: "other", name: L("PDVF.Manor.Winter.Other"), value: null, label: L("PDVF.Manor.Winter.Other") });
  return out;
}

const signed = (v) => (v > 0 ? `+${v}` : `${v}`).replace("-", "−");
/** Libellé sans sa valeur entre parenthèses (« Razzia (−1) » → « Razzia »). */
const bare = (label) => String(label).replace(/\s*\([^)]*\)\s*$/, "");
/** Nom du palier en minuscules, pour le milieu d'une phrase. */
const tierName = (id) => L(`PDVF.Manor.Land.Tier.${id}`).toLocaleLowerCase("fr");

/**
 * Le récit d'un domaine en trois temps : l'année, la récolte, la terre. Chaque temps a ses faits,
 * sa question et la réponse du joueur. Sert à l'assistant et à la chronique.
 */
export function beatsFor(actor, state, domain) {
  const m = M();
  const st = lands(state);
  const id = domain.id;
  const y = st.years[id];
  const r = st.rolls[id];
  const q = st.questions[id] ?? {};
  const a = st.answers[id] ?? {};
  const beat = (key, lines) => ({ id: key, title: L(`PDVF.Manor.Story.Beat.${key}`), lines, question: q[key] ? L(q[key]) : "", answer: a[key] ?? "" });
  const out = [];
  if (!y) return out;
  if (y.waste) {
    out.push(beat("year", [L("PDVF.Manor.Land.WasteYear"), L("PDVF.Manor.Land.Desc.waste")]));
    return out;
  }
  const yl = [y.weatherDie
    ? F("PDVF.Manor.Story.WeatherLine", { weather: bare(L(`PDVF.Manor.Weather.${y.weather}`)), mod: signed(y.weatherDie) })
    : L(`PDVF.Manor.Story.WeatherPlain.${y.weather || "normal"}`)];
  if (y.war && y.war !== "none") yl.push(L(`PDVF.Manor.Story.WarLine.${y.war}`));
  if (y.brownie && y.brownie !== "none") yl.push(L(`PDVF.Manor.Story.BrownieLine.${y.brownie}`));
  if (y.pestilence && y.pestilence !== "none") yl.push(L(`PDVF.Manor.Story.PestilenceLine.${y.pestilence}`));
  out.push(beat("year", yl));
  if (!r) return out;
  const mods = (r.mods ?? []).map(x => `${x.label} ${signed(x.value)}`).join(", ");
  out.push(beat("harvest", [
    F("PDVF.Manor.Story.RollLine", { who: r.rollerName, value: r.value, mods: mods ? ` (${mods})` : "" }),
    `${F("PDVF.Manor.Winter.Result", { outcome: L(`PDVF.Outcome.${r.outcome}`), privy: num(r.total) })}.`,
    ...(r.rerolled ? [L("PDVF.Manor.Story.Rerolled")] : [])
  ]));
  if ((st.reveal[id] ?? 0) < 3) return out;
  const l = r.land;
  const ll = [landLine(domain.name, l)];
  if (l.ravage) ll.push(F("PDVF.Manor.Land.Ravaged", { value: signed(l.ravage) }));
  if (!l.becameWaste && l.value === m.land.min && l.lowYears) ll.push(F("PDVF.Manor.Land.LowYears", { n: l.lowYears, max: m.land.wasteAfter }));
  ll.push(L(`PDVF.Manor.Land.Desc.${l.tierAfter}`));
  out.push(beat("land", ll));
  const mo = st.mood?.[id];
  if (mo && !mo.waste) {
    out.push(beat("village", mo.lines));
    if (mo.figure) {
      const f = mo.figure;
      const att = (x) => L(`PDVF.Manor.Attitude.${x}`).toLocaleLowerCase("fr");
      const fl = [];
      if (f.quirk) fl.push(f.quirk);
      fl.push(f.before === f.after ? F("PDVF.Manor.People.AttitudeSame", { attitude: att(f.after) })
        : F("PDVF.Manor.People.AttitudeShift", { before: att(f.before), after: att(f.after) }));
      out.push({ id: "figure", title: figureLabel(f), lines: fl, question: q.figure ? L(q.figure) : "", answer: a.figure ?? "" });
    }
  }
  return out;
}

/** Les paysans de l'année (même forme qu'un temps du récit). */
function peasantsBeat(state) {
  const st = lands(state);
  if (!st.peasants || st.peasants.pending) return null;
  const q = st.questions._peasants?.peasants;
  return { id: "peasants", title: L("PDVF.Manor.Winter.Peasants"), lines: [st.peasants.line], question: q ? L(q) : "", answer: st.answers._peasants?.peasants ?? "" };
}

function beatHtml(b) {
  const facts = b.lines.map(x => esc(x)).join(" ");
  const qa = b.question ? `<p><em>${esc(b.question)}</em></p>${answerHtml(b.answer)}` : "";
  return `<h4>${esc(b.title)}</h4><p>${facts}</p>${qa}`;
}

/** Section « Les terres » de la chronique de l'hiver (réécrite si on la réinscrit). */
export async function writeLandsChronicle(actor, state) {
  const st = lands(state);
  const parts = [`<h2>${esc(L("PDVF.Manor.Winter.Title"))}</h2>`];
  for (const d of domainsOf(actor)) {
    parts.push(`<h3>${esc(d.name)}</h3>`);
    for (const b of beatsFor(actor, state, d)) parts.push(beatHtml(b));
  }
  const pb = peasantsBeat(state);
  if (pb) parts.push(beatHtml(pb));
  if (st.done) parts.push(`<p><strong>${esc(F("PDVF.Manor.Winter.Collected", { net: num(st.net ?? 0) }))}</strong></p>`);
  await writeChronicleSection(actor, state.year, "lands", parts.join(""));
  st.chronicled = true;
  return state;
}

/** Ce que l'assistant affiche pour les terres. */
export function landsInfo(actor, state) {
  const m = M();
  const st = lands(state);
  const domains = domainsOf(actor).map(d => {
    upgrade(st, d);
    const roll = st.rolls[d.id] ?? null;
    const year = st.years[d.id] ?? null;
    const land = R.landValue(d.system, m);
    return {
      id: d.id, name: d.name, manors: d.system.manors, rent: d.system.income, harvest: d.system.harvest,
      land, landTier: R.landTier(land, m).id, waste: land <= 0, landMod: R.landModifier(land, m),
      year, revealed: (st.reveal[d.id] ?? 0) >= 3, questions: st.questions[d.id] ?? {}, answers: st.answers[d.id] ?? {},
      rollers: rollersFor(actor, d), roll, beats: beatsFor(actor, state, d), lady: officeHolder(d, "lady")?.name ?? "",
      partsText: roll ? roll.parts.map(p => `${partLabel(p, roll)} ${p.value >= 0 ? "+" : ""}${num(p.value)}`).join(" · ") : "",
      canReroll: !!roll && roll.gentle && !st.gentleUsed && ["failure", "fumble"].includes(roll.outcome) && !st.done,
      famineThreat: !!roll?.harvest?.famineThreat, famineAvoided: !!roll?.famineAvoided,
      famineCost: m.famine.preventCost * Math.max(1, d.system.manors)
    };
  });
  const sys = domainsOf(actor).map(d => d.system);
  const manors = manorCount(actor);
  const just = Number(actor.system.traits?.just?.value) || 0;
  const charityCost = manors * m.charity.largesse.cost;
  return {
    domains, manors, done: st.done, allRolled: domains.every(d => d.roll && (st.reveal[d.id] ?? 0) >= 3),
    peasants: st.peasants, peasantsBeat: peasantsBeat(state), chronicled: !!st.chronicled, mustBeJust: just >= 16,
    moodDone: !!st.mood, moodCharity: Object.fromEntries((st.moodCharity ?? []).map(k => [k, true])),
    moodReady: domains.every(d => d.roll) && !!st.peasants && !st.peasants.pending,
    squeeze: R.squeezeTraits(actor.system.traits, m).map(t => ({ ...t, label: checkLabel(t.key) })),
    charityCost,
    wages: sys.reduce((s, x) => s + R.staffCost(x, m), 0),
    maintenance: sys.reduce((s, x) => s + R.enhancementUpkeep(x, m, state.year), 0),
    upkeep: R.landsUpkeep(sys, PDVF.domainRanks),
    net: st.net ?? null, lines: st.lines ?? []
  };
}

function partLabel(p, roll) {
  if (p.id === "harvest") return F("PDVF.Manor.Winter.PartHarvest", { outcome: L(`PDVF.Outcome.${roll.outcome}`) });
  if (p.id === "famine") return L("PDVF.Manor.Winter.PartFamine");
  if (p.id === "improvements") return L("PDVF.Manor.Winter.PartImprovements");
  return L(`PDVF.Manor.Period.${p.label}`);
}

/**
 * L'année d'un domaine : le temps (±1D3 lancé), les ravages, le lutin, la peste.
 * Une terre gaste n'a plus d'année : ni test ni revenu.
 */
export async function landYear(actor, state, domainId, { war = "none", weather = "normal", brownie = "none", pestilence = "none" } = {}) {
  const st = lands(state);
  if (st.done || st.years[domainId]) return state;
  const domain = domainById(actor, domainId);
  if (!domain) return state;
  const m = M();
  if (R.landValue(domain.system, m) <= 0) {
    st.years[domainId] = { waste: true };
    const land = R.nextLand(domain.system.land, null, "none", m);
    st.rolls[domainId] = { waste: true, outcome: null, total: 0, parts: [], land, mods: [], value: 0, modifier: 0, rollerName: "" };
    st.reveal[domainId] = 3;
    ask(st, domainId, "year", "PDVF.Manor.Story.Year.waste");
    return state;
  }
  let weatherDie = 0;
  if (m.weather[weather]) {
    const w = await new Roll(m.weather[weather].replace(/^[+]/, "")).evaluate();
    weatherDie = w.total;
    await w.toMessage({ speaker: ChatMessage.getSpeaker({ actor }), flavor: `${domain.name} — ${L(`PDVF.Manor.Weather.${weather}`)}` });
  }
  st.years[domainId] = { war, weather, weatherDie, brownie, pestilence };
  st.reveal[domainId] = 1;
  ask(st, domainId, "year", `PDVF.Manor.Story.Year.${yearCase(st.years[domainId])}`);
  return state;
}

/** Test de Gestion d'un domaine (après son année). */
export async function landRoll(actor, state, domainId, opts = {}) {
  const st = lands(state);
  if (st.done || st.rolls[domainId] || !st.years[domainId]) return state;
  const domain = domainById(actor, domainId);
  if (!domain) return state;
  const r = await rollLand(actor, state, domain, opts);
  st.rolls[domainId] = r;
  st.reveal[domainId] = 2;
  ask(st, domainId, "harvest", `PDVF.Manor.Story.Harvest.${r.outcome}`);
  return state;
}

/** Ce que devient la terre (aucun jet : le résultat de la récolte et les ravages suffisent). */
export function landReveal(actor, state, domainId) {
  const st = lands(state);
  const domain = domainById(actor, domainId);
  if (domain) upgrade(st, domain);
  const r = st.rolls[domainId];
  if (!r) return state;
  st.reveal[domainId] = 3;
  ask(st, domainId, "land", `PDVF.Manor.Story.Land.${landCase(r.land)}`);
  return state;
}

/** Une dame relance une fois par hiver un test de Gestion raté (même année : le temps n'est pas relancé). */
export async function landReroll(actor, state, domainId) {
  const st = lands(state);
  const prev = st.rolls[domainId];
  if (st.done || !prev?.gentle || st.gentleUsed || !["failure", "fumble"].includes(prev.outcome)) return state;
  const domain = domainById(actor, domainId);
  st.rolls[domainId] = { ...(await rollLand(actor, state, domain, prev)), rerolled: true };
  st.gentleUsed = true;
  // Nouvelle récolte, nouvelles questions.
  if (st.questions[domainId]) { delete st.questions[domainId].harvest; delete st.questions[domainId].land; }
  ask(st, domainId, "harvest", `PDVF.Manor.Story.Harvest.${st.rolls[domainId].outcome}`);
  if ((st.reveal[domainId] ?? 0) >= 3) ask(st, domainId, "land", `PDVF.Manor.Story.Land.${landCase(st.rolls[domainId].land)}`);
  return state;
}

async function rollLand(actor, state, domain, { roller = "knight", value = null, gentle = false }) {
  const m = M();
  const year = lands(state).years[domain.id] ?? {};
  const { war = "none", weather = "normal", weatherDie = 0, brownie = "none", pestilence = "none" } = year;
  const who = rollersFor(actor, domain).find(o => o.id === roller) ?? rollersFor(actor, domain)[0];
  const base = who.id === "other" ? Math.max(0, Number(value) || 0) : who.value;
  const landBefore = R.landValue(domain.system, m);
  const mods = [
    { id: "war", value: m.war[war] ?? 0, label: bare(L(`PDVF.Manor.War.${war}`)) },
    { id: "weather", value: weatherDie, label: bare(L(`PDVF.Manor.Weather.${weather}`)) },
    { id: "brownie", value: m.brownie[brownie] ?? 0, label: bare(L(`PDVF.Manor.Brownie.${brownie}`)) },
    { id: "land", value: R.landModifier(landBefore, m), label: F("PDVF.Manor.Land.ModLabel", { tier: tierName(R.landTier(landBefore, m).id) }) }
  ].filter(x => x.value);
  const modifier = mods.reduce((a, x) => a + x.value, 0);
  const t = await rollPlain({
    actor, name: who.id === "knight" ? actor.name : who.name, label: L("PDVF.Skill.stewardship"), value: base, modifier,
    title: `${L("PDVF.Manor.Winter.Title")} — ${domain.name}`
  });
  const b = R.privyBreakdown(domain.system, t.outcome, state.year, { pestilence }, m);
  return {
    roller: who.id, rollerName: who.name, value: base, modifier, mods, war, weather, weatherDie, brownie, pestilence, gentle: !!gentle,
    outcome: t.outcome, parts: b.parts, total: b.total, harvest: b.harvest, famineAvoided: false,
    land: R.nextLand(domain.system.land, t.outcome, war, m)
  };
}

/** Réponse du joueur à une question du récit (gardée jusqu'à la chronique). */
export function setAnswer(state, domainId, beat, text) {
  const st = lands(state);
  st.answers[domainId] ??= {};
  st.answers[domainId][beat] = String(text ?? "");
  return state;
}

/* -------------------------------------------- */
/*  L'humeur des villages                        */
/* -------------------------------------------- */

const PASSION = (key) => L(`PDVF.Manor.Village.Passion.${key}`);

async function d(formula) {
  return (await new Roll(formula).evaluate()).total;
}

/**
 * L'humeur des villages de chaque domaine, après le choix envers les paysans et la charité :
 * leurs passions bougent, la Haine ou l'Amour sont testés, une figure du domaine réagit.
 * Les effets (passions, attitudes, fonds privés, terre) s'appliquent à l'encaissement.
 */
export async function villageMood(actor, state, { charity = {} } = {}) {
  const st = lands(state);
  if (st.done || st.mood) return state;
  const doms = domainsOf(actor);
  if (doms.some(x => !st.rolls[x.id]) || (doms.length && !st.peasants) || st.peasants?.pending) {
    ui.notifications.warn(L("PDVF.Manor.Village.NotYet"));
    return state;
  }
  const m = M();
  const C = m.village;
  const kind = st.peasants?.kind;
  st.moodCharity = ["largesse", "poor", "church"].filter(k => charity[k]);
  st.mood = {};
  for (const dom of doms) {
    upgrade(st, dom);
    if ((st.reveal[dom.id] ?? 0) < 3) landReveal(actor, state, dom.id);
    const r = st.rolls[dom.id];
    const manors = Math.max(1, Number(dom.system.manors) || 1);
    const title = `${L("PDVF.Manor.Village.Title")} — ${dom.name}`;
    const who = F("PDVF.Manor.Village.Who", { name: dom.name });
    if (r.waste) { st.mood[dom.id] = { waste: true, lines: [L("PDVF.Manor.Village.Empty")], pounds: 0, land: 0, p: null, case: "waste" }; continue; }
    let p = V.peasantsOf(dom.system, C);
    const before = { ...p };
    const lines = [];
    let pounds = 0, land = 0, drift = 0, moodCase = "calm";
    const note = (change, extra = {}) => { if (change && change !== "none") lines.push(F(`PDVF.Manor.Village.Change.${change}`, extra)); };

    // 1. Ce que le seigneur a fait des paysans cette année
    if (kind === "squeezed") {
      const o = V.sour(p, { ...C.squeeze, newHate: await d(C.newPassion) }, C);
      p = o.p; note(o.change, { value: p.hate || p.love }); drift -= 1;
    } else if (kind === "spared" || (kind === "just" && ["critical", "success"].includes(st.peasants.outcome))) {
      p = V.check(p, "loyalty"); lines.push(L(`PDVF.Manor.Village.Kind.${kind}`));
    }
    // 2. Largesse aux paysans
    if (charity.largesse) {
      p = V.check(p, "loyalty");
      const o = V.sweeten(p, { ...C.largesse, newLove: await d(C.newPassion) }, C);
      p = o.p; lines.push(L("PDVF.Manor.Village.Largesse")); note(o.change, { value: p.love || p.hate }); drift += 1;
    }
    // 3. La terre, telle qu'elle est devenue
    const tierFx = C.tiers[r.land.tierAfter];
    if (tierFx?.loyalty) { p.loyalty = Math.max(0, p.loyalty + tierFx.loyalty); lines.push(F("PDVF.Manor.Village.TierLoyalty", { tier: L(`PDVF.Manor.Land.Tier.${r.land.tierAfter}`).toLocaleLowerCase("fr") })); }
    if (tierFx?.checkHate) p = V.check(p, "hate");
    if (tierFx?.checkLoyalty) { p = V.check(p, "loyalty"); lines.push(L("PDVF.Manor.Village.Bountiful")); }
    if (tierFx?.hateDown && p.hate > 0) { p.hate = Math.max(0, p.hate - tierFx.hateDown); note(p.hate ? "hateDown" : "hateGone"); }
    // 4. Disette ou ravages : les paysans restent-ils fidèles ?
    const year = st.years[dom.id] ?? {};
    if (r.outcome === "fumble" || (year.war && year.war !== "none")) {
      const t = await rollPlain({ actor, name: who, label: PASSION("loyalty"), value: p.loyalty, title });
      moodCase = "hardship";
      if (t.outcome === "critical") { p = V.check(p, "loyalty"); lines.push(L("PDVF.Manor.Village.Hardship.critical")); drift += 1; }
      else if (t.outcome === "success") lines.push(L("PDVF.Manor.Village.Hardship.success"));
      else if (t.outcome === "failure") {
        if (p.hate > 0) p = V.check(p, "hate"); else p.loyalty = Math.max(0, p.loyalty - 1);
        lines.push(L("PDVF.Manor.Village.Hardship.failure")); drift -= 1;
      } else {
        const o = V.sour(p, { ...C.hardshipFumble, newHate: await d(C.newPassion) }, C);
        p = o.p; lines.push(L("PDVF.Manor.Village.Hardship.fumble")); note(o.change, { value: p.hate || p.love }); drift -= 1;
      }
    }
    // 5. La Haine ou l'Amour parlent
    if (p.hate > 0) {
      const t = await rollPlain({ actor, name: who, label: PASSION("hate"), value: p.hate, title });
      if (t.outcome === "critical") {
        pounds -= C.grumble * manors; land += C.revoltLand; moodCase = "revolt"; drift -= 1;
        lines.push(F("PDVF.Manor.Village.Revolt", { pounds: C.grumble * manors }));
      } else if (t.outcome === "success") {
        pounds -= C.grumble * manors; moodCase = "grumble"; drift -= 1;
        lines.push(F("PDVF.Manor.Village.Grumble", { pounds: C.grumble * manors }));
      } else if (t.outcome === "fumble") { p.hate = Math.max(0, p.hate - 1); lines.push(L("PDVF.Manor.Village.HateFades")); }
      else lines.push(L("PDVF.Manor.Village.HateQuiet"));
    } else if (p.love > 0) {
      const t = await rollPlain({ actor, name: who, label: PASSION("love"), value: p.love, title });
      if (["critical", "success"].includes(t.outcome)) {
        pounds += C.goodwill * manors; if (moodCase === "calm") moodCase = "goodwill"; drift += 1;
        lines.push(F("PDVF.Manor.Village.Goodwill", { pounds: C.goodwill * manors }));
        if (t.outcome === "critical") p = V.check(p, "loyalty");
      } else if (t.outcome === "fumble") { p.love = Math.max(0, p.love - 1); lines.push(L("PDVF.Manor.Village.LoveFades")); }
      else lines.push(L("PDVF.Manor.Village.LoveQuiet"));
    }
    if (moodCase === "calm" && before.hate === 0 && p.hate > 0) moodCase = "hateBorn";
    if (moodCase === "calm" && before.love === 0 && p.love > 0) moodCase = "loveBorn";
    // 6. Croix d'expérience des passions des paysans
    const dice = {};
    for (const k of ["loyalty", "love", "hate"]) if (p.checks[k]) dice[k] = await d("1d20");
    const res = V.resolveChecks(p, dice, C);
    p = res.p;
    res.gains.forEach(k => lines.push(F("PDVF.Manor.Village.Gain", { passion: PASSION(k), value: p[k] })));
    lines.push(passionsLine(p));
    // 7. Une figure du domaine réagit
    const people = dom.system.people ?? [];
    let figure = null;
    if (people.length) {
      const index = Math.floor(Math.random() * people.length);
      const x = people[index];
      const after = drift ? V.shiftAttitude(x.attitude || "neutral", drift, m.attitudes) : (x.attitude || "neutral");
      figure = { index, name: x.name, role: x.role, quirk: x.quirk, before: x.attitude || "neutral", after };
    }
    st.mood[dom.id] = { p, lines, pounds, land, case: moodCase, figure };
    st.questions[dom.id] ??= {};
    st.questions[dom.id].village = pickQuestion(`PDVF.Manor.Story.Village.${moodCase}`);
    if (figure) st.questions[dom.id].figure = pickQuestion(`PDVF.Manor.Story.Figure.${figure.after}`);
  }
  return state;
}

/** « Loyauté 13 · Haine 9 » */
export function passionsLine(p) {
  const parts = [`${PASSION("loyalty")} ${p.loyalty}`];
  if (p.love > 0) parts.push(`${PASSION("love")} ${p.love}`);
  if (p.hate > 0) parts.push(`${PASSION("hate")} ${p.hate}`);
  return F("PDVF.Manor.Village.Now", { passions: parts.join(" · ") });
}

/** Nom d'une figure : « Aldwin, le prévôt » */
export function figureLabel(fig) {
  return F("PDVF.Manor.People.Label", { name: fig.name || "—", role: L(`PDVF.Manor.People.RoleOf.${fig.role}`) });
}

/** Payer 1 £ par manoir pour éviter la famine annoncée (payé à l'encaissement). */
export function avoidFamine(actor, state, domainId) {
  const r = lands(state).rolls[domainId];
  if (r?.harvest?.famineThreat && !lands(state).done) r.famineAvoided = true;
  return state;
}

/** Les paysans : Folklore contre Rang (motiver), ou test de Juste (les laisser en paix). */
export async function peasants(actor, state, choice, { traits = [] } = {}) {
  const st = lands(state);
  if (st.done) return state;
  const m = M();
  const manors = manorCount(actor);
  const just = Number(actor.system.traits?.just?.value) || 0;
  if (choice === "motivate" && !st.peasants) {
    if (just >= 16) return state;
    const folk = actor.getRollable("skill.folklore");
    const stationKey = resolveKey(actor, "passion:station");
    const station = stationKey ? actor.getRollable(stationKey) : null;
    const title = L("PDVF.Manor.Winter.Peasants");
    const a = await rollPlain({ actor, name: actor.name, label: folk?.label ?? L("PDVF.Skill.folklore"), value: folk?.value ?? 0, title });
    const b = await rollPlain({ actor, name: actor.name, label: station?.label ?? L("PDVF.Winter.PassionName.station"), value: station?.value ?? 10, title });
    const cmp = compareOpposed(a.result, b.result);
    if (cmp.winner === "a") st.peasants = { kind: "motivated", pounds: m.peasantry.motivated * manors, line: F("PDVF.Manor.Winter.Motivated", { pounds: m.peasantry.motivated * manors }) };
    else if (cmp.winner === "b") st.peasants = { kind: "station", pounds: 0, pending: true, line: L("PDVF.Manor.Winter.StationWins") };
    else st.peasants = { kind: "tie", pounds: 0, line: L("PDVF.Manor.Winter.Tie") };
    if (!station) st.peasants.noStation = true;
  } else if (choice === "squeeze" && st.peasants?.pending) {
    const all = R.squeezeTraits(actor.system.traits, m);
    const keys = all.filter(t => t.forced || traits.includes(t.key)).map(t => t.key);
    await checkKeys(actor, keys);
    const pounds = keys.length * m.peasantry.squeezePerTrait * manors;
    st.peasants = { kind: "squeezed", pounds, line: F("PDVF.Manor.Winter.Squeezed", { pounds, traits: keys.map(checkLabel).join(", ") || "—" }) };
  } else if (choice === "spare" && st.peasants?.pending) {
    const forced = R.squeezeTraits(actor.system.traits, m).filter(t => t.forced);
    // Un trait Célèbre (16+) impose de pressurer.
    if (forced.length) return peasants(actor, state, "squeeze", { traits: [] });
    st.peasants = { kind: "spared", pounds: 0, line: L("PDVF.Manor.Winter.NotSqueezed") };
  } else if (choice === "just" && !st.peasants) {
    const t = await rollPlain({ actor, name: actor.name, label: L("PDVF.Trait.just.left"), value: just, title: L("PDVF.Manor.Winter.Peasants") });
    if (["critical", "success"].includes(t.outcome)) await actor.markExperience("trait.just.left");
    st.peasants = { kind: "just", outcome: t.outcome, pounds: 0, line: F("PDVF.Manor.Winter.JustDone", { outcome: L(`PDVF.Outcome.${t.outcome}`) }) };
  }
  if (st.peasants && !st.peasants.pending) ask(st, "_peasants", "peasants", `PDVF.Manor.Story.Peasants.${st.peasants.kind}`);
  return state;
}

/**
 * Encaissement : fonds privés, paysans, famine évitée, charité, gages, entretien des embellissements.
 * Met à jour l'état des récoltes et le registre de chaque domaine.
 */
export async function collectLands(actor, state, { charity = {}, maintain = true } = {}) {
  const st = lands(state);
  if (st.done) return state;
  const m = M();
  const doms = domainsOf(actor);
  if (doms.some(d => !st.rolls[d.id])) { ui.notifications.warn(L("PDVF.Manor.Winter.RollAll")); return state; }
  if (doms.length && !st.mood) { ui.notifications.warn(L("PDVF.Manor.Village.First")); return state; }
  // La charité a été choisie avant d'écouter les villages.
  if (st.mood) charity = Object.fromEntries((st.moodCharity ?? []).map(k => [k, true]));
  for (const d of doms) { upgrade(st, d); if ((st.reveal[d.id] ?? 0) < 3) landReveal(actor, state, d.id); }
  const manors = manorCount(actor);
  const lines = [];
  let net = 0;
  const ruined = [];
  let wages = 0, maint = 0, famineCost = 0;
  for (const d of doms) {
    const r = st.rolls[d.id];
    const s = d.system;
    if (r.waste) lines.push(F("PDVF.Manor.Land.LineWaste", { name: d.name }));
    else {
      net += r.total;
      lines.push(F("PDVF.Manor.Winter.Line", { name: d.name, privy: num(r.total) }));
      lines.push(landLine(d.name, r.land));
      if (r.famineAvoided) famineCost += m.famine.preventCost * Math.max(1, s.manors);
      if (r.harvest.famineStarts) lines.push(F("PDVF.Manor.Winter.FamineStarts", { name: d.name }));
      if (r.harvest.famineEnds) lines.push(L("PDVF.Manor.Winter.FamineEnds"));
    }
    wages += R.staffCost(s, m);
    maint += maintain ? R.enhancementUpkeep(s, m, state.year) : 0;
    const enh = R.maintainEnhancements(d._source.system.enhancements, state.year, maintain, m);
    enh.filter(e => e.ruinedNow).forEach(e => ruined.push(e.name || L(`PDVF.Manor.Enhancement.${e.type}`)));
    const ledger = foundry.utils.deepClone(d._source.system.ledger ?? []);
    ledger.push(r.waste
      ? { year: state.year, income: 0, land: 0, note: L("PDVF.Manor.Land.Tier.waste") }
      : { year: state.year, income: r.total, land: r.land.value, note: `${L("PDVF.Skill.stewardship")} : ${L(`PDVF.Outcome.${r.outcome}`)}` });
    const changes = { "system.enhancements": enh.map(({ ruinedNow, ...e }) => e), "system.ledger": ledger };
    const mo = st.mood?.[d.id];
    if (mo && !mo.waste) {
      if (mo.pounds) { net += mo.pounds; lines.push(F(mo.pounds > 0 ? "PDVF.Manor.Village.LineGoodwill" : "PDVF.Manor.Village.LineGrumble", { name: d.name, pounds: Math.abs(mo.pounds) })); }
      if (mo.land && r.land.value > 0) {
        r.land = { ...r.land, value: Math.max(m.land.min, r.land.value + mo.land) };
        r.land.tierAfter = R.landTier(r.land.value, m).id;
        lines.push(F("PDVF.Manor.Village.LineRevolt", { name: d.name, value: r.land.value }));
        ledger.at(-1).land = r.land.value;
      }
      changes["system.peasants"] = mo.p;
      if (mo.figure) {
        const people = foundry.utils.deepClone(d._source.system.people ?? []);
        if (people[mo.figure.index]) people[mo.figure.index].attitude = mo.figure.after;
        changes["system.people"] = people;
      }
    }
    if (!r.waste) {
      changes["system.land"] = { value: r.land.value, lowYears: r.land.lowYears };
      changes["system.harvest"] = {
        fumbles: r.harvest.fumbles, famine: r.harvest.famine,
        famineNext: r.harvest.famineThreat && !r.famineAvoided, hunger: r.outcome === "fumble"
      };
    }
    await updateLinked(actor, d, changes);
  }
  const pz = st.peasants?.pending ? 0 : (st.peasants?.pounds ?? 0);
  if (pz) { net += pz; lines.push(F("PDVF.Manor.Winter.LinePeasants", { pounds: pz })); }
  if (famineCost) { net -= famineCost; lines.push(F("PDVF.Manor.Winter.LineFamine", { pounds: famineCost })); }
  const gifts = ["largesse", "poor", "church"].filter(k => charity[k]);
  if (gifts.length) {
    const cost = gifts.reduce((s, k) => s + m.charity[k].cost * manors, 0);
    net -= cost;
    lines.push(F("PDVF.Manor.Winter.LineCharity", { pounds: cost }));
    await checkKeys(actor, gifts.map(k => R.checkKey(m.charity[k].check)));
  }
  if (wages) { net -= wages; lines.push(F("PDVF.Manor.Winter.LineWages", { pounds: num(wages) })); }
  if (maint) { net -= maint; lines.push(F("PDVF.Manor.Winter.LineMaintain", { pounds: maint })); }
  ruined.forEach(n => lines.push(F("PDVF.Manor.Winter.LineRuined", { name: n })));
  await actor.update({ "system.economy.treasury": (Number(actor.system.economy.treasury) || 0) + Math.round(net * D) });
  st.done = true;
  st.net = net;
  st.charity = gifts;
  st.lines = lines;
  await postLines(actor, L("PDVF.Manor.Winter.Title"), [...lines, F("PDVF.Manor.Winter.Collected", { net: num(net) })]);
  await writeLandsChronicle(actor, state);
  return state;
}

/** Ligne de bilan de la terre : « La terre de X : Normale (12) → Pauvre (6). » */
export function landLine(name, l) {
  const tier = (v) => `${tierName(R.landTier(v, M()).id)} (${v})`;
  if (l.becameWaste) return F("PDVF.Manor.Land.LineBecameWaste", { name });
  if (!l.delta) return F("PDVF.Manor.Land.LineSame", { name, tier: tier(l.value) });
  return F("PDVF.Manor.Land.LineChange", { name, before: tier(l.before), after: tier(l.value) });
}

/** Tests annuels des embellissements (et investissements qui en donnent), avant l'expérience. */
export async function enhancementChecks(actor, state) {
  if (state.enhChecks?.done || state.xp?.done) return state;
  const keys = R.annualChecks(domainsOf(actor).map(d => d.system), state.year, M(), { pagan: isPagan(actor) });
  const rows = [];
  for (const k of keys) {
    const real = k.startsWith("passion:") ? resolveKey(actor, k) : k;
    const r = real ? actor.getRollable(real) : null;
    if (!r) { rows.push({ key: k, label: checkLabel(k), outcome: "" }); continue; }
    const t = await rollPlain({ actor, name: actor.name, label: r.label, value: r.value, title: L("PDVF.Manor.Winter.EnhRolls") });
    if (["critical", "success"].includes(t.outcome)) await actor.markExperience(real);
    rows.push({ key: k, label: r.label, outcome: t.outcome });
  }
  state.enhChecks = { done: true, rows };
  return state;
}

/** Les tests des embellissements à faire cet hiver (pour l'affichage). */
export function enhancementCheckList(actor, state) {
  return R.annualChecks(domainsOf(actor).map(d => d.system), state.year, M(), { pagan: isPagan(actor) }).map(checkLabel);
}

/** Gloire de la suite : gages des professionnels qui voyagent avec le chevalier (100 au plus). */
export function entourageGloryOf(actor) {
  const pros = domainsOf(actor).flatMap(d => d.system.professionals ?? []);
  return R.entourageGlory(pros, M());
}
