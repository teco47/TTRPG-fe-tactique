import assert from "node:assert/strict";
const M = new URL("../scripts/", import.meta.url).href;
const E = await import(M + "engine.js");
const C = await import(M + "config.js");
const P = await import(M + "progression.js").catch(e => ({ err: e }));

// Stats fixes et Puissances d'avant la 0.24.0 (−2), pour que les combats testés ne dépendent pas de l'équilibrage
const STATS = { Mercenaire: [19, 7, 3, 6, 3, 7, 7], Apprentie: [19, 3, 8, 3, 6, 7, 6], "Écuyer": [21, 7, 3, 6, 3, 5, 6], Brute: [25, 8, 3, 7, 4, 3, 5], Soldat: [21, 6, 3, 8, 4, 6, 5], Chasseur: [19, 7, 3, 3, 5, 8, 7], Coursier: [21, 5, 3, 4, 4, 7, 7] };
function unit(name, cls, stats, weaponName, extra = {}) {
  const c = C.CLASSES[cls];
  const [pv, f, m, d, r, t, v] = stats ?? STATS[cls];
  const w = [...C.WEAPONS, ...C.TOMES].find(x => x.nom === weaponName);
  const weapon = { id: "w1", uuid: "w1", name: w.nom, cat: C.WEAPON_TYPES[w.type].magic ? "tome" : "arme", type: w.type, rang: w.rang,
    pui: Math.max(0, w.pui - 2), prec: w.prec, crit: w.crit, poids: w.poids, porMin: w.porMin, porMax: w.porMax, dur: w.dur, durMax: w.dur,
    efficace: w.efficace ?? "", special: w.special, sansRiposte: w.sansRiposte, bonusEsq: w.bonusEsq ?? 0, bonusRes: w.bonusRes ?? 0, equipped: true };
  const ranks = {}; for (const k of Object.keys(C.WEAPON_TYPES)) ranks[k] = "D";
  return { name, className: cls, classData: c, level: 1, palier: 1, role: "secondaire", profil: C.profileFromKeywords(c.motsCles ?? []), keywords: C.withDefaultKeyword(c.motsCles ?? []), tags: "",
    base: { pv, for: f, mag: m, def: d, res: r, tech: t, vit: v, mvt: 5 }, hp: pv, wounds: 0,
    jetons: { bouclier: 0, aile: 0, esprit: 0 }, manual: { prec: 0, esq: 0, crit: 0, atq: 0, def: 0 },
    temp: {}, silenced: false, ranks, traits: [], weapons: [weapon], objects: [], ...extra };
}
const merc = unit("Mercenaire", "Mercenaire", null, "Épée bronze");
const bandit = unit("Bandit", "Brute", [20, 8, 4, 5, 4, 2, 5], "Hache bronze");
let f = E.buildForecast(merc, bandit, merc.weapons[0], bandit.weapons[0], { distance: 1 });
assert.equal(f.A.dmg, 6); assert.equal(f.A.hit, 107); assert.equal(f.D.dmg, 4); assert.equal(f.D.hit, 66); // rang D : triangle ±2 Atq, ±4 Préc
assert.equal(f.A.crit, 0); assert.equal(f.D.can, true);

const app = unit("Apprentie", "Apprentie", null, "Flamme");
f = E.buildForecast(app, bandit, app.weapons[0], bandit.weapons[0], { distance: 1 });
assert.equal(f.A.dmg, 8); assert.equal(f.A.hit, 98); assert.equal(f.D.dmg, 9); assert.equal(f.D.hit, 74);
// À distance 2, la hache ne riposte pas
f = E.buildForecast(app, bandit, app.weapons[0], bandit.weapons[0], { distance: 2 });
assert.equal(f.D.can, false); assert.equal(f.D.restriction, "hors de portée");

const ecu = unit("Écuyer", "Écuyer", null, "Lance bronze");
const spa = unit("Spadassin", "Mercenaire", [12, 7, 5, 5, 3, 6, 6], "Épée bronze");
f = E.buildForecast(ecu, spa, ecu.weapons[0], spa.weapons[0], { distance: 1 });
assert.equal(f.A.dmg, 7); assert.equal(f.D.dmg, 1);

