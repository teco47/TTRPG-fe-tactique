/**
 * FE Tactique – transport d'unités (0.19.0).
 * Toute unité peut porter un allié adjacent, sauf une unité de grande taille (2 × 2). Prendre et déposer coûtent l'action ;
 * passer l'unité portée à un allié adjacent est gratuit, dans la fenêtre d'échange d'objets.
 * Le porteur est Alourdi (Vitesse et Technique divisées par deux, voir effectiveStats) tant qu'il porte.
 * L'unité portée est cachée de la carte. Drapeaux de jeton : carrying (id porté) sur le porteur, carriedBy (id du porteur) sur l'unité portée.
 * Toutes les écritures passent par le MJ (op « transport » de socket.js), l'une après l'autre.
 */
import { MODULE_ID, STATUS, isUnitActor } from "./config.js";
import { readUnit, effectiveStats } from "./engine.js";
import { terrainAtPoint, moveCost } from "./terrain.js";
import { applyOperations, activeGM } from "./socket.js";

const esc = (s) => foundry.utils.escapeHTML?.(String(s ?? "")) ?? String(s ?? "");
const docOf = (t) => t?.document ?? t;
const flagOf = (doc, key) => doc?.flags?.[MODULE_ID]?.[key] ?? null;
/** Portée de recherche d'une case libre quand le porteur tombe. */
const RELEASE_RANGE = 3;

/* ================================================================== */
/*  Partie pure (testable hors Foundry)                                */
/* ================================================================== */

/** Unité de grande taille (2 × 2) : elle peut porter, mais personne ne la porte. */
export const isLarge = (doc) => Number(doc?.width ?? 1) >= 2 || Number(doc?.height ?? 1) >= 2;

/** Cases { i, j } occupées par un jeton. */
export function footprint(doc, size) {
  const i0 = Math.floor((doc.y + 1) / size), j0 = Math.floor((doc.x + 1) / size);
  const h = Math.max(1, Math.round(doc.height ?? 1)), w = Math.max(1, Math.round(doc.width ?? 1));
  return Array.from({ length: h * w }, (_, n) => ({ i: i0 + Math.floor(n / w), j: j0 + (n % w) }));
}

/** Distance (sans diagonale) entre deux jetons, d'après toutes leurs cases. */
export function tokenDistance(a, b, size) {
  const B = footprint(b, size);
  return Math.min(...footprint(a, size).flatMap(p => B.map(q => Math.abs(p.i - q.i) + Math.abs(p.j - q.j))));
}

/**
 * Qui porte quoi après un échange ? a et b : id porté par chaque unité (ou null) ; give : a donne, take : b donne.
 * Renvoie { a, b }, ou null si une unité en porterait deux ou si rien ne change.
 */
export function exchangeCarried(a, b, give, take) {
  const g = give && a ? a : null, t = take && b ? b : null;
  if (!g && !t) return null;
  if ((g && b && !t) || (t && a && !g)) return null;
  return { a: g ? t : (t ?? a), b: t ? g : (g ?? b) };
}

/* ================================================================== */
/*  Lecture du plateau                                                 */
/* ================================================================== */

/** Jeton (document) porté par ce jeton, ou null. Un drapeau orphelin ne compte pas. */
export function carriedDoc(token) {
  const doc = docOf(token);
  const id = flagOf(doc, "carrying");
  const ally = id ? doc.parent?.tokens?.get(id) : null;
  return ally && flagOf(ally, "carriedBy") === doc.id ? ally : null;
}

/** Jeton (document) qui porte ce jeton, ou null. */
export function carrierDoc(token) {
  const doc = docOf(token);
  const id = flagOf(doc, "carriedBy");
  const carrier = id ? doc.parent?.tokens?.get(id) : null;
  return carrier && flagOf(carrier, "carrying") === doc.id ? carrier : null;
}
export const isCarried = (token) => !!carrierDoc(token);

const isDown = (doc) => {
  const dead = globalThis.CONFIG?.specialStatusEffects?.DEFEATED ?? "dead";
  return !!doc.actor?.statuses?.has?.(dead) || readUnit(doc.actor, { token: doc }).hp <= 0;
};
const sizeOf = (doc) => doc.parent?.grid?.size ?? globalThis.canvas?.grid?.size ?? 100;

