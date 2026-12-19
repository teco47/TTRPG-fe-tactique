/**
 * FE Tactique – point d'entrée du système autonome (sans Custom System Builder).
 *
 * Modèles de données, fiches, import depuis un monde CSB, et toutes les fonctions de jeu
 * (../main.js) : combat, progression, plateau, catalogue et macros. Les scripts lisent et écrivent
 * les deux formats de fiche grâce à propsOf() / propPath() / itemCategory() (config.js, engine.js).
 */
import "../main.js"; // fonctions de jeu (combat, progression, plateau…)
import { MODULE_ID, MODULE_PATH } from "../config.js";
import * as config from "../config.js";
import * as engine from "../engine.js";
import { UniteData, ConvoiData, ITEM_MODELS } from "./data-models.js";
import { FeActor, FeItem } from "./documents.js";
import { registerSheets } from "./sheets.js";
import { TYPE_LABELS } from "./schema.js";
import { importCsbDialog, convertExport, importConverted } from "./import-csb.js";

Hooks.once("init", () => {
  console.log(`${MODULE_ID} | système FE Tactique ${game.system.version}`);

  CONFIG.Actor.documentClass = FeActor;
  CONFIG.Item.documentClass = FeItem;
  CONFIG.Actor.dataModels.unite = UniteData;
  CONFIG.Actor.dataModels.convoi = ConvoiData;
  Object.assign(CONFIG.Item.dataModels, ITEM_MODELS);

  // Libellés des types dans les menus « Créer un acteur / un objet ».
  for (const [type, label] of Object.entries(TYPE_LABELS)) {
    const doc = ["unite", "convoi"].includes(type) ? "Actor" : "Item";
    CONFIG[doc].typeLabels ??= {};
    CONFIG[doc].typeLabels[type] = label;
  }

  // Barre de PV des jetons.
  CONFIG.Actor.trackableAttributes = { unite: { bar: ["barre_pv"], value: ["pv", "blessures", "exp", "pm"] }, convoi: { bar: [], value: ["or", "pool_exp"] } };

  registerSheets();
  foundry.applications.handlebars.loadTemplates([
    `${MODULE_PATH}/templates/_field.hbs`,
    `${MODULE_PATH}/templates/_items.hbs`
  ]);

  game.settings.register(MODULE_ID, "systemVersion", { scope: "world", config: false, type: String, default: "" });

  // L'API commune (macros) est posée par ../main.js sur game.system.api : on y ajoute l'import.
  game.system.api = Object.assign(game.system.api ?? {}, { config, engine, importCsb: importCsbDialog, convertExport, importConverted });
});

/** Bouton « Importer depuis CSB » en bas de l'onglet Acteurs (MJ). */
Hooks.on("renderActorDirectory", (app, html) => {
  if (!game.user.isGM) return;
  const root = html instanceof HTMLElement ? html : html?.[0];
  const footer = root?.querySelector(".directory-footer");
  if (!footer || footer.querySelector(".fe-import-csb")) return;
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "fe-import-csb";
  btn.innerHTML = `<i class="fa-solid fa-file-import"></i> Importer depuis CSB`;
  btn.addEventListener("click", () => importCsbDialog());
  footer.append(btn);
});

/**
 * Mise à jour du monde (MJ, une fois par version) :
 * 0.1.1 : barre 1 = PV et affichage au survol pour les unités et jetons existants sans barre.
 */
Hooks.once("ready", async () => {
  if (!game.user.isGM || game.user !== game.users.activeGM) return;
  const done = game.settings.get(MODULE_ID, "systemVersion");
  if (done === game.system.version) return;
  const HOVER = CONST.TOKEN_DISPLAY_MODES.HOVER;
  const fixBars = (t) => {
    const changes = {};
    if (!t.bar1?.attribute) changes["bar1.attribute"] = "barre_pv";
    if (!t.displayBars) changes.displayBars = HOVER;
    return changes;
  };
  if (foundry.utils.isNewerVersion("0.1.1", done || "0.0.0")) {
    const actors = game.actors.filter(a => a.type === "unite")
      .map(a => ({ _id: a.id, ...Object.fromEntries(Object.entries(fixBars(a.prototypeToken)).map(([k, v]) => [`prototypeToken.${k}`, v])) }))
      .filter(u => Object.keys(u).length > 1);
    if (actors.length) await Actor.updateDocuments(actors);
    for (const scene of game.scenes) {
      const tokens = scene.tokens.filter(t => t.actor?.type === "unite")
        .map(t => ({ _id: t.id, ...fixBars(t) })).filter(u => Object.keys(u).length > 1);
      if (tokens.length) await scene.updateEmbeddedDocuments("Token", tokens);
    }
  }
  // 0.7.1 : les objets tirés du compendium avant cette version pointaient vers modules/fe-tactique (icônes cassées)
  if (foundry.utils.isNewerVersion("0.7.1", done || "0.0.0")) await fixLegacyImages();
  // 0.8.0 : révision des traits (noms, types, effets) sur les fiches ; le prix payé ne change pas
  if (foundry.utils.isNewerVersion("0.8.0", done || "0.0.0")) await migrateTraits();
  // 0.9.0 : classes avancées ; Boost [+10 PV] devient PV +5, Canto et Vision nocturne ont un prix par classe,
  // les classes de base des fiches reçoivent leurs promotions possibles
  if (foundry.utils.isNewerVersion("0.9.0", done || "0.0.0")) { await migrateTraits(); await migrateClassPromotions(); }
  // 0.9.1 : les classes avancées n'offrent plus le rang D ; Représailles et Épines ne tuent plus
  if (foundry.utils.isNewerVersion("0.9.1", done || "0.0.0")) { await migrateTraits(); await migrateAdvancedRank(); }
  await game.settings.set(MODULE_ID, "systemVersion", game.system.version);
});

