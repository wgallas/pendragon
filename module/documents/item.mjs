/**
 * Document Objet du système. Les batailles sont visibles des joueurs (observateurs) :
 * ils suivent le déroulement et agissent par leurs boutons, le MJ seul écrit dans le document.
 */
import { itemIcon, itemIconUpdates } from "./icons.mjs";
import { PDVF, SYSTEM_ID } from "../config.mjs";
import { periodAvailable, gameYear } from "./period.mjs";

export class PendragonItem extends Item {

  /** Icône par défaut du type (et du genre d'une rencontre de bataille). */
  static getDefaultArtwork(itemData = {}) {
    const icon = itemIcon(itemData.type, itemData.system);
    return icon ? { img: icon } : super.getDefaultArtwork(itemData);
  }

  async _preCreate(data, options, user) {
    if ((await super._preCreate(data, options, user)) === false) return false;
    // Les domaines sont désormais des acteurs : l'ancien type d'objet ne se crée plus.
    if (this.type === "domaine") {
      if (user?.id === game.user?.id) ui.notifications.warn(game.i18n.localize("PDVF.Domain.NowActor"));
      return false;
    }
    const updates = itemIconUpdates({ type: this.type, img: this._source.img, system: this._source.system });
    if (["bataille", "tournoi", "festin", "chasse"].includes(this.type) && data.ownership?.default === undefined) {
      updates["ownership.default"] = CONST.DOCUMENT_OWNERSHIP_LEVELS.OBSERVER;
    }
    // Tournoi : joute à partir de la Période des Conquêtes, barrière à partir de celle des Tournois, année en cours.
    if (this.type === "tournoi") {
      const j = PDVF.tournament.joust;
      if (data.system?.joust?.enabled === undefined) updates["system.joust.enabled"] = periodAvailable(j.from);
      if (data.system?.joust?.barrier === undefined) updates["system.joust.barrier"] = periodAvailable(j.barrierFrom);
      if (data.system?.year === undefined) updates["system.year"] = gameYear() || null;
    }
    // Festin : année en cours.
    if (["festin", "chasse"].includes(this.type) && data.system?.year === undefined) updates["system.year"] = gameYear() || null;
    // Cour d'hiver : année de l'hiver ouvert, sinon l'année en cours ; les joueurs ne la voient pas (leur assistant suffit).
    if (this.type === "cour" && data.system?.year == null) {
      let y = 0;
      try { y = Number(game.settings.get(SYSTEM_ID, "winterYear")) || 0; } catch (e) { y = 0; }
      updates["system.year"] = y || gameYear() || null;
    }
    if (Object.keys(updates).length) this.updateSource(updates);
  }

  /* -------------------------------------------- */
  /*  Cheval de monte : caractéristiques testables   */
  /* -------------------------------------------- */

  /** Un cheval (objet) se teste comme l'ancien cheval-acteur : TAI, DEX, FOR, CON. */
  getRollable(key) {
    if (this.type !== "cheval" || !key) return null;
    const [kind, id] = key.split(".");
    if (kind !== "char" || !(id in (this.system.characteristics ?? {}))) return null;
    return { key, kind: "characteristic", label: game.i18n.localize(`PDVF.Char.${id}.long`), value: this.system.characteristics[id].value, canXp: false };
  }

  listRollables() {
    return this.type === "cheval" ? ["siz", "dex", "str", "con"].map(c => this.getRollable(`char.${c}`)).filter(Boolean) : [];
  }

  inspirationBonus() { return 0; }
  async markExperience() {}

  /** Une rencontre qui change de genre change aussi d'icône, si elle avait encore l'icône par défaut. */
  async _preUpdate(changed, options, user) {
    if ((await super._preUpdate(changed, options, user)) === false) return false;
    const kind = foundry.utils.getProperty(changed, "system.kind");
    if (this.type !== "rencontre" || kind === undefined || kind === this._source.system.kind) return;
    Object.assign(changed, itemIconUpdates({ type: this.type, img: changed.img ?? this._source.img, system: { kind } }));
  }
}
