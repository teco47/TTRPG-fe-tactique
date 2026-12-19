// Module FE Palettes : branchement Foundry (filtre posé/retiré sur le jeton, macro, choix par la disposition), avec des doublures.
import assert from "node:assert/strict";
const hooks = {};
const settings = {};
const notes = [];
globalThis.Hooks = { once: (n, f) => (hooks[n] ??= []).push(f), on: (n, f) => (hooks[n] ??= []).push(f) };
let uid = 0, renders = 0;
class BaseTexture { uid = ++uid; valid = true; dirtyId = 1; resolution = 1; realWidth = 16; realHeight = 16; resource = null; }
const tex = () => ({ baseTexture: new BaseTexture(), width: 16, height: 16, frame: { x: 0, y: 0, width: 16, height: 16 }, _uvs: { x0: 0, y0: 0, x1: 1, y1: 0, x2: 1, y2: 1, x3: 0, y3: 1 } });
class RenderTexture { destroyed = false; static create(o) { const t = new RenderTexture(); t.opts = o; return t; } destroy() { this.destroyed = true; } }
class Geometry { addAttribute() { return this; } addIndex() { return this; } destroy() {} }
class Mesh { constructor(g, sh) { this.geometry = g; this.shader = sh; } destroy() { this.destroyed = true; } }
globalThis.PIXI = { RenderTexture, Geometry, Mesh, Shader: { from: (v, f, u) => ({ uniforms: u }) }, SCALE_MODES: { NEAREST: 0, LINEAR: 1 }, UPDATE_PRIORITY: { LOW: -25 } };
class AppV2 { constructor() {} render() { return this; } }
globalThis.foundry = {
  applications: { api: { ApplicationV2: AppV2, DialogV2: { wait: async () => "ennemie" } } },
  utils: { deepClone: o => structuredClone(o), escapeHTML: s => String(s) }
};
const macros = [];
globalThis.Macro = { create: async d => { macros.push(d); } };
const module = {};
globalThis.game = {
  user: { isGM: true },
  macros: { some: f => macros.some(m => f({ getFlag: (s, k) => m.flags?.[s]?.[k] })) },
  modules: { get: () => module },
  settings: {
    register: (m, k, o) => { settings[k] = { ...o, value: structuredClone(o.default) }; },
    registerMenu: () => {},
    get: (m, k) => settings[k].value,
    set: async (m, k, v) => { settings[k].value = v; settings[k].onChange?.(v); }
  }
};
globalThis.ui = { notifications: { warn: m => notes.push(m), info: m => notes.push(m), error: m => notes.push(m) } };

function makeToken(disposition, owner = true) {
  const doc = {
    disposition, isOwner: owner, flags: {},
    getFlag(s, k) { return this.flags[s]?.[k]; },
    async setFlag(s, k, v) { (this.flags[s] ??= {})[k] = v; hooks.updateToken.forEach(f => f(this, {})); },
    async unsetFlag(s, k) { delete this.flags[s]?.[k]; hooks.updateToken.forEach(f => f(this, {})); }
  };
  const orig = tex();
  const token = { document: doc, orig, mesh: { texture: orig } };
  doc.object = token;
  return token;
}
const ally = makeToken(1), foe = makeToken(-1), other = makeToken(-1, false);
let tickFn = null;
globalThis.canvas = { tokens: { placeables: [ally, foe, other], controlled: [] },
  app: { renderer: { resolution: 1, render: () => { renders++; } }, ticker: { add: f => { tickFn = f; } } } };

await import("../modules/fe-palettes/scripts/main.js");
hooks.init.forEach(f => f());
await Promise.all(hooks.ready.map(f => f()));
assert.equal(macros.length, 1);
assert.match(macros[0].command, /api\?\.choose\(\)/);
assert.equal(settings.macroCreated.value, true);

const swapOf = t => t.mesh._fePalette?.entry.swap;
const recolored = t => t.mesh.texture !== t.orig;
hooks.canvasReady.forEach(f => f());
assert.equal(recolored(ally), false, "rien par défaut");

// Macro : palette Ennemie sur l'allié sélectionné -> le jeton affiche une texture recoloriée
canvas.tokens.controlled = [ally];
await module.api.setPalette("Ennemie");
assert.equal(ally.document.flags["fe-palettes"].palette, "ennemie");
assert.ok(recolored(ally));
assert.equal(ally.mesh.texture, swapOf(ally).texture);
assert.equal(swapOf(ally).texture.opts.scaleMode, 0, "pixel art : pas de lissage");
assert.equal(swapOf(ally).uniforms.uSampler, ally.orig, "lit l'image d'origine");
assert.equal(swapOf(ally).mesh.shader.uniforms.uCount, 15);
assert.ok(Math.abs(swapOf(ally).mesh.shader.uniforms.uTo[9 * 3] - 0xe0 / 255) < 1e-6);
assert.ok(typeof tickFn === "function");

// Vidéo : redessinée seulement quand une nouvelle image arrive
const before = renders;
tickFn(); assert.equal(renders, before);
ally.orig.baseTexture.dirtyId++;
tickFn(); assert.equal(renders, before + 1);
// Rafraîchir n'empile rien et garde l'image d'origine
hooks.refreshToken.forEach(f => f(ally));
assert.equal(ally.mesh._fePalette.orig, ally.orig);

// Couleurs d'origine : texture d'origine remise, texture recoloriée libérée au tick suivant
const used = swapOf(ally);
await module.api.setPalette("base");
assert.equal(ally.mesh.texture, ally.orig);
tickFn();
assert.equal(used.texture.destroyed, true);

// Fenêtre de la macro
await module.api.choose([ally]);
assert.equal(ally.document.flags["fe-palettes"].palette, "ennemie");

// Jeton d'un autre joueur ignoré
notes.length = 0;
await module.api.setPalette("Neutre", [other]);
assert.equal(other.document.flags["fe-palettes"], undefined);
assert.equal(notes.length, 1);

// Palette inconnue
notes.length = 0;
await module.api.setPalette("Violette", [foe]);
assert.match(notes[0], /aucune palette/);

// Automatique selon la disposition, mis à jour quand les réglages changent
const data = structuredClone(settings.data.value);
data.auto.hostile = "neutre";
await game.settings.set("fe-palettes", "data", data);
assert.ok(recolored(foe), "hostile -> Neutre");
assert.ok(Math.abs(swapOf(foe).mesh.shader.uniforms.uTo[9 * 3] - 0x18 / 255) < 1e-6);
// Retirer le choix : l'allié revient à sa disposition (aucune palette)
await module.api.setPalette(null, [ally]);
assert.equal(recolored(ally), false);
// Modifier une couleur met à jour les jetons déjà recoloriés ; taille de pixel imposée
data.palettes[2].colors[9] = "#000000";
data.blockSize = 8;
await game.settings.set("fe-palettes", "data", data);
assert.equal(swapOf(foe).mesh.shader.uniforms.uTo[9 * 3], 0);
assert.equal(swapOf(foe).mesh.shader.uniforms.uBlock, 8);
assert.equal(foe.mesh._fePalette.orig, foe.orig, "repart toujours de l'image d'origine");

// Éditeur : le tableau se construit (une colonne par palette, une ligne par couleur)
const { PaletteEditor } = await import("../modules/fe-palettes/scripts/editor.js");
const ed = new PaletteEditor();
const html = await ed._renderHTML();
assert.equal((html.match(/class="fe-pal-hex"/g) || []).length, 4 * 15);
assert.match(html, /value="Grisé"/);
assert.match(html, /data-action="pickImage"/);
console.log("palettes-foundry ok");
