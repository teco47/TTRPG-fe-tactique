// Module FE Palettes : branchement Foundry (filtre posé/retiré sur le jeton, macro, choix par la disposition), avec des doublures.
import assert from "node:assert/strict";
const hooks = {};
const settings = {};
const notes = [];
globalThis.Hooks = { once: (n, f) => (hooks[n] ??= []).push(f), on: (n, f) => (hooks[n] ??= []).push(f) };
class Filter { constructor(v, f, u) { this.uniforms = u; this.destroyed = false; } destroy() { this.destroyed = true; } }
class BaseTexture { scaleMode = 1; mipmap = 1; setStyle(s, m) { this.scaleMode = s; this.mipmap = m; } }
globalThis.PIXI = { Filter, SCALE_MODES: { NEAREST: 0, LINEAR: 1 }, MIPMAP_MODES: { OFF: 0 } };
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
  const token = { document: doc, mesh: { filters: null, texture: { baseTexture: new BaseTexture() } } };
  doc.object = token;
  return token;
}
const ally = makeToken(1), foe = makeToken(-1), other = makeToken(-1, false);
globalThis.canvas = { tokens: { placeables: [ally, foe, other], controlled: [] }, app: { renderer: { resolution: 1 } } };

await import("../modules/fe-palettes/scripts/main.js");
hooks.init.forEach(f => f());
await Promise.all(hooks.ready.map(f => f()));
assert.equal(macros.length, 1);
assert.match(macros[0].command, /api\?\.choose\(\)/);
assert.equal(settings.macroCreated.value, true);

const ourFilter = t => t.mesh._fePalette?.filter;
hooks.canvasReady.forEach(f => f());
assert.equal(ally.mesh.filters, null, "rien par défaut");

// Macro : palette Ennemie sur l'allié sélectionné
canvas.tokens.controlled = [ally];
await module.api.setPalette("Ennemie");
assert.equal(ally.document.flags["fe-palettes"].palette, "ennemie");
assert.equal(ally.mesh.filters.length, 1);
assert.equal(ally.mesh.texture.baseTexture.scaleMode, 0, "pixel art : pas de lissage");
assert.equal(ourFilter(ally).uniforms.uCount, 15);
assert.ok(Math.abs(ourFilter(ally).uniforms.uTo[9 * 3] - 0xe0 / 255) < 1e-6);

// Un autre filtre (Token Magic…) est conservé
const other1 = {};
ally.mesh.filters = [other1, ...ally.mesh.filters];
hooks.refreshToken.forEach(f => f(ally));
assert.equal(ally.mesh.filters.length, 2);

// Couleurs d'origine : filtre retiré, l'autre reste
await module.api.setPalette("base");
assert.deepEqual(ally.mesh.filters, [other1]);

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
assert.ok(ourFilter(foe), "hostile -> Neutre");
assert.ok(Math.abs(ourFilter(foe).uniforms.uTo[9 * 3] - 0x18 / 255) < 1e-6);
// Retirer le choix : l'allié revient à sa disposition (aucune palette)
await module.api.setPalette(null, [ally]);
assert.equal(ourFilter(ally), undefined);
// Modifier une couleur met à jour les jetons déjà recoloriés
data.palettes[2].colors[0] = "#000000";
await game.settings.set("fe-palettes", "data", data);
assert.equal(ourFilter(foe).uniforms.uTo[0], 0);

// Éditeur : le tableau se construit (une colonne par palette, une ligne par couleur)
const { PaletteEditor } = await import("../modules/fe-palettes/scripts/editor.js");
const ed = new PaletteEditor();
const html = await ed._renderHTML();
assert.equal((html.match(/class="fe-pal-hex"/g) || []).length, 4 * 15);
assert.match(html, /value="Grisé"/);
assert.match(html, /data-action="pickImage"/);
console.log("palettes-foundry ok");
