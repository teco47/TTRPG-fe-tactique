/**
 * FE Tactique – installation dans le monde (macros, convoi), données du catalogue et création d'unités.
 * Le catalogue, les macros et le journal des règles sont livrés dans les compendiums du système (tools/build-packs.mjs).
 */
import {
  MODULE_ID, MODULE_PATH, WEAPONS, TOMES, STAVES, OBJECTS, TRAITS, CLASSES, ADVANCED_CLASSES, ELITE_CLASSES, PROMOTED_CLASSES, START_RANK, basePromotions, prixClassesText, KEYWORDS, WEAPON_TYPES, UNIT_ROLES, TOKEN_SCALE, RING_SUBJECT_SCALE, ringEnabled, isUnitActor, propsOf, propPath, isUnitSheet, fePackage, API_EXPR
} from "./config.js";
import { SPRITE_DIR, tokenTexture } from "./sprites.js";
import { ensureConvoy } from "./convoi.js";
import { STAT_BASELINE, readUnit, effectiveStats } from "./engine.js";
import { unitPropsFromClass } from "./progression.js";
import { resolvePath, lineClass } from "./class-line.js";
import { timedEffectData } from "./status.js";
import { resetBattle } from "./battle-hud.js";
import { RULES_JOURNAL_NAME } from "./rules.js";

const DialogV2 = () => foundry.applications.api.DialogV2;

/* ------------------------------------------------------------------ */
/*  Barre de PV des jetons                                             */
/* ------------------------------------------------------------------ */

/** Barre de PV (bar1) visible au survol pour tout le monde, nom visible au survol. */
export function tokenBars() {
  return {
    displayBars: CONST.TOKEN_DISPLAY_MODES.HOVER, displayName: CONST.TOKEN_DISPLAY_MODES.HOVER,
    bar1: { attribute: "barre_pv" }
  };
}

/* ------------------------------------------------------------------ */
/*  Données d'objets                                                   */
/* ------------------------------------------------------------------ */

/** Données d'objet du catalogue au format du système : type = catégorie, champs dans system. */
export function asPackageItem(data, cat) {
  return { name: data.name, type: cat, img: data.img, system: { ...(data.system?.props ?? {}) }, flags: data.flags };
}

const icon = (type) => `${MODULE_PATH}/assets/icons/${WEAPON_TYPES[type]?.icon ?? "icone-ep.png"}`;

export function weaponItemData(w) {
  const cat = WEAPON_TYPES[w.type]?.magic ? "tome" : "arme";
  return asPackageItem({
    name: w.nom, type: "equippableItem", img: icon(w.type),
    system: {
      props: {
        type_arme: w.type, rang_req: w.rang, pui: w.pui, prec: w.prec, crit: w.crit ?? 0, sans_crit: w.crit === null,
        poids: w.poids, por_min: w.porMin, por_max: w.porMax, dur: w.dur, dur_max: w.dur, prix: w.prix,
        efficace: w.efficace ?? "", special: w.special ?? "aucun", sans_riposte: !!w.sansRiposte,
        bonus_esq: w.bonusEsq ?? 0, bonus_def: w.bonusDef ?? 0, bonus_res: w.bonusRes ?? 0,
        malus_stat: w.malusStat || "aucun", malus_val: w.malusVal ?? 0, equipee: false, effet: w.effet ?? ""
      }
    },
    flags: { [MODULE_ID]: { catalog: cat } }
  }, cat);
}

export function staffItemData(s) {
  return asPackageItem({
    name: s.nom, type: "equippableItem", img: icon("sceptre"),
    system: {
      props: {
        rang_req: s.rang, effet_sceptre: s.effetCle, soin_base: s.soin, por_min: s.porMin, por_max: s.porMax, portee_mag: !!s.porteeMag,
        dur: s.dur, dur_max: s.dur, prix: s.prix, equipee: false, effet: s.effet
      }
    },
    flags: { [MODULE_ID]: { catalog: "sceptre" } }
  }, "sceptre");
}

export function objectItemData(o) {
  return asPackageItem({
    name: o.nom, type: "equippableItem", img: "icons/svg/item-bag.svg",
    system: {
      props: {
        effet_objet: o.effetCle, valeur: o.valeur, uses: o.uses, uses_max: o.uses, prix: o.prix, effet: o.effet,
        ...(o.effetCle === "bonus" ? { tmp_stat: o.stat, tmp_tours: o.tours } : {}),
        ...(o.effetCle === "booster" ? { booster_stat: o.stat || "choix" } : {})
      }
    },
    flags: { [MODULE_ID]: { catalog: "objet" } }
  }, "objet");
}

