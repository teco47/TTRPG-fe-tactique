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
import { generatedHpFix, classMigration, unitMigration, classDiceMigration, unitDiceMigration, weaponPowerMigration } from "../migration.js";
import { registerClassSprites, applyClassSprite } from "../sprites.js";
import { migrateSummonSprites } from "../spectre.js";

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
  registerClassSprites();
  foundry.applications.handlebars.loadTemplates([
    `${MODULE_PATH}/templates/_field.hbs`,
    `${MODULE_PATH}/templates/_items.hbs`
  ]);

  game.settings.register(MODULE_ID, "systemVersion", { scope: "world", config: false, type: String, default: "" });

  // L'API commune (macros) est posée par ../main.js sur game.system.api : on y ajoute l'import.
  game.system.api = Object.assign(game.system.api ?? {}, { config, engine, importCsb: importCsbDialog, convertExport, importConverted, applyClassSprite });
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
  // 0.9.1 : Représailles et Épines ne tuent plus (le rang offert par les classes avancées n'existe plus depuis 0.20.0)
  if (foundry.utils.isNewerVersion("0.9.1", done || "0.0.0")) await migrateTraits();
  // 0.11.0 : bilan d'équilibrage des traits ; Canto en trois niveaux, Transport retiré
  if (foundry.utils.isNewerVersion("0.11.0", done || "0.0.0")) { await migrateTraits(); await migrateCanto(); }
  // 0.12.0 : sprites des classes de base ; les unités dont le portrait ou le jeton est encore l'image par défaut reçoivent celui de leur classe
  if (foundry.utils.isNewerVersion("0.12.0", done || "0.0.0")) {
    for (const actor of game.actors) await applyClassSprite(actor);
    for (const scene of game.scenes) for (const t of scene.tokens) if (!t.actorLink && t.actor) await applyClassSprite(t.actor);
  }
  // 0.14.0 : jetons à sprite à la largeur d'une case ; les grands sprites (Écuyer, Coursier) débordent vers le haut
  // 0.14.1 : grands sprites aussi à l'échelle 0,75
  // 0.18.0 : sprites des classes avancées ; les unités promues à image par défaut prennent celui de leur classe avancée
  if (foundry.utils.isNewerVersion("0.18.0", done || "0.0.0")) {
    for (const actor of game.actors) await applyClassSprite(actor);
    for (const scene of game.scenes) for (const t of scene.tokens) if (!t.actorLink && t.actor) await applyClassSprite(t.actor);
  }
  // 0.17.0 : Spectre du Shaman codé (capacité du menu d'action) ; le trait des fiches prend son nouveau type et son effet
  if (foundry.utils.isNewerVersion("0.17.0", done || "0.0.0")) await migrateTraits();
  // 0.18.1 : Canto inférieur à 3 cases, Canto à 5 cases ; le texte des traits des fiches suit
  if (foundry.utils.isNewerVersion("0.18.1", done || "0.0.0")) await migrateTraits();
  // 0.20.0 : rang E supprimé, 3 dés de classe, classes renommées, élites, traits révisés
  if (foundry.utils.isNewerVersion("0.20.0", done || "0.0.0")) { await migrateClasses(); await migrateTraits(); }
  // 0.21.0 : nouveaux sprites 24 × 24 et 24 × 32 (échelle 1, nouvel ancrage) et sprites des élites ; après migrateClasses, qui renomme les classes
  if (foundry.utils.isNewerVersion("0.21.0", done || "0.0.0")) {
    for (const actor of game.actors) await applyClassSprite(actor);
    for (const scene of game.scenes) for (const t of scene.tokens) if (!t.actorLink && t.actor) await applyClassSprite(t.actor);
  }
  // 0.23.0 : dés du d10 au d4, base de 20 PV, nouveaux bonus de classe ; après migrateClasses, qui renomme les classes
  if (foundry.utils.isNewerVersion("0.23.0", done || "0.0.0")) await migrateDice();
  // 0.23.1 : bonus ajustés (Sauvage, Chevalier, Général) ; 0.23.2 : +3 PV par promotion ; les fiches sont déjà aux nouveaux dés, seuls leurs objets Classe suivent
  else if (foundry.utils.isNewerVersion("0.23.2", done)) await migrateDice({ classesOnly: true });
  // 0.24.0 : +2 Puissance sur toutes les armes, celles des ennemis et du convoi comprises
  if (foundry.utils.isNewerVersion("0.24.0", done || "0.0.0")) await migrateWeapons();
  // 0.24.1 : sprites du Maître d'arme ; ceux des fiches et des jetons quittent le sprite de leur classe avancée
  if (foundry.utils.isNewerVersion("0.24.1", done || "0.0.0")) {
    for (const actor of game.actors) await applyClassSprite(actor);
    for (const scene of game.scenes) for (const t of scene.tokens) if (!t.actorLink && t.actor) await applyClassSprite(t.actor);
  }
  // 0.24.2 : sprites du Spectre, des Élémentaires et du drapeau
  if (foundry.utils.isNewerVersion("0.24.2", done || "0.0.0")) await migrateSummonSprites();
  // 0.24.3 : ennemis générés créés avec des PV amputés des bonus de leurs classes
  if (foundry.utils.isNewerVersion("0.24.3", done || "0.0.0")) await migrateGeneratedHp();
  await game.settings.set(MODULE_ID, "systemVersion", game.system.version);
});

