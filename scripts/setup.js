/**
 * FE Tactique – installation du contenu dans le monde : modèles CSB, catalogue d'objets, macros.
 */
import {
  MODULE_ID, MODULE_PATH, TEMPLATE_IDS, TEMPLATE_NAMES, WEAPONS, WEAPON_RENAMES, TOMES, STAVES, OBJECTS, TRAITS, CLASSES, KEYWORDS, WEAPON_TYPES, UNIT_ROLES, TOKEN_SCALE, RING_SUBJECT_SCALE, isUnitActor, PROFILE_KEYWORDS, isSystemMode, propsOf, propPath, isUnitSheet, fePackage, API_EXPR } from "./config.js";
import { ensureConvoy } from "./convoi.js";
import { buildTemplates } from "./csb-templates.js";
import { itemCategory, readClass, readUnit, keywordKey, STAT_BASELINE } from "./engine.js";
import { unitPropsFromClass, ensureDefaults, syncLordHp } from "./progression.js";
import { timedEffectData } from "./status.js";
import { resetBattle } from "./battle-hud.js";
import { rulesJournalData, RULES_JOURNAL_NAME, RULES_PACK_LABEL } from "./rules.js";

const DialogV2 = () => foundry.applications.api.DialogV2;
const rnd = () => (Math.random() * 0x100000000) >>> 0;

/* ------------------------------------------------------------------ */
/*  Modèles CSB                                                        */
/* ------------------------------------------------------------------ */

async function upsertTemplate(collection, cls, tpl) {
  const existing = collection.get(tpl.id) ?? collection.find(d => d.name === tpl.name && d.type === tpl.type);
  const system = { ...tpl.data, templateSystemUniqueVersion: rnd() };
  if (existing) {
    await existing.update({ system });
    return existing;
  }
  return cls.create({ _id: tpl.id, name: tpl.name, type: tpl.type, system, flags: { [MODULE_ID]: { template: true } } }, { keepId: true });
}

export async function installTemplates() {
  const pack = buildTemplates();
  for (const tpl of pack.items) await upsertTemplate(game.items, Item, tpl);
  for (const tpl of pack.actors) await upsertTemplate(game.actors, Actor, tpl);
  await refreshSheets();
}

/** Recharge depuis leur modèle toutes les fiches FE du monde (comme le bouton « Recharger » de CSB), valeurs conservées. */
export async function refreshSheets() {
  const ids = new Set(Object.values(TEMPLATE_IDS));
  const isFe = (d) => d.system?.template && ids.has(d.system.template) && !d.type.startsWith("_");
  const sys = (d) => {
    const tpl = d.documentName === "Actor" ? game.actors.get(d.system.template) : game.items.get(d.system.template);
    return tpl ? appliedTemplateSystem(tpl) : null;
  };
  const itemUpdates = (items) => items.filter(isFe).map(i => {
    const u = { _id: i.id, system: sys(i) };
    // 0.2.0 : stats de classe absolues -> modificateurs
    const p = i.system.props ?? {};
    if (itemCategory(i) === "classe" && p.cl_mod_pv === undefined && p.cl_pv !== undefined && u.system) {
      const c = readClass(i);
      u.system.props = Object.fromEntries(Object.entries(c.mods).map(([k, v]) => [`cl_mod_${k}`, v]));
    }
    // 0.10.1 : les arcs du catalogue frappent à 2 cases (portée 2, plus 1-2)
    if (u.system && bowRangeFix(i)) u.system.props = { ...(u.system.props ?? {}), por_min: 2 };
    // 0.19.0 : noms de Fire Emblem 7 (« Épée de fer » -> « Épée fer »), arme de départ des classes comprise
    const rn = renamedWeapon(i);
    if (rn) u.name = rn;
    const dep = WEAPON_RENAMES[p.cl_depart];
    if (u.system && itemCategory(i) === "classe" && dep) u.system.props = { ...(u.system.props ?? {}), cl_depart: dep };
    // 0.32.0 : le champ Déplacement de la classe devient des mots-clés
    const cp = itemCategory(i) === "classe" ? classProfileMigration(p) : null;
    if (u.system && cp) u.system.props = { ...(u.system.props ?? {}), ...cp };
    // 0.33.0 : le Coursier passe de l'épée à la lance
    const cf = itemCategory(i) === "classe" ? coursierClassFix(i.name, p) : null;
    if (u.system && cf) {
      u.system.props = { ...(u.system.props ?? {}), ...cf };
      if (!i.img || i.img === icon("epee")) u.img = icon("lance");
    }
    return u;
  }).filter(u => u.system);
  const worldItems = itemUpdates(game.items.contents);
  if (worldItems.length) await Item.updateDocuments(worldItems);
  // 0.33.0 : migrations faites une seule fois, pour les mondes installés avant la 0.33.0
  const before033 = worldBefore("0.33.0");
  for (const a of game.actors.filter(isFe)) {
    const rf = before033 && a.system?.template === TEMPLATE_IDS.unite && !a.getFlag(MODULE_ID, "coursierLance") && readUnit(a).className === "Coursier"
      ? coursierRankFix(a.system.props) : null;
    const s = sys(a);
    if (s) await a.update({ system: s });
    const emb = itemUpdates(a.items.contents);
    if (emb.length) await a.updateEmbeddedDocuments("Item", emb);
    if (before033 && a.system?.template === TEMPLATE_IDS.unite && !a.getFlag(MODULE_ID, "coursierLance")) { // 0.33.0 : rang du Coursier
      const upd = { [`flags.${MODULE_ID}.coursierLance`]: 1 };
      for (const [k, v] of Object.entries(rf ?? {})) upd[`system.props.${k}`] = v;
      await a.update(upd);
    }
    if (a.system?.template === TEMPLATE_IDS.unite) { await migrateStatModel(a); await syncClassRanks(a); }
    if (before033 && a.system?.template === TEMPLATE_IDS.unite && !a.getFlag(MODULE_ID, "pvBase15")) { // 0.33.0 : base 15 PV
      const upd = { [`flags.${MODULE_ID}.pvBase15`]: 1 };
      for (const [k, v] of Object.entries(pvBaseFix(a.system.props) ?? {})) upd[`system.props.${k}`] = v;
      await a.update(upd);
    }
    if (a.system?.template === TEMPLATE_IDS.unite) await migrateClassBalance(a);
    if (a.system?.template === TEMPLATE_IDS.unite) await syncLordHp(a); // 0.13.1 : +3 PV des personnages principaux
    if (a.system?.template === TEMPLATE_IDS.unite) { // 0.32.0 : le déplacement vient des mots-clés
      const mig = unitProfileMigration(a.system.props, readUnit(a).keywords);
      if (mig) await a.update(Object.fromEntries(Object.entries(mig).map(([k, v]) => [`system.props.${k}`, v])));
    }
    await ensureDefaults(a);
  }
  await migrateBarsHover();
}

