/**
 * Domaines (acteurs) : seigneur et suzerains, charges de la maison, rang et Gloire du titre,
 * transmission, faveurs, conversion des anciens objets.
 */
import { PDVF, SYSTEM_ID } from "../config.mjs";
import * as R from "../rules/domains.mjs";
import * as PV from "../rules/peasants.mjs";
import * as RO from "../rules/offices.mjs";
import { CREATION } from "../creation/data.mjs";

const L = (k) => game.i18n.localize(k);
const F = (k, d) => game.i18n.format(k, d);

/* -------------------------------------------- */
/*  Domaines-acteurs : seigneur, suzerains, charges */
/* -------------------------------------------- */

const uuidOf = (u) => (u ? globalThis.fromUuidSync?.(u) ?? null : null);
const year = () => Number(game.settings.get(SYSTEM_ID, "currentYear")) || null;

/** Tous les domaines du monde (acteurs). */
export function allDomains() {
  return game.actors?.filter?.(a => a.type === "domaine") ?? [];
}

/** Domaines dont cet acteur est le seigneur. */
export function domainsOf(actor) {
  if (!actor?.uuid) return [];
  return allDomains().filter(d => d.system.holder && d.system.holder === actor.uuid);
}

/** Un domaine tenu par ce chevalier, retrouvé par son identifiant. */
export function domainById(actor, id) {
  return domainsOf(actor).find(d => d.id === id) ?? null;
}

/** Le seigneur d'un domaine (acteur), s'il en a un. */
export function holderOf(domain) {
  return uuidOf(domain?.system?.holder);
}

/** Le domaine dont celui-ci est tenu. */
export function liegeOf(domain) {
  const d = uuidOf(domain?.system?.liege);
  return d?.type === "domaine" ? d : null;
}

/** Les suzerains d'un domaine, du plus proche au plus lointain. */
export function liegeChainOf(domain) {
  return RO.liegeChain(domain, (u) => { const d = uuidOf(u); return d?.type === "domaine" ? d : null; });
}

/** Les domaines tenus de celui-ci. */
export function vassalsOf(domain) {
  return allDomains().filter(d => d.system.liege && d.system.liege === domain.uuid);
}

/** Nom du suzerain d'un domaine : le seigneur du domaine dont il est tenu, sinon le nom saisi. */
export function suzerainName(domain) {
  const liege = liegeOf(domain);
  return holderOf(liege)?.name || liege?.name || domain?.system?.lord || "";
}

/** Charges tenues par un acteur, dans tous les domaines du monde. */
export function officesHeldBy(actor) {
  if (!actor?.uuid) return [];
  return allDomains().flatMap(d => (d.system.offices ?? [])
    .map((row, index) => ({ domain: d, index, row }))
    .filter(x => x.row.uuid === actor.uuid));
}

/** Le premier personnage d'une charge d'un domaine (acteur, ou un simple nom). */
export function officeHolder(domain, office) {
  const row = (domain?.system?.offices ?? []).find(r => r.office === office && (r.uuid || r.name));
  if (!row) return null;
  const actor = uuidOf(row.uuid);
  return { row, actor, name: actor?.name ?? row.name };
}

/** Dossier « Domaines » de l'onglet Acteurs (créé par le MJ). */
async function domainFolder() {
  if (!game.user.isGM) return null;
  const name = L("PDVF.Domain.Folder");
  return game.folders.find(f => f.type === "Actor" && f.name === name)
    ?? Folder.implementation.create({ name, type: "Actor", color: "#3A4F2A" });
}

/** Droits d'un domaine : les joueurs de son seigneur en sont propriétaires. */
function ownershipFor(holder) {
  const ownership = { default: CONST.DOCUMENT_OWNERSHIP_LEVELS.NONE };
  for (const u of game.users ?? []) {
    if (!u.isGM && holder?.testUserPermission?.(u, "OWNER")) ownership[u.id] = CONST.DOCUMENT_OWNERSHIP_LEVELS.OWNER;
  }
  if (!game.user.isGM) ownership[game.user.id] = CONST.DOCUMENT_OWNERSHIP_LEVELS.OWNER;
  return ownership;
}

/** Crée un domaine (acteur), tenu par `holder` s'il est donné. */
export async function createDomain(holder = null, rank = "vassal", name = null) {
  if (!game.user.can("ACTOR_CREATE")) { ui.notifications.warn(L("PDVF.Domain.NoCreatePermission")); return null; }
  const data = newDomainData(rank, name);
  data.system.holder = holder?.uuid ?? "";
  data.ownership = ownershipFor(holder);
  const folder = await domainFolder();
  if (folder) data.folder = folder.id;
  return Actor.implementation.create(data);
}

