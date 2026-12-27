/**
 * FE Tactique – parcours de classes (base › avancée › élite) d'une unité créée d'un coup, sans passer par les promotions.
 * Pur : mêmes règles que classes.js (chaque classe garde son emplacement et ajoute ses stats, ses dés et ses traits).
 */
import { CLASSES, ADVANCED_CLASSES, PROMOTED_CLASSES, CLASS_TIER, PROMOTION, STATS, TRAITS, WEAPON_TYPES } from "./config.js";

export const PATH_SEPARATOR = " › ";
export const pathLabel = (path) => path.join(PATH_SEPARATOR);

const splitTraits = (text) => String(text ?? "").split(/[,;]+/).map(x => x.trim()).filter(Boolean);

/** Niveau minimum d'une classe : 1, 10 (avancée) ou 20 (élite). */
export const classMinLevel = (nom) => PROMOTION[CLASS_TIER[nom]]?.niveau ?? 1;

/** Tous les parcours qui mènent à une classe : [["Soldat", "Chevalier", "Général"], …]. */
export function classPaths(nom) {
  if (CLASSES[nom]) return [[nom]];
  return (PROMOTED_CLASSES[nom]?.de ?? []).flatMap(from => classPaths(from).map(p => [...p, nom]));
}

/** Vrai si la classe attaque surtout avec la Magie. */
function leansMagic(nom) {
  const s = CLASSES[nom] ?? PROMOTED_CLASSES[nom].mods;
  return s.mag > s.for;
}

/** Classe précédente la plus naturelle quand la cohérence ne suffit pas à trancher (arme emblématique de la classe). */
const PREFERRED_FROM = { "Guerrier": "Brute", "Archer monté": "Archer", "Ravageur": "Berserker" };

/** Cohérence d'un parcours : armes gardées d'une classe à l'autre, et même stat d'attaque que la classe finale. */
function pathScore(path) {
  const arms = path.map(n => (CLASSES[n] ?? PROMOTED_CLASSES[n]).armes);
  let score = 0;
  for (let i = 1; i < path.length; i++) if (arms[i].some(t => arms[i - 1].includes(t))) score += 1;
  if (path.length > 1 && PREFERRED_FROM[path.at(-1)] === path.at(-2)) score += 10;
  for (const n of path) if (leansMagic(n) === leansMagic(path.at(-1))) score += 1;
  return score;
}

/** Parcours conseillé d'une classe : le plus cohérent, sinon le premier. */
export function defaultPath(nom) {
  const paths = classPaths(nom);
  if (!paths.length) throw new Error(`Classe inconnue : ${nom}`);
  return paths.reduce((best, p) => (pathScore(p) > pathScore(best) ? p : best));
}

/** Parcours demandé (texte « Soldat › Chevalier › Général » ou tableau) s'il mène à la classe, sinon le parcours conseillé. */
export function resolvePath(nom, parcours = "") {
  const wanted = Array.isArray(parcours) ? pathLabel(parcours) : String(parcours ?? "");
  return classPaths(nom).find(p => pathLabel(p) === wanted) ?? defaultPath(nom);
}

/** Traits par défaut du parcours ; un trait qui en remplace un autre (Canto → Canto inférieur) le retire. */
function pathTraits(path) {
  let out = [];
  for (const n of path) {
    for (const nom of CLASSES[n] ? splitTraits(CLASSES[n].traitDefaut) : PROMOTED_CLASSES[n].traitsDefaut) {
      const gone = [];
      for (let r = TRAITS.find(t => t.nom === nom)?.remplace; r && !gone.includes(r); r = TRAITS.find(t => t.nom === r)?.remplace) gone.push(r);
      out = [...out.filter(t => t !== nom && !gone.includes(t)), nom];
    }
  }
  return out;
}

/**
 * Classe complète au bout d'un parcours, au même format que CLASSES : stats et dés cumulés, armes et Mouvement de la
 * dernière classe. desClasse : dés de la dernière classe seule ; traits : traits par défaut de tout le parcours.
 */
export function lineClass(path) {
  const [base, ...promos] = path, nom = path.at(-1);
  const last = CLASSES[nom] ?? PROMOTED_CLASSES[nom];
  const stats = Object.fromEntries(STATS.map(s => [s, CLASSES[base][s] + promos.reduce((a, n) => a + PROMOTED_CLASSES[n].mods[s], 0)]));
  return {
    ...stats, nom, path, palier: CLASS_TIER[nom],
    des: [...CLASSES[base].des, ...promos.flatMap(n => PROMOTED_CLASSES[n].des)], desClasse: last.des,
    armes: last.armes, mvt: last.mvt, motsCles: last.motsCles ?? [], traits: pathTraits(path),
    // Équipement de départ : celui de la base si la dernière classe le manie, sinon celui de sa première arme
    depart: last.armes.includes(CLASSES[base].armes[0]) ? CLASSES[base].depart : Object.values(CLASSES).find(c => c.armes[0] === last.armes[0]).depart
  };
}

/** Portion du parcours déjà acquise au niveau donné (la base, puis l'avancée au 10, l'élite au 20). */
export const pathAtLevel = (path, level) => path.filter((n, i) => i === 0 || level >= classMinLevel(n));

/**
 * Type d'arme principal de la dernière classe : celui de sa meilleure stat d'attaque, puis celui que le parcours a le plus manié.
 * Un sceptre n'est choisi que si la classe n'a rien d'autre.
 */
export function mainWeaponType(path, stats = lineClass(path)) {
  const armes = lineClass(path).armes;
  const attack = armes.filter(t => t !== "sceptre");
  if (!attack.length) return armes[0] ?? null;
  const stat = (t) => (WEAPON_TYPES[t].magic ? stats.mag : stats.for);
  const used = (t) => path.filter(n => (CLASSES[n] ?? PROMOTED_CLASSES[n]).armes.includes(t)).length;
  return attack.reduce((best, t) => (stat(t) - stat(best) || used(t) - used(best)) > 0 ? t : best);
}

/** Classes par palier : { 1: [...], 2: [...], 3: [...] }. */
export const CLASSES_BY_TIER = {
  1: Object.keys(CLASSES), 2: Object.keys(ADVANCED_CLASSES),
  3: Object.keys(PROMOTED_CLASSES).filter(n => CLASS_TIER[n] === 3)
};
