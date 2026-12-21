// Interlude, type de carte, gestion de l'armée et fenêtre de création : règles et affichage hors Foundry.
import fs from "node:fs";
import assert from "node:assert/strict";
globalThis.Hooks = { on() {}, once() {}, call() {}, callAll() {} };
globalThis.foundry = { utils: { deepClone: structuredClone, escapeHTML: s => s } };
globalThis.game = { system: { id: "fe-tactique" }, user: { isGM: true, id: "gm" }, users: [], settings: { get: () => undefined }, actors: { get: () => null, filter: () => [], find: () => null } };
const R = await import("../scripts/camp-rules.js");
const T = await import("../scripts/scene-type.js");
const C = await import("../scripts/camp.js");
const A = await import("../scripts/army.js");
const G = await import("../scripts/gen-window.js");
const H = await import("../scripts/battle-hud.js");
const { CLASSES } = await import("../scripts/config.js");
const { generateEnemyStats } = await import("../scripts/enemies.js");

/* Règles d'intermède */
for (const [bonus, dd] of [[0, 20], [4, 25], [-3, 30], [12, 20]]) {
  const ch = R.pairChances(bonus, dd);
  assert.equal(ch.length, 5);
  assert.ok(Math.abs(ch.reduce((a, b) => a + b, 0) - 1) < 1e-9);
  // Comparé au compte direct des 400 lancers
  const n = [0, 0, 0, 0, 0];
  for (let a = 1; a <= 20; a++) for (let b = 1; b <= 20; b++) n[R.degreeOf(a + b + bonus - dd)]++;
  ch.forEach((c, i) => assert.ok(Math.abs(c - n[i] / 400) < 1e-9));
}
for (let i = 0; i < 200; i++) {
  const o = R.randomOptions();
  assert.deepEqual(R.cleanOptions(o), o); // les propositions tirées sont toujours valides
  assert.ok(o.lieux.length && o.plats.length && o.soins.length && o.entr.length);
}
assert.equal(Object.keys(R.DISHES).length, 25);
assert.equal(Object.keys(R.PLACES).length, 10);
const empty = R.cleanOptions(undefined);
assert.ok(Array.isArray(empty.entr) && Array.isArray(empty.lieux)); // scène sans programme
for (const place of Object.keys(R.PLACES)) for (let d = 1; d <= 10; d++) assert.notEqual(R.lootOf(place, d), undefined);
// Chaque matériau a son icône
const mats = new Set([...Object.values(R.DISHES).flatMap(d => [d.aliment, d.condiment]), ...Object.keys(R.PLACES).flatMap(p => Array.from({ length: 10 }, (_, i) => R.lootOf(p, i + 1)))].filter(n => n && n !== "+100 or"));
for (const n of mats) assert.ok(fs.existsSync(new URL(`..${C.materialImg(n).split("fe-tactique")[1]}`, import.meta.url)), `icône manquante : ${n}`);

// Vérifications avant d'ajouter une action
const options = { entr: [{ types: ["epee", "lance"], niveau: "facile" }], lieux: ["ville"], plats: [], soins: ["aucun"] };
const camp = { points: 2, prog: [], options };
const ctx = { gold: 5000, stock: () => 9, mot: () => 3 };
const etude = { act: "etude", opt: 0, niveau: "moyen", units: [{ id: "a" }, { id: "b" }] };
assert.equal(R.entryProblem(camp, etude, ctx) || null, null);
assert.ok(R.entryProblem(camp, { ...etude, units: [{ id: "a" }] }, ctx));
assert.ok(R.entryProblem(camp, etude, { ...ctx, gold: 0 }));
assert.ok(R.entryProblem(camp, etude, { ...ctx, mot: () => 0 }));
assert.ok(R.entryProblem({ ...camp, prog: [{ ...etude, id: 1 }, { ...etude, id: 2 }] }, etude, ctx)); // plus de points d'action

// Réserves du convoi : ajout, retrait, dernier exemplaire, matériau nouveau
const item = (uses) => ({ uuid: "I", name: "Sel", type: "objet", system: { uses, uses_max: uses } });
assert.deepEqual(C.stockOps("C", { Sel: 2 }, () => item(3)), [{ op: "update", uuid: "I", data: { "system.uses": 5, "system.uses_max": 5 } }]);
assert.deepEqual(C.stockOps("C", { Sel: -1 }, () => item(1)), [{ op: "delete", uuid: "I" }]);
const made = C.stockOps("C", { Sel: 2, Miel: 0 }, () => null);
assert.equal(made.length, 1); assert.equal(made[0].data.length, 1); assert.equal(made[0].data[0].system.uses, 2);

