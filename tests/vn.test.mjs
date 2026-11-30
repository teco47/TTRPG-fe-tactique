import assert from "node:assert/strict";
const notes = [];
const staged = [];
let vnmActive = true;
globalThis.Hooks = { once() {}, on() {} };
globalThis.ui = { notifications: { warn: m => notes.push(["warn", m]), error: m => notes.push(["error", m]) } };
const api = { addCharacterToStage: async a => { staged.push(a.name); } };
globalThis.game = { modules: { get: id => id === "visual-novel-maker" ? { active: vnmActive, api } : null }, user: { isGM: false, character: null } };
const mine = { uuid: "A.1", name: "Mercenaire", isOwner: true };
const theirs = { uuid: "A.2", name: "Bandit", isOwner: false };
globalThis.canvas = { tokens: { controlled: [{ actor: mine }, { actor: mine }, { actor: theirs }] } };
const V = await import("../scripts/vn.js");
// Candidats : fiche > jetons (sans doublon) > personnage
assert.deepEqual(V.stageCandidates(theirs, [{ actor: mine }]).map(a => a.name), ["Bandit"]);
assert.deepEqual(V.stageCandidates(null, [{ actor: mine }, { actor: mine }, { actor: null }]).map(a => a.name), ["Mercenaire"]);
assert.deepEqual(V.stageCandidates(null, [], mine).map(a => a.name), ["Mercenaire"]);
assert.deepEqual(V.stageCandidates(null, [], null), []);
// Joueur : seules ses unités
await V.vnStage();
assert.deepEqual(staged, ["Mercenaire"]);
assert.equal(notes.length, 1);
// MJ : tout le monde
game.user.isGM = true; staged.length = 0;
await V.vnStage();
assert.deepEqual(staged, ["Mercenaire", "Bandit"]);
// Erreur de VNM : message d'aide, pas d'exception
api.addCharacterToStage = async () => { throw new Error("no session"); };
notes.length = 0; console.warn = () => {};
await V.vnStage(mine);
assert.equal(notes[0][0], "error");
// VNM inactif
vnmActive = false; notes.length = 0;
assert.equal(V.vnmApi(), null);
await V.vnStage(mine);
assert.match(notes[0][1], /pas actif/);
const f = V.alegreyaFont("modules/fe-tactique");
assert.equal(f.fonts[0].urls[0], "modules/fe-tactique/assets/fonts/Alegreya-VF.ttf");
assert.equal(f.fonts[1].style, "italic");
console.log("vn ok");
