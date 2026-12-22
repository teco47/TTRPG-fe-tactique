/**
 * FE Tactique – Spectre du Shaman (0.17.0).
 * Action du menu : 10 jetons Esprit, un Spectre apparaît sur une case adjacente libre. Ses stats sont calculées à
 * l'invocation (spectreStats) ; il vole (Mvt 5), manie la Griffe spectrale (rang D, durabilité infinie) et l'art
 * Tranche esprit. Il ne gagne pas d'EXP, il joue avec le camp du Shaman à partir de sa prochaine phase.
 * Il disparaît s'il tombe, quand son Shaman tombe (tous ses Spectres) et à la fin de la bataille.
 * La création et la suppression passent par le MJ (op « spectre » de socket.js).
 */
import { MODULE_ID, TRAITS, TRAIT_RULES, WEAPON_TYPES, spectreStats, propsOf, propPath } from "./config.js";
import { readUnit, effectiveStats, hasTrait } from "./engine.js";
import { applyOperations } from "./socket.js";

const esc = (s) => foundry.utils.escapeHTML?.(String(s ?? "")) ?? String(s ?? "");
const FOLDER = "Spectres";

/** Pur : drapeau Spectre d'un acteur (ou de l'acteur d'un jeton), sinon null. */
export function spectreFlag(doc) {
  const a = doc?.actor ?? doc;
  return a?.flags?.[MODULE_ID]?.spectre ?? null;
}
export const isSpectre = (doc) => !!spectreFlag(doc);

/**
 * Pur : données de fiche d'un Spectre (props du système) pour un Shaman de ce niveau, avec ces stats d'invocation.
 * Toutes les stats sont en « base » (pas de classe), PV pleins, rang D en Griffe, mot-clé Volant, aucun PM.
 */
export function spectreProps(stats, level = 1) {
  const props = {
    classe: "Spectre", niveau: Math.max(1, Number(level) || 1), exp: 0, pm: 0, role: "neutre", palier: "1", tags: TRAIT_RULES.spectre.mots,
    pv: stats.pv, blessures: 0, jet_bouclier: 0, jet_aile: 0, jet_esprit: 0, jet_fureur: 0,
    bon_prec: 0, bon_esq: 0, bon_crit: 0, bon_atq: 0, bon_def: 0, base_mvt: stats.mvt
  };
  for (const k of ["pv", "for", "mag", "def", "res", "tech", "vit"]) Object.assign(props, { [`base_${k}`]: stats[k], [`niv_${k}`]: 0, [`des_${k}`]: 1 });
  for (const t of Object.keys(WEAPON_TYPES)) props[`rang_${t}`] = t === "griffe" ? TRAIT_RULES.spectre.rang : "E";
  return props;
}

/** Stats du Spectre que ce Shaman invoquerait maintenant (Magie et Résistance du moment, bonus compris). */
export function spectreStatsFor(unit) {
  const st = effectiveStats(unit);
  return spectreStats(st.mag, st.res);
}

/** Pur : le Shaman peut-il invoquer (trait et jetons) ? */
export const canSummon = (unit) => hasTrait(unit, "Spectre") && Number(unit?.jetons?.esprit ?? 0) >= TRAIT_RULES.spectre.jetons;

/** Cases adjacentes libres (dans la scène) d'un jeton. */
export function freeAdjacentCells(token) {
  const size = canvas.grid.size;
  const { x, y } = token.document;
  const busy = new Set(canvas.tokens.placeables.filter(t => !t.document.hidden).map(t => `${t.document.x},${t.document.y}`));
  const dirs = [["nord", "Au nord", 0, -1], ["sud", "Au sud", 0, 1], ["ouest", "À l'ouest", -1, 0], ["est", "À l'est", 1, 0]];
  const W = canvas.dimensions?.sceneRect ?? canvas.dimensions?.rect;
  return dirs.map(([id, label, dx, dy]) => ({ id, label, note: "", x: x + dx * size, y: y + dy * size }))
    .filter(c => !busy.has(`${c.x},${c.y}`) && (!W || (c.x >= W.x && c.y >= W.y && c.x < W.x + W.width && c.y < W.y + W.height)));
}

/** Cases où le Shaman peut invoquer un Spectre (vide s'il n'a pas le trait ou pas assez de jetons). */
export function spectreCells(token, unit) {
  if (!canSummon(unit)) return [];
  return freeAdjacentCells(token);
}

/** Invoque un Spectre sur la case choisie. Compte comme l'action du Shaman. */
export async function summonSpectre(token, cell) {
  const u = readUnit(token.actor, { token: token.document });
  if (!canSummon(u)) return ui.notifications.warn(`${token.name} n'a pas ${TRAIT_RULES.spectre.jetons} jetons Esprit.`);
  const stats = spectreStatsFor(u);
  await applyOperations([{ op: "spectre", kind: "summon", shaman: token.document.uuid, x: cell.x, y: cell.y, stats }]);
  const line = `PV ${stats.pv}, For ${stats.for}, Mag ${stats.mag}, Déf ${stats.def}, Rés ${stats.res}, Tech ${stats.tech}, Vit ${stats.vit}, Mvt ${stats.mvt} (Volant)`;
  ChatMessage.create({
    speaker: ChatMessage.getSpeaker({ token: token.document }),
    content: `<div class="fe-chat"><h3>Spectre</h3><p>${esc(token.name)} dépense ${TRAIT_RULES.spectre.jetons} jetons Esprit et invoque un Spectre : ${line}. Il agira à partir de la prochaine phase.</p></div>`
  });
}