/* Tiles du camp : toutes les zones, sans dépasser, avec et sans marge autour de la carte */
for (const room of [{}, { right: 600, bottom: 400 }]) {
  const L = C.campLayout({ x: 100, y: 100, w: 2000, h: 1200 }, room), maxX = 2100 + (room.right ?? 0), maxY = 1300 + (room.bottom ?? 0);
  assert.deepEqual(Object.keys(L).sort(), Object.keys(C.CAMP_ZONES).sort());
  const rects = Object.values(L);
  for (const r of rects) assert.ok(r.x >= 100 && r.y >= 100 && r.x + r.w <= maxX && r.y + r.h <= maxY);
  rects.forEach((a, i) => rects.slice(i + 1).forEach(b => assert.ok(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y)));
}
for (const z of Object.keys(C.CAMP_ZONES)) assert.ok(H.ZONES[z]);
assert.ok(H.ZONES.titre && C.isPlaceZone("camp-repas") && !C.isPlaceZone("camp-panneau") && !C.isPlaceZone("liste"));
assert.match(C.placeHTML("repas", { on: true, count: 2, done: 1 }), /1 prévue, 1 faite/);
assert.deepEqual(H.floatBodyHTML(z => z, C.CAMP_FLOAT_ZONES).match(/camp-(panneau|unites)(?=<)/g), C.CAMP_FLOAT_ZONES);

/* Type de carte */
assert.equal(T.sceneType({}), "bataille"); // les scènes d'avant gardent le cadre de bataille
assert.equal(T.sceneType({ flags: { "fe-tactique": { sceneType: "interlude" } } }), "interlude");
assert.equal(T.shouldAskType({ tokens: [], tiles: [], walls: [] }), true);
assert.equal(T.shouldAskType({ tokens: [], tiles: [1], walls: [] }), false); // copie ou import
assert.equal(T.shouldAskType({ flags: { "fe-tactique": { sceneType: "autre" } } }), false);
const st = { chapter: "", objective: "", objective2: "", turn: 3, phase: "joueurs", seq: 0 };
assert.match(H.titleHTML(st), /Tour 3/); assert.doesNotMatch(H.titleHTML(st, { turns: false }), /Tour 3/);

/* Armée */
const row = (id, o = {}) => ({ id, nom: id, classe: "Brute", role: "secondaire", img: "", niv: 5, exp: 0, pv: 20, pvm: 20, for: 5, mag: 3, def: 4, res: 2, tech: 5, vit: 6, mot: 3, blessures: 0, blessuresMax: 2, arme: true, joueurs: ["p1"], deploye: false, modifiable: true, ...o });
const rows = [row("a", { niv: 9, blessures: 1 }), row("b", { niv: 3, joueurs: ["p2"] }), row("c", { niv: 1, role: "principal" }), row("d", { niv: 7 })];
assert.deepEqual(A.armyRows(rows).map(u => u.id), ["a", "d", "b", "c"]);
assert.deepEqual(A.armyRows(rows, { filtre: "p2" }).map(u => u.id), ["b"]);
assert.deepEqual(A.armyRows(rows, { filtre: "verifier" }).map(u => u.id), ["a"]);
assert.deepEqual(A.bestPrepared(rows, 3), ["c", "d", "b"]);
const html = A.armyHTML(rows, { joueurs: [{ id: "p1", name: "L<i>" }, { id: "p2", name: "M" }], isGM: true });
const heads = [...html.matchAll(/<th scope="col"[^>]*>(?:<button[^>]*>)?([^<]+)/g)].map(m => m[1].trim());
assert.deepEqual(heads.slice(0, 3), ["Combat", "Joueur", "Unité"]); // le joueur est à côté de la colonne Combat
assert.ok(!heads.some(h => /Arme|Durab/.test(h)) && !html.includes("<footer") && !html.includes("L<i>"));
assert.equal((html.match(/data-joueur=/g) ?? []).length, 4);
assert.doesNotMatch(A.armyHTML(rows, { joueurs: [] }), /data-joueur|data-do/); // un joueur regarde, le MJ attribue
const full = A.armyHTML([row("a", { deploye: true }), row("b")], { max: 1, isGM: true });
assert.match(full, /data-combat="b"[^>]*disabled/); assert.doesNotMatch(full, /data-combat="a"[^>]*disabled/);
// Changement de joueur : un seul propriétaire, l'ancien peut encore regarder, les MJ ne bougent pas
assert.deepEqual(A.ownershipFor({ default: 0, gm: 3, p1: 3 }, "p2", ["p1", "p2"]), { default: 0, gm: 3, p1: 2, p2: 3 });
assert.deepEqual(A.ownershipFor({ default: 3 }, "", ["p1"]), { default: 2 });
assert.deepEqual(A.ownersOf({ default: 3, p2: 0 }, ["p1", "p2"]), ["p1"]);

