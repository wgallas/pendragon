/**
 * Données de référence du système.
 * Tout ce qui dépend de la culture ou de la religion est décrit ici sous forme
 * de données, pour pouvoir ajouter d'autres cultures sans toucher à la logique.
 */

import { OFFICES } from "./domain/offices.mjs";
import { MANOR } from "./domain/tables.mjs";

export const SYSTEM_ID = "pendragon-vf";

export const PDVF = {};

/** Caractéristiques (identifiants neutres, libellés dans lang/fr.json). */
PDVF.characteristics = ["siz", "dex", "str", "con", "app"];

/**
 * Compétences de base. `group` : general | combat.
 * L'ordre d'affichage est alphabétique selon le libellé traduit.
 */
PDVF.skills = {
  awareness: { group: "general" },
  chirurgery: { group: "general" },
  compose: { group: "general" },
  courtesy: { group: "general" },
  dancing: { group: "general" },
  falconry: { group: "general" },
  fashion: { group: "general" },
  firstAid: { group: "general" },
  flirting: { group: "general" },
  folklore: { group: "general" },
  gaming: { group: "general" },
  hunting: { group: "general" },
  industry: { group: "general" },
  intrigue: { group: "general" },
  literacy: { group: "general" },
  orate: { group: "general" },
  playInstrument: { group: "general" },
  recognize: { group: "general" },
  religion: { group: "general" },
  singing: { group: "general" },
  stewardship: { group: "general" },
  battle: { group: "combat" },
  horsemanship: { group: "combat" },
  bow: { group: "combat" },
  brawling: { group: "combat" },
  charge: { group: "combat" },
  crossbow: { group: "combat" },
  greatWeapon: { group: "combat" },
  hafted: { group: "combat" },
  spear: { group: "combat" },
  sword: { group: "combat" },
  thrown: { group: "combat" }
};

/** Les treize paires de traits : la valeur stockée est celle du trait de gauche. */
PDVF.traits = [
  "chaste", "trusting", "spiritual", "energetic", "generous", "honest", "forgiving",
  "just", "merciful", "modest", "prudent", "temperate", "valorous"
];

/** Cours de passions et plafond de la somme d'une cour. */
PDVF.passionCourts = ["fidelitas", "fervor", "adoratio", "civilitas"];
PDVF.passionCourtMax = 40;

/**
 * Religions : vertus exprimées en « trait.côté ».
 * `religiousBonus` : bénéfice de l'idéal du chevalier Religieux de cette religion (Livre du maître,
 * chap. 4 : chrétien p. 68, païen p. 84, barbare p. 97, odiniste p. 100) ; clés des effets d'idéaux
 * (voir PDVF.ideals).
 * D'autres religions pourront être ajoutées ici (ou par un module) sans autre changement.
 */
PDVF.religions = {
  christian: {
    label: "PDVF.Religion.christian",
    deity: "Dévotion (Dieu)",
    virtues: ["chaste.left", "spiritual.left", "forgiving.left", "merciful.left", "modest.left", "temperate.left"],
    religiousBonus: { hp: 4 }
  },
  pagan: {
    label: "PDVF.Religion.pagan",
    deity: "Dévotion (Dieux)",
    virtues: ["spiritual.left", "energetic.left", "modest.right", "generous.left", "honest.left", "chaste.right"],
    // Le Livre du joueur (p. 127) ajoute « Dégâts +2 » ; on suit le Livre du maître (choix de l'utilisateur).
    religiousBonus: { healRate: 2 }
  },
  odinist: {
    label: "PDVF.Religion.odinist",
    deity: "Dévotion (Dieux)",
    virtues: ["temperate.right", "modest.right", "generous.left", "spiritual.right", "prudent.right", "valorous.left"],
    religiousBonus: { damageDice: 1 }
  },
  barbarian: {
    label: "PDVF.Religion.barbarian",
    deity: "Dévotion (Dieux)",
    virtues: ["just.right", "spiritual.left", "modest.right", "honest.left", "trusting.right", "forgiving.right"],
    religiousBonus: { move: 10, healRate: 1 }
  }
};

/**
 * Idéaux (Livre du joueur, chap. 6, p. 126–128 ; chevalier Maléfique : Livre du maître, p. 83).
 * Les bénéfices sont acquis dès que les conditions sont remplies, et perdus dès qu'elles ne le sont plus.
 * Conditions :
 * - traits + total : somme minimale des traits listés (« trait.côté ») ; `directed` : traits auxquels
 *   s'ajoute le meilleur trait dirigé du même nom (le Croyant du Romantique, dirigé vers l'être aimé) ;
 * - virtues : valeur minimale de chacune des vertus de la religion du chevalier ;
 * - passions : motif en tête du nom (sans accents ni casse), meilleure valeur s'il y en a plusieurs ;
 * - skills : compétences de la fiche.
 * Effets (cumulables entre idéaux) : hp, healRate, move, damageDice, armor (armure de vertu) ;
 * `religion: true` ajoute le `religiousBonus` de la religion du chevalier.
 * glory : Gloire passive annuelle. invoke : passion invocable seulement avec l'idéal.
 * protection : passion testée contre la magie et les miracles. gmOnly : activé par le MJ sur la fiche.
 */
PDVF.ideals = {
  courteous: {
    traits: ["energetic.left", "generous.left", "just.left", "merciful.left", "modest.left", "valorous.left"], total: 96,
    passions: [{ match: "chevalerie", label: "Chevalerie", min: 15 }, { match: "hospitalite", label: "Hospitalité", min: 10 }, { match: "rang", label: "Rang", min: 10 }],
    effects: { armor: 4 }, glory: 150, invoke: "chevalerie", protection: "chevalerie"
  },
  religious: {
    virtues: 16,
    passions: [{ match: "devotion", label: "Dévotion", min: 16 }],
    skills: [{ id: "religion", min: 10 }],
    religion: true, glory: 100, invoke: "devotion", protection: "devotion"
  },
  romantic: {
    traits: ["chaste.left", "spiritual.left", "generous.left", "honest.left", "modest.left", "temperate.left"], total: 90,
    directed: ["spiritual.left"],
    passions: [{ match: "adoration", label: "Adoration", min: 10 }],
    glory: 0, protection: "adoration"
  },
  wicked: {
    traits: ["merciful.right", "generous.right", "modest.right", "trusting.right", "forgiving.right", "honest.right"], total: 96,
    glory: 0, gmOnly: true
  }
};

/**
 * Compagnons du roi Arthur (The Boy King, p. 146–147), à partir de 522 : l'examen retient les traits
 * et passions listés ; cinq à 16 ou plus, c'est réussi ; moins de cinq et l'un à 4 ou moins, c'est raté ;
 * sinon le MJ en décide (discours sur les idéaux d'Arthur). 100 points de Gloire, une fois.
 */
PDVF.companions = {
  from: 522, glory: 100, pass: 5, high: 16, low: 4,
  traits: ["energetic.left", "generous.left", "honest.left", "just.left", "merciful.left", "modest.left", "valorous.left"],
  passions: [{ match: "hommage", label: "Hommage" }, { match: "allegeance", label: "Allégeance" }, { match: "honor", label: "Honneur" }, { match: "adoration", label: "Adoration" }]
};

/**
 * Table Ronde (Livre du joueur, p. 128–129) : bénéfices à l'admission et chaque année,
 * passions conseillées (motifs comme pour les idéaux) et seuil de Gloire des candidats.
 */