/** 0.24.3 : remet à leurs PV maximum les ennemis générés coupés à la création. Un ennemi blessé en combat ne change pas. */
async function migrateGeneratedHp() {
  for (const actor of game.actors) {
    const pv = actor.type === "unite" ? generatedHpFix(actor) : null;
    if (pv) await actor.update({ "system.pv": pv });
  }
  // Un jeton non lié suit sa fiche, sauf s'il a ses propres PV
  for (const scene of game.scenes) for (const t of scene.tokens) {
    const pv = !t.actorLink && t.actor?.type === "unite" ? generatedHpFix(t.actor) : null;
    if (pv) await t.actor.update({ "system.pv": pv });
  }
}

/** 0.24.0 : les armes et tomes du catalogue (monde, fiches, convoi, jetons non liés) prennent leur nouvelle Puissance. */
async function migrateWeapons() {
  const fix = (items) => items.filter(i => i.type === "arme" || i.type === "tome").map(i => {
    const m = weaponPowerMigration(i.name, i.system);
    return m ? { _id: i.id, "system.pui": m.pui } : null;
  }).filter(Boolean);
  const world = fix(game.items);
  if (world.length) await Item.updateDocuments(world);
  const owned = async (actor) => {
    const items = fix(actor.items);
    if (items.length) await actor.updateEmbeddedDocuments("Item", items);
  };
  for (const actor of game.actors) await owned(actor);
  for (const scene of game.scenes) for (const t of scene.tokens) if (!t.actorLink && t.actor) await owned(t.actor);
}

/**
 * 0.23.0 : conversion des personnages et des objets Classe. Le drapeau « des10 » évite de convertir deux fois une fiche
 * si le premier lancement est interrompu. Les ennemis gardent leurs stats et leurs objets Classe.
 */
async function migrateDice({ classesOnly = false } = {}) {
  const flat = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [`system.${k}`, v]));
  const world = game.items.filter(i => i.type === "classe").map(i => {
    const system = classDiceMigration(i.name, i.system);
    return system ? { _id: i.id, ...flat(system) } : null;
  }).filter(Boolean);
  if (world.length) await Item.updateDocuments(world);
  const report = [];
  const fix = async (actor) => {
    if (actor.type !== "unite") return;
    const m = unitDiceMigration(actor.system, actor.items.filter(i => i.type === "classe").map(i => ({ id: i.id, name: i.name, props: i.system })), actor.flags?.[MODULE_ID] ?? {});
    if (!m) return;
    // Fiche déjà convertie : seuls ses objets Classe sont repris, ce qui est sans effet s'ils sont à jour.
    const done = classesOnly || actor.getFlag(MODULE_ID, "des10");
    if (!done) await actor.update({ ...flat(m.actor), [`flags.${MODULE_ID}.des10`]: true, [`flags.${MODULE_ID}.diceBought`]: 0 });
    // Classe qui donne plus de PV qu'avant : les PV actuels montent d'autant (après les objets, sinon ensureDefaults les ramène à l'ancien maximum)
    const hpOf = (id) => Number(actor.items.find(x => x.id === id)?.system.cl_mod_pv ?? 0);
    const gain = classesOnly ? m.items.reduce((a, i) => a + Number(i.system.cl_mod_pv ?? hpOf(i._id)) - hpOf(i._id), 0) : 0;
    if (m.items.length) await actor.updateEmbeddedDocuments("Item", m.items.map(i => ({ _id: i._id, ...flat(i.system) })), { feSkipClass: true });
    if (gain > 0 && actor.system.pv > 0) await actor.update({ "system.pv": actor.system.pv + gain });
    if (!done) report.push(`<li><b>${foundry.utils.escapeHTML(actor.name)}</b>${m.refund ? ` : ${m.refund} PM rendus` : ""}</li>`);
  };
  for (const actor of game.actors) await fix(actor);
  for (const scene of game.scenes) for (const t of scene.tokens) if (!t.actorLink && t.actor) await fix(t.actor);
  if (report.length) await ChatMessage.create({
    whisper: [game.user.id],
    content: `<div class="fe-chat"><h3>Nouveaux dés : fiches converties</h3><ul>${report.join("")}</ul><p>Chaque personnage a maintenant des d10, <b>un d10 libre et des crans à placer</b> : sur sa fiche, onglet Stats, <i>Modifier les stats</i>, puis + pour le d10 et un clic sur un dé pour les crans. Les dés achetés sont remboursés en PM. Les ennemis ne changent pas.</p></div>`
  });
}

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

