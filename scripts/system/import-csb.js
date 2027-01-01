/**
 * FE Tactique (système) – import des unités, convois et objets d'un monde Custom System Builder.
 *
 * Fichiers acceptés :
 *  - l'export du monde fait par la macro du module « FE – Exporter le monde vers le système (JSON) »
 *    ({ format: "fe-tactique-monde", actors: [...], items: [...], folders: [...] }) ;
 *  - l'export d'un seul acteur ou objet (clic droit > Exporter les données) ;
 *  - un tableau de ces exports.
 * Les identifiants sont conservés : les soutiens (rangés par identifiant d'acteur) restent valides.
 */
import { TEMPLATE_IDS, MODULE_ID } from "../config.js";
import { classMigration, unitMigration, classDiceMigration, unitDiceMigration, weaponPowerMigration } from "../migration.js";
import { FIELDS, ACTOR_TYPES, ITEM_TYPES } from "./schema.js";

const BY_TEMPLATE = Object.fromEntries(Object.entries(TEMPLATE_IDS).map(([type, id]) => [id, type]));

/** Type FE d'un document CSB exporté (null si ce n'est pas une fiche FE, ou si c'est un modèle CSB). */
export function csbType(data) {
  if (!data || String(data.type ?? "").startsWith("_")) return null; // _template, _equippableItemTemplate
  if (ACTOR_TYPES.includes(data.type) || ITEM_TYPES.includes(data.type)) return data.system?.props ? null : data.type;
  const fromTpl = BY_TEMPLATE[data.system?.template];
  if (fromTpl) return fromTpl;
  // Objet sans modèle connu : on devine d'après ses champs (même logique qu'itemCategory).
  const p = data.system?.props;
  if (!p) return null;
  if (p.cl_mvt !== undefined) return "classe";
  if (p.mc_cle !== undefined) return "motcle";
  if (p.type_trait !== undefined) return "trait";
  if (p.effet_sceptre !== undefined) return "sceptre";
  if (p.effet_objet !== undefined) return "objet";
  if (p.type_arme !== undefined) return ["lumiere", "anima", "tenebres"].includes(p.type_arme) ? "tome" : "arme";
  if (p.niveau !== undefined || p.base_pv !== undefined) return "unite";
  if (p.or !== undefined && p.pool_exp !== undefined) return "convoi";
  return null;
}

/** Ne garde que les champs connus du type (les champs calculés de CSB sont ignorés). */
function pickProps(type, props = {}) {
  const out = {};
  for (const [key] of FIELDS[type]) if (props[key] !== undefined && props[key] !== null) out[key] = props[key];
  return out;
}

/** Convertit un objet CSB exporté en données d'objet du système (null s'il n'est pas reconnu). */
export function convertItem(data) {
  const type = csbType(data);
  if (!type || !ITEM_TYPES.includes(type)) return null;
  return {
    _id: data._id, name: data.name, type, img: data.img, sort: data.sort ?? 0,
    folder: data.folder ?? null, flags: data.flags ?? {}, ownership: data.ownership,
    system: pickProps(type, data.system?.props)
  };
}

/** Convertit un acteur CSB exporté (avec ses objets) en données d'acteur du système. */
export function convertActor(data) {
  const type = csbType(data);
  if (!type || !ACTOR_TYPES.includes(type)) return null;
  const items = (data.items ?? []).map(convertItem).filter(Boolean);
  const token = data.prototypeToken ? foundry_clone(data.prototypeToken) : undefined;
  if (token && type === "unite") {
    // La barre de PV CSB pointait vers un attribut CSB : on la remplace par celle du système.
    token.bar1 = { attribute: "barre_pv" };
    if (token.bar2) token.bar2 = { attribute: null };
  }
  const actor = {
    _id: data._id, name: data.name, type, img: data.img, sort: data.sort ?? 0,
    folder: data.folder ?? null, flags: data.flags ?? {}, ownership: data.ownership,
    prototypeToken: token, effects: data.effects ?? [],
    system: pickProps(type, data.system?.props), items
  };
  for (const i of items) if (i.type !== "classe") upgradeItem(i); // les classes d'une fiche suivent upgradeUnit
  return type === "unite" ? upgradeUnit(actor) : actor;
}

/** Un monde CSB a toujours les anciennes règles : classes renommées (0.20.0), puis dés du d10 au d4 (0.23.0). */
function upgradeUnit(actor) {
  const classes = () => actor.items.filter(i => i.type === "classe").map(i => ({ id: i._id, name: i.name, props: i.system }));
  for (const plan of [(p, c) => unitMigration(p, c), (p, c) => unitDiceMigration(p, c, actor.flags?.[MODULE_ID])]) {
    const m = plan(actor.system, classes());
    if (!m) continue;
    for (const { _id, name, system } of m.items) {
      const item = actor.items.find(i => i._id === _id);
      Object.assign(item.system, system);
      if (name) item.name = name;
    }
    Object.assign(actor.system, m.actor);
    if ("refund" in m) actor.flags = { ...actor.flags, [MODULE_ID]: { ...actor.flags?.[MODULE_ID], des10: true, diceBought: 0 } };
  }
  return actor;
}