PDVF.roundTable = {
  honor: 5, glory: 1000, giftPounds: 10, living: "rich", gloryHint: 8000,
  passions: [
    { match: "honor", label: "Honneur", min: 15 },
    { match: "hommage (roi arthur)", label: "Hommage (roi Arthur)", min: 16 },
    { match: "devotion", label: "Dévotion", min: 10 },
    { match: "rang", label: "Rang", min: 10 },
    { match: "hospitalite", label: "Hospitalité", min: 10 },
    { match: "chevalerie", label: "Chevalerie", min: 15 }
  ]
};

/** Classes de chevaliers proposées dans la liste (champ libre accepté aussi). */
PDVF.knightClasses = ["squire", "household", "mercenary", "retainer", "vassal", "banneret"];

/** Niveaux de vie. */
PDVF.livingStandards = ["destitute", "poor", "ordinary", "rich", "sumptuous", "superlative"];

/** Passions de départ créées avec un nouveau chevalier (valeurs de la méthode « construite »). */
PDVF.defaultPassions = [
  { court: "fidelitas", key: "homage", value: 15 },
  { court: "fervor", key: "loveFamily", value: 10 },
  { court: "adoratio", key: "devotion", value: 5 },
  { court: "civilitas", key: "station", value: 10 },
  { court: "civilitas", key: "hospitality", value: 10 }
];

/** Modificateurs proposés dans le panneau de la fiche (Table 2.1). */
PDVF.quickModifiers = [-10, -5, 0, 5, 10];

/** Passions au bonus particulier (motif sur le nom). Livre du joueur p. 88 : l'Adoration donne +10 Inspiré ou Enflammé. */
PDVF.passionBonuses = [
  { pattern: "^adoration\\b", inspired: 10, impassioned: 10 }
];

/** Types d'Attributs qu'une passion peut inspirer (« une seule compétence ou trait »). */
PDVF.inspirableKinds = ["skill", "trait", "npcTrait"];

/* -------------------------------------------- */
/*  PNJ et suivants                             */
/* -------------------------------------------- */

/** Catégories de PNJ. L'écuyer a en plus son propre bloc. */
PDVF.npcCategories = ["squire", "follower", "character", "creature"];

/** Valeur d'une compétence non notée sur la fiche d'un PNJ (Livre du joueur, écuyers). */
PDVF.npcDefaultSkill = 5;

/**
 * Écuyers (Livre du joueur, chap. 12, Table 12.7) : origine tirée sur 1D20 (ou choisie par le MJ),
 * modificateurs à la compétence Écuyer et aux compétences chevaleresques de l'écuyer.
 */
PDVF.squireOrigins = [
  { id: "esquireSon", range: [1, 5], squire: -2, knightly: -1 },
  { id: "youngerSon", range: [6, 10], squire: -1, knightly: 0 },
  { id: "secondSon", range: [11, 15], squire: 0, knightly: 0 },
  { id: "heir", range: [16, 20], squire: 2, knightly: 1 },
  { id: "holyChild", range: null, squire: -4, knightly: -2 },
  { id: "commonerChild", range: null, squire: -7, knightly: -3 }
];

/** Compétence Écuyer : 15 + modificateur d'origine. */
PDVF.squireSkillBase = 15;

/** Compétences de l'écuyer égales à « âge − 9 » (+ modificateur), plus une compétence non martiale au choix. */
PDVF.squireKnightlySkills = ["horsemanship", "brawling", "charge", "sword"];
PDVF.squireKnightlyOffset = 9;
PDVF.squireDefaultOther = "courtesy";
PDVF.squireHomage = 15;
PDVF.squireMaxAge = 21;

/** Cour d'une passion d'après le premier mot de son nom (conversion d'un PNJ en chevalier). */
PDVF.passionCourtKeywords = {
  fidelitas: ["hommage", "allegeance", "loyaute", "fidelite", "devoir"],
  fervor: ["amour", "haine"],
  adoratio: ["devotion", "adoration"],
  civilitas: ["rang", "hospitalite", "chevalerie"]
};

/* -------------------------------------------- */
/*  Chevaux (Livre du joueur, chap. 10)         */
/* -------------------------------------------- */

/**
 * Types de chevaux (Tables 10.2 à 10.4) et prix (liste des prix, en deniers : 240 d. = 1 £).
 * group : war (entraîné au combat) | riding | work | fae. charge : dégâts de Charge montée (chevaux de combat).
 * notes : identifiant de commentaire (traduit). Données ouvertes : un supplément peut en ajouter.
 */
PDVF.horseTypes = {
  hobby:          { group: "war",    damage: "2D6", charge: "4D6", move: 18, armor: 5, siz: 30, dex: 15, str: 26, con: 12, price: 480, note: "skirmish" },
  destrierSmall:  { group: "war",    damage: "3D6", charge: "5D6", move: 15, armor: 4, siz: 32, dex: 13, str: 30, con: 12, price: 960 },
  destrier:       { group: "war",    damage: "3D6", charge: "6D6", move: 16, armor: 5, siz: 40, dex: 13, str: 32, con: 15, price: 1920 },
  faeHorse:       { group: "fae",    damage: "4D6", charge: "7D6", move: 27, armor: 8, siz: 42, dex: 25, str: 42, con: 20, price: 48000, note: "fae" },
  genet:          { group: "riding", damage: "2D6", move: 16, armor: 3, siz: 34, dex: 16, str: 30, con: 15, price: 480, note: "ambles" },
  roncinInferior: { group: "riding", damage: "2D6", move: 14, armor: 3, siz: 26, dex: 11, str: 22, con: 16, price: 120 },
  roncinSmall:    { group: "riding", damage: "2D6", move: 15, armor: 4, siz: 30, dex: 12, str: 26, con: 18, price: 180 },
  roncin:         { group: "riding", damage: "3D6", move: 16, armor: 4, siz: 36, dex: 12, str: 32, con: 18, price: 240 },
  roncinLarge:    { group: "riding", damage: "3D6", move: 16, armor: 5, siz: 40, dex: 10, str: 36, con: 18, price: 360 },
  courser:        { group: "riding", damage: "2D6", move: 20, armor: 5, siz: 35, dex: 16, str: 31, con: 15, price: 480, note: "ambles" },
  pony:           { group: "riding", damage: "2D6", move: 14, armor: 4, siz: 25, dex: 17, str: 21, con: 20, price: 240, note: "hills" },
  cartHorse:      { group: "work",   damage: "3D6", move: 14, armor: 3, siz: 33, dex: 10, str: 33, con: 12, price: 120, note: "draught" },
  bidet:          { group: "work",   damage: "3D6", move: 15, armor: 3, siz: 33, dex: 10, str: 33, con: 12, price: 120, note: "riding" },
  haridelle:      { group: "work",   damage: "2D6", move: 12, armor: 2, siz: 24, dex: 10, str: 18, con: 7,  price: 120, note: "peasant" },
  sumpter:        { group: "work",   damage: "3D6", move: 14, armor: 3, siz: 30, dex: 12, str: 30, con: 16, price: 120, note: "pack" },
  sumpterStrong:  { group: "work",   damage: "4D6", move: 15, armor: 4, siz: 32, dex: 13, str: 35, con: 16, price: 240, note: "pack" },
  haquenee:       { group: "work",   damage: "3D6", move: 14, armor: 3, siz: 34, dex: 10, str: 34, con: 14, price: 180, note: "draught" },
  donkey:         { group: "work",   damage: "3D6", move: 12, armor: 3, siz: 26, dex: 18, str: 30, con: 15, price: 60,  note: "pack" },
  mule:           { group: "work",   damage: "4D6", move: 16, armor: 6, siz: 32, dex: 17, str: 38, con: 25, price: 60,  note: "draughtPack" },
  // Période des Conquêtes (The Boy King, Tables 3.3 et 3.4, prix p. 153). imported : cheval importé,
  // 20 points de Gloire une fois par type au premier acquis.
  destrierLarge:  { group: "war",    damage: "4D6", charge: "7D6", move: 17, armor: 6, siz: 43, dex: 13, str: 35, con: 15, price: 5760, period: "conquest", note: "heavyBarding" },
  barbary:        { group: "war",    damage: "3D6", charge: "6D6", move: 18, armor: 5, siz: 36, dex: 18, str: 36, con: 17, price: 9600, period: "conquest", imported: true, note: "barbary" },
  palfrey:        { group: "riding", damage: "2D6", move: 16, armor: 3, siz: 26, dex: 13, str: 22, con: 15, price: 4800, period: "conquest", note: "ambles" },
  ponyIrish:      { group: "riding", damage: "2D6", move: 14, armor: 4, siz: 25, dex: 17, str: 21, con: 20, price: 960,  period: "conquest", imported: true, note: "hills" }
};

