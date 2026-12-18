// Système autonome : les fonctions de jeu du module tournent sur des fiches du système (game.system.id = "fe-tactique").
import assert from "node:assert/strict";

const hooks = {};
globalThis.Hooks = { once: (h, f) => (hooks[h] ??= []).push(f), on: (h, f) => (hooks[h] ??= []).push(f), off() {}, call() { return true; }, callAll() {} };
globalThis.CONST = { TOKEN_DISPOSITIONS: { FRIENDLY: 1, HOSTILE: -1, NEUTRAL: 0 }, REGION_VISIBILITY: { LAYER: 0 }, TOKEN_DISPLAY_MODES: { NONE: 0, OWNER_HOVER: 20, HOVER: 30, ALWAYS: 50 }, DOCUMENT_OWNERSHIP_LEVELS: { OBSERVER: 2, OWNER: 3 } };
const settings = new Map();
globalThis.CONFIG = {
  Token: { movement: { actions: { walk: { getCostFunction: () => c => c }, blink: { teleport: true } } } }, statusEffects: [{ id: "dead" }],
  Actor: { dataModels: {} }, Item: { dataModels: {} }
};
class Field { constructor(o, p) { this.options = p ?? o; } }
const registered = [];
globalThis.foundry = {
  utils: { deepClone: x => structuredClone(x), escapeHTML: s => s, getProperty: (o, k) => k.split(".").reduce((a, x) => a?.[x], o), isNewerVersion: () => false },
  data: { fields: { NumberField: class extends Field {}, BooleanField: class extends Field {}, StringField: class extends Field {}, SchemaField: class extends Field {} } },
  abstract: { TypeDataModel: class { static migrateData(s) { return s; } } },
  applications: {
    api: { HandlebarsApplicationMixin: (B) => class extends B {}, DialogV2: class {} },
    sheets: { ActorSheetV2: class {}, ItemSheetV2: class {} },
    apps: { DocumentSheetConfig: { registerSheet: (...a) => registered.push(a) } },
    handlebars: { loadTemplates: () => {} }
  }
};
const created = [];
globalThis.Actor = class {
  static async create(data) {
    const a = { ...data, id: "new" + created.length, items: [], flags: data.flags ?? {}, effects: [],
      createEmbeddedDocuments: async (_t, list) => { a.items.push(...list); return list; }, getFlag: () => undefined };
    created.push(a);
    return a;
  }
};
globalThis.Item = class {};
const sys = { id: "fe-tactique", version: "0.3.0" };
globalThis.game = {
  modules: { get: () => undefined },
  settings: { registerMenu() {}, register: (m, k, d) => settings.set(k, d.default), get: (m, k) => settings.get(k), set: (m, k, v) => settings.set(k, v) },
  keybindings: { register() {} },
  system: sys, user: { isGM: true, id: "gm" }, users: { activeGM: { id: "gm" } },
  actors: Object.assign([], { contents: [], find: () => null, filter: () => [], get: () => null }),
  items: { contents: [], get: () => null }
};
globalThis.ui = { notifications: { info() {}, warn() {}, error() {} } };

await import("../scripts/system/main.js");
hooks.init.forEach(f => f());
hooks.setup?.forEach(f => f());

const C = await import("../scripts/config.js");
assert.equal(C.isSystemMode(), true);
assert.equal(C.feChannel(), "system.fe-tactique");
assert.equal(C.propPath("pv"), "system.pv");

// API commune posée sur game.system, sans la campagne test
const api = sys.api;
assert.ok(api.attack && api.levelUp && api.install && api.importCsb && api.engine);
assert.equal(api.setupChapter1, undefined);
assert.equal(api.exportWorld, undefined);
assert.equal(CONFIG.Actor.dataModels.unite?.name, "UniteData");
assert.ok(registered.some(([, , cls]) => cls.name === "UniteSheet"));

// Macros : pas de campagne test ni d’export vers le système
const S = await import("../scripts/setup.js");
const names = S.packageMacros().map(m => m[0]);
assert.ok(!names.includes("FE – Préparer le chapitre 1"));
assert.ok(!names.includes("FE – Exporter le monde vers le système (JSON)"));
assert.ok(names.includes("FE – Attaquer"));
assert.ok(S.macroData().every(m => m.command.startsWith('(game.system.id === "fe-tactique"')));

// Catalogue au format du système
const sword = S.catalogItemData("Épée bronze");
assert.equal(sword.type, "arme");
assert.equal(sword.system.type_arme, "epee");
assert.equal(sword.system.props, undefined);
assert.equal(S.catalogItemData("Flamme").type, "tome");
assert.equal(S.catalogItemData("Mercenaire").type, "classe");
assert.equal(S.catalogItemData("Mercenaire").system.cl_mod_pv, 4);
assert.equal(S.tokenBars().bar1.attribute, "barre_pv");

// Création d'une unité : acteur « unite », objets du système, arme de départ équipée
const actor = await S.createUnit({ name: "Test", classe: "Mercenaire" });
assert.equal(actor.type, "unite");
assert.equal(actor.system.props, undefined);
assert.equal(actor.system.role, "secondaire");
assert.equal(actor.prototypeToken.bar1.attribute, "barre_pv");
const types = actor.items.map(i => i.type);
assert.ok(types.includes("classe") && types.includes("arme"), types.join(","));
assert.equal(actor.items.find(i => i.type === "arme").system.equipee, true);

// Le moteur lit l'unité créée
const E = await import("../scripts/engine.js");
const unitActor = { ...actor, items: actor.items.map((d, i) => ({ ...d, id: "i" + i, uuid: "I." + i })) };
const sum = E.sheetSummary(E.readUnit(unitActor));
assert.equal(sum.classe, "Mercenaire");
assert.equal(sum.weapon, "Épée bronze");

// Équiper : chemins du système
const { toggleEquip } = await import("../scripts/combat.js");
let sent = null;
const docs = [
  { id: "a", name: "Épée", type: "arme", system: { equipee: true } },
  { id: "b", name: "Lance", type: "arme", system: { equipee: false } }
];
const owner = { type: "unite", system: { niveau: 1 }, items: docs, effects: [], flags: {}, updateEmbeddedDocuments: async (_t, u) => { sent = u; } };
docs.forEach(d => { d.parent = owner; });
await toggleEquip(docs[1]);
assert.deepEqual(sent, [{ _id: "a", "system.equipee": false }, { _id: "b", "system.equipee": true }]);

// Changement de champ dans un hook updateActor
assert.deepEqual(C.changedProps({ system: { role: "principal" } }), { role: "principal" });

// Convoi
const { ensureConvoy } = await import("../scripts/convoi.js");
const convoy = await ensureConvoy();
assert.equal(convoy.type, "convoi");
assert.equal(convoy.system.or, 0);

console.log("system-mode OK");
