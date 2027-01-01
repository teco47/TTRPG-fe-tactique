import fs from "node:fs";
import assert from "node:assert/strict";
const hooks = {};
globalThis.Hooks = { once: (h, f) => (hooks[h] ??= []).push(f), on: (h, f) => (hooks[h] ??= []).push(f), off() {}, call() {}, callAll() {} };
globalThis.CONST = { TOKEN_DISPOSITIONS: { FRIENDLY: 1, HOSTILE: -1, NEUTRAL: 0 }, REGION_VISIBILITY: { LAYER: 0 }, TOKEN_DISPLAY_MODES: { OWNER_HOVER: 20, HOVER: 30 }, DOCUMENT_OWNERSHIP_LEVELS: { OBSERVER: 2 } };
const settings = new Map();
const sys = { id: "fe-tactique", version: "0.5.0" };
globalThis.CONFIG = { Token: { movement: { actions: { walk: { getCostFunction: () => c => c }, blink: { teleport: true } } } }, statusEffects: [{ id: "dead" }] };
globalThis.foundry = { utils: { deepClone: x => structuredClone(x), escapeHTML: s => s } };
globalThis.game = {
  modules: { get: () => undefined },
  settings: { registerMenu() {}, register: (m, k, d) => settings.set(k, d.default), get: (m, k) => settings.get(k), set: (m, k, v) => settings.set(k, v) },
  keybindings: { register() {} },
  system: sys, user: { isGM: true, id: "gm" }, users: { activeGM: { id: "gm" } }
};
await import("../scripts/main.js");
hooks.init.forEach(f => f()); hooks.setup.forEach(f => f());
const api = sys.api;
assert.ok(api.attack && api.install && api.rules);
assert.equal(api.sheet, undefined); assert.equal(api.exportWorld, undefined); assert.equal(api.setupChapter1, undefined);
// Valeurs calculées affichées par la fiche
const sheet = (a, k) => { const s = api.engine.sheetSummary(api.readUnit(a)); return k === "slots_text" ? `${s.slots_used} / ${s.slots}` : s[k]; };
assert.ok(CONFIG.statusEffects.some(s => s.id === "fe-bouclier"));
// Acteur simulé
const mkItem = (id, tpl, props, name) => ({ id, uuid: "I." + id, name, system: { template: tpl, props } });
const C = api.config;
const actor = {
  uuid: "A.1", id: "1", name: "Mercenaire", effects: [],
  system: { props: { ...(await import("../scripts/progression.js")).unitPropsFromClass("Mercenaire") } },
  items: [mkItem("w", C.TEMPLATE_IDS.arme, { type_arme: "epee", rang_req: "D", pui: 2, prec: 90, crit: 0, sans_crit: true, poids: 0, por_min: 1, por_max: 1, dur: 50, dur_max: 50, equipee: true }, "Épée bronze"),
          mkItem("t", C.TEMPLATE_IDS.trait, { type_trait: "boost", boost_stat: "esq", boost_val: 10, equipe: true }, "Boost [+10 Esquive]")]
};
assert.equal(sheet(actor, "atq"), 8); // rang D : aucun bonus
assert.equal(sheet(actor, "prec"), 104);
assert.equal(sheet(actor, "esq"), 24);
assert.equal(sheet(actor, "crit"), 0); // Bronze : −5 au critique
assert.equal(sheet(actor, "slots_text"), "1 / 4");
// Terrain
const { regionTerrain, moveCost } = await import("../scripts/terrain.js");
assert.equal(regionTerrain({ name: "Forêt du nord" }), "foret");
assert.equal(regionTerrain({ name: "Maison du doyen" }), "village");
assert.equal(regionTerrain({ name: "Fort – Grenier (M2)" }), "fort");
assert.equal(regionTerrain({ name: "Bâtiment – Armurerie" }), "mur");
assert.equal(regionTerrain({ name: "Porte sud" }), "porte");
assert.equal(regionTerrain({ name: "Zone de déploiement" }), null);
assert.equal(regionTerrain({ name: "Fortification" }), null);
assert.equal(moveCost("foret", "monte"), 3);
assert.equal(moveCost("foret", "pied", { forestier: true }), 1);
assert.equal(moveCost("montagne", "lourd"), null);
// Fonction de coût du déplacement natif : une Région Forêt sur la colonne j=2
const forest = { name: "Forêt", flags: {}, polygonTree: { testPoint: (pt) => pt.x >= 200 && pt.x < 300 } };
const wall = { name: "Mur", flags: {}, polygonTree: { testPoint: (pt) => pt.x >= 500 && pt.x < 600 } };
globalThis.canvas = { scene: { regions: { contents: [forest, wall], [Symbol.iterator]: function* () { yield forest; yield wall; } } }, grid: { size: 100, getCenterPoint: ({ i, j }) => ({ x: j * 100 + 50, y: i * 100 + 50 }) } };
const tokenDoc = { parent: canvas.scene, actor };
const costFn = CONFIG.Token.movement.actions.walk.getCostFunction(tokenDoc, {});
assert.equal(costFn(1, { i: 0, j: 0 }, { i: 0, j: 1 }, 1, {}), 1);
assert.equal(costFn(1, { i: 0, j: 1 }, { i: 0, j: 2 }, 1, {}), 2);
assert.equal(costFn(1, { i: 0, j: 4 }, { i: 0, j: 5 }, 1, {}), Infinity);
assert.equal(costFn(5, { i: 0, j: 1 }, { i: 0, j: 2 }, 5, {}), 10);
console.log("smoke OK");
// Zone de déplacement / portée
const R = await import("../scripts/range.js");
// Grille 5x7, forêt (coût 2) en colonne 2, mur (null) en colonne 4, ennemi en (0,3)
const cost = (i, j) => (j === 4 ? null : (j === 2 ? 2 : 1));
const moves = R.reachableCells({ rows: 5, cols: 7, start: { i: 2, j: 0 }, mvt: 5, cost, enemy: (i, j) => i === 0 && j === 3 });
assert.equal(moves.get("2,1"), 1);
assert.equal(moves.get("2,2"), 3);
assert.equal(moves.get("2,3"), 4);
assert.ok(!moves.has("2,4"));         // mur
assert.ok(!moves.has("0,3"));         // ennemi
assert.ok(!moves.has("2,5"));
const atk = R.attackCells({ rows: 5, cols: 7, moves, range: [1, 1], start: { i: 2, j: 0 } });
assert.ok(atk.has("2,4") && atk.has("0,3"));
assert.ok(!atk.has("2,5"));
const bow = R.attackCells({ rows: 5, cols: 7, moves: new Map([["2,0", 0]]), range: [2, 2], start: { i: 2, j: 0 } });
assert.ok(bow.has("2,2") && bow.has("1,1") && !bow.has("2,1"));
// Zone ancrée : clé de phase et ancre valable seulement pour sa phase
const scn = { flags: { "fe-tactique": { battle: { turn: 3, phase: "ennemis" } } } };
assert.equal(R.phaseKey(scn), "3-ennemis#0");
assert.equal(R.phaseKey({}), "1-joueurs#0");
// Retour en arrière au même tour : autre compteur, l'ancienne ancre ne vaut plus
assert.equal(R.phaseKey({ flags: { "fe-tactique": { battle: { turn: 3, phase: "ennemis", seq: 7 } } } }), "3-ennemis#7");
// Renfort en attente hors du plateau : le départ est la case d'arrivée
const rect = { x: 100, y: 100, width: 1000, height: 800 };
assert.equal(R.onBoard(rect, 0, 0, 100, 100), false);
assert.equal(R.onBoard(rect, 100, 100, 100, 100), true);
assert.equal(R.onBoard(rect, 1050, 300, 100, 100), false); // centre à 1100 : hors du plateau
assert.deepEqual(R.startPosition(rect, { x: 300, y: 300 }, { x: 500, y: 300 }, 100, 100), { x: 300, y: 300 });
assert.deepEqual(R.startPosition(rect, { x: 0, y: 300 }, { x: 200, y: 300 }, 100, 100), { x: 200, y: 300 });
assert.equal(R.startPosition(rect, { x: 0, y: 300 }, { x: 0, y: 500 }, 100, 100), null);
assert.deepEqual(R.startPosition(null, { x: 0, y: 0 }, { x: 5, y: 5 }), { x: 0, y: 0 });
const fl = { "fe-tactique": { anchor: { key: "3-ennemis", x: 200, y: 300 } } };
assert.deepEqual(R.validAnchor(fl, "3-ennemis"), { key: "3-ennemis", x: 200, y: 300 });
assert.equal(R.validAnchor(fl, "4-joueurs"), null);
assert.equal(R.validAnchor({ "fe-tactique": { anchor: null } }, "3-ennemis"), null);
assert.equal(settings.get("rangeAnchor"), true);
console.log("range OK");
// 0.10.1 : l'arc frappe à 2 cases, pas au contact
{
  const S = await import("../scripts/setup.js");
  assert.ok(C.WEAPONS.filter(w => w.type === "arc" && w.base).every(w => w.porMin === 2 && w.porMax === 2));
  // 0.19.0 : renommage des armes de base
}
console.log("arcs OK");
// Export de la scène
{
  const X = await import("../scripts/export.js");
  const forest2 = { name: "Forêt", flags: {}, getFlag: () => null, behaviors: { contents: [] }, polygonTree: { testPoint: (pt) => pt.x >= 200 && pt.x < 300 && pt.y < 100 } };
  const td = { name: "Mercenaire", x: 0, y: 100, width: 1, height: 1, disposition: 1, hidden: false, actorLink: true, elevation: 0, actor };
  actor.items.contents = actor.items; actor.effects.contents = actor.effects;
  globalThis.canvas = {
    scene: { name: "Chapitre 1 perso", grid: { type: 1, distance: 1, units: "case" }, padding: 0, background: { src: "map.png" },
      regions: { contents: [forest2], [Symbol.iterator]: function* () { yield forest2; } }, walls: { contents: [{ c: [300, 0, 300, 200], door: 1, ds: 0, move: 20, sight: 20 }] }, tokens: { contents: [td] } },
    dimensions: { sceneRect: { x: 0, y: 0, width: 400, height: 200 } }, grid: { size: 100 }
  };
  globalThis.game.version = "14.365"; globalThis.game.system.version = "6.1.2";
  const out = X.buildSceneExport(api);
  assert.deepEqual(out.terrain, [". . F .", ". . . ."]);
  assert.deepEqual(out.regions[0].cells, ["C1"]); assert.equal(out.regions[0].terrain, "foret");
  assert.equal(out.tokens[0].case, "A2"); assert.equal(out.tokens[0].unit.fiche.atq, 8); assert.equal(out.tokens[0].items.length, 2);
  assert.equal(out.walls[0].type, "porte"); assert.equal(out.walls[0].ouverte, false);
  JSON.stringify(out);
}
console.log("export OK");
// Nombres flottants
{
  const Fl = await import("../scripts/floating.js");
  assert.deepEqual(Fl.strikeFloat({ hit: false }), { text: "Raté", kind: "rate" });
  assert.deepEqual(Fl.strikeFloat({ hit: true, dmg: 8 }), { text: "−8", kind: "degats" });
  assert.deepEqual(Fl.strikeFloat({ hit: true, crit: true, dmg: 24 }), { text: "CRITIQUE ! −24", kind: "critique" });
  // Esquive : pas perpendiculaire à l'attaque (attaque venant de la gauche → pas vers le haut ou le bas)
  const o = Fl.dodgeOffset({ x: 0, y: 0 }, { x: 100, y: 0 }, 35, 1);
  assert.ok(Math.abs(o.x) < 1e-9 && Math.abs(Math.abs(o.y) - 35) < 1e-9);
  const o2 = Fl.dodgeOffset({ x: 0, y: 0 }, { x: 0, y: 0 }, 35, -1);
  assert.ok(Number.isFinite(o2.x) && Number.isFinite(o2.y));
  // Tremblement : s'amortit et revient à zéro
  const sh = Fl.shakeFrames(10, 8, 40);
  assert.equal(sh.length, 9);
  assert.deepEqual(sh.at(-1), { x: 0, y: 0, ms: 40 });
  assert.ok(Math.abs(sh[0].x) > Math.abs(sh[6].x));
  const Snd = await import("../scripts/sounds.js");
  assert.equal(Snd.strikeSound({ hit: false }), "rate");
  assert.equal(Snd.strikeSound({ hit: true }), "touche");
  assert.equal(Snd.strikeSound({ hit: true, crit: true }), "critique");
  for (const list of Object.values(Snd.DEFAULT_SOUNDS)) for (const f of list) {
    assert.ok(fs.existsSync(new URL("../" + f.replace(/^(modules|systems)\/fe-tactique\//, ""), import.meta.url)), f);
  }
}
console.log("flottants OK");
{
  const L = await import("../scripts/loot.js");
  const items = [];
  L.addLootItem(items, { uuid: "Item.a", name: "Vulnéraire", img: "x" });
  L.addLootItem(items, { uuid: "Item.a", name: "Vulnéraire", img: "x" });
  L.addLootItem(items, { uuid: "Item.b", name: "Épée fer", img: "y" });
  assert.equal(items.length, 2);
  assert.equal(items[0].qty, 2);
  assert.equal(L.lootSummary(items, 50), "Vulnéraire ×2, Épée fer, 50 or");
  assert.equal(L.lootSummary([], 0), "");
  assert.ok(L.LOOT_PRESETS.coffre.text.length > 0);
  console.log("loot OK");
  const Cv = await import("../scripts/convoi.js");
  assert.equal(Cv.goldAfter(100, 25), 125);
  assert.equal(Cv.goldAfter(10, -50), 0);
  assert.equal(Cv.goldAfter("", 7), 7);
  assert.ok(C.isConvoi({ system: { template: C.TEMPLATE_IDS.convoi } }));
  assert.ok(!C.isUnitActor({ system: { template: C.TEMPLATE_IDS.convoi, props: {} } }));
  assert.ok(C.isUnitActor({ system: { template: C.TEMPLATE_IDS.unite, props: {} } }));
  console.log("convoi OK");
}
{
  const Cb = await import("../scripts/combat.js");
  assert.equal(Cb.computeImpactFromEnd("epee"), C.DEFAULT_IMPACT_FROM_END);
  assert.equal(Cb.computeImpactFromEnd("epee", {}, -200), -200);
  assert.equal(Cb.computeImpactFromEnd("arc", { arc: -100 }, -200), -100);
  assert.equal(Cb.computeImpactFromEnd("arc", { arc: 0 }, -200), 0);
  assert.equal(Cb.computeImpactFromEnd("epee", { arc: -100 }, 150), 150);
  assert.equal(Cb.computeImpactFromEnd("hache", { hache: "abc" }, -300), -300);
  assert.equal(Cb.computeImpactFromEnd("epee", {}, ""), C.DEFAULT_IMPACT_FROM_END);
  assert.equal(Cb.computeImpactFromEnd("epee", {}, -99999), -5000);
  console.log("impact OK");
  // Animations : un chemin installé tiré au hasard
  const pool = ["a.un", "b.deux", "c.trois"];
  assert.equal(Cb.pickAnimation(pool, () => true, () => 0), "a.un");
  assert.equal(Cb.pickAnimation(pool, () => true, () => 0.5), "b.deux");
  assert.equal(Cb.pickAnimation(pool, () => true, () => 0.9999), "c.trois");
  assert.equal(Cb.pickAnimation(pool, k => k !== "a.un", () => 0), "b.deux");
  assert.equal(Cb.pickAnimation(pool, () => false), null);
  assert.equal(Cb.pickAnimation([], () => true), null);
  assert.equal(Cb.pickAnimation(undefined), null);
  assert.equal(Cb.pickAnimation("seul.chemin"), "seul.chemin");
  assert.equal(Cb.pickAnimation(["x", "x", " ", "y"], () => true, () => 0.99), "y");
  const seen = new Set(Array.from({ length: 200 }, () => Cb.pickAnimation(pool)));
  assert.equal(seen.size, 3);
  for (const [k, e] of Object.entries(C.DEFAULT_ANIMATIONS)) assert.ok(Array.isArray(e) || (e && typeof e === "object"), k);
  // Clés par arme : nom, variante, type
  const W = (name, type, o = {}) => ({ name, type, porMin: 1, special: "aucun", ...o });
  assert.deepEqual(Cb.weaponAnimationKeys(W("Épée longue", "epee")), ["epee_longue", "epee"]);
  assert.deepEqual(Cb.weaponAnimationKeys(W("Javelot", "lance"), { distance: 2 }), ["javelot", "lance_distance", "lance"]);
  assert.deepEqual(Cb.weaponAnimationKeys(W("Javelot", "lance"), { distance: 1 }), ["javelot", "lance"]);
  assert.deepEqual(Cb.weaponAnimationKeys(W("Épée runique", "epee", { special: "runique" }), { magicSword: true }), ["epee_runique", "epee_magique", "tenebres", "epee"]);
  assert.deepEqual(Cb.weaponAnimationKeys(W("Thoron", "anima")), ["thoron", "anima_foudre", "anima"]);
  assert.deepEqual(Cb.weaponAnimationKeys(W("Baliste-fer", "arc", { porMin: 3 }), { distance: 8 }), ["baliste_fer", "baliste", "arc"]);
  assert.equal(Cb.animationSlug("Lance létale"), "lance_letale");
  assert.equal(Cb.animationSlug("Dague de jet"), "dague_de_jet");
  // Résolution : première clé avec un chemin installé, étapes lanceur / projectile / cible
  const T = C.DEFAULT_ANIMATIONS;
  const r1 = Cb.resolveAnimation(T, Cb.weaponAnimationKeys(W("Purge", "lumiere", { porMin: 3 })), { defaultRole: "projectile", rng: () => 0 });
  assert.equal(r1.key, "purge");
  assert.equal(r1.lanceur, "jb2a.divine_smite.caster.blueyellow");
  assert.equal(r1.cible, "jb2a.divine_smite.target.blueyellow");
  assert.equal(r1.projectile, null);
  const r2 = Cb.resolveAnimation(T, Cb.weaponAnimationKeys(W("Épée bronze", "epee")), { defaultRole: "projectile", rng: () => 0.5 });
  assert.equal(r2.key, "epee");
  assert.equal(r2.projectile, "jb2a.sword.melee.01.white.2");
  const r3 = Cb.resolveAnimation(T, ["cuiracide", "epee"], { defaultRole: "projectile", exists: k => !k.includes("bonesword") });
  assert.equal(r3.key, "epee");
  assert.equal(Cb.resolveAnimation(T, ["inconnue"]), null);
  assert.equal(Cb.resolveAnimation(T, ["mort"]).cible, "jb2a.icon.skull.dark_red");
  for (const k of ["soin", "recouvrement", "halo", "restauration", "silence", "sommeil", "folie", "teleporte", "objet"]) assert.ok(Cb.resolveAnimation(T, [k])?.cible, k);
  assert.equal(Cb.resolveAnimation(T, ["objet"]).cible, Cb.resolveAnimation(T, ["soin"]).cible);
  assert.equal(Cb.combatStageKey(1), "combat_allie");
  assert.equal(Cb.combatStageKey(-1), "combat_ennemi");
  assert.equal(Cb.combatStageKey(0), "combat_neutre");
  // Toutes les armes et tomes du catalogue ont une animation
  for (const w of [...C.WEAPONS, ...C.TOMES]) {
    const a = Cb.resolveAnimation(T, Cb.weaponAnimationKeys({ ...w, name: w.nom }, { distance: w.porMin }), { defaultRole: "projectile" });
    assert.ok(a, w.nom);
  }
  // Aucune longueur figée : Sequencer choisit selon la distance
  for (const [k, e] of Object.entries(T)) for (const path of [].concat(Array.isArray(e) ? e : Object.values(e)).flat()) assert.ok(!/\.\d+ft(\.|$)/.test(path), `${k} : ${path}`);
  console.log("animations au hasard OK");
  const G = await import("../scripts/enemies.js");
  // Niveau 1 : stats de classe + 3 points libres (Brute : +1 For, +4 PV)
  const b1 = G.generateEnemyStats({ classe: "Brute", niveau: 1 });
  assert.deepEqual(b1.totals, { pv: 28, for: 8, mag: 3, def: 7, res: 5, tech: 4, vit: 5 });
  assert.equal(b1.rank, "D");
  // Plus haut niveau = stats plus hautes, croissance moyenne stable
  const b10 = G.generateEnemyStats({ classe: "Brute", niveau: 10 });
  assert.ok(b10.totals.for > b1.totals.for && b10.totals.pv > b1.totals.pv);
  assert.deepEqual(G.generateEnemyStats({ classe: "Brute", niveau: 10 }).totals, b10.totals);
  assert.equal(b10.rank, "C");
  // Difficulté et boss
  const hard = G.generateEnemyStats({ classe: "Brute", niveau: 10, difficulte: "difficile" });
  const boss = G.generateEnemyStats({ classe: "Brute", niveau: 10, boss: true });
  assert.ok(hard.totals.for > b10.totals.for && boss.totals.for > hard.totals.for && boss.totals.pv >= b10.totals.pv + 8);
  assert.ok(G.generateEnemyStats({ classe: "Brute", niveau: 10, difficulte: "facile" }).totals.for < b10.totals.for);
  // Aux dés : que des réussites = maximum, que des 1 = stats de niveau 1
  const lucky = G.generateEnemyStats({ classe: "Brute", niveau: 10, croissance: "des", rng: () => 0.99 });
  const unlucky = G.generateEnemyStats({ classe: "Brute", niveau: 10, croissance: "des", rng: () => 0 });
  assert.ok(lucky.totals.for > b10.totals.for);
  assert.deepEqual(unlucky.totals, b1.totals);
  // Réserves : 1d10 par stat et 2d10 de classe, puis 3 crans tous les 10 niveaux dans les stats de classe
  assert.deepEqual(G.enemyDice("Coursier", 9), { pv: [10], for: [10, 10], mag: [10], def: [10], res: [10], tech: [10], vit: [10, 10] });
  assert.deepEqual(G.enemyDice("Coursier", 10).vit.concat(G.enemyDice("Coursier", 10).for).sort((a, b) => a - b), [8, 8, 8, 10]);
  assert.deepEqual(G.enemyDice("Coursier", 1, 1).pv, [10, 10]);
  // Armes de base
  assert.equal(G.defaultWeapon("Brute", 1, "D"), "Hache bronze");
  assert.equal(G.defaultWeapon("Brute", 6, "D"), "Hache fer");
  assert.equal(G.defaultWeapon("Mercenaire", 12, "C"), "Épée acier");
  assert.equal(G.defaultWeapon("Soldat", 32, "A"), "Lance argent");
  assert.equal(G.defaultWeapon("Apprentie", 1, "D"), "Flamme");
  assert.equal(G.defaultWeapon("Apprentie", 6, "D"), "Brasier");
  assert.equal(G.defaultWeapon("Moine", 1, "D"), "Soin");
  assert.equal(G.randomDrop(() => 0.9), null);
  assert.ok(G.randomDrop(() => 0.1));
  // Comportement : posé, changé puis retiré, propre à chaque jeton
  {
    const prevGame = globalThis.game; globalThis.game = { user: { isGM: false } };
    const mk = () => { const flags = {}; return { actor: { getFlag: (m, k) => flags[k], setFlag: async (m, k, v) => { flags[k] = v; }, unsetFlag: async (m, k) => { delete flags[k]; } } }; };
    const t1 = mk(), t2 = mk();
    assert.equal(await G.setBehavior([t1], "attend"), 1);
    assert.equal(t1.actor.getFlag("x", "behavior"), "attend"); assert.equal(t2.actor.getFlag("x", "behavior"), undefined);
    await G.setBehavior([t1, t2], "garde");
    assert.equal(t2.actor.getFlag("x", "behavior"), "garde");
    await G.setBehavior([t1], "");
    assert.equal(t1.actor.getFlag("x", "behavior"), undefined);
    globalThis.game = prevGame;
  }
  console.log("ennemis OK");
  // Personnage principal : +3 PV max, +3 crans libres, +3 PV actuels à la création
  const P = await import("../scripts/progression.js");
  const mk = (role) => ({ uuid: "A." + role, id: role, name: role, effects: [], items: [], system: { props: P.unitPropsFromClass("Mercenaire", { role }) } });
  const lord = mk("principal"), rec = mk("secondaire");
  const E2 = api.engine;
  assert.equal(E2.effectiveStats(api.readUnit(lord)).pvMax, E2.effectiveStats(api.readUnit(rec)).pvMax + C.LORD_BONUS.pv);
  assert.equal(lord.system.props.pv, rec.system.props.pv + C.LORD_BONUS.pv);
  assert.equal(E2.allocation(api.readUnit(lord)).crans, E2.allocation(api.readUnit(rec)).crans + C.LORD_BONUS.crans);
  console.log("lord OK");
  const pl = Cb.critCutInPayload({ name: "Payreb", actorId: "abc", weaponName: "Épée fer", dmg: 24 }, { theme: "blitz", duration: 3 });
  assert.deepEqual(pl, { theme: "blitz", format: "popout", text: "Payreb – CRITIQUE !", subText: "Épée fer · −24 PV", customDuration: 3, actorId: "abc", characterImageSource: "actor" });
  const pl2 = Cb.critCutInPayload({ name: "Bandit", img: "x.png", dmg: 9 }, { theme: "", duration: 0 });
  assert.equal(pl2.theme, "impact"); assert.equal(pl2.img, "x.png"); assert.equal(pl2.customDuration, 2.5); assert.ok(!("actorId" in pl2));
  console.log("cut-in OK");
}

// Fiche de l'unité sélectionnée
{
  const UP = await import("../scripts/unit-panel.js");
  const unit = api.readUnit(actor);
  const d = UP.panelData(unit, { img: "a.png" });
  assert.equal(d.pvMax, Number(sheet(actor, "pv_max")));
  assert.equal(d.combat.find(c => c.k === "atq").value, 8);
  assert.equal(d.stats.length, 7);
  assert.deepEqual(d.inventory.map(i => [i.name, i.equipped, i.count]), [["Épée bronze", true, "50/50"]]);
  assert.equal(d.traits[0].name, "Boost [+10 Esquive]");
  assert.match(UP.panelHTML(d, "stats"), /Préc<\/span><b>104/);
  assert.match(UP.panelHTML(d, "inv"), /icone-ep\.png/);
  assert.match(UP.panelHTML(d, "traits"), /★ Boost/);
  const limited = UP.panelHTML(UP.panelData(unit, { full: false }), "stats");
  assert.doesNotMatch(limited, /fe-up-tabs/);
  assert.match(UP.panelHTML({ ...d, name: "<b>x</b>" }), /&lt;b&gt;x/);
  // Priorité de la fiche : survolé > choisi dans le cadre > ciblé > sélectionné
  {
    const [h, p, t1, t2, c] = ["h", "p", "t1", "t2", "c"].map(id => ({ id }));
    const pick = (o) => UP.pickPanelToken(o)?.id ?? null;
    assert.equal(pick({ hovered: h, pinned: p, targets: [t1], controlled: [c] }), "h");
    assert.equal(pick({ pinned: p, targets: [t1], controlled: [c] }), "p");
    assert.equal(pick({ targets: new Set([t1, t2]), controlled: [c] }), "t2");
    assert.equal(pick({ controlled: [c] }), "c");
    assert.equal(pick({ hovered: { id: "x", destroyed: true }, controlled: [c] }), "c");
    assert.equal(UP.pickPanelToken({ targets: [t1], controlled: [c] }, (tk) => tk.id === "c").id, "c");
    assert.equal(pick({}), null);
  }
  // Objets lootables : nom en vert dans l'inventaire
  assert.equal(d.inventory[0].loot, false);
  const lootInv = UP.panelHTML({ ...d, inventory: [{ ...d.inventory[0], loot: true }] }, "inv");
  assert.match(lootInv, /class="loot"/);
  assert.equal(UP.isLootable({ system: { props: { lootable: true } } }), true);
  assert.equal(UP.isLootable({ id: "i1", system: { props: {} }, parent: { getFlag: () => "i1" } }), true);
  assert.equal(UP.isLootable({ id: "i2", system: { props: {} }, parent: { getFlag: () => "i1" } }), false);
  const G2 = await import("../scripts/enemies.js");
  const loots = G2.lootableItems({ getFlag: () => "old", items: [{ id: "a", system: { props: { lootable: true } } }, { id: "b", system: { props: {} } }, { id: "old", system: { props: {} } }] });
  assert.deepEqual(loots.map(i => i.id), ["a", "old"]);
}

// Cadre de bataille (parties pures)
{
  const BH = await import("../scripts/battle-hud.js");
  assert.deepEqual(BH.parseButtons("Attaquer=FE – Attaquer; FE – Loot ;; Fin=FE – Fin de phase"), [
    { label: "Attaquer", macro: "FE – Attaquer" }, { label: "FE – Loot", macro: "FE – Loot" }, { label: "Fin", macro: "FE – Fin de phase" }]);
  const st = BH.battleState({ name: "Chapitre 1", flags: { "fe-tactique": { battle: { objective: "Vaincre Garrec", turn: 3, phase: "ennemis" } } } });
  assert.equal(st.chapter, "Chapitre 1"); assert.equal(st.turn, 3); assert.equal(st.phase, "ennemis");
  assert.deepEqual(BH.battleState({ name: "X" }), { chapter: "X", objective: "", objective2: "", turn: 1, phase: "joueurs", seq: 0 });
  let n = BH.nextPhase(st, "ennemis"); assert.equal(n.turn, 4); assert.equal(n.phase, "joueurs");
  n = BH.nextPhase(n, "joueurs"); assert.equal(n.turn, 4); assert.equal(n.phase, "ennemis");
  assert.deepEqual(BH.sortRoster([{ name: "Mara", role: "secondaire" }, { name: "Sienne", role: "principal" }, { name: "Alaric", role: "principal" }]).map(e => e.name), ["Alaric", "Sienne", "Mara"]);
  const r = BH.rosterHTML([{ id: "t1", name: "<Alaric>", img: "a.png", hp: 10, pvMax: 27, role: "principal", acted: true, selected: true }, { id: "t2", name: "Mara", img: "", hp: 20, pvMax: 20, role: "secondaire" }]);
  assert.match(r, /&lt;Alaric&gt;/); assert.match(r, /sel done/); assert.match(r, /bar low/); assert.match(r, /1 unité peut encore agir/);
  assert.doesNotMatch(r, /fe-bh-camps/); // un seul camp : pas d'onglets
  const mixed = [{ id: "a", name: "Alaric", role: "principal", hp: 1, pvMax: 2 }, { id: "b", name: "Bandit", role: "ennemi", hp: 1, pvMax: 2, hidden: true }, { id: "c", name: "Villageois", role: "neutre", hp: 1, pvMax: 2 }];
  const m1 = BH.rosterHTML(mixed, "ennemis");
  assert.match(m1, /data-camp="joueurs"[^>]*>Armée <span>1/); assert.match(m1, /data-camp="allies"/); assert.match(m1, /fe-bh-camp-ennemis on/);
  assert.match(m1, /Bandit/); assert.doesNotMatch(m1, /Alaric</); assert.match(m1, /hid/);
  assert.equal(BH.pickCamp(mixed.slice(1, 2), "joueurs"), "ennemis"); // camp absent : premier camp présent
  assert.match(BH.titleHTML(st, { isGM: true }), /data-action="edit"/);
  assert.doesNotMatch(BH.titleHTML(st), /data-action/);
  assert.match(BH.buttonsHTML([{ label: "A", macro: "FE – Attaquer" }], [{ label: "Fin", macro: "FE – Fin de phase" }]), /fe-bh-sep.*class="fe-bh-btn gm"/s);
  assert.deepEqual(BH.actedOperation({ document: { uuid: "Scene.s.Token.t" } }), { op: "update", uuid: "Scene.s.Token.t", data: { "flags.fe-tactique.acted": true } });
  assert.ok(api.advanceBattle && api.resetBattle);
  assert.deepEqual(BH.tileRect({ x: 500, y: 300, width: 400, height: 200 }), { x: 300, y: 200, w: 400, h: 200 });
  assert.deepEqual(BH.tileRect({ x: 500, y: 300, width: 400, height: 200, object: { bounds: { x: 10, y: 20, width: 30, height: 40 } } }), { x: 10, y: 20, w: 30, h: 40 });
  // Fenêtre flottante
  assert.deepEqual(BH.clampFloatRect({}, 1920, 1080), { left: 120, top: 80, width: 340, height: 560, collapsed: false });
  assert.deepEqual(BH.clampFloatRect({ left: 5000, top: -40, width: 50, height: 9000, collapsed: true }, 1280, 720), { left: 1200, top: 0, width: 220, height: 720, collapsed: true });
  assert.deepEqual(BH.clampFloatRect({ left: "x" }, 800, 600).left, 120);
  const fb = BH.floatBodyHTML((z) => `<i>${z}</i>`);
  assert.deepEqual([...fb.matchAll(/fe-bh-zone fe-bh-(\w+)/g)].map(m => m[1]), ["titre", "liste", "fiche", "boutons"]);
  assert.equal(typeof api.battleFloat, "function");
  console.log("cadre de bataille OK");
}
// Menu d'action
{
  const AM = await import("../scripts/action-menu.js");
  const ids = (ctx) => AM.rootEntries(ctx).map(e => e.id);
  assert.deepEqual(ids({}), ["statut", "attendre"]);
  assert.deepEqual(ids({ attackTargets: [{ id: "e" }], staff: { label: "Soin", targets: [{ id: "a" }] }, items: [{ id: "v" }], tradePartners: [{ id: "b" }], convoy: true, visit: "Visiter" }),
    ["attaque", "sceptre", "visiter", "objet", "echanger", "convoi", "statut", "attendre"]);
  assert.deepEqual(ids({ staff: { label: "Soin", targets: [] }, attackTargets: [] }), ["statut", "attendre"]);
  assert.deepEqual(ids({ acted: true, attackTargets: [{ id: "e" }] }), ["statut"]);
  assert.deepEqual(ids({ acted: true, isGM: true }), ["statut", "reactiver"]);
  assert.equal(AM.rootEntries({ attackTargets: [1, 2] })[0].sub, 2);
  assert.equal(AM.staffLabel(["soin", "recouvrement"]), "Soin");
  assert.equal(AM.staffLabel(["soin", "silence"]), "Sceptre");
  const list = [{ id: "a" }, { id: "b", disabled: true }, { id: "c" }];
  assert.equal(AM.nextIndex(list, 0, 1), 2);
  assert.equal(AM.nextIndex(list, 2, 1), 0);
  assert.equal(AM.nextIndex(list, 0, -1), 2);
  assert.deepEqual(AM.menuPosition({ left: 100, top: 100, right: 200, bottom: 200 }, { w: 150, h: 200 }, { w: 1920, h: 1080 }), { x: 210, y: 100 });
  assert.deepEqual(AM.menuPosition({ left: 1700, top: 1000, right: 1800, bottom: 1100 }, { w: 150, h: 200 }, { w: 1920, h: 1080 }), { x: 1540, y: 876 });
  const item = { toObject: () => ({ _id: "x", name: "Épée", system: { props: { equipee: true, dur: 3 } } }) };
  assert.deepEqual(AM.transferData(item), { name: "Épée", system: { props: { equipee: false, dur: 3 } } });
  assert.equal(typeof api.actionMenu, "function");
  console.log("menu d'action OK");
}