/** Spectres invoqués par ce Shaman (acteurs du monde). */
export function spectresOf(shamanActor) {
  const id = shamanActor?.uuid;
  if (!id) return [];
  return game.actors.filter(a => spectreFlag(a)?.shaman === id);
}

/**
 * Après un combat : un Spectre tombé disparaît, et un Shaman tombé emporte tous ses Spectres.
 * Renvoie { lines, dismiss } : les lignes du message, et la suppression à lancer une fois le message posté.
 */
export function spectresAfterCombat(tok, fallen) {
  const gone = new Map();
  for (const k of ["A", "D"]) {
    const actor = tok[k]?.actor;
    if (!fallen?.[k] || !actor) continue;
    if (isSpectre(actor)) gone.set(actor.id, actor);
    for (const s of spectresOf(actor)) gone.set(s.id, s);
  }
  return {
    // le Spectre qui tombe a déjà sa ligne de chute : seuls ceux qui disparaissent avec leur Shaman sont annoncés ici
    lines: [...gone.values()].filter(a => a.id !== tok.A?.actor?.id && a.id !== tok.D?.actor?.id).map(a => `${esc(a.name)} se dissipe avec son Shaman.`),
    dismiss: async () => { if (gone.size) await applyOperations([{ op: "spectre", kind: "dismiss", actors: [...gone.keys()] }]); }
  };
}

/** Fin de la bataille (Fin de carte, Nouveau chapitre) : tous les Spectres du monde disparaissent. */
export async function dismissAllSpectres() {
  const ids = game.actors.filter(a => isSpectre(a)).map(a => a.id);
  if (ids.length) await applyOperations([{ op: "spectre", kind: "dismiss", actors: ids }]);
  return ids.length;
}

/* ------------------------------------------------------------------ */
/*  Côté MJ                                                            */
/* ------------------------------------------------------------------ */

async function spectreFolder() {
  return game.folders.find(f => f.type === "Actor" && f.name === FOLDER)
    ?? await Folder.create({ name: FOLDER, type: "Actor", color: "#4a6a8a" });
}

async function runSummon(o) {
  const shamanTok = await fromUuid(o.shaman);
  const shaman = shamanTok?.actor;
  const scene = shamanTok?.parent;
  if (!shaman || !scene) return;
  const u = readUnit(shaman, { token: shamanTok });
  if (!canSummon(u)) return;
  const { catalogItemData, traitItemData } = await import("./setup.js");
  const stats = o.stats ?? spectreStatsFor(u);
  const n = spectresOf(shaman).length + 1;
  const name = `Spectre de ${shamanTok.name}${n > 1 ? ` ${n}` : ""}`;
  const look = shamanTok.texture?.src ?? shaman.img;
  const actor = await Actor.create({
    name, type: "unite", img: shaman.img, folder: (await spectreFolder())?.id ?? null,
    ownership: foundry.utils.deepClone(shaman.ownership ?? {}),
    system: spectreProps(stats, u.level),
    prototypeToken: {
      name, actorLink: true, disposition: shamanTok.disposition, alpha: 0.7,
      texture: { src: look, tint: "#a8d8ff", scaleX: shamanTok.texture?.scaleX ?? 1, scaleY: shamanTok.texture?.scaleY ?? 1 },
      displayBars: CONST.TOKEN_DISPLAY_MODES.HOVER, displayName: CONST.TOKEN_DISPLAY_MODES.HOVER, bar1: { attribute: "barre_pv" }
    },
    flags: { [MODULE_ID]: { unit: true, statModel: 2, spectre: { shaman: shaman.uuid } } }
  });
  if (!actor) return;
  const items = [];
  const w = catalogItemData(TRAIT_RULES.spectre.arme);
  if (w) { delete w.flags?.[MODULE_ID]?.catalog; propsOf(w).equipee = true; items.push(w); }
  const t = TRAITS.find(x => x.nom === TRAIT_RULES.spectre.art);
  if (t) items.push(traitItemData(t, { equipped: true }));
  for (const d of items) delete d.flags?.[MODULE_ID]?.catalog;
  if (items.length) await actor.createEmbeddedDocuments("Item", items, { feNoCost: true, feSkipClass: true });
  const td = (await actor.getTokenDocument({ x: o.x, y: o.y })).toObject();
  td.flags = { ...(td.flags ?? {}), [MODULE_ID]: { ...(td.flags?.[MODULE_ID] ?? {}), acted: true } };
  await scene.createEmbeddedDocuments("Token", [td]);
  await shaman.update({ [propPath("jet_esprit")]: Math.max(0, u.jetons.esprit - TRAIT_RULES.spectre.jetons) });
  await shamanTok.update({ [`flags.${MODULE_ID}.acted`]: true });
}

async function runDismiss(o) {
  for (const id of o.actors ?? []) {
    const actor = game.actors.get(id);
    if (!actor || !isSpectre(actor)) continue;
    for (const scene of game.scenes) {
      const ids = scene.tokens.filter(t => t.actorId === id).map(t => t.id);
      if (ids.length) await scene.deleteEmbeddedDocuments("Token", ids);
    }
    await actor.delete();
  }
}

/** Opération « spectre » exécutée par le MJ : kind summon | dismiss. */
export async function runSpectreOperation(o) {
  if (o.kind === "summon") return runSummon(o);
  if (o.kind === "dismiss") return runDismiss(o);
}
