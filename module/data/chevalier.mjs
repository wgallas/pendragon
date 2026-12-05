import { PDVF } from "../config.mjs";
import { woundsField } from "./wounds.mjs";
import {
  roundPendragon, traitPair, attributeLevel, passiveGloryFromValues, passiveGloryFromAppearance
} from "../rules/resolution.mjs";
import { idealsStatus, idealsEffects } from "../rules/ideals.mjs";

/** Anciens libellés d'idéal (assistant de création) → identifiants. */
const IDEAL_LABELS = { "chevalier courtois": "courteous", "chevalier religieux": "religious", "chevalier romantique": "romantic" };

const fields = foundry.data.fields;


/** Champ numérique entier. */
function int(initial = 0, { min = undefined, max = undefined, nullable = false } = {}) {
  return new fields.NumberField({ required: true, nullable, integer: true, initial, min, max });
}

/** Valeur + croix d'expérience. */
function scored(initial) {
  return new fields.SchemaField({
    value: int(initial),
    xp: new fields.BooleanField({ initial: false })
  });
}

/** Libellé traduit d'un trait (pour reconnaître les traits dirigés), s'il est disponible. */
function idealTraitLabel(id, side) {
  try { return game.i18n.localize(`PDVF.Trait.${id}.${side}`); } catch (err) { return ""; }
}

/**
 * Modèle de données du chevalier (personnage joueur).
 */
export class ChevalierData extends foundry.abstract.TypeDataModel {

  /** Ancienne inspiration unique → liste d'inspirations. */
  static migrateData(source) {
    const old = source.inspiration;
    if (old && typeof old === "object" && !Array.isArray(source.inspirations)) {
      source.inspirations = Number(old.bonus) > 0
        ? [{ source: old.source ?? "", state: Number(old.bonus) >= 10 ? "impassioned" : "inspired", bonus: Number(old.bonus), target: old.target ?? "" }]
        : [];
    }
    delete source.inspiration;
    // L'idéal poursuivi était un libellé libre ; c'est désormais l'identifiant d'un idéal.
    if (typeof source.ideal === "string" && source.ideal) {
      const id = IDEAL_LABELS[source.ideal.trim().toLowerCase()];
      if (id) source.ideal = id;
    }
    return super.migrateData(source);
  }

