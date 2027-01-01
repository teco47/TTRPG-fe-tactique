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
assert.equal(S.catalogItemData("Mercenaire").system.cl_mod_pv, 2);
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

// 0.23.0 : conversion au premier lancement, une seule fois même si elle est relancée
{
  const P = await import("../scripts/progression.js"), messages = [];
  const put = (o, d) => { for (const [k, v] of Object.entries(d)) { const p = k.split("."); let x = o; for (const q of p.slice(0, -1)) x = x[q] ??= {}; x[p.at(-1)] = v; } };
  const doc = (name, role) => {
    const item = { id: "c", name: "Brute", type: "classe", system: { ...S.catalogItemData("Brute").system, cl_mod_pv: 10 } };
    const a = { id: name, name, type: "unite", flags: {}, items: [item], system: { ...P.unitPropsFromClass("Brute"), base_pv: 15, pv: 25, role, des_for: 4 } };
    a.getFlag = (m, k) => a.flags[m]?.[k]; a.update = async (d) => put(a, d);
    a.updateEmbeddedDocuments = async (_t, l) => l.forEach(u => put(item, u));
    return a;
  };
  const hero = doc("Héros", "secondaire"), foe = doc("Bandit", "ennemi");
  const before = JSON.stringify(foe);
  const ready = hooks.ready.find(f => f.toString().includes("migrateDice"));
  const num = (v) => v.split(".").reduce((a, x) => a * 1000 + Number(x), 0);
  foundry.utils.isNewerVersion = (a, b) => num(a) > num(b);
  globalThis.ChatMessage = { create: async (m) => messages.push(m) };
  Object.assign(game, { users: { activeGM: game.user }, actors: [hero, foe], scenes: [], items: [] });
  sys.version = "0.23.0";
  for (let i = 0; i < 2; i++) { settings.set("systemVersion", "0.22.0"); await ready(); }
  assert.deepEqual([hero.system.base_pv, hero.system.pv, hero.system.des_for, hero.items[0].system.cl_mod_pv], [20, 24, 2, 4]);
  assert.equal(JSON.stringify(foe), before); // les ennemis gardent leurs stats
  assert.equal(messages.length, 1); assert.match(messages[0].content, /Héros/); assert.doesNotMatch(messages[0].content, /Bandit/);
  assert.equal(settings.get("systemVersion"), "0.23.0");
  // 0.23.1 : une fiche créée en 0.23.0 (sans drapeau) garde sa base et ses dés, seul son objet Classe est mis à jour
  const fresh = doc("Neuf", "secondaire");
  Object.assign(fresh.system, { base_pv: 22, pv: 20, d8_for: 1 });
  game.actors = [fresh]; sys.version = "0.23.1"; await ready();
  assert.deepEqual([fresh.system.base_pv, fresh.system.pv, fresh.system.des_for, fresh.system.d8_for, fresh.items[0].system.cl_mod_pv], [22, 20, 4, 1, 4]);
  assert.equal(messages.length, 1);
  // 0.23.2 : +3 PV par promotion, PV actuels compris ; une seconde fois ne change rien
  const knight = doc("Promu", "secondaire");
  knight.items = [{ id: "b", name: "Brute", type: "classe", system: { ...S.catalogItemData("Brute").system } }, { id: "g", name: "Guerrier", type: "classe", system: { ...S.catalogItemData("Guerrier").system, cl_mod_pv: 4 } }];
  knight.updateEmbeddedDocuments = async (_t, l) => l.forEach(u => put(knight.items.find(i => i.id === u._id), u));
  knight.system.pv = 20; game.actors = [knight]; sys.version = "0.23.2";
  for (let i = 0; i < 2; i++) { settings.set("systemVersion", "0.23.1"); await ready(); }
  assert.deepEqual([knight.system.pv, knight.items[1].system.cl_mod_pv], [23, 7]);
  // 0.24.0 : +2 Puissance sur les armes du monde, du convoi et des jetons non liés, ennemis compris ; jamais deux fois
  const arme = (pui) => ({ id: "w", name: "Épée bronze", type: "arme", system: { pui } });
  const holder = (type, pui) => { const a = { type, flags: {}, items: [arme(pui)] }; a.updateEmbeddedDocuments = async (_t, l) => l.forEach(u => put(a.items.find(i => i.id === u._id), u)); return a; };
  const convoi = holder("convoi", 2), edited = holder("unite", 9), goblin = holder("unite", 2), loose = arme(2);
  Item.updateDocuments = async (l) => l.forEach(u => put(loose, u));
  Object.assign(game, { actors: [convoi, edited], items: [loose], scenes: [{ tokens: [{ actorLink: false, actor: goblin }] }] });
  sys.version = "0.24.0";
  for (let i = 0; i < 2; i++) { settings.set("systemVersion", "0.23.3"); await ready(); }
  assert.deepEqual([convoi, edited, goblin].map(a => a.items[0].system.pui), [4, 9, 4]); assert.equal(loose.system.pui, 4);
}

console.log("system-mode OK");