/** Ce porteur peut-il prendre cet allié maintenant ? */
export function canTake(carrier, ally) {
  const a = docOf(carrier), b = docOf(ally);
  return a.id !== b.id && isUnitActor(b.actor) && !b.actor.flags?.[MODULE_ID]?.decor && !b.hidden && b.disposition === a.disposition && !isLarge(b)
    && !carriedDoc(a) && !isCarried(a) && !carriedDoc(b) && !isDown(a) && !isDown(b)
    && tokenDistance(a, b, sizeOf(a)) === 1;
}

/** Alliés adjacents que l'unité peut prendre. */
export function takeTargets(token) {
  return canvas.tokens.placeables.filter(t => t !== token && canTake(token, t));
}

/** Cases libres (dans la scène, franchissables pour l'unité portée) à exactement n cases du porteur. */
function freeCells(carrier, ally, n) {
  const scene = carrier.parent, size = sizeOf(carrier);
  const mine = footprint(carrier, size);
  const key = (c) => `${c.i},${c.j}`;
  const busy = new Set([...scene.tokens].filter(t => !t.hidden && t.id !== carrier.id).flatMap(t => footprint(t, size).map(key)));
  const R = scene.dimensions?.sceneRect ?? null;
  const profil = readUnit(ally.actor, { token: ally }).profil;
  const top = mine[0], bottom = mine.at(-1);
  const out = [];
  for (let i = top.i - n; i <= bottom.i + n; i++) for (let j = top.j - n; j <= bottom.j + n; j++) {
    const c = { i, j, x: j * size, y: i * size };
    if (Math.min(...mine.map(m => Math.abs(m.i - i) + Math.abs(m.j - j))) !== n || busy.has(key(c))) continue;
    if (R && !(c.x >= R.x && c.y >= R.y && c.x < R.x + R.width && c.y < R.y + R.height)) continue;
    if (moveCost(terrainAtPoint({ x: c.x + size / 2, y: c.y + size / 2, elevation: carrier.elevation ?? 0 }, scene), profil) === null) continue;
    out.push(c);
  }
  return out;
}

/** Cases où déposer l'unité portée : [{ id, label, note, x, y }]. Vide si le jeton ne porte personne. */
export function dropCells(token) {
  const doc = docOf(token), ally = carriedDoc(doc);
  if (!ally) return [];
  const mine = footprint(doc, sizeOf(doc)), top = mine[0], bottom = mine.at(-1);
  const side = (c) => c.i < top.i ? ["nord", "Au nord"] : c.i > bottom.i ? ["sud", "Au sud"] : c.j < top.j ? ["ouest", "À l'ouest"] : ["est", "À l'est"];
  const order = ["nord", "sud", "ouest", "est"], count = {};
  return freeCells(doc, ally, 1).map(c => {
    const [id, label] = side(c);
    const n = count[id] = (count[id] ?? 0) + 1;
    return { id: n > 1 ? `${id}-${n}` : id, label: n > 1 ? `${label} (${n})` : label, note: "", x: c.x, y: c.y, side: id };
  }).sort((a, b) => order.indexOf(a.side) - order.indexOf(b.side));
}

/* ================================================================== */
/*  Actions du joueur                                                  */
/* ================================================================== */

/** Prendre un allié adjacent. Compte comme l'action du porteur. */
export const takeAlly = (token, ally) =>
  applyOperations([{ op: "transport", kind: "take", carrier: docOf(token).uuid, ally: docOf(ally).uuid }]);

/** Déposer l'unité portée sur une case libre adjacente. Compte comme l'action du porteur. */
export const dropAlly = (token, cell) =>
  applyOperations([{ op: "transport", kind: "drop", carrier: docOf(token).uuid, x: cell.x, y: cell.y }]);

/** Opération d'échange d'unités portées entre deux alliés adjacents (gratuit). */
export const exchangeOperation = (token, partner, give, take) =>
  ({ op: "transport", kind: "exchange", carrier: docOf(token).uuid, partner: docOf(partner).uuid, give, take });

/* ================================================================== */
/*  Côté MJ                                                            */
/* ================================================================== */

