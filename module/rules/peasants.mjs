/**
 * Les gens d'un domaine (variante du système, d'après Lordly Domains et Book of the Warlord).
 * - Les paysans, personnage collectif : Loyauté (Seigneur), et soit Amour (Seigneur), soit Haine (Seigneur).
 * - Les gens nommés (prévôt, meunier, prêtre…) et les voisins : une attitude envers le seigneur,
 *   tirée sur 3D6 avec des modificateurs (table « Amis et ennemis »).
 * Module pur : les dés sont passés en arguments.
 */

/** Passions des paysans d'un domaine (valeurs par défaut si jamais suivies). */
export function peasantsOf(sys, P) {
  const p = sys?.peasants ?? {};
  const n = (v, d) => (Number.isFinite(Number(v)) ? Math.max(0, Math.round(Number(v))) : d);
  return {
    loyalty: n(p.loyalty, P.start.loyalty), love: n(p.love, 0), hate: n(p.hate, 0),
    checks: { loyalty: !!p.checks?.loyalty, love: !!p.checks?.love, hate: !!p.checks?.hate }
  };
}

const clamp = (v, P) => Math.max(0, Math.min(P.max, v));

/**
 * Les paysans s'aigrissent : l'Amour baisse s'il y en a ; sinon la Haine monte, ou naît.
 * @param {number} hateUp hausse de la Haine
 * @param {number} loveDown baisse de l'Amour
 * @param {number} newHate valeur d'une Haine qui naît (1D6+6, déjà lancé)
 * @returns {{p:object, change:string}} change : loveDown, hateUp, hateBorn
 */
export function sour(p0, { hateUp = 2, loveDown = 1, newHate = 9 }, P) {
  const p = structuredClone(p0);
  if (p.love > 0) { p.love = clamp(p.love - loveDown, P); return { p, change: p.love > 0 ? "loveDown" : "loveGone" }; }
  if (p.hate > 0) { p.hate = clamp(p.hate + hateUp, P); return { p, change: "hateUp" }; }
  p.hate = clamp(newHate, P);
  return { p, change: "hateBorn" };
}

/**
 * Les paysans s'adoucissent : la Haine baisse s'il y en a ; sinon l'Amour monte, ou naît quand la Loyauté
 * est Célèbre (16 et plus).
 * @returns {{p:object, change:string}} change : hateDown, hateGone, loveUp, loveBorn, none
 */
export function sweeten(p0, { hateDown = 1, loveUp = 1, newLove = 9 }, P) {
  const p = structuredClone(p0);
  if (p.hate > 0) { p.hate = clamp(p.hate - hateDown, P); return { p, change: p.hate > 0 ? "hateDown" : "hateGone" }; }
  if (p.love > 0) { p.love = clamp(p.love + loveUp, P); return { p, change: "loveUp" }; }
  if (p.loyalty >= P.loveFromLoyalty) { p.love = clamp(newLove, P); return { p, change: "loveBorn" }; }
  return { p, change: "none" };
}

/** Une croix d'expérience sur une passion des paysans. */
export function check(p0, key) {
  const p = structuredClone(p0);
  if (key === "loyalty" || p[key] > 0) p.checks[key] = true;
  return p;
}

/**
 * Croix d'expérience résolues (procédure d'hiver) : 1D20 au-dessus de la valeur (ou 20) → +1.
 * @param {object} dice { loyalty, love, hate } : les D20 lancés pour les passions cochées
 * @returns {{p:object, gains:string[]}}
 */
export function resolveChecks(p0, dice, P) {
  const p = structuredClone(p0);
  const gains = [];
  for (const key of ["loyalty", "love", "hate"]) {
    if (!p.checks[key]) continue;
    const d = Number(dice[key]) || 0;
    if (p[key] > 0 && (d > p[key] || d === 20)) { p[key] = clamp(p[key] + 1, P); gains.push(key); }
    p.checks[key] = false;
  }
  return { p, gains };
}

/* -------------------------------------------- */
/*  Attitudes : gens du domaine et voisins       */
/* -------------------------------------------- */

/** Palier d'attitude pour un total de 3D6 modifié (hostile, wary, neutral, trusting, devoted). */
export function attitudeFor(total, A) {
  return (A.table.find(r => total <= r.max) ?? A.table.at(-1)).id;
}

/**
 * Modificateurs du tirage d'une attitude envers le seigneur.
 * @param {object} traits traits du seigneur (valeur du côté gauche)
 * @param {object[]} rules [{ trait, plus, minus }] : +plus si le côté gauche est à 16+, −minus si le droit l'est
 * @param {number} extra autres modificateurs (passion des paysans, même suzerain…)
 */
export function attitudeModifier(traits, rules, extra = 0) {
  let mod = extra;
  for (const r of rules) {
    const raw = traits?.[r.trait]?.value;
    if (raw === undefined || raw === null || raw === "") continue; // pas de seigneur connu
    const left = Number(raw) || 0;
    if (left >= 16) mod += r.plus;
    else if (20 - left >= 16) mod -= r.minus;
  }
  return mod;
}

/** Un cran d'attitude de plus (+1) ou de moins (−1), borné. */
export function shiftAttitude(id, delta, A) {
  const order = A.table.map(r => r.id);
  const i = Math.max(0, order.indexOf(id));
  return order[Math.max(0, Math.min(order.length - 1, i + Math.sign(delta)))];
}