/* ------------------------------------------------------------------ */
/*  0.32.0 : déplacement déduit des mots-clés                          */
/* ------------------------------------------------------------------ */

const splitList = (v) => String(v ?? "").split(/[,;]+/).map(x => x.trim()).filter(Boolean);

/* ------------------------------------------------------------------ */
/*  0.33.0 : le Coursier manie la lance (et non plus l'épée)           */
/* ------------------------------------------------------------------ */

/** Vrai si le monde avait installé une version du module plus ancienne que v (faux pour une première installation). */
function worldBefore(v) {
  try {
    const installed = game.settings.get(MODULE_ID, "installedVersion");
    return !!installed && foundry.utils.isNewerVersion(v, installed);
  } catch { return false; }
}

/**
 * Pure : 0.33.0, la base de PV passe de 10 à 15. Les PV de base de la fiche et les PV actuels gagnent 5
 * (un champ vide prend déjà la nouvelle base). Retour : props à écrire, ou null.
 */
export function pvBaseFix(props) {
  const out = {};
  const has = (v) => v !== undefined && v !== null && v !== "" && Number.isFinite(Number(v));
  if (has(props?.base_pv)) out.base_pv = Number(props.base_pv) + 5;
  if (has(props?.pv)) out.pv = Number(props.pv) + 5;
  return Object.keys(out).length ? out : null;
}

/**
 * Pure : objet Classe « Coursier » resté à l'épée du module (armes exactement « epee »).
 * Retour : props à écrire (armes lance, arme de départ Lance bronze si c'était l'Épée bronze), ou null.
 * Un objet Coursier modifié à la main (autres armes) n'est pas touché.
 */
export function coursierClassFix(name, props) {
  if (String(name ?? "").trim() !== "Coursier") return null;
  const armes = splitList(props?.cl_armes).map(x => x.toLowerCase());
  if (armes.length !== 1 || armes[0] !== "epee") return null;
  const out = { cl_armes: "lance" };
  if (String(props?.cl_depart ?? "").trim() === "Épée bronze") out.cl_depart = "Lance bronze";
  return out;
}

/**
 * Pure : rangs d'une unité Coursier créée quand la classe était à l'épée. Le rang d'épée passe à la lance
 * (la lance garde le meilleur des deux) et l'épée retombe à E. Retour : props à écrire, ou null.
 */
export function coursierRankFix(props) {
  const ORDER = ["E", "D", "C", "B", "A", "S"];
  const idx = (r) => Math.max(0, ORDER.indexOf(String(r ?? "E")));
  const epee = idx(props?.rang_epee), lance = idx(props?.rang_lance);
  if (epee === 0) return null;
  return { rang_lance: ORDER[Math.max(epee, lance)], rang_epee: "E" };
}

/** Pure : objet Classe d'avant 0.32.0, son champ Déplacement passe dans ses mots-clés. Retour : props à écrire, ou null. */
export function classProfileMigration(props) {
  const old = String(props?.cl_profil ?? "");
  if (!old) return null;
  const mots = splitList(props.cl_mots);
  const have = new Set(mots.map(keywordKey));
  const add = (PROFILE_KEYWORDS[old] ?? []).filter(k => !have.has(k));
  return { cl_mots: [...mots, ...add].join(", "), cl_profil: "" };
}

/**
 * Pure : unité d'avant 0.32.0. Un déplacement choisi sur la fiche que les mots-clés ne donnent pas
 * (ex. Monté sur un Soldat) devient un mot-clé libre ; le champ est vidé. keywords : mots-clés actuels de l'unité.
 */
export function unitProfileMigration(props, keywords = []) {
  const old = String(props?.profil ?? "");
  if (!old) return null;
  const have = new Set(keywords);
  const add = (PROFILE_KEYWORDS[old] ?? []).filter(k => !have.has(k));
  const tags = splitList(props.tags);
  return { profil: "", tags: [...tags, ...add].join(", ") };
}

/* ------------------------------------------------------------------ */
/*  Barre de PV des jetons                                             */
/* ------------------------------------------------------------------ */

/** Barre de PV (bar1) visible au survol pour tout le monde, nom visible au survol. */
export function tokenBars() {
  return {
    displayBars: CONST.TOKEN_DISPLAY_MODES.HOVER, displayName: CONST.TOKEN_DISPLAY_MODES.HOVER,
    bar1: { attribute: isSystemMode() ? "barre_pv" : "attributeBar.pv" }
  };
}

/**
 * Pure : changements d'un jeton (ou jeton prototype) pour que la barre de PV soit visible au survol par tous.
 * « Toujours visible pour tous » est gardé. Retour : objet de mise à jour, ou null si rien à changer.
 */
export function barsHoverUpdate(token) {
  const M = CONST.TOKEN_DISPLAY_MODES;
  const upd = {};
  if (token?.displayBars !== M.HOVER && token?.displayBars !== M.ALWAYS) upd.displayBars = M.HOVER;
  if (!token?.bar1?.attribute) upd["bar1.attribute"] = "attributeBar.pv";
  return Object.keys(upd).length ? upd : null;
}

/**
 * 0.29.0 (une seule fois par monde) : barre de PV visible au survol pour tous, sur les jetons prototypes
 * des unités et sur les jetons déjà posés dans toutes les scènes. Le MJ peut ensuite changer un jeton à la main.
 */
