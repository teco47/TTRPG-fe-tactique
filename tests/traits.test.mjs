// Révision des traits du 18/12/2026 : arts de combat, traits automatiques, dossiers.
import assert from "node:assert/strict";
globalThis.Hooks ??= { once() {}, on() {} };
globalThis.CONST ??= { TOKEN_DISPOSITIONS: { FRIENDLY: 1, HOSTILE: -1, NEUTRAL: 0 } };
globalThis.foundry ??= { utils: { deepClone: x => structuredClone(x), escapeHTML: s => s } };
globalThis.game ??= { system: { id: "fe-tactique" }, settings: { get() {} } };
const M = new URL("../scripts/", import.meta.url).href;
const E = await import(M + "engine.js");
const C = await import(M + "config.js");
const T = await import(M + "traits.js");

function unit(name, cls, stats, weaponName, extra = {}) {
  const c = C.CLASSES[cls];
  const [pv, f, m, d, r, t, v] = stats ?? [c.pv, c.for, c.mag, c.def, c.res, c.tech, c.vit];
  const w = [...C.WEAPONS, ...C.TOMES].find(x => x.nom === weaponName);
  const weapon = { id: "w1", uuid: "w1", name: w.nom, cat: C.WEAPON_TYPES[w.type].magic ? "tome" : "arme", type: w.type, rang: w.rang,
    pui: w.pui, prec: w.prec, crit: w.crit, poids: w.poids, porMin: w.porMin, porMax: w.porMax, dur: w.dur, durMax: w.dur,
    efficace: w.efficace ?? "", special: w.special, sansRiposte: w.sansRiposte, bonusEsq: w.bonusEsq ?? 0, bonusRes: w.bonusRes ?? 0, equipped: true };
  const ranks = {}; for (const k of Object.keys(C.WEAPON_TYPES)) ranks[k] = "D";
  return { name, className: cls, classData: c, level: 1, palier: 1, role: "secondaire", profil: C.profileFromKeywords(c.motsCles ?? []), keywords: C.withDefaultKeyword(c.motsCles ?? []), tags: "",
    base: { pv, for: f, mag: m, def: d, res: r, tech: t, vit: v, mvt: 5 }, hp: pv, wounds: 0,
    jetons: { bouclier: 0, aile: 0, esprit: 0 }, manual: { prec: 0, esq: 0, crit: 0, atq: 0, def: 0 },
    temp: {}, silenced: false, ranks, traits: [], weapons: [weapon], objects: [], ...extra };
}
const tr = (...names) => names.map(name => ({ name, equipped: true, type: C.ARTS[name] ? "art" : "auto" }));
const seq = (arr) => { let i = 0; return () => arr[i++ % arr.length]; };

// Catalogue
const baseArts = C.TRAITS.filter(t => t.type === "art" && t.classes.split(/,\s*/).every(c => C.CLASSES[c]));
assert.equal(baseArts.length, 12); // + Croc-en-jambe (0.11.0)
assert.ok(baseArts.every(t => t.prix === 4));
for (const n of C.RETIRED_TRAITS) assert.ok(!C.TRAITS.some(t => t.nom === n), n);
assert.equal(C.TRAITS.find(t => t.nom === "Coup de poignard").effet, "Art de combat (épée, à 1 case, −5 Dur) : +10 Critique");
assert.equal(C.TRAITS.find(t => t.nom === "Tir courbé").effet, "Art de combat (arc, à 2 cases ou plus, −5 Dur) : +1 portée");
assert.equal(C.TRAITS.find(t => t.nom === "Tornade").effet, "Art de combat (tome d'Anima du Vent, −5 Dur) : efficace contre les Volants");
assert.ok(!C.TRAITS.some(t => t.nom === "Transport")); // retiré (0.11.0)