export function traitItemData(t, { equipped = false } = {}) {
  return asPackageItem({
    name: t.nom, type: "equippableItem", img: "icons/svg/aura.svg",
    system: {
      props: {
        classes: t.classes, prix_pm: t.prix, prix_classes: prixClassesText(t.prixClasses), type_trait: t.type, boost_stat: t.stat ?? "aucun", boost_val: t.valeur ?? 0,
        requis: t.requis ?? "", remplace: t.remplace ?? "", requis_soutien: t.soutien ?? "aucun",
        equipe: equipped, effet: t.effet
      }
    },
    flags: { [MODULE_ID]: { catalog: "trait" } }
  }, "trait");
}

export function classItemData(nom) {
  if (PROMOTED_CLASSES[nom]) return promotedClassItemData(nom);
  const c = CLASSES[nom];
  return asPackageItem({
    name: nom, type: "equippableItem", img: icon(c.armes?.[0] ?? "epee"),
    system: {
      props: {
        cl_palier: "1", cl_mvt: c.mvt,
        cl_mod_pv: c.pv - STAT_BASELINE.pv, cl_mod_for: c.for - 5, cl_mod_mag: c.mag - 5, cl_mod_def: c.def - 5,
        cl_mod_res: c.res - 5, cl_mod_tech: c.tech - 5, cl_mod_vit: c.vit - 5, cl_promos: basePromotions(nom).join(", "),
        cl_de1: c.des[0] ?? "aucun", cl_de2: c.des[1] ?? "aucun",
        cl_armes: (c.armes ?? []).join(", "), cl_depart: c.depart ?? "", cl_trait: c.traitDefaut ?? "",
        cl_mots: (c.motsCles ?? []).join(", "), cl_rang: START_RANK, effet: ""
      }
    },
    flags: { [MODULE_ID]: { catalog: "classe" } }
  }, "classe");
}

/** Classe avancée ou d'élite : bonus de promotion, 2 dés, armes, Mouvement, traits par défaut. */
export function promotedClassItemData(nom) {
  const c = PROMOTED_CLASSES[nom];
  const elite = !!ELITE_CLASSES[nom];
  const m = c.mods;
  return asPackageItem({
    name: nom, type: "equippableItem", img: icon(c.armes?.[0] ?? "epee"),
    system: {
      props: {
        cl_palier: elite ? "3" : "2", cl_mvt: c.mvt,
        cl_mod_pv: m.pv, cl_mod_for: m.for, cl_mod_mag: m.mag, cl_mod_def: m.def, cl_mod_res: m.res, cl_mod_tech: m.tech, cl_mod_vit: m.vit,
        cl_promos: (c.promotions ?? []).join(", "),
        cl_de1: c.des[0] ?? "aucun", cl_de2: c.des[1] ?? "aucun",
        cl_armes: c.armes.join(", "), cl_depart: "", cl_trait: c.traitsDefaut.join(", "),
        cl_mots: c.motsCles.join(", "), cl_rang: START_RANK,
        effet: `Classe ${elite ? "d'élite" : "avancée"}, depuis : ${c.de.join(", ")}.`
      }
    },
    flags: { [MODULE_ID]: { catalog: "classe" } }
  }, "classe");
}

export function keywordItemData(k) {
  return asPackageItem({
    name: k.nom, type: "equippableItem", img: "icons/svg/target.svg",
    system: { props: { mc_cle: k.cle, effet: k.effet } },
    flags: { [MODULE_ID]: { catalog: "motcle" } }
  }, "motcle");
}

/** Données d'objet à partir d'un nom du catalogue (armes, tomes, sceptres, objets, traits). */
export function catalogItemData(name) {
  const n = name.trim().toLowerCase();
  const w = [...WEAPONS, ...TOMES].find(x => x.nom.toLowerCase() === n);
  if (w) return weaponItemData(w);
  const s = STAVES.find(x => x.nom.toLowerCase() === n);
  if (s) return staffItemData(s);
  const o = OBJECTS.find(x => x.nom.toLowerCase() === n);
  if (o) return objectItemData(o);
  const t = TRAITS.find(x => x.nom.toLowerCase() === n);
  if (t) return traitItemData(t);
  const c = [...Object.keys(CLASSES), ...Object.keys(PROMOTED_CLASSES)].find(x => x.toLowerCase() === n);
  if (c) return classItemData(c);
  const k = KEYWORDS.find(x => x.nom.toLowerCase() === n || x.cle === n);
  if (k) return keywordItemData(k);
  return null;
}

async function ensureFolder(name, type, parent = null, color = "#7a1f1f") {
  return game.folders.find(f => f.name === name && f.type === type && (f.folder?.id ?? null) === (parent?.id ?? null))
    ?? Folder.create({ name, type, folder: parent?.id ?? null, color });
}