/**
 * 0.11.0 : Canto acheté par un Écuyer → Canto inférieur (PM remboursés) ; Écuyer et Coursier reçoivent Canto inférieur ;
 * les objets Classe Écuyer et Coursier (monde et fiches) indiquent leurs nouveaux traits par défaut.
 */
async function migrateCanto() {
  const low = config.TRAITS.find(t => t.nom === "Canto inférieur");
  const lowSystem = { classes: low.classes, prix_pm: 0, prix_classes: "", type_trait: low.type, effet: low.effet, remplace: "", requis: "" };
  const fixClasses = (items) => items.filter(i => i.type === "classe" && ["Écuyer", "Coursier"].includes(i.name) && i.system?.cl_trait !== config.CLASSES[i.name].traitDefaut)
    .map(i => ({ _id: i.id, "system.cl_trait": config.CLASSES[i.name].traitDefaut }));
  const world = fixClasses(game.items.contents);
  if (world.length) await Item.updateDocuments(world);
  const fixActor = async (actor) => {
    if (actor.type !== "unite") return;
    const classItems = fixClasses(actor.items.contents);
    if (classItems.length) await actor.updateEmbeddedDocuments("Item", classItems);
    const classes = actor.items.filter(i => i.type === "classe").map(i => i.name);
    const traits = actor.items.filter(i => i.type === "trait");
    const plan = config.cantoPlan(classes, traits.map(i => i.name));
    if (plan.rename) {
      const canto = traits.find(i => i.name.trim() === "Canto");
      const paid = Number(canto.getFlag(MODULE_ID, "paid") ?? canto.system?.prix_pm ?? 0) || 0;
      await canto.update({ name: low.nom, ...Object.fromEntries(Object.entries(lowSystem).map(([k, v]) => [`system.${k}`, v])), [`flags.${MODULE_ID}.paid`]: 0 });
      if (paid) await actor.update({ "system.pm": Number(actor.system?.pm ?? 0) + paid });
    }
    if (plan.add) {
      const { catalogItemData } = await import("../setup.js");
      const d = catalogItemData(low.nom);
      if (d) {
        delete d.flags?.[MODULE_ID]?.catalog;
        config.propsOf(d).equipe = true;
        await actor.createEmbeddedDocuments("Item", [d], { feNoCost: true });
      }
    }
  };
  for (const actor of game.actors) await fixActor(actor);
  for (const scene of game.scenes) for (const t of scene.tokens) if (!t.actorLink && t.actor) await fixActor(t.actor);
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

/**
 * 0.20.0 : Scribe → Prêtre, Prêtre avancé → Évêque, 3 dés de classe, Mouvement 4 à pied, promotions vers les élites ;
 * les dés et le Mouvement des fiches suivent l'écart avec leur ancienne classe. Aucun niveau n'est relancé.
 */
async function migrateClasses() {
  const flat = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [`system.${k}`, v]));
  const world = game.items.filter(i => i.type === "classe").map(i => {
    const m = classMigration(i.name, i.system);
    return m ? { _id: i.id, name: m.name, ...flat(m.system) } : null;
  }).filter(Boolean);
  if (world.length) await Item.updateDocuments(world);
  const traits = game.items.filter(i => i.type === "trait").map(i => {
    const m = config.traitMigration(i.name, i.system ?? {});
    return m ? { _id: i.id, ...(m.name ? { name: m.name } : {}), ...flat(m.system) } : null;
  }).filter(Boolean);
  if (traits.length) await Item.updateDocuments(traits);
  const fix = async (actor) => {
    if (actor.type !== "unite") return;
    const m = unitMigration(actor.system, actor.items.filter(i => i.type === "classe").map(i => ({ id: i.id, name: i.name, props: i.system })));
    if (!m) return;
    if (m.items.length) await actor.updateEmbeddedDocuments("Item", m.items.map(i => ({ _id: i._id, name: i.name, ...flat(i.system) })), { feSkipClass: true });
    if (Object.keys(m.actor).length) await actor.update(flat(m.actor));
  };
  for (const actor of game.actors) await fix(actor);
  for (const scene of game.scenes) for (const t of scene.tokens) if (!t.actorLink && t.actor) await fix(t.actor);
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
