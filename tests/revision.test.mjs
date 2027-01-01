// Révision des armes 0.7.0 (validée par Teco le 17/12/2026) : effets des nouvelles armes, sceptres et objets.
import assert from "node:assert/strict";
const M = new URL("../scripts/", import.meta.url).href;
const E = await import(M + "engine.js");
const C = await import(M + "config.js");
const G = await import(M + "enemies.js");

const allRanks = (r) => Object.fromEntries(Object.keys(C.WEAPON_TYPES).map(k => [k, r]));
function unit(name, cls, stats, weaponName, extra = {}) {
  const c = C.CLASSES[cls];
  const [pv, f, m, d, r, t, v] = stats ?? [c.pv, c.for, c.mag, c.def, c.res, c.tech, c.vit];
  const w = [...C.WEAPONS, ...C.TOMES].find(x => x.nom === weaponName) ?? C.STAVES.find(x => x.nom === weaponName);
  assert.ok(w, weaponName);
  const cat = w.type === "sceptre" ? "sceptre" : C.WEAPON_TYPES[w.type].magic ? "tome" : "arme";
  const weapon = { id: "w1", uuid: "w1", name: w.nom, cat, type: w.type, rang: w.rang,
    pui: w.pui ?? 0, prec: w.prec ?? 0, crit: w.crit ?? 0, poids: w.poids ?? 0, porMin: w.porMin, porMax: w.porMax, dur: w.dur, durMax: w.dur,
    efficace: w.efficace ?? "", special: w.special ?? "aucun", sansRiposte: !!w.sansRiposte, bonusEsq: w.bonusEsq ?? 0, bonusDef: w.bonusDef ?? 0, bonusRes: w.bonusRes ?? 0,
    malusStat: w.malusStat ?? "aucun", malusVal: w.malusVal ?? 0, effetCle: w.effetCle, soin: w.soin ?? 0, porteeMag: !!w.porteeMag, equipped: true };
  return { name, className: cls, classData: c, level: 1, palier: 1, role: "secondaire", profil: "pied", keywords: C.withDefaultKeyword(c.motsCles ?? []), tags: "",
    base: { pv, for: f, mag: m, def: d, res: r, tech: t, vit: v, mvt: 5 }, hp: pv, wounds: 0,
    jetons: { bouclier: 0, aile: 0, esprit: 0 }, manual: { prec: 0, esq: 0, crit: 0, atq: 0, def: 0 },
    temp: {}, silenced: false, ranks: allRanks("A"), traits: [], weapons: [weapon], objects: [], ...extra };
}
const seq = (arr) => { let i = 0; return () => arr[i++ % arr.length]; };

// Catalogue : valeurs clés de la révision
const byName = (n) => [...C.WEAPONS, ...C.TOMES].find(w => w.nom === n);
assert.deepEqual(["pui", "prec", "crit", "poids", "dur", "prix", "rang"].map(k => byName("Épée fer")[k]), [7, 90, 0, 1, 40, 350, "D"]); // 0.24.0 : +2 Pui partout
assert.deepEqual(["Épée bronze", "Flamme", "Baliste", "Luna", "Dôme", "Éclipse"].map(n => byName(n).pui), [4, 6, 10, 0, 0, 0]);
assert.equal(byName("Épée bronze").crit, null); // bronze : −5 au critique
assert.deepEqual([byName("Arc court").porMin, byName("Arc court").porMax], [1, 2]);
assert.deepEqual([byName("Thoron").porMin, byName("Thoron").porMax], [1, 3]);
assert.deepEqual([byName("Fulguration").porMin, byName("Fulguration").porMax, byName("Fulguration").sansRiposte], [3, 10, true]);
assert.deepEqual(C.TOMES.filter(t => ["Bourrasque", "Vent", "Tempête", "Excalibur"].includes(t.nom)).map(t => t.poids), [0, 1, 2, 3]);
assert.equal(byName("Éclat").efficace ?? "", ""); // 18/12/2026 : l'efficacité passe à l'art Séraphin
assert.deepEqual([byName("Flash").malusStat, byName("Flash").malusVal], ["prec", -15]);
assert.deepEqual([byName("Banshee").malusStat, byName("Banshee").malusVal], ["mvt", -2]);
for (const [cls, start] of [["Prêtre", "Éclat"], ["Apprentie", "Flamme"], ["Shaman", "Miasme"]]) {
  assert.equal(C.CLASSES[cls].depart, start);
  assert.ok(byName(start), start);
}
for (const c of Object.values(C.CLASSES)) assert.ok(byName(c.depart) || C.STAVES.some(s => s.nom === c.depart), c.depart);
assert.equal(C.OBJECTS.filter(o => o.effetCle === "booster").length, 8);
assert.ok(!C.OBJECTS.some(o => o.nom === "Booster" || o.nom === "Fleur"));
assert.equal(C.OBJECTS.find(o => o.nom === "Bottes").stat, "mvt");
assert.deepEqual(["stat", "tours", "uses", "prix"].map(k => C.OBJECTS.find(o => o.nom === "Peau de pierre")[k]), ["def", 0, 3, 1000]);
assert.ok(C.KEYWORDS.some(k => k.cle === "bete") && C.KEYWORDS.some(k => k.cle === "mort-vivant"));

