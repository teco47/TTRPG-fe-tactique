/**
 * FE Tactique – dés de stat (0.23.0) : chaque dé va du d10 au d4 et réussit sur sa plus haute face.
 * Partie pure, sans dépendance à Foundry (testée hors ligne).
 *
 * Sur la fiche : des_<stat> = nombre de dés de la stat ; d8_<stat>, d6_<stat>, d4_<stat> = ceux qui sont déjà réduits.
 * Le reste est en d10. Dans le code, une réserve est un tableau de tailles, du meilleur dé au moins bon : [6, 10].
 */

/** Tailles, du dé de départ au meilleur. */
export const DIE_SIZES = [10, 8, 6, 4];
/** Crans pour réduire un dé de cette taille à la suivante : d10→d8 1, d8→d6 2, d6→d4 3. */
export const STEP_CRANS = { 10: 1, 8: 2, 6: 3 };
/** Ce que donne un dé réussi, PV compris. */
export const DIE_GAIN = 1;

const int = (v, d = 0) => { const n = Math.floor(Number(v ?? d)); return Number.isFinite(n) ? n : d; };
const sorted = (sizes) => [...sizes].sort((a, b) => a - b);

/** Taille suivante (null : déjà au d4). */
export const nextSize = (size) => DIE_SIZES[DIE_SIZES.indexOf(size) + 1] ?? null;
/** Crans dépensés dans un dé de cette taille : 0, 1, 3 ou 6. */
export const cransOfDie = (size) => DIE_SIZES.slice(0, Math.max(0, DIE_SIZES.indexOf(size))).reduce((a, s) => a + STEP_CRANS[s], 0);
export const cransOf = (sizes) => (sizes ?? []).reduce((a, s) => a + cransOfDie(s), 0);

/** Réserve d'une stat lue sur la fiche. Plus de dés réduits que de dés : les moins bons sont ignorés. */
export function readPool(props, stat) {
  const total = Math.max(0, int(props?.[`des_${stat}`], 1));
  const small = [4, 6, 8].flatMap(s => Array(Math.max(0, int(props?.[`d${s}_${stat}`]))).fill(s)).slice(0, total);
  return [...small, ...Array(total - small.length).fill(10)];
}

/** Champs de la fiche pour cette réserve. */
export function poolProps(stat, sizes) {
  const n = (s) => sizes.filter(x => x === s).length;
  return { [`des_${stat}`]: sizes.length, [`d8_${stat}`]: n(8), [`d6_${stat}`]: n(6), [`d4_${stat}`]: n(4) };
}

/** Réduit d'une taille un dé de la réserve (sans effet s'il n'y en a pas de cette taille, ou s'il est au d4). */
export function improvePool(sizes, size) {
  const i = sizes.indexOf(size), to = nextSize(size);
  return i < 0 || !to ? [...sizes] : sorted(sizes.map((s, k) => (k === i ? to : s)));
}

/** Ajoute n d10, ou enlève les n moins bons dés si n est négatif. */
export function resizePool(sizes, n) {
  const s = sorted(sizes);
  return n >= 0 ? [...s, ...Array(n).fill(10)] : s.slice(0, Math.max(0, s.length + n));
}

/** « d6 + 2d10 » */
export function poolText(sizes) {
  return [4, 6, 8, 10].map(s => [sizes.filter(x => x === s).length, s]).filter(([n]) => n).map(([n, s]) => `${n > 1 ? n : ""}d${s}`).join(" + ") || "aucun dé";
}

/** Un dé réussit sur sa plus haute face. */
export const isHit = (die) => die.v === die.s;
/** Formule de Foundry : « 1d6 + 2d10 ». */
export const poolFormula = (sizes) => [4, 6, 8, 10].map(s => [sizes.filter(x => x === s).length, s]).filter(([n]) => n).map(([n, s]) => `${n}d${s}`).join(" + ");
/** Résultats d'un Roll de poolFormula : [{ v: valeur, s: taille }]. */
export const rollFaces = (roll, sizes = []) => roll.dice.flatMap(d => d.results.map(x => ({ v: x.result, s: d.faces ?? sizes[0] })));

/** Chance qu'aucun dé ne réussisse, toutes réserves réunies ({ stat: tailles }). */
export const emptyChance = (pools) => Object.values(pools).flat().reduce((a, s) => a * (1 - 1 / s), 1);
/** Gain moyen de chaque stat par niveau, relance d'un tirage vide comprise. */
export function meanGains(pools) {
  const again = 1 + emptyChance(pools);
  return Object.fromEntries(Object.entries(pools).map(([k, sizes]) => [k, sizes.reduce((a, s) => a + 1 / s, 0) * DIE_GAIN * again]));
}

/** Tire toutes les réserves avec rng, une seconde fois si aucun dé ne réussit. Renvoie { stat: [{ v, s }] }. */
export function drawPools(pools, rng = Math.random) {
  const draw = () => Object.fromEntries(Object.entries(pools).map(([k, sizes]) => [k, sizes.map(s => ({ v: Math.floor(rng() * s) + 1, s }))]));
  const first = draw();
  return Object.values(first).flat().some(isHit) ? first : draw();
}

/** Place n crans dans les stats données, toujours sur l'amélioration la moins chère, à tour de rôle. */
export function spendCrans(pools, stats, n) {
  const out = Object.fromEntries(Object.entries(pools).map(([k, s]) => [k, [...s]]));
  let left = n;
  for (;;) {
    const best = stats.flatMap(k => out[k].filter(nextSize).map(size => ({ k, size, cost: STEP_CRANS[size] }))).sort((a, b) => a.cost - b.cost || cransOf(out[a.k]) - cransOf(out[b.k]))[0];
    if (!best || best.cost > left) return out;
    out[best.k] = improvePool(out[best.k], best.size);
    left -= best.cost;
  }
}
