// Compendiums du système : sources à jour, déclarés dans system.json, compilés, contenu valide.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";

const { PACKS } = await import("../scripts/system/packs.js");
const { FIELDS } = await import("../scripts/system/schema.js");
const manifest = JSON.parse(fs.readFileSync("system.json", "utf8"));

// 1. Déclarés dans system.json, avec leur base compilée
assert.deepEqual(manifest.packs.map(p => [p.name, p.path, p.type]), PACKS.map(p => [p.name, p.path, p.type]));
for (const p of PACKS) {
  assert.ok(fs.existsSync(path.join(p.path, "CURRENT")), `${p.path} non compilé (node tools/build-packs.mjs)`);
  assert.ok(fs.readdirSync(p.path).some(f => f.endsWith(".ldb")), `${p.path} vide`);
}
assert.deepEqual(manifest.packFolders[0].packs, PACKS.map(p => p.name));

// 2. Sources à jour : régénérées dans un dossier temporaire, elles doivent être identiques
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "fe-packs-"));
execFileSync(process.execPath, ["tools/build-packs.mjs", "--sources"], { env: { ...process.env, FE_PACKS_SOURCE: tmp }, stdio: "pipe" });
for (const p of PACKS) {
  const a = fs.readdirSync(path.join("packs/_source", p.name)).sort();
  const b = fs.readdirSync(path.join(tmp, p.name)).sort();
  assert.deepEqual(a, b, `${p.name} : fichiers différents, relance node tools/build-packs.mjs`);
  for (const f of a) {
    assert.equal(fs.readFileSync(path.join("packs/_source", p.name, f), "utf8"), fs.readFileSync(path.join(tmp, p.name, f), "utf8"), `${p.name}/${f} pas à jour`);
  }
}

// 3. Contenu : objets au format du système, rangés dans des dossiers ; macros ; journal
const read = (name) => fs.readdirSync(path.join("packs/_source", name)).map(f => JSON.parse(fs.readFileSync(path.join("packs/_source", name, f), "utf8")));
const cat = read("catalogue");
const items = cat.filter(d => d._key.startsWith("!items!"));
const folders = new Map(cat.filter(d => d._key.startsWith("!folders!")).map(d => [d._id, d]));
assert.ok(items.length > 100);
for (const it of items) {
  assert.ok(FIELDS[it.type], `${it.name} : type ${it.type}`);
  assert.equal(it.system.props, undefined, it.name);
  for (const k of Object.keys(it.system)) assert.ok(FIELDS[it.type].some(e => e[0] === k), `${it.name} : champ ${k} inconnu`);
  assert.ok(folders.has(it.folder), `${it.name} sans dossier`);
}
const pathOf = (id) => { const f = folders.get(id); return f ? [...(f.folder ? pathOf(f.folder) : []), f.name] : []; };
assert.deepEqual(pathOf(items.find(i => i.name === "Épée bronze").folder), ["Armes", "Épées"]);
assert.ok(items.filter(i => i.type === "classe").length >= 12);
const ids = new Set(cat.map(d => d._id));
assert.equal(ids.size, cat.length, "identifiants en double");
const macroPack = read("macros");
const macroFolders = new Map(macroPack.filter(d => d._key.startsWith("!folders!")).map(d => [d._id, d]));
const macros = macroPack.filter(d => d._key.startsWith("!macros!"));
assert.ok(macros.every(m => m.type === "script" && m.command.includes("game.system")));
// 0.7.1 : macros rangées par dossier
assert.ok(macros.every(m => macroFolders.has(m.folder)), "macro sans dossier");
assert.deepEqual([...macroFolders.values()].sort((a, b) => a.sort - b.sort).map(f => f.name), ["Combat", "Unités et progression", "Carte et affichage", "Campagne et MJ"]);
assert.equal(macroFolders.get(macros.find(m => m.name === "FE – Attaquer").folder).name, "Combat");
// 0.7.1 : les images du catalogue pointent vers le système, pas vers l'ancien module
assert.ok(cat.every(d => !String(d.img ?? "").startsWith("modules/")), "image en modules/");
assert.ok(!macros.some(m => m.name.includes("chapitre 1")));
const [journal] = read("regles");
assert.ok(journal.pages.length > 5 && journal.pages.every(p => p._key.startsWith(`!journal.pages!${journal._id}.`)));

console.log("packs OK");