// Efficace contre les morts-vivants : seulement avec l'art Séraphin (18/12/2026)
{
  const scribe = unit("Prêtre", "Prêtre", null, "Éclat", { traits: [{ name: "Séraphin", equipped: true, type: "art" }] });
  const ghost = unit("Spectre", "Brute", null, "Hache bronze", { keywords: ["infanterie", "mort-vivant"] });
  assert.equal(E.buildForecast(scribe, ghost, scribe.weapons[0], ghost.weapons[0], { distance: 2 }).A.effective, false);
  assert.equal(E.buildForecast(scribe, ghost, scribe.weapons[0], ghost.weapons[0], { distance: 2, artA: "Séraphin" }).A.art.effective, true);
}

// Luna : ignore la Rés, ne double jamais
{
  const sh = unit("Shaman", "Shaman", [19, 3, 12, 4, 7, 6, 30], "Luna");
  const tgt = unit("Cible", "Brute", [30, 8, 4, 9, 20, 2, 2], "Hache bronze");
  const f = E.buildForecast(sh, tgt, sh.weapons[0], tgt.weapons[0], { distance: 2 });
  assert.equal(f.A.defense, 0); assert.equal(f.A.double, false);
}

// Malus et poison : signalés par la prévision (posés par combat.js après le combat)
{
  const sh = unit("Shaman", "Shaman", null, "Nuée");
  const ch = unit("Chasseur", "Chasseur", null, "Arc venin");
  const tgt = unit("Cible", "Brute", null, "Hache bronze");
  assert.deepEqual(E.buildForecast(sh, tgt, sh.weapons[0], tgt.weapons[0], { distance: 3 }).A.malus, { stat: "vit", value: -3 });
  const f = E.buildForecast(ch, tgt, ch.weapons[0], tgt.weapons[0], { distance: 2 });
  assert.equal(f.A.poison, true);
  const r = E.resolveCombat(f, seq([1, 1, 100]));
  assert.equal(r.state.A.hits, 1);
}

// Malus de Mouvement : effets temporaires sur le Mouvement
{
  const u = unit("U", "Soldat", null, "Lance fer", { temp: { mvt: -2 } });
  assert.equal(E.effectiveStats(u).mvt, 3);
}

// Dôme : ne peut pas attaquer ni riposter, +5 Déf/Rés équipé
{
  const sc = unit("Prêtre", "Prêtre", null, "Dôme");
  const tgt = unit("Cible", "Brute", null, "Hache bronze");
  let f = E.buildForecast(sc, tgt, sc.weapons[0], tgt.weapons[0], { distance: 1 });
  assert.equal(f.A.can, false);
  f = E.buildForecast(tgt, sc, tgt.weapons[0], sc.weapons[0], { distance: 1 });
  assert.equal(f.D.can, false); assert.match(f.D.restriction, /Dôme/);
  const plain = E.combatStats(sc, null);
  const dome = E.combatStats(sc, sc.weapons[0]);
  assert.equal(dome.def - plain.def, 5); assert.equal(dome.res - plain.res, 5);
}

