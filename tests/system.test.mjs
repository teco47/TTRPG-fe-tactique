// Système autonome : schéma, lecture par le moteur, import depuis CSB, manifeste.
import fs from "node:fs";
import assert from "node:assert/strict";

const { FIELDS, ACTOR_TYPES, ITEM_TYPES, defaultsOf, choicesOf } = await import("../scripts/system/schema.js");
const C = await import("../scripts/config.js");
const E = await import("../scripts/engine.js");
const { convertExport, convertActor, csbType } = await import("../scripts/system/import-csb.js");
const { buildWorldExport } = await import("../scripts/export.js");

/* 1. Le schéma couvre tous les champs des modèles CSB, avec les mêmes valeurs par défaut. */
const csb = JSON.parse(fs.readFileSync("data/fe-tactique-csb-templates.json", "utf8"));
const NAMES = { "FE – Unité": "unite", "FE – Convoi": "convoi", "FE – Arme": "arme", "FE – Tome": "tome", "FE – Sceptre": "sceptre", "FE – Objet": "objet", "FE – Trait": "trait", "FE – Classe": "classe", "FE – Mot-clé": "motcle" };
const KINDS = new Set(["numberField", "textField", "select", "checkbox", "textArea"]);
const walk = (c, out) => {
  if (Array.isArray(c)) c.forEach(v => walk(v, out));
  else if (c && typeof c === "object") {
    if (KINDS.has(c.type) && c.key) out.push(c);
    Object.values(c).forEach(v => walk(v, out));
  }
  return out;
};
for (const tpl of [...csb.actors, ...csb.items]) {
  const type = NAMES[tpl.name];
  assert.ok(type, `modèle inconnu ${tpl.name}`);
  const defs = defaultsOf(type);
  for (const comp of walk(tpl.system, [])) {
    assert.ok(comp.key in defs, `${type}.${comp.key} manque dans schema.js`);
    const entry = FIELDS[type].find(e => e[0] === comp.key);
    if (comp.type === "checkbox") assert.equal(defs[comp.key], !!comp.defaultChecked, `${type}.${comp.key} défaut`);
    else if (comp.type === "numberField") assert.equal(defs[comp.key], type === "unite" && comp.key === "pv" ? 15 : Number(comp.defaultValue), `${type}.${comp.key} défaut`);
    else assert.equal(String(defs[comp.key]), String(comp.defaultValue ?? ""), `${type}.${comp.key} défaut`);
    if (comp.type === "select") assert.deepEqual(Object.keys(choicesOf(entry)), comp.options.map(o => o.key), `${type}.${comp.key} choix`);
  }
}

/* 2. Le moteur lit une fiche du système comme une fiche CSB. */
const { unitPropsFromClass } = await import("../scripts/progression.js");
const props = unitPropsFromClass("Mercenaire");
const weaponProps = { type_arme: "epee", rang_req: "E", pui: 2, prec: 90, crit: 0, sans_crit: true, poids: 0, por_min: 1, por_max: 1, dur: 50, dur_max: 50, equipee: true };
const traitProps = { type_trait: "boost", boost_stat: "esq", boost_val: 10, equipe: true };
const csbActor = {
  uuid: "A.1", id: "1", name: "Mercenaire", type: "character", effects: [], flags: {},
  system: { template: C.TEMPLATE_IDS.unite, props },
  items: [
    { id: "w", uuid: "I.w", name: "Épée bronze", type: "equippableItem", system: { template: C.TEMPLATE_IDS.arme, props: weaponProps } },
    { id: "t", uuid: "I.t", name: "Boost [+10 Esquive]", type: "equippableItem", system: { template: C.TEMPLATE_IDS.trait, props: traitProps } }
  ]
};
const sysActor = {
  uuid: "A.1", id: "1", name: "Mercenaire", type: "unite", effects: [], flags: {},
  system: { ...defaultsOf("unite"), ...props },
  items: [
    { id: "w", uuid: "I.w", name: "Épée bronze", type: "arme", system: { ...defaultsOf("arme"), ...weaponProps } },
    { id: "t", uuid: "I.t", name: "Boost [+10 Esquive]", type: "trait", system: { ...defaultsOf("trait"), ...traitProps } }
  ]
};
assert.equal(E.itemCategory(sysActor.items[0]), "arme");
assert.equal(E.itemCategory(sysActor.items[1]), "trait");
assert.ok(C.isUnitActor(sysActor) && !C.isConvoi(sysActor));
assert.ok(C.isConvoi({ type: "convoi", system: defaultsOf("convoi") }));
assert.equal(C.propPath("pv", sysActor), "system.pv");
assert.equal(C.propPath("pv", csbActor), "system.props.pv");
const sCsb = E.sheetSummary(E.readUnit(csbActor));
const sSys = E.sheetSummary(E.readUnit(sysActor));
assert.equal(sSys.atq, 11);
assert.equal(sSys.prec, 109);
assert.equal(sSys.esq, 24);
assert.deepEqual(sSys, sCsb);

