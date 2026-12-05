/**
 * Cour d'hiver du suzerain (ou cour royale) : les affaires qu'on y porte et leurs valeurs.
 * Règles reprises : faveurs (Livre du joueur, chap. 12 : demander de l'argent sans détour coûte 1 point
 * d'Honneur par 10 £ ; mariage arrangé avec une dot de terres = faveur du revenu × 20) ; refuser un titre
 * ou des terres (+250 Gloire), donner de l'argent à son seigneur (10 Gloire par £, 100 au plus ; Hommage,
 * Généreux et Matérialiste cochés), adoubement (1000 + 1 % de la Gloire du seigneur) : Livre du maître,
 * appendice A. Le reste est un choix de Claude, à confirmer : voir claude/recit-hiver-domaines.md.
 */
export const COURT = {
  /** Affaires, dans l'ordre de la fiche ; player : le joueur peut la porter ; gm : le MJ peut l'ouvrir. */
  kinds: {
    aid:       { player: true,  gm: false },
    favor:     { player: true,  gm: false },
    marriage:  { player: true,  gm: true },
    office:    { player: true,  gm: true },
    homage:    { player: true,  gm: true },
    knighting: { player: true,  gm: false },
    ransom:    { player: true,  gm: false },
    aidDue:    { player: false, gm: true },
    quarrel:   { player: true,  gm: true },
    absence:   { player: false, gm: false },
    feast:     { player: false, gm: false },
    news:      { player: false, gm: false }
  },
  /** Faveurs : 1 point d'Honneur par tranche de 10 £ demandées sans détour. */
  favorHonorPer: 10,
  /** Refuser un titre, une charge ou des terres. */
  refuseTitleGlory: 250,
  /** Donner de l'argent à son seigneur : 10 Gloire par £, 100 au plus ; cases cochées. */
  giveLord: { perPound: 10, max: 100, checks: ["passion:homage", "trait.generous.left", "trait.spiritual.right"] },
  /** Mariage arrangé : faveur = revenu de la dot de terres × 20 (à vie et transmissible) + dot en argent. */
  dowryLandFactor: 20,
  /** Adoubement : Gloire de l'écuyer. */
  knighting: { glory: 1000, lordShare: 0.01 },
  /** Passion qui naît (Hommage prêté par un chevalier qui n'en avait pas). */
  newPassion: "1D6+6",
  /** Aide due au suzerain : occasions ; legit : coutumière (les paysans la paient sans grogner). */
  occasions: {
    knighting: { legit: true },
    marriage:  { legit: true },
    ransom:    { legit: true },
    tallage:   { legit: false }
  },
  /** Aide par manoir proposée (£). */
  aidPerManor: 1,
  /** Taille du festin de Noël selon le rang du domaine de l'hôte. */
  feastSize: { vassal: "small", lordship: "small", banneret: "medium", minorBaron: "medium", baron: "large", richBaron: "large", earl: "large", king: "royal" },
  /** Gloire du duel judiciaire gagné : deux fois la compétence de l'adversaire (comme l'événement d'hiver). */
  duelFactor: 2
};

/** Montant de l'aide due (£) selon le nombre de manoirs. */
export function aidAmount(manors, perManor) {
  return Math.max(0, Math.round((Number(manors) || 0) * (Number(perManor) || 0) * 2) / 2);
}

/** Honneur perdu pour une somme demandée sans détour. */
export function favorHonorLoss(pounds, per = COURT.favorHonorPer) {
  return Math.floor((Number(pounds) || 0) / per);
}

/** Gloire d'un don d'argent au seigneur. */
export function giveLordGlory(pounds, G = COURT.giveLord) {
  return Math.min(G.max, Math.round((Number(pounds) || 0) * G.perPound));
}

/** Faveur due pour un mariage arrangé. */
export function dowryFavor(land, cash, factor = COURT.dowryLandFactor) {
  return Math.ceil((Number(land) || 0) * factor + (Number(cash) || 0));
}

/** Gloire de l'adoubement pour l'écuyer. */
export function knightingGlory(lordGlory, K = COURT.knighting) {
  return K.glory + Math.round((Number(lordGlory) || 0) * K.lordShare);
}
