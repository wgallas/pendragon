/**
 * Charges de la maison d'un seigneur (variante du système, d'après le Book of the Warlord, Table 3.3
 * « Baronial Officers » et Table 3.4 « Pay Bonus », le Lordly Domains (châtelain, intendant) et le
 * Book of the Entourage (Gloire annuelle des officiers)). Un personnage, PJ ou PNJ, y est glissé.
 *
 * - group : family (famille du seigneur), great (grands offices), household (maison).
 * - skill : compétence clé, cochée chaque hiver pour le chevalier qui tient la charge.
 * - pay : pension (£ par an) selon la colonne de la Table 3.4 (domaine de 100 £, 300 £, 1000 £).
 * Les charges du maître d'armes, du héraut et de l'envoyé ne sont pas dans la table : valeurs du système.
 */
export const OFFICES = {
  list: [
    { id: "lady", group: "family" },
    { id: "heir", group: "family" },
    { id: "guardian", group: "family" },
    { id: "seneschal", group: "great", skill: "stewardship", pay: [1, 3, 5] },
    { id: "marshal", group: "great", skill: "battle", pay: [1, 3, 5] },
    { id: "constable", group: "great", skill: "horsemanship", pay: [1, 3, 5] },
    { id: "castellan", group: "great", skill: "battle", pay: [0, 3, 3] },
    { id: "champion", group: "great", skill: "charge", pay: [0, 2, 3] },
    { id: "masterAtArms", group: "great", skill: "sword", pay: [1, 2, 3] },
    { id: "chamberlain", group: "great", skill: "courtesy", pay: [0, 1, 3] },
    { id: "steward", group: "household", skill: "stewardship", pay: [0, 1, 1] },
    { id: "butler", group: "household", skill: "courtesy", pay: [0, 0, 3] },
    { id: "huntsman", group: "household", skill: "hunting", pay: [0, 0, 2] },
    { id: "chaplain", group: "household", skill: "religion", pay: [1, 1, 1] },
    { id: "almoner", group: "household", skill: "religion", pay: [0, 0, 1] },
    { id: "clerk", group: "household", skill: "literacy", pay: [0, 1, 2] },
    { id: "herald", group: "household", skill: "recognize", pay: [0, 1, 2] },
    { id: "envoy", group: "household", skill: "orate", pay: [0, 1, 2] }
  ],
  /** Colonne de la Table 3.4 selon le rang du domaine ; en dessous du banneret, ni pension ni Gloire de charge. */
  payColumn: { banneret: 0, minorBaron: 0, baron: 1, richBaron: 1, earl: 2, king: 2 },
  /** Gloire annuelle d'un grand office (Book of the Entourage : 50). */
  yearlyGlory: 50,
  /** Gloire à la nomination d'un grand office : une part de la Gloire du titre du seigneur (Lordly Domains : 1/10). */
  appointShare: 0.1,
  /** Charges qui testent la Gestion du domaine à l'hiver. */
  stewards: ["seneschal", "steward"]
};
