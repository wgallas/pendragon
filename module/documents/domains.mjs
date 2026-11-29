/**
 * Domaines tenus par un chevalier : rang et Gloire du titre, transmission, aide du seigneur, faveurs.
 */
import { PDVF, SYSTEM_ID } from "../config.mjs";
import * as R from "../rules/domains.mjs";
import * as PV from "../rules/peasants.mjs";
import { CREATION } from "../creation/data.mjs";

const L = (k) => game.i18n.localize(k);
const F = (k, d) => game.i18n.format(k, d);

export function domainsOf(actor) {
  return actor?.items?.filter?.(i => i.type === "domaine") ?? [];
}

/** Gloire passive des domaines (Table A.2). */
export function domainGlory(actor) {
  return R.totalPassive(domainsOf(actor).map(d => d.system));
}

/** Revenu annuel des domaines (£). */
export function domainIncome(actor) {
  return R.totalIncome(domainsOf(actor).map(d => d.system));
}

/** Données d'un nouveau domaine d'un rang donné (valeurs typiques de la Table A.2). */
export function newDomainData(rank = "vassal", name = null) {
  const info = R.rankInfo(rank, PDVF.domainRanks);
  return {
    name: name ?? L("PDVF.Domain.NewName"), type: "domaine", img: `systems/${SYSTEM_ID}/icons/gear/domain.svg`,
    system: { rank, income: info.income, passiveGlory: info.passive, since: Number(game.settings.get(SYSTEM_ID, "currentYear")) || null }
  };
}

/**
 * Un chevalier reçoit (ou voit monter) un domaine : il prend la classe du rang (sans jamais
 * descendre) et la Gloire du titre, une seule fois par titre, est inscrite dans la chronique.
 */
export async function applyDomainRank(actor, domain) {
  if (actor?.type !== "chevalier" || domain?.type !== "domaine") return null;
  const titles = actor.getFlag(SYSTEM_ID, "titles") ?? [];
  const ch = R.rankChange({ rank: domain.system.rank, currentClass: actor.system.biography.knightClass, titles }, PDVF);
  const update = {};
  const lines = [];
  if (ch.knightClass) {
    update["system.biography.knightClass"] = ch.knightClass;
    lines.push(F("PDVF.Domain.ClassChanged", { name: actor.name, klass: L(`PDVF.Class.${ch.knightClass}`) }));
  }
  if (domain.system.lord && !actor.system.biography.lord) update["system.biography.lord"] = domain.system.lord;
  if (ch.title) {
    const year = Number(game.settings.get(SYSTEM_ID, "currentYear")) || null;
    const chronicle = foundry.utils.deepClone(actor._source.system.chronicle ?? []);
    chronicle.push({ year, event: F("PDVF.Domain.TitleEvent", { title: L(`PDVF.Domain.Title.${ch.title}`), domain: domain.name }), living: "", glory: ch.glory });
    update["system.chronicle"] = chronicle;
    update[`flags.${SYSTEM_ID}.titles`] = [...titles, ch.title];
    lines.push(F("PDVF.Domain.TitleGlory", { title: L(`PDVF.Domain.Title.${ch.title}`), glory: ch.glory }));
  }
  if (!Object.keys(update).length) return null;
  await actor.update(update);
  if (lines.length) {
    await ChatMessage.implementation.create({
      speaker: ChatMessage.getSpeaker({ actor }),
      content: `<div class="pdvf-card"><header class="pdvf-card-header"><h3 class="pdvf-card-title">${F("PDVF.Domain.GainedTitle", { name: actor.name, domain: domain.name })}</h3></header><ul class="pdvf-card-notes">${lines.map(l => `<li>${l}</li>`).join("")}</ul></div>`
    });
  }
  return ch;
}

/** Hooks : création ou changement de rang d'un domaine sur la fiche d'un chevalier. */
export function onDomainCreated(item, options, userId) {
  if (userId !== game.user.id || item.type !== "domaine" || item.parent?.type !== "chevalier") return;
  applyDomainRank(item.parent, item);
}
export function onDomainUpdated(item, changes, options, userId) {
  if (userId !== game.user.id || item.type !== "domaine" || item.parent?.type !== "chevalier") return;
  if (foundry.utils.hasProperty(changes, "system.rank")) applyDomainRank(item.parent, item);
}