export async function migrateBarsHover({ force = false } = {}) {
  if (!game.user.isGM) return;
  if (!force && game.settings.get(MODULE_ID, "barsHover")) return;
  const isUnit = (a) => a?.system?.template === TEMPLATE_IDS.unite;
  let n = 0;
  for (const a of game.actors.filter(isUnit)) {
    const upd = barsHoverUpdate(a.prototypeToken);
    if (!upd) continue;
    await a.update(Object.fromEntries(Object.entries(upd).map(([k, v]) => [`prototypeToken.${k}`, v])));
    n++;
  }
  for (const scene of game.scenes) {
    const updates = scene.tokens.filter(t => isUnit(t.actor))
      .map(t => { const upd = barsHoverUpdate(t); return upd ? { _id: t.id, ...upd } : null; })
      .filter(Boolean);
    if (updates.length) { await scene.updateEmbeddedDocuments("Token", updates); n += updates.length; }
  }
  await game.settings.set(MODULE_ID, "barsHover", true);
  if (n) ui.notifications.info(`FE Tactique : barre de PV visible au survol pour tous sur ${n} jeton(s).`);
}

/** Pure : arc du catalogue resté à la portée 1-2 des versions précédentes. */
export function bowRangeFix(item) {
  const p = item?.system?.props ?? {};
  if (p.type_arme !== "arc" || Number(p.por_min) !== 1 || Number(p.por_max) !== 2) return false;
  const name = WEAPON_RENAMES[item.name] ?? item.name;
  return WEAPONS.some(w => w.type === "arc" && w.base && w.nom === name);
}

/** Pure : nouveau nom (0.19.0) d'une arme de base portant un nom d'avant (« Lance d'acier » -> « Lance acier »), sinon null. */
export function renamedWeapon(item) {
  const nouveau = WEAPON_RENAMES[item?.name];
  if (!nouveau) return null;
  const type = item?.system?.props?.type_arme;
  return WEAPONS.some(w => w.nom === nouveau && w.type === type) ? nouveau : null;
}

/** Recopie sur la fiche les rangs d'arme offerts par les classes (rang D des classes de base). */
export async function syncClassRanks(actor) {
  const { readUnit } = await import("./engine.js");
  const u = readUnit(actor);
  const p = actor.system.props ?? {};
  const upd = {};
  for (const [t, r] of Object.entries(u.ranks)) if (p[`rang_${t}`] !== r) upd[`system.props.rang_${t}`] = r;
  if (Object.keys(upd).length) await actor.update(upd);
}

/**
 * 0.6.0 : les stats de la fiche ne contiennent plus les modificateurs de classe ni les gains de niveau.
 * Ancien base_X (total) -> base_X = total − classes − gains, niv_X = gains.
 */
export async function migrateStatModel(actor) {
  if (actor.getFlag(MODULE_ID, "statModel") >= 2) return;
  const { classSlots } = await import("./classes.js");
  const props = actor.system.props ?? {};
  const slots = Object.values(classSlots(actor.items, props));
  const gains = actor.getFlag(MODULE_ID, "gains") ?? {};
  const upd = { [`flags.${MODULE_ID}.statModel`]: 2 };
  for (const s of ["pv", "for", "mag", "def", "res", "tech", "vit"]) {
    const total = Number(props[`base_${s}`] ?? (s === "pv" ? 10 : 5));
    const mods = slots.reduce((a, c) => a + Number(c.mods?.[s] ?? 0), 0);
    const g = Number(gains[s] ?? 0);
    upd[`system.props.base_${s}`] = total - mods - g;
    upd[`system.props.niv_${s}`] = g;
  }
  await actor.update(upd);
}

/** Modificateurs des classes de base jusqu'à la 0.7.1 [PV, For, Mag, Déf, Rés, Tech, Vit]. */
export const CLASS_MODS_071 = {
  "Soldat": [4, 1, -2, 2, -1, 1, 0], "Écuyer": [6, 2, -2, 1, -2, 0, 1], "Coursier": [6, 0, -2, -1, -1, 2, 2],
  "Chasseur": [2, 1, -1, -2, 0, 2, 2], "Voleur": [4, 0, 0, -2, -1, 2, 2], "Brute": [10, 3, -1, 0, -1, -3, 0],
  "Mercenaire": [2, 2, 0, 0, -2, 1, 1], "Scribe": [4, 0, 2, -2, 1, 0, 0], "Sauvage": [8, 2, -2, 0, -1, -1, 1],
  "Moine": [2, 0, 2, -2, 2, 0, 0], "Apprentie": [4, -1, 2, -2, 0, 2, 0], "Shaman": [4, 0, 3, -2, 1, 0, -1]
};

/**
 * Pure : mises à jour d'un objet Classe de base resté aux modificateurs de la 0.7.1.
 * Un objet modifié à la main (valeurs différentes de la 0.7.1) n'est pas touché. Retour : { props, pvDelta } ou null.
 */
export function classBalanceUpdate(name, mods) {
  const old = CLASS_MODS_071[name];
  const c = CLASSES[name];
  if (!old || !c) return null;
  const keys = ["pv", "for", "mag", "def", "res", "tech", "vit"];
  if (keys.some((k, i) => Number(mods?.[k] ?? 0) !== old[i])) return null;
  const base = STAT_BASELINE;
  const props = Object.fromEntries(keys.map(k => [`cl_mod_${k}`, c[k] - base[k]]));
  if (keys.every((k, i) => props[`cl_mod_${k}`] === old[i])) return null;
  return { props, pvDelta: props.cl_mod_pv - old[0] };
}

/** 0.8.0 : nouvel équilibrage des classes de base sur les objets Classe des unités ; les PV actuels suivent le maximum. */
export async function migrateClassBalance(actor) {
  if (actor.getFlag(MODULE_ID, "classBalance") >= 1) return;
  const upd = [];
  let pvDelta = 0;
  for (const i of actor.items) {
    if (itemCategory(i) !== "classe") continue;
    const c = readClass(i);
    if (c.palier !== 1) continue;
    const u = classBalanceUpdate(i.name, c.mods);
    if (!u) continue;
    upd.push({ _id: i.id, ...Object.fromEntries(Object.entries(u.props).map(([k, v]) => [`system.props.${k}`, v])) });
    pvDelta += u.pvDelta;
  }
  if (upd.length) await actor.updateEmbeddedDocuments("Item", upd);
  const data = { [`flags.${MODULE_ID}.classBalance`]: 1 };
  const pv = actor.system.props?.pv;
  if (pvDelta && pv !== undefined && pv !== null && pv !== "") data["system.props.pv"] = Math.max(1, Number(pv) + pvDelta);
  await actor.update(data);
}

