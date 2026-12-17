// Groupes du catalogue (dossiers du compendium « FE – Catalogue »).
import assert from "node:assert/strict";
globalThis.Hooks = { once() {}, on() {} };
globalThis.CONST = { TOKEN_DISPOSITIONS: { FRIENDLY: 1, HOSTILE: -1 }, TOKEN_DISPLAY_MODES: { OWNER_HOVER: 20, HOVER: 30 }, DOCUMENT_OWNERSHIP_LEVELS: { OBSERVER: 2 } };
globalThis.foundry = { utils: { deepClone: x => structuredClone(x) } };
globalThis.game = { system: { id: "fe-tactique" }, items: [], actors: new Map(), folders: [] };
const C = await import("../scripts/config.js");
const S = await import("../scripts/setup.js");

// Un dossier « Armes » avec 8 sous-dossiers, dans l'ordre demandé
const groups = S.catalogGroups();
const armes = groups.filter(([p]) => p[0] === "Armes").map(([p, l]) => [p[1], l.length]);
assert.deepEqual(armes.map(a => a[0]), ["Épées", "Lances", "Haches", "Arcs", "Tomes de Lumière", "Tomes de Ténèbres", "Tomes d'Anima", "Sceptres"]);
assert.equal(armes.reduce((s, a) => s + a[1], 0), C.WEAPONS.length + C.TOMES.length + C.STAVES.length);
assert.ok(armes.every(([, n]) => n > 0));
assert.deepEqual(groups.filter(([p]) => p[0] !== "Armes").map(([p]) => p.join("/")), ["Objets", "Traits", "Classes", "Mots-clés"]);
for (const [path, list] of groups.filter(([p]) => p[0] === "Armes" && p[1] !== "Sceptres")) {
  const type = S.WEAPON_FOLDERS.find(([, l]) => l === path[1])[0];
  assert.ok(list.every(d => d.system.type_arme === type), path[1]);
}
// Macros : toutes passent par l'API du système
assert.ok(S.MACROS.length > 0);
assert.ok(S.macroData().every(m => m.type === "script" && m.command.includes(C.API_EXPR)));
console.log("catalog-folders ok");