/** Ajoute une faveur au registre du chevalier. */
export async function addFavor(actor, { direction = "owed", who = "", value = 1, reason = "" }) {
  const favors = foundry.utils.deepClone(actor._source.system.favors ?? []);
  favors.push({ direction, who, value, reason, year: Number(game.settings.get(SYSTEM_ID, "currentYear")) || null, settled: false });
  return actor.update({ "system.favors": favors });
}

/** Transmet un fief à un autre chevalier (l'héritier) ; le don retourne au seigneur. */
export async function transferDomain(domain, heir) {
  const holder = domain.parent;
  if (!holder || !heir || heir.type !== "chevalier") return null;
  const data = domain.toObject();
  delete data._id;
  const year = Number(game.settings.get(SYSTEM_ID, "currentYear")) || null;
  data.system.ledger = [...(data.system.ledger ?? []), { year, income: 0, note: F("PDVF.Domain.Inherited", { from: holder.name }) }];
  data.system.since = year;
  const [created] = await heir.createEmbeddedDocuments("Item", [data]);
  await domain.delete();
  return created;
}

/** Rend un don au seigneur : le domaine quitte la fiche (une copie reste dans les objets du monde si le MJ le fait). */
export async function returnDomain(domain) {
  const holder = domain.parent;
  if (!holder) return null;
  if (game.user.isGM) {
    const data = domain.toObject();
    delete data._id;
    data.system.ledger = [...(data.system.ledger ?? []), { year: Number(game.settings.get(SYSTEM_ID, "currentYear")) || null, income: 0, note: F("PDVF.Domain.Returned", { from: holder.name }) }];
    await Item.implementation.create(data);
  }
  await domain.delete();
  return true;
}

/* -------------------------------------------- */
/*  Le manoir (Livre des Nobles, chap. 3)        */
/* -------------------------------------------- */

/** Libellé d'une clé d'attribut : « trait.chaste.left », « skill.hunting », « passion:devotion ». */
export function checkLabel(key) {
  if (!key) return "";
  if (key.startsWith("passion:")) {
    const id = key.slice(8).replace("*", "");
    const k = `PDVF.Winter.PassionName.${id}`;
    return game.i18n.has(k) ? L(k) : id.charAt(0).toUpperCase() + id.slice(1);
  }
  const [kind, id, side] = key.split(".");
  if (kind === "trait") return L(`PDVF.Trait.${id}.${side}`);
  if (kind === "skill") return L(`PDVF.Skill.${id}`);
  return key;
}

/** Paie une somme (£) du trésor d'un chevalier ; refuse si le trésor ne suffit pas. */
export async function payFromTreasury(actor, pounds) {
  const t = Number(actor.system.economy?.treasury) || 0;
  const cost = Math.round((Number(pounds) || 0) * 240);
  if (cost > t) {
    ui.notifications.warn(F("PDVF.Manor.NotEnough", { treasury: `${Math.floor(t / 240)} £` }));
    return false;
  }
  await actor.update({ "system.economy.treasury": t - cost });
  return true;
}

/** Jet de 1D20 sur une table du manoir, affiché dans le chat ; rend l'entrée tirée. */
export async function rollTable(domain, list) {
  const M = PDVF.manor;
  const table = { investments: M.investments, enhancements: M.enhancements, improvements: M.improvements, features: M.features }[list];
  if (!table) return null;
  const roll = await new Roll("1d20").evaluate();
  const entry = R.tableEntry(table, roll.total);
  const prefix = { investments: "Investment", enhancements: "Enhancement", improvements: "Improvement", features: "Feature" }[list];
  const label = entry ? L(`PDVF.Manor.${prefix}.${entry.id}`) : "—";
  const period = entry?.period ? ` (${L(`PDVF.Manor.PeriodReq.${entry.period}`)})` : "";
  await roll.toMessage({ speaker: ChatMessage.getSpeaker({ actor: domain.parent ?? undefined }), flavor: `${domain.name} — ${L(`PDVF.Manor.Section.${list}`)} : ${label}${period}` });
  return entry;
}