/**
 * Gloire en combat (Livre du maître, Table A.1) : selon la plus haute valeur modifiée de l'adversaire.
 * Un combat « pour l'amour » (armes émoussées…) n'en rapporte que 10 %.
 */
PDVF.combatGlory = [
  { max: 5, glory: 1 }, { max: 10, glory: 10 }, { max: 15, glory: 25 }, { max: 20, glory: 50 },
  { max: 25, glory: 100 }, { max: 30, glory: 200 }, { max: 40, glory: 400 }
];

/**
 * Tournois (Livre du maître, chap. 3, p. 51–59 ; The Boy King : pas de joute avant la Période des Conquêtes).
 * sizes : Table 3.13 (roll : tirage au D20, chevaliers présents, Gloire des participants et du champion,
 *   valeur du trophée en £, durée en jours, tours de joute, tests de cour, coût d'organisation en £,
 *   compétence du barbier ; battle : taille de la mêlée jouée comme une bataille ; prize : modificateur de la Table 3.18).
 */
PDVF.tournament = {
  sizes: {
    neighborhood:   { roll: [1, 15], knights: "25–50", glory: 15, champion: 20, trophy: "1–2", days: "2", joustRounds: 6, courtTests: "1D3", cost: "6", barber: 14, battle: "skirmish", prize: 0 },
    local:          { roll: [16, 18], knights: "100–150", glory: 25, champion: 35, trophy: "4–6", days: "2–3", joustRounds: 7, courtTests: "1D6", cost: "24–40", barber: 14, battle: "clash", prize: 1 },
    regionalSmall:  { roll: [19, 20], knights: "200–300", glory: 50, champion: 75, trophy: "8–12", days: "4–5", joustRounds: 8, courtTests: "1D6", cost: "60–90", barber: 17, battle: "small", prize: 2 },
    regionalLarge:  { roll: [21, 22], knights: "400–600", glory: 75, champion: 150, trophy: "16–24", days: "6–7", joustRounds: 9, courtTests: "1D6+1", cost: "140–220", barber: 18, battle: "medium", prize: 3 },
    royal:          { roll: [23, 99], knights: "800–1600", glory: 100, champion: 350, trophy: "32–64", days: "8–12", joustRounds: 10, courtTests: "1D6+3", cost: "330–800", barber: 19, battle: "large", prize: 4, royal: true },
    royalGrand:     { roll: null, knights: "2400", glory: 150, champion: 500, trophy: "96", days: "14", joustRounds: 11, courtTests: "2D6+4", cost: "1300", barber: 20, battle: "huge", prize: 5, royal: true }
  },
  /** Tirage de la taille : +5 aux Périodes des Tournois et du Graal, +10 au Crépuscule. */
  sizeRollBonus: { tournament: 5, grail: 5, twilight: 10 },
  /** Table 3.15 : modificateurs du niveau de difficulté (NDT). */
  difficulty: [
    { min: 1, max: 3, mod: -10, id: "cursed" }, { min: 4, max: 8, mod: -5, id: "weather" }, { min: 9, max: 13, mod: 0, id: "normal" },
    { min: 14, max: 15, mod: 5, id: "famous" }, { min: 16, max: 18, mod: 10, id: "exceptional" }, { min: 19, max: 99, mod: 15, id: "roundTable" }
  ],
  /** Table 3.16 : procédure abrégée (multiplicateur de la Gloire des participants ; « champion » : Gloire du champion). */
  abridged: {
    critical: { glory: "champion", damage: "" },
    winner: { mult: 2, damage: "1D6" },
    tie: { mult: 1.5, damage: "1D6" },
    partial: { mult: 1, damage: "3D6" },
    loser: { mult: 1, damage: "4D6" },
    fumble: { mult: 0.5, damage: "5D6" }
  },
  /** Table 3.14 : adversaires de joute (1D20 + tour de joute) ; armure : armure + bouclier. */
  opponents: [
    { min: 1, max: 5, charge: 13, weapon: 13, damage: "4D6", armor: 10, shield: 6, horseDamage: "5D6", horseArmor: 1 },
    { min: 6, max: 13, charge: 15, weapon: 15, damage: "5D6", armor: 10, shield: 6, horseDamage: "6D6", horseArmor: 2 },
    { min: 14, max: 19, charge: 17, weapon: 16, damage: "5D6", armor: 11, shield: 6, horseDamage: "6D6", horseArmor: 4 },
    { min: 20, max: 99, charge: 19, weapon: 18, damage: "5D6", armor: 12, shield: 6, horseDamage: "6D6", horseArmor: 4 }
  ],
  opponentDex: 12,
  /** Joute : trois lances brisées l'emportent ; trois passes par rencontre (on rejoue en cas d'égalité). */
  joust: { lances: 3, passes: 3, from: "conquest", barrierFrom: "tournament" },
  /** Table 3.18 : trophées (1D20 + modificateur de taille), valeur en £. */
  prizes: [
    { r: 1, pounds: 1 }, { r: 2, pounds: 1 }, { r: 3, pounds: 2 }, { r: 4, pounds: 2 }, { r: 5, pounds: 3 }, { r: 6, pounds: 3 },
    { r: 7, pounds: 3 }, { r: 8, pounds: 3 }, { r: 9, pounds: 5 }, { r: 10, pounds: 5 }, { r: 11, pounds: 5 }, { r: 12, pounds: 6 },
    { r: 13, pounds: 7 }, { r: 14, pounds: 7 }, { r: 15, pounds: 7 }, { r: 16, pounds: 8 }, { r: 17, pounds: 9 }, { r: 18, pounds: 10 },
    { r: 19, pounds: 11 }, { r: 20, pounds: 11 }, { r: 21, pounds: 12 }, { r: 22, pounds: 12 }, { r: 23, pounds: 21 }, { r: 24, pounds: 23 },
    { r: 25, pounds: 27 }
  ],
  /** Compétences de cour (Livre du joueur, p. 97) proposées aux tests du tournoi. */
  courtSkills: ["courtesy", "singing", "compose", "dancing", "orate", "playInstrument", "intrigue", "gaming", "fashion", "flirting", "recognize", "falconry"],
  /** Pénalité aux compétences de cour d'un chevalier qui a lâché sa lance (Table 3.17). */
  droppedLance: -5,
  /** À-côtés (p. 59) : festin, messe, tentation ; trait coché selon le choix du joueur. */
  sideEvents: {
    feast: { yes: "temperate.right", no: "temperate.left" },
    mass: { yes: "spiritual.left", no: "spiritual.right" },
    temptation: { yes: "chaste.right", no: "chaste.left" }
  }
};

