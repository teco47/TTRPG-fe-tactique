// Groupes du catalogue (dossiers du compendium « FE – Catalogue »).
import assert from "node:assert/strict";
globalThis.Hooks = { once() {}, on() {} };
globalThis.CONST = { TOKEN_DISPOSITIONS: { FRIENDLY: 1, HOSTILE: -1 }, TOKEN_DISPLAY_MODES: { OWNER_HOVER: 20, HOVER: 30 }, DOCUMENT_OWNERSHIP_LEVELS: { OBSERVER: 2 } };
globalThis.foundry = { utils: { deepClone: x => structuredClone(x) } };
globalThis.game = { system: { id: "fe-tactique" }, items: [], actors: new Map(), folders: [] };
const C = await import("../scripts/config.js");
const S = await import("../scripts/setup.js");

// Un dossier « Armes » avec 9 sous-dossiers, dans l'ordre demandé (Griffes des invocations en 0.17.0)
const groups = S.catalogGroups();
const armes = groups.filter(([p]) => p[0] === "Armes").map(([p, l]) => [p[1], l.length]);
assert.deepEqual(armes.map(a => a[0]), ["Épées", "Lances", "Haches", "Arcs", "Tomes de Lumière", "Tomes de Ténèbres", "Tomes d'Anima", "Sceptres", "Griffes (invocations)"]);
assert.equal(armes.reduce((s, a) => s + a[1], 0), C.WEAPONS.length + C.TOMES.length + C.STAVES.length);
assert.ok(armes.every(([, n]) => n > 0));
assert.deepEqual(groups.filter(([p]) => p[0] !== "Armes" && p[0] !== "Traits").map(([p]) => p.join("/")), ["Objets", "Classes/Base", "Classes/Avancées", "Classes/Élites", "Mots-clés"]);
assert.equal(groups.find(([p]) => p.join("/") === "Classes/Avancées")[1].length, 18);
// Traits rangés en dossiers (18/12/2026) : Communs, Base › une classe par dossier, Partagés
const traitPaths = groups.filter(([p]) => p[0] === "Traits").map(([p]) => p.slice(1).join("/"));
assert.equal(traitPaths[0], "Communs");
assert.equal(traitPaths.at(-1), "Partagés");
assert.equal(traitPaths.at(-2), "Invocations"); // 0.17.0 : Tranche esprit du Spectre
assert.deepEqual(groups.find(([p]) => p.join("/") === "Traits/Invocations")[1].map(d => d.name), ["Tranche esprit"]);
assert.deepEqual(traitPaths.filter(p => p.startsWith("Base/")).map(p => p.slice(5)), Object.keys(C.CLASSES));
// 19/12/2026 : Avancée › une classe par dossier
assert.deepEqual(traitPaths.filter(p => p.startsWith("Avancée/")).map(p => p.slice(8)), Object.keys(C.ADVANCED_CLASSES));
assert.equal(groups.filter(([p]) => p[0] === "Traits").reduce((n, [, l]) => n + l.length, 0), C.TRAITS.length);
assert.deepEqual(groups.find(([p]) => p.join("/") === "Traits/Partagés")[1].map(d => d.name), ["Vision nocturne", "Canto inférieur", "Canto", "Forestier", "Miracle", "Flèche lourde", "Ralliement Précision", "Ralliement Résistance", "Soutien Protection", "Canto supérieur", "Ferveur de la lance", "Adepte du triangle"]);
for (const [path, list] of groups.filter(([p]) => p[0] === "Armes" && p[1] !== "Sceptres")) {
  const type = S.WEAPON_FOLDERS.find(([, l]) => l === path[1])[0];
  assert.ok(list.every(d => d.system.type_arme === type), path[1]);
}
// Macros : toutes passent par l'API du système
assert.ok(S.MACROS.length > 0);
assert.ok(S.macroData().every(m => m.type === "script" && m.command.includes(C.API_EXPR)));
console.log("catalog-folders ok");