/** Arme (0.24.0) ou objet Classe posé dans le monde CSB : mêmes mises à jour. */
function upgradeItem(item) {
  if (item?.type === "arme" || item?.type === "tome") Object.assign(item.system, weaponPowerMigration(item.name, item.system));
  if (item?.type !== "classe") return item;
  const m = classMigration(item.name, item.system);
  if (m) { item.name = m.name; Object.assign(item.system, m.system); }
  Object.assign(item.system, classDiceMigration(item.name, item.system));
  return item;
}

const foundry_clone = (o) => JSON.parse(JSON.stringify(o));

/** Lit un fichier d'export et le répartit en acteurs, objets et dossiers convertis. */
export function convertExport(json) {
  const list = Array.isArray(json) ? json : json?.format === "fe-tactique-monde" ? [...(json.actors ?? []), ...(json.items ?? [])] : [json];
  const actors = [], items = [], skipped = [];
  for (const d of list) {
    const a = convertActor(d);
    if (a) { actors.push(a); continue; }
    const i = upgradeItem(convertItem(d));
    if (i) { items.push(i); continue; }
    if (d && !String(d.type ?? "").startsWith("_")) skipped.push(d.name ?? "?");
  }
  const folders = (json?.folders ?? []).filter(f => ["Actor", "Item"].includes(f.type))
    .map(f => ({ _id: f._id, name: f.name, type: f.type, folder: f.folder ?? null, color: f.color, sort: f.sort ?? 0, sorting: f.sorting }));
  // Un document dont le dossier n'est pas importé atterrit à la racine.
  const ids = new Set(folders.map(f => f._id));
  for (const d of [...actors, ...items]) if (d.folder && !ids.has(d.folder)) d.folder = null;
  for (const f of folders) if (f.folder && !ids.has(f.folder)) f.folder = null;
  return { actors, items, folders, skipped };
}

/** Macro / bouton : choisir un fichier JSON et importer son contenu dans le monde. */
export async function importCsbDialog() {
  if (!game.user.isGM) return ui.notifications.warn("Réservé au MJ.");
  const { DialogV2 } = foundry.applications.api;
  const file = await DialogV2.prompt({
    window: { title: "Importer depuis un monde CSB" },
    content: `<p>Choisis le fichier JSON exporté depuis ton monde Custom System Builder (macro <b>FE – Exporter le monde vers le système</b>, ou clic droit > Exporter les données sur un acteur ou un objet).</p>
      <input type="file" name="file" accept=".json,application/json">
      <p class="hint">Les unités et objets qui existent déjà (même identifiant) sont mis à jour, les autres sont créés.</p>`,
    ok: { label: "Importer", callback: (event, button) => button.form.elements.file.files[0] ?? null }
  });
  if (!file) return;
  try {
    const json = JSON.parse(await file.text());
    const report = await importConverted(convertExport(json));
    ui.notifications.info(`Import terminé : ${report.actors} acteur(s), ${report.items} objet(s), ${report.folders} dossier(s).${report.skipped.length ? ` Ignorés : ${report.skipped.join(", ")}.` : ""}`);
  } catch (err) {
    console.error(`${MODULE_ID} | import CSB`, err);
    ui.notifications.error(`Import impossible : ${err.message}`);
  }
}

/** Crée ou met à jour les documents convertis (en gardant leurs identifiants). */
export async function importConverted({ actors, items, folders, skipped }) {
  const upsert = async (cls, collection, list) => {
    const create = list.filter(d => !collection.has(d._id));
    const update = list.filter(d => collection.has(d._id));
    if (create.length) await cls.createDocuments(create, { keepId: true });
    for (const d of update) {
      const doc = collection.get(d._id);
      const { items: embedded, ...rest } = d;
      await doc.update(rest, { recursive: false, diff: false });
      if (embedded) {
        await doc.deleteEmbeddedDocuments("Item", doc.items.map(i => i.id));
        await doc.createEmbeddedDocuments("Item", embedded, { keepId: true });
      }
    }
  };
  // Les dossiers parents d'abord, un niveau de profondeur à la fois.
  const byId = new Map(folders.map(f => [f._id, f]));
  const depth = (f, n = 0) => (f.folder && byId.has(f.folder) && n < 10) ? depth(byId.get(f.folder), n + 1) : n;
  const levels = [];
  for (const f of folders) (levels[depth(f)] ??= []).push(f);
  for (const level of levels) if (level) await upsert(Folder, game.folders, level);
  await upsert(Item, game.items, items);
  await upsert(Actor, game.actors, actors);
  return { actors: actors.length, items: items.length, folders: folders.length, skipped };
}
