/**
 * FE Tactique – Spectre du Shaman (0.17.0).
 * Action du menu : 10 jetons Esprit, un Spectre apparaît sur une case adjacente libre. Ses stats sont calculées à
 * l'invocation (spectreStats) ; il vole (Mvt 5), manie la Griffe spectrale (rang D, durabilité infinie) et l'art
 * Tranche esprit. Il ne gagne pas d'EXP, il joue avec le camp du Shaman à partir de sa prochaine phase.
 * Il disparaît s'il tombe, quand son Shaman tombe (tous ses Spectres) et à la fin de la bataille.
 * La création et la suppression passent par le MJ (op « spectre » de socket.js).
 * Élites (0.20.0) : le drapeau planté du Héraut et les Élémentaires de l'Invocateur suivent les mêmes règles de vie.
 * flags.spectre : { shaman, kind } ; kind vide pour un Spectre, « drapeau », ou la clé de l'Élémentaire (config.js).
 */
import { poolProps } from "./dice.js";
import { MODULE_ID, TRAITS, TRAIT_RULES, WEAPON_TYPES, ELEMENTAIRES, spectreStats, propsOf, propPath } from "./config.js";
import { readUnit, effectiveStats, hasTrait } from "./engine.js";
import { terrainAtPoint } from "./terrain.js";
import { applyOperations } from "./socket.js";
import { summonSprite, tokenTexture, textureUpdate } from "./sprites.js";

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
  for (const k of ["pv", "for", "mag", "def", "res", "tech", "vit"]) Object.assign(props, { [`base_${k}`]: stats[k], [`niv_${k}`]: 0, ...poolProps(k, [10]) });
  for (const t of Object.keys(WEAPON_TYPES)) props[`rang_${t}`] = t === "griffe" ? TRAIT_RULES.spectre.rang : "D";
  return props;
}

/** Pur : fiche d'une invocation sans arme (Élémentaire, drapeau) : 0 partout, hp PV. */
export function propPuppet(name, { hp = 1, mvt = 0, mots = "", level = 1 } = {}) {
  const props = { ...spectreProps({ pv: hp, for: 0, mag: 0, def: 0, res: 0, tech: 0, vit: 0, mvt }, level), classe: name, tags: mots };
  props.rang_griffe = "D";
  return props;
}

/** Stats du Spectre que ce Shaman invoquerait maintenant (Magie et Résistance du moment, bonus compris). */
export function spectreStatsFor(unit) {
  const st = effectiveStats(unit);
  return spectreStats(st.mag, st.res);
}

/** Pur : le Shaman peut-il invoquer (trait et jetons) ? */
export const canSummon = (unit) => !unit?.confused && hasTrait(unit, "Spectre") && Number(unit?.jetons?.esprit ?? 0) >= TRAIT_RULES.spectre.jetons;