// Requiem : survit à 5 PV une fois par combat et riposte avec Pui × 2, à n'importe quelle distance
{
  const sc = unit("Prêtre", "Prêtre", [19, 3, 10, 3, 3, 6, 6], "Requiem", { hp: 4 });
  const archer = unit("Archer", "Chasseur", [20, 9, 3, 2, 1, 8, 6], "Arc argent");
  const f = E.buildForecast(archer, sc, archer.weapons[0], sc.weapons[0], { distance: 2 });
  assert.equal(f.D.requiem, true);
  // Archer touche (coup mortel), pas de critique ; Requiem touche
  const r = E.resolveCombat(f, seq([1, 1, 100, 1, 1, 100, 100]));
  assert.equal(r.log[0].requiem, true);
  assert.equal(r.log[0].hpAfter.D, 4); // déjà sous 5 PV : reste à 4
  assert.equal(r.log[1].requiemStrike, true);
  const expected = Math.max(1, f.D.atq + byName("Requiem").pui - f.D.defense);
  assert.equal(r.log[1].dmg, Math.min(20, expected));
  // Baliste à 5 cases (pas de riposte possible) : le Requiem riposte quand même
  const bal = unit("Baliste", "Chasseur", [20, 9, 3, 2, 1, 8, 6], "Baliste");
  const far = E.buildForecast(bal, sc, bal.weapons[0], sc.weapons[0], { distance: 5 });
  assert.equal(far.D.can, false);
  const rf = E.resolveCombat(far, seq([1, 1, 100, 1, 1]));
  assert.equal(rf.log[0].requiem, true); assert.equal(rf.log[1].requiemStrike, true);
}
{
  // Requiem à PV pleins, coup mortel : reste à 5 PV ; une seule fois par combat
  const sc = unit("Prêtre", "Prêtre", [19, 3, 10, 3, 3, 6, 0], "Requiem", { hp: 12 });
  const brute = unit("Brute", "Brute", [100, 30, 3, 2, 30, 8, 20], "Hache argent");
  const f = E.buildForecast(brute, sc, brute.weapons[0], sc.weapons[0], { distance: 1 });
  assert.equal(f.A.double, true);
  const r = E.resolveCombat(f, seq([1, 1, 100]));
  const deaths = r.log.filter(e => e.requiem);
  assert.equal(deaths.length, 1);
  assert.equal(deaths[0].hpAfter.D, 5);
  assert.equal(r.state.D.hp, 0); // le deuxième coup mortel l'achève
}

// Sceptres : portée 1 à Mag/2 (arrondi à l'inférieur, au moins 1), Silence bloque tomes et sceptres, Sommeil bloque tout
{
  const moine = unit("Moine", "Moine", [19, 3, 9, 3, 8, 5, 6], "Silence");
  assert.deepEqual(E.weaponRange(moine, moine.weapons[0]), [1, 4]);
  const faible = unit("Moine", "Moine", [19, 3, 1, 3, 8, 5, 6], "Silence");
  assert.deepEqual(E.weaponRange(faible, faible.weapons[0]), [1, 1]);
  assert.match(E.weaponRestriction({ ...moine, silenced: true }, moine.weapons[0]), /Silence/);
  const sold = unit("Soldat", "Soldat", null, "Lance fer");
  assert.equal(E.weaponRestriction({ ...sold, asleep: true }, sold.weapons[0]), "endormi");
  // Insensible
  assert.equal(E.isImmune({ keywords: ["infanterie", "insensible"] }, "sommeil"), true);
  assert.equal(E.isImmune({ keywords: ["insensible-silence"] }, "silence"), true);
  assert.equal(E.isImmune({ keywords: ["insensible-silence"] }, "folie"), false);
}

// Butin des ennemis : « Booster » devient un des 8 boosters
{
  const names = C.BOOSTERS.map(b => b[0]);
  // chance 0 < 1 → tirage ; pool[5] (index 5/6 → 0.9) = Booster au niveau 10 ; puis booster index 0.5 × 8 = 4
  const drop = G.randomDrop(seq([0, 0.9, 0.5]), 0.35, 10);
  assert.ok(names.includes(drop), drop);
  assert.equal(G.randomDrop(seq([0, 0.9, 0.5]), 0.35, 1), "Potion");
}

// Générateur d'ennemis : tomes de base de chaque école
assert.equal(G.defaultWeapon("Apprentie", 1, "D"), "Flamme");
assert.equal(G.defaultWeapon("Prêtre", 1, "D"), "Éclat");
assert.equal(G.defaultWeapon("Shaman", 12, "C"), "Mort");
assert.equal(G.defaultWeapon("Moine", 30, "A"), "Guérison");
console.log("révision 0.7.0 OK");

// 0.7.2 : plan de la macro « FE – Régénérer le catalogue »
{
  const S = await import(M + "setup.js");
  const groups = S.catalogGroups();
  const plan = S.catalogSyncPlan([
    { id: "a", name: "Épée fer", type: "arme" },      // gardée, mise à jour
    { id: "b", name: "Épée héros", type: "arme" },    // retirée par la révision
    { id: "c", name: "Épée fer", type: "arme" },      // doublon
    { id: "d", name: "Potion", type: "objet" }
  ], groups);
  const total = groups.reduce((n, [, list]) => n + list.length, 0);
  assert.deepEqual(plan.update.map(u => u.id).sort(), ["a", "d"]);
  assert.deepEqual(plan.remove.sort(), ["b", "c"]);
  assert.equal(plan.create.length, total - 2);
  assert.deepEqual(plan.update.find(u => u.id === "a").path, ["Armes", "Épées"]);
  assert.equal(S.macroFolder("FE – Régénérer le catalogue"), "Campagne et MJ");
  assert.ok(S.MACROS.some(m => m[0] === "FE – Régénérer le catalogue"));
}
console.log("régénération du catalogue OK");
