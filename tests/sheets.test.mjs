// 0.3.0 : fiches style A (lecture des objets, stats et effets temporaires) et objet « Bonus temporaire ».
import assert from "node:assert/strict";
import fs from "node:fs";

globalThis.Hooks = { once() {}, on() {}, off() {}, call() { return true; }, callAll() {} };
globalThis.CONST = { TOKEN_DISPOSITIONS: { FRIENDLY: 1, HOSTILE: -1, NEUTRAL: 0 }, REGION_VISIBILITY: { LAYER: 0 }, TOKEN_DISPLAY_MODES: {}, DOCUMENT_OWNERSHIP_LEVELS: { OBSERVER: 2, OWNER: 3 } };
globalThis.CONFIG = { Token: { movement: { actions: {} } }, statusEffects: [], Actor: { dataModels: {} }, Item: { dataModels: {} } };
class Field { constructor(o, p) { this.options = p ?? o; } }
globalThis.foundry = {
  utils: { deepClone: x => structuredClone(x), escapeHTML: s => String(s).replace(/</g, "&lt;"), getProperty: (o, k) => k.split(".").reduce((a, x) => a?.[x], o), isNewerVersion: () => false },
  data: { fields: { NumberField: class extends Field {}, BooleanField: class extends Field {}, StringField: class extends Field {}, SchemaField: class extends Field {} } },
  abstract: { TypeDataModel: class { static migrateData(s) { return s; } } },
  applications: {
    api: { HandlebarsApplicationMixin: (B) => class extends B {}, DialogV2: class {} },
    sheets: { ActorSheetV2: class {}, ItemSheetV2: class {} },
    apps: { DocumentSheetConfig: { registerSheet() {} } },
    handlebars: { loadTemplates: () => {} }
  }
};
globalThis.Actor = class {}; globalThis.Item = class {};
const sent = [];
globalThis.game = {
  modules: { get: () => undefined }, settings: { get: () => undefined, register() {} }, system: { id: "fe-tactique", version: "0.3.0" },
  user: { isGM: true, id: "gm" }, users: { activeGM: { id: "gm", isSelf: true } }, actors: Object.assign([], { contents: [], get: () => null, find: () => null, filter: () => [] }), items: { contents: [], get: () => null },
  socket: { emit: (...a) => sent.push(a) }
};
globalThis.ui = { notifications: { info() {}, warn() {}, error() {} } };
globalThis.ChatMessage = { create() {}, getSpeaker: () => ({}) };

const S = await import("../scripts/system/sheets.js");
const { FIELDS, defaultsOf } = await import("../scripts/system/schema.js");
const E = await import("../scripts/engine.js");

// Lecture d'un objet par type
const sword = S.itemView("arme", { ...defaultsOf("arme"), type_arme: "epee", rang_req: "D", pui: 5, prec: 85, poids: 4, dur: 18, dur_max: 18, efficace: "cavalier", lootable: true }, "Épée longue");
assert.equal(sword.rank, "D");
assert.deepEqual(sword.stats.map(s => s[0]), ["Pui", "Préc", "Crit", "Poids", "Portée"]);
assert.equal(sword.use.pct, 100);
assert.ok(sword.chips.includes("Efficace contre : cavalier"));
assert.ok(sword.flags.find(f => f.label === "Lâché à la mort").on);
const water = S.itemView("objet", { ...defaultsOf("objet"), effet_objet: "bonus", valeur: 10, tmp_stat: "res", tmp_tours: 3 }, "Eau bénite");
assert.equal(water.stats[0][1], "Rés +10");
const brute = S.itemView("classe", { ...defaultsOf("classe"), cl_mod_pv: 10, cl_mod_mag: -2, cl_de1: "for", cl_de2: "pv", cl_promos: "Héros, Berserker" });
assert.equal(brute.mods[0].value, "+10");
assert.ok(brute.mods[0].die && brute.mods[1].die && !brute.mods[2].die);
assert.equal(brute.mods[2].value, "−2");
assert.deepEqual(brute.promos, ["Héros", "Berserker"]);
assert.equal(S.itemView("trait", { ...defaultsOf("trait"), prix_pm: 6 }).pm, 6);
for (const t of Object.keys(FIELDS).filter(t => !["unite", "convoi"].includes(t))) {
  const v = S.itemView(t, defaultsOf(t), "X");
  assert.ok(Array.isArray(v.stats), t);
  assert.ok(S.previewHtml(v, "i.png").includes("X"), t);
}
assert.ok(!S.previewHtml(S.itemView("motcle", { mc_cle: "<b>" }, "<i>"), "x").includes("<i>"), "aperçu échappé");

