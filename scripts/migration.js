/**
 * FE Tactique – migrations 0.20.0, 0.23.0, 0.24.0 et 0.24.3 des fiches existantes (partie pure, testable hors Foundry).
 * 0.20.0 : rang E supprimé (la lecture des fiches le convertit en D), Scribe → Prêtre, Prêtre avancé → Évêque, dés de classe,
 * Mouvement 4 des classes de base à pied, promotions et traits par défaut. Aucun dé n'est relancé pour les niveaux déjà passés.
 */
import { classItemData } from "./setup.js";
import { MODULE_ID, CLASSES, PROMOTED_CLASSES, STATS, TOMES, WEAPONS, propsOf } from "./config.js";
import { poolProps } from "./dice.js";
import { readUnit, effectiveStats } from "./engine.js";

/** Champs d'une classe remis à jour depuis le catalogue ; les modificateurs de stats de la fiche ne bougent pas. */
const CLASS_FIELDS = ["cl_mvt", "cl_promos", "cl_de1", "cl_de2", "cl_trait", "cl_mots", "cl_armes", "cl_rang"];

/** Nom d'une classe en 0.20.0. Le palier distingue l'ancien Prêtre (avancé) du nouveau (de base). */
export function renamedClass(name, palier = 1) {
  const n = String(name ?? "").trim();
  if (n === "Scribe") return "Prêtre";
  if (n === "Prêtre" && Number(palier) >= 2) return "Évêque";
  return n;
}

const diceOf = (p) => [p.cl_de1, p.cl_de2].map(d => String(d ?? "aucun")).filter(d => d && d !== "aucun");

/**
 * Objet Classe d'avant 0.20.0 → { name, system (champs changés), dice (écart de dés par stat), mvt (écart) }, ou null si rien ne change.
 * Une classe inventée par le MJ (absente du catalogue) n'est pas touchée.
 */
export function classMigration(name, props) {
  const to = renamedClass(name, props?.cl_palier);
  if (!CLASSES[to] && !PROMOTED_CLASSES[to]) return null;
  const next = propsOf(classItemData(to));
  const system = Object.fromEntries(CLASS_FIELDS.filter(k => k in next && String(props?.[k] ?? "") !== String(next[k])).map(k => [k, next[k]]));
  if (to === String(name).trim() && !Object.keys(system).length) return null;
  const dice = {};
  for (const d of diceOf(next)) dice[d] = (dice[d] ?? 0) + 1;
  for (const d of diceOf(props ?? {})) dice[d] = (dice[d] ?? 0) - 1;
  return { name: to, system, dice: Object.fromEntries(Object.entries(dice).filter(([, v]) => v)), mvt: "cl_mvt" in system ? Number(next.cl_mvt) - Number(props?.cl_mvt ?? next.cl_mvt) : 0 };
}

/**
 * Fiche d'unité : { items: [{ _id, name, system }], actor: { champ: valeur } }.
 * classes : [{ id, name, props }]. Les dés des trois classes et le Mouvement de la classe la plus haute suivent le catalogue.
 */
export function unitMigration(props, classes = []) {
  const items = [], actor = {};
  const top = [...classes].sort((a, b) => Number(b.props?.cl_palier ?? 1) - Number(a.props?.cl_palier ?? 1))[0];
  for (const c of classes) {
    const m = classMigration(c.name, c.props);
    if (!m) continue;
    items.push({ _id: c.id, name: m.name, system: m.system });
    for (const [stat, n] of Object.entries(m.dice)) actor[`des_${stat}`] = Math.max(1, (actor[`des_${stat}`] ?? Number(props?.[`des_${stat}`] ?? 1)) + n);
    if (c === top && m.mvt) actor.base_mvt = Math.max(0, Number(props?.base_mvt ?? 4) + m.mvt);
  }
  const classe = renamedClass(props?.classe, top ? top.props?.cl_palier : props?.palier);
  if (props?.classe && classe !== String(props.classe).trim()) actor.classe = classe;
  return items.length || Object.keys(actor).length ? { items, actor } : null;
}

/* ------------------------------------------------------------------ */
/*  0.23.0 : dés du d10 au d4                                          */
/* ------------------------------------------------------------------ */

/** Avant la 0.23.0 : un dé acheté coûtait 3 PM, un 6 de PV donnait +3, les PV de départ étaient de 15. */
const OLD = { diePrice: 3, hpPerHit: 3, baseHp: 15, newBaseHp: 20 };
const DICE_FIELDS = ["cl_de1", "cl_de2", ...STATS.map(s => `cl_mod_${s}`)];
const num = (v, d = 0) => { const x = Number(v ?? d); return Number.isFinite(x) ? x : d; };