/** Sous-dossiers du dossier « Armes », dans l'ordre d'affichage. */
export const WEAPON_FOLDERS = [
  ["epee", "Épées"], ["lance", "Lances"], ["hache", "Haches"], ["arc", "Arcs"],
  ["lumiere", "Tomes de Lumière"], ["tenebres", "Tomes de Ténèbres"], ["anima", "Tomes d'Anima"],
  ["sceptre", "Sceptres"], ["griffe", "Griffes (invocations)"]
];

/** Groupes du catalogue : [chemin de dossiers, données d'objets]. */
/**
 * Dossiers des traits (révision du 18/12/2026) : Communs, Base › une classe par dossier, Avancée › une classe par dossier (19/12/2026),
 * Élite › une classe par dossier (0.20.0), Partagés (traits de plusieurs classes).
 */
export function traitFolders() {
  const out = [[["Communs"], TRAITS.filter(t => !t.classes.trim())]];
  const classesOf = (t) => t.classes.split(/,\s*/).filter(Boolean);
  for (const [tier, names] of [["Base", Object.keys(CLASSES)], ["Avancée", Object.keys(ADVANCED_CLASSES)], ["Élite", Object.keys(ELITE_CLASSES)]]) {
    for (const c of names) {
      const list = TRAITS.filter(t => { const cl = classesOf(t); return cl.length === 1 && cl[0] === c; });
      if (list.length) out.push([[tier, c], list]);
    }
  }
  // 0.17.0 : traits des unités invoquées (Tranche esprit du Spectre)
  const summoned = TRAITS.filter(t => t.invocation);
  if (summoned.length) out.push([["Invocations"], summoned]);
  const shared = TRAITS.filter(t => classesOf(t).length > 1);
  if (shared.length) out.push([["Partagés"], shared]);
  return out;
}

export function catalogGroups() {
  const weapons = [...WEAPONS, ...TOMES];
  return [
    ...WEAPON_FOLDERS.map(([type, label]) => [["Armes", label],
      type === "sceptre" ? STAVES.map(staffItemData) : weapons.filter(w => w.type === type).map(weaponItemData)]),
    [["Objets"], OBJECTS.map(objectItemData)],
    ...traitFolders().map(([p, list]) => [["Traits", ...p], list.map(t => traitItemData(t))]),
    [["Classes", "Base"], Object.keys(CLASSES).map(classItemData)],
    [["Classes", "Avancées"], Object.keys(ADVANCED_CLASSES).map(classItemData)],
    [["Classes", "Élites"], Object.keys(ELITE_CLASSES).map(classItemData)],
    [["Mots-clés"], KEYWORDS.map(keywordItemData)]
  ];
}

/* ------------------------------------------------------------------ */
/*  Catalogue du monde (0.7.2)                                         */
/* ------------------------------------------------------------------ */

/** Dossier du monde qui reçoit une copie du catalogue. */
export const WORLD_CATALOG_FOLDER = "FE – Catalogue";

/**
 * Pur : ce qu'il faut faire pour aligner les objets d'un dossier du monde sur le catalogue.
 * existing : [{ id, name, type }] (objets du dossier et de ses sous-dossiers) ; groups : catalogGroups().
 * Un objet du même type et du même nom est mis à jour (le premier, les doublons partent), les autres sont créés,
 * et ceux qui ne sont plus dans le catalogue sont retirés.
 */
export function catalogSyncPlan(existing, groups = catalogGroups()) {
  const key = (type, name) => `${type}|${String(name).trim().toLowerCase()}`;
  const byKey = new Map();
  const remove = [];
  for (const e of existing) {
    const k = key(e.type, e.name);
    if (byKey.has(k)) remove.push(e.id); else byKey.set(k, e);
  }
  const create = [];
  const update = [];
  for (const [path, list] of groups) {
    list.forEach((data, i) => {
      const k = key(data.type, data.name);
      const e = byKey.get(k);
      const sort = (i + 1) * 100;
      if (e) { update.push({ id: e.id, path, data, sort }); byKey.delete(k); } else create.push({ path, data, sort });
    });
  }
  remove.push(...[...byKey.values()].map(e => e.id));
  return { create, update, remove };
}

/**
 * Macro « FE – Régénérer le catalogue » (MJ) : remet le dossier « FE – Catalogue » du monde à jour avec le catalogue
 * du système (mêmes dossiers que le compendium). Les objets déjà portés par les unités ne changent pas.
 */