/** Données à recopier depuis un modèle dans un acteur/objet qui l'utilise (comme le bouton « Recharger » de CSB). */
function appliedTemplateSystem(tplDoc) {
  if (!tplDoc) return {}; // système autonome : pas de modèle CSB
  const s = tplDoc.system;
  const out = {
    template: tplDoc.id,
    templateSystemUniqueVersion: s.templateSystemUniqueVersion,
    header: foundry.utils.deepClone(s.header),
    body: foundry.utils.deepClone(s.body),
    hidden: foundry.utils.deepClone(s.hidden ?? []),
    display: foundry.utils.deepClone(s.display)
  };
  if (tplDoc.documentName === "Actor") {
    out.attributeBar = foundry.utils.deepClone(s.attributeBar ?? {});
    out.initiativeFormula = s.initiativeFormula ?? "";
  }
  return out;
}

function requireTemplate(cat) {
  if (isSystemMode()) return null;
  const doc = cat === "unite" ? game.actors.get(TEMPLATE_IDS.unite) : game.items.get(TEMPLATE_IDS[cat]);
  if (!doc) throw new Error(`Modèle ${TEMPLATE_NAMES[cat]} introuvable : lance d'abord l'installation du module.`);
  return doc;
}

/* ------------------------------------------------------------------ */
/*  Données d'objets                                                   */
/* ------------------------------------------------------------------ */

/**
 * Données d'objet du catalogue au format du paquet actif : CSB (type equippableItem, champs dans system.props)
 * ou système autonome (type = catégorie, champs dans system).
 */
export function asPackageItem(data, cat) {
  if (!isSystemMode()) return data;
  return { name: data.name, type: cat, img: data.img, system: { ...(data.system?.props ?? {}) }, flags: data.flags };
}

const icon = (type) => `${MODULE_PATH}/assets/icons/${WEAPON_TYPES[type]?.icon ?? "icone-ep.png"}`;

export function weaponItemData(w) {
  const cat = WEAPON_TYPES[w.type]?.magic ? "tome" : "arme";
  return asPackageItem({
    name: w.nom, type: "equippableItem", img: icon(w.type),
    system: {
      ...appliedTemplateSystem(requireTemplate(cat)),
      props: {
        type_arme: w.type, rang_req: w.rang, pui: w.pui, prec: w.prec, crit: w.crit ?? 0, sans_crit: w.crit === null,
        poids: w.poids, por_min: w.porMin, por_max: w.porMax, dur: w.dur, dur_max: w.dur, prix: w.prix,
        efficace: w.efficace ?? "", special: w.special ?? "aucun", sans_riposte: !!w.sansRiposte,
        bonus_esq: w.bonusEsq ?? 0, bonus_res: w.bonusRes ?? 0, equipee: false, effet: w.effet ?? ""
      }
    },
    flags: { [MODULE_ID]: { catalog: cat } }
  }, cat);
}