/* 3. Import : un acteur CSB exporté devient un acteur du système, objets compris. */
const exported = {
  _id: "abc123", name: "Mercenaire", type: "character", img: "x.png", folder: "fold1", flags: { "fe-tactique": { supports: { zzz: "C" } } },
  prototypeToken: { name: "Mercenaire", bar1: { attribute: "props.pv" } },
  system: { template: C.TEMPLATE_IDS.unite, props: { ...props, pv: "18", calcul_csb: "ignoré", palier: 1 } },
  items: [
    { _id: "w1", name: "Épée bronze", type: "equippableItem", system: { template: C.TEMPLATE_IDS.arme, props: weaponProps } },
    { _id: "x1", name: "Sans modèle", type: "equippableItem", system: { props: { type_arme: "anima", pui: 3 } } }
  ]
};
const conv = convertActor(exported);
assert.equal(conv.type, "unite");
assert.equal(conv.system.pv, "18"); // nettoyé par migrateData (texte -> nombre)
assert.ok(!("calcul_csb" in conv.system));
assert.equal(conv.prototypeToken.bar1.attribute, "barre_pv");
assert.deepEqual(conv.flags, exported.flags);
assert.deepEqual(conv.items.map(i => i.type), ["arme", "tome"]);
assert.equal(csbType({ type: "_template", system: { props: {} } }), null);
const bundle = convertExport({
  format: "fe-tactique-monde",
  actors: [exported, { _id: "cv", name: "Convoi", type: "character", system: { template: C.TEMPLATE_IDS.convoi, props: { or: 300 } } }, { name: "Modèle", type: "_template", system: {} }],
  items: [{ _id: "k1", name: "Volant", type: "equippableItem", system: { template: C.TEMPLATE_IDS.motcle, props: { mc_cle: "volant" } } }, { name: "Autre chose", type: "equippableItem", system: { props: { foo: 1 } } }],
  folders: [{ _id: "fold1", name: "Armée", type: "Actor", folder: "absent" }, { _id: "j1", name: "Journal", type: "JournalEntry" }]
});
assert.deepEqual(bundle.actors.map(a => a.type), ["unite", "convoi"]);
assert.deepEqual(bundle.items.map(i => i.type), ["motcle"]);
assert.deepEqual(bundle.skipped, ["Autre chose"]);
assert.deepEqual(bundle.folders.map(f => [f._id, f.folder]), [["fold1", null]]);
assert.equal(bundle.actors[0].folder, "fold1");

/* 4. Export du monde côté module : seulement les fiches FE et leurs dossiers (parents compris). */
const doc = (o) => ({ ...o, toObject: () => ({ ...o }) });
const world = buildWorldExport({
  actors: [doc({ _id: "a", type: "character", folder: "f2", system: { template: C.TEMPLATE_IDS.unite, props: {} } }), doc({ _id: "b", type: "character", system: {} })],
  items: [doc({ _id: "i", type: "equippableItem", system: { template: C.TEMPLATE_IDS.arme, props: {} } })],
  folders: [doc({ id: "f1", _id: "f1", folder: null }), doc({ id: "f2", _id: "f2", folder: "f1" }), doc({ id: "f3", _id: "f3", folder: null })],
  isUnitActor: C.isUnitActor, isConvoi: C.isConvoi, itemCategory: E.itemCategory, version: "test"
});
assert.deepEqual(world.actors.map(a => a._id), ["a"]);
assert.deepEqual(world.items.map(i => i._id), ["i"]);
assert.deepEqual(world.folders.map(f => f._id).sort(), ["f1", "f2"]);

/* 5. Manifeste : types, scripts, styles et gabarits présents. */
const manifest = JSON.parse(fs.readFileSync("system.json", "utf8"));
assert.equal(manifest.id, C.MODULE_ID);
assert.deepEqual(Object.keys(manifest.documentTypes.Actor), ACTOR_TYPES);
assert.deepEqual(Object.keys(manifest.documentTypes.Item), ITEM_TYPES);
for (const f of [...manifest.esmodules, ...manifest.styles]) assert.ok(fs.existsSync(f), `${f} manquant`);
const sheetsSrc = fs.readFileSync("scripts/system/sheets.js", "utf8") + fs.readFileSync("scripts/system/main.js", "utf8");
for (const m of sheetsSrc.matchAll(/(?:TPL|MODULE_PATH\}\/templates)\}?\/([\w-]+\.hbs)/g)) assert.ok(fs.existsSync(`templates/${m[1]}`), `templates/${m[1]} manquant`);
for (const f of fs.readdirSync("templates")) {
  for (const m of fs.readFileSync(`templates/${f}`, "utf8").matchAll(/systems\/fe-tactique\/(templates\/[\w-]+\.hbs)/g)) assert.ok(fs.existsSync(m[1]), `${m[1]} manquant (dans ${f})`);
}
assert.equal(manifest.download.endsWith(`fe-tactique-systeme-${manifest.version}.zip`), true);

/* 6. Modèles de données : schéma construit et nettoyage des valeurs CSB (Foundry simulé). */
class Field { constructor(o) { this.options = o; } }
globalThis.foundry = {
  data: { fields: { NumberField: class extends Field {}, BooleanField: class extends Field {}, StringField: class extends Field {}, SchemaField: class extends Field { constructor(fields, o) { super(o); this.fields = fields; } } } },
  abstract: { TypeDataModel: class { static migrateData(s) { return s; } } },
  utils: { escapeHTML: s => s }
};
const DM = await import("../scripts/system/data-models.js");
const schema = DM.UniteData.defineSchema();
assert.deepEqual(Object.keys(schema), [...FIELDS.unite.map(e => e[0]), "barre_pv"]);
assert.deepEqual(Object.keys(schema.barre_pv.fields), ["value", "max"]);
assert.equal(schema.role.options.initial, "secondaire");
const cleaned = DM.UniteData.migrateData({ pv: "18", niveau: "", palier: 2, rang_epee: "Z", role: "ennemi" });
assert.equal(cleaned.pv, "18"); // texte numérique : laissé à NumberField, qui le convertit
assert.equal(cleaned.niveau, 1);
assert.equal(cleaned.palier, "2");
assert.equal(cleaned.rang_epee, "E");
assert.equal(DM.ITEM_MODELS.arme.migrateData({ equipee: "true" }).equipee, true);

console.log("system OK");