// Art : seulement la première attaque, 5 de durabilité pour ce coup
{
  const fast = unit("Voleur", "Voleur", [14, 6, 5, 3, 4, 7, 14], "Épée bronze", { traits: tr("Lame puissante") });
  const tgt = unit("Cible", "Brute", [40, 6, 4, 4, 4, 2, 3], "Hache bronze");
  const plain = E.buildForecast(fast, tgt, fast.weapons[0], tgt.weapons[0], { distance: 1 });
  const f = E.buildForecast(fast, tgt, fast.weapons[0], tgt.weapons[0], { distance: 1, artA: "Lame puissante" });
  assert.equal(f.A.double, true);
  assert.equal(f.A.art.atq, plain.A.atq + 3); assert.equal(f.A.atq, plain.A.atq); // le deuxième coup reste normal
  const r = E.resolveCombat(f, seq([1, 1, 100])); // tout touche, jamais de critique
  const mine = r.log.filter(s => s.who === "A");
  assert.equal(mine[0].art, "Lame puissante"); assert.equal(mine[1].art, null);
  assert.equal(mine[0].dmg, f.A.art.dmg); assert.equal(mine[1].dmg, f.A.dmg);
  assert.equal(r.state.A.dur, fast.weapons[0].dur - 5 - 1);
}
// Art indisponible : mauvaise arme, mauvaise distance, trait absent
{
  const v = unit("Voleur", "Voleur", null, "Épée bronze", { traits: tr("Coup de poignard") });
  assert.equal(E.artRestriction(v, v.weapons[0], "Coup de poignard", 1), null);
  assert.ok(E.artRestriction(v, v.weapons[0], "Coup de poignard", 2));
  assert.ok(E.artRestriction(v, v.weapons[0], "Lame puissante", 1));
  const tgt = unit("Cible", "Brute", null, "Hache bronze");
  const f = E.buildForecast(v, tgt, v.weapons[0], tgt.weapons[0], { distance: 1, artA: "Lame puissante" });
  assert.equal(f.A.art, null);
}
// Esquive de l'art : vaut contre la riposte qui suit le premier coup
{
  const c = unit("Coursier", "Coursier", null, "Lance bronze", { traits: tr("Piqué") });
  const tgt = unit("Cible", "Mercenaire", null, "Épée bronze");
  const plain = E.buildForecast(c, tgt, c.weapons[0], tgt.weapons[0], { distance: 1 });
  const f = E.buildForecast(c, tgt, c.weapons[0], tgt.weapons[0], { distance: 1, artA: "Piqué" });
  assert.equal(f.A.art.hit, plain.A.hit + 10);
  assert.equal(f.A.art.counterHit, Math.max(0, plain.D.hit - 10));
  const r = E.resolveCombat(f, seq([1, 1, 100]));
  assert.equal(r.log[1].who, "D"); assert.equal(r.log[1].rate, f.A.art.counterHit);
}
// Tir courbé : +1 portée, utilisable à 2 cases ou plus
{
  const h = unit("Chasseur", "Chasseur", null, "Arc bronze", { traits: tr("Tir courbé") });
  const tgt = unit("Cible", "Brute", null, "Hache bronze");
  assert.deepEqual(E.weaponReach(h, h.weapons[0]), [2, 3]);
  assert.deepEqual(E.weaponRange(h, h.weapons[0]), [2, 2]);
  assert.equal(E.buildForecast(h, tgt, h.weapons[0], tgt.weapons[0], { distance: 3 }).A.can, false);
  assert.equal(E.buildForecast(h, tgt, h.weapons[0], tgt.weapons[0], { distance: 3, artA: "Tir courbé" }).A.can, true);
}
// Tornade : tomes du Vent seulement, efficace contre les volants
{
  const a = unit("Apprentie", "Apprentie", null, "Bourrasque", { traits: tr("Tornade") });
  const b = unit("Apprentie", "Apprentie", null, "Flamme", { traits: tr("Tornade") });
  const fly = unit("Coursier", "Coursier", null, "Lance bronze");
  assert.equal(E.buildForecast(a, fly, a.weapons[0], fly.weapons[0], { distance: 2, artA: "Tornade" }).A.art.effective, true);
  assert.match(E.artRestriction(b, b.weapons[0], "Tornade", 2), /Vent/);
}
// Dépeçage (0.11.0) : +3 Puissance et +10 Précision contre Bêtes et Cavaliers, plus d'efficacité
{
  const s = unit("Sauvage", "Sauvage", null, "Hache bronze", { traits: tr("Dépeçage") });
  const cav = unit("Écuyer", "Écuyer", null, "Lance bronze");
  const foot = unit("Mercenaire", "Mercenaire", null, "Épée bronze");
  const plain = E.buildForecast(s, cav, s.weapons[0], cav.weapons[0], { distance: 1 });
  const f = E.buildForecast(s, cav, s.weapons[0], cav.weapons[0], { distance: 1, artA: "Dépeçage" });
  assert.equal(f.A.art.effective, false);
  assert.equal(f.A.art.atq, plain.A.atq + 3); assert.equal(f.A.art.hit, Math.min(plain.A.hit + 10, f.A.art.hit));
  assert.equal(f.A.art.contre, true);
  const g = E.buildForecast(s, foot, s.weapons[0], foot.weapons[0], { distance: 1, artA: "Dépeçage" });
  assert.equal(g.A.art.atq, E.buildForecast(s, foot, s.weapons[0], foot.weapons[0], { distance: 1 }).A.atq);
}
// Croc-en-jambe (0.11.0) : +15 Critique contre une cible à pied
{
  const e = unit("Écuyer", "Écuyer", [21, 7, 3, 6, 3, 30, 6], "Lance bronze", { traits: tr("Croc-en-jambe") });
  const foot = unit("Mercenaire", "Mercenaire", null, "Épée bronze");
  const fly = unit("Coursier", "Coursier", null, "Lance bronze");
  const p1 = E.buildForecast(e, foot, e.weapons[0], foot.weapons[0], { distance: 1 });
  const f1 = E.buildForecast(e, foot, e.weapons[0], foot.weapons[0], { distance: 1, artA: "Croc-en-jambe" });
  assert.equal(f1.A.art.crit, p1.A.crit + 15);
  const p2 = E.buildForecast(e, fly, e.weapons[0], fly.weapons[0], { distance: 1 });
  const f2 = E.buildForecast(e, fly, e.weapons[0], fly.weapons[0], { distance: 1, artA: "Croc-en-jambe" });
  assert.equal(f2.A.art.crit, p2.A.crit);
}
// Bouclier en avant (0.11.0) : lance ou hache, à 1 case
{
  const k = unit("Chevalier", "Soldat", null, "Lance bronze", { traits: tr("Bouclier en avant") });
  const ax = unit("Chevalier", "Soldat", null, "Hache bronze", { traits: tr("Bouclier en avant") });
  assert.equal(E.artFitsWeapon(k, k.weapons[0], "Bouclier en avant"), true);
  assert.equal(E.artFitsWeapon(ax, ax.weapons[0], "Bouclier en avant"), true);
  assert.equal(C.TRAITS.find(t => t.nom === "Bouclier en avant").prix, 6);
  const tgt = unit("Cible", "Brute", null, "Hache bronze");
  const f = E.buildForecast(k, tgt, k.weapons[0], tgt.weapons[0], { distance: 1, artA: "Bouclier en avant" });
  assert.equal(f.A.art.avance, true); assert.equal(f.A.art.bloque, 5);
}