/** Pose ou retire l'état Alourdi selon que l'unité porte quelqu'un. */
async function setBurden(actor, ally) {
  if (!actor) return;
  for (const e of [...(actor.effects ?? [])]) if (e.statuses?.has?.(STATUS.alourdi.id)) await e.delete();
  if (!ally) return;
  await actor.createEmbeddedDocuments("ActiveEffect", [{
    name: `${STATUS.alourdi.name} (porte ${ally.name})`, img: STATUS.alourdi.img, statuses: [STATUS.alourdi.id],
    description: "Vitesse et Technique divisées par deux tant que l'unité en porte une autre.",
    flags: { [MODULE_ID]: { origin: "transport" } }
  }]);
}

const F = `flags.${MODULE_ID}`;
const updateTokens = (scene, updates) => scene.updateEmbeddedDocuments("Token", updates, { animate: false });
const say = (doc, text, title = "Transport") => ChatMessage.create({
  speaker: ChatMessage.getSpeaker({ token: doc }), content: `<div class="fe-chat"><h3>${title}</h3><p>${text}</p></div>`
});

async function runTake(o) {
  const a = await fromUuid(o.carrier), b = await fromUuid(o.ally);
  if (!a || !b || flagOf(a, "acted") || !canTake(a, b)) return;
  await updateTokens(a.parent, [
    { _id: b.id, hidden: true, [`${F}.carriedBy`]: a.id },
    { _id: a.id, [`${F}.carrying`]: b.id, [`${F}.acted`]: true }
  ]);
  await setBurden(a.actor, b);
  await say(a, `${esc(a.name)} prend ${esc(b.name)} et devient <b>Alourdi</b> : Vitesse et Technique divisées par deux.`);
}

async function runDrop(o) {
  const a = await fromUuid(o.carrier);
  const b = a && !flagOf(a, "acted") ? carriedDoc(a) : null;
  if (!b || !dropCells(a).some(c => c.x === o.x && c.y === o.y)) return;
  // L'unité déposée a fini son tour, comme son porteur
  await updateTokens(a.parent, [
    { _id: b.id, hidden: false, x: o.x, y: o.y, [`${F}.carriedBy`]: null, [`${F}.acted`]: true },
    { _id: a.id, [`${F}.carrying`]: null, [`${F}.acted`]: true }
  ]);
  await setBurden(a.actor, null);
  await say(a, `${esc(a.name)} dépose ${esc(b.name)}.`);
}

async function runExchange(o) {
  const a = await fromUuid(o.carrier), b = await fromUuid(o.partner);
  if (!a || !b || a.disposition !== b.disposition || tokenDistance(a, b, sizeOf(a)) !== 1) return;
  const wasA = carriedDoc(a), wasB = carriedDoc(b);
  const next = exchangeCarried(wasA?.id ?? null, wasB?.id ?? null, o.give, o.take);
  if (!next) return;
  const updates = [{ _id: a.id, [`${F}.carrying`]: next.a }, { _id: b.id, [`${F}.carrying`]: next.b }];
  if (next.a) updates.push({ _id: next.a, [`${F}.carriedBy`]: a.id });
  if (next.b) updates.push({ _id: next.b, [`${F}.carriedBy`]: b.id });
  await updateTokens(a.parent, updates);
  const get = (id) => id ? a.parent.tokens.get(id) : null;
  await setBurden(a.actor, get(next.a));
  await setBurden(b.actor, get(next.b));
  const lines = [];
  if (o.give && wasA) lines.push(`${esc(a.name)} confie ${esc(wasA.name)} à ${esc(b.name)}.`);
  if (o.take && wasB) lines.push(`${esc(b.name)} confie ${esc(wasB.name)} à ${esc(a.name)}.`);
  await say(a, lines.join("<br>"));
}

/** Repose l'unité portée sur la case libre la plus proche du porteur (sa case si tout est pris), sans lui prendre son action. */
async function release(a, b) {
  let cell = null;
  for (let n = 1; n <= RELEASE_RANGE && !cell; n++) cell = freeCells(a, b, n)[0] ?? null;
  const updates = [{ _id: b.id, hidden: false, x: cell?.x ?? a.x, y: cell?.y ?? a.y, [`${F}.carriedBy`]: null }];
  if (a.parent.tokens.has(a.id)) updates.push({ _id: a.id, [`${F}.carrying`]: null });
  await updateTokens(b.parent, updates);
  if (a.actorLink || a.parent.tokens.has(a.id)) await setBurden(a.actor, null); // un jeton non lié supprimé n'a plus de fiche
}

