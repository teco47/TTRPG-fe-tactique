/**
 * FE Tactique – bonus et malus dégressifs (0.20.0), d'après Fire Emblem Fates.
 * Chaque stat d'une unité porte au plus un modificateur dégressif : dans le même sens on garde le plus fort, en sens contraire
 * le nouveau remplace l'ancien. Il revient vers 0 au début de chaque phase de l'unité : de 1 pour les stats, de 5 pour la
 * Précision, l'Esquive et le Critique. Auras, postures, bonus de combat, Mouvement et états ne sont pas concernés.
 * Un effet actif par stat : flags { bonus: { stat: valeur }, degressif: stat }. La pose passe par l'op « degressif » de socket.js,
 * qui lit l'état au moment où elle s'exécute (deux malus du même combat se combinent donc correctement).
 */
import { MODULE_ID, STATUS } from "./config.js";

const RATES = ["prec", "esq", "crit"];
const LABELS = { for: "For", mag: "Mag", def: "Déf", res: "Rés", tech: "Tech", vit: "Vit", atq: "Atq", prec: "Préc", esq: "Esq", crit: "Crit" };

/** Pur : cette stat peut-elle porter un modificateur dégressif ? (le Mouvement et les états ont une durée fixe) */
export const isDecaying = (stat) => stat in LABELS;

/** Pur : modificateur gardé quand value arrive sur current (même sens : le plus fort ; sens contraire : le nouveau). */
export function mergeDecaying(current, value) {
  const c = Number(current) || 0, v = Number(value) || 0;
  if (!v) return c;
  if (!c || Math.sign(c) !== Math.sign(v)) return v;
  return Math.abs(v) > Math.abs(c) ? v : c;
}

/** Pur : modificateur au début de la phase suivante de l'unité. */
export function decay(stat, value) {
  const v = Number(value) || 0, step = RATES.includes(stat) ? 5 : 1;
  return Math.sign(v) * Math.max(0, Math.abs(v) - step) || 0;
}

/** Texte court : « −3 Déf, +5 Rés ». */
export function decayingText(bonus) {
  return Object.entries(bonus ?? {}).filter(([, v]) => Number(v)).map(([k, v]) => `${v > 0 ? "+" : "−"}${Math.abs(v)} ${LABELS[k] ?? (k === "mvt" ? "Mvt" : k)}`).join(", ");
}

/** Opération à donner à applyOperations. */
export const decayingOp = (actor, bonus, source = "") => ({ op: "degressif", uuid: actor.uuid, bonus, source });

const decayingEffects = (actor, stat) => [...(actor?.effects ?? [])].filter(e => e.flags?.[MODULE_ID]?.degressif === stat);

export function decayingEffectData(stat, value, source = "") {
  const s = value < 0 ? STATUS.malus : STATUS.bonus;
  return {
    name: `${source ? `${source} : ` : ""}${decayingText({ [stat]: value })}`, img: s.img, statuses: [s.id],
    description: `Dégressif : revient de ${RATES.includes(stat) ? 5 : 1} vers 0 au début de chaque phase de l'unité.`,
    flags: { [MODULE_ID]: { bonus: { [stat]: value }, degressif: stat, source } }
  };
}

/** Pose un bonus ou malus dégressif (MJ ou propriétaire). */
export async function applyDecaying(actor, bonus, source = "") {
  for (const [stat, value] of Object.entries(bonus ?? {})) {
    if (!isDecaying(stat) || !Number(value)) continue;
    const old = decayingEffects(actor, stat);
    const current = Number(old[0]?.flags?.[MODULE_ID]?.bonus?.[stat]) || 0;
    const next = mergeDecaying(current, value);
    if (old.length && next === current) continue;
    for (const e of old) await e.delete();
    await actor.createEmbeddedDocuments("ActiveEffect", [decayingEffectData(stat, next, source)]);
  }
}

/** Début de la phase de l'unité : chaque modificateur dégressif revient d'un cran vers 0. */
export async function decayAll(actor) {
  for (const e of [...(actor?.effects ?? [])]) {
    const fl = e.flags?.[MODULE_ID];
    if (!fl?.degressif) continue;
    const stat = fl.degressif, v = decay(stat, fl.bonus?.[stat]);
    if (!v) await e.delete();
    else await e.update({ name: decayingEffectData(stat, v, fl.source).name, [`flags.${MODULE_ID}.bonus.${stat}`]: v });
  }
}