  static defineSchema() {
    const skills = {};
    for (const id of Object.keys(PDVF.skills)) skills[id] = scored(0);

    const traits = {};
    for (const id of PDVF.traits) {
      traits[id] = new fields.SchemaField({
        value: int(id === "valorous" ? 15 : 10),
        xpLeft: new fields.BooleanField({ initial: false }),
        xpRight: new fields.BooleanField({ initial: false })
      });
    }

    const characteristics = {};
    for (const id of PDVF.characteristics) characteristics[id] = new fields.SchemaField({ value: int(10, { min: 0 }) });

    return {
      biography: new fields.SchemaField({
        title: new fields.StringField({ initial: "sire" }),
        born: int(null, { nullable: true }),
        heir: new fields.BooleanField({ initial: false }),
        homeland: new fields.StringField({ initial: "" }),
        lord: new fields.StringField({ initial: "" }),
        knightClass: new fields.StringField({ initial: "squire" }),
        culture: new fields.StringField({ initial: "" }),
        religion: new fields.StringField({ initial: "christian" }),
        distinctiveFeatures: new fields.StringField({ initial: "" })
      }),

      heraldry: new fields.SchemaField({
        img: new fields.FilePathField({ categories: ["IMAGE"], initial: null, nullable: true }),
        blazon: new fields.StringField({ initial: "" }),
        motto: new fields.StringField({ initial: "" })
      }),

      characteristics: new fields.SchemaField(characteristics),

      health: new fields.SchemaField({
        hp: new fields.SchemaField({ value: int(20) }),
        debilitated: new fields.BooleanField({ initial: false }),
        aggravation: int(0, { min: 0 }),
        deterioration: int(0, { min: 0 }),
        melancholy: new fields.BooleanField({ initial: false }),
        madness: new fields.BooleanField({ initial: false }),
        // Blessures notées une à une (les Premiers soins se font blessure par blessure)
        wounds: woundsField(),
        // Dangers hors combat (chap. 11) : PV perdus au froid (la Chirurgie en rend une part),
        // CON perdue au poison (rendue au rythme du Taux de guérison par semaine).
        cold: new fields.NumberField({ required: true, integer: true, min: 0, initial: 0 }),
        poisonCon: new fields.NumberField({ required: true, integer: true, min: 0, initial: 0 })
      }),

      skills: new fields.SchemaField(skills),
      skillSpecialties: new fields.SchemaField({
        religion: new fields.StringField({ initial: "" }),
        literacy: new fields.StringField({ initial: "" })
      }),
      extraSkills: new fields.ArrayField(new fields.SchemaField({
        name: new fields.StringField({ initial: "" }),
        group: new fields.StringField({ initial: "general" }),
        value: int(0),
        xp: new fields.BooleanField({ initial: false })
      })),

      traits: new fields.SchemaField(traits),
      directedTraits: new fields.ArrayField(new fields.SchemaField({
        name: new fields.StringField({ initial: "" }),
        value: int(0)
      })),
      // Idéal poursuivi (identifiant de PDVF.ideals) : mis en avant sur la fiche. Les bénéfices,
      // eux, viennent de tout idéal dont les conditions sont remplies.
      ideal: new fields.StringField({ initial: "" }),
      // Réglages du MJ : idéal Maléfique autorisé (et ses bénéfices, en texte), idéaux retirés
      // (« enfreindre volontairement le Code de la Chevalerie »).
      idealGM: new fields.SchemaField({
        wicked: new fields.BooleanField({ initial: false }),
        wickedBenefits: new fields.StringField({ initial: "" }),
        revoked: new fields.ArrayField(new fields.StringField())
      }),

      honor: scored(15),
      passions: new fields.ArrayField(new fields.SchemaField({
        court: new fields.StringField({ initial: "fervor", choices: PDVF.passionCourts }),
        name: new fields.StringField({ initial: "" }),
        value: int(10),
        xp: new fields.BooleanField({ initial: false })
      })),

      // Bonus de passion en cours (Inspiré +5, Enflammé +10), un par compétence ou trait choisi.
      inspirations: new fields.ArrayField(new fields.SchemaField({
        source: new fields.StringField({ initial: "" }),
        state: new fields.StringField({ initial: "inspired", choices: ["inspired", "impassioned"] }),
        bonus: int(5),
        target: new fields.StringField({ initial: "" })
      })),
      // Passions déjà invoquées aujourd'hui (une fois par jour chacune), par nom.
      invokedToday: new fields.ArrayField(new fields.StringField()),
      // Suite : PNJ rattachés (écuyers, serviteurs, soldats), par UUID.
      followers: new fields.ArrayField(new fields.SchemaField({ uuid: new fields.StringField({ initial: "" }) })),
      // Écurie : les chevaux sont des objets « cheval » de la fiche ; « horses » ne sert plus qu’à la conversion
      // des anciens chevaux-acteurs. Cheval de guerre principal : identifiant de l’objet.
      horses: new fields.ArrayField(new fields.SchemaField({
        uuid: new fields.StringField({ initial: "" }),
        role: new fields.StringField({ initial: "riding" })
      })),
      mainHorse: new fields.StringField({ initial: "" }),
      // Faveurs (Livre du joueur, Table 12.6) : « owed » le chevalier doit, « due » on lui doit
      favors: new fields.ArrayField(new fields.SchemaField({
        direction: new fields.StringField({ initial: "due", choices: ["due", "owed"] }),
        who: new fields.StringField({ initial: "" }),
        value: int(1, { min: 0 }),
        reason: new fields.StringField({ initial: "" }),
        year: int(null, { nullable: true }),
        settled: new fields.BooleanField({ initial: false })
      })),
      // Jour (compteur du monde) auquel se rapportent invokedToday et inspirations.
      passionDay: int(0),

      glory: new fields.SchemaField({
        session: int(0),
        prestigeUsed: int(0, { min: 0 }),
        passiveLiving: int(0),
        passiveIdeals: int(0),
        passiveHoldings: int(0),
        passiveOther: int(0)
      }),

      dates: new fields.SchemaField({
        squired: int(null, { nullable: true }),
        knighted: int(null, { nullable: true }),
        landed: int(null, { nullable: true }),
        roundTable: int(null, { nullable: true }),
        companions: int(null, { nullable: true }),
        ennobled: int(null, { nullable: true }),
        died: int(null, { nullable: true })
      }),

      family: new fields.SchemaField({
        parents: new fields.ArrayField(new fields.SchemaField({
          name: new fields.StringField({ initial: "" }),
          glory: int(0)
        }), { initial: [{ name: "", glory: 0 }, { name: "", glory: 0 }] }),
        characteristic: new fields.StringField({ initial: "" }),
        notes: new fields.StringField({ initial: "" }),
        // Conjoint (nom vide : célibataire) et enfants, pour l'étape Famille de la phase d'hiver.
        spouse: new fields.SchemaField({
          name: new fields.StringField({ initial: "" }),
          born: int(null, { nullable: true }),
          con: int(13, { min: 0 }),
          barren: new fields.BooleanField({ initial: false }),
          alive: new fields.BooleanField({ initial: true })
        }),
        children: new fields.ArrayField(new fields.SchemaField({
          name: new fields.StringField({ initial: "" }),
          sex: new fields.StringField({ initial: "m", choices: ["m", "f"] }),
          born: int(null, { nullable: true }),
          blessing: new fields.StringField({ initial: "" }),
          alive: new fields.BooleanField({ initial: true }),
          died: int(null, { nullable: true }),
          notes: new fields.StringField({ initial: "" })
        }))
      }),

      // Trésor (en deniers : 240 d = 1 £) et niveau de vie de l'année en cours.
      economy: new fields.SchemaField({
        treasury: int(0),
        living: new fields.StringField({ initial: "ordinary" }),
        destituteYears: int(0, { min: 0 })
      }),

      chronicle: new fields.ArrayField(new fields.SchemaField({
        year: int(0),
        event: new fields.StringField({ initial: "" }),
        living: new fields.StringField({ initial: "" }),
        glory: int(0)
      })),

      // Vie de cour (Livre du maître, chap. 3) : Engouement hors festin, tenue de Mode, amour courtois,
      // séductions en cours, ivresse du jour.
      court: new fields.SchemaField({
        adjust: int(0),
        other: int(0),
        fashion: new fields.SchemaField({
          pounds: new fields.NumberField({ required: true, nullable: false, initial: 0, min: 0 }),
          bonus: int(0),
          year: int(null, { nullable: true }),
          outcome: new fields.StringField({ initial: "" })
        }),
        beloved: new fields.StringField({ initial: "" }),
        consummated: new fields.BooleanField({ initial: false }),
        adorationYear: int(null, { nullable: true }),
        gifts: new fields.ArrayField(new fields.SchemaField({ year: int(0), glory: int(0), note: new fields.StringField({ initial: "" }) })),
        seductions: new fields.ArrayField(new fields.SchemaField({
          id: new fields.StringField({ initial: "" }),
          name: new fields.StringField({ initial: "" }),
          noble: new fields.BooleanField({ initial: true }),
          married: new fields.BooleanField({ initial: false }),
          favors: new fields.ArrayField(new fields.SchemaField({ label: new fields.StringField({ initial: "" }), value: int(1) })),
          status: new fields.StringField({ initial: "" }),
          note: new fields.StringField({ initial: "" })
        })),
        drunk: new fields.SchemaField({
          day: int(0), level: new fields.StringField({ initial: "sober" }), immune: new fields.BooleanField({ initial: false }),
          activity: new fields.StringField({ initial: "" }), passedOut: new fields.BooleanField({ initial: false }),
          hangoverChecked: new fields.BooleanField({ initial: false }), hangoverDay: int(0), hangover: new fields.BooleanField({ initial: false })
        })
      }),

      notes: new fields.StringField({ initial: "" })
    };
  }