/* -------------------------------------------- */
/*  Gens du domaine et voisins                   */
/* -------------------------------------------- */

const pick = (list) => list[Math.floor(Math.random() * list.length)];

/** Le seigneur du domaine (le chevalier qui le tient), s'il y en a un. */
function lordOf(domain) {
  return domain.parent?.type === "chevalier" ? domain.parent : null;
}

/**
 * Attitude envers le seigneur : 3D6 + modificateurs (traits du seigneur à 16+, passions des paysans pour
 * les gens du domaine, même suzerain pour un voisin). Le jet part dans le chat.
 */
async function rollAttitude(domain, kind, extra, label) {
  const m = PDVF.manor;
  const lord = lordOf(domain);
  const mod = PV.attitudeModifier(lord?.system.traits ?? {}, m.attitudes[kind], extra);
  const roll = await new Roll(`3d6${mod ? (mod > 0 ? ` + ${mod}` : ` - ${Math.abs(mod)}`) : ""}`).evaluate();
  const attitude = PV.attitudeFor(roll.total, m.attitudes);
  await roll.toMessage({
    speaker: ChatMessage.getSpeaker({ actor: lord ?? undefined }),
    flavor: `${label} — ${L(`PDVF.Manor.Attitude.${attitude}`)}`
  });
  return attitude;
}

/** Une figure du domaine (rôle donné ou tiré au hasard), avec son nom, son trait marquant et son attitude. */
export async function drawPerson(domain, role = null, rows = null) {
  const m = PDVF.manor;
  const P = m.people;
  const taken = new Set((rows ?? domain.system.people ?? []).map(x => x.role));
  role ??= pick(P.others.filter(r => !taken.has(r)).length ? P.others.filter(r => !taken.has(r)) : P.others);
  const lord = lordOf(domain);
  if (role === "priest" && lord && (lord.system.biography?.religion || "christian") !== "christian") role = "druid";
  const names = PDVF.creation?.names ?? CREATION.names;
  const name = pick(P.female.includes(role) ? names.female : names.male) ?? "";
  const used = new Set((rows ?? domain.system.people ?? []).map(x => x.quirk));
  const quirks = Array.from({ length: P.quirks }, (_, i) => L(`PDVF.Manor.People.Quirk.${i + 1}`));
  const quirk = pick(quirks.filter(q => !used.has(q)).length ? quirks.filter(q => !used.has(q)) : quirks);
  const pz = PV.peasantsOf(domain.system, m.village);
  const extra = pz.love > 0 ? m.attitudes.love : pz.hate > 0 ? m.attitudes.hate : 0;
  const label = F("PDVF.Manor.People.Label", { name, role: L(`PDVF.Manor.People.RoleOf.${role}`) });
  const attitude = await rollAttitude(domain, "people", extra, label);
  return { role, name, quirk, attitude, notes: "" };
}

/** Les gens du domaine : le prévôt, le prêtre et deux autres figures (seulement celles qui manquent). */
export async function drawPeople(domain) {
  const P = PDVF.manor.people;
  const rows = foundry.utils.deepClone(domain._source.system.people ?? []);
  for (const role of P.always) {
    const r = role === "priest" ? ["priest", "druid"] : [role];
    if (!rows.some(x => r.includes(x.role))) rows.push(await drawPerson(domain, role, rows));
  }
  while (rows.length < P.count) rows.push(await drawPerson(domain, null, rows));
  return domain.update({ "system.people": rows });
}

/** Un voisin : un chevalier des environs et son attitude (même suzerain : +3). */
export async function drawNeighbor(domain, { sameLord = true } = {}) {
  const m = PDVF.manor;
  const name = F("PDVF.Manor.Neighbor.Sir", { name: pick((PDVF.creation?.names ?? CREATION.names).male) });
  const attitude = await rollAttitude(domain, "neighbors", sameLord ? m.attitudes.sameLord : 0, name);
  const rows = foundry.utils.deepClone(domain._source.system.neighbors ?? []);
  rows.push({ name, holding: "", attitude, notes: "" });
  return domain.update({ "system.neighbors": rows });
}
