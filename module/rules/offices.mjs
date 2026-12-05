/**
 * Charges de la maison d'un seigneur et hiérarchie des domaines (règles pures).
 * Voir module/domain/offices.mjs pour les sources et les valeurs.
 */

/** Définition d'une charge. */
export function officeDef(id, O) {
  return O.list.find(o => o.id === id) ?? null;
}

/** Colonne de la Table 3.4 pour le rang du domaine du seigneur (null : pas de pension ni de Gloire de charge). */
export function payColumn(rank, O) {
  const c = O.payColumn[rank];
  return Number.isInteger(c) ? c : null;
}

/** Pension annuelle (£) d'une charge chez un seigneur de ce rang. */
export function officePay(id, rank, O) {
  const def = officeDef(id, O);
  const col = payColumn(rank, O);
  if (!def?.pay || col === null) return 0;
  return def.pay[col] ?? 0;
}

/** Gloire annuelle d'une charge (grands offices, seigneur banneret ou plus). */
export function officeYearlyGlory(id, rank, O) {
  const def = officeDef(id, O);
  return def?.group === "great" && payColumn(rank, O) !== null ? O.yearlyGlory : 0;
}

/**
 * Gloire de la nomination à un grand office : une part de la Gloire du titre du seigneur.
 * @param {object} C { domainRanks, titleGlory, offices }
 */
export function appointGlory(id, rank, C) {
  const def = officeDef(id, C.offices);
  if (def?.group !== "great") return 0;
  const title = (C.domainRanks[rank] ?? C.domainRanks.vassal).title;
  return Math.round((C.titleGlory[title] ?? 0) * C.offices.appointShare);
}

/**
 * Chaîne des suzerains d'un domaine : le domaine dont il est tenu, puis celui dont ce dernier est tenu…
 * S'arrête sur un lien manquant, une boucle, ou au-delà de `max` niveaux.
 * @param {object} domain un domaine ({ uuid, system: { liege } })
 * @param {(uuid:string)=>object|null} resolve retrouve un domaine par son UUID
 * @returns {object[]} les domaines suzerains, du plus proche au plus lointain
 */
export function liegeChain(domain, resolve, max = 12) {
  const out = [];
  const seen = new Set([domain?.uuid]);
  let cur = domain;
  while (cur?.system?.liege && out.length < max) {
    const next = resolve(cur.system.liege);
    if (!next || seen.has(next.uuid)) break;
    out.push(next);
    seen.add(next.uuid);
    cur = next;
  }
  return out;
}

/** Ce domaine peut-il être tenu de `liege` sans créer de boucle ? */
export function canHoldFrom(domain, liege, resolve) {
  if (!domain || !liege || domain.uuid === liege.uuid) return false;
  return !liegeChain(liege, resolve).some(d => d.uuid === domain.uuid);
}