  /** Calculs dérivés : caractéristiques dérivées, Gloire, niveaux. */
  prepareDerivedData() {
    const c = Object.fromEntries(PDVF.characteristics.map(k => [k, Number(this.characteristics[k].value) || 0]));

    // Idéaux atteints (Livre du joueur, chap. 6) : leurs bonus s'appliquent aussitôt.
    this.idealsStatus = idealsStatus(this, { ideals: PDVF.ideals, religions: PDVF.religions, traitLabel: idealTraitLabel });
    const ideal = idealsEffects(this.idealsStatus);
    this.idealEffects = ideal;

    const hpMax = c.con + c.siz + ideal.hp;
    const damage = roundPendragon((c.str + c.siz) / 6);
    const damageDice = damage + ideal.damageDice;
    this.derived = {
      knockdown: c.siz,
      majorWound: c.con,
      damageDice,
      damage: `${damageDice}D6`,
      brawlDamage: damage,
      move: roundPendragon((c.str + c.dex) / 2) + 5 + ideal.move,
      hpMax,
      unconscious: roundPendragon(hpMax / 4),
      healRate: roundPendragon(c.con / 5) + ideal.healRate,
      virtueArmor: ideal.armor
    };

    // Maximum de PV pour la barre du jeton (system.health.hp).
    this.health.hp.max = hpMax;

    const hp = this.health.hp.value;
    let status = "unhurt";
    if (hp <= 0) status = "dead";
    else if (hp < this.derived.unconscious) status = "unconscious";
    else if (hp < hpMax) status = "wounded";
    this.derived.status = status;

    // Gloire : somme de la chronique, puis récompenses de prestige.
    let running = 0;
    this.chronicleRows = this.chronicle.map((row, index) => {
      running += Number(row.glory) || 0;
      return { ...row, index, total: running };
    });
    this.gloryTotal = running;
    this.prestigeEarned = Math.floor(running / 1000);

    // Niveaux des traits et passions, Gloire passive automatique.
    const traitValues = [];
    for (const id of PDVF.traits) {
      const pair = traitPair(this.traits[id].value);
      traitValues.push(pair.left, pair.right);
    }
    const passionValues = [this.honor.value, ...this.passions.map(p => p.value)];
    this.passive = {
      traits: passiveGloryFromValues(traitValues),
      passions: passiveGloryFromValues(passionValues),
      appearance: passiveGloryFromAppearance(c.app),
      ideals: ideal.glory
    };
    // (La Gloire des chevaux et des domaines, tirée des acteurs et objets liés, s'ajoute sur la fiche et en hiver.)
    // glory.passiveIdeals : Gloire d'idéaux saisie à la main (Maléfique, décision du MJ), en plus de la Gloire calculée.
    this.passive.total = this.passive.traits + this.passive.passions + this.passive.appearance + this.passive.ideals
      + this.glory.passiveLiving + this.glory.passiveIdeals + this.glory.passiveHoldings + this.glory.passiveOther;

    // Totaux des cours de passions (l'Honneur reste à part).
    this.courtTotals = {};
    for (const court of PDVF.passionCourts) {
      this.courtTotals[court] = this.passions.filter(p => p.court === court)
        .reduce((s, p) => s + (Number(p.value) || 0), 0);
    }
    this.honorLevel = attributeLevel(this.honor.value);
  }

  /** Âge à partir de l'année de jeu en cours (réglage du monde). */
  get age() {
    const year = game.settings.get("pendragon-vf", "currentYear");
    return this.biography.born ? year - this.biography.born : null;
  }
}
