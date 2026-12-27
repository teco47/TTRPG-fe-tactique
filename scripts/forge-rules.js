/**
 * FE Tactique – règles de la forge (document « Intermède et tests hors combat », 21/12/2026).
 * Réparation, améliorations +1 à +4 et armes brisées. Tout est pur : l'interface est dans shop.js.
 */
import { RANKS, STARTER_ITEMS, WEAPON_TYPES } from "./config.js";

export const FORGE_MAX = 4;
const steps = (key, unit) => [1, 2, 3, 4].map(n => ({ pui: n + 1, ...(n > 1 ? { [key]: (n - 1) * unit } : {}) }));
/** Bonus total de chaque niveau de forge, par type d'arme. */
export const FORGE_BONUS = {
  epee: steps("crit", 5), lance: steps("prec", 5), hache: steps("poids", -1),
  arc: [{ pui: 2 }, { pui: 3, prec: 5 }, { pui: 4, prec: 10 }, { pui: 5, prec: 10, portee: 1 }],
  sceptre: [{ soin: 2 }, { soin: 4, pro: 1 }, { soin: 6, pro: 2 }, { soin: 8, pro: 3 }]
};
Object.assign(FORGE_BONUS, { lumiere: FORGE_BONUS.epee, anima: FORGE_BONUS.lance, tenebres: FORGE_BONUS.hache });

const LABELS = { pui: "Pui", prec: "Préc", crit: "Crit", poids: "Poids", portee: "portée", soin: "PV", pro: "Prot." };
/** « +3 Pui, +5 Crit ». */
export const forgeText = (type, n) => Object.entries(FORGE_BONUS[type]?.[n - 1] ?? {}).map(([k, v]) => `${v > 0 ? "+" : "−"}${Math.abs(v)} ${LABELS[k]}`).join(", ");

/** Arme brisée : Pui ÷ 2, ces malus, plus d'art, d'effet spécial ni de bonus de forge. */
export const BROKEN = { prec: -25, crit: -5 };
/** Sceptres détruits quand leur durabilité tombe à 0. */
export const DESTROYED_STAVES = ["silence", "sommeil", "folie", "secours", "teleporte"];
/** Sceptres qui servent encore une fois brisés (soins ÷ 2). */
export const BROKEN_HEAL = ["soin", "recouvrement", "halo"];

/** Applique la forge et l'usure à une arme lue (modifiée sur place). name reste le nom de l'objet, label ajoute « +2 ». */
export function applyForge(w, forge = 0) {
  w.forge = Math.min(FORGE_MAX, Math.max(0, Math.floor(Number(forge) || 0)));
  w.label = w.forge ? `${w.name} +${w.forge}` : w.name;
  w.broken = w.durMax > 0 && w.dur <= 0;
  if (w.broken) {
    Object.assign(w, {
      pui: Math.floor(w.pui / 2), prec: w.prec + BROKEN.prec, crit: w.crit + BROKEN.crit, efficace: "",
      special: w.special === "dome" ? "dome" : "aucun", // un Dôme brisé n'attaque pas pour autant
      sansRiposte: false, bonusEsq: 0, bonusDef: 0, bonusRes: 0, malusStat: "aucun", malusVal: 0
    });
    return w;
  }
  const b = FORGE_BONUS[w.type]?.[w.forge - 1];
  if (!b) return w;
  w.pui += b.pui ?? 0; w.prec += b.prec ?? 0; w.crit += b.crit ?? 0;
  w.poids = b.poids ? Math.max(Math.min(0, w.poids), w.poids + b.poids) : w.poids;
  w.porMax += b.portee ?? 0;
  if (w.cat === "sceptre") { w.soin += w.soin > 0 ? b.soin ?? 0 : 0; w.bonusDef += b.pro ?? 0; w.bonusRes += b.pro ?? 0; }
  return w;
}

const STONES = { epee: "Rougalith", lumiere: "Rougalith", lance: "Azuline", tenebres: "Azuline", hache: "Jadeïth", anima: "Jadeïth", arc: "Ivoryline", sceptre: "Ivoryline" };
export const FORGE_MATERIALS = {
  "Pierre d'affûtage": "Épée, lance, hache, arc", "Parchemin": "Tomes et sceptres",
  "Rougalith": "Épée, Lumière", "Azuline": "Lance, Ténèbres", "Jadeïth": "Hache, Anima", "Ivoryline": "Arc, sceptre"
};
const kitOf = (type) => (type === "sceptre" || WEAPON_TYPES[type]?.magic ? "Parchemin" : "Pierre d'affûtage");
/** Équipement de départ = 1, D = 2 … S = 6 ; une arme personnelle compte comme un rang S. */
const weight = (w) => (STARTER_ITEMS.includes(w.name) ? 1 : (RANKS.includes(w.rang) ? RANKS.indexOf(w.rang) : RANKS.length - 1) + 2);

/** Coût d'un travail : { or, mats: { nom: quantité } }. kind : reparer | forger (niveau suivant). */
export function workCost(w, kind) {
  const n = kind === "forger" ? w.forge + 1 : Math.max(1, w.forge), q = weight(w) * n;
  return { or: 100 * q, mats: { [kitOf(w.type)]: q, ...(kind === "forger" ? { [STONES[w.type]]: q } : {}) } };
}

/** Ce qui empêche un travail, ou null. stock : nom → quantité au convoi. */
export function workProblem(w, kind, { or, stock }) {
  if (w.broken && DESTROYED_STAVES.includes(w.effetCle) && w.cat === "sceptre") return "Ce sceptre est détruit : il ne se répare pas.";
  if (kind === "forger" && w.forge >= FORGE_MAX) return "Quatre forges, c'est le maximum.";
  if (kind === "reparer" && w.dur >= w.durMax) return "Déjà en parfait état.";
  const c = workCost(w, kind);
  const miss = Object.entries(c.mats).filter(([n, q]) => stock(n) < q).map(([n, q]) => `${q - stock(n)} × ${n}`);
  if (miss.length) return `Il manque ${miss.join(" et ")}.`;
  if (or < c.or) return "Pas assez d'or au convoi.";
  return null;
}