// Effets temporaires : lus depuis les effets actifs, bonus et malus
const effects = [
  { id: "e1", name: "Eau bénite", img: "b.svg", statuses: new Set(["fe-bonus"]), flags: { "fe-tactique": { bonus: { res: 10 }, expireCamp: "joueurs", phasesLeft: 3 } } },
  { id: "e2", name: "Fracas", img: "m.svg", statuses: new Set(["fe-malus"]), flags: { "fe-tactique": { bonus: { def: -3 }, expireCamp: "ennemis", phasesLeft: 1 } } },
  { id: "e3", name: "Autre chose", statuses: new Set(), flags: {} }
];
const rows = S.effectRows({ effects });
assert.equal(rows.length, 2);
assert.equal(rows[0].text, "Rés +10");
assert.equal(rows[0].duration, "3 tours (phase des joueurs)");
assert.ok(rows[1].negative && !rows[0].negative);

// Stats : total permanent et écart temporaire coloré
const actor = { name: "U", type: "unite", system: { ...defaultsOf("unite"), base_res: 5 }, items: [], effects, flags: {} };
const stats = S.statRowsOf(E.readUnit(actor));
const res = stats.find(s => s.key === "res");
assert.equal(res.perm, 5);
assert.equal(res.shown, 15);
assert.ok(res.up && res.deltaText === "+10" && res.w.pos > 0);
const def = stats.find(s => s.key === "def");
assert.ok(def.down && def.w.neg > 0);
assert.equal(stats.find(s => s.key === "pv").delta, 0);

// Personnage principal : la base affichée (et réenregistrée par le tableau) reste la valeur saisie
const lordStats = S.statRowsOf(E.readUnit({ name: "L", type: "unite", system: { ...defaultsOf("unite"), role: "principal", base_pv: 17 }, items: [], effects: [], flags: {} }));
const lordPv = lordStats.find(s => s.key === "pv");
assert.equal(lordPv.base, 17, "pas de PV du principal dans la base saisie");
assert.equal(lordPv.lord, 3);
assert.equal(lordPv.perm, 20);
assert.ok(lordPv.cls.includes("+3 principal"));

// Éditeur d'objet : chaque champ court du schéma a un bloc
const src = fs.readFileSync("scripts/system/sheets.js", "utf8");
assert.ok(src.includes("tmp_stat") && src.includes("tmp_tours"));
assert.ok(FIELDS.objet.some(e => e[0] === "effet_objet" && e[4].some(([v]) => v === "bonus")));

// Objet « Bonus temporaire » : utilisation = effet actif + une utilisation en moins
const { useObject, unitCamp } = await import("../scripts/combat.js");
assert.equal(unitCamp({ type: "unite", system: { role: "ennemi" } }), "ennemis");
assert.equal(unitCamp({ type: "unite", system: { role: "principal" } }), "joueurs");
const made = [];
const updates = [];
const owner = {
  uuid: "Actor.o", name: "Vanyl", type: "unite", system: { ...defaultsOf("unite") }, items: [], effects: [], flags: {},
  createEmbeddedDocuments: async (t, list) => { made.push(...list); return list; }, getActiveTokens: () => []
};
const flask = { uuid: "Actor.o.Item.f", name: "Eau bénite", type: "objet", parent: owner, system: { ...defaultsOf("objet"), effet_objet: "bonus", valeur: 10, tmp_stat: "res", tmp_tours: 3, uses: 1 }, update: async (d) => updates.push(d) };
globalThis.fromUuid = async (u) => (u === owner.uuid ? owner : u === flask.uuid ? flask : null);
globalThis.fromUuidSync = (u) => (u === owner.uuid ? owner : u === flask.uuid ? flask : null);
await useObject(flask);
assert.equal(made.length, 1, "un effet créé");
assert.deepEqual(made[0].flags["fe-tactique"].bonus, { res: 10 });
assert.equal(made[0].flags["fe-tactique"].degressif, "res"); // 0.20.0 : dégressif, plus de durée
assert.equal(made[0].flags["fe-tactique"].expireCamp, undefined);
assert.deepEqual(updates[0], { "system.uses": 0 });

// 0.15.0 : onglet Bio
const bioKeys = ["bio_age", "bio_origine", "bio_occupation", "bio_personnalite", "bio_motivation", "bio_histoire", "bio_liens", "bio_secret", "bio_gout_pref", "bio_gout_pref2", "bio_gout_deteste", "bio_aliment_pref", "bio_aliment_pref2", "bio_aliment_deteste"];
for (const k of bioKeys) assert.ok(FIELDS.unite.some(e => e[0] === k), k);
assert.equal(defaultsOf("unite").bio_secret, "");
assert.equal(defaultsOf("unite").bio_gout_pref, "aucun");
assert.equal(FIELDS.unite.find(e => e[0] === "bio_aliment_deteste")[4].length, 6);
assert.ok(S.UniteSheet.PARTS.bio.template.endsWith("unite-bio.hbs"));
assert.ok(S.UniteSheet.TABS.primary.tabs.some(t => t.id === "bio" && t.label === "Bio"));
assert.ok(fs.existsSync(new URL("../templates/unite-bio.hbs", import.meta.url)));

console.log("sheets OK");
