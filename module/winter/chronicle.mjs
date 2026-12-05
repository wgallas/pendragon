/**
 * Chronique de l'hiver : une entrée de journal par chevalier, une page par hiver.
 * Chaque étape y écrit sa section (repérée par data-pdvf-section) : les faits de l'année, les questions
 * posées au joueur et ses réponses. Le joueur continue ensuite d'écrire dans la page elle-même.
 * Un joueur qui ne peut pas créer d'entrée de journal passe par le MJ (socket du système).
 */
import { SYSTEM_ID } from "../config.mjs";
import { SOCKET } from "./engine.mjs";

const L = (k) => game.i18n.localize(k);
const F = (k, d) => game.i18n.format(k, d);
const FLAG = "chronicle";

/** Texte sûr pour le HTML d'une page. */
export function esc(text) {
  return String(text ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/** Paragraphes d'une réponse saisie (lignes vides = nouveaux paragraphes). */
export function answerHtml(text) {
  const t = String(text ?? "").trim();
  if (!t) return `<p class="pdvf-chronicle-blank">…</p>`;
  return t.split(/\n\s*\n/).map(p => `<p>${esc(p.trim()).replace(/\s*\n\s*/g, "<br>")}</p>`).join("");
}

/** L'entrée de journal de la chronique d'un chevalier. */
export function chronicleOf(actor) {
  return game.journal?.find(j => j.getFlag(SYSTEM_ID, FLAG) === actor.uuid) ?? null;
}

/** La page d'un hiver dans la chronique. */
export function chroniclePage(actor, year) {
  return chronicleOf(actor)?.pages.find(p => p.getFlag(SYSTEM_ID, "year") === year) ?? null;
}

/**
 * Remplace une section de la page, ou l'ajoute à la fin si elle n'y est pas (ou plus : l'éditeur a pu
 * la défaire). Le contenu d'une section ne contient jamais de <div>, d'où la recherche simple.
 */
export function mergeSection(content, section, html) {
  const block = `<div data-pdvf-section="${section}">${html}</div>`;
  const re = new RegExp(`<div[^>]*data-pdvf-section="${section}"[^>]*>[\\s\\S]*?</div>`);
  if (re.test(content ?? "")) return content.replace(re, () => block);
  // Nouvelle section : avant la première section d'une étape plus tardive de l'hiver.
  const rank = SECTION_ORDER.indexOf(section);
  if (rank >= 0) {
    for (const later of SECTION_ORDER.slice(rank + 1)) {
      const m = (content ?? "").match(new RegExp(`<div[^>]*data-pdvf-section="${later}"`));
      if (m) return content.slice(0, m.index) + block + content.slice(m.index);
    }
  }
  return `${content ?? ""}${block}`;
}

/** Ordre des sections dans la page d'un hiver (celui des étapes). */
export const SECTION_ORDER = ["solo", "event", "court", "lands"];

/**
 * Écrit (ou réécrit) la section d'une étape dans la page de l'hiver.
 * @param {Actor} actor le chevalier
 * @param {number} year l'année de l'hiver
 * @param {string} section identifiant de la section (lands…)
 * @param {string} html contenu, déjà échappé
 */
export async function writeChronicleSection(actor, year, section, html) {
  const j = chronicleOf(actor);
  const local = game.user.isGM || (j ? j.isOwner : game.user.can("JOURNAL_CREATE"));
  if (local) return applySection(actor, year, section, html);
  if (!game.users.activeGM) return ui.notifications.warn(L("PDVF.Chronicle.NoGM"));
  game.socket.emit(SOCKET, { type: "winterChronicle", knight: actor.uuid, year, section, html, user: game.user.id });
}

/** Côté MJ : section demandée par le joueur d'un chevalier. */
export async function onChronicleSocket(data) {
  if (!game.users.activeGM?.isSelf) return;
  const user = game.users.get(data.user);
  const knight = fromUuidSync(data.knight);
  if (!user || !knight?.testUserPermission(user, "OWNER")) return;
  await applySection(knight, Number(data.year), String(data.section), String(data.html));
}

async function applySection(actor, year, section, html) {
  let j = chronicleOf(actor);
  if (!j) {
    const ownership = { default: CONST.DOCUMENT_OWNERSHIP_LEVELS.NONE };
    for (const u of game.users) {
      if (!u.isGM && actor.testUserPermission(u, "OWNER")) ownership[u.id] = CONST.DOCUMENT_OWNERSHIP_LEVELS.OWNER;
    }
    if (!game.user.isGM) ownership[game.user.id] = CONST.DOCUMENT_OWNERSHIP_LEVELS.OWNER;
    j = await JournalEntry.implementation.create({
      name: F("PDVF.Chronicle.Name", { name: actor.name }), ownership,
      folder: game.user.isGM ? (await chronicleFolder())?.id ?? null : null,
      flags: { [SYSTEM_ID]: { [FLAG]: actor.uuid } }
    });
  }
  const page = j.pages.find(p => p.getFlag(SYSTEM_ID, "year") === year);
  if (!page) {
    const content = mergeSection(`<h1>${esc(F("PDVF.Chronicle.PageTitle", { year, name: actor.name }))}</h1>`, section, html);
    await j.createEmbeddedDocuments("JournalEntryPage", [{
      name: F("PDVF.Chronicle.Page", { year }), type: "text", sort: year,
      text: { content, format: CONST.JOURNAL_ENTRY_PAGE_FORMATS.HTML },
      flags: { [SYSTEM_ID]: { year } }
    }]);
  } else {
    await page.update({ "text.content": mergeSection(page.text.content, section, html) });
  }
  return j;
}

/** Dossier « Chroniques » des journaux (créé par le MJ). */
async function chronicleFolder() {
  const name = L("PDVF.Chronicle.Folder");
  return game.folders.find(f => f.type === "JournalEntry" && f.name === name)
    ?? Folder.implementation.create({ name, type: "JournalEntry", color: "#7A1E14" });
}

/** Ouvre la chronique du chevalier à la page de l'hiver. */
export function openChronicle(actor, year) {
  const j = chronicleOf(actor);
  if (!j) return ui.notifications.info(L("PDVF.Chronicle.None"));
  const page = chroniclePage(actor, year);
  j.sheet.render(true, page ? { pageId: page.id } : {});
}