/** Rattache un domaine à un seigneur (ou le libère avec `null`). */
export async function setHolder(domain, holder, note = null) {
  const ledger = foundry.utils.deepClone(domain._source.system.ledger ?? []);
  if (note) ledger.push({ year: year(), income: 0, land: null, note });
  const changes = { "system.holder": holder?.uuid ?? "", "system.ledger": ledger };
  if (holder) changes["system.since"] = year();
  // L'héritier qui devient seigneur quitte sa charge d'héritier.
  const offices = foundry.utils.deepClone(domain._source.system.offices ?? []).filter(r => !(holder && r.office === "heir" && r.uuid === holder.uuid));
  changes["system.offices"] = offices;
  return domain.update(changes);
}

/**
 * Accorde la Gloire de nomination aux chevaliers nouvellement nommés à un grand office
 * (une seule fois par domaine et par charge), inscrite dans leur chronique.
 */
export async function awardAppointments(domain) {
  for (const row of domain.system.offices ?? []) {
    const knight = uuidOf(row.uuid);
    if (knight?.type !== "chevalier") continue;
    const key = `${domain.uuid}:${row.office}`;
    const done = knight.getFlag(SYSTEM_ID, "appointments") ?? [];
    if (done.includes(key)) continue;
    const glory = RO.appointGlory(row.office, domain.system.rank, PDVF);
    const update = { [`flags.${SYSTEM_ID}.appointments`]: [...done, key] };
    const office = L(`PDVF.Office.${row.office}`);
    if (glory) {
      const chronicle = foundry.utils.deepClone(knight._source.system.chronicle ?? []);
      chronicle.push({ year: year(), event: F("PDVF.Office.AppointEvent", { office, domain: domain.name }), living: "", glory });
      update["system.chronicle"] = chronicle;
    }
    await knight.update(update);
    if (glory) await ChatMessage.implementation.create({
      speaker: ChatMessage.getSpeaker({ actor: knight }),
      content: `<div class="pdvf-card"><header class="pdvf-card-header"><h3 class="pdvf-card-title">${F("PDVF.Office.Appointed", { name: knight.name, office, domain: domain.name })}</h3></header><ul class="pdvf-card-notes"><li>${F("PDVF.Office.AppointGlory", { glory })}</li></ul></div>`
    });
  }
}

/**
 * Droits d'un domaine après un changement de seigneur ou de charges (MJ actif) : les joueurs du seigneur
 * en sont propriétaires ; ceux des personnages qui y tiennent une charge l'observent. À un changement de
 * seigneur, les anciens propriétaires qui ne le sont plus redeviennent observateurs.
 */
export async function syncDomainOwnership(domain, { holderChanged = false } = {}) {
  if (!game.users.activeGM?.isSelf) return;
  const O = CONST.DOCUMENT_OWNERSHIP_LEVELS;
  const holder = holderOf(domain);
  const officers = (domain.system.offices ?? []).map(r => uuidOf(r.uuid)).filter(Boolean);
  const ownership = foundry.utils.deepClone(domain._source.ownership ?? {});
  let changed = false;
  for (const u of game.users) {
    if (u.isGM) continue;
    const cur = ownership[u.id] ?? O.INHERIT;
    let next = cur;
    if (holder?.testUserPermission(u, "OWNER")) next = O.OWNER;
    else {
      const officer = officers.some(a => a.testUserPermission(u, "OWNER"));
      if (cur === O.OWNER && holderChanged) next = O.OBSERVER;
      else if (officer && (cur === O.INHERIT || cur < O.OBSERVER)) next = O.OBSERVER;
    }
    if (next !== cur) { ownership[u.id] = next; changed = true; }
  }
  if (changed) await domain.update({ ownership });
}

/** Hooks : un domaine-acteur créé ou modifié (seigneur, rang, charges). */
export function onDomainActorChanged(domain, changes, userId, created = false) {
  if (domain.type !== "domaine") return;
  const holderChanged = created || foundry.utils.hasProperty(changes ?? {}, "system.holder");
  const rankChanged = created || foundry.utils.hasProperty(changes ?? {}, "system.rank");
  const officesChanged = created || foundry.utils.hasProperty(changes ?? {}, "system.offices");
  const holder = holderOf(domain);
  const author = game.users.get(userId);
  // Titre et classe du seigneur : chez l'auteur du changement s'il possède le chevalier, sinon chez le MJ actif.
  if ((holderChanged || rankChanged) && holder?.type === "chevalier") {
    const mine = userId === game.user.id && holder.isOwner;
    const gm = game.users.activeGM?.isSelf && !holder.testUserPermission(author, "OWNER");
    if (mine || gm) applyDomainRank(holder, domain);
  }
  if (officesChanged && game.users.activeGM?.isSelf) awardAppointments(domain);
  if (holderChanged || officesChanged) syncDomainOwnership(domain, { holderChanged: holderChanged && !created });
  refreshKnightSheets();
}

