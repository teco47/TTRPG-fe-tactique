// Une unité créée est à ses PV maximum, même quand Foundry vérifie la fiche avant l'arrivée des objets Classe (0.24.3).
import assert from "node:assert/strict";
const hooks = {};
globalThis.Hooks = { once() {}, on: (h, f) => (hooks[h] ??= []).push(f) };
globalThis.CONST = { TOKEN_DISPOSITIONS: { FRIENDLY: 1, HOSTILE: -1, NEUTRAL: 0 }, TOKEN_DISPLAY_MODES: { NONE: 0, OWNER_HOVER: 20, HOVER: 30 } };
globalThis.foundry = { utils: { deepClone: x => structuredClone(x), escapeHTML: s => s } };
globalThis.ui = { notifications: { info() {}, warn() {} } };
globalThis.Folder = { create: async () => ({ id: "f" }) };
globalThis.game = { system: { id: "fe-tactique" }, items: new Map(), actors: new Map(), folders: [], settings: { get: () => false }, user: { isGM: true, id: "gm" } };
let id = 0;
globalThis.Actor = class {
  static async create(data, options = {}) {
    const a = Object.assign(new Actor(), structuredClone(data), { items: [], effects: [], uuid: `Actor.${id++}` });
    for (const f of hooks.createActor ?? []) await f(a, options, "gm");
    await new Promise(r => setTimeout(r));
    return a;
  }
  getFlag(_m, k) { return this.flags["fe-tactique"]?.[k]; }
  async createEmbeddedDocuments(_t, list) { this.items.push(...list.map((x, i) => ({ ...x, id: `i${i}`, update: async () => {} }))); }
  async update(c) {
    for (const [k, v] of Object.entries(c)) {
      if (k.startsWith("system.")) this.system[k.slice(7)] = v;
      else if (k === "flags.fe-tactique") Object.assign(this.flags["fe-tactique"], v);
    }
  }
};
const { registerDefaultHooks } = await import("../scripts/progression.js");
const { createEnemy } = await import("../scripts/enemies.js");
const { createUnit } = await import("../scripts/setup.js");
const { readUnit, effectiveStats } = await import("../scripts/engine.js");
const { generatedHpFix } = await import("../scripts/migration.js");
const { classPaths, CLASSES_BY_TIER } = await import("../scripts/class-line.js");
registerDefaultHooks();
const max = (a) => effectiveStats(readUnit(a)).pvMax;

const LEVEL = [5, 14, 26];
let last;
for (const [t, names] of Object.entries(CLASSES_BY_TIER)) for (const classe of names) for (const parcours of classPaths(classe)) {
  const a = last = await createEnemy({ classe, parcours, niveau: LEVEL[t - 1], drop: false });
  assert.equal(a.system.pv, max(a), `${classe} (${parcours})`);
  // Reprise des ennemis coupés ; un blessé garde ses PV
  const cut = max({ ...a, items: [] });
  if (cut < max(a)) {
    a.system.pv = cut;
    assert.equal(generatedHpFix(a), max(a));
    a.system.pv = cut - 1;
    assert.equal(generatedHpFix(a), null);
  }
  a.system.pv = max(a);
  assert.equal(generatedHpFix(a), null);
}
last.flags["fe-tactique"].generated = null; last.system.pv = 1;
assert.equal(generatedHpFix(last), null);
for (const role of ["principal", "secondaire"]) { const a = await createUnit({ name: "PJ", classe: "Soldat", props: { role } }); assert.equal(a.system.pv, max(a), role); }
assert.equal((await createUnit({ name: "Blessé", classe: "Soldat", props: { pv: 7 } })).system.pv, 7);
console.log("PV à la création OK");
