import assert from "node:assert/strict";
globalThis.Hooks = { once() {}, on() {} };
globalThis.CONST = { TOKEN_DISPOSITIONS: { FRIENDLY: 1, HOSTILE: -1 }, TOKEN_DISPLAY_MODES: { OWNER_HOVER: 20, HOVER: 30 }, DOCUMENT_OWNERSHIP_LEVELS: { OBSERVER: 2 } };
globalThis.foundry = { utils: { deepClone: x => structuredClone(x) } };
const T = await import("../scripts/csb-templates.js");
const C = await import("../scripts/config.js");
const pack = T.buildTemplates();
const tplDoc = (t, docName) => ({ id: t.id, documentName: docName, system: { ...t.data, templateSystemUniqueVersion: 42 } });

// Monde simulé : dossiers et objets de la 0.22.0 (FE – Catalogue > Armes / Tomes / Sceptres / …)
let nextId = 1;
const folders = [], items = [];
const tplItems = new Map(pack.items.map(t => [t.id, tplDoc(t, "Item")]));
const findItem = (id) => items.find(i => i.id === id);
class FakeFolder {
  constructor(d) { Object.assign(this, { sorting: "a", sort: 0, ...d }); this.id = `f${nextId++}`; }
  get folder() { return folders.find(f => f.id === this._parent) ?? null; }
  set folder(v) { this._parent = v; }
  async update(u) { Object.assign(this, u); }
  async delete() { folders.splice(folders.indexOf(this), 1); }
}
const mkItem = (d) => {
  const it = { ...d, id: `i${nextId++}`, getFlag: (m, k) => d.flags?.[m]?.[k] };
  Object.defineProperty(it, "folder", { get() { return folders.find(f => f.id === this._folder) ?? null; }, set(v) { this._folder = v; }, enumerable: true });
  it.folder = d.folder;
  return it;
};
globalThis.Folder = { create: async (d) => { const f = new FakeFolder(d); folders.push(f); return f; } };
globalThis.Item = {
  createDocuments: async (list) => list.forEach(d => items.push(mkItem(d))),
  updateDocuments: async (list) => list.forEach(u => { const i = findItem(u._id); if ("folder" in u) i.folder = u.folder; })
};
globalThis.game = {
  items: Object.assign(items, { get: (id) => tplItems.get(id) ?? findItem(id), contents: items }),
  actors: new Map(), folders
};
const S = await import("../scripts/setup.js");

// Groupes : un dossier « Armes » avec 8 sous-dossiers, dans l'ordre demandé
const groups = S.catalogGroups();
const armes = groups.filter(([p]) => p[0] === "Armes").map(([p, l]) => [p[1], l.length]);
assert.deepEqual(armes.map(a => a[0]), ["Épées", "Lances", "Haches", "Arcs", "Tomes de Lumière", "Tomes de Ténèbres", "Tomes d'Anima", "Sceptres"]);
assert.equal(armes.reduce((s, a) => s + a[1], 0), C.WEAPONS.length + C.TOMES.length + C.STAVES.length);
assert.ok(armes.every(([, n]) => n > 0));
assert.deepEqual(groups.filter(([p]) => p[0] !== "Armes").map(([p]) => p.join("/")), ["Objets", "Traits", "Classes", "Mots-clés"]);
for (const [path, list] of groups.filter(([p]) => p[0] === "Armes" && p[1] !== "Sceptres")) {
  const type = S.WEAPON_FOLDERS.find(([, l]) => l === path[1])[0];
  assert.ok(list.every(d => d.system.props.type_arme === type), path[1]);
}