/** 0.8.0 : met à jour les traits portés par les unités (fiches et jetons non liés) selon la révision des traits. */
async function migrateTraits() {
  const fix = (actor) => actor.items.filter(i => i.type === "trait").map(i => {
    const m = config.traitMigration(i.name, i.system ?? {});
    if (!m) return null;
    const upd = { _id: i.id, ...Object.fromEntries(Object.entries(m.system).map(([k, v]) => [`system.${k}`, v])) };
    if (m.name) upd.name = m.name;
    return upd;
  }).filter(Boolean);
  for (const actor of game.actors) {
    const items = fix(actor);
    if (items.length) await actor.updateEmbeddedDocuments("Item", items);
  }
  for (const scene of game.scenes) for (const t of scene.tokens) {
    if (t.actorLink || !t.actor) continue;
    const items = fix(t.actor);
    if (items.length) await t.actor.updateEmbeddedDocuments("Item", items);
  }
}

/** 0.9.0 : promotions possibles (champ vide) des classes de base posées sur les fiches et dans le monde. */
async function migrateClassPromotions() {
  const fix = (items) => items.filter(i => i.type === "classe" && config.CLASSES[i.name] && !String(i.system?.cl_promos ?? "").trim())
    .map(i => ({ _id: i.id, "system.cl_promos": config.basePromotions(i.name).join(", ") }));
  const world = fix(game.items.contents);
  if (world.length) await Item.updateDocuments(world);
  for (const actor of game.actors) {
    const items = fix(actor.items.contents);
    if (items.length) await actor.updateEmbeddedDocuments("Item", items);
  }
  for (const scene of game.scenes) for (const t of scene.tokens) {
    if (t.actorLink || !t.actor) continue;
    const items = fix(t.actor.items.contents);
    if (items.length) await t.actor.updateEmbeddedDocuments("Item", items);
  }
}

/** 0.9.1 : rang offert des classes avancées (D en 0.9.0) ramené à E (aucun rang offert). Les rangs déjà reçus restent. */
async function migrateAdvancedRank() {
  const fix = (items) => items.filter(i => i.type === "classe" && config.ADVANCED_CLASSES[i.name] && i.system?.cl_rang === "D")
    .map(i => ({ _id: i.id, "system.cl_rang": config.ADVANCED_RANK }));
  const world = fix(game.items.contents);
  if (world.length) await Item.updateDocuments(world);
  for (const actor of game.actors) {
    const items = fix(actor.items.contents);
    if (items.length) await actor.updateEmbeddedDocuments("Item", items);
  }
  for (const scene of game.scenes) for (const t of scene.tokens) {
    if (t.actorLink || !t.actor) continue;
    const items = fix(t.actor.items.contents);
    if (items.length) await t.actor.updateEmbeddedDocuments("Item", items);
  }
}

/** Remplace « modules/fe-tactique/ » par le dossier du système dans les images des objets (monde et fiches). */
async function fixLegacyImages() {
  const OLD = `modules/${MODULE_ID}/`;
  const NEW = `${MODULE_PATH}/`;
  if (OLD === NEW) return;
  const fix = (docs) => docs.filter(d => d.img?.startsWith(OLD)).map(d => ({ _id: d.id, img: NEW + d.img.slice(OLD.length) }));
  const worldItems = fix(game.items.contents);
  if (worldItems.length) await Item.updateDocuments(worldItems);
  for (const actor of game.actors) {
    const items = fix(actor.items.contents);
    if (items.length) await actor.updateEmbeddedDocuments("Item", items);
  }
  for (const scene of game.scenes) for (const t of scene.tokens) {
    if (t.actorLink || !t.actor) continue;
    const items = fix(t.actor.items.contents);
    if (items.length) await t.actor.updateEmbeddedDocuments("Item", items);
  }
}