/**
 * Chasse, course et poursuite (Livre du maître, chap. 3, p. 45–49).
 * seasonRounds : tours de chasse d'une journée (une heure chacun) ; positions 1 (la proie) à 4 ;
 * levee : position d'après le test de Chasse du meneur ; move : décalage d'après le test de Mouvement ;
 * pursuit : Table 3.8 (décalage, obstacle) ; obstacles : Table 3.9 (2D6) ; strike : Table 3.10.
 */
PDVF.hunt = {
  seasonRounds: { winter: 6, spring: 8, summer: 10, autumn: 8 },
  positions: 4,
  levee: { critical: 1, success: 2, failure: 3, fumble: 4 },
  move: { critical: -1, success: 0, failure: 1, fumble: 2 },
  pursuit: {
    critical: { shift: -2, obstacle: true }, winner: { shift: -1, obstacle: true }, partial: { shift: 0, obstacle: true },
    tie: { shift: 0, obstacle: true }, loser: { shift: 1, obstacle: false }, fumble: { shift: 2, obstacle: false }
  },
  heavyArmor: -5,
  partialBonus: 5,
  rushMax: 3,
  multiPenalty: -5,
  /**
   * Table 3.9. test : Attribut testé (horse.dex, horse.con, skill.x) ; fail : conséquences de l'échec
   * (back : une position de moins ; fall : dégâts au cavalier et au cheval, ou au seul cavalier ; horse : au cheval) ;
   * fumble : conséquence d'un échec critique ; success : avance jusqu'à la proie ; bay : aboi d'office ; again : deux tirages.
   */
  obstacles: [
    { min: 2, max: 2, id: "ditch", test: "horse.dex", fail: { back: 1, rider: "2D6", horse: "2D6" } },
    { min: 3, max: 3, id: "branches", test: "horse.dex", fail: { back: 1, rider: "1D6" } },
    { min: 4, max: 5, id: "stream", test: "skill.horsemanship", fail: { back: 1 }, fumble: { back: 1, rider: "1D6", horse: "1D6" } },
    { min: 6, max: 6, id: "bird", test: "skill.horsemanship", fail: { back: 1, rider: "1D6" } },
    { min: 7, max: 7, id: "falseTrail", test: "skill.hunting", fail: { back: 1 } },
    { min: 8, max: 8, id: "tree", test: "skill.hunting", fail: { back: 1 } },
    { min: 9, max: 9, id: "brambles", test: "horse.con", fail: { horse: "1D6" } },
    { min: 10, max: 10, id: "horns", test: "skill.awareness", success: { toPrey: true }, fail: {} },
    { min: 11, max: 11, id: "deadEnd", test: "skill.awareness", fail: { again: 2 } },
    { min: 12, max: 12, id: "charge", bay: true }
  ],
  /** Table 3.10 : coup contre l'Évitement de la proie. */
  strike: {
    critical: { hit: true, extraDice: 4, fights: true },
    success: { hit: true, fights: true },
    partial: { escape: true, bonus: true },
    failure: { escape: true },
    fumble: { escape: true, fall: "1D6" }
  },
  /** Course et poursuite : au moins 4 lignes ; succès +1, critique +2 ; échec critique : DEX (ou Équitation). */
  chase: { minLines: 4, lines: 6, success: 1, critical: 2 }
};

/**
 * Vie de cour (Livre du maître, chap. 3 ; Livre du joueur, chap. 5 et 6).
 * fashion : Table 5.3, dépense (£) d'une tenue réussie au test de Mode → bonus d'Engouement, gardé un an,
 *   puis un niveau de moins chaque année ; s'habiller au-delà de son rang coche Fier.
 * rankSpend : dépense attendue selon le rang (chevalier, riche chevalier, banneret…).
 * adoration : passion d'Adoration de l'amour courtois (1D6+6) ; don de 10 Gloire : case cochée ;
 *   de 100 : +1 (une fois par an). L'union consommée remplace l'Adoration par l'Amour à la moitié.
 * drink : ivresse (Tables 3.11 et 3.12) — modificateurs du test de Bon-vivant, d'Énergique, du lendemain.
 */
PDVF.court = {
  fashion: [{ pounds: 1, bonus: 1 }, { pounds: 2, bonus: 2 }, { pounds: 4, bonus: 3 }, { pounds: 8, bonus: 4 },
    { pounds: 16, bonus: 5 }, { pounds: 32, bonus: 6 }, { pounds: 64, bonus: 7 }, { pounds: 128, bonus: 8 }],
  fashionMarket: 16,
  rankSpend: { knight: 1, richKnight: 2, banneret: 4, baron: 8, richBaron: 16, earl: 32, king: 64 },
  adoration: { start: "1D6+6", giftCheck: 10, giftRaise: 100 },
  seduction: { romanceBase: 0, targetChaste: 10 },
  drink: {
    drinks: { beer: 0, mead: 2, wine: 5 },
    enemies: -5, royal: -2,
    energetic: { deadDrunk: -10, drunk: -5, debilitated: -5 },
    hangover: { con: -5, comatose: -10, penalty: -5 },
    /** Table 3.11 : modificateurs selon l'état. */
    levels: {
      deadDrunk: { traits: { "chaste.right": 10, "prudent.right": 10, "temperate.right": 10, "valorous.left": 10 }, skills: -10, boosted: {} },
      drunk: { traits: { "chaste.right": 5, "prudent.right": 5, "temperate.right": 5, "valorous.left": 5 }, skills: -5, boosted: { flirting: 5, orate: 5 } }
    },
    /** Table 3.12 : niveau d'activité (le pire résultat compte). */
    activity: { groggy: -5, unconscious: -10 },
    activityOrder: ["", "groggy", "unconscious", "comatose"]
  }
};

/**
 * Festins (Livre du maître, chap. 3, p. 37–44). Les cartes d'évènement de festin (Deadcrows) ne sont
 * pas dans les livres : les joueurs tirent les leurs, la fiche note la carte jouée et son Engouement.
 * sizes : Tables 3.2 (tours) et 3.7 (seuil d'Engouement, Gloire de l'invité le plus remarqué) ;
 *   seat : décalage du résultat du test de Gloire (petit festin +1, royal −1) ; tournament : festin du soir.
 */
