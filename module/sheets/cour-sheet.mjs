import { PDVF, SYSTEM_ID } from "../config.mjs";
import * as Court from "../winter/court.mjs";
import { COURT, dowryFavor } from "../winter/court-tables.mjs";
import * as Money from "../winter/money.mjs";
import { allDomains, holderOf } from "../documents/domains.mjs";
import { mergeIndexed } from "./bataille-sheet.mjs";

const { HandlebarsApplicationMixin, DialogV2 } = foundry.applications.api;
const { ItemSheetV2 } = foundry.applications.sheets;
const L = (k) => game.i18n.localize(k);
const F = (k, d) => game.i18n.format(k, d);
const pounds = (den) => +((Number(den) || 0) / 240).toFixed(2);

/** Vue de la cour pour la fiche du MJ. */
export function courtView(court) {
  const s = court.system;
  const isGM = !!game.user.isGM;
  const domains = allDomains().map(d => ({ value: d.uuid, label: d.name }));
  const offices = PDVF.offices.list.filter(o => o.group !== "family").map(o => ({ value: o.id, label: L(`PDVF.Office.${o.id}`) }));
  const attendees = s.attendees.map((att, index) => {
    const actor = fromUuidSync(att.uuid);
    const affairs = actor ? Court.affairsOf(court, actor).map(a => {
      const v = Court.affairView(actor, a, { court, isGM });
      const p = a.params ?? {};
      if (a.kind === "office") v.defaults = { domain: s.hostDomain, office: p.office ?? "" };
      if (a.kind === "homage") v.defaults = { domain: p.domain ?? "" };
      if (a.kind === "ransom") {
        const info = Money.ransomInfo(actor, { year: Number(s.year) });
        const row = info.rows.find(r => r.id === p.captive);
        v.defaults = { amount: p.captive === "own" ? info.ownProposal : (row?.amountPounds ?? "") };
        v.own = p.captive === "own";
      }
      if (a.kind === "marriage") v.favorHint = F("PDVF.WinterCourt.FavorHint", { factor: COURT.dowryLandFactor });
      if (a.kind === "quarrel") v.defaults = { glory: COURT.duelFactor * 15 };
      return v;
    }) : [];
    return {
      ...att, index, name: actor?.name ?? L("PDVF.Battle.MissingActor"), img: actor?.img ?? "icons/svg/mystery-man.svg",
      absenceLabel: att.absence ? L(`PDVF.WinterCourt.Absence.${att.absence}`) : "",
      canJudge: !att.present && !att.absence,
      affairs, pending: affairs.filter(a => !a.done).length
    };
  });
  const listed = new Set(s.attendees.map(a => a.uuid));
  const toSummon = Court.summonable(court).filter(a => !listed.has(a.uuid)).length;
  const hostDomain = s.hostDomain ? fromUuidSync(s.hostDomain) : null;
  return {
    court, system: s, isGM, editable: court.isEditable,
    hostDomainName: hostDomain?.name ?? "", domains: [{ value: "", label: "—" }, ...domains], offices,
    attendees, hasAttendees: attendees.length > 0, toSummon,
    gmKinds: Object.entries(COURT.kinds).filter(([id, k]) => k.gm && id !== "aidDue").map(([id]) => ({ value: id, label: L(`PDVF.WinterCourt.Kind.${id}`) })),
    knights: attendees.filter(a => a.present).map(a => ({ value: a.uuid, label: a.name })),
    occasions: Object.keys(COURT.occasions).map(id => ({ value: id, label: L(`PDVF.WinterCourt.Occasion.${id}`), selected: id === s.aidDue.occasion })),
    feast: s.feast ? fromUuidSync(s.feast) : null,
    pendingTotal: attendees.reduce((n, a) => n + a.pending, 0)
  };
}

export class CourSheet extends HandlebarsApplicationMixin(ItemSheetV2) {
  static DEFAULT_OPTIONS = {
    classes: [SYSTEM_ID, "pdvf-sheet", "pdvf-battle-sheet", "pdvf-court-sheet"],
    position: { width: 860, height: 760 },
    window: { resizable: true },
    form: { submitOnChange: true },
    actions: {
      summon: CourSheet.#onSummon,
      removeAttendee: CourSheet.#onRemoveAttendee,
      present: CourSheet.#onPresent,
      judgeAbsence: CourSheet.#onJudgeAbsence,
      openAffair: CourSheet.#onOpenAffair,
      dropAffair: CourSheet.#onDropAffair,
      resolve: CourSheet.#onResolve,
      demandAid: CourSheet.#onDemandAid,
      publish: CourSheet.#onPublish,
      feast: CourSheet.#onFeast,
      close: CourSheet.#onClose,
      openActor: CourSheet.#onOpenActor,
      openFeast: CourSheet.#onOpenFeast,
      clearHost: CourSheet.#onClearHost
    }
  };

  static PARTS = {
    sheet: { template: `systems/${SYSTEM_ID}/templates/item/cour/sheet.hbs`, scrollable: [".pdvf-battle-body"] }
  };