// Plumage : +1 Esquive par jeton Ailé ; Rage : −3 Déf
{
  const c = unit("Coursier", "Coursier", null, "Lance bronze", { traits: tr("Plumage"), jetons: { bouclier: 0, aile: 7, esprit: 0 } });
  const c0 = unit("Coursier", "Coursier", null, "Lance bronze", { jetons: { bouclier: 0, aile: 7, esprit: 0 } });
  assert.equal(E.combatStats(c, c.weapons[0]).esq, E.combatStats(c0, c0.weapons[0]).esq + 7);
  const b = unit("Brute", "Brute", null, "Hache bronze", { traits: tr("Rage") });
  const low = { ...b, hp: 5 };
  const s0 = E.combatStats(b, b.weapons[0]), s1 = E.combatStats(low, low.weapons[0]);
  assert.deepEqual([s1.atq - s0.atq, s1.crit - s0.crit, s1.def - s0.def], [3, 15, -3]);
}
// Interposition (0.11.0) : les jetons Bouclier restent pendant le combat (Pavois), et partent tous après
{
  const a = unit("Mercenaire", "Mercenaire", null, "Épée bronze");
  const sold = unit("Soldat", "Soldat", null, "Lance bronze", { traits: tr("Interposition"), jetons: { bouclier: 4, aile: 0, esprit: 0 } });
  const f = E.buildForecast(a, sold, a.weapons[0], sold.weapons[0], { distance: 1 });
  f.interposition = { by: "Soldat", for: "Allié" };
  assert.equal(E.resolveCombat(f, seq([100, 100, 100])).state.D.jetons.bouclier, 0);
  const g = E.buildForecast(a, sold, a.weapons[0], sold.weapons[0], { distance: 1 });
  assert.equal(E.resolveCombat(g, seq([100, 100, 100])).state.D.jetons.bouclier, 4);
  assert.equal(C.TRAIT_RULES.sermon.pv, 3);
}
// Parties pures des traits de plateau
assert.equal(T.larcinGold(9, 5), 20); assert.equal(T.larcinGold(4, 6), 0);
assert.equal(T.stayedPut({ x: 100, y: 200 }, { x: 100, y: 200 }), true);
assert.equal(T.stayedPut({ x: 100, y: 300 }, { x: 100, y: 200 }), false);
assert.equal(T.stayedPut({ x: 100, y: 200 }, null), false);
assert.equal(T.healAmount(10, 20, 5), 5); assert.equal(T.healAmount(18, 20, 5), 2); assert.equal(T.healAmount(0, 20, 5), 0);
const side = { hasHantise: true, hasBarrel: true, hpBefore: 20, hpAfter: 15, dodges: 1, esprit: 4, aile: 4, alive: true, foeAlive: true };
assert.deepEqual(T.postCombatOffers(side), ["hantise", "barrel"]);
assert.deepEqual(T.postCombatOffers({ ...side, hpAfter: 20, dodges: 0 }), []);
assert.deepEqual(T.postCombatOffers({ ...side, esprit: 3, aile: 3 }), []);
assert.deepEqual(T.postCombatOffers({ ...side, foeAlive: false }), ["barrel"]);
console.log("traits ok");
// Migration 0.8.0 des traits posés sur les fiches
{
  assert.deepEqual(C.traitMigration("Redéploiement", { effet: "x", type_trait: "manuel", classes: "Écuyer" }).name, "Canto");
  assert.equal(C.traitMigration("Grande corde", {}).system.type_trait, "art");
  const p = C.TRAITS.find(t => t.nom === "Plumage");
  assert.equal(C.traitMigration("Plumage", { classes: p.classes, type_trait: p.type, effet: p.effet, prix_pm: p.prix }), null);
  assert.match(C.traitMigration("Fracas", { effet: "Pendant tout le combat" }).system.effet, /\(retiré\)$/);
  assert.equal(C.traitMigration("Fracas", { effet: "Pendant tout le combat (retiré)" }), null);
  assert.equal(C.traitMigration("Inventé", {}), null);
  console.log("migration ok");
}
