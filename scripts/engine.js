/**
 * FE Tactique – moteur de règles.
 * Les fonctions « pures » (sans Foundry) sont en bas de fichier et testables hors Foundry.
 * La fiche CSB affiche les valeurs calculées ici, pour qu'il n'y ait qu'une seule source de vérité.
 */
import { applyForge, BROKEN_HEAL } from "./forge-rules.js";
import {
  RANKS, RANK_BONUS, WEAPON_TYPES, COMBAT_ACTIVATIONS, TRIANGLE_BEATS, TRIANGLE_BY_RANK, DOUBLE_THRESHOLD, STAT_CAP,
  TERRAINS, WOUND_MALUS, WOUND_LIMIT, CLASSES, TEMPLATE_IDS, TOKEN_MAX, ARTS, ART_DUR_COST, TRAIT_RULES, STATUS, MODULE_ID, KEYWORDS, traitSlots, maxDicePerStat, FREE_POINTS, FREE_DICE, BRONZE_CRIT_MALUS, LORD_BONUS, HACHE_NOIRE_CHANCE, REQUIEM, ALTERATIONS,
  SUPPORT_LINES, UNIT_TYPES, SUPPORT_RANKS, SUPPORT_MULTIPLIERS, SUPPORT_PROFILE_POINTS, SUPPORT_LINE_MAX, SUPPORT_THRESHOLDS, SUPPORT_CAPS, TRAIT_REQUIRED_SURCHARGE, parseSupportThresholds,
  PROFILE_KEYWORDS, PROFILES, profileFromKeywords, withDefaultKeyword, propsOf, isSystemDoc, parsePrixClasses, traitPriceFor
} from "./config.js";

/* ================================================================== */
/*  Lecture des documents Foundry / CSB                                */
/* ================================================================== */

const num = (v, d = 0) => {
  if (v === null || v === undefined || v === "") return d;
  const n = Number(v);
  return Number.isFinite(n) ? n : d;
};
const bool = (v) => v === true || v === "true" || v === 1 || v === "1";
const str = (v, d = "") => (v === null || v === undefined) ? d : String(v);

/** Catégorie d'un objet CSB : arme, tome, sceptre, objet, trait (ou null). */
export function itemCategory(item) {
  // Système autonome : le type de l'objet est la catégorie.
  if (isSystemDoc(item)) return item.type === "unite" || item.type === "convoi" ? null : item.type;
  const tpl = item?.system?.template;
  for (const [cat, id] of Object.entries(TEMPLATE_IDS)) if (tpl === id && cat !== "unite") return cat;
  const p = propsOf(item);
  if (p.cl_mvt !== undefined) return "classe";
  if (p.mc_cle !== undefined) return "motcle";
  if (p.type_trait !== undefined) return "trait";
  if (p.effet_sceptre !== undefined) return "sceptre";
  if (p.effet_objet !== undefined) return "objet";
  if (p.type_arme !== undefined) return WEAPON_TYPES[p.type_arme]?.magic ? "tome" : "arme";
  return null;
}

/** Lit un objet de combat (arme, tome ou sceptre). */
export function readWeapon(item) {
  const cat = itemCategory(item);
  if (!["arme", "tome", "sceptre"].includes(cat)) return null;
  const p = propsOf(item);
  const type = cat === "sceptre" ? "sceptre" : str(p.type_arme, cat === "tome" ? "anima" : "epee");
  return applyForge({
    id: item.id, uuid: item.uuid, name: item.name, cat, type,
    rang: str(p.rang_req, "E"),
    pui: num(p.pui), prec: num(p.prec), crit: num(p.crit) - (bool(p.sans_crit) ? BRONZE_CRIT_MALUS : 0), bronze: bool(p.sans_crit),
    poids: num(p.poids),
    porMin: num(p.por_min, 1), porMax: num(p.por_max, cat === "tome" ? 2 : 1),
    dur: num(p.dur, 1), durMax: num(p.dur_max, num(p.dur, 1)),
    efficace: str(p.efficace).toLowerCase(),
    special: str(p.special, "aucun"),
    sansRiposte: bool(p.sans_riposte),
    bonusEsq: num(p.bonus_esq), bonusDef: num(p.bonus_def), bonusRes: num(p.bonus_res),
    malusStat: str(p.malus_stat, "aucun"), malusVal: num(p.malus_val),
    effetCle: str(p.effet_sceptre, "soin"), soin: num(p.soin_base), porteeMag: bool(p.portee_mag),
    equipped: bool(p.equipee)
  }, p.forge);
}

export function readTrait(item) {
  const p = propsOf(item);
  return {
    id: item.id, name: item.name, equipped: bool(p.equipe),
    type: str(p.type_trait, "manuel"), stat: str(p.boost_stat, "aucun"), valeur: num(p.boost_val),
    prix: num(p.prix_pm), prixClasses: parsePrixClasses(p.prix_classes), requis: str(p.requis).trim(), remplace: str(p.remplace).trim(),
    soutien: SUPPORT_RANKS.includes(str(p.requis_soutien)) ? str(p.requis_soutien) : ""
  };
}

const list = (v) => str(v).toLowerCase().split(/[,;]+/).map(x => x.trim()).filter(Boolean);