  get title() { return this.document.name; }

  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    return Object.assign(context, courtView(this.document));
  }

  async _onFirstRender(context, options) {
    await super._onFirstRender?.(context, options);
    this.element.addEventListener("dragover", (e) => e.preventDefault());
    this.element.addEventListener("drop", (e) => this.#onDrop(e));
  }

  async #onDrop(event) {
    if (!game.user.isGM) return;
    const data = foundry.applications.ux.TextEditor.implementation.getDragEventData(event);
    if (!data?.uuid) return;
    const doc = await fromUuid(data.uuid);
    if (doc?.documentName !== "Actor") return;
    if (doc.type === "chevalier" && !event.target.closest("[data-drop='host']")) return Court.addAttendee(this.document, doc.uuid);
    if (doc.type === "domaine") {
      const holder = holderOf(doc);
      return this.document.update({ "system.hostDomain": doc.uuid, "system.host": holder?.uuid ?? "", "system.hostName": this.document.system.hostName || holder?.name || doc.name });
    }
    if (["chevalier", "pnj"].includes(doc.type)) return this.document.update({ "system.host": doc.uuid, "system.hostName": doc.name });
  }

  _processFormData(event, form, formData) {
    const data = super._processFormData(event, form, formData);
    for (const k of Object.keys(data)) if (!["name", "img", "system"].includes(k)) delete data[k];
    if (foundry.utils.getProperty(data, "system.year") === "") foundry.utils.setProperty(data, "system.year", null);
    if (data.system) data.system = mergeIndexed(foundry.utils.deepClone(this.document._source.system), data.system);
    return data;
  }

  /** Champs d'une zone (data-group) lus au moment du clic. */
  static #fields(target) {
    const out = {};
    const group = target.closest("[data-group]");
    if (group) for (const el of group.querySelectorAll("select[name], input[name], textarea[name]")) out[el.name] = el.type === "checkbox" ? el.checked : el.value;
    return out;
  }

  static async #onSummon() { await Court.summonAll(this.document); }
  static async #onRemoveAttendee(event, target) { await Court.removeAttendee(this.document, target.dataset.uuid); }
  static async #onPresent(event, target) {
    const att = this.document.system.attendees.find(a => a.uuid === target.dataset.uuid);
    if (att) await Court.setPresence(this.document, att.uuid, !att.present);
  }
  static async #onJudgeAbsence(event, target) { await Court.judgeAbsence(this.document, target.dataset.uuid, target.dataset.excused === "true"); }

  static async #onOpenAffair(event, target) {
    const f = CourSheet.#fields(target);
    if (!f.knight) return ui.notifications.warn(L("PDVF.WinterCourt.Notify.ChooseKnight"));
    await Court.openAffair(this.document, { knight: f.knight, kind: f.kind, to: f.to || "lord" });
  }

  static async #onDropAffair(event, target) { await Court.dropAffair(this.document, target.dataset.id); }

  static async #onResolve(event, target) {
    target.disabled = true;
    try {
      const data = CourSheet.#fields(target);
      const out = await Court.resolve(this.document, target.dataset.id, target.dataset.decision, data);
      if (!out) ui.notifications.warn(L("PDVF.WinterCourt.Notify.Incomplete"));
    } finally { if (this.rendered) this.render(); }
  }

  static async #onDemandAid(event, target) {
    const f = CourSheet.#fields(target);
    const n = await Court.demandAid(this.document, { occasion: f.occasion, perManor: f.perManor });
    ui.notifications.info(F("PDVF.WinterCourt.Notify.AidDemanded", { n }));
  }

  static async #onPublish() { await Court.publishNews(this.document); }
  static async #onFeast() { await Court.createFeast(this.document); }

  static async #onClose() {
    const s = this.document.system;
    if (!s.closed) {
      const pending = courtView(this.document).pendingTotal;
      if (pending) {
        const ok = await DialogV2.confirm({ window: { title: L("PDVF.WinterCourt.CloseCourt") }, classes: [SYSTEM_ID, "pdvf-dialog"],
          content: `<p>${F("PDVF.WinterCourt.CloseConfirm", { n: pending })}</p>` });
        if (!ok) return;
      }
    }
    await Court.closeCourt(this.document, !s.closed);
  }

  static #onOpenActor(event, target) { fromUuid(target.dataset.uuid).then(a => a?.sheet?.render(true)); }
  static #onOpenFeast() { if (this.document.system.feast) fromUuid(this.document.system.feast).then(f => f?.sheet?.render(true)); }
  static async #onClearHost() { await this.document.update({ "system.host": "", "system.hostDomain": "" }); }
}

/** Les fiches de cour ouvertes se redessinent quand un chevalier convoqué porte une affaire. */
export function refreshCourtSheets(actor) {
  for (const app of foundry.applications.instances?.values?.() ?? []) {
    if (app instanceof CourSheet && app.rendered && app.document.system.attendees.some(a => a.uuid === actor.uuid)) app.render();
  }
}