export async function regenerateCatalog() {
  if (!game.user.isGM) return ui.notifications.warn("Seul le MJ régénère le catalogue.");
  const ok = await DialogV2().confirm({
    window: { title: "Régénérer le catalogue", icon: "fa-solid fa-box-open" },
    content: `<p>Le dossier <b>${WORLD_CATALOG_FOLDER}</b> de l'onglet Objets va reprendre le catalogue du système : objets mis à jour, nouveaux objets ajoutés, objets retirés du jeu supprimés.</p>
      <p>Les objets portés par les unités ne changent pas. Une modification faite à la main dans ce dossier sera écrasée.</p>`,
    rejectClose: false
  }).catch(() => false);
  if (!ok) return;
  const root = await ensureFolder(WORLD_CATALOG_FOLDER, "Item");
  const isUnder = (f, ancestor) => { for (let x = f; x; x = x.folder) if (x.id === ancestor.id) return true; return false; };
  const inTree = (f) => isUnder(f, root);
  const existing = game.items.filter(i => i.folder && inTree(i.folder)).map(i => ({ id: i.id, name: i.name, type: i.type }));
  const plan = catalogSyncPlan(existing);
  const folders = new Map();
  const folderFor = async (path) => {
    const k = path.join("/");
    if (!folders.has(k)) {
      let parent = root;
      for (const name of path) parent = await ensureFolder(name, "Item", parent);
      folders.set(k, parent.id);
    }
    return folders.get(k);
  };
  const docData = async ({ path, data, sort }) => ({ name: data.name, type: data.type, img: data.img, system: data.system, flags: data.flags ?? {}, folder: await folderFor(path), sort });
  const updates = [];
  for (const u of plan.update) updates.push({ _id: u.id, ...(await docData(u)) });
  const creates = [];
  for (const c of plan.create) creates.push(await docData(c));
  if (plan.remove.length) await Item.deleteDocuments(plan.remove);
  if (updates.length) await Item.updateDocuments(updates);
  if (creates.length) await Item.createDocuments(creates);
  // Sous-dossiers devenus vides
  const empty = game.folders.filter(f => f.type === "Item" && f.id !== root.id && inTree(f) && !game.items.some(i => i.folder && isUnder(i.folder, f)));
  if (empty.length) await Folder.deleteDocuments(empty.map(f => f.id));
  const text = `Catalogue régénéré : ${updates.length} mis à jour, ${creates.length} ajoutés, ${plan.remove.length} retirés.`;
  ui.notifications.info(text);
  ChatMessage.create({ content: `<div class="fe-chat"><h3>${WORLD_CATALOG_FOLDER}</h3><p>${text}</p></div>`, whisper: ChatMessage.getWhisperRecipients("GM").map(u => u.id) });
  return plan;
}

/* ------------------------------------------------------------------ */
/*  Unités                                                             */
/* ------------------------------------------------------------------ */

/**
 * Crée une unité.
 * { name, classe, parcours (classes précédentes d'une classe promue, sinon le parcours conseillé), props (surcharges), items: [noms du catalogue], equip: nom de l'arme équipée, disposition, folder, img }
 */
export async function createUnit({ name, classe, parcours = "", props = {}, items = null, equip = null, disposition = null, folder = null, img = null, link = true, defaultTrait = true }) {
  const path = resolvePath(classe, parcours), c = lineClass(path);
  const allProps = unitPropsFromClass(classe, props, path);
  const actor = await Actor.create({
    name, type: "unite", folder: folder?.id ?? folder ?? null,
    img: img ?? undefined,
    system: allProps,
    prototypeToken: {
      name, actorLink: link,
      ...tokenLook(allProps.role, { disposition }),
      ...tokenBars()
    },
    flags: { [MODULE_ID]: { unit: true, statModel: 2, ...(allProps.role === "principal" ? { lordHp: true } : {}) } }
  }, { feNoDefaults: true }); // sans ses objets Classe, le maximum est trop bas : ensureDefaults couperait les PV
  const itemNames = items ?? [c.depart];
  const itemData = [];
  for (const n of itemNames) {
    const d = catalogItemData(n);
    if (!d) { console.warn(`${MODULE_ID} | objet inconnu : ${n}`); continue; }
    delete d.flags?.[MODULE_ID]?.catalog;
    itemData.push(d);
  }
  const toEquip = equip ?? itemNames.find(n => propsOf(catalogItemData(n))?.type_arme !== undefined || STAVES.some(s => s.nom === n));
  for (const d of itemData) if (d.name === toEquip && "equipee" in propsOf(d)) propsOf(d).equipee = true;
  // Traits par défaut de toutes ses classes
  for (const n of defaultTrait ? c.traits : []) {
    if (itemData.some(d => d.name === n)) continue;
    const t = TRAITS.find(x => x.nom === n);
    if (t) itemData.push(traitItemData(t, { equipped: true }));
  }
  itemData.unshift(...path.map(classItemData));
  for (const d of itemData) delete d.flags?.[MODULE_ID]?.catalog;
  // La classe est déjà appliquée par unitPropsFromClass : on ne la réapplique pas.
  if (itemData.length) await actor.createEmbeddedDocuments("Item", itemData, { feSkipClass: true });
  // Une unité neuve est à ses PV maximum, traits compris, sauf PV demandés
  if (props.pv === undefined) {
    const max = effectiveStats(readUnit(actor)).pvMax;
    if (Number(propsOf(actor)?.pv) !== max) await actor.update({ [propPath("pv")]: max });
  }
  return actor;
}

