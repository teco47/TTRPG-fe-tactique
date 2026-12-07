import assert from "node:assert/strict";
globalThis.Hooks = { on() {}, once() {} };
const B = await import("../scripts/phase-banner.js");

assert.equal(B.bannerKey({ flags: {} }), "");
assert.equal(B.bannerKey({ flags: { "fe-tactique": { battle: { turn: 3, phase: "ennemis" } } } }), "3-ennemis");
assert.equal(B.bannerKey({ flags: { "fe-tactique": { battle: { turn: "0", phase: "???" } } } }), "1-joueurs");
// Changer le chapitre ne change pas la clé
assert.equal(B.bannerKey({ flags: { "fe-tactique": { battle: { turn: 2, phase: "joueurs", chapter: "Autre" } } } }), "2-joueurs");

const h = B.bannerHTML({ phase: "ennemis", turn: 4 });
assert.match(h, /Phase Ennemie/); assert.match(h, /Tour 4/);
assert.match(B.bannerHTML({ phase: "<x>", turn: "<b>" }), /Phase Joueur/);
assert.doesNotMatch(B.bannerHTML({ turn: "<b>" }), /<b><\/?b>Tour/);
console.log("phase-banner OK");