/* Création : l'aperçu est l'unité créée */
for (const classe of Object.keys(CLASSES)) for (const niveau of [1, 12, 40]) for (const boss of [false, true]) {
  const S = { ...G.defaultState(), classe, niveau, boss }, u = G.preview(S);
  assert.deepEqual(u.totals, generateEnemyStats({ classe, niveau, boss }).totals);
  assert.ok(u.arme && u.info);
}
// Croissance aux dés : le tirage affiché est gardé tant qu'on ne relance pas
const dice = { ...G.defaultState(), niveau: 20, croissance: "des" };
assert.deepEqual(G.preview(dice).totals, G.preview(dice).totals);
const pj = G.characterStats({ classe: "Brute", role: "principal", pts: { pv: 1, for: 2 }, des: { vit: 2 } });
assert.equal(pj.totals.pv, CLASSES.Brute.pv + 2); assert.equal(pj.totals.for, CLASSES.Brute.for + 2);
assert.equal(pj.points, 0); assert.equal(pj.libres, 4); assert.equal(pj.dice.vit, 3);
assert.match(G.genHTML({ ...G.defaultState("personnage") }, { isGM: true }), /À répartir/);
const player = G.genHTML({ ...G.defaultState("personnage") }, { isGM: false });
assert.doesNotMatch(player, /data-val="ennemi"|name="joueur"/);
assert.doesNotMatch(G.genHTML({ ...G.defaultState(), nom: "<b>x" }), /<b>x/);

/* Boutique */
const Sh = await import("../scripts/shop.js");
const shop = Sh.cleanShop(null);
assert.equal(shop.ouverte, false);
for (const shelf of Object.keys(Sh.SHELVES)) { assert.ok(Sh.catalogOf(shelf).length > 5); assert.ok(Sh.catalogOf(shelf).some(a => shop.stock[a.nom] !== undefined)); }
const sold = Object.keys(Sh.SHELVES).flatMap(k => Sh.catalogOf(k));
assert.equal(new Set(sold.map(a => a.nom)).size, sold.length); // un nom = un seul article
assert.ok(sold.every(a => a.prix > 0) && !sold.some(a => /Gemme|Robe sainte|Bottes/.test(a.nom))); // gemmes et boosters ne s'achètent pas
assert.deepEqual(Object.keys(R.MATERIALS).sort(), [...new Set([...mats, ...Object.keys(R.MATERIALS)])].sort()); // chaque matériau trouvé a son prix
assert.equal(Sh.purchaseProblem(shop, "Potion", 300), null);
assert.match(Sh.purchaseProblem(shop, "Potion", 299), /or/);
assert.match(Sh.purchaseProblem({ ...shop, stock: { Potion: 0 } }, "Potion", 999), /épuisé/);
assert.match(Sh.purchaseProblem(shop, "Gemme rouge", 9999), /pas en vente/);
assert.match(Sh.purchaseProblem(Sh.cleanShop({ vendeurs: { bazar: { ferme: true } } }), "Potion", 999), /pas en vente/);
assert.deepEqual(Sh.cleanShop({ stock: { Potion: -4, Miel: 2.7, Inconnu: 3 } }).stock, { Potion: -1, Miel: 2 });
const arm = (o) => ({ cat: "arme", pui: 5, prec: 90, crit: 0, poids: 1, dur: 40, ...o });
const cmp = Sh.compareWeapons(arm(), arm({ pui: 7, poids: 4 }));
assert.deepEqual(cmp.map(r => r.d), [2, 0, 0, 3, 0]);
assert.equal(cmp[0].bon, true); assert.equal(cmp[3].bon, false); // plus lourd n'est pas mieux
assert.deepEqual(Sh.compareWeapons(null, arm()), []);
const view = (o = {}, isGM = false) => Sh.shopHTML({ tab: "bazar", sel: "Potion", buyer: "", ...o }, { shop, units: [], or: 1000, isGM });
assert.match(view(), /Aucune unité/); assert.doesNotMatch(view(), /data-do="(edit|ouvrir)"/); assert.match(view({}, true), /data-do="edit"/);
console.log("interfaces OK");
