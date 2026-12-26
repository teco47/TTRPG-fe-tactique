// Transport d'unités (0.19.0) : prendre, déposer, échanger, Alourdi, chute du porteur, menu d'action.
import assert from "node:assert/strict";

/* Foundry simulé : jetons, acteurs et effets en mémoire, un MJ connecté. */
const hooks = {};
const chat = [];
globalThis.Hooks = { once() {}, on: (h, f) => (hooks[h] ??= []).push(f), off() {}, callAll() {} };
globalThis.CONST = { TOKEN_DISPOSITIONS: { FRIENDLY: 1, HOSTILE: -1, NEUTRAL: 0 }, TOKEN_DISPLAY_MODES: { HOVER: 30 } };
globalThis.CONFIG = { specialStatusEffects: { DEFEATED: "dead" }, statusEffects: [] };
globalThis.foundry = { utils: { deepClone: x => structuredClone(x), escapeHTML: s => s, randomID: () => "r" } };
globalThis.ChatMessage = { getSpeaker: () => ({}), create: async (d) => chat.push(d.content) };
const gm = { id: "gm", isGM: true };
class Coll extends Map { [Symbol.iterator]() { return this.values(); } }
const docs = new Map();
globalThis.fromUuid = async (u) => docs.get(u) ?? null;
globalThis.fromUuidSync = (u) => docs.get(u) ?? null;
const scene = { id: "s", grid: { size: 100 }, dimensions: { sceneRect: { x: 0, y: 0, width: 1000, height: 1000 } }, regions: [], tokens: new Coll(), flags: {} };
globalThis.game = { system: { id: "fe-tactique" }, user: gm, users: { activeGM: gm }, settings: { get() {} }, scenes: [scene], actors: [] };
globalThis.ui = { notifications: { warn() {}, error() {} } };

scene.updateEmbeddedDocuments = async (_t, updates) => {
  for (const { _id, ...data } of updates) {
    const t = scene.tokens.get(_id);
    assert.ok(t, `jeton ${_id} absent`);
    const change = {};
    for (const [k, v] of Object.entries(data)) {
      if (k.startsWith("flags.fe-tactique.")) t.flags["fe-tactique"][k.split(".")[2]] = v; else change[k] = t[k] = v;
    }
    for (const f of hooks.updateToken ?? []) f(t, change);
  }
};
const actorOf = (id, over = {}) => {
  const a = {
    id, uuid: `Actor.${id}`, name: id, type: "unite", isOwner: true, items: [], effects: [], flags: {},
    system: { pv: 20, base_pv: 20, base_for: 5, base_mag: 5, base_def: 5, base_res: 5, base_tech: 11, base_vit: 9, base_mvt: 5, role: "secondaire", ...over },
    get statuses() { return new Set(a.effects.flatMap(e => [...e.statuses])); },
    async createEmbeddedDocuments(_t, list) {
      for (const d of list) { const e = { ...d, statuses: new Set(d.statuses), parent: a, delete: async () => { a.effects = a.effects.filter(x => x !== e); } }; a.effects.push(e); }
    }
  };
  docs.set(a.uuid, a);
  return a;
};
const token = (id, j, i, over = {}, sys = {}) => {
  const t = { id, uuid: `Token.${id}`, name: id, x: j * 100, y: i * 100, width: 1, height: 1, hidden: false, disposition: 1, actorLink: true, actorId: id,
    flags: { "fe-tactique": {} }, parent: scene, actor: actorOf(id, sys), isOwner: true, getFlag(_m, k) { return this.flags["fe-tactique"][k]; }, ...over };
  t.object = { id, name: id, document: t, actor: t.actor };
  scene.tokens.set(id, t);
  docs.set(t.uuid, t);
  return t;
};
globalThis.canvas = { scene, grid: scene.grid, tokens: { get placeables() { return [...scene.tokens].map(t => t.object); } } };

const T = await import("../scripts/transport.js");
const E = await import("../scripts/engine.js");
const AM = await import("../scripts/action-menu.js");
const BH = await import("../scripts/battle-hud.js");
T.registerTransportHooks();
const idle = () => T.runTransportOperation({}); // attend la fin de la file
const ids = (l) => l.map(x => x.id);
const flag = (t, k) => t.flags["fe-tactique"][k] ?? null;
const stats = (t) => { const s = E.effectiveStats(E.readUnit(t.actor)); return [s.tech, s.vit, s.for]; };
const burdened = (t) => t.actor.statuses.has("fe-alourdi");
const rested = (...ts) => ts.forEach(t => { t.flags["fe-tactique"].acted = false; });

// Échange pur : une seule unité portée par porteur
assert.deepEqual(T.exchangeCarried("x", null, true, false), { a: null, b: "x" });
assert.deepEqual(T.exchangeCarried(null, "y", false, true), { a: "y", b: null });
assert.deepEqual(T.exchangeCarried("x", "y", true, true), { a: "y", b: "x" });
assert.equal(T.exchangeCarried("x", "y", true, false), null);
assert.equal(T.exchangeCarried("x", "y", false, true), null);
assert.equal(T.exchangeCarried(null, null, true, true), null);

const A = token("Anna", 2, 2), B = token("Bran", 3, 2), C = token("Cleo", 2, 3);
const G = token("Golem", 0, 2, { width: 2, height: 2 });     // allié 2 × 2, adjacent à Anna et Cleo
const X = token("Brigand", 2, 1, { disposition: -1 });
token("Loin", 6, 6);
const V = token("Vaincu", 6, 5, {}, { pv: 0 });