/** Cases adjacentes libres (dans la scène) d'un jeton. */
export function freeAdjacentCells(token) {
  const size = canvas.grid.size;
  const { x, y } = token.document;
  const busy = new Set(canvas.tokens.placeables.filter(t => !t.document.hidden).map(t => `${t.document.x},${t.document.y}`));
  const dirs = [["nord", "Au nord", 0, -1], ["sud", "Au sud", 0, 1], ["ouest", "À l'ouest", -1, 0], ["est", "À l'est", 1, 0]];
  const W = canvas.dimensions?.sceneRect ?? canvas.dimensions?.rect;
  return dirs.map(([id, label, dx, dy]) => ({ id, label, note: "", x: x + dx * size, y: y + dy * size }))
    .filter(c => !busy.has(`${c.x},${c.y}`) && terrainAtPoint({ x: c.x + size / 2, y: c.y + size / 2 }) !== "mur" && (!W || (c.x >= W.x && c.y >= W.y && c.x < W.x + W.width && c.y < W.y + W.height)));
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

/** Invocations de cette unité (acteurs du monde). kind : « drapeau », clé d'Élémentaire, « » pour les Spectres ; toutes sans kind. */
export function invocationsOf(actor, kind = null) {
  const id = actor?.uuid;
  if (!id) return [];
  return game.actors.filter(a => { const s = spectreFlag(a); return s?.shaman === id && (kind === null || (s.kind ?? "") === kind); });
}
/** Spectres invoqués par ce Shaman. */
export const spectresOf = (shamanActor) => invocationsOf(shamanActor, "");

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
    for (const s of invocationsOf(actor)) gone.set(s.id, s);
  }
  return {
    // le Spectre qui tombe a déjà sa ligne de chute : seuls ceux qui disparaissent avec leur Shaman sont annoncés ici
    lines: [...gone.values()].filter(a => a.id !== tok.A?.actor?.id && a.id !== tok.D?.actor?.id).map(a => `${esc(a.name)} disparaît avec ${esc((spectreFlag(a)?.shaman === tok.A?.actor?.uuid ? tok.A : tok.D)?.name ?? "son invocateur")}.`),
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

/** 0.24.2 : les invocations déjà présentes dans le monde prennent leur sprite (fiche et jetons), sans teinte ni transparence. */
export async function migrateSummonSprites() {
  for (const actor of game.actors) {
    const flag = spectreFlag(actor);
    const sprite = flag && summonSprite(flag.kind);
    if (!sprite) continue;
    const look = (prefix, old) => ({ ...textureUpdate(`${prefix}texture.`, sprite.token, old), [`${prefix}texture.tint`]: null, [`${prefix}alpha`]: 1 });
    await actor.update({ img: sprite.portrait, ...look("prototypeToken.", actor.prototypeToken?.texture) });
    for (const scene of game.scenes) {
      const updates = scene.tokens.filter(t => t.actorId === actor.id).map(t => ({ _id: t.id, ...look("", t.texture) }));
      if (updates.length) await scene.updateEmbeddedDocuments("Token", updates);
    }
  }
}

/** Crée l'acteur et le jeton d'une invocation, qui a déjà agi. Son image est le sprite de son genre (sprites.js). */
async function createInvocation({ owner, name, props, kind = "", flags = {}, items = [], x, y }) {
  const shaman = owner.actor;
  const sprite = summonSprite(kind);
  const actor = await Actor.create({
    name, type: "unite", img: sprite.portrait, folder: (await spectreFolder())?.id ?? null,
    ownership: foundry.utils.deepClone(shaman.ownership ?? {}),
    system: props,
    prototypeToken: {
      name, actorLink: true, disposition: owner.disposition,
      texture: tokenTexture(sprite.token),
      displayBars: CONST.TOKEN_DISPLAY_MODES.HOVER, displayName: CONST.TOKEN_DISPLAY_MODES.HOVER, bar1: { attribute: "barre_pv" }
    },
    flags: { [MODULE_ID]: { unit: true, statModel: 2, ...flags, spectre: { shaman: shaman.uuid, ...(kind ? { kind } : {}) } } }
  });
  if (!actor) return null;
  if (items.length) await actor.createEmbeddedDocuments("Item", items, { feNoCost: true, feSkipClass: true });
  const td = (await actor.getTokenDocument({ x, y })).toObject();
  td.flags = { ...(td.flags ?? {}), [MODULE_ID]: { ...(td.flags?.[MODULE_ID] ?? {}), acted: true } };
  await owner.parent.createEmbeddedDocuments("Token", [td]);
  return actor;
}

/** Planter le drapeau (Héraut) : unité de 15 PV avec le mot-clé Décor ; un seul à la fois, compte comme l'action. */
async function runFlag(o) {
  const owner = await fromUuid(o.shaman);
  if (!owner?.actor || !owner.parent) return;
  const u = readUnit(owner.actor, { token: owner });
  if (!hasTrait(u, "Planter le drapeau")) return;
  await runDismiss({ actors: invocationsOf(owner.actor, "drapeau").map(a => a.id) });
  await createInvocation({
    owner, name: `Drapeau de ${owner.name}`, kind: "drapeau", x: o.x, y: o.y, flags: { decor: true },
    props: propPuppet("Drapeau", { hp: TRAIT_RULES.etendard.pv, level: u.level })
  });
  await owner.update({ [`flags.${MODULE_ID}.acted`]: true });
}

/** Conjuration des esprits (Invocateur) : un Élémentaire par case adjacente libre, selon son terrain. Les anciens se dissipent. */
async function runConjure(o) {
  const owner = await fromUuid(o.shaman);
  if (!owner?.actor || !owner.parent) return;
  const u = readUnit(owner.actor, { token: owner }), cost = TRAIT_RULES.conjuration.jetons;
  if (!hasTrait(u, "Conjuration des esprits") || u.jetons.esprit < cost) return;
  await runDismiss({ actors: invocationsOf(owner.actor).filter(a => ELEMENTAIRES[spectreFlag(a).kind]).map(a => a.id) });
  const { elementaireOf } = await import("./elite.js");
  const size = owner.parent.dimensions?.size ?? canvas.grid.size;
  for (const c of freeAdjacentCells(owner.object ?? { document: owner })) {
    const kind = elementaireOf(terrainAtPoint({ x: c.x + size / 2, y: c.y + size / 2 }, owner.parent)), el = ELEMENTAIRES[kind];
    await createInvocation({ owner, name: el.nom, kind, x: c.x, y: c.y, props: propPuppet(el.nom, { mvt: el.mvt, mots: el.mots, level: u.level }) });
  }
  await owner.actor.update({ [propPath("jet_esprit")]: u.jetons.esprit - cost });
  await owner.update({ [`flags.${MODULE_ID}.acted`]: true });
}

/** Capacité du Gnome : il devient un obstacle (Décor) sur sa case. */
async function runObstacle(o) {
  const doc = await fromUuid(o.token);
  const el = ELEMENTAIRES[spectreFlag(doc)?.kind];
  if (!doc?.actor || !el?.obstacle) return;
  await doc.actor.update({ name: "Obstacle", [propPath("base_pv")]: el.obstacle, [propPath("pv")]: el.obstacle, [propPath("base_mvt")]: 0, [`flags.${MODULE_ID}.decor`]: true });
  await doc.update({ name: "Obstacle", [`flags.${MODULE_ID}.acted`]: true });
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
  const items = [];
  const w = catalogItemData(TRAIT_RULES.spectre.arme);
  if (w) { delete w.flags?.[MODULE_ID]?.catalog; propsOf(w).equipee = true; items.push(w); }
  const t = TRAITS.find(x => x.nom === TRAIT_RULES.spectre.art);
  if (t) items.push(traitItemData(t, { equipped: true }));
  for (const d of items) delete d.flags?.[MODULE_ID]?.catalog;
  const actor = await createInvocation({
    owner: shamanTok, name, props: spectreProps(stats, u.level), items, x: o.x, y: o.y
  });
  if (!actor) return;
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

/** Opération « spectre » exécutée par le MJ : kind summon | dismiss | flag | conjure | obstacle. */
export async function runSpectreOperation(o) {
  if (o.kind === "summon") return runSummon(o);
  if (o.kind === "dismiss") return runDismiss(o);
  if (o.kind === "flag") return runFlag(o);
  if (o.kind === "conjure") return runConjure(o);
  if (o.kind === "obstacle") return runObstacle(o);
}