/* ------------------------------------------------------------------ */
/*  Macros                                                             */
/* ------------------------------------------------------------------ */

const API = API_EXPR;
export const MACROS = [
  ["FE – Règles du jeu", "icons/svg/book.svg", `${API}.rules();`],
  ["FE – Attaquer", "icons/svg/sword.svg", `${API}.attack();`],
  ["FE – Menu d'action", "icons/svg/combat.svg", `${API}.actionMenu();`],
  ["FE – Utiliser un sceptre", "icons/svg/heal.svg", `${API}.staff();`],
  ["FE – Classe et promotion", "icons/svg/statue.svg", `${API}.classe();`],
  ["FE – Montée de niveau", "icons/svg/upgrade.svg", `${API}.levelUp();`],
  ["FE – Cadrer le portrait", "icons/svg/mystery-man.svg", `${API}.levelPortrait();`],
  ["FE – Gain d'EXP", "icons/svg/upgrade.svg", `${API}.gainExp();`],
  ["FE – Fin de carte (EXP)", "icons/svg/combat.svg", `${API}.endOfMap();`],
  ["FE – Pool d'EXP", "icons/svg/item-bag.svg", `${API}.expPool();`],
  ["FE – Améliorer un dé de stat", "icons/svg/d20-grey.svg", `${API}.buyDie();`],
  ["FE – Acheter un rang d'arme", "icons/svg/sword.svg", `${API}.buyRank();`],
  ["FE – Soutiens", "icons/svg/regen.svg", `${API}.supports();`],
  ["FE – Fin de phase", "icons/svg/clockwork.svg", `${API}.endPhase();`],
  ["FE – Zone ancrée (on/off)", "icons/svg/target.svg", `${API}.toggleAnchor();`],
  ["FE – Réancrer les zones", "icons/svg/regen.svg", `${API}.reanchorAll();`],
  ["FE – Réinitialiser le mouvement (sélection)", "icons/svg/regen.svg", `${API}.reanchorTokens();`],
  ["FE – Bonus temporaire", "icons/svg/aura.svg", `${API}.bonusDialog();`],
  ["FE – Nouvelle unité", "icons/svg/mystery-man.svg", `${API}.newUnit();`],
  ["FE – Gestion de l'armée", "icons/svg/shield.svg", `${API}.army();`],
  ["FE – Boutique", "icons/svg/coins.svg", `${API}.shop();`],
  ["FE – Préparer l'interlude", "icons/svg/fire.svg", `${API}.prepareCamp();`],
  ["FE – Filtre de terrain (on/off)", "icons/svg/terrain.svg", `${API}.terrainView();`],
  ["FE – Zone de danger (on/off)", "icons/svg/skull.svg", `${API}.dangerZone();`],
  ["FE – Terrain des Régions", "icons/svg/terrain.svg", `${API}.regions();`],
  ["FE – Couleurs des jetons", "icons/svg/target.svg", `${API}.tokenLook();`],
  ["FE – Nouveau chapitre (jetons à zéro)", "icons/svg/book.svg", `${API}.newChapter();`],
  ["FE – Exporter la scène (JSON)", "icons/svg/down.svg", `${API}.exportScene();`],
  ["FE – Loot", "icons/svg/chest.svg", `${API}.loot();`],
  ["FE – Convoi", "icons/svg/item-bag.svg", `${API}.convoi();`],
  ["FE – Générer un ennemi", "icons/svg/skull.svg", `${API}.enemy();`],
  ["FE – Comportement", "icons/svg/combat.svg", `${API}.behavior();`],
  ["FE – Fiche de l'unité (afficher/masquer)", "icons/svg/eye.svg", `${API}.unitPanel();`],
  ["FE – Cadre de bataille (fenêtre)", "icons/svg/book.svg", `${API}.battleFloat();`],
  ["FE – Mettre en scène (visual novel)", "icons/svg/mystery-man.svg", `${API}.vnStage();`],
  ["FE – Régénérer le catalogue", "icons/svg/chest.svg", `${API}.regenCatalog();`]
];

