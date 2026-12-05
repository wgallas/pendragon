const fields = foundry.data.fields;
const str = (initial = "", opts = {}) => new fields.StringField({ initial, ...opts });
const bool = (initial = false) => new fields.BooleanField({ initial });
const intOrNull = (opts = {}) => new fields.NumberField({ required: true, nullable: true, integer: true, initial: null, ...opts });

/**
 * Objet « Cour » : la cour d'hiver d'un suzerain, ou une cour royale où les chevaliers suivent leur seigneur.
 * Seul le MJ écrit dans ce document. Les joueurs y portent leurs affaires depuis l'assistant d'hiver
 * (gardées dans l'état d'hiver de leur chevalier) ; le MJ les juge ici, et le résultat revient au chevalier
 * (drapeau « courtResults »).
 */
export class CourData extends foundry.abstract.TypeDataModel {
  static defineSchema() {
    return {
      year: intOrNull(),
      place: str(""),
      royal: bool(),
      // Le seigneur qui tient la cour (acteur), son nom, son domaine (charges, fiefs, taille du festin)
      host: str(""),
      hostName: str(""),
      hostDomain: str(""),
      notes: str(""),
      attendees: new fields.ArrayField(new fields.SchemaField({
        uuid: str(""),
        present: bool(true),
        excuse: str(""),
        // Absence jugée : excused, remorse, estranged
        absence: str("")
      })),
      news: str(""),
      visitors: str(""),
      published: bool(),
      // Affaires jugées (celles des joueurs y entrent à leur jugement) et affaires ouvertes par le MJ
      affairs: new fields.ArrayField(new fields.SchemaField({
        id: str(""),
        kind: str(""),
        knight: str(""),
        source: str("gm"),
        to: str("lord"),
        plea: str(""),
        params: new fields.ObjectField(),
        status: str("pending"),
        outcome: str(""),
        lines: new fields.ArrayField(new fields.StringField())
      })),
      aidDue: new fields.SchemaField({ occasion: str("knighting"), perManor: new fields.NumberField({ initial: 1, min: 0 }) }),
      feast: str(""),
      closed: bool()
    };
  }
}