// Garrec sur le fort : Esq 4 (19 sur le fort), Atq 16, Préc 76, Crit 1
const garrec = unit("Garrec", "Brute", [24, 10, 4, 6, 4, 3, 5], "Hache fer");
const s = E.combatStats(garrec, garrec.weapons[0], { terrain: "fort" });
assert.equal(s.atq, 17); assert.equal(s.prec, 81); assert.equal(s.esq, 19); assert.equal(s.crit, 1);
// Mercenaire contre Garrec sur le fort : 6 dégâts (100 %), riposte 5 (47 %)
f = E.buildForecast(merc, garrec, merc.weapons[0], garrec.weapons[0], { distance: 1, terrainD: "fort" });
assert.equal(f.A.dmg, 3); assert.equal(f.A.hit, 94); assert.equal(f.D.dmg, 9); assert.equal(f.D.hit, 63);

// Résolution : dés fixes
const seq = (arr) => { let i = 0; return () => arr[i++ % arr.length]; };
f = E.buildForecast({ ...app, hp: 9 }, bandit, app.weapons[0], bandit.weapons[0], { distance: 1 });
let r = E.resolveCombat(f, seq([10, 10, 99, 50, 50]));
// Apprentie (9 PV) touche (moyenne 10 ≤ 93), pas de crit (jet 99), Bandit touche (50 ≤ 69) → 9 dégâts : Apprentie tombe
assert.equal(r.log.length, 2); assert.equal(r.state.D.hp, 12); assert.equal(r.state.A.hp, 0);
assert.deepEqual(r.fallen.A, { wounds: 1, dead: false }); assert.equal(r.state.A.dur, 49);

// Double attaque et Bouclier
const fast = unit("Rapide", "Voleur", [14, 5, 5, 3, 4, 7, 14], "Épée bronze");
const sold = unit("Soldat", "Soldat", null, "Lance bronze", { traits: [{ name: "Bouclier", equipped: true, type: "jetons" }] });
f = E.buildForecast(fast, sold, fast.weapons[0], sold.weapons[0], { distance: 1 });
assert.equal(f.A.double, true);
assert.deepEqual(E.strikeOrder(f), ["A", "D", "A"]);
r = E.resolveCombat(f, seq([1, 1, 100]));
assert.equal(r.state.D.jetons.bouclier, 2);

// Critique x3, efficacité x3 (art Tir au pigeon), les deux x6
const ar = unit("Archer", "Chasseur", null, "Arc fer", { traits: [{ name: "Tir au pigeon", equipped: true, type: "art" }], ranks: Object.fromEntries(Object.keys(C.WEAPON_TYPES).map(k => [k, "D"])) });
const flyer = unit("Coursier", "Coursier", null, "Lance bronze");
f = E.buildForecast(ar, flyer, ar.weapons[0], flyer.weapons[0], { distance: 2, artA: "Tir au pigeon" });
assert.equal(f.A.effective, false); assert.equal(f.A.art.effective, true); assert.equal(f.D.can, false);
const base = (f.A.art.atq - f.A.art.defense);
r = E.resolveCombat(f, seq([1, 1, 1]));
assert.equal(r.log[0].crit, true); assert.equal(r.log[0].dmg, Math.min(flyer.hp, base * 6)); assert.equal(r.log[0].art, "Tir au pigeon");

// 2RN : 100 % et plus touche toujours sans jet
assert.deepEqual(E.rollHit(120, () => 100), { hit: true, rolls: [], value: null });
assert.equal(E.rollHit(50, seq([100, 1])).hit, true); // (100+1)/2 = 50

// Blessures : −3 par blessure au palier I
const hurt = { ...merc, wounds: 2 };
assert.equal(E.effectiveStats(hurt).for, 1);
// Rang insuffisant
const steel = { ...merc.weapons[0], name: "Épée acier", rang: "C" };
assert.match(E.weaponRestriction(merc, steel), /rang C requis/);

