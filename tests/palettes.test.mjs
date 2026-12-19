// Module FE Palettes : fonctions pures (données, recherche de palette, recoloration CPU identique au shader).
import assert from "node:assert/strict";
import * as P from "../modules/fe-palettes/scripts/core.js";

assert.equal(P.normalizeHex("#ABC"), "#aabbcc");
assert.equal(P.normalizeHex("17EDF7"), "#17edf7");
assert.equal(P.normalizeHex("bleu"), null);
assert.deepEqual(P.hexToRgb("#269ef5"), [38, 158, 245]);
assert.equal(P.rgbToHex(38, 158, 245), "#269ef5");

// Normalisation : base en tête, longueurs alignées, ids uniques, dispositions valides
const d = P.normalizeData({
  tolerance: 500,
  palettes: [
    { name: "Bleus", colors: ["#111111", "#222222", "zz"] },
    { name: "Ennemie", colors: ["#aa0000"] },
    { name: "Ennemie", colors: ["#00aa00", "#00bb00", "#00cc00"], grayRest: true }
  ],
  auto: { hostile: "ennemie", friendly: "base", neutral: "inconnue" }
});
assert.equal(d.tolerance, 128);
assert.equal(d.palettes[0].id, "base");
assert.deepEqual(d.palettes[0].colors, ["#111111", "#222222"]);
assert.deepEqual(d.palettes[1].colors, ["#aa0000", "#222222"]);
assert.deepEqual(d.palettes.map(p => p.id), ["base", "ennemie", "ennemie-2"]);
assert.equal(d.palettes[2].grayRest, true);
assert.deepEqual(d.auto, { friendly: "", neutral: "", hostile: "ennemie", secret: "" });
assert.equal(P.normalizeData(null).palettes.length, 4);

// Recherche par nom sans casse ni accent
const def = P.normalizeData(P.defaultData());
assert.equal(P.findPalette(def, "grise").name, "Grisé");
assert.equal(P.findPalette(def, "ENNEMIE").id, "ennemie");
assert.equal(P.findPalette(def, "Grisé").id, "grise");
assert.equal(P.findPalette(def, "rien"), null);

// Choix du jeton > disposition ; "base" force les couleurs d'origine
def.auto.hostile = "ennemie";
assert.equal(P.resolvePaletteId(def, undefined, -1), "ennemie");
assert.equal(P.resolvePaletteId(def, "neutre", -1), "neutre");
assert.equal(P.resolvePaletteId(def, "base", -1), null);
assert.equal(P.resolvePaletteId(def, undefined, 1), null);
assert.equal(P.isIdentity(def, def.palettes[0]), true);
assert.equal(P.isIdentity(def, def.palettes[1]), false);

// Uniformes
const u = P.buildUniforms(def, def.palettes[1]);
assert.equal(u.uCount, 4);
assert.ok(Math.abs(u.uFrom[0] - 0x17 / 255) < 1e-6);
assert.ok(Math.abs(u.uTo[3] - 0xf0 / 255) < 1e-6);

// Recoloration : couleur exacte, couleur décalée dans la tolérance, couleur hors palette, transparent
const px = new Uint8ClampedArray([
  0x26, 0x9e, 0xf5, 255,   // bleu moyen -> rouge moyen
  0x28, 0xa0, 0xf3, 255,   // bleu moyen décalé de 2 -> rouge moyen
  64, 54, 55, 255,         // contour : inchangé
  0x26, 0x9e, 0xf5, 0      // transparent : inchangé
]);
P.remapPixels(px, def, def.palettes[1]);
assert.deepEqual([...px.slice(0, 3)], [0xf0, 0x50, 0x4a]);
assert.deepEqual([...px.slice(4, 7)], [0xf0, 0x50, 0x4a]);
assert.deepEqual([...px.slice(8, 11)], [64, 54, 55]);
assert.deepEqual([...px.slice(12, 15)], [0x26, 0x9e, 0xf5]);
// Grisé : le contour passe en gris
const gray = new Uint8ClampedArray([64, 54, 55, 255]);
P.remapPixels(gray, def, P.findPalette(def, "grise"));
assert.equal(gray[0], gray[1]); assert.equal(gray[1], gray[2]);

assert.deepEqual(P.countColors(new Uint8ClampedArray([1, 2, 3, 255, 1, 2, 3, 255, 9, 9, 9, 255, 0, 0, 0, 10])),
  [{ hex: "#010203", count: 2 }, { hex: "#090909", count: 1 }]);
assert.match(P.FRAGMENT_SHADER, /uniform vec3 uFrom\[32\]/);
console.log("palettes ok");