PDVF.feast = {
  sizes: {
    small:  { rounds: 2, threshold: 5, bonus: 10, seat: 1 },
    medium: { rounds: 3, threshold: 7, bonus: 25, seat: 0 },
    large:  { rounds: 4, threshold: 9, bonus: 50, seat: 0 },
    royal:  { rounds: 5, threshold: 11, bonus: 100, seat: -1 }
  },
  /** Festin du soir d'un tournoi, selon la taille du tournoi. */
  fromTournament: { neighborhood: "small", local: "medium", regionalSmall: "large", regionalLarge: "large", royal: "royal", royalGrand: "royal" },
  /** Table 3.1 : Engouement de départ selon le niveau de vie (vêtements). */
  clothing: { destitute: -5, poor: -3, ordinary: 1, rich: 2, sumptuous: 3, superlative: 4, extravagant: 5, opulent: 6 },
  /** Compétences de cour auxquelles s'ajoute l'Engouement (p. 38). */
  engouementSkills: ["singing", "compose", "courtesy", "dancing", "orate", "playInstrument", "intrigue", "gaming", "fashion", "flirting"],
  /** Engouement de base en plus du chevalier Romantique (Livre du joueur, p. 128). */
  romanticBonus: 2,
  /** Places (Table 3.3) : Engouement par tour ; au-dessus du sel, les pertes des évènements sont doublées. */
  seats: { above: { rank: 3, mod: 2 }, near: { rank: 2, mod: 1 }, far: { rank: 1, mod: 0 }, floor: { rank: 0, mod: -1 }, floorFumble: { rank: 0, mod: -2 } },
  /** Table 3.4 : modificateur de notoriété selon la Gloire. */
  notoriety: [
    { min: 0, mod: 0 }, { min: 1000, mod: 1 }, { min: 3000, mod: 2 }, { min: 4000, mod: 3 }, { min: 6000, mod: 4 },
    { min: 8000, mod: 5 }, { min: 12000, mod: 6 }, { min: 16000, mod: 7 }, { min: 32000, mod: 8 }
  ],
  /** Table 3.5 : nombre de cartes que l'on peut tirer selon l'ATT totale. */
  cards: [{ min: -99, n: 0 }, { min: 5, n: 1 }, { min: 10, n: 2 }, { min: 15, n: 3 }, { min: 20, n: 4 }, { min: 25, n: 5 }, { min: 30, n: 6 }],
  /** Autres activités de cour (p. 42) : compétence ou trait testé, avec l'Engouement. */
  activities: { gossip: "skill.intrigue", flirt: "skill.flirting", gaming: "skill.gaming", food: "trait.temperate.right" },
  /** Quitter le festin sur un échec au test de Courtoisie : Engouement perdu. */
  leaveLoss: "1D3",
  /** Céder sa place : Gloire sur un succès (critique). Quitter le festin : Gloire du critique. */
  yieldGlory: { success: 10, critical: 20 },
  leaveGlory: 10,
  maxGlory: 100,
  proudFamous: 16
};

/**
 * Dangers hors combat (Livre du joueur, chap. 11). Poisons : efficacité (p. 196) et prix en deniers
 * (Livre des Nobles, Table 4.2).
 */
PDVF.poisons = [
  { id: "foxglove", potency: 5, price: 240 },
  { id: "belladonna", potency: 10, price: 480 },
  { id: "hemlock", potency: 15, price: 720 },
  { id: "arsenic", potency: 20, price: 960 },
  { id: "aconite", potency: 25, price: 1200 }
];
PDVF.hazards = ["fall", "objects", "fire", "asphyxia", "cold", "disease", "poison"];

/** Gloire passive des nouveautés de la période (Livre du maître, p. 232). */
PDVF.newestGearGlory = { armor: 25, horse: 25 };

/** Gloire unique d'un cheval importé, au premier acquis de son type (The Boy King, p. 153). */
PDVF.importedHorseGlory = 20;

/** Robes : Gloire passive annuelle (une fois par robe) et supplément de prix en livres (Période de l'Enfant-roi). */
PDVF.horseColors = {
  bay:      { glory: 0,  price: 0 },
  chestnut: { glory: 15, price: 15 },
  grey:     { glory: 25, price: 25 },
  white:    { glory: 50, price: null },
  palomino: { glory: 5,  price: 5 },
  cream:    { glory: 0,  price: 5 },
  dun:      { glory: 0,  price: 0 },
  black:    { glory: 0,  price: 0 }
};

PDVF.horseSexes = ["stallion", "gelding", "mare"];

/** Équitation nécessaire pour monter un étalon sans difficulté ; Gloire passive du cheval de guerre monté ainsi. */
PDVF.horseStallionSkill = 15;
PDVF.horseWarGlory = 15;

/** Tours (dressage unique), +25 % du prix chacun. */
PDVF.horseTricks = ["comes", "sits", "rears", "rolls", "dances", "counts"];

/** Personnalité (Table 10.5, 1D20). */
PDVF.horsePersonality = ["loyal", "willing", "gentle", "affectionate", "stoic", "alert", "resilient", "careful", "faeTouched", "clever",
  "aggressive", "brave", "stubborn", "mischievous", "greedy", "nervous", "biter", "destructive", "clumsy", "rebellious"];

/** Armures pour chevaux (Table 10.7) : protection et FOR minimale. */
PDVF.horseBarding = {
  none:           { armor: 0, str: 0 },
  caparisonOpen:  { armor: 0, str: 0 },
  caparisonHalf:  { armor: 0, str: 0 },
  caparisonFull:  { armor: 0, str: 0 },
  paddedFull:     { armor: 1, str: 30 },
  gambisonHalf:   { armor: 2, str: 32 },
  gambisonFull:   { armor: 4, str: 34 },
  // Caparaçons de mailles de la Période des Conquêtes (The Boy King, Table 3.5) : rembourrage + mailles
  // (demi : 2 + 2, complet : 2 + 3, valeurs confirmées par l'utilisateur) ; vulnérables aux armes contondantes.
  trapperHalf:    { armor: 4, padding: 2, mail: 2, str: 32, period: "conquest" },
  trapperFull:    { armor: 5, padding: 2, mail: 3, str: 34, period: "conquest" }
};

/** Chevaux de départ d'un chevalier (Livre du joueur, p. 54 et Table 3.8) : type et rôle. */
PDVF.startingHorses = [
  { type: "destrier", role: "war", sex: "gelding" },
  { type: "roncin", role: "riding", sex: "gelding" },
  { type: "roncin", role: "squire", sex: "gelding" },
  { type: "sumpter", role: "pack", sex: "mare" }
];

/* -------------------------------------------- */
/*  Batailles (Livre du maître, chap. 6)        */
/* -------------------------------------------- */