// Triangle selon le rang de l'unité (25/11/2026)
{
  const withRank = (u, t, r) => ({ ...u, ranks: { ...u.ranks, [t]: r } });
  const lance = withRank(unit("L", "Soldat", null, "Lance bronze"), "lance", "C");
  const epee = withRank(unit("S", "Mercenaire", null, "Épée bronze"), "epee", "A");
  let t = E.buildForecast(lance, epee, lance.weapons[0], epee.weapons[0], { distance: 1 });
  // Lance avantagée : bonus de son rang C ; épée désavantagée : malus du rang C de l'adversaire (pas son propre A)
  assert.deepEqual(t.A.triMod, { atq: 4, prec: 8 }); assert.deepEqual(t.D.triMod, { atq: -4, prec: -8 });
  // Rang D de l'unité avantagée : ±2/±4, même avec une arme d'argent (0.20.0 : plus de rang E)
  const lE = unit("L", "Soldat", null, "Lance argent");
  t = E.buildForecast(lE, epee, lE.weapons[0], epee.weapons[0], { distance: 1 });
  assert.deepEqual(t.A.triMod, { atq: 2, prec: 4 }); assert.deepEqual(t.D.triMod, { atq: -2, prec: -4 });
  // Hache rang B contre lance rang D : hache avantagée +6/+12, lance −6/−12
  const h = withRank(unit("H", "Brute", null, "Hache bronze"), "hache", "B");
  const lD = withRank(unit("L", "Soldat", null, "Lance bronze"), "lance", "D");
  t = E.buildForecast(lD, h, lD.weapons[0], h.weapons[0], { distance: 1 });
  assert.deepEqual(t.A.triMod, { atq: -6, prec: -12 }); assert.deepEqual(t.D.triMod, { atq: 6, prec: 12 });
}
console.log("engine OK");
// Traits à condition cochés dans la prévision (0.11.0)
{
  const g = unit("Garrec", "Brute", [24, 10, 4, 6, 4, 3, 5], "Hache fer");
  const m = unit("Mercenaire", "Mercenaire", null, "Épée bronze");
  const base = E.buildForecast(m, g, m.weapons[0], g.weapons[0], { distance: 1 });
  // Charge cochée ; Garde ferme passe par le bonus de situation (calculé sur le plateau)
  const on = E.buildForecast(m, g, m.weapons[0], g.weapons[0], { distance: 1, activationsA: { Charge: true }, situationalD: { def: 2 } });
  assert.equal(on.A.atq, base.A.atq + 2); assert.equal(on.A.prec, base.A.prec + 5);
  assert.equal(on.A.dmg, Math.max(1, base.A.dmg - 2 + 2)); assert.equal(on.A.defense, base.A.defense + 2);
  // Recueillement : +3 Mag par le bonus de situation
  const a = unit("Apprentie", "Apprentie", null, "Flamme");
  const l = E.buildForecast(a, g, a.weapons[0], g.weapons[0], { distance: 2, situationalA: { mag: 3 } });
  assert.equal(l.A.atq, E.buildForecast(a, g, a.weapons[0], g.weapons[0], { distance: 2 }).A.atq + 3);
}
console.log("activations OK");
// Variantes d'armes physiques (0.19.0)
{
  const withW = (u, name) => unit(u.name, u.className, [u.base.pv, u.base.for, u.base.mag, u.base.def, u.base.res, u.base.tech, u.base.vit], name, { keywords: u.keywords, ranks: u.ranks });
  const allRanks = (r) => Object.fromEntries(Object.keys(C.WEAPON_TYPES).map(k => [k, r]));
  // Efficacité : Puissance × 3. Mercenaire (For 7) + Épée longue (Pui 6, rang D) contre Écuyer (Déf 6) : 7 + 18 − 2 (triangle) − 6 = 17
  const m = unit("Mercenaire", "Mercenaire", null, "Épée longue", { ranks: allRanks("D") });
  const cav = unit("Écuyer", "Écuyer", null, "Lance bronze", { keywords: ["cavalier"] });
  let t = E.buildForecast(m, cav, m.weapons[0], cav.weapons[0], { distance: 1 });
  assert.equal(t.A.effective, true); // triangle : épée désavantagée contre lance, rang D de l'Écuyer : −2
  assert.equal(t.A.dmg, 17);
  // Critique : × 3 sur (Atq − Déf), efficacité comprise
  let r = E.resolveCombat(t, seq([1, 1, 1]));
  assert.equal(r.log[0].crit, true); assert.equal(r.log[0].dmg, Math.min(cav.hp, 21 * 3));

  // Arme dual (0.7.0) : double attaque garantie, sans cumul avec la Vitesse
  const sold = unit("Soldat", "Soldat", null, "Lance bronze");
  const slow = unit("Lent", "Mercenaire", [20, 8, 3, 7, 4, 3, 6], "Épée dual", { ranks: allRanks("A") });
  t = E.buildForecast(slow, sold, slow.weapons[0], sold.weapons[0], { distance: 1 });
  assert.equal(t.A.dual, true); assert.equal(t.A.double, true); assert.equal(E.strikeCount(t.A), 2);
  assert.deepEqual(E.strikeOrder(t), ["A", "D", "A"]);
  const quick = unit("Rapide", "Voleur", [14, 5, 5, 3, 4, 7, 20], "Épée dual", { ranks: allRanks("A") });
  t = E.buildForecast(quick, sold, quick.weapons[0], sold.weapons[0], { distance: 1 });
  assert.equal(E.strikeCount(t.A), 2); // déjà plus rapide : toujours deux coups, pas quatre
  // En riposte aussi
  const dualD = unit("Soldat", "Soldat", null, "Lance dual", { ranks: allRanks("A") });
  t = E.buildForecast(quick, dualD, quick.weapons[0], dualD.weapons[0], { distance: 1 });
  assert.equal(t.D.double, true);
  // Ancienne arme brave (objet d'un monde d'avant la 0.7.0) : toujours deux coups d'affilée
  const brave = { ...quick, weapons: [{ ...quick.weapons[0], special: "brave", name: "Épée héros" }] };
  t = E.buildForecast(brave, sold, brave.weapons[0], sold.weapons[0], { distance: 1 });
  assert.equal(t.A.brave, true); assert.equal(E.strikeCount(t.A), 4);
  const tank = { ...sold, hp: 60, base: { ...sold.base, pv: 60 } };
  const brave60 = { ...brave, hp: 60, base: { ...brave.base, pv: 60 } };
  const tt = E.buildForecast(brave60, tank, brave.weapons[0], tank.weapons[0], { distance: 1 });
  r = E.resolveCombat(tt, seq([100]));
  assert.equal(r.log.filter(e => e.who === "A").length, 4); assert.equal(r.state.A.dur, 30 - 4);

  // Brise-lance contre une lance : avantage, doublé (rang D : +4 Pui, +8 Préc) ; contre une hache : désavantage doublé
  const br = unit("S", "Mercenaire", null, "Brise-lance", { ranks: allRanks("D") });
  const lD = unit("L", "Soldat", null, "Lance bronze", { ranks: allRanks("D") });
  t = E.buildForecast(br, lD, br.weapons[0], lD.weapons[0], { distance: 1 });
  assert.deepEqual(t.A.triMod, { atq: 4, prec: 8 }); assert.deepEqual(t.D.triMod, { atq: -4, prec: -8 }); assert.equal(t.A.reaver, true);
  const hD = unit("H", "Brute", null, "Hache bronze", { ranks: allRanks("D") });
  t = E.buildForecast(br, hD, br.weapons[0], hD.weapons[0], { distance: 1 });
  assert.deepEqual(t.A.triMod, { atq: -4, prec: -8 }); assert.deepEqual(t.D.triMod, { atq: 4, prec: 8 });
  // Brise-lance contre Brise-hache : les deux inversions s'annulent (épée contre lance : désavantage normal)
  const bh = unit("L", "Soldat", null, "Brise-hache", { ranks: allRanks("B") });
  t = E.buildForecast(br, bh, br.weapons[0], bh.weapons[0], { distance: 1 });
  assert.deepEqual(t.A.triMod, { atq: -6, prec: -12 });

  // Arme magique (0.7.0) : Mag + Pui + rang contre la Rés, à toute distance, critique possible
  const lb = unit("S", "Mercenaire", [14, 8, 5, 6, 3, 7, 7], "Épée-lumière", { ranks: allRanks("B") });
  const tgt = unit("Cible", "Brute", [20, 8, 4, 9, 2, 2, 5], "Hache bronze");
  t = E.buildForecast(lb, tgt, lb.weapons[0], tgt.weapons[0], { distance: 1 });
  assert.equal(t.A.magicSword, true); assert.equal(t.A.dmg, 5 + 8 + 4 + 6 - 2); // +6 : triangle au rang B
  assert.ok(t.A.crit > 0);
  t = E.buildForecast(lb, tgt, lb.weapons[0], tgt.weapons[0], { distance: 2 });
  assert.equal(t.A.dmg, 5 + 8 + 4 + 6 - 2); assert.equal(t.D.can, false);
  // Épée runique : magique, sans drain
  const rs = unit("S", "Mercenaire", [14, 8, 5, 6, 3, 7, 7], "Épée runique", { ranks: allRanks("A") });
  t = E.buildForecast(rs, tgt, rs.weapons[0], tgt.weapons[0], { distance: 1 });
  assert.equal(t.A.magicSword, true); assert.equal(t.A.drain, false);
  // Anciennes valeurs : lumière (magique à 2 cases, For/2, sans critique), runique (drain)
  const old = { ...lb, weapons: [{ ...lb.weapons[0], special: "lumiere" }] };
  t = E.buildForecast(old, tgt, old.weapons[0], tgt.weapons[0], { distance: 1 });
  assert.equal(t.A.magicSword, false);
  t = E.buildForecast(old, tgt, old.weapons[0], tgt.weapons[0], { distance: 2 });
  assert.equal(t.A.magicSword, true); assert.equal(t.A.dmg, 4 + 8 + 4 + 6 - 2); assert.equal(t.A.crit, 0);
  const oldR = { ...rs, hp: 5, weapons: [{ ...rs.weapons[0], special: "runique" }] };
  t = E.buildForecast(oldR, tgt, oldR.weapons[0], tgt.weapons[0], { distance: 1 });
  assert.equal(t.A.drain, true);
  r = E.resolveCombat(t, seq([1, 1, 100, 100, 100]));
  assert.equal(r.log[0].drain, Math.min(r.log[0].dmg, 14 - 5));

  // Hache noire : 25 % de chances que le coup touche le porteur (Atq contre sa propre Déf)
  assert.equal(C.HACHE_NOIRE_CHANCE, 25);
  const hn = unit("B", "Brute", [20, 8, 3, 7, 4, 3, 5], "Hache noire", { ranks: allRanks("D") });
  t = E.buildForecast(hn, sold, hn.weapons[0], sold.weapons[0], { distance: 1 });
  assert.equal(t.A.devil, true); assert.equal(t.A.selfDmg, (8 + 16) - 7);
  r = E.resolveCombat(t, seq(t.A.hit >= 100 ? [25, 100] : [1, 1, 25, 100, 100]));
  assert.equal(r.log[0].selfHit, true); assert.equal(r.log[0].hpAfter.A, 20 - 17); assert.equal(r.log[0].hpAfter.D, sold.hp);
  r = E.resolveCombat(t, seq(t.A.hit >= 100 ? [26, 100] : [1, 1, 26, 100, 100, 100]));
  assert.equal(r.log[0].selfHit, false); assert.ok(r.state.D.hp < sold.hp);

  // Catalogue (révision 0.7.0) : 52 armes (+ Griffe spectrale en 0.17.0), 31 tomes, 11 sceptres, noms uniques, renommage des armes de base
  assert.equal(C.WEAPONS.length, 53);
  assert.equal(C.TOMES.length, 31); assert.equal(C.STAVES.length, 11);
  const allNames = [...C.WEAPONS, ...C.TOMES, ...C.STAVES, ...C.OBJECTS].map(w => w.nom);
  assert.equal(new Set(allNames).size, allNames.length);
  assert.ok(!C.WEAPONS.concat(C.TOMES).some(w => w.rang === "S" || w.rang === "Perso")); // pas d'arme S pour l'instant
  assert.equal(C.WEAPON_RENAMES["Lance d'acier"], "Lance acier"); assert.equal(C.WEAPON_RENAMES["Épée de bronze"], "Épée bronze");
  for (const n of Object.values(C.WEAPON_RENAMES)) assert.ok(C.WEAPONS.some(w => w.nom === n && w.base), n);
  assert.deepEqual([C.WEAPONS.find(w => w.nom === "Arc long").porMin, C.WEAPONS.find(w => w.nom === "Arc long").porMax], [2, 3]);
}
console.log("variantes d'armes OK");

