/**
 * FE Tactique – point d'entrée du système autonome (sans Custom System Builder).
 *
 * Étape 1 : modèles de données, fiches, import depuis un monde CSB.
 * Le moteur de règles (engine.js, config.js) est partagé avec le module CSB :
 * il lit les deux formats de fiche grâce à propsOf() / itemCategory().
 * Les fonctions de jeu du module (combat, cadre de bataille, terrain…) seront portées par étapes.
 */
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
  CONFIG.Actor.trackableAttributes = { unite: { bar: ["barre_pv"], value: ["pv", "blessures", "exp", "pm"] } };

  registerSheets();
  foundry.applications.handlebars.loadTemplates([
    `${MODULE_PATH}/templates/_field.hbs`,
    `${MODULE_PATH}/templates/_items.hbs`
  ]);

  game.system.api = { config, engine, importCsb: importCsbDialog, convertExport, importConverted };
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
