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
assert.equal(u.uCount, 15);
assert.ok(Math.abs(u.uFrom[0] - 0x40 / 255) < 1e-6);
assert.ok(Math.abs(u.uTo[9 * 3] - 0xe0 / 255) < 1e-6);
// Les 4 palettes FE ont 15 couleurs et la Base reprend les couleurs des sprites
assert.ok(def.palettes.every(p => p.colors.length === 15));
assert.ok(["#17edf7", "#269ef5", "#374fe0", "#383690"].every(c => def.palettes[0].colors.includes(c)));

// Recoloration : couleur exacte, couleur décalée dans la tolérance, couleur hors palette, transparent
const px = new Uint8ClampedArray([
  0x26, 0x9e, 0xf5, 255,   // bleu 2 -> rouge 2
  0x28, 0xa0, 0xf8, 255,   // bleu 2 en valeur GBA (écart 4) -> rouge 2
  0x10, 0x80, 0x10, 255,   // couleur hors palette : inchangée
  0x26, 0x9e, 0xf5, 0      // transparent : inchangé
]);
P.remapPixels(px, def, def.palettes[1]);
assert.deepEqual([...px.slice(0, 3)], [0xe0, 0x10, 0x10]);
assert.deepEqual([...px.slice(4, 7)], [0xe0, 0x10, 0x10]);
assert.deepEqual([...px.slice(8, 11)], [0x10, 0x80, 0x10]);
assert.deepEqual([...px.slice(12, 15)], [0x26, 0x9e, 0xf5]);
// Griser le reste : une couleur hors palette passe en gris
const gray = new Uint8ClampedArray([0x10, 0x80, 0x10, 255]);
P.remapPixels(gray, def, { ...P.findPalette(def, "grise"), grayRest: true });
assert.equal(gray[0], gray[1]); assert.equal(gray[1], gray[2]);

assert.deepEqual(P.countColors(new Uint8ClampedArray([1, 2, 3, 255, 1, 2, 3, 255, 9, 9, 9, 255, 0, 0, 0, 10])),
  [{ hex: "#010203", count: 2 }, { hex: "#090909", count: 1 }]);
assert.match(P.FRAGMENT_SHADER, /uniform vec3 uFrom\[32\]/);
assert.match(P.FRAGMENT_SHADER, /uBlock/);
assert.equal(def.tolerance, 16);
assert.equal(def.blockSize, 0);
assert.equal(P.normalizeData({ ...def, blockSize: 8 }).blockSize, 8);
assert.equal(P.normalizeData({ ...def, blockSize: 7 }).blockSize, 0);

// Détection de la taille des pixels : 32×16 fait de carrés 8×8 ; les bords ont une chrominance mélangée
// (comme un .webm décodé par le navigateur) mais une luminance exacte.
function sprite(w, h, k, blur) {
  const cols = [[0x26, 0x9e, 0xf5, 255], [0x40, 0x36, 0x37, 255], [0, 0, 0, 0], [0xf7, 0xf7, 0xce, 255]];
  const px = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const c = cols[(Math.floor(x / k) + 2 * Math.floor(y / k)) % 4];
    const p = (y * w + x) * 4;
    px.set(c, p);
    if (blur && c[3] && x % k === 0 && x > 0) { px[p] = Math.min(255, c[0] + 12); px[p + 2] = Math.max(0, c[2] - 30); px[p + 1] = c[1] - Math.round((0.299 * 12 - 0.114 * 30) / 0.587); }
  }
  return px;
}
const blurry = sprite(32, 16, 8, true);
assert.equal(P.detectBlock(blurry, 32, 16), 8);
assert.equal(P.detectBlock(sprite(32, 16, 1, false), 32, 16), 1);
assert.equal(P.detectBlock(new Uint8ClampedArray(64), 4, 4), null);
// Lire au centre de chaque carré redonne les couleurs exactes
const snapped = P.snapPixels(blurry.slice(), 32, 16, 8);
assert.deepEqual(P.countColors(snapped).map(c => c.hex).sort(), ["#269ef5", "#403637", "#f7f7ce"]);
assert.ok(P.countColors(blurry).length > 3);
console.log("palettes ok");
