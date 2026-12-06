import assert from "node:assert/strict";
globalThis.Hooks = { once() {}, on() {} };
globalThis.CONST = { TOKEN_DISPOSITIONS: { FRIENDLY: 1, HOSTILE: -1 }, TOKEN_DISPLAY_MODES: { OWNER_HOVER: 20, HOVER: 30 } };
globalThis.foundry = { utils: { deepClone: x => structuredClone(x) } };
const R = await import("../scripts/rules.js");
const C = await import("../scripts/config.js");

const pages = R.rulesPages();
assert.ok(pages.length >= 15);
assert.equal(new Set(pages.map(p => p.name)).size, pages.length, "noms de page uniques");
for (const p of pages) {
  assert.ok(p.html.length > 200, p.name);
  assert.ok(!/undefined|NaN|\[object|null/.test(p.html), `valeur manquante dans « ${p.name} »`);
  for (const tag of ["table", "ul", "ol", "tr", "td", "th", "h2", "h3", "p", "li", "blockquote"]) {
    const open = (p.html.match(new RegExp(`<${tag}[ >]`, "g")) ?? []).length;
    const close = (p.html.match(new RegExp(`</${tag}>`, "g")) ?? []).length;
    assert.equal(open, close, `<${tag}> dans « ${p.name} »`);
  }
}
const byName = Object.fromEntries(pages.map(p => [p.name, p.html]));
// Triangle : Anima vert, Ténèbres bleu (0.21.1), et la page suit config.js
assert.equal(C.WEAPON_TYPES.anima.color, "vert");
assert.match(byName["Triangle des armes"], /<b>Vert<\/b><\/td><td>Hache<\/td><td>Anima<\/td>/);
assert.match(byName["Triangle des armes"], /<b>Bleu<\/b><\/td><td>Lance<\/td><td>Ténèbres<\/td>/);
// Toutes les classes, armes, tomes, sceptres et traits sont dans le journal
for (const nom of Object.keys(C.CLASSES)) assert.ok(byName["Classes et promotions"].includes(`<b>${nom}</b>`), nom);
const esc = (s) => s.replace(/'/g, "&#39;");
for (const w of [...C.WEAPONS, ...C.TOMES]) assert.ok(byName["Catalogue des armes"].includes(`<b>${esc(w.nom)}</b>`), w.nom);
for (const s of C.STAVES) assert.ok(byName["Sceptres et objets"].includes(`<b>${esc(s.nom)}</b>`), s.nom);
for (const t of C.TRAITS) assert.ok(byName["Traits"].includes(`<b>${esc(t.nom)}</b>`), t.nom);
// Chiffres clés
assert.match(byName["Classes et promotions"], /<td><b>Soldat<\/b><\/td><td>\+6<\/td><td>\+1<\/td><td>−2<\/td><td>\+3<\/td>/);
assert.match(byName["Terrain et déplacement"], /<td><b>Montagne<\/b><\/td><td>5<\/td><td>✕<\/td><td>✕<\/td><td>✕<\/td><td>1<\/td>/);
assert.match(byName["Le combat"], /au moins <b>6<\/b>/);

// Données Foundry
const data = R.rulesJournalData({ version: "9.9.9" });
assert.equal(data.name, R.RULES_JOURNAL_NAME);
assert.equal(data.ownership.default, 2);
assert.equal(data.pages.length, pages.length);
assert.equal(data.pages[0].type, "text");
assert.equal(data.pages[0].text.format, 1);
assert.ok(data.pages.every(p => p.flags["fe-tactique"].rules));

// Mise à jour d'un journal existant : seules les pages du module bougent
const S = await import("../scripts/setup.js");
const existing = [
  { id: "a", name: "Introduction", flags: { "fe-tactique": { rules: true } } },
  { id: "b", name: "Ancienne page", flags: { "fe-tactique": { rules: true } } },
  { id: "c", name: "Notes du MJ", flags: {} }
];
const ops = S.rulesPageOps(existing, data.pages);
assert.deepEqual(ops.remove, ["b"]);
assert.equal(ops.update.length, 1); assert.equal(ops.update[0]._id, "a");
assert.equal(ops.create.length, data.pages.length - 1);
assert.ok(!ops.create.some(p => p.name === "Introduction"));
assert.ok(S.MACROS.some(([n, , c]) => n === "FE – Règles du jeu" && c.includes(".rules()")));
console.log("rules.test ok");