PDVF.battle = {
  /** Table 6.1 : tours maximum et Intensité aléatoire ; Tables 6.6 et 6.10 : Gloire et multiplicateur de butin. */
  sizes: {
    combat:     { rounds: 1, intensity: "1D6+2", glory: 5,  tournamentGlory: 0, lootSize: 0, armyTests: false },
    skirmish:   { rounds: 3, intensity: "2D6",   glory: 5,  tournamentGlory: 0, lootSize: 0, armyTests: false },
    clash:      { rounds: 5, intensity: "2D6+1", glory: 10, tournamentGlory: 1, lootSize: 0, armyTests: true },
    small:      { rounds: 6, intensity: "2D6+2", glory: 20, tournamentGlory: 2, lootSize: 1, armyTests: true },
    medium:     { rounds: 7, intensity: "2D6+3", glory: 30, tournamentGlory: 3, lootSize: 2, armyTests: true },
    large:      { rounds: 8, intensity: "3D6",   glory: 45, tournamentGlory: 5, lootSize: 3, armyTests: true },
    huge:       { rounds: 8, intensity: "3D6+1", glory: 60, tournamentGlory: 6, lootSize: 4, armyTests: true }
  },
  /** Compétence de Bataille d'un commandant inconnu. */
  commanderSkill: "2D6+10",
  /** Table 6.2 : rapport de forces (bonus du camp le plus nombreux, malus de l'autre). */
  odds: { even: 0, r15: 2, r2: 5, r3: 7, r5: 10 },
  /** Rapports qui comptent comme « grande infériorité numérique » (2:1 ou plus) pour le résultat et le butin. */
  greatOdds: ["r2", "r3", "r5"],
  /** Table 6.2 : autres circonstances (mod : camp concerné ; other : camp adverse). */
  commanderMods: {
    homeGround: { mod: 5 },
    lastStand: { mod: 5 },
    scouts: { mod: 5 },
    fatigue: { mod: -5, other: 5 },
    disease: { mod: -5, other: 5 },
    divided: { mod: -5 }
  },
  /** Postures : tours de combat et effet sur le Moral (appliqué à la fin de la rencontre). */
  postures: {
    reckless: { rounds: 3, morale: "1D3", trait: "trait.prudent.right" },
    valorous: { rounds: 2, morale: "", trait: "trait.valorous.left" },
    prudent:  { rounds: 1, morale: "-1D3", trait: "trait.prudent.left" },
    cowardly: { rounds: 0, morale: "", trait: "" }
  },
  /** Lâche : perte d'Honneur et de Moral (si le chevalier a plus de la moitié de ses PV). */
  cowardHonorLoss: 1,
  cowardMorale: "1D6",
  /** Repli vers les lignes arrière : Moral regagné par tour, Premiers soins des soigneurs. */
  rearMorale: "1D6",
  rearFirstAid: "14+1D6",
  /** Seul sur le champ de bataille : malus au test de Bataille. */
  alonePenalty: -10,
  /** Échec critique du commandant d'armée allié : malus de Bataille au premier tour. */
  firstRoundPenalty: -5,
  /** Contre-charge après le premier tour : 1D6, oui sur 1–2. */
  counterChargeMax: 2,
  /** Table 6.5 : pertes du conroi (parts des chevaliers PNJ). */
  conroiLosses: {
    critical: { lost: 0, killed: 0, captured: 0 },
    success:  { lost: 0.1, killed: 0, captured: 0.1 },
    failure:  { lost: 0.2, killed: 0.1, captured: 0.1 },
    fumble:   { lost: 0.5, killed: 0.3, captured: 0.2 }
  },
  /** Résultat de la bataille : seuils du rapport VC ennemies / VC perdues. */
  results: [
    { id: "decisiveVictory", min: 4, glory: 2, loot: true, decisive: true },
    { id: "victory", min: 2, glory: 1.5, loot: true },
    { id: "indecisive", min: 0.5, glory: 1 },
    { id: "defeat", min: 0.25, glory: 0.75 },
    { id: "decisiveDefeat", min: 0, glory: 0.5 }
  ],
  /** Table 6.8 : multiplicateur de Gloire du commandement (s'ajoute à celui du résultat). */
  commandGlory: { none: 0, conroi: 2, division: 3, army: 5 },
  /** Table 6.10 : butin selon le commandement (conroi : +⅓ ; division et armée : × taille). */
  commandLoot: { none: { add: 0 }, conroi: { add: 1 / 3 }, division: { times: 3 }, army: { times: 10 } },
  /** Victoire décisive : butin supplémentaire. */
  decisiveLoot: "2D3",
  /** Table 6.9 : butin de base (£) selon l'armée adverse. */
  armies: { feudal: 2, feudalLesser: 1.5, saxon: 1, cymric: 0.5, pict: 0.25 },
  /** Mêlée de tournoi : Intensité divisée par deux, Gloire des adversaires divisée par dix. */
  tournamentIntensity: 0.5,
  tournamentGlory: 0.1,
  /** Valeur de chevalier d'un chevalier (PJ ou PNJ) perdu. */
  knightValue: 1,

  /** Résultats possibles d'un test (pour imposer celui d'un commandant d'armée). */
  outcomes: ["critical", "success", "failure", "fumble"],
  /** Première charge du premier tour : selon le test du commandant allié, toujours, jamais. */
  firstChargeModes: ["test", "always", "never"],
  /**
   * Effets des événements de tour, des conditions et des tables d'événements.
   * input : number (entier signé), formula (dés), choice (liste), text (note pour le MJ) ;
   * cards : le réglage vise des cartes du paquet (opposants ou opportunités).
   */
  effects: {
    battleMod:      { input: "number" },
    combatPc:       { input: "number" },
    combatEnemy:    { input: "number" },
    combatAll:      { input: "number" },
    height:         { input: "number" },
    intensity:      { input: "number" },
    morale:         { input: "formula" },
    moraleLossMult: { input: "number" },
    enemyCount:     { input: "number" },
    charge:         { input: "choice", choices: ["none", "auto", "enemy"] },
    encounter:      { input: "choice", choices: ["impose", "restrict", "barrage"], cards: "opponent" },
    opportunity:    { input: "choice", choices: ["open", "openTest", "restrict"], cards: "opportunity" },
    end:            { input: "choice", choices: ["rout", "routFinal", "retreat"] },
    note:           { input: "text" }
  },
  /** Déclencheur d'un événement de tour : test d'Intensité réussi (règle des batailles scénarisées), toujours, condition libre. */
  eventTriggers: ["intensity", "always", "custom"],
  /** Durée d'un événement de tour. */
  eventDurations: ["round", "next", "until", "end"],
  /** Déclencheur d'une table d'événements : bouton du MJ, ou échec critique au test de Bataille d'un PJ. */
  tableTriggers: ["manual", "fumble"],
  /** Butin du bilan imposé : selon les règles, fixé, aucun. */
  lootModes: ["rules", "fixed", "none"],
  /** Hauteur de cadrage par défaut d'une image de bandeau (en %). */
  bannerFocus: 45,
  /** Bandeau neutre du système quand aucune image n'est réglée. */
  defaultBanner: "systems/pendragon-vf/icons/battle/bandeau.svg",

  /**
   * Bataille simplifiée (« passe d'armes », réglage du monde « Gestion des batailles ») :
   * une rencontre = un test opposé par chevalier. Variante du système, pas une règle du livre.
   */
  simple: {
    /** Cartes ouvertes à chaque tour. */
    openCards: 3,
    /** Ordre gagnant (+) ou perdant (−) contre l'intention de l'ennemi. */
    orderBonus: 5,
    /** Critique du commandant : bonus en plus pour tout le conroi (et une opportunité s'ouvre). */
    criticalBonus: 5,
    /** Valeur et Danger d'une carte sans adversaire lié ni réglage. */
    defaultValue: 12,
    defaultDanger: "4D6",
    /** Postures : victimes ×, modificateur du jet, D6 de Danger en plus ou en moins. */
    postures: {
      reckless: { victims: 2, skill: 5, dice: 2 },
      valorous: { victims: 1, skill: 0, dice: 0 },
      prudent:  { victims: 0.5, skill: -5, dice: -2 }
    },
    /** Issues de la passe : part des victimes, dégâts subis, Moral, revers, capture possible. */
    outcomes: {
      exploit:  { victims: 2,   damage: "none",   morale: 0, capture: true },
      victory:  { victims: 1,   damage: "none",   morale: 0 },
      rough:    { victims: 0.5, damage: "shield", morale: 0 },
      confused: { victims: 0,   damage: "none",   morale: -1 },
      repulsed: { victims: 0,   damage: "full",   morale: 0 },
      disaster: { victims: 0,   damage: "full",   morale: 0, setback: true }
    },
    /** Revers d'un échec critique (1D6). */
    setbacks: [
      { id: "unhorsed", min: 1, max: 2 },
      { id: "weapon", min: 3, max: 4 },
      { id: "horse", min: 5, max: 5 },
      { id: "isolated", min: 6, max: 6 }
    ],
    /** Dépenses de Moral du conroi : renfort (+5 à une passe), échange d'une carte ouverte. */
    reinforceCost: 2,
    reinforceBonus: 5,
    swapCost: 1,
    /** Chevalier isolé (revers) : malus à ses passes tant qu'il n'a pas rejoint le conroi. */
    isolatedPenalty: -5
  }
};

