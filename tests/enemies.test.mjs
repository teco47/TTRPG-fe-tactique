// Générateur d'ennemis : toutes les classes, tous les parcours (0.22.0).
import assert from "node:assert/strict";
globalThis.Hooks = { once() {}, on() {} };
globalThis.CONST = { TOKEN_DISPOSITIONS: { FRIENDLY: 1, HOSTILE: -1, NEUTRAL: 0 }, TOKEN_DISPLAY_MODES: { OWNER_HOVER: 20, HOVER: 30 } };
globalThis.foundry = { utils: { deepClone: x => structuredClone(x), escapeHTML: s => s } };
globalThis.ui = { notifications: { info() {}, warn() {} } };
globalThis.Folder = { create: async () => ({ id: "f" }) };
globalThis.game = { system: { id: "fe-tactique" }, items: new Map(), actors: new Map(), folders: [], settings: { get: () => false }, user: { isGM: true } };
let actor = null;
globalThis.Actor = { create: async (d) => (actor = {
  ...d, items: [], effects: [],
  createEmbeddedDocuments: async (_t, list) => { actor.items.push(...list.map((x, i) => ({ ...x, id: `i${i}`, uuid: `i${i}`, update: async () => {} }))); },
  update: async (c) => { for (const [k, v] of Object.entries(c)) if (k === "flags.fe-tactique") Object.assign(actor.flags["fe-tactique"], v); }
}) };

const C = await import("../scripts/config.js");
const L = await import("../scripts/class-line.js");
const G = await import("../scripts/enemies.js");
const W = await import("../scripts/gen-window.js");
const E = await import("../scripts/engine.js");
const { spriteClassOf, classSprite } = await import("../scripts/sprites.js");

// Parcours
assert.deepEqual(Object.values(L.CLASSES_BY_TIER).map(l => l.length), [12, 18, 24]);
assert.deepEqual(L.classPaths("Brute"), [["Brute"]]);
assert.equal(L.pathLabel(L.defaultPath("Général")), "Soldat › Chevalier › Général");
assert.equal(L.defaultPath("Druide")[0], "Apprentie"); // un mage ne vient pas du Sauvage par défaut
assert.equal(L.defaultPath("Archer monté")[1], "Archer");
assert.deepEqual(L.resolvePath("Général", "Brute › Guerrier › Général"), ["Brute", "Guerrier", "Général"]);
assert.deepEqual(L.resolvePath("Général", "Moine › Général"), L.defaultPath("Général")); // parcours impossible
assert.throws(() => L.resolvePath("Inconnue"), /Classe inconnue/);
const gen = L.lineClass(["Soldat", "Chevalier", "Général"]);
assert.deepEqual([gen.pv, gen.for, gen.def, gen.mvt, gen.des.length], [37, 10, 17, 5, 9]);
assert.deepEqual(gen.traits, ["Bouclier", "Forteresse"]); // Forteresse remplace Carapace
assert.deepEqual(L.lineClass(["Écuyer", "Chevalier Pégase", "Chevalier faucon"]).traits, ["Canto supérieur", "Grâce ailée"]);

// Niveau minimum et dés de promotion comptés dès le niveau requis
assert.equal(G.generateEnemyStats({ classe: "Chevalier", niveau: 3 }).level, 10);
assert.equal(G.generateEnemyStats({ classe: "Général", niveau: 12 }).level, 20);
const path = L.defaultPath("Général");
assert.deepEqual(G.enemyDice("Général", 9, 0, path), G.enemyDice("Soldat", 9));
assert.deepEqual(G.enemyDice("Général", 19, 0, path), G.enemyDice("Chevalier", 19, 0, path.slice(0, 2)));

// Rang S : un seul type d'arme
assert.deepEqual(G.enemyRanks(["epee", "lance", "hache"], "S", "lance"), { epee: "A", lance: "S", hache: "A" });
assert.deepEqual(G.enemyRanks(["epee", "lance"], "B", "lance"), { epee: "B", lance: "B" });

// Chaque classe, chaque parcours : la fiche créée a les stats de l'aperçu, une arme qu'elle manie et un sprite
let n = 0;
for (const [tier, list] of Object.entries(L.CLASSES_BY_TIER)) for (const classe of list) for (const p of L.classPaths(classe)) {
  for (const [niveau, difficulte, boss] of [[L.classMinLevel(classe), "normal", false], [40, "extreme", true]]) {
    const S = { ...W.defaultState(), classe, parcours: L.pathLabel(p), niveau, difficulte, boss, objet: "", place: false };
    const seen = W.preview(S), id = `${S.parcours} ${niveau}`;
    await W.createFromState(S);
    const u = E.readUnit(actor);
    for (const s of C.STATS) assert.equal(u.base[s], seen.totals[s], `${id} : ${s}`);
    assert.deepEqual(u.dice, seen.dice, id);
    assert.deepEqual([u.className, u.palier, u.level, u.base.mvt, u.role], [classe, Number(tier), niveau, L.lineClass(p).mvt, "ennemi"], id);
    assert.deepEqual(Object.values(u.classes).map(c => c.nom), p, id);
    assert.deepEqual(u.traits.map(t => t.name).sort(), [...L.lineClass(p).traits].sort(), id);
    assert.ok(u.traits.every(t => t.equipped), id);
    assert.equal(u.hp, seen.totals.pv, id);
    const arme = u.weapons.find(w => w.equipped);
    assert.equal(arme?.name, seen.arme, id);
    assert.equal(E.weaponRestriction(u, arme), null, id);
    assert.equal(u.ranks[arme.type], seen.rang, id);
    assert.ok(Object.values(u.ranks).filter(r => r === "S").length <= 1, id);
    assert.ok(classSprite(spriteClassOf(p)), id);
    n++;
  }
}
// Une classe mixte s'arme selon sa meilleure stat
const arme = (classe, parcours) => W.preview({ ...W.defaultState(), classe, parcours, niveau: 24 }).info.type;
assert.equal(arme("Belliciste", "Shaman › Occultiste › Belliciste"), "tenebres");
assert.equal(arme("Belliciste", "Sauvage › Chevalier vouivre › Belliciste"), "hache");
assert.equal(arme("Archer monté", "Soldat › Cavalier › Archer monté"), "lance");

// Fenêtre : onglets par palier, choix du parcours, retour en mode Personnage
const S = W.defaultState();
W.chooseClass(S, "Général");
assert.deepEqual([S.niveau, S.palier], [20, 3]);
const html = W.genHTML(S, { isGM: true });
assert.equal((html.match(/data-set="classe"/g) ?? []).length, 24);
assert.equal((html.match(/<select name="parcours">.*?<\/select>/s)[0].match(/<option/g) ?? []).length, L.classPaths("Général").length);
assert.doesNotMatch(html, /undefined|NaN/);
W.chooseMode(S, "personnage");
assert.deepEqual([S.classe, S.palier], ["Soldat", 1]);
assert.doesNotMatch(W.genHTML(S, { isGM: true }), /data-set="palier"|name="parcours"/);
console.log(`ennemis OK (${n} unités)`);