/** Objet Classe du catalogue → champs à changer (bonus et deux d10), ou null. Une classe inventée par le MJ n'est pas touchée. */
export function classDiceMigration(name, props) {
  const nom = String(name ?? "").trim();
  if (!CLASSES[nom] && !PROMOTED_CLASSES[nom]) return null;
  const next = propsOf(classItemData(nom));
  const system = Object.fromEntries(DICE_FIELDS.filter(k => String(props?.[k] ?? "") !== String(next[k])).map(k => [k, next[k]]));
  return Object.keys(system).length ? system : null;
}

/**
 * Fiche d'un personnage → { items: [{ _id, system }], actor: { champ: valeur }, refund }, ou null si elle ne se convertit pas.
 * Les ennemis gardent leurs stats (fixées par le scénario), et les invocations ou décors n'ont pas de classe.
 * Base : 20 PV au lieu de 15. Gains de niveau : gardés, sauf les PV, divisés par 3 comme ce que donne un dé réussi.
 * Dés : 1d10 par stat et les 2d10 de chaque classe ; les crans libres sont à placer ; les dés achetés sont remboursés en PM.
 * classes : [{ id, name, props }] ; flags : { diceBought, boosts } de la fiche.
 */
export function unitDiceMigration(props, classes = [], flags = {}) {
  if (props?.role === "ennemi") return null;
  const virtual = !classes.length && CLASSES[String(props?.classe ?? "").trim()];
  if (!classes.length && !virtual) return null;
  const items = [], pools = Object.fromEntries(STATS.map(s => [s, 1]));
  let classHp = virtual ? virtual.pv - OLD.newBaseHp : 0; // PV venant des classes, après conversion
  let oldClassHp = virtual ? classHp : 0;
  for (const c of classes) {
    const system = classDiceMigration(c.name, c.props);
    if (system) items.push({ _id: c.id, system });
    const after = { ...c.props, ...system };
    for (const d of diceOf(after)) if (d in pools) pools[d] += 1;
    classHp += num(after.cl_mod_pv); oldClassHp += num(c.props?.cl_mod_pv);
  }
  if (virtual) for (const d of virtual.des) pools[d] += 1;
  const boost = num(flags.boosts?.pv); // booster de PV : compté dans les niveaux, gardé entier
  const oldGain = num(props?.niv_pv), gain = boost + Math.round((oldGain - boost) / OLD.hpPerHit);
  const base = num(props?.base_pv, OLD.baseHp) + OLD.newBaseHp - OLD.baseHp;
  const actor = { base_pv: base, niv_pv: gain };
  const hpDelta = (base + classHp + gain) - (num(props?.base_pv, OLD.baseHp) + oldClassHp + oldGain);
  const hp = num(props?.pv);
  if (hp > 0) actor.pv = Math.max(1, hp + hpDelta);
  for (const s of STATS) Object.assign(actor, poolProps(s, Array(pools[s]).fill(10)));
  const refund = Math.max(0, num(flags.diceBought)) * OLD.diePrice;
  if (refund) actor.pm = num(props?.pm) + refund;
  return { items, actor, refund };
}

/* ------------------------------------------------------------------ */
/*  0.24.0 : +2 Puissance sur toutes les armes                         */
/* ------------------------------------------------------------------ */

const PUI_GAIN = 2;

/**
 * Arme ou tome du catalogue resté à son ancienne Puissance → { pui }, ou null. Sans effet sur une arme déjà à jour, une Puissance
 * réglée à la main, une arme inventée par le MJ, ni sur Luna, Dôme et Éclipse, qui restent à 0.
 */
export function weaponPowerMigration(name, props) {
  const nom = String(name ?? "").trim();
  const w = [...WEAPONS, ...TOMES].find(x => x.nom === nom);
  return w?.pui && num(props?.pui, NaN) === w.pui - PUI_GAIN ? { pui: w.pui } : null;
}

/**
 * 0.24.3 : PV d'un ennemi généré resté à la valeur coupée à sa création (le maximum qu'il avait sans ses objets), ou null.
 * Comparer à cette valeur exacte évite de soigner un ennemi blessé.
 */
export function generatedHpFix(actor) {
  if (!actor?.flags?.[MODULE_ID]?.generated) return null;
  const pv = Number(propsOf(actor)?.pv), max = effectiveStats(readUnit(actor)).pvMax;
  const cut = effectiveStats(readUnit({ type: actor.type, system: actor.system, flags: actor.flags, items: [] })).pvMax;
  return pv < max && pv === cut ? max : null;
}