// Cibles : alliés adjacents, ni 2 × 2, ni ennemi, ni à terre ; un 2 × 2 peut porter
assert.deepEqual(ids(T.takeTargets(A.object)), ["Bran", "Cleo"]);
assert.deepEqual(ids(T.takeTargets(G.object)), ["Anna", "Cleo"]);
assert.equal(T.canTake(scene.tokens.get("Loin"), V), false);

// Prendre : action utilisée, allié caché, Alourdi (11 → 5, 9 → 4, la Force ne bouge pas)
assert.deepEqual(stats(A), [11, 9, 5]);
await T.takeAlly(A.object, B.object);
assert.deepEqual([B.hidden, flag(B, "carriedBy"), flag(A, "carrying"), flag(A, "acted")], [true, "Anna", "Bran", true]);
assert.deepEqual(stats(A), [5, 4, 5]);
assert.ok(T.isCarried(B) && !T.isCarried(A));
assert.match(chat.at(-1), /Anna prend Bran/);
// Une seule unité à la fois, et un porteur ne se prend pas
assert.deepEqual(T.takeTargets(A.object), []);
assert.deepEqual(T.takeTargets(C.object), []);
// Deux demandes simultanées pour la même unité : la première gagne
assert.equal(T.canTake(C, B), false);

// Déposer : refusé tant que le porteur a agi, puis sur les cases libres (nord : Brigand, sud : Cleo, ouest : Golem)
assert.deepEqual(ids(T.dropCells(A.object)), ["est"]);
await T.dropAlly(A.object, T.dropCells(A.object)[0]);
assert.equal(B.hidden, true);
rested(A);

// Échange : gratuit, Alourdi change de porteur
await T.runTransportOperation(T.exchangeOperation(A, C, true, false));
assert.deepEqual([flag(A, "carrying"), flag(C, "carrying"), flag(B, "carriedBy"), flag(A, "acted")], [null, "Bran", "Cleo", false]);
assert.deepEqual([burdened(A), burdened(C)], [false, true]);
assert.deepEqual(stats(A), [11, 9, 5]);

// Déposer : l'unité réapparaît sur la case choisie et a fini son tour
const south = T.dropCells(C.object).find(c => c.id === "sud");
await T.dropAlly(C.object, south);
assert.deepEqual([B.hidden, B.x, B.y, flag(B, "carriedBy"), flag(B, "acted"), flag(C, "acted"), flag(C, "carrying")], [false, 200, 400, null, true, true, null]);
assert.equal(burdened(C), false);
rested(A, B, C);

// Terrain infranchissable : un mur au sud de Bran n'est pas proposé
scene.regions = [{ flags: { "fe-tactique": { terrain: "mur" } }, testPoint: (p) => p.y > 500 && p.y < 600 }];
await T.takeAlly(B.object, C.object);
rested(B);
assert.deepEqual(ids(T.dropCells(B.object)), ["nord", "ouest", "est"]);
scene.regions = [];

// Le porteur tombe : l'unité portée est reposée à côté, sans perdre son action
B.actor.system.pv = 0;
for (const f of hooks.updateActor) f(B.actor, {});
for (const f of hooks.createActiveEffect) f({ statuses: new Set(["dead"]), parent: B.actor });
await idle();
assert.deepEqual([C.hidden, C.x, C.y, flag(C, "carriedBy"), !!flag(C, "acted"), flag(B, "carrying")], [false, 200, 300, null, false, null]);
assert.equal(burdened(B), false);
assert.equal(chat.filter(c => /Bran tombe/.test(c)).length, 1);
B.actor.system.pv = 20;

// Le MJ réaffiche l'unité portée à la main : le porteur est libéré
rested(A, B, C);
await T.takeAlly(A.object, C.object);
await scene.updateEmbeddedDocuments("Token", [{ _id: "Cleo", hidden: false }]);
await idle();
assert.deepEqual([flag(C, "carriedBy"), flag(A, "carrying"), burdened(A)], [null, null, false]);

// Fin de carte : tout le monde est reposé
rested(A);
await T.takeAlly(A.object, C.object);
await T.releaseAll(scene);
assert.deepEqual([C.hidden, flag(A, "carrying"), burdened(A)], [false, null, false]);

// Jeton du porteur supprimé : l'unité portée réapparaît
rested(A);
await T.takeAlly(A.object, C.object);
scene.tokens.delete("Anna");
for (const f of hooks.deleteToken) f(A);
await idle();
assert.deepEqual([C.hidden, flag(C, "carriedBy")], [false, null]);

// Menu d'action
const menu = (ctx) => AM.rootEntries(ctx).map(e => e.id);
assert.deepEqual(menu({ transport: [{ id: "b" }], drop: [{ id: "nord" }] }), ["transporter", "deposer", "statut", "attendre"]);
assert.deepEqual(menu({ carried: true, attackTargets: [{ id: "e" }] }), ["statut"]);
assert.deepEqual(menu({ acted: true, transport: [{ id: "b" }] }), ["statut"]);

// Liste du cadre de bataille : l'unité portée reste visible, avec son porteur, sans compter parmi celles qui peuvent agir
const html = BH.rosterHTML([{ id: "a", name: "Anna", hp: 5, pvMax: 5, role: "secondaire" }, { id: "b", name: "Bran", hp: 5, pvMax: 5, role: "secondaire", hidden: true, carriedBy: "Anna" }]);
assert.match(html, /title="Porté par Anna"/);
assert.match(html, /1 unité peut encore agir/);

console.log("transport OK");