/* -------------------------------------------- */
/*  Duel stratégique (variante du système)       */
/* -------------------------------------------- */

PDVF.duel = {
  /** Modificateur de l'intention prise par celle de l'adversaire. */
  cyclePenalty: -5,
  /** Prise (le vainqueur prend l'intention du perdant) : D6 en plus, sans bouclier ni parade. */
  priseDice: 1,
  /** Cartes de l'adversaire retournées par la lecture (critique, réussite gagnante, réussite qui perd). */
  readingCards: { critical: 3, win: 2, partial: 1 },
  /** Lier gagné : cartes vues à la passe suivante (lecture remportée d'office). */
  bindCards: 2,
  /** Souffle : tests d'Énergique à partir de cette passe ; malus par échec (cumulatif). */
  breathFrom: 4,
  breathPenalty: -5,
  /** Rancune : bonus contre celui qui a blessé le chevalier. */
  grudgeBonus: 5,
  /** Peur : malus pour tout le duel ; adversaire redoutable (créature, ou Gloire double et 1000 de plus). */
  fearPenalty: -5,
  /** Trait célèbre qui contraint le choix d'une intention. */
  famousAt: 16,
  /** Enjeux : « pour l'amour » (Gloire ÷10) sauf à outrance ; armes émoussées : dégâts ÷2. */
  stakes: ["outrance", "firstBlood", "firstFall", "blunted"],
  loveStakes: ["firstBlood", "firstFall", "blunted"],
  /** Fausse merci et achèvement d'un chevalier rendu : perte d'Honneur. */
  dishonor: 1
};

/* -------------------------------------------- */
/*  Phase d'hiver (Livre du joueur, chap. 14)   */
/* -------------------------------------------- */

PDVF.winter = {
  /**
   * Solde et pension annuelles (£), selon la Gloire : chevalier mercenaire (Livre du joueur, Table 1.2 :
   * 4 £, +1 Notable, +2 Renommé, +4 Illustre) et chevalier retenu (The Boy King, p. 148 : 3 £, puis 4, 5 et 6 £).
   */
  pay: {
    mercenary: { base: 4, levels: [{ glory: 6000, pounds: 5 }, { glory: 8000, pounds: 6 }, { glory: 12000, pounds: 8 }] },
    retainer: { base: 3, levels: [{ glory: 6000, pounds: 4 }, { glory: 8000, pounds: 5 }, { glory: 12000, pounds: 6 }], from: "conquest" }
  },
  /**
   * Table 1.2 : solde du chevalier mercenaire, en deniers, par jour, mois, saison ou année (4 £) ; le bonus de
   * Gloire (« jusqu'à » 1, 2 ou 4 £ par an, voir pay.mercenary) se compte au prorata de la durée.
   * La solde correspond aux mois de service actif ; la saison de campagne dure trois mois.
   */
  mercenaryRates: { day: 4, month: 80, season: 240, year: 960 },
  mercenaryYear: { day: 240, month: 12, season: 4, year: 1 },
  mercenaryDefault: { unit: "month", count: 3 },
  /**
   * Table 5.2 (Livre du joueur, p. 105) : Industrie de la dame pendant l'hiver, un test par ouvrage.
   * pounds : valeur des atours (£) ou somme gagnée si les textiles sont vendus ; app : +1 ATT pour un an ;
   * check : case cochée (pour la dame) ; loss : matériaux perdus (£). Un chevalier qui s'y livre perd 3 Honneur.
   */
  industry: {
    works: ["husband", "family", "liturgical", "servants", "household"],
    critical: { husband: { attire: 5, app: true }, family: { attire: 5, app: true }, liturgical: { check: "devotion" }, servants: { check: "stationOrChivalry" }, household: { sell: 2 } },
    success: { husband: { attire: 1 }, family: { attire: 1 }, liturgical: { check: "generous" }, servants: { check: "generous" }, household: { sell: 1 } },
    failure: {},
    fumble: { loss: 1 },
    knightHonor: -3,
    defaultValue: 10
  },
  /** Table 14.2 : entretien annuel (£) à partir duquel on atteint Pauvre, Ordinaire, Riche, Somptueux. */
  upkeep: {
    alone: [1.5, 3, 4.5, 6],
    squire: [2, 4, 6, 8],
    family: [3, 6, 9, 12]
  },
  upkeepLevels: ["poor", "ordinary", "rich", "sumptuous"],
  /** Chevaliers de maisonnée : entretenus par le seigneur au niveau Ordinaire (4 £, 6 £ marié). */
  householdUpkeep: { single: 4, married: 6 },
  /** Gloire passive du niveau de vie (Livre du joueur p. 55 : Ordinaire 10). */
  livingPassive: { destitute: 0, poor: 0, ordinary: 10, rich: 10, sumptuous: 10, superlative: 10 },
  /** Dépenses somptuaires (Livre du maître p. 232) : 10 Gloire par £ au-delà de 6 £, jusqu'à 10 £, puis 1 par £. */
  sumptuary: { base: 6, rich: 10, perPound: 10, beyond: 1 },
  /** Vieillissement : dès 35 ans ; Table 14.3 (2D6 → caractéristiques touchées) et Table 14.4 (1D6). */
  agingFrom: 35,
  agingCount: { 2: 4, 3: 3, 4: 2, 5: 1, 6: 0, 7: 0, 8: 0, 9: 1, 10: 2, 11: 3, 12: 4 },
  agingChars: ["siz", "dex", "str", "con", "app", null],
  infirmity: 5,
  /** Formation : aucune caractéristique améliorée après 35 ans ; traits 19 et passions 20 au plus. */
  trainingCharMaxAge: 35,
  trainingChars: ["str", "dex", "con", "app"],
  trainingTraitMax: 19,
  trainingPassionMax: 20,
  trainingSkillPoints: 6,
  trainingSkillCap: 15,
  trainingSkillMax: 20,
  /** Embonpoint : trois fois au plus, après 21 ans. */
  embonpointFrom: 21,
  embonpoint: [
    { feature: "Corpulent", dex: 0, con: 0 },
    { feature: "Adipeux", dex: -1, con: 0 },
    { feature: "Obèse", dex: -1, con: -1 }
  ],
  /** Esquire : 1 £ par an ; départ sur 1D20 ≤ années après 20 ans + 5. */
  esquireUpkeep: 1,
  esquireLeaveBase: 5,
  /** Table 14.6 : départ d'un personnage de soutien. */
  departure: { 1: "dead", 2: "personal", 3: "offer" },
  /** Table 14.7 : chevaux soumis au test de survie (de combat et « nobles »). */
  survivalGroups: ["war", "fae"],
  survivalTypes: ["courser", "genet"],
  /** Pauvre : chaque cheval perd 10 de Mouvement, 3 de CON et un dé de charge. */
  poorHorse: { move: -10, con: -3, chargeDice: -1 },
  /** Conception (CON de la mère, 13 par défaut). */
  conceptionCon: 13,
  conceptionAfterBirth: -10,
  conceptionAgeFrom: 35,
  /** Table 14.9 : survie des enfants (mort sur 1–4 la première année, sur 1 de 2 à 5 ans). */
  childDeath: { baby: 4, young: 1 },
  childLiving: { destitute: -2, poor: -1 },
  /** Table 14.12 : naissance bénie (1D20). */
  blessings: [
    { char: "con" }, { char: "app" }, { char: "dex" }, { char: "str" },
    { skill: "awareness" }, { skill: "compose" }, { skill: "dancing" }, { skill: "flirting" }, { skill: "falconry" },
    { skill: "firstAid" }, { skill: "folklore" }, { skill: "horsemanship" }, { skill: "hunting" }, { skill: "intrigue" },
    { skill: "orate" }, { skill: "playInstrument" }, { skill: "literacy" }, { skill: "religion" }, { skill: "singing" },
    { skill: "stewardship" }
  ],
  /** Adversaire d'un duel des événements personnels : compétence 8+2D6. */
  duelSkill: "8+2D6"
};