/** Dossiers des macros (compendium FE – Macros et dossier « FE Tactique » du monde), dans l'ordre d'affichage. */
export const MACRO_FOLDERS = [
  ["Combat", ["FE – Attaquer", "FE – Menu d'action", "FE – Utiliser un sceptre", "FE – Bonus temporaire", "FE – Fin de phase", "FE – Comportement"]],
  ["Unités et progression", ["FE – Gestion de l'armée", "FE – Nouvelle unité", "FE – Classe et promotion", "FE – Montée de niveau", "FE – Cadrer le portrait", "FE – Gain d'EXP", "FE – Fin de carte (EXP)", "FE – Pool d'EXP", "FE – Améliorer un dé de stat", "FE – Acheter un rang d'arme", "FE – Soutiens"]],
  ["Carte et affichage", ["FE – Zone ancrée (on/off)", "FE – Réancrer les zones", "FE – Réinitialiser le mouvement (sélection)", "FE – Filtre de terrain (on/off)", "FE – Zone de danger (on/off)", "FE – Terrain des Régions", "FE – Couleurs des jetons", "FE – Fiche de l'unité (afficher/masquer)", "FE – Cadre de bataille (fenêtre)"]],
  ["Campagne et MJ", ["FE – Règles du jeu", "FE – Préparer l'interlude", "FE – Boutique", "FE – Convoi", "FE – Loot", "FE – Générer un ennemi", "FE – Nouveau chapitre (jetons à zéro)", "FE – Mettre en scène (visual novel)", "FE – Exporter la scène (JSON)", "FE – Régénérer le catalogue"]]
];
/** Dossier d'une macro (« Divers » si elle n'est rangée nulle part). */
export function macroFolder(name) {
  return MACRO_FOLDERS.find(([, list]) => list.includes(name))?.[0] ?? "Divers";
}

/** Macros du système (gardé pour les appels existants). */
export function packageMacros() {
  return MACROS;
}

export async function installMacros() {
  const root = await ensureFolder("FE Tactique", "Macro");
  const sub = {};
  for (const [name, img, command] of packageMacros()) {
    const label = macroFolder(name);
    sub[label] ??= await ensureFolder(label, "Macro", root);
    const folder = sub[label];
    const existing = game.macros.find(m => m.name === name) ?? game.macros.find(m => m.name === RENAMED_MACROS[name]);
    // 0.7.1 : les macros du dossier « FE Tactique » sont rangées dans ses sous-dossiers
    const move = existing && existing.folder?.id === root.id ? { folder: folder.id } : {};
    if (existing) await existing.update({ name, command, img, ...move });
    else await Macro.create({ name, type: "script", img, command, folder: folder.id, ownership: { default: CONST.DOCUMENT_OWNERSHIP_LEVELS.OBSERVER } });
  }
}

/** Macros renommées : nouveau nom → ancien. */
export const RENAMED_MACROS = { "FE – Améliorer un dé de stat": "FE – Acheter un dé de stat" };

/** Données des macros, prêtes à créer (monde ou compendium du système, voir tools/build-packs.mjs). */
export function macroData() {
  return packageMacros().map(([name, img, command], i) => ({
    name, type: "script", img, command, sort: (i + 1) * 100,
    flags: { [MODULE_ID]: { macro: true } }
  }));
}

/* ------------------------------------------------------------------ */
/*  Journal des règles                                                 */
/* ------------------------------------------------------------------ */

/** Macro « FE – Règles du jeu » : ouvre le journal des règles (celui du monde, sinon celui du compendium). */
export async function openRules() {
  let entry = game.journal.find(j => j.getFlag(MODULE_ID, "rules") && j.testUserPermission(game.user, "OBSERVER"));
  if (!entry) {
    const pack = game.packs.get(`${MODULE_ID}.regles`) ?? game.packs.get("world.fe-regles"); // compendium du système, sinon ancien compendium du monde
    const docs = pack ? await pack.getDocuments() : [];
    entry = docs.find(j => j.getFlag(MODULE_ID, "rules")) ?? docs.find(j => j.name === RULES_JOURNAL_NAME);
  }
  if (!entry) return ui.notifications.warn("Journal des règles introuvable : compendium « FE – Règles » du système absent.");
  return entry.sheet.render(true);
}

/** Installation dans le monde (MJ) : dossier de macros « FE Tactique » et convoi. Le reste est dans les compendiums du système. */
export async function installAll({ silent = false } = {}) {
  if (!game.user.isGM) return ui.notifications.warn("Seul le MJ peut installer le contenu FE Tactique.");
  if (!silent) ui.notifications.info("FE Tactique : installation des macros et du convoi…");
  try {
    await installMacros();
    await ensureConvoy();
    await game.settings.set(MODULE_ID, "installedVersion", fePackage().version);
    ui.notifications.info("FE Tactique : installation terminée. Macros dans le dossier « FE Tactique » ; catalogue, macros et règles dans les compendiums du système (dossier FE Tactique).");
  } catch (err) {
    console.error(`${MODULE_ID} | installation`, err);
    ui.notifications.error(`FE Tactique : échec de l'installation (${err.message}). Détails dans la console (F12).`);
  }
}