// Migration du monde : les objets des anciens dossiers sont déplacés, pas recréés
const root = await Folder.create({ name: "FE – Catalogue", type: "Item", folder: null });
const old = {};
for (const n of ["Armes", "Tomes", "Sceptres"]) old[n] = await Folder.create({ name: n, type: "Item", folder: root.id });
const epee = mkItem({ name: "Épée fer", folder: old.Armes.id, flags: { "fe-tactique": { catalog: "arme" } } }); items.push(epee);
const feu = mkItem({ name: "Feu", folder: old.Tomes.id }); items.push(feu);
const soin = mkItem({ name: "Soin", folder: old.Sceptres.id }); items.push(soin);
const perso = mkItem({ name: "Ma lame maison", folder: old.Tomes.id }); items.push(perso);
await S.installCatalog();
const path = (f) => f ? [...path(f.folder), f.name] : [];
assert.deepEqual(path(epee.folder), ["FE – Catalogue", "Armes", "Épées"]);
assert.deepEqual(path(feu.folder), ["FE – Catalogue", "Armes", "Tomes d'Anima"]);
assert.deepEqual(path(soin.folder), ["FE – Catalogue", "Armes", "Sceptres"]);
assert.equal(items.filter(i => i.name === "Épée fer").length, 1);
assert.equal(items.filter(i => i.name === "Feu").length, 1);
// « Tomes » garde l'objet ajouté à la main ; « Sceptres » (vide) disparaît ; « Armes » reste le dossier parent
assert.ok(folders.includes(old.Tomes) && path(perso.folder).join("/") === "FE – Catalogue/Tomes");
assert.ok(!folders.includes(old.Sceptres));
assert.equal(old.Armes.sorting, "m");
const subs = folders.filter(f => f.folder?.id === old.Armes.id).sort((a, b) => a.sort - b.sort).map(f => f.name);
assert.deepEqual(subs, ["Épées", "Lances", "Haches", "Arcs", "Tomes de Lumière", "Tomes de Ténèbres", "Tomes d'Anima", "Sceptres"]);
// Relancer l'installation ne crée ni doublon ni dossier en plus
const nF = folders.length, nI = items.length;
await S.installCatalog();
assert.equal(folders.length, nF); assert.equal(items.length, nI);
// Compendium : mêmes dossiers, les objets du module y sont rangés (mis à jour, pas recréés)
{
  const pf = [], pi = [];
  const cp = { collection: "world.fe-catalogue", locked: false, folders: pf, getDocuments: async () => pi, getIndex: async () => {} };
  globalThis.game.packs = { get: () => cp };
  globalThis.Folder.create = async (d, o) => { const f = new FakeFolder(d); (o?.pack ? pf : folders).push(f); f.delete = async () => pf.splice(pf.indexOf(f), 1); return f; };
  const getF = (id) => pf.find(f => f.id === id);
  const mk = (d) => { const it = { ...d, id: `p${nextId++}`, getFlag: (m, k) => d.flags?.[m]?.[k] }; return it; };
  const oldTomes = await Folder.create({ name: "Tomes", type: "Item", folder: null }, { pack: 1 });
  pi.push(mk({ name: "Feu", folder: oldTomes.id, flags: { "fe-tactique": { catalog: "tome" } } }));
  globalThis.Item.createDocuments = async (list, o) => list.forEach(d => pi.push(mk(d)));
  globalThis.Item.updateDocuments = async (list, o) => list.forEach(u => { const i = pi.find(x => x.id === u._id); i.folder = u.folder; });
  await S.installCompendium();
  const pathP = (id) => { const f = getF(id); return f ? [...pathP(f._parent), f.name] : []; };
  assert.deepEqual(pathP(pi.find(i => i.name === "Feu").folder), ["Armes", "Tomes d'Anima"]);
  assert.equal(pi.filter(i => i.name === "Feu").length, 1);
  assert.ok(!pf.includes(oldTomes));
  assert.deepEqual(pathP(pi.find(i => i.name === "Hache fer")?.folder ?? pi.find(i => i.flags?.["fe-tactique"]?.catalog === "arme" && i.system.props.type_arme === "hache").folder).slice(0, 2), ["Armes", "Haches"]);
  assert.equal(pf.filter(f => !f._parent).map(f => f.name).join(","), "Armes,Objets,Traits,Classes,Mots-clés");
}
// Compendium « FE – Armes » : un dossier par catégorie au premier niveau, armes seulement, verrouillé ensuite
{
  const pf = [], pi = []; let conf = {};
  const cp = { collection: "world.fe-armes", get locked() { return !!conf.locked; }, get sortingMode() { return conf.sorting ?? "a"; }, configure: async (c) => Object.assign(conf, c), folders: pf, getDocuments: async () => pi, getIndex: async () => {} };
  globalThis.game.packs = { get: () => cp };
  globalThis.Folder.create = async (d) => { const f = new FakeFolder(d); pf.push(f); return f; };
  const mk = (d) => ({ ...d, id: `w${nextId++}`, getFlag: (m, k) => d.flags?.[m]?.[k] });
  globalThis.Item.createDocuments = async (list) => list.forEach(d => pi.push(mk(d)));
  globalThis.Item.updateDocuments = async (list) => list.forEach(u => Object.assign(pi.find(x => x.id === u._id), u));
  await S.installWeaponCompendium();
  assert.deepEqual(pf.sort((a, b) => a.sort - b.sort).map(f => f.name), ["Épées", "Lances", "Haches", "Arcs", "Tomes de Lumière", "Tomes de Ténèbres", "Tomes d'Anima", "Sceptres"]);
  assert.equal(pi.length, C.WEAPONS.length + C.TOMES.length + C.STAVES.length);
  assert.equal(conf.locked, true); assert.equal(conf.sorting, "m");
  await S.installWeaponCompendium();
  assert.equal(pi.length, C.WEAPONS.length + C.TOMES.length + C.STAVES.length);
  assert.equal(pf.length, 8);
}
// Compendium « FE – Macros » : toutes les macros du module, recréées si supprimées, sans doublon
{
  const pm = []; let conf = {};
  const cp = { collection: "world.fe-macros", get locked() { return !!conf.locked; }, configure: async (c) => Object.assign(conf, c), getDocuments: async () => pm, getIndex: async () => {} };
  globalThis.game.packs = { get: () => cp };
  globalThis.Macro = {
    createDocuments: async (list) => list.forEach(d => pm.push({ ...d, id: `m${nextId++}` })),
    updateDocuments: async (list) => list.forEach(u => Object.assign(pm.find(x => x.id === u._id), u))
  };
  await S.installMacroCompendium();
  assert.equal(pm.length, S.MACROS.length);
  assert.ok(pm.every(m => m.type === "script" && m.command.includes('(game.system.id === "fe-tactique" ? game.system : game.modules.get("fe-tactique")).api')));
  assert.equal(conf.locked, true);
  pm.splice(pm.findIndex(m => m.name === "FE – Attaquer"), 1);
  await S.installMacroCompendium();
  assert.equal(pm.length, S.MACROS.length);
  assert.equal(pm.filter(m => m.name === "FE – Attaquer").length, 1);
}
console.log("catalog-folders ok");