/* -------------------------------------------- */
/*  Rançons (Livre du joueur, Tables 12.1 à 12.5) */
/* -------------------------------------------- */

/**
 * Rançons proposées, en deniers (240 d = 1 £), par groupe et par rang. « vassalMany » : 20 £ au moins
 * (en pratique, la rente de ses terres). Les captifs nobles reviennent au roi, qui en paie environ la moitié ;
 * un « arrangeur de rançons » en paie la moitié tout de suite et prend la créance.
 */
PDVF.ransoms = {
  knights: { squire: 240, esquire: 480, mercenary: 720, household: 960, vassalModest: 1920, vassal: 2400, vassalMany: 4800, banneret: 24000 },
  nobles: { baron: 72000, richBaron: 144000, earl: 240000, king: 720000 },
  soldiers: { footman: 60, guard: 120, leader10: 120, leader100: 240, cavalry: 480, leader1000: 960 },
  clergy: { member: 120, priest: 240, bishop: 72000, archbishop: 480000 },
  saxons: { ceorl: 0, heorthgeneat: 480, thegn: 960, aetheling: 9600, king: 96000 },
  irish: { kern: 0, bonnacht: 480, chief: 4800 },
  picts: { warrior: 0, chief: 2400 },
  /** Part payée par le roi (captifs nobles) ou par un arrangeur de rançons. */
  royalShare: 0.5,
  brokerShare: 0.5,
  /** Rançon d'un chevalier de la fiche, selon sa classe (rente de ses terres pour un chevalier fieffé). */
  byClass: { squire: "squire", household: "household", mercenary: "mercenary", retainer: "household", vassal: "vassal", banneret: "banneret" },
  /** Délai pour payer : un an et un jour. */
  delayYears: 1
};

/* -------------------------------------------- */
/*  Équipement (Livre du joueur, chap. 8 et 9)   */
/* -------------------------------------------- */

/** Périodes de disponibilité (Grande Campagne). */
/**
 * Périodes de la Grande Campagne, dans l'ordre. `from` : première année (The Boy King : Enfant-roi
 * 510–518, Conquêtes 519–528). Les périodes suivantes viendront avec leurs suppléments ; leurs
 * années sont celles de la Grande Campagne de 2006, à revoir.
 */
PDVF.periodOrder = [
  { id: "boyKing", from: 0 },
  { id: "boyKingLate", from: 515, sub: true },
  { id: "conquest", from: 519 },
  { id: "romance", from: 529 },
  { id: "tournament", from: 540 },
  { id: "twilight", from: 555 }
];

PDVF.periods = {
  all: "PDVF.Period.all",
  boyKing: "PDVF.Period.boyKing",
  boyKingLate: "PDVF.Period.boyKingLate",
  conquest: "PDVF.Period.conquest",
  romance: "PDVF.Period.romance",
  tournament: "PDVF.Period.tournament",
  twilight: "PDVF.Period.twilight"
};
PDVF.weaponGroups = ["melee", "brawl", "missile", "thrown"];
PDVF.damageBases = ["character", "brawl", "horse", "none"];
PDVF.ranges = ["short", "medium", "long"];
PDVF.armorKinds = ["padding", "body", "overlay", "helm"];
PDVF.armorMaterials = ["textile", "mail", "plate"];
PDVF.weaponSkills = ["sword", "spear", "charge", "hafted", "greatWeapon", "brawling", "bow", "crossbow", "thrown"];

/** Équipement de départ (Livre du joueur p. 58 ; Table 9.1) : objets du compendium, par nom. */
PDVF.startingEquipment = {
  knight: [
    { name: "Haubert", equipped: true }, { name: "Auqueton", equipped: true }, { name: "Heaume à nasal", equipped: true },
    { name: "Bouclier normand", equipped: true }, { name: "Épée", equipped: true },
    { name: "Lance", quantity: 4 }, { name: "Lance de cavalerie" }, { name: "Dague", equipped: true }
  ],
  squire: [
    { name: "Gambison", equipped: true }, { name: "Heaume ouvert", equipped: true },
    { name: "Bouclier rond", equipped: true }, { name: "Lance", equipped: true }, { name: "Dague", equipped: true }
  ]
};

/* -------------------------------------------- */
/*  Domaines (Livre du maître, Table A.2 et p. 229) */
/* -------------------------------------------- */

/**
 * Rangs d'un domaine : revenu typique (£) et fourchette, entretien, niveau de vie, Gloire passive
 * du domaine (Table A.2), titre obtenu et sa Gloire (une seule fois par titre, p. 229), classe du chevalier.
 * Données ouvertes : le Livre des Nobles pourra les compléter.
 */
PDVF.domainRanks = {
  vassal: { income: 10, range: [7, 30], upkeep: 6, living: "ordinary", passive: 0, title: "vassal", knightClass: "vassal" },
  lordship: { income: 50, range: [30, 100], upkeep: 10, living: "rich", passive: 40, title: "vassal", knightClass: "vassal" },
  banneret: { income: 100, range: [60, 120], upkeep: 15, living: "superlative", passive: 90, title: "banneret", knightClass: "banneret" },
  minorBaron: { income: 150, range: [100, 200], upkeep: 20, living: "superlative", passive: 100, title: "baron", knightClass: "banneret" },
  baron: { income: 300, range: [200, 400], upkeep: 35, living: "superlative", passive: 120, title: "baron", knightClass: "banneret" },
  richBaron: { income: 600, range: [400, 800], upkeep: 65, living: "superlative", passive: 150, title: "baron", knightClass: "banneret" },
  earl: { income: 1000, range: [800, 1600], upkeep: 105, living: "superlative", passive: 200, title: "earl", knightClass: "banneret" },
  king: { income: 3000, range: [1000, 5000], upkeep: 305, living: "superlative", passive: 400, title: "king", knightClass: "banneret" }
};
/** Charges de la maison d'un seigneur (Book of the Warlord, Lordly Domains, Book of the Entourage). */
PDVF.offices = OFFICES;
/** Gloire des titres (Livre du maître p. 229). */
PDVF.titleGlory = { household: 50, vassal: 250, banneret: 500, baron: 1000, earl: 1000, king: 1000 };
/** Ordre des classes de chevalier (pour ne jamais rétrograder un chevalier en lui donnant un domaine). */
PDVF.knightClassOrder = ["squire", "mercenary", "retainer", "household", "vassal", "banneret"];
/** Gestion du manoir (Livre des Nobles, chap. 3). */
PDVF.manor = MANOR;