export async function offerInstall() {
  if (!game.user.isGM) return;
  const installed = game.settings.get(MODULE_ID, "installedVersion");
  const current = fePackage().version;
  if (installed === current) return;
  const ok = await DialogV2().confirm({
    window: { title: "FE Tactique" },
    content: installed
      ? `<p>FE Tactique est passé en version ${current}. Mettre à jour les macros du monde ?</p>`
      : `<p>Préparer ce monde pour FE Tactique ?</p><ul><li>macros de combat, de progression et de scène (dossier « FE Tactique ») ;</li><li>un acteur Convoi (or, inventaire et compteurs de l'équipe).</li></ul><p class="hint">Le catalogue, les macros et le journal des règles sont aussi dans les compendiums du système (onglet Compendiums, dossier FE Tactique).</p>`,
    rejectClose: false
  }).catch(() => false);
  if (ok) await installAll();
}

/* ------------------------------------------------------------------ */
/*  Outils divers                                                      */
/* ------------------------------------------------------------------ */

export async function bonusDialog() {
  const tokens = canvas.tokens.controlled;
  if (!tokens.length) return ui.notifications.warn("Sélectionne les unités qui reçoivent le bonus ou le malus.");
  const fields = [["prec", "Précision"], ["esq", "Esquive"], ["crit", "Critique"], ["atq", "Attaque"], ["def", "Défense"], ["res", "Résistance"], ["for", "Force"], ["mag", "Magie"], ["tech", "Technique"], ["vit", "Vitesse"]];
  const res = await DialogV2().wait({
    window: { title: "Bonus ou malus temporaire" },
    content: `
      <div class="form-group"><label>Nom</label><input name="name" type="text" value="Bonus temporaire"></div>
      <div class="fe-grid">${fields.map(([k, l]) => `<label>${l} <input name="${k}" type="number" value="0" style="width:4em"></label>`).join("")}</div>
      <div class="form-group"><label>Expire à la fin de la phase des</label><select name="camp"><option value="joueurs">joueurs</option><option value="ennemis">ennemis</option><option value="">jamais (à retirer à la main)</option></select></div>
      <div class="form-group"><label>Nombre de phases</label><input name="phases" type="number" value="1" min="1"></div>`,
    buttons: [{
      action: "ok", label: "Appliquer", default: true,
      callback: (e, b) => {
        const el = b.form.elements;
        const bonus = {};
        for (const [k] of fields) { const v = Number(el[k].value); if (v) bonus[k] = v; }
        return { name: el.name.value, bonus, camp: el.camp.value, phases: Math.max(1, Number(el.phases.value) || 1) };
      }
    }, { action: "cancel", label: "Annuler" }],
    rejectClose: false
  }).catch(() => null);
  if (!res || res === "cancel") return;
  const negative = Object.values(res.bonus).some(v => v < 0) && !Object.values(res.bonus).some(v => v > 0);
  const data = timedEffectData({ kind: negative ? "malus" : "bonus", name: res.name, bonus: res.bonus, expireCamp: res.camp, phases: res.phases });
  for (const t of tokens) await t.actor?.createEmbeddedDocuments("ActiveEffect", [foundry.utils.deepClone(data)]);
}

/** Drapeaux d'unité remis à zéro à chaque chapitre : traits « une fois par bataille », état des élites, rangs montés pendant le chapitre. */
const CHAPTER_FLAGS = [["secondSouffle", false], ["foi", false], ["derniereArme", ""], ["derniereMagie", ""], ["posture", ""], ["etendard", ""], ["infusion", null], ["rangsChapitre", []]];