export function staffItemData(s) {
  return asPackageItem({
    name: s.nom, type: "equippableItem", img: icon("sceptre"),
    system: {
      ...appliedTemplateSystem(requireTemplate("sceptre")),
      props: {
        rang_req: s.rang, effet_sceptre: s.effetCle, soin_base: s.soin, por_min: s.porMin, por_max: s.porMax,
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
      ...appliedTemplateSystem(requireTemplate("objet")),
      props: { effet_objet: o.effetCle, valeur: o.valeur, uses: o.uses, uses_max: o.uses, prix: o.prix, effet: o.effet }
    },
    flags: { [MODULE_ID]: { catalog: "objet" } }
  }, "objet");
}

export function traitItemData(t, { equipped = false } = {}) {
  return asPackageItem({
    name: t.nom, type: "equippableItem", img: "icons/svg/aura.svg",
    system: {
      ...appliedTemplateSystem(requireTemplate("trait")),
      props: {
        classes: t.classes, prix_pm: t.prix, type_trait: t.type, boost_stat: t.stat ?? "aucun", boost_val: t.valeur ?? 0,
        equipe: equipped, effet: t.effet
      }
    },
    flags: { [MODULE_ID]: { catalog: "trait" } }
  }, "trait");
}

export function classItemData(nom) {
  const c = CLASSES[nom];
  return asPackageItem({
    name: nom, type: "equippableItem", img: icon(c.armes?.[0] ?? "epee"),
    system: {
      ...appliedTemplateSystem(requireTemplate("classe")),
      props: {
        cl_palier: "1", cl_mvt: c.mvt,
        cl_mod_pv: c.pv - STAT_BASELINE.pv, cl_mod_for: c.for - 5, cl_mod_mag: c.mag - 5, cl_mod_def: c.def - 5,
        cl_mod_res: c.res - 5, cl_mod_tech: c.tech - 5, cl_mod_vit: c.vit - 5, cl_promos: "",
        cl_de1: c.des[0] ?? "aucun", cl_de2: c.des[1] ?? "aucun",
        cl_armes: (c.armes ?? []).join(", "), cl_depart: c.depart ?? "", cl_trait: c.traitDefaut ?? "",
        cl_mots: (c.motsCles ?? []).join(", "), cl_rang: "D", effet: ""
      }
    },
    flags: { [MODULE_ID]: { catalog: "classe" } }
  }, "classe");
}

export function keywordItemData(k) {
  return asPackageItem({
    name: k.nom, type: "equippableItem", img: "icons/svg/target.svg",
    system: { ...appliedTemplateSystem(requireTemplate("motcle")), props: { mc_cle: k.cle, effet: k.effet } },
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
  const c = Object.keys(CLASSES).find(x => x.toLowerCase() === n);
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
  ["sceptre", "Sceptres"]
];
/** Anciens dossiers de premier niveau (avant 0.23.0) dont le contenu passe dans « Armes ». */
const LEGACY_FOLDERS = ["Armes", "Tomes", "Sceptres"];

/** Groupes du catalogue : [chemin de dossiers, données d'objets]. */
export function catalogGroups() {
  const weapons = [...WEAPONS, ...TOMES];
  return [
    ...WEAPON_FOLDERS.map(([type, label]) => [["Armes", label],
      type === "sceptre" ? STAVES.map(staffItemData) : weapons.filter(w => w.type === type).map(weaponItemData)]),
    [["Objets"], OBJECTS.map(objectItemData)],
    [["Traits"], TRAITS.map(t => traitItemData(t))],
    [["Classes"], Object.keys(CLASSES).map(classItemData)],
    [["Mots-clés"], KEYWORDS.map(keywordItemData)]
  ];
}

/** Ordre manuel des sous-dossiers d'« Armes » (sinon Foundry les trie par ordre alphabétique). */
const folderSort = (path) => {
  const i = WEAPON_FOLDERS.findIndex(([, l]) => l === path.at(-1));
  return i >= 0 ? (i + 1) * 100 : 0;
};

/** Crée (ou retrouve) un chemin de dossiers d'objets, dans le monde ou dans un compendium. */
async function ensureFolderPath(path, { pack = null, root = null } = {}) {
  let parent = root;
  for (let d = 0; d < path.length; d++) {
    const name = path[d];
    const pool = pack ? [...(pack.folders?.values?.() ?? pack.folders ?? [])] : game.folders.filter(f => f.type === "Item");
    let folder = pool.find(f => f.name === name && (f.folder?.id ?? f.folder ?? null) === (parent?.id ?? null));
    const data = { name, type: "Item", folder: parent?.id ?? null, color: "#7a1f1f", sort: folderSort(path.slice(0, d + 1)) };
    if (d < path.length - 1) data.sorting = "m";
    if (!folder) folder = await Folder.create(data, pack ? { pack: pack.collection } : {});
    else if (d < path.length - 1 && folder.sorting !== "m") await folder.update({ sorting: "m" });
    else if (data.sort && folder.sort !== data.sort) await folder.update({ sort: data.sort });
    parent = folder;
  }
  return parent;
}

/** Supprime les anciens dossiers « Tomes » et « Sceptres » une fois vides (rien de ce que tu y as mis n'est supprimé). */
async function removeEmptyLegacyFolders({ pack = null, root = null, items }) {
  const pool = pack ? [...(pack.folders?.values?.() ?? pack.folders ?? [])] : game.folders.filter(f => f.type === "Item");
  for (const name of ["Tomes", "Sceptres"]) {
    const f = pool.find(x => x.name === name && (x.folder?.id ?? x.folder ?? null) === (root?.id ?? null));
    if (!f) continue;
    const used = items.some(i => (i.folder?.id ?? i.folder) === f.id) || pool.some(x => (x.folder?.id ?? x.folder) === f.id);
    if (!used) await f.delete();
  }
}

export const PACK_NAME = "fe-catalogue";
export const PACK_ID = `world.${PACK_NAME}`;
export const WEAPON_PACK_NAME = "fe-armes";
export const MACRO_PACK_NAME = "fe-macros";

/** Retrouve (ou crée) un compendium du monde et le déverrouille pour l'écriture. */
async function ensureWorldPack(name, label, type) {
  const CC = foundry.documents?.collections?.CompendiumCollection ?? globalThis.CompendiumCollection;
  let pack = game.packs.get(`world.${name}`);
  if (!pack) pack = await CC.createCompendium({ type, label, name, package: "world" });
  if (pack.locked) await pack.configure({ locked: false });
  return pack;
}

/** Range les objets du module dans un compendium (mis à jour par nom, créés s'ils manquent ; les autres ne sont pas touchés). */
async function fillItemPack(pack, groups) {
  const docs = await pack.getDocuments();
  const byName = new Map(docs.filter(d => d.getFlag(MODULE_ID, "catalog")).map(d => [d.name, d]));
  const oldName = Object.fromEntries(Object.entries(WEAPON_RENAMES).map(([a, b]) => [b, a]));
  for (const [path, list] of groups) {
    const folder = await ensureFolderPath(path, { pack });
    const toCreate = [], toUpdate = [];
    for (const d of list) {
      const ex = byName.get(d.name) ?? byName.get(oldName[d.name]); // 0.19.0 : ancien nom des armes de base
      if (ex) toUpdate.push({ _id: ex.id, name: d.name, system: d.system, img: d.img, folder: folder.id });
      else toCreate.push({ ...d, folder: folder.id });
    }
    if (toCreate.length) await Item.createDocuments(toCreate, { pack: pack.collection });
    if (toUpdate.length) await Item.updateDocuments(toUpdate, { pack: pack.collection });
  }
}

/**
 * Compendium du monde « FE – Catalogue » : tout le catalogue rangé par dossiers
 * (Armes > Épées, Lances, Haches, Arcs, Tomes de Lumière, de Ténèbres, d'Anima, Sceptres ; Objets ; Traits ; Classes ; Mots-clés).
 * Les objets du module y sont mis à jour et rangés à chaque version ; ceux que tu y ajoutes ne sont pas touchés.
 */
export async function installCompendium() {
  const pack = await ensureWorldPack(PACK_NAME, "FE – Catalogue", "Item");
  await fillItemPack(pack, catalogGroups());
  await removeEmptyLegacyFolders({ pack, items: await pack.getDocuments() });
  await pack.getIndex();
  return pack;
}

/** Groupes du compendium « FE – Armes » : un dossier par catégorie, au premier niveau. */
export function weaponGroups() {
  return catalogGroups().filter(([p]) => p[0] === "Armes").map(([p, l]) => [p.slice(1), l]);
}

/** Compendium du monde « FE – Armes » : seulement les armes, tomes et sceptres, un dossier par catégorie. Verrouillé après mise à jour. */
export async function installWeaponCompendium() {
  const pack = await ensureWorldPack(WEAPON_PACK_NAME, "FE – Armes", "Item");
  if (pack.sortingMode !== "m" && typeof pack.configure === "function") await pack.configure({ sorting: "m" }).catch(() => {});
  await fillItemPack(pack, weaponGroups());
  await pack.getIndex();
  await pack.configure({ locked: true });
  return pack;
}

export async function installCatalog() {
  const root = await ensureFolder("FE – Catalogue", "Item");
  const legacy = LEGACY_FOLDERS.map(n => game.folders.find(f => f.name === n && f.type === "Item" && f.folder?.id === root.id)).filter(Boolean);
  for (const [path, list] of catalogGroups()) {
    const folder = await ensureFolderPath(path, { root });
    const inFolder = game.items.filter(i => i.folder?.id === folder.id);
    const existing = new Set(inFolder.map(i => i.name));
    const ownership = { default: CONST.DOCUMENT_OWNERSHIP_LEVELS.OBSERVER };
    // 0.23.0 : les objets du catalogue rangés dans les anciens dossiers (Armes, Tomes, Sceptres) passent dans leur sous-dossier
    const names = new Set(list.map(d => d.name));
    const moved = game.items.filter(i => legacy.some(f => f.id === i.folder?.id) && i.folder?.id !== folder.id && names.has(i.name) && !existing.has(i.name));
    if (moved.length) await Item.updateDocuments(moved.map(i => ({ _id: i.id, folder: folder.id })));
    for (const i of moved) existing.add(i.name);
    const toCreate = list.filter(d => !existing.has(d.name)).map(d => ({ ...d, folder: folder.id, ownership }));
    if (toCreate.length) await Item.createDocuments(toCreate);
    // Classes du module : mises à jour avec les données de cette version
    if (path.at(-1) === "Classes") {
      const upd = inFolder.filter(i => i.getFlag?.(MODULE_ID, "catalog") === "classe")
        .map(i => { const d = list.find(x => x.name === i.name); return d ? { _id: i.id, [isSystemMode() ? "system" : "system.props"]: propsOf(d), ownership } : null; })
        .filter(Boolean);
      if (upd.length) await Item.updateDocuments(upd);
    }
  }
  await removeEmptyLegacyFolders({ root, items: game.items.contents ?? [...game.items] });
}

/* ------------------------------------------------------------------ */
/*  Unités                                                             */
/* ------------------------------------------------------------------ */

/**
 * Crée une unité.
 * { name, classe, props (surcharges), items: [noms du catalogue], equip: nom de l'arme équipée, disposition, folder, img }
 */
export async function createUnit({ name, classe, props = {}, items = null, equip = null, disposition = null, folder = null, img = null, link = true, defaultTrait = true }) {
  const tpl = requireTemplate("unite");
  const c = CLASSES[classe];
  const allProps = unitPropsFromClass(classe, props);
  const actor = await Actor.create({
    name, type: isSystemMode() ? "unite" : "character", folder: folder?.id ?? folder ?? null,
    img: img ?? undefined,
    system: isSystemMode() ? allProps : { ...appliedTemplateSystem(tpl), props: allProps },
    prototypeToken: {
      name, actorLink: link,
      ...tokenLook(allProps.role, { disposition }),
      ...tokenBars()
    },
    flags: { [MODULE_ID]: { unit: true, statModel: 2, ...(allProps.role === "principal" ? { lordHp: true } : {}) } }
  });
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
  if (defaultTrait && c.traitDefaut && !itemData.some(d => d.name === c.traitDefaut)) {
    const t = TRAITS.find(x => x.nom === c.traitDefaut);
    if (t) itemData.push(traitItemData(t, { equipped: true }));
  }
  if (c) itemData.unshift(classItemData(classe));
  for (const d of itemData) delete d.flags?.[MODULE_ID]?.catalog;
  // La classe est déjà appliquée par unitPropsFromClass : on ne la réapplique pas.
  if (itemData.length) await actor.createEmbeddedDocuments("Item", itemData, { feSkipClass: true });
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
  ["FE – Acheter un dé de stat", "icons/svg/d20-grey.svg", `${API}.buyDie();`],
  ["FE – Soutiens", "icons/svg/regen.svg", `${API}.supports();`],
  ["FE – Acheter un point de soutien", "icons/svg/upgrade.svg", `${API}.buySupportPoint();`],
  ["FE – Fin de phase", "icons/svg/clockwork.svg", `${API}.endPhase();`],
  ["FE – Zone ancrée (on/off)", "icons/svg/target.svg", `${API}.toggleAnchor();`],
  ["FE – Réancrer les zones", "icons/svg/regen.svg", `${API}.reanchorAll();`],
  ["FE – Réinitialiser le mouvement (sélection)", "icons/svg/regen.svg", `${API}.reanchorTokens();`],
  ["FE – Bonus temporaire", "icons/svg/aura.svg", `${API}.bonusDialog();`],
  ["FE – Nouvelle unité", "icons/svg/mystery-man.svg", `${API}.newUnit();`],
  ["FE – Filtre de terrain (on/off)", "icons/svg/terrain.svg", `${API}.terrainView();`],
  ["FE – Zone de danger (on/off)", "icons/svg/skull.svg", `${API}.dangerZone();`],
  ["FE – Terrain des Régions", "icons/svg/terrain.svg", `${API}.regions();`],
  ["FE – Couleurs des jetons", "icons/svg/target.svg", `${API}.tokenLook();`],
  ["FE – Nouveau chapitre (jetons à zéro)", "icons/svg/book.svg", `${API}.newChapter();`],
  ["FE – Préparer le chapitre 1", "icons/svg/village.svg", `${API}.setupChapter1();`],
  ["FE – Exporter la scène (JSON)", "icons/svg/down.svg", `${API}.exportScene();`],
  ["FE – Exporter le monde vers le système (JSON)", "icons/svg/down.svg", `${API}.exportWorld();`],
  ["FE – Loot", "icons/svg/chest.svg", `${API}.loot();`],
  ["FE – Convoi", "icons/svg/item-bag.svg", `${API}.convoi();`],
  ["FE – Générer un ennemi", "icons/svg/skull.svg", `${API}.enemy();`],
  ["FE – Comportement", "icons/svg/combat.svg", `${API}.behavior();`],
  ["FE – Fiche de l'unité (afficher/masquer)", "icons/svg/eye.svg", `${API}.unitPanel();`],
  ["FE – Cadre de bataille (fenêtre)", "icons/svg/book.svg", `${API}.battleFloat();`],
  ["FE – Mettre en scène (visual novel)", "icons/svg/mystery-man.svg", `${API}.vnStage();`]
];

/** Macros propres au module CSB (campagne test, passage au système) : absentes du système autonome. */
export const MODULE_ONLY_MACROS = new Set(["FE – Préparer le chapitre 1", "FE – Exporter le monde vers le système (JSON)"]);
/** Macros du paquet actif. */
export function packageMacros() {
  return isSystemMode() ? MACROS.filter(([name]) => !MODULE_ONLY_MACROS.has(name)) : MACROS;
}

export async function installMacros() {
  const folder = await ensureFolder("FE Tactique", "Macro");
  for (const [name, img, command] of packageMacros()) {
    const existing = game.macros.find(m => m.name === name);
    if (existing) await existing.update({ command, img });
    else await Macro.create({ name, type: "script", img, command, folder: folder.id, ownership: { default: CONST.DOCUMENT_OWNERSHIP_LEVELS.OBSERVER } });
  }
}

/** Données des macros du module, prêtes à créer (monde ou compendium). */
export function macroData() {
  return packageMacros().map(([name, img, command], i) => ({
    name, type: "script", img, command, sort: (i + 1) * 100,
    flags: { [MODULE_ID]: { macro: true } }
  }));
}

/**
 * Compendium du monde « FE – Macros » : toutes les macros du module, à réimporter si on en supprime une
 * (clic droit > Importer, ou glisser vers la barre de macros). Verrouillé après mise à jour.
 */
export async function installMacroCompendium() {
  const pack = await ensureWorldPack(MACRO_PACK_NAME, "FE – Macros", "Macro");
  if (pack.sortingMode !== "m" && typeof pack.configure === "function") await pack.configure({ sorting: "m" }).catch(() => {});
  const docs = await pack.getDocuments();
  const byName = new Map(docs.map(d => [d.name, d]));
  const toCreate = [], toUpdate = [];
  for (const d of macroData()) {
    const ex = byName.get(d.name);
    if (ex) toUpdate.push({ _id: ex.id, command: d.command, img: d.img, sort: d.sort });
    else toCreate.push(d);
  }
  if (toCreate.length) await Macro.createDocuments(toCreate, { pack: pack.collection });
  if (toUpdate.length) await Macro.updateDocuments(toUpdate, { pack: pack.collection });
  await pack.getIndex();
  await pack.configure({ locked: true });
  return pack;
}

/* ------------------------------------------------------------------ */
/*  Journal des règles                                                 */
/* ------------------------------------------------------------------ */

export const RULES_PACK_NAME = "fe-regles";

/**
 * Pages à créer, mettre à jour et supprimer pour amener un journal existant au contenu de la version.
 * Seules les pages du module (drapeau rules) sont touchées : les pages ajoutées à la main restent.
 */
export function rulesPageOps(existingPages, wanted) {
  const mine = existingPages.filter(p => p.flags?.[MODULE_ID]?.rules);
  const byName = new Map(mine.map(p => [p.name, p]));
  const keep = new Set(wanted.map(p => p.name));
  return {
    create: wanted.filter(p => !byName.has(p.name)),
    update: wanted.filter(p => byName.has(p.name)).map(p => ({ _id: byName.get(p.name).id ?? byName.get(p.name)._id, text: p.text, sort: p.sort, title: p.title })),
    remove: mine.filter(p => !keep.has(p.name)).map(p => p.id ?? p._id)
  };
}

/** Crée ou met à jour le journal des règles, dans le monde (folder) ou dans un compendium (pack). */
async function upsertRulesJournal({ pack = null, folder = null } = {}) {
  const data = rulesJournalData({ moduleId: MODULE_ID, version: fePackage()?.version ?? "", observer: CONST.DOCUMENT_OWNERSHIP_LEVELS.OBSERVER });
  const pool = pack ? await pack.getDocuments() : (game.journal.contents ?? [...game.journal]);
  const entry = pool.find(j => j.getFlag?.(MODULE_ID, "rules"));
  const opts = pack ? { pack: pack.collection } : {};
  if (!entry) return JournalEntry.create({ ...data, folder: folder?.id ?? null }, opts);
  await entry.update({ name: data.name, ownership: data.ownership, [`flags.${MODULE_ID}.version`]: data.flags[MODULE_ID].version });
  const pages = entry.pages.contents ?? [...entry.pages];
  const ops = rulesPageOps(pages.map(p => ({ id: p.id, name: p.name, flags: p.flags })), data.pages);
  if (ops.remove.length) await entry.deleteEmbeddedDocuments("JournalEntryPage", ops.remove);
  if (ops.update.length) await entry.updateEmbeddedDocuments("JournalEntryPage", ops.update);
  if (ops.create.length) await entry.createEmbeddedDocuments("JournalEntryPage", ops.create);
  return entry;
}

/**
 * Journal « FE – Règles du jeu » : dans le dossier de journaux « FE Tactique » (lisible par tous les joueurs)
 * et dans le compendium du monde « FE – Règles » (verrouillé). Les pages du module sont réécrites à chaque version.
 */
export async function installRules() {
  const folder = await ensureFolder("FE Tactique", "JournalEntry");
  const entry = await upsertRulesJournal({ folder });
  const pack = await ensureWorldPack(RULES_PACK_NAME, RULES_PACK_LABEL, "JournalEntry");
  await upsertRulesJournal({ pack });
  await pack.getIndex();
  await pack.configure({ locked: true });
  return entry;
}

/** Macro « FE – Règles du jeu » : ouvre le journal des règles (celui du monde, sinon celui du compendium). */
export async function openRules() {
  let entry = game.journal.find(j => j.getFlag(MODULE_ID, "rules") && j.testUserPermission(game.user, "OBSERVER"));
  if (!entry) {
    const pack = game.packs.get(`${MODULE_ID}.regles`) ?? game.packs.get(`world.${RULES_PACK_NAME}`);
    const docs = pack ? await pack.getDocuments() : [];
    entry = docs.find(j => j.getFlag(MODULE_ID, "rules")) ?? docs.find(j => j.name === RULES_JOURNAL_NAME);
  }
  if (!entry) return ui.notifications.warn("Journal des règles introuvable : le MJ doit installer le contenu FE Tactique (mise à jour du module).");
  return entry.sheet.render(true);
}

export async function installAll({ silent = false } = {}) {
  if (!game.user.isGM) return ui.notifications.warn("Seul le MJ peut installer le contenu FE Tactique.");
  const sys = isSystemMode();
  if (!sys && game.system.id !== "custom-system-builder") return ui.notifications.error("FE Tactique demande le système Custom System Builder.");
  ui.notifications.info(sys ? "FE Tactique : installation des macros et du convoi…" : "FE Tactique : installation des modèles, du catalogue et des macros…");
  try {
    if (sys) {
      // Système autonome : catalogue, macros et règles sont livrés dans les compendiums du système.
      await installMacros();
      await ensureConvoy();
    } else {
      await installTemplates();
      await installCatalog();
      await installCompendium();
      await installWeaponCompendium();
      await installMacros();
      await installMacroCompendium();
      await installRules();
      await ensureConvoy();
    }
    await game.settings.set(MODULE_ID, "installedVersion", fePackage().version);
    ui.notifications.info(sys
      ? "FE Tactique : installation terminée. Macros dans le dossier « FE Tactique » ; catalogue, macros et règles dans les compendiums du système (dossier FE Tactique)."
      : "FE Tactique : installation terminée. Les macros sont dans le dossier « FE Tactique » (copie de secours dans le compendium « FE – Macros »).");
  } catch (err) {
    console.error(`${MODULE_ID} | installation`, err);
    ui.notifications.error(`FE Tactique : échec de l'installation (${err.message}). Détails dans la console (F12).`);
  }
}

export async function offerInstall() {
  if (!game.user.isGM) return;
  const installed = game.settings.get(MODULE_ID, "installedVersion");
  const current = fePackage().version;
  if (installed === current && (isSystemMode() || game.actors.get(TEMPLATE_IDS.unite))) return;
  const ok = await DialogV2().confirm({
    window: { title: "FE Tactique" },
    content: installed
      ? (isSystemMode()
        ? `<p>FE Tactique est passé en version ${current}. Mettre à jour le catalogue, les macros et le journal des règles ?</p>`
        : `<p>Le module est passé en version ${current}. Mettre à jour les modèles CSB, les macros et le journal des règles ?</p><p class="hint">Les fiches existantes sont rechargées depuis les nouveaux modèles et gardent leurs valeurs.</p>`)
      : isSystemMode()
        ? `<p>Préparer ce monde pour FE Tactique ?</p><ul><li>macros de combat, de progression et de scène (dossier « FE Tactique ») ;</li><li>un acteur Convoi (or, inventaire et compteurs de l'équipe).</li></ul><p class="hint">Le catalogue, les macros et le journal des règles sont aussi dans les compendiums du système (onglet Compendiums, dossier FE Tactique).</p>`
        : `<p>Installer le contenu FE Tactique dans ce monde ?</p><ul><li>modèles CSB : Unité, Convoi, Arme, Tome, Sceptre, Objet, Trait, Classe, Mot-clé ;</li><li>catalogue des armes, tomes, sceptres, objets, traits, classes et mots-clés ;</li><li>macros de combat, de progression et de scène ;</li><li>journal des règles du jeu, lisible par les joueurs ;</li><li>compendiums « FE – Catalogue », « FE – Armes », « FE – Macros » et « FE – Règles » ;</li><li>un acteur Convoi (or, inventaire et compteurs de l'équipe).</li></ul>`,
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

export async function newChapter() {
  if (!game.user.isGM) return;
  const ok = await DialogV2().confirm({ window: { title: "Nouveau chapitre" }, content: "<p>Remettre à zéro les jetons Bouclier, Ailé et Esprit de toutes les unités du monde, et repartir du tour 1 sur la scène affichée ?</p>", rejectClose: false }).catch(() => false);
  if (!ok) return;
  await resetBattle();
  for (const a of game.actors.filter(a => isUnitActor(a))) {
    await a.update({ [propPath("jet_bouclier")]: 0, [propPath("jet_aile")]: 0, [propPath("jet_esprit")]: 0 });
  }
  ui.notifications.info("Jetons remis à zéro.");
}

/* ------------------------------------------------------------------ */
/*  Apparence du jeton selon le type d'unité                           */
/* ------------------------------------------------------------------ */

/** Données de jeton : camp, anneau dynamique coloré, échelle 1 et Subject Scale Correction 0.85. disposition : force le camp (sinon celui du rôle). */
export function tokenLook(role, { disposition = null } = {}) {
  const r = UNIT_ROLES[role] ?? UNIT_ROLES.secondaire;
  return {
    disposition: disposition ?? r.disposition,
    ring: { enabled: true, colors: { ring: r.ring }, subject: { scale: RING_SUBJECT_SCALE } },
    texture: { scaleX: TOKEN_SCALE, scaleY: TOKEN_SCALE }
  };
}

/** Applique l'apparence au jeton prototype et aux jetons posés d'une unité. */
export async function applyTokenLook(actor, { keepDisposition = false } = {}) {
  const role = propsOf(actor)?.role ?? "secondaire";
  const look = tokenLook(role, { disposition: keepDisposition ? actor.prototypeToken.disposition : null });
  await actor.update({ prototypeToken: look });
  for (const t of actor.getActiveTokens?.(false, true) ?? []) {
    if (t.isOwner) await t.update(look);
  }
}

/** Macro : applique couleurs d'anneau, échelle et correction du portrait à toutes les unités FE (ou aux jetons sélectionnés). */
export async function tokenLookMacro() {
  if (!game.user.isGM) return ui.notifications.warn("Réservé au MJ.");
  const selected = canvas.tokens?.controlled?.map(t => t.actor).filter(Boolean) ?? [];
  const actors = selected.length ? [...new Set(selected)] : game.actors.filter(a => isUnitSheet(a));
  for (const a of actors) await applyTokenLook(a, { keepDisposition: true });
  ui.notifications.info(`Anneaux et échelle appliqués à ${actors.length} unité(s).`);
}