// 0.21.1 : couleurs des tomes (rouge = épée/Lumière, vert = hache/Anima, bleu = lance/Ténèbres)
{
  const w = (type) => ({ type });
  assert.equal(E.triangle(w("anima"), w("hache")), 0);      // même couleur : neutre
  assert.equal(E.triangle(w("hache"), w("anima")), 0);
  assert.equal(E.triangle(w("anima"), w("lance")), 1);      // vert bat bleu
  assert.equal(E.triangle(w("anima"), w("epee")), -1);      // rouge bat vert
  assert.equal(E.triangle(w("tenebres"), w("lance")), 0);
  assert.equal(E.triangle(w("tenebres"), w("epee")), 1);    // bleu bat rouge
  assert.equal(E.triangle(w("tenebres"), w("hache")), -1);
  assert.equal(E.triangle(w("lumiere"), w("anima")), 1);    // rouge bat vert
  assert.equal(E.triangle(w("anima"), w("tenebres")), 1);   // vert bat bleu
  assert.equal(E.triangle(w("tenebres"), w("lumiere")), 1); // bleu bat rouge
}

// Types d'unité affichés au-dessus du badge d'arme (0.28.0)
{
  const { unitTypes } = await import(new URL("../scripts/engine.js", import.meta.url).href);
  const assert = (await import("node:assert/strict")).default;
  // 0.32.0 : le type vient seulement des mots-clés ; Infanterie n'a pas d'icône
  assert.deepEqual(unitTypes({ keywords: ["infanterie"] }), []);
  assert.deepEqual(unitTypes({ keywords: ["cavalier"] }), ["cavalier"]);
  assert.deepEqual(unitTypes({ keywords: ["blinde", "cavalier"] }), ["blinde", "cavalier"]);
  assert.deepEqual(unitTypes({ keywords: ["Dragon", "monstre", "Blindé"] }), ["blinde", "dragon"]);
  assert.deepEqual(unitTypes(null), []);
  console.log("types d'unité OK");
}