export async function newChapter() {
  if (!game.user.isGM) return;
  const ok = await DialogV2().confirm({ window: { title: "Nouveau chapitre" }, content: "<p>Remettre à zéro les jetons Bouclier, Ailé, Esprit et Fureur de toutes les unités du monde (sauf ceux de départ : Carapace, Vent arrière, Forteresse, Grâce ailée, Canal des esprits), et repartir du tour 1 sur la scène affichée ?</p>", rejectClose: false }).catch(() => false);
  if (!ok) return;
  const { releaseAll } = await import("./transport.js");
  await releaseAll();
  await resetBattle();
  if (canvas?.scene?.getFlag(MODULE_ID, "sanctuaires")?.length) await canvas.scene.setFlag(MODULE_ID, "sanctuaires", []);
  const { dismissAllSpectres } = await import("./spectre.js");
  await dismissAllSpectres();
  const { readUnit } = await import("./engine.js");
  const { battleStartTokens, rollContracts } = await import("./traits.js");
  // Fiches du monde, puis jetons non liés de la scène (ennemis)
  const actors = [...game.actors.filter(a => isUnitActor(a)), ...(canvas?.scene?.tokens ?? []).filter(t => !t.actorLink && t.actor && isUnitActor(t.actor)).map(t => t.actor)];
  for (const a of actors) {
    const j = battleStartTokens(readUnit(a));
    await a.update({
      [propPath("jet_bouclier")]: j.bouclier, [propPath("jet_aile")]: j.aile, [propPath("jet_esprit")]: j.esprit, [propPath("jet_fureur")]: j.fureur,
      ...Object.fromEntries(CHAPTER_FLAGS.map(([k, v]) => [`flags.${MODULE_ID}.${k}`, v]))
    });
  }
  const contracts = await rollContracts();
  if (contracts.length) ChatMessage.create({ content: `<div class="fe-chat"><h3>Contrats</h3><ul>${contracts.map(l => `<li>${l}</li>`).join("")}</ul></div>` });
  ui.notifications.info("Jetons remis à zéro.");
}

/* ------------------------------------------------------------------ */
/*  Apparence du jeton selon le type d'unité                           */
/* ------------------------------------------------------------------ */

/**
 * Données de jeton : camp, anneau dynamique coloré, échelle 1 et Subject Scale Correction 0.85. disposition : force le camp (sinon celui du rôle).
 * ring : force l'anneau (sinon le réglage « Anneau dynamique des jetons »).
 */
export function tokenLook(role, { disposition = null, ring = null } = {}) {
  const r = UNIT_ROLES[role] ?? UNIT_ROLES.secondaire;
  return {
    disposition: disposition ?? r.disposition,
    ring: { enabled: ring ?? ringEnabled(), colors: { ring: r.ring }, subject: { scale: RING_SUBJECT_SCALE } },
    texture: { scaleX: TOKEN_SCALE, scaleY: TOKEN_SCALE }
  };
}

/** Applique l'apparence au jeton prototype et aux jetons posés d'une unité. */
export async function applyTokenLook(actor, { keepDisposition = false } = {}) {
  const role = propsOf(actor)?.role ?? "secondaire";
  const look = tokenLook(role, { disposition: keepDisposition ? actor.prototypeToken.disposition : null });
  // Un jeton à sprite de classe garde l'échelle et l'ancrage de son sprite.
  const withSprite = (texture) => String(texture?.src ?? "").includes(`/${SPRITE_DIR}/`)
    ? { ...look, texture: { ...look.texture, ...tokenTexture(texture.src) } } : look;
  await actor.update({ prototypeToken: withSprite(actor.prototypeToken.texture) });
  for (const t of actor.getActiveTokens?.(false, true) ?? []) {
    if (t.isOwner) await t.update(withSprite(t.texture));
  }
}

/** Réglage « Anneau dynamique des jetons » changé : l'anneau suit sur les jetons prototypes et posés de toutes les unités (MJ actif). */
export async function applyRingSetting(enabled) {
  if (!game.user.isGM || game.user !== game.users.activeGM) return;
  const actors = game.actors.filter(a => isUnitActor(a) && a.prototypeToken.ring?.enabled !== enabled)
    .map(a => ({ _id: a.id, "prototypeToken.ring.enabled": enabled }));
  if (actors.length) await Actor.updateDocuments(actors);
  let tokens = 0;
  for (const scene of game.scenes) {
    const updates = scene.tokens.filter(t => t.actor && isUnitActor(t.actor) && t.ring?.enabled !== enabled)
      .map(t => ({ _id: t.id, "ring.enabled": enabled }));
    if (updates.length) { await scene.updateEmbeddedDocuments("Token", updates); tokens += updates.length; }
  }
  ui.notifications.info(`Anneau dynamique ${enabled ? "activé" : "désactivé"} : ${actors.length} unité(s), ${tokens} jeton(s) posé(s).`);
}

/** Macro : applique couleurs d'anneau, échelle et correction du portrait à toutes les unités FE (ou aux jetons sélectionnés). */
export async function tokenLookMacro() {
  if (!game.user.isGM) return ui.notifications.warn("Réservé au MJ.");
  const selected = canvas.tokens?.controlled?.map(t => t.actor).filter(Boolean) ?? [];
  const actors = selected.length ? [...new Set(selected)] : game.actors.filter(a => isUnitSheet(a));
  for (const a of actors) await applyTokenLook(a, { keepDisposition: true });
  ui.notifications.info(`Anneaux et échelle appliqués à ${actors.length} unité(s).`);
}