async function runOne(o) {
  if (o.kind === "take") return runTake(o);
  if (o.kind === "drop") return runDrop(o);
  if (o.kind === "exchange") return runExchange(o);
}

let queue = Promise.resolve();
/** Une écriture à la fois : deux demandes simultanées ne peuvent pas prendre la même unité. */
function enqueue(fn) {
  const run = queue.then(fn);
  queue = run.catch(err => console.error(`${MODULE_ID} | transport`, err));
  return run;
}

/** Opération « transport » exécutée par le MJ : kind take | drop | exchange. */
export const runTransportOperation = (o) => enqueue(() => runOne(o));

/** Fin de la bataille (Fin de carte, Nouveau chapitre) : toutes les unités portées sont reposées. */
export function releaseAll(scene = canvas?.scene) {
  return enqueue(async () => {
    for (const a of [...(scene?.tokens ?? [])]) {
      const b = carriedDoc(a);
      if (b) await release(a, b);
    }
  });
}

/** Une unité tombe : si elle portait quelqu'un il est reposé, si elle était portée son corps est reposé. */
function onFall(actor) {
  if (!isUnitActor(actor)) return;
  const docs = actor.isToken ? [actor.token] : [...(game.scenes ?? [])].flatMap(s => [...s.tokens].filter(t => t.actorLink && t.actorId === actor.id));
  for (const doc of docs) {
    if (!doc || (!flagOf(doc, "carrying") && !flagOf(doc, "carriedBy"))) continue;
    enqueue(async () => {
      if (!isDown(doc)) return;
      const load = carriedDoc(doc), carrier = carrierDoc(doc);
      if (load) {
        await release(doc, load);
        await say(doc, `${esc(doc.name)} tombe : ${esc(load.name)} se retrouve à côté.`);
      } else if (carrier) await release(carrier, doc);
    });
  }
}

export function registerTransportHooks() {
  const isSyncUser = () => game.user.id === activeGM()?.id;
  Hooks.on("updateActor", (actor) => {
    if (isSyncUser() && isUnitActor(actor) && readUnit(actor).hp <= 0) onFall(actor);
  });
  Hooks.on("createActiveEffect", (effect) => {
    if (isSyncUser() && effect.statuses?.has?.(CONFIG.specialStatusEffects?.DEFEATED ?? "dead")) onFall(effect.parent);
  });
  // Le MJ réaffiche à la main une unité portée : elle n'est plus portée, elle reste où elle est
  Hooks.on("updateToken", (doc, change) => {
    if (!isSyncUser() || change.hidden !== false || !flagOf(doc, "carriedBy")) return;
    enqueue(async () => {
      const carrier = carrierDoc(doc);
      if (doc.hidden) return;
      await updateTokens(doc.parent, [{ _id: doc.id, [`${F}.carriedBy`]: null }, ...(carrier ? [{ _id: carrier.id, [`${F}.carrying`]: null }] : [])]);
      if (carrier) await setBurden(carrier.actor, null);
    });
  });
  // Jeton supprimé : son chargement est reposé, ou son porteur est libéré
  Hooks.on("deleteToken", (doc) => {
    if (!isSyncUser()) return;
    const scene = doc.parent, loadId = flagOf(doc, "carrying"), carrierId = flagOf(doc, "carriedBy");
    if (!loadId && !carrierId) return;
    enqueue(async () => {
      await new Promise(r => setTimeout(r, 50)); // suppression groupée : on attend que tous les jetons soient partis
      const load = loadId ? scene.tokens.get(loadId) : null;
      if (load && flagOf(load, "carriedBy") === doc.id) await release(doc, load);
      const carrier = carrierId ? scene.tokens.get(carrierId) : null;
      if (carrier && flagOf(carrier, "carrying") === doc.id) {
        await updateTokens(scene, [{ _id: carrier.id, [`${F}.carrying`]: null }]);
        await setBurden(carrier.actor, null);
      }
    });
  });
}

/** PV d'une unité portée, pour les menus. */
export function carriedNote(doc) {
  const u = readUnit(doc.actor, { token: doc });
  return `${u.hp}/${effectiveStats(u).pvMax} PV`;
}