// 0.32.0 : déplacement déduit des mots-clés, Infanterie par défaut, efficacité sur les mêmes mots-clés
{
  const C = await import(new URL("../scripts/config.js", import.meta.url).href);
  const E = await import(new URL("../scripts/engine.js", import.meta.url).href);
  const assert = (await import("node:assert/strict")).default;
  assert.equal(C.profileFromKeywords([]), "pied");
  assert.equal(C.profileFromKeywords(["infanterie"]), "pied");
  assert.equal(C.profileFromKeywords(["cavalier"]), "monte");
  assert.equal(C.profileFromKeywords(["blinde"]), "lourd");
  assert.equal(C.profileFromKeywords(["blinde", "cavalier"]), "montelourd");
  assert.equal(C.profileFromKeywords(["cavalier", "volant"]), "volant");
  assert.deepEqual(C.withDefaultKeyword(["dragon"]), ["infanterie", "dragon"]);
  assert.deepEqual(C.withDefaultKeyword(["infanterie", "cavalier"]), ["cavalier"]);
  assert.deepEqual(C.withDefaultKeyword(["infanterie", "infanterie"]), ["infanterie"]);
  // Fiches lues : Soldat = Infanterie à pied ; Soldat avec le mot-clé libre Cavalier = monté, et l'Épée longue est efficace
  const actor = (classe, tags = "") => ({ name: classe, items: [], effects: [], system: { props: { classe, tags, rang_epee: "D" } } });
  const soldat = E.readUnit(actor("Soldat"));
  assert.deepEqual(soldat.keywords, ["infanterie"]); assert.equal(soldat.profil, "pied");
  const monte = E.readUnit(actor("Soldat", "Cavalier"));
  assert.deepEqual(monte.keywords, ["cavalier"]); assert.equal(monte.profil, "monte");
  assert.deepEqual(E.unitTypes(monte), ["cavalier"]);
  assert.equal(E.readUnit(actor("Écuyer")).profil, "monte");
  assert.equal(E.readUnit(actor("Coursier")).profil, "volant");
  const longue = { ...C.WEAPONS.find(w => w.nom === "Épée longue"), name: "Épée longue" };
  assert.equal(E.isEffective(soldat, longue, monte), true);
  assert.equal(E.isEffective(soldat, longue, soldat), false);
  // Un ancien champ « profil » de la fiche n'est plus lu (la migration le transforme en mot-clé)
  const vieux = E.readUnit({ ...actor("Soldat"), system: { props: { classe: "Soldat", profil: "monte" } } });
  assert.equal(vieux.profil, "pied");
  assert.equal(E.sheetSummary(monte).deplacement, "Monté");
  console.log("déplacement par mots-clés OK");
}
