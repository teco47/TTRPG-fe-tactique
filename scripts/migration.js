/**
 * FE Tactique – migration 0.20.0 des fiches existantes (partie pure, testable hors Foundry).
 * Rang E supprimé (la lecture des fiches le convertit en D), Scribe → Prêtre, Prêtre avancé → Évêque, 3 dés de classe,
 * Mouvement 4 des classes de base à pied, promotions et traits par défaut. Aucun dé n'est relancé pour les niveaux déjà passés.
 */
import { classItemData } from "./setup.js";
import { CLASSES, PROMOTED_CLASSES, propsOf } from "./config.js";

/** Champs d'une classe remis à jour depuis le catalogue ; les modificateurs de stats de la fiche ne bougent pas. */
const CLASS_FIELDS = ["cl_mvt", "cl_promos", "cl_de1", "cl_de2", "cl_de3", "cl_trait", "cl_mots", "cl_armes", "cl_rang"];

/** Nom d'une classe en 0.20.0. Le palier distingue l'ancien Prêtre (avancé) du nouveau (de base). */
export function renamedClass(name, palier = 1) {
  const n = String(name ?? "").trim();
  if (n === "Scribe") return "Prêtre";
  if (n === "Prêtre" && Number(palier) >= 2) return "Évêque";
  return n;
}

const diceOf = (p) => [p.cl_de1, p.cl_de2, p.cl_de3].map(d => String(d ?? "aucun")).filter(d => d && d !== "aucun");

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