/** Normalise un mot-clé : minuscules, sans accents. */
export function keywordKey(v) {
  return str(v).trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

/**
 * Types d'unité (Blindé, Cavalier, Volant, Dragon) d'une unité lue par readUnit :
 * mots-clés de la classe actuelle, objets Mot-clé et étiquettes de la fiche (0.32.0 : plus le profil, qui en est déduit).
 */
export function unitTypes(unit) {
  if (!unit) return [];
  const tags = new Set((unit.keywords ?? []).map(keywordKey));
  return Object.keys(UNIT_TYPES).filter(cle => tags.has(cle));
}

/** Valeur de base d'une stat avant modificateurs de classe. */
/** Base de tout le monde avant la classe (0.33.0 : 15 PV au lieu de 10). */
export const STAT_BASELINE = { pv: 15, for: 5, mag: 5, def: 5, res: 5, tech: 5, vit: 5 };
const CLASS_STATS = Object.keys(STAT_BASELINE);

/**
 * Lit un objet Classe.
 * mods : modificateurs de stats (classe de base) ou bonus de promotion (classe avancée / élite).
 * Les objets créés en 0.2.0 stockaient des stats absolues (cl_pv…) : on les convertit.
 */
export function readClass(item) {
  const p = propsOf(item);
  const mods = {};
  for (const k of CLASS_STATS) {
    if (p[`cl_mod_${k}`] !== undefined && p[`cl_mod_${k}`] !== null && p[`cl_mod_${k}`] !== "") mods[k] = num(p[`cl_mod_${k}`]);
    else if (p[`cl_${k}`] !== undefined) mods[k] = num(p[`cl_${k}`]) - (k === "pv" ? 10 : STAT_BASELINE[k]); // avant 0.2.0 : stats absolues, base 10 PV
    else mods[k] = 0;
  }
  // Avant 0.32.0, le déplacement était un champ (cl_profil) : on le lit comme les mots-clés équivalents.
  const motsCles = [...new Set([...list(p.cl_mots).map(keywordKey), ...(PROFILE_KEYWORDS[str(p.cl_profil)] ?? [])])];
  return {
    id: item.id, uuid: item.uuid, nom: item.name, mods,
    des: [str(p.cl_de1, "aucun"), str(p.cl_de2, "aucun")].filter(d => d !== "aucun" && d !== ""),
    armes: list(p.cl_armes), mvt: num(p.cl_mvt, 5), profil: profileFromKeywords(motsCles),
    palier: Math.min(3, Math.max(1, num(p.cl_palier, 1))), depart: str(p.cl_depart), traitDefaut: str(p.cl_trait),
    motsCles,
    rang: RANKS.includes(str(p.cl_rang)) ? str(p.cl_rang) : (num(p.cl_palier, 1) <= 1 ? "D" : "E"),
    promotions: str(p.cl_promos).split(/[,;]+/).map(x => x.trim()).filter(Boolean)
  };
}

/** Classe tirée de config.js (CLASSES), au même format que readClass. */
export function classFromConfig(nom) {
  const c = CLASSES[nom];
  if (!c) return null;
  const mods = {};
  for (const k of CLASS_STATS) mods[k] = c[k] - STAT_BASELINE[k];
  return {
    id: null, nom, mods, des: [...c.des], armes: [...c.armes], mvt: c.mvt, profil: profileFromKeywords(c.motsCles ?? []), palier: 1,
    rang: "D", depart: c.depart ?? "", traitDefaut: c.traitDefaut ?? "", motsCles: [...(c.motsCles ?? [])], promotions: []
  };
}

/** Effets temporaires (Bonus/Malus, Silence, Empoisonné, Endormi, Folie) portés par l'acteur. */
function readTemporaryEffects(actor) {
  const bonus = { prec: 0, esq: 0, crit: 0, atq: 0, def: 0, res: 0, for: 0, mag: 0, tech: 0, vit: 0, mvt: 0 };
  const states = { silenced: false, poisoned: false, asleep: false, confused: false, entrave: false, alourdi: false, miracle: false };
  for (const effect of actor?.effects ?? []) {
    if (effect.disabled) continue;
    const statuses = effect.statuses ?? new Set();
    if (statuses.has?.(STATUS.silence.id)) states.silenced = true;
    if (statuses.has?.(STATUS.poison.id)) states.poisoned = true;
    if (statuses.has?.(STATUS.sommeil.id)) states.asleep = true;
    if (statuses.has?.(STATUS.folie.id)) states.confused = true;
    if (statuses.has?.(STATUS.entrave.id)) states.entrave = true;
    if (statuses.has?.(STATUS.alourdi.id)) states.alourdi = true;
    if (effect.getFlag?.(MODULE_ID, "miracle") ?? effect.flags?.[MODULE_ID]?.miracle) states.miracle = true;
    const b = effect.getFlag?.(MODULE_ID, "bonus") ?? effect.flags?.[MODULE_ID]?.bonus;
    if (b) for (const k of Object.keys(bonus)) bonus[k] += num(b[k]);
  }
  return { bonus, ...states };
}

/** Construit l'objet « unité » utilisé par tout le moteur. */
export function readUnit(actor, { token = null } = {}) {
  const p = propsOf(actor);
  const traits = [];
  const weapons = [];
  const objects = [];
  const keywordItems = [];
  const classes = {};
  for (const item of actor?.items ?? []) {
    const cat = itemCategory(item);
    if (cat === "classe") { const c = readClass(item); classes[c.palier] ??= c; continue; }
    if (cat === "motcle") { keywordItems.push(keywordKey(propsOf(item).mc_cle || item.name)); continue; }
    if (cat === "trait") traits.push(readTrait(item));
    else if (cat === "objet") objects.push(item);
    else if (cat) { const w = readWeapon(item); if (w) weapons.push(w); }
  }
  const temp = readTemporaryEffects(actor);
  const tiers = Object.keys(classes).map(Number).sort((a, b) => b - a);
  const classItem = tiers.length ? classes[tiers[0]] : null;
  const className = classItem?.nom ?? str(p.classe).trim();
  const classData = classItem ?? classFromConfig(className);
  // 0.32.0 : les mots-clés décident du déplacement ; sans Cavalier, Blindé ni Volant, l'unité est Infanterie.
  const keywords = withDefaultKeyword([
    ...(classData?.motsCles ?? []).map(keywordKey), ...keywordItems, ...list(p.tags).map(keywordKey)
  ]);
  const profil = profileFromKeywords(keywords);
  const ranks = {};
  for (const t of Object.keys(WEAPON_TYPES)) ranks[t] = str(p[`rang_${t}`], "E");
  // Stats permanentes = Base (perso + points libres + Boosters) + Classe (modificateurs des classes) + Niveau (gains)
  const slotList = Object.values(classes).length ? Object.values(classes) : (classData ? [classData] : []);
  const parts = { perso: {}, classe: {}, niveau: {}, lord: {} };
  const base = {};
  const isLord = str(p.role, "secondaire") === "principal";
  for (const k of Object.keys(STAT_BASELINE)) {
    parts.perso[k] = num(p[`base_${k}`], STAT_BASELINE[k]);
    parts.classe[k] = slotList.reduce((a, c) => a + num(c.mods?.[k]), 0);
    parts.niveau[k] = num(p[`niv_${k}`]);
    parts.lord[k] = isLord ? num(LORD_BONUS[k]) * (k === "pv" ? 1 : 0) : 0; // personnage principal : PV en plus
    base[k] = parts.perso[k] + parts.classe[k] + parts.niveau[k] + parts.lord[k];
  }
  base.mvt = num(p.base_mvt, 5);
  // Rang offert par les classes dans leurs types d'arme (classe de base : D)
  for (const c of slotList) for (const t of c.armes ?? []) {
    if (ranks[t] !== undefined && RANKS.indexOf(c.rang ?? "E") > RANKS.indexOf(ranks[t])) ranks[t] = c.rang;
  }
  return {
    actor, token,
    name: token?.name ?? actor?.name ?? "?",
    className, classData, classes,
    level: num(p.niveau, 1),
    palier: num(p.palier, classData?.palier ?? 1),
    role: str(p.role, "secondaire"),
    profil, keywords,
    tags: keywords.join(","),
    base, parts, classList: slotList,
    hp: num(p.pv, base.pv),
    pm: num(p.pm),
    dice: Object.fromEntries(Object.keys(STAT_BASELINE).map(k => [k, num(p[`des_${k}`], 1)])),
    boosts: Object.fromEntries(Object.keys(STAT_BASELINE).map(k => [k, num(actor?.flags?.[MODULE_ID]?.boosts?.[k])])),
    diceBought: num(actor?.flags?.[MODULE_ID]?.diceBought),
    wounds: num(p.blessures),
    jetons: { bouclier: num(p.jet_bouclier), aile: num(p.jet_aile), esprit: num(p.jet_esprit), fureur: num(p.jet_fureur) },
    secondSouffleUsed: bool(actor?.flags?.[MODULE_ID]?.secondSouffle),
    manual: {
      prec: num(p.bon_prec), esq: num(p.bon_esq), crit: num(p.bon_crit), atq: num(p.bon_atq), def: num(p.bon_def)
    },
    temp: temp.bonus,
    silenced: temp.silenced, poisoned: temp.poisoned, asleep: temp.asleep, confused: temp.confused, entrave: temp.entrave, alourdi: temp.alourdi, miracle: temp.miracle,
    ranks, traits, weapons, objects,
    support: {
      lines: Object.fromEntries(Object.keys(SUPPORT_LINES).map(k => [k, Math.max(0, num(p[`sout_${k}`]))])),
      extra: num(p.sout_bonus),
      locked: bool(actor?.flags?.[MODULE_ID]?.supportProfileLocked),
      active: str(p.role, "secondaire") !== "ennemi" || bool(p.sout_actifs),
      partners: readPartners(actor),
      points: readSupportPoints(actor),
      frozen: readSupportFrozen(actor)
    }
  };
}

/** Relations de soutien : { idActeur: "" (possible) | "C" | "B" | "A" | "S" }, lues dans les drapeaux de l'acteur. */
export function readPartners(actor) {
  const raw = actor?.flags?.[MODULE_ID]?.supports ?? {};
  const out = {};
  for (const [id, r] of Object.entries(raw)) {
    if (r === null || r === undefined || r === false) continue;
    const rank = String(r).toUpperCase();
    out[id] = SUPPORT_RANKS.includes(rank) ? rank : "";
  }
  return out;
}

/** Jauges de soutien : { idActeur: points accumulés vers le rang suivant }. */
export function readSupportPoints(actor) {
  const raw = actor?.flags?.[MODULE_ID]?.supportPts ?? {};
  const out = {};
  for (const [id, v] of Object.entries(raw)) if (v !== null && v !== undefined) out[id] = Math.max(0, num(v));
  return out;
}

/** Relations dont le MJ a bloqué la progression : { idActeur: true }. */
export function readSupportFrozen(actor) {
  const raw = actor?.flags?.[MODULE_ID]?.supportLock ?? {};
  return Object.fromEntries(Object.entries(raw).filter(([, v]) => bool(v)).map(([id]) => [id, true]));
}

/* ================================================================== */
/*  Calculs purs                                                       */
/* ================================================================== */

export function hasTrait(unit, name) {
  return unit.traits.some(t => t.equipped && t.name.trim().toLowerCase() === name.toLowerCase());
}

/** Maximum de jetons d'un type pour cette unité (Âme liée : 15 jetons Esprit). */
export function tokenMax(unit, kind) {
  if (kind === "esprit" && hasTrait(unit, "Âme liée")) return TRAIT_RULES.ameLiee.max;
  return TOKEN_MAX;
}

/** Prix d'un trait (lu par readTrait) pour cette unité : prix de sa classe s'il en a un (Canto, Vision nocturne), sinon son prix. */
export function traitPriceForUnit(trait, unit) {
  const names = [...Object.values(unit?.classes ?? {}).map(c => c.nom), unit?.className].filter(Boolean);
  return traitPriceFor(trait.prix, trait.prixClasses, names);
}

/** L'unité porte-t-elle ce mot-clé ? */
export const hasKeyword = (unit, key) => (unit?.keywords ?? []).map(keywordKey).includes(keywordKey(key));

export function traitBoosts(unit) {
  const boosts = {};
  for (const t of unit.traits) {
    if (!t.equipped) continue;
    if (t.type !== "boost" || !t.stat || t.stat === "aucun") continue;
    boosts[t.stat] = (boosts[t.stat] ?? 0) + t.valeur;
  }
  return boosts;
}

export function woundMalus(unit) {
  return unit.wounds * (WOUND_MALUS[unit.palier] ?? WOUND_MALUS[1]);
}

/** Stats effectives (blessures, traits Boost, bonus temporaires), plafonnées à 50. */
export function effectiveStats(unit) {
  const boosts = traitBoosts(unit);
  const malus = woundMalus(unit);
  const out = {};
  for (const s of ["for", "mag", "def", "res", "tech", "vit"]) {
    const raw = unit.base[s] + (boosts[s] ?? 0) + (unit.temp[s] ?? 0) - malus;
    out[s] = Math.max(0, Math.min(STAT_CAP, raw));
  }
  // Alourdi (0.19.0, l'unité en porte une autre) : Technique et Vitesse divisées par deux, bonus et malus compris
  if (unit.alourdi) for (const s of ["tech", "vit"]) out[s] = Math.floor(out[s] / 2);
  out.pvMax = Math.max(1, unit.base.pv + (boosts.pv ?? 0));
  out.mvt = unit.entrave ? 0 : Math.max(0, unit.base.mvt + (unit.temp.mvt ?? 0));
  return out;
}

export function rankIndex(r) {
  const i = RANKS.indexOf(String(r).toUpperCase());
  return i < 0 ? 0 : i;
}

/** L'unité peut-elle manier cette arme ? Renvoie null si oui, sinon la raison. */
export function weaponRestriction(unit, w) {
  if (!w) return "aucune arme";
  // Une arme brisée sert encore, avec un malus (applyForge) ; un sceptre seulement s'il soigne.
  if (w.broken && w.cat === "sceptre" && !BROKEN_HEAL.includes(w.effetCle)) return "sceptre brisé";
  if (unit.classData && !unit.classData.armes.includes(w.type)) return `la classe ${unit.className} ne manie pas ce type d'arme`;
  if (w.rang !== "Perso" && RANKS.includes(w.rang) && rankIndex(unit.ranks[w.type]) < rankIndex(w.rang)) {
    return `rang ${w.rang} requis (${unit.ranks[w.type]} actuel)`;
  }
  if ((w.cat === "tome" || w.cat === "sceptre") && unit.silenced) return "sous Silence";
  if (unit.asleep) return "endormi";
  return null;
}

export function equippedWeapon(unit) {
  return unit.weapons.find(w => w.equipped) ?? null;
}

export function weaponRange(unit, w, activations = {}, art = null) {
  if (!w) return [0, 0];
  let max = w.porMax;
  // Sceptres « portée 1 à Mag/2 » (arrondi à l'inférieur, au moins la portée min)
  if (w.porteeMag) max = Math.max(w.porMin, Math.floor(effectiveStats(unit).mag / 2));
  // Soin au galop : +1 portée pour les sceptres de soin
  if (w.cat === "sceptre" && HEAL_EFFECTS.includes(w.effetCle) && hasTrait(unit, "Soin au galop")) max += TRAIT_RULES.soinAuGalop.portee;
  // Art de combat qui allonge la portée (Tir courbé)
  const a = art ? ARTS[art] : null;
  if (a?.porteeBonus && artFitsWeapon(unit, w, art)) max += a.porteeBonus;
  return [w.porMin, max];
}

/** Sceptres de soin (Toucher guérisseur, Soin au galop, Miraculé). */
export const HEAL_EFFECTS = ["soin", "recouvrement"];

/* ------------------------------------------------------------------ */
/*  Arts de combat (révision du 18/12/2026)                            */
/* ------------------------------------------------------------------ */

/** L'art peut-il se faire avec cette arme (trait équipé, type d'arme, tomes autorisés, arme utilisable) ? */
export function artFitsWeapon(unit, w, name) {
  const a = ARTS[name];
  if (!a || !w || w.broken || !hasTrait(unit, name)) return false;
  if (![a.arme].flat().includes(w.type)) return false;
  if (a.tomes && !a.tomes.includes(w.name)) return false;
  if (a.corpsACorps && w.porMax > 1) return false; // Fente longue : lance de corps à corps
  return true;
}

/**
 * Pourquoi l'art ne peut pas servir à cette distance (null s'il le peut).
 * La portée de l'art est la distance à laquelle il s'utilise ; elle doit aussi être à portée de l'arme (avec le bonus de l'art).
 */
export function artRestriction(unit, w, name, distance) {
  const a = ARTS[name];
  if (!a) return "art inconnu";
  if (!hasTrait(unit, name)) return "trait non équipé";
  if (w?.broken) return "arme brisée";
  if (a.coutPV && num(unit.hp) <= a.coutPV) return `il faut plus de ${a.coutPV} PV`;
  if (!artFitsWeapon(unit, w, name)) return a.tomes ? "il faut un tome du Vent" : (a.corpsACorps && [a.arme].flat().includes(w?.type) ? "lance de corps à corps seulement" : "mauvais type d'arme");
  if (a.portee && (distance < a.portee[0] || distance > a.portee[1])) return a.portee[1] >= 99 ? `à ${a.portee[0]} cases ou plus` : `à ${a.portee[0]}-${a.portee[1]} cases`;
  const [mn, mx] = weaponRange(unit, w, {}, name);
  if (distance < mn || distance > mx) return "hors de portée";
  return null;
}

/** Arts de combat équipés par l'unité, avec la raison de ceux qui ne servent pas ici. */
export function availableArts(unit, w, distance) {
  return unit.traits.filter(t => t.equipped && ARTS[t.name.trim()]).map(t => {
    const name = t.name.trim();
    return { name, reason: artRestriction(unit, w, name, distance) };
  });
}

/** Portée maximale atteignable avec l'arme en comptant les arts qui l'allongent (zones, menu d'action). */
export function weaponReach(unit, w) {
  let [mn, mx] = weaponRange(unit, w);
  for (const t of unit.traits) {
    const a = t.equipped ? ARTS[t.name.trim()] : null;
    if (a?.porteeBonus && artFitsWeapon(unit, w, t.name.trim())) mx = Math.max(mx, weaponRange(unit, w, {}, t.name.trim())[1]);
  }
  return [mn, mx];
}

/**
 * Stats de combat d'une unité avec une arme, hors adversaire.
 * ctx : { terrain, activations, situational: {prec, esq, crit, atq, def, res} }
 */
export function combatStats(unit, w, ctx = {}) {
  const st = effectiveStats(unit);
  const terrain = TERRAINS[ctx.terrain] ?? TERRAINS.plaine;
  const boosts = traitBoosts(unit);
  const act = ctx.activations ?? {};
  const sit = ctx.situational ?? {};
  const artOpts = ctx.art ?? {};
  // Châtiment : le coup de hache est magique (Mag contre Rés)
  const isMagic = !!(w && WEAPON_TYPES[w.type]?.magic) || !!artOpts.magique;
  // 0.7.0 : arme physique « magique » (Épée-lumière, Épée runique) : Mag + Pui contre la Rés, critique possible.
  // Anciennes armes (0.19.0) : runique toujours, lumière à distance ; For/2 + Pui contre la Rés, pas de critique.
  const magicSword = isMagicSword(w, ctx.distance ?? 1);
  const legacyMagic = magicSword && w.special !== "magique";
  const rank = w ? rankIndex(unit.ranks[w.type]) : 0;

  // Bonus des traits à condition cochés dans la prévision
  const ab = { for: 0, mag: 0, prec: 0, def: 0, atq: 0, crit: 0 };
  for (const [name, on] of Object.entries(act)) {
    const b = on ? COMBAT_ACTIVATIONS[name]?.bonus : null;
    if (b) for (const k of Object.keys(ab)) ab[k] += b[k] ?? 0;
  }
  const forStat = st.for + ab.for + (sit.for ?? 0);
  const magStat = st.mag + ab.mag + (sit.mag ?? 0);
  const poids = w ? w.poids : 0;
  const vitAtt = st.vit - poids + (sit.vitAtt ?? 0);
  const lowHp = unit.hp <= st.pvMax / 2;
  const rage = hasTrait(unit, "Rage") && lowHp;
  const R = TRAIT_RULES.rage;
  // Plumage : +1 Esquive par jeton Ailé
  const plumage = hasTrait(unit, "Plumage") ? (unit.jetons?.aile ?? 0) : 0;
  // Classes avancées : Furie (+2 Crit par jeton Fureur), Ferveur des tomes (+2 Pui avec un tome)
  const furie = hasTrait(unit, "Furie") ? TRAIT_RULES.furie.crit * Math.min(TOKEN_MAX, unit.jetons?.fureur ?? 0) : 0;
  const ferveur = w?.cat === "tome" && hasTrait(unit, "Ferveur des tomes") ? TRAIT_RULES.ferveur.atq : 0;
  // Force intérieure : la plus haute de For ou Mag
  const atkStat = artOpts.statMax ? Math.max(forStat, magStat) : null;

  const res = {
    stats: st, terrain, isMagic,
    pvMax: st.pvMax,
    vitAtt,
    atq: w && w.cat !== "sceptre"
      ? (atkStat ?? (isMagic || (magicSword && !legacyMagic) ? magStat : (legacyMagic ? Math.floor(forStat / 2) : forStat))) + w.pui + rank * RANK_BONUS.pui + ab.atq + unit.manual.atq + (unit.temp.atq ?? 0) + (rage ? R.atq : 0) + (sit.atq ?? 0) + ferveur
      : 0,
    prec: w && w.cat !== "sceptre"
      ? w.prec + 2 * st.tech + rank * RANK_BONUS.prec + unit.manual.prec + (unit.temp.prec ?? 0) + (boosts.prec ?? 0)
        + ab.prec + (sit.prec ?? 0)
      : 0,
    esq: 2 * vitAtt + terrain.esq + unit.manual.esq + (unit.temp.esq ?? 0) + (boosts.esq ?? 0)
      + (w?.bonusEsq ?? 0) + plumage + (sit.esq ?? 0),
    crit: w && w.cat !== "sceptre"
      ? (w.crit ?? -BRONZE_CRIT_MALUS) + Math.floor(st.tech / 2) + rank * RANK_BONUS.crit + unit.manual.crit + (unit.temp.crit ?? 0)
        + (boosts.crit ?? 0) + (rage ? R.crit : 0) + (sit.crit ?? 0) + ab.crit + furie
      : 0,
    canCrit: !!(w && w.cat !== "sceptre") && !legacyMagic,
    magicSword,
    esqCrit: Math.floor(st.vit / 4),
    def: st.def + terrain.def + unit.manual.def + (unit.temp.def ?? 0) + (w?.bonusDef ?? 0) + ab.def + (rage ? R.def : 0) + (sit.def ?? 0),
    res: st.res + terrain.def + unit.manual.def + (unit.temp.res ?? 0) + (w?.bonusRes ?? 0) + (sit.res ?? 0)
  };
  return res;
}

/** +1 si l'arme a l'avantage, −1 si elle est désavantagée, 0 sinon. */
export function triangle(wA, wB) {
  const a = wA ? WEAPON_TYPES[wA.type]?.color : null;
  const b = wB ? WEAPON_TYPES[wB.type]?.color : null;
  if (!a || !b) return 0;
  if (TRIANGLE_BEATS[a] === b) return 1;
  if (TRIANGLE_BEATS[b] === a) return -1;
  return 0;
}

/** Rang pour le triangle : rang de l'unité dans le type de l'arme qu'elle utilise (25/11/2026). */
export function triangleRank(unit, w) {
  if (!w) return "E";
  const r = unit?.ranks?.[w.type] ?? "E";
  return RANKS.includes(r) ? r : "E";
}

/** Modificateur du triangle pour l'attaquant att (arme w) contre def (arme wDef), tr = triangle(w, wDef). */
export function triangleMod(att, w, def, wDef, tr) {
  if (tr > 0) { const b = TRIANGLE_BY_RANK[triangleRank(att, w)]; return { atq: b.atq, prec: b.prec }; }
  if (tr < 0) { const b = TRIANGLE_BY_RANK[triangleRank(def, wDef)]; return { atq: -b.atq || 0, prec: -b.prec || 0 }; }
  return { atq: 0, prec: 0 };
}

/** L'arme physique frappe-t-elle en magie à cette distance ? (« magique » : toujours ; anciennes valeurs : runique toujours, lumière à 2 cases et plus.) */
export function isMagicSword(w, distance = 1) {
  if (!w) return false;
  return w.special === "magique" || w.special === "runique" || (w.special === "lumiere" && distance >= 2);
}

/** Arme à double attaque garantie (Épée, Lance, Hache, Arc dual). */
export const isDual = (w) => w?.special === "dual";

/** L'arme ne peut pas attaquer (sceptre, Dôme). */
export const cannotAttack = (w) => !w || w.cat === "sceptre" || w.special === "dome";

/** L'unité est-elle insensible à cette altération (mot-clé Insensible, ou insensible-<altération>) ? */
export function isImmune(unit, kind) {
  const keys = (unit?.keywords ?? []).map(keywordKey);
  return keys.includes("insensible") || keys.includes(`insensible-${kind}`);
}
export { ALTERATIONS };

/** Arme qui inverse le triangle (Brise-lance, Brise-hache, Brise-lame). */
export const isReaver = (w) => w?.special === "inverse";

/** Arme brave (Épée, Lance, Hache, Arc héros) : deux coups d'affilée à chaque attaque. */
export const isBrave = (w) => w?.special === "brave";

/**
 * Triangle effectif (0.19.0) : si une seule des deux armes inverse le triangle, l'avantage s'inverse et son effet double.
 * Renvoie { tri, factor } du point de vue de wA.
 */
export function effectiveTriangle(wA, wB) {
  const t = triangle(wA, wB);
  if (!t || isReaver(wA) === isReaver(wB)) return { tri: t, factor: 1 };
  return { tri: -t, factor: 2 };
}

export function isEffective(attacker, w, defender, extra = []) {
  if (!w) return false;
  const targetTags = (defender.keywords ?? defender.tags.split(/[,; ]+/)).map(keywordKey).filter(Boolean);
  const eff = [...w.efficace.split(/[,; ]+/), ...extra].map(keywordKey).filter(Boolean);
  return eff.some(e => targetTags.includes(e));
}

/**
 * Bonus des traits qui dépendent de l'adversaire, de son arme et de la distance (classes avancées, 19/12/2026) :
 * Écailles, Brise-épée, Furtivité, Contre-sort. Renvoie { s: bonus de situation, notes }.
 */
export function matchupBonus(unit, w, foe, wFoe, distance) {
  const s = { prec: 0, esq: 0, def: 0 };
  const notes = [];
  const R = TRAIT_RULES;
  if (hasTrait(unit, "Écailles") && wFoe?.type === "arc") { s.def += R.ecailles.def; notes.push(`Écailles (+${R.ecailles.def} Déf)`); }
  if (hasTrait(unit, "Brise-épée") && w?.type === "hache" && wFoe?.type === "epee") { s.prec += R.briseEpee.prec; s.esq += R.briseEpee.esq; notes.push("Brise-épée"); }
  // Furtivité : −20 Précision aux attaques à distance contre lui (compté comme +20 Esquive)
  if (hasTrait(unit, "Furtivité") && distance >= 2) { s.esq -= R.furtivite.prec; notes.push("Furtivité"); }
  const foeMagic = !!wFoe && wFoe.cat !== "sceptre" && (WEAPON_TYPES[wFoe.type]?.magic || isMagicSword(wFoe, distance));
  if (hasTrait(unit, "Contre-sort") && foeMagic) { s.esq += R.contreSort.esq; notes.push(`Contre-sort (+${R.contreSort.esq} Esq)`); }
  return { s, notes };
}

/** Additionne deux bonus de situation. */
function addSit(a = {}, b = {}) {
  const o = { ...a };
  for (const [k, v] of Object.entries(b ?? {})) o[k] = (o[k] ?? 0) + v;
  return o;
}

/** Bonus de Puissance d'un art qui compte des jetons (Coup de bouclier) pour un nombre de jetons donné. */
export function artTokenBonus(a, jetons = {}) {
  if (!a?.jetonsBonus) return 0;
  const j = a.jetonsBonus;
  return Math.min(j.max, Math.floor(num(jetons[j.jeton]) / j.par));
}

/** Jetons dépensés par un art au début du combat (Lance céleste) : jusqu'au maximum de l'art. */
export function artSpend(a, jetons = {}) {
  if (!a?.depense) return 0;
  return Math.min(a.depense.max, Math.max(0, num(jetons[a.depense.jeton])));
}

/**
 * Qui frappe en premier en défense (classes avancées) : Contre-charge contre un Cavalier ou une Bête, Avantage à 50 % des PV ou moins.
 * Renvoie le nom du trait, ou null.
 */
export function vantageOf(D, A, pvMaxD) {
  if (hasTrait(D, "Contre-charge") && (hasKeyword(A, "cavalier") || hasKeyword(A, "bete"))) return "Contre-charge";
  if (hasTrait(D, "Avantage") && D.hp <= pvMaxD / 2) return "Avantage";
  return null;
}

/**
 * Prévision complète d'un combat.
 * ctx : { distance, terrainA, terrainD, activationsA, activationsD, situationalA, situationalD, artA }
 */
export function buildForecast(A, D, wA, wD, ctx = {}) {
  const distance = ctx.distance ?? 1;
  const actA = ctx.activationsA ?? {};
  const actD = ctx.activationsD ?? {};
  // Traits qui dépendent de l'adversaire (Écailles, Brise-épée, Furtivité, Contre-sort)
  const mA = matchupBonus(A, wA, D, wD, distance);
  const mD = matchupBonus(D, wD, A, wA, distance);
  const sitA0 = addSit(ctx.situationalA, mA.s);
  const sitD0 = addSit(ctx.situationalD, mD.s);
  const sA = combatStats(A, wA, { terrain: ctx.terrainA, activations: actA, situational: sitA0, distance });
  const sD = combatStats(D, wD, { terrain: ctx.terrainD, activations: actD, situational: sitD0, distance });
  // Art de combat de l'attaquant (seulement quand il initie) : ne porte que sur sa première attaque
  const artName = ctx.artA && !artRestriction(A, wA, ctx.artA, distance) ? ctx.artA : null;
  const artDef = artName ? ARTS[artName] : null;
  let artBonus = null, elan = false, spent = 0, tokenBonus = 0;
  if (artDef) {
    elan = !!artDef.elan && !!actA[artName];
    tokenBonus = artTokenBonus(artDef, A.jetons);
    spent = artSpend(artDef, A.jetons);
    artBonus = addSit(addSit(artDef.bonus, elan ? artDef.bonusElan : null), { atq: tokenBonus + spent * (artDef.depense?.atq ?? 0) });
    // Fauchage, Dépeçage : bonus contre certains mots-clés (Infanterie, Bête, Cavalier)
    if (artDef.contre && artDef.contre.some(k => hasKeyword(D, k))) artBonus = addSit(artBonus, artDef.bonusContre);
  }
  const sAart = artDef ? combatStats(A, wA, { terrain: ctx.terrainA, activations: actA, situational: addSit(sitA0, artBonus), distance, art: artDef }) : null;

  const [aMin, aMax] = weaponRange(A, wA, actA, artName);
  let [dMin, dMax] = weaponRange(D, wD, actD);
  // Contre rapproché : l'arc riposte aussi à 1 case
  if (wD?.type === "arc" && hasTrait(D, "Contre rapproché")) dMin = Math.min(dMin, 1);
  const restrictionA = weaponRestriction(A, wA);
  const restrictionD = wD ? weaponRestriction(D, wD) : "aucune arme équipée";

  const attackerCan = !restrictionA && !cannotAttack(wA) && distance >= aMin && distance <= aMax;
  let counterReason = null;
  if (restrictionD) counterReason = restrictionD;
  else if (wD.cat === "sceptre") counterReason = "porte un sceptre";
  else if (wD.special === "dome") counterReason = "Dôme : ne peut pas attaquer";
  else if (wA?.sansRiposte) counterReason = `${wA.name} empêche la riposte`;
  else if (distance < dMin || distance > dMax) counterReason = "hors de portée";
  const defenderCan = attackerCan && !counterReason;

  const { tri, factor: triFactor } = effectiveTriangle(wA, wD);
  const side = (att, def, s, sDef, w, tr, act, wOpp, extraEff = [], defMult = 1) => {
    const tm = triangleMod(att, w, def, wOpp, tr);
    const triMod = { atq: tm.atq * triFactor, prec: tm.prec * triFactor };
    // Efficacité (0.19.0, règle de Fire Emblem 7) : la Puissance de l'arme est triplée
    const effective = isEffective(att, w, def, extraEff);
    const atq = s.atq + triMod.atq + (effective ? 2 * (w?.pui ?? 0) : 0);
    const prec = s.prec + triMod.prec;
    const hit = Math.max(0, prec - sDef.esq);
    // Flèche perforante : seule une partie de la Déf compte
    const defense = (s.isMagic || s.magicSword) ? (w?.special === "luna" ? 0 : sDef.res) : Math.floor(sDef.def * defMult);
    const base = Math.max(1, atq - defense);
    const crit = s.canCrit ? Math.max(0, s.crit - sDef.esqCrit) : 0;
    return {
      atq, prec, hit, defense, effective, crit,
      dmg: w?.special === "eclipse" ? Math.max(1, Math.floor(def.hp / 2)) : base,
      eclipse: w?.special === "eclipse",
      brave: isBrave(w), dual: isDual(w), magicSword: s.magicSword, reaver: triFactor > 1 && !!tr,
      drain: w?.special === "nosferatu" || w?.special === "runique",
      poison: w?.special === "poison",
      malus: w?.special === "malus" && w.malusStat && w.malusStat !== "aucun" && w.malusVal ? { stat: w.malusStat, value: w.malusVal } : null,
      requiem: w?.special === "requiem",
      aegis: w?.special === "aegis",
      noDouble: w?.special === "luna",
      devil: w?.special === "diabolique",
      selfDmg: w?.special === "diabolique" ? Math.max(1, s.atq - s.def) : 0, // Hache noire : le porteur contre sa propre Déf
      magicAttack: !!(s.isMagic || s.magicSword),
      triangle: tr, triMod
    };
  };
  const fa = side(A, D, sA, sD, wA, tri, actA, wD);
  const fd = side(D, A, sD, sA, wD, -tri, actD, wA);
  // Art : chiffres du premier coup de l'attaquant, et précision de la riposte qui le suit (Esquive de l'art)
  let art = null;
  if (artDef) {
    const x = side(A, D, sAart, sD, wA, tri, actA, wD, artDef.efficace ?? [], artDef.defMult ?? 1);
    const y = side(D, A, sD, sAart, wD, -tri, actD, wA);
    art = {
      name: artName, atq: x.atq, hit: x.hit, crit: x.crit, dmg: x.dmg, effective: x.effective, defense: x.defense, counterHit: y.hit,
      magicAttack: x.magicAttack, dur: artDef.dur ?? ART_DUR_COST, tokenBonus, jetonsBonus: artDef.jetonsBonus ?? null,
      spend: spent ? { jeton: artDef.depense.jeton, n: spent } : null, elan: artDef.elan ? elan : null,
      esqCombat: !!artDef.esqCombat, double: !!artDef.double,
      poison: !!artDef.poison, malus: artDef.malus ?? null, entrave: !!artDef.entrave, priere: !!artDef.priere,
      serres: !!artDef.serres, recul: !!artDef.recul && elan, avance: !!artDef.avance, bloque: artDef.bloque ?? 0, coutPV: artDef.coutPV ?? 0,
      contre: artDef.contre ? artDef.contre.some(k => hasKeyword(D, k)) : null
    };
  }
  // Plongeon nocturne : +10 Critique contre une cible qui ne peut pas riposter
  const notesA = [...mA.notes], notesD = [...mD.notes];
  if (wA?.broken) notesA.push("Arme brisée");
  if (wD?.broken) notesD.push("Arme brisée");
  if (attackerCan && !defenderCan && hasTrait(A, "Plongeon nocturne")) {
    fa.crit += TRAIT_RULES.plongeon.crit;
    if (art) art.crit += TRAIT_RULES.plongeon.crit;
    notesA.push(`Plongeon nocturne (+${TRAIT_RULES.plongeon.crit} Crit)`);
  }
  if (wD?.type === "arc" && distance === 1 && hasTrait(D, "Contre rapproché") && defenderCan) notesD.push("Contre rapproché");
  // Double attaque : écart de Vitesse d'attaque, ou arme dual (sans cumul) ; Luna ne double jamais. Double taille : double garanti.
  const doubleA = attackerCan && ((art?.double) || (!fa.noDouble && (fa.dual || sA.vitAtt - sD.vitAtt >= DOUBLE_THRESHOLD)));
  const doubleD = defenderCan && !fd.noDouble && (fd.dual || sD.vitAtt - sA.vitAtt >= DOUBLE_THRESHOLD);
  const desperation = hasTrait(A, "Désespoir") && A.hp <= sA.pvMax / 2;
  const vantage = defenderCan ? vantageOf(D, A, sD.pvMax) : null;
  if (vantage) notesD.push(`${vantage} : frappe en premier`);

  return {
    distance,
    A: { unit: A, weapon: wA, stats: sA, ...fa, can: attackerCan, restriction: restrictionA, double: doubleA, hp: A.hp, pvMax: sA.pvMax, activations: actA, range: [aMin, aMax], art },
    D: { unit: D, weapon: wD, stats: sD, ...fd, can: defenderCan, restriction: counterReason, double: doubleD, hp: D.hp, pvMax: sD.pvMax, activations: actD, range: [dMin, dMax] },
    desperation, vantage, artDouble: !!art?.double,
    traitNotes: { A: notesA, D: notesD }
  };
}

/**
 * Ordre des attaques. Désespoir et Double taille : le double de l'attaquant part avant la riposte.
 * Contre-charge et Avantage : le défenseur frappe en premier (puis le reste dans l'ordre habituel).
 */
export function strikeOrder(f) {
  const order = [];
  if (!f.A.can) return order;
  // Arme brave : chaque attaque porte deux coups d'affilée
  const att = (k) => { order.push(k); if (f[k].brave) order.push(k); };
  const vantage = !!f.vantage && f.D.can;
  if (vantage) att("D");
  att("A");
  if (f.desperation || f.artDouble) {
    if (f.A.double) att("A");
    if (f.D.can && !vantage) att("D");
    if (f.D.can && f.D.double) att("D");
    return order;
  }
  if (f.D.can && !vantage) att("D");
  if (f.A.double) att("A");
  if (f.D.can && f.D.double) att("D");
  return order;
}

/** Nombre de coups portés par un camp (double attaque × arme brave). */
export function strikeCount(side) {
  return (side.double ? 2 : 1) * (side.brave ? 2 : 1);
}

/** 2RN : moyenne de deux d100, arrondie à l'inférieur. Au-delà de 100 %, touche toujours. */
export function rollHit(rate, rng) {
  if (rate >= 100) return { hit: true, rolls: [], value: null };
  if (rate <= 0) return { hit: false, rolls: [], value: null };
  const r1 = rng(), r2 = rng();
  const value = Math.floor((r1 + r2) / 2);
  return { hit: value <= rate, rolls: [r1, r2], value };
}

/**
 * Résout le combat. rng() renvoie un entier de 1 à 100.
 * options : { durabilityOnMiss: true }
 * Renvoie le journal et l'état final (PV, durabilités, jetons, blessure, mort).
 */
export function resolveCombat(f, rng, options = {}) {
  const durOnMiss = options.durabilityOnMiss ?? true;
  const mk = (k) => ({
    hp: f[k].hp, dur: f[k].weapon?.dur ?? 0, jetons: { fureur: 0, ...f[k].unit.jetons }, broken: false, dmgDealt: 0, dmgTaken: 0, hits: 0, dodges: 0,
    requiemUsed: false, secondSouffle: 0, artUsed: false, artHit: false, artDmg: 0, spent: null
  });
  const st = { A: mk("A"), D: mk("D") };
  // Lance céleste : les jetons sont dépensés au début du combat
  if (f.A.can && f.A.art?.spend) {
    const s = f.A.art.spend;
    st.A.jetons[s.jeton] = Math.max(0, num(st.A.jetons[s.jeton]) - s.n);
    st.A.spent = s;
  }
  // Tranche esprit : l'art coûte des PV au lieu de la durabilité, payés au début du combat
  if (f.A.can && f.A.art?.coutPV) st.A.hp = Math.max(1, st.A.hp - f.A.art.coutPV);
  const log = [];
  let artPending = !!f.A.art; // l'art ne porte que sur la première attaque de l'attaquant
  let prevArt = false;
  const gain = (k, kind, n = 1) => { st[k].jetons[kind] = Math.min(tokenMax(f[k].unit, kind), num(st[k].jetons[kind]) + n); };
  for (const who of strikeOrder(f)) {
    const other = who === "A" ? "D" : "A";
    const side = f[who];
    if (st.A.hp <= 0 || st.D.hp <= 0) break;
    if (st[who].broken) continue;
    const w = side.weapon;
    const useArt = who === "A" && artPending;
    if (useArt) { artPending = false; st.A.artUsed = true; }
    // Riposte juste après l'art : contre l'Esquive de l'art (Tranche voilée : pendant tout le combat)
    const artEsq = who === "D" && f.A.art && (prevArt || (f.A.art.esqCombat && (st.A.artUsed || artPending)));
    const rate = useArt ? f.A.art.hit : (artEsq ? f.A.art.counterHit : side.hit);
    prevArt = useArt;
    const critRate = useArt ? f.A.art.crit : side.crit;
    const h = rollHit(rate, rng);
    const entry = { who, attacker: side.unit.name, defender: f[other].unit.name, rate, ...h, crit: false, critRoll: null, dmg: 0, art: useArt ? f.A.art.name : null };
    // Hache noire : quand elle touche, le coup peut frapper son porteur (dégâts contre sa propre Déf, sans critique)
    if (h.hit && side.devil) {
      entry.devilRoll = rng();
      entry.selfHit = entry.devilRoll <= HACHE_NOIRE_CHANCE;
    }
    const target = f[other];
    if (h.hit && entry.selfHit) {
      const self = Math.min(st[who].hp, side.selfDmg);
      st[who].hp -= self;
      entry.dmg = self;
    } else if (h.hit) {
      if (critRate > 0) {
        entry.critRoll = critRate >= 100 ? null : rng();
        entry.crit = critRate >= 100 || entry.critRoll <= critRate;
      }
      let dmg;
      // Coup de bouclier : les jetons comptent au moment du coup
      const atq = useArt ? f.A.art.atq - (f.A.art.tokenBonus ?? 0) + artTokenBonus({ jetonsBonus: f.A.art.jetonsBonus }, st.A.jetons) : side.atq;
      const defense = useArt ? f.A.art.defense : side.defense;
      const magicAttack = useArt ? f.A.art.magicAttack : side.magicAttack;
      if (side.eclipse) dmg = Math.max(1, Math.floor(st[other].hp / 2));
      else dmg = Math.max(1, (atq - defense) * (entry.crit ? 3 : 1)); // efficacité : déjà dans l'Atq (Pui × 3)
      const techA = side.stats?.stats?.tech ?? 0;
      const techT = target.stats?.stats?.tech ?? 0;
      const magT = target.stats?.stats?.mag ?? 0;
      // Létalité : la cible tombe à 0 PV (sauf boss)
      if (hasTrait(side.unit, "Létalité") && !hasKeyword(target.unit, "boss")) {
        entry.lethalRoll = rng();
        if (entry.lethalRoll <= Math.floor(techA / TRAIT_RULES.letalite.div)) { dmg = st[other].hp; entry.lethal = true; }
      }
      if (!entry.lethal) {
        // Pavois : au corps à corps, dégâts ÷ 2 et perte de tous les jetons Bouclier
        if (hasTrait(target.unit, "Pavois") && f.distance === 1) {
          entry.pavoisRoll = rng();
          if (entry.pavoisRoll <= techT + 2 * num(st[other].jetons.bouclier)) { dmg = Math.floor(dmg / 2); st[other].jetons.bouclier = 0; entry.pavois = true; }
        }
        // Muscles d'acier : −30 % de dégâts, seuil Tech + PV manquants / 2
        if (hasTrait(target.unit, "Muscles d'acier")) {
          entry.musclesRoll = rng();
          entry.musclesSeuil = techT + Math.floor(Math.max(0, target.pvMax - st[other].hp) / 2);
          if (entry.musclesRoll <= entry.musclesSeuil) { dmg = Math.round(dmg * (1 - TRAIT_RULES.muscles.reduction)); entry.muscles = true; }
        }
        // Cœur pur : dégâts magiques ÷ 2 (seuil Mag/2, ou Mag contre un tome de Ténèbres)
        if (magicAttack && hasTrait(target.unit, "Cœur pur")) {
          entry.coeurRoll = rng();
          if (entry.coeurRoll <= (w?.type === "tenebres" ? magT : Math.floor(magT / 2))) { dmg = Math.floor(dmg / 2); entry.coeurPur = true; }
        }
      }
      // Miracle (trait, ou effet de Miraculé posé par un Troubadour)
      if (dmg >= st[other].hp && (hasTrait(target.unit, "Miracle") || target.unit.miracle) && st[other].hp >= target.pvMax / 2) {
        dmg = st[other].hp - 1;
        entry.miracle = true;
      }
      // Requiem (équipé) : une fois par combat, le coup mortel laisse le porteur à REQUIEM.pv PV
      const requiem = dmg >= st[other].hp && target.requiem && !st[other].requiemUsed && !st[other].broken && st[other].dur > 0
        && !weaponRestriction(target.unit, target.weapon);
      if (requiem) {
        dmg = Math.max(0, st[other].hp - Math.min(REQUIEM.pv, st[other].hp));
        st[other].requiemUsed = true;
        entry.requiem = true;
      }
      dmg = Math.min(dmg, st[other].hp);
      const hpBefore = st[other].hp;
      st[other].hp -= dmg;
      st[other].dmgTaken += dmg;
      st[who].dmgDealt += dmg;
      st[who].hits += 1;
      entry.dmg = dmg;
      if (useArt) { st.A.artHit = true; st.A.artDmg = dmg; }
      if (side.drain && dmg > 0) {
        const heal = Math.min(dmg, side.pvMax - st[who].hp);
        st[who].hp += heal; entry.drain = heal;
      }
      // Sol : récupère les dégâts infligés
      if (dmg > 0 && hasTrait(side.unit, "Sol") && st[who].hp > 0) {
        entry.solRoll = rng();
        if (entry.solRoll <= techA) { const heal = Math.min(dmg, side.pvMax - st[who].hp); st[who].hp += heal; entry.sol = heal; }
      }
      // Second souffle : une fois par bataille, en passant sous 50 % des PV
      if (hasTrait(target.unit, "Second souffle") && !target.unit.secondSouffleUsed && !st[other].secondSouffle
        && st[other].hp > 0 && hpBefore >= target.pvMax / 2 && st[other].hp < target.pvMax / 2) {
        const heal = Math.min(TRAIT_RULES.secondSouffle.pv, target.pvMax - st[other].hp);
        st[other].hp += heal; st[other].secondSouffle = heal || -1; entry.secondSouffle = heal;
      }
      // Jetons
      if (hasTrait(target.unit, "Bouclier")) gain(other, "bouclier");
      if (side.stats.isMagic && dmg > 0 && hasTrait(side.unit, "Esprit")) gain(who, "esprit");
      if (hasTrait(side.unit, "Frénésie")) gain(who, "fureur");
      if (hasTrait(target.unit, "Frénésie")) gain(other, "fureur");
    } else {
      st[other].dodges += 1;
      if (hasTrait(f[other].unit, "Ailé") || hasTrait(f[other].unit, "Vent arrière")) gain(other, "aile");
    }
    // Durabilité
    if (w && w.special !== "infinie" && (h.hit || durOnMiss)) {
      // Un coup avec un art consomme la durabilité de l'art au total (5, Double taille 8)
      st[who].dur = Math.max(0, st[who].dur - (useArt ? (f.A.art.dur ?? ART_DUR_COST) : 1));
      if (st[who].dur <= 0 && !w.broken) { st[who].broken = true; entry.broke = w.name; }
    }
    entry.hpAfter = { A: st.A.hp, D: st.D.hp };
    log.push(entry);
    // Riposte du Requiem : aussitôt, à n'importe quelle distance, avec Pui × REQUIEM.pui, sans critique ; puis le combat reprend
    if (entry.requiem && st[other].hp > 0 && st[who].hp > 0) {
      const r = f[other];
      const rw = r.weapon;
      const rh = rollHit(r.hit, rng);
      const re = { who: other, attacker: r.unit.name, defender: side.unit.name, rate: r.hit, ...rh, crit: false, critRoll: null, dmg: 0, requiemStrike: true };
      if (rh.hit) {
        const atq = r.atq + (REQUIEM.pui - 1) * (rw?.pui ?? 0);
        const rdmg = Math.min(st[who].hp, Math.max(1, atq - r.defense));
        st[who].hp -= rdmg;
        st[who].dmgTaken += rdmg;
        st[other].dmgDealt += rdmg;
        st[other].hits += 1;
        re.dmg = rdmg;
      }
      if (rw && rw.special !== "infinie" && (rh.hit || durOnMiss)) {
        st[other].dur = Math.max(0, st[other].dur - 1);
        if (st[other].dur <= 0 && !rw.broken) { st[other].broken = true; re.broke = rw.name; }
      }
      re.hpAfter = { A: st.A.hp, D: st.D.hp };
      log.push(re);
    }
  }
  const outcome = (k) => {
    const unit = f[k].unit;
    if (st[k].hp > 0) return null;
    const limit = WOUND_LIMIT[unit.role] ?? WOUND_LIMIT.secondaire;
    const wounds = unit.wounds + 1;
    return { wounds, dead: wounds > limit };
  };
  // Interposition : après le combat, le Soldat qui a pris les coups perd tous ses jetons Bouclier
  if (f.interposition) st.D.jetons.bouclier = 0;
  return { log, state: st, fallen: { A: outcome("A"), D: outcome("D") } };
}

/* ================================================================== */
/*  Soutiens                                                           */
/* ================================================================== */

/** Multiplicateur d'un rang de soutien : C ×1, B ×1,5, A ×2, S ×2,5 (0 si la relation n'a pas encore de rang). */
export function supportMultiplier(rank) {
  return SUPPORT_MULTIPLIERS[String(rank ?? "").toUpperCase()] ?? 0;
}

/** Ordre d'un rang : 0 (possible), 1 (C) … 4 (S). */
export function supportRankIndex(rank) {
  return SUPPORT_RANKS.indexOf(String(rank ?? "").toUpperCase()) + 1;
}

/** Rang suivant (« » → C → B → A → S), ou null au rang S. */
export function nextSupportRank(rank) {
  return SUPPORT_RANKS[supportRankIndex(rank)] ?? null;
}

/** Profil de soutien : 5 points (+ bonus du MJ), 3 au plus par ligne. */
export function supportPoints(unit) {
  const sp = unit.support ?? { lines: {}, extra: 0 };
  const total = SUPPORT_PROFILE_POINTS + num(sp.extra);
  let used = 0;
  const over = [];
  for (const k of Object.keys(SUPPORT_LINES)) {
    const n = num(sp.lines?.[k]);
    used += n;
    if (n > SUPPORT_LINE_MAX) over.push(k);
  }
  return { total, used, left: total - used, over };
}

/** Points de chaque ligne du profil offert : profil de la fiche, +1 en Protection avec Soutien Protection (Troubadour). */
export function supportLines(unit) {
  const out = {};
  for (const k of Object.keys(SUPPORT_LINES)) out[k] = num(unit?.support?.lines?.[k]);
  if (unit?.traits && hasTrait(unit, "Soutien Protection")) out.pro += TRAIT_RULES.soutienProtection.points;
  return out;
}

/** Bonus qu'offre une unité à un partenaire pour un rang donné (valeurs exactes, demi-points compris). */
export function supportBonus(unit, rank) {
  const m = supportMultiplier(rank);
  const out = { esq: 0, prec: 0, crit: 0, atq: 0, def: 0, res: 0 };
  if (!m) return out;
  const lines = supportLines(unit);
  for (const [k, l] of Object.entries(SUPPORT_LINES)) {
    const n = lines[k];
    for (const st of l.stats) out[st] += n * l.par * m;
  }
  return out;
}

/** Arrondi au supérieur de chaque valeur d'un bonus. */
export function ceilBonus(b) {
  return Object.fromEntries(Object.entries(b).map(([k, v]) => [k, Math.ceil(v - 1e-9) || 0]));
}

/** Plafond du bonus de soutien reçu : { taux (Esq/Préc/Crit), stat (Atq/Déf/Rés), trait }. */
export function supportCaps(unit) {
  const c = SUPPORT_CAPS.find(x => !x.trait || hasTrait(unit, x.trait));
  return { taux: c.taux, stat: c.stat, trait: c.trait };
}

const STAT_FAMILY = Object.fromEntries(Object.values(SUPPORT_LINES).flatMap(l => l.stats.map(s => [s, l.famille])));

/**
 * Bonus reçu de tous les partenaires : somme des bonus exacts, arrondie au supérieur, puis plafonnée par les traits du receveur.
 * givers : [{ unit, rank }]. Retourne { bonus, raw, capped: [stats plafonnées], caps }.
 */
export function receivedSupport(unit, givers) {
  const raw = { esq: 0, prec: 0, crit: 0, atq: 0, def: 0, res: 0 };
  for (const g of givers) for (const [k, v] of Object.entries(supportBonus(g.unit, g.rank))) raw[k] += v;
  const caps = supportCaps(unit);
  const rounded = ceilBonus(raw);
  const bonus = {};
  const capped = [];
  for (const [k, v] of Object.entries(rounded)) {
    const cap = caps[STAT_FAMILY[k]];
    bonus[k] = Math.min(v, cap);
    if (v > cap) capped.push(k);
  }
  return { bonus, raw: rounded, capped, caps };
}

/** Texte court d'un bonus de soutien : « +6 Esq · +2 Déf/Rés » (valeurs arrondies au supérieur). */
export function supportBonusText(b) {
  b = ceilBonus(b);
  const parts = [];
  const add = (v, t) => { if (v) parts.push(`${v > 0 ? "+" : ""}${v} ${t}`); };
  add(b.esq, "Esq"); add(b.prec, "Préc"); add(b.crit, "Crit"); add(b.atq, "Atq");
  if (b.def && b.def === b.res) add(b.def, "Déf/Rés"); else { add(b.def, "Déf"); add(b.res, "Rés"); }
  return parts.length ? parts.join(" · ") : "aucun bonus";
}

/** Seuils des jauges (réglage du monde « Seuils des jauges de soutien », sinon valeurs par défaut). */
export function supportThresholds(setting = null) {
  if (setting) return setting;
  try {
    const v = globalThis.game?.settings?.get?.(MODULE_ID, "supportThresholds");
    if (v) return parseSupportThresholds(v);
  } catch { /* hors Foundry */ }
  return { ...SUPPORT_THRESHOLDS };
}

/** État de la jauge d'une relation : { rank, points, next, need, full, pct }. */
export function supportGauge(rank, points, thresholds = supportThresholds()) {
  const next = nextSupportRank(rank);
  const need = next ? num(thresholds[next], SUPPORT_THRESHOLDS[next]) : 0;
  const pts = Math.max(0, num(points));
  return { rank: rank || "", points: pts, next, need, full: !!next && pts >= need, pct: next ? Math.min(100, Math.round(100 * pts / Math.max(1, need))) : 100 };
}

/**
 * Fin de chapitre pour une relation : au plus un rang gagné si la jauge est pleine, le surplus est reporté.
 * Retourne { rank, points, up } (up = true si le rang a monté).
 */
export function supportRankUp(rank, points, { thresholds = supportThresholds(), blocked = false } = {}) {
  const g = supportGauge(rank, points, thresholds);
  if (!g.full || blocked) return { rank: g.rank, points: g.points, up: false };
  return { rank: g.next, points: g.points - g.need, up: true };
}

/**
 * Prix réel d'un trait selon la fiche : son prix, +2 PM par trait « Requis » absent, et le prix complet d'un trait « Remplace » absent.
 * Les surcoûts se cumulent en remontant la chaîne. lookup(nom) → { nom, prix, requis, remplace } ou null ; owned : noms des traits de la fiche.
 * Retourne { total, base, detail: [texte] }.
 */
export function traitPrice(trait, owned, lookup) {
  const has = new Set([...owned].map(n => String(n).trim().toLowerCase()));
  const detail = [];
  const extra = (t, seen) => {
    let add = 0;
    const key = String(t?.nom ?? t?.name ?? "").trim().toLowerCase();
    if (!t || seen.has(key)) return 0;
    seen = new Set(seen).add(key);
    if (t.requis && !has.has(t.requis.toLowerCase())) {
      add += TRAIT_REQUIRED_SURCHARGE;
      detail.push(`+${TRAIT_REQUIRED_SURCHARGE} PM : ${t.requis} requis`);
      add += extra(lookup(t.requis), seen);
    }
    if (t.remplace && !has.has(t.remplace.toLowerCase())) {
      const r = lookup(t.remplace);
      const price = num(r?.prix);
      add += price;
      detail.push(`+${price} PM : remplace ${t.remplace}`);
      add += extra(r, seen);
    }
    return add;
  };
  const base = num(trait.prix);
  const total = base + extra(trait, new Set());
  return { total, base, detail };
}

/** Rang de soutien le plus haut de l'unité (« » si aucun). */
export function bestSupportRank(unit) {
  const ranks = Object.values(unit.support?.partners ?? {});
  return ranks.reduce((best, r) => supportRankIndex(r) > supportRankIndex(best) ? r : best, "");
}

/** Valeurs de l'onglet Soutiens de la fiche. */
function supportSummary(unit) {
  const sp = supportPoints(unit);
  const caps = supportCaps(unit);
  const out = {
    sout_total: sp.total, sout_used: sp.used, sout_left: sp.left,
    sout_alerte: sp.left < 0 || sp.over.length
      ? `<span class="fe-alert">⚠ ${[sp.left < 0 ? `${-sp.left} point(s) en trop` : "", sp.over.length ? `plus de ${SUPPORT_LINE_MAX} points en ${sp.over.map(k => SUPPORT_LINES[k].court).join(", ")}` : ""].filter(Boolean).join(" · ")}</span>`
      : "<span class=\"fe-ok\">✓</span>",
    sout_cap_taux: caps.taux, sout_cap_stat: caps.stat, sout_cap_trait: caps.trait ?? ""
  };
  const lines = supportLines(unit);
  for (const [k, l] of Object.entries(SUPPORT_LINES)) {
    const n = lines[k];
    SUPPORT_RANKS.forEach((r) => { out[`sout_${k}_${r}`] = n ? `+${Math.ceil(n * l.par * SUPPORT_MULTIPLIERS[r] - 1e-9)}` : "—"; });
  }
  return out;
}

/** Résumé utilisé par la fiche (valeurs avec l'arme équipée, sans adversaire ni terrain). */
export function sheetSummary(unit) {
  const w = equippedWeapon(unit);
  const s = combatStats(unit, w, { terrain: "plaine" });
  return {
    ...s.stats,
    pv_max: s.pvMax,
    vit_att: s.vitAtt,
    atq: s.atq, prec: s.prec, esq: s.esq, crit: s.canCrit ? Math.max(0, s.crit) : 0,
    esq_crit: s.esqCrit,
    malus: woundMalus(unit),
    slots: traitSlots(unit.level),
    slots_used: unit.traits.filter(t => t.equipped).length,
    weapon: w ? w.label ?? w.name : "—",
    classe: unit.className || "—",
    ...Object.fromEntries(Object.keys(STAT_BASELINE).flatMap(k => [
      [`cls_${k}`, signedNum(unit.parts.classe[k])], [`tot_${k}`, unit.base[k]]
    ])),
    classe_1: unit.classes?.[1]?.nom ?? "—",
    classe_2: unit.classes?.[2]?.nom ?? "—",
    classe_3: unit.classes?.[3]?.nom ?? "—",
    deplacement: PROFILES[unit.profil] ?? unit.profil,
    mots_cles: unit.keywords.length ? unit.keywords.map(k => KEYWORDS.find(x => x.cle === k)?.nom ?? (k[0].toUpperCase() + k.slice(1))).join(" · ") : "—",
    ...(() => {
      // Les ennemis ont des stats fixées par le scénario : rien à attribuer, pas d'alerte.
      if (unit.role === "ennemi") return { pts_libres: "—", des_libres: "—", pm_restants: unit.pm, alerte: "<span class=\"fe-ok\">Ennemi : stats du scénario</span>", a_attribuer: "" };
      const a = allocation(unit);
      const parts = [];
      if (a.points > 0) parts.push(`${a.pointsText} pt${a.points > 1 ? "s" : ""} de stats`);
      if (a.des > 0) parts.push(`${a.des} dé${a.des > 1 ? "s" : ""}`);
      if (a.pm > 0) parts.push(`${a.pm} PM`);
      if (a.soutien > 0) parts.push(`${a.soutien} pt${a.soutien > 1 ? "s" : ""} de profil de soutien`);
      const alert = a.alerts.length ? `<span class="fe-alert">⚠ ${a.alerts.join(" · ")}</span>` : "";
      return {
        pts_libres: a.pointsText, des_libres: a.des, pm_restants: a.pm,
        alerte: a.alerts.length ? alert : "<span class=\"fe-ok\">✓ rien à signaler</span>",
        a_attribuer: (parts.length ? `À attribuer : <b>${parts.join(" · ")}</b>` : "") + (alert ? ` ${alert}` : "")
      };
    })(),
    ...supportSummary(unit),
    blessures_max: WOUND_LIMIT[unit.role] ?? WOUND_LIMIT.secondaire,
    portee: w ? weaponRange(unit, w).join("-") : "—"
  };
}

function freeDiceSetting() {
  try { const v = globalThis.game?.settings?.get?.(MODULE_ID, "freeDice"); if (Number.isFinite(Number(v)) && v !== undefined && v !== null) return Number(v); } catch (e) { /* réglage absent */ }
  return FREE_DICE;
}

const signedNum = (v) => (v > 0 ? `+${v}` : (v < 0 ? `−${-v}` : "0"));

/**
 * Ce qu'il reste à attribuer : points de stats libres, dés libres, PM.
 * Points dépensés = stats de base − (15 PV / 5 + modificateurs des classes + gains de niveau et boosters) ; 2 PV = 1 point.
 * Dés dépensés = dés − (1 par stat + dés des classes + dés achetés).
 */
export function allocation(unit) {
  const classes = unit.classList ?? [];
  const stats = Object.keys(STAT_BASELINE);
  let spent = 0;
  const perStat = {};
  for (const k of stats) {
    const extra = num(unit.parts?.perso?.[k], unit.base[k]) - STAT_BASELINE[k] - num(unit.boosts?.[k]);
    perStat[k] = extra;
    spent += k === "pv" ? extra / 2 : extra;
  }
  const classDice = classes.reduce((a, c) => a + (c.des?.length ?? 0), 0);
  const totalDice = stats.reduce((a, k) => a + num(unit.dice?.[k], 1), 0);
  const freeDiceUsed = totalDice - stats.length - classDice - num(unit.diceBought);
  const limit = maxDicePerStat(unit.level);
  const out = {
    points: FREE_POINTS - spent, des: freeDiceSetting() + (unit.role === "principal" ? LORD_BONUS.des : 0) - freeDiceUsed, pm: unit.pm, perStat,
    overDice: stats.filter(k => num(unit.dice?.[k], 1) > limit).map(k => k), limit, alerts: []
  };
  const fmt = (v) => Number.isInteger(v) ? String(v) : v.toFixed(1).replace(".", ",");
  if (out.points < 0) out.alerts.push(`${fmt(-out.points)} point(s) de stats en trop`);
  if (out.des < 0) out.alerts.push(`${-out.des} dé(s) en trop`);
  if (out.pm < 0) out.alerts.push(`PM négatifs (${out.pm})`);
  const sp = supportPoints(unit);
  out.soutien = sp.left;
  if (sp.left < 0) out.alerts.push(`${-sp.left} point(s) de soutien en trop`);
  if (sp.over.length) out.alerts.push(`plus de ${SUPPORT_LINE_MAX} points de soutien en ${sp.over.map(k => SUPPORT_LINES[k].court).join(", ")}`);
  if (out.overDice.length) out.alerts.push(`plus de ${limit}d6 en ${out.overDice.map(k => k.toUpperCase()).join(", ")}`);
  out.pointsText = fmt(out.points);
  return out;
}

/** Distance en cases (Manhattan, comme dans les tactical RPG). */
export function gridDistance(a, b) {
  return Math.abs(a.i - b.i) + Math.abs(a.j - b.j);
}
