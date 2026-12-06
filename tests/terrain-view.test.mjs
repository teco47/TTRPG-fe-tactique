import assert from "node:assert/strict";
// Foundry simulé : grille carrée de 100 px, scène 5 × 3 cases décalée de (200, 100).
const settings = new Map();
const onChange = new Map();
const hooks = {};
globalThis.Hooks = { on: (h, f) => (hooks[h] ??= []).push(f), once() {} };
globalThis.foundry = { utils: {} };
globalThis.ui = { controls: null };
globalThis.game = {
  settings: {
    register: (m, k, d) => { settings.set(k, d.default); if (d.onChange) onChange.set(k, d.onChange); },
    get: (m, k) => settings.get(k),
    set: async (m, k, v) => { settings.set(k, v); onChange.get(k)?.(v); }
  }
};
const painted = [];
let legend = null;
globalThis.document = {
  getElementById: () => legend ? { remove: () => { legend = null; } } : null,
  createElement: () => ({}),
  body: { appendChild: (el) => { legend = el; } }
};
const S = 100;
const forest = { name: "Forêt du nord", testPoint: (p) => p.x < 400 && p.y < 200 };
const lake = { name: "Lac", flags: {}, testPoint: (p) => p.x >= 600 };
const scene = { regions: Object.assign([forest, lake], { contents: [forest, lake] }) };
globalThis.canvas = {
  ready: true, scene,
  dimensions: { sceneRect: { x: 200, y: 100, width: 500, height: 300 } },
  grid: {
    size: S, isGridless: false,
    getCenterPoint: ({ i, j }) => ({ x: j * S + S / 2, y: i * S + S / 2 }),
    getTopLeftPoint: ({ i, j }) => ({ x: j * S, y: i * S })
  },
  interface: { grid: {
    addHighlightLayer: () => ({}),
    clearHighlightLayer: () => { painted.length = 0; },
    highlightPosition: (name, o) => painted.push({ name, ...o })
  } }
};
const V = await import("../scripts/terrain-view.js");
const { TERRAIN_COLORS, TERRAINS } = await import("../scripts/config.js");
for (const t of Object.keys(TERRAINS)) assert.ok(Number.isInteger(TERRAIN_COLORS[t]), `couleur manquante : ${t}`);
V.registerTerrainViewSettings();
V.registerTerrainViewHooks();
assert.equal(settings.get("terrainView"), false);
assert.equal(settings.get("terrainViewAlpha"), 0.5);
// Éteint par défaut : rien n'est dessiné.
hooks.canvasReady.forEach(f => f());
assert.equal(painted.length, 0);
// Allumé : forêt (2 × 1 case), lac (1 × 3 cases), plaines sans couleur.
await V.toggleTerrainView();
assert.equal(settings.get("terrainView"), true);
const by = (c) => painted.filter(p => p.color === c);
assert.equal(by(TERRAIN_COLORS.foret).length, 2);
assert.equal(by(TERRAIN_COLORS.eau).length, 3);
assert.equal(painted.length, 5);
assert.ok(painted.every(p => p.alpha === 0.5 && p.name === "fe-terrain-view"));
assert.ok(painted.some(p => p.x === 200 && p.y === 100));
assert.match(legend.innerHTML, /Forêt.*Eau profonde/);
// Plaines colorées sur demande, opacité réglable.
await game.settings.set("fe-tactique", "terrainViewPlains", true);
await game.settings.set("fe-tactique", "terrainViewAlpha", 0.3);
assert.equal(painted.length, 15);
assert.ok(painted.every(p => p.alpha === 0.3));
// Éteint : tout disparaît.
await V.toggleTerrainView(false);
assert.equal(painted.length, 0);
assert.equal(legend, null);
console.log("terrain-view ok");