/** Les fiches de chevalier ouvertes montrent domaines et charges : on les redessine. */
export function refreshKnightSheets() {
  for (const app of foundry.applications.instances?.values?.() ?? []) {
    if (app.document?.documentName === "Actor" && ["chevalier", "domaine"].includes(app.document.type) && app.rendered) app.render();
  }
}

/* -------------------------------------------- */
/*  Conversion des anciens objets « domaine »    */
/* -------------------------------------------- */

/**
 * Une fois par monde (MJ) : chaque objet « domaine » (posé sur un chevalier, ou dans les objets du monde)
 * devient un acteur ; son ancien porteur en est le seigneur. Les objets sont gardés, marqués « converti ».
 */
export async function migrateDomainItems() {
  if (!game.user.isGM || !game.users.activeGM?.isSelf) return 0;
  const items = [
    ...game.items.filter(i => i.type === "domaine"),
    ...game.actors.flatMap(a => a.items.filter(i => i.type === "domaine"))
  ].filter(i => !i.getFlag(SYSTEM_ID, "converted"));
  if (!items.length) return 0;
  const folder = await domainFolder();
  let n = 0;
  for (const item of items) {
    const holder = item.parent ?? null;
    const data = item.toObject();
    const actorData = {
      name: data.name, type: "domaine", img: data.img, folder: folder?.id ?? null,
      system: { ...data.system, holder: holder?.uuid ?? "" },
      ownership: holder ? ownershipFor(holder) : { default: CONST.DOCUMENT_OWNERSHIP_LEVELS.NONE },
      prototypeToken: { name: data.name, actorLink: true, texture: { src: data.img } },
      flags: { [SYSTEM_ID]: { fromItem: item.uuid } }
    };
    // L'intendant saisi sur l'ancien objet devient la charge d'intendant.
    const st = data.system.steward;
    if (st?.name) actorData.system.offices = [{ office: "steward", uuid: "", name: st.name, since: null, notes: "" }];
    const created = await Actor.implementation.create(actorData, { pdvfMigration: true });
    if (!created) continue;
    await item.setFlag(SYSTEM_ID, "converted", created.uuid);
    n++;
  }
  ui.notifications.info(F("PDVF.Domain.Migrated", { n }));
  return n;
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
    prototypeToken: { actorLink: true },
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
  const suzerain = suzerainName(domain);
  if (suzerain && !actor.system.biography.lord) update["system.biography.lord"] = suzerain;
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

/** Ajoute une faveur au registre du chevalier. */
export async function addFavor(actor, { direction = "owed", who = "", value = 1, reason = "" }) {
  const favors = foundry.utils.deepClone(actor._source.system.favors ?? []);
  favors.push({ direction, who, value, reason, year: Number(game.settings.get(SYSTEM_ID, "currentYear")) || null, settled: false });
  return actor.update({ "system.favors": favors });
}

/** Transmet un fief à son héritier : il en devient le seigneur (le domaine garde toute son histoire). */
export async function transferDomain(domain, heir) {
  const holder = holderOf(domain);
  if (!heir || heir.type !== "chevalier") return null;
  await setHolder(domain, heir, F("PDVF.Domain.Inherited", { from: holder?.name ?? "—" }));
  return domain;
}

/** Rend un don : le domaine n'a plus de seigneur (il revient au suzerain, qui le confiera à un autre). */
export async function returnDomain(domain) {
  const holder = holderOf(domain);
  await setHolder(domain, null, F("PDVF.Domain.Returned", { from: holder?.name ?? "—" }));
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
  await roll.toMessage({ speaker: ChatMessage.getSpeaker({ actor: holderOf(domain) ?? domain }), flavor: `${domain.name} — ${L(`PDVF.Manor.Section.${list}`)} : ${label}${period}` });
  return entry;
}

/* -------------------------------------------- */
/*  Gens du domaine et voisins                   */
/* -------------------------------------------- */

const pick = (list) => list[Math.floor(Math.random() * list.length)];

/** Le seigneur du domaine (le chevalier qui le tient), s'il y en a un. */
function lordOf(domain) {
  const h = holderOf(domain);
  return h?.system?.traits ? h : null;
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
