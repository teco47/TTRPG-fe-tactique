// Spectre du Shaman (0.17.0) : stats d'invocation, Griffe spectrale, Tranche esprit, menu d'action, disparition.
import assert from "node:assert/strict";
globalThis.Hooks ??= { once() {}, on() {} };
globalThis.CONST ??= { TOKEN_DISPOSITIONS: { FRIENDLY: 1, HOSTILE: -1, NEUTRAL: 0 }, TOKEN_DISPLAY_MODES: { HOVER: 30 } };
globalThis.foundry ??= { utils: { deepClone: x => structuredClone(x), escapeHTML: s => s } };
globalThis.game ??= { system: { id: "fe-tactique" }, settings: { get() {} }, actors: [] };
const M = new URL("../scripts/", import.meta.url).href;
const E = await import(M + "engine.js");
const C = await import(M + "config.js");
const S = await import(M + "spectre.js");
const AM = await import(M + "action-menu.js");

// Stats : PV 10 + Mag, For/Mag/Tech/Vit + Mag/2, Déf 3 + Rés/2, Rés 7 + Rés/2 (moitiés à l'inférieur), Mvt 5
assert.deepEqual(C.spectreStats(11, 7), { pv: 21, for: 11, mag: 11, def: 6, res: 10, tech: 10, vit: 10, mvt: 5 });
assert.deepEqual(C.spectreStats(0, 0), { pv: 10, for: 6, mag: 6, def: 3, res: 7, tech: 5, vit: 5, mvt: 5 });
assert.equal(C.TRAIT_RULES.spectre.jetons, 10);

// Catalogue : catégorie Griffe hors triangle, Griffe spectrale 4/80/5/1, durabilité infinie, ne se vend pas
assert.deepEqual([C.WEAPON_TYPES.griffe.magic, C.WEAPON_TYPES.griffe.color, C.WEAPON_TYPES.griffe.invocation], [false, null, true]);
const griffe = C.WEAPONS.find(w => w.nom === "Griffe spectrale");
assert.deepEqual([griffe.type, griffe.pui, griffe.prec, griffe.crit, griffe.poids, griffe.rang, griffe.prix, griffe.special], ["griffe", 4, 80, 5, 1, "D", 0, "infinie"]);
const spectreTrait = C.TRAITS.find(t => t.nom === "Spectre");
assert.equal(spectreTrait.type, "special");
assert.ok(spectreTrait.effet.includes("10 jetons Esprit"));
const tranche = C.TRAITS.find(t => t.nom === "Tranche esprit");
assert.ok(tranche.invocation);
assert.equal(tranche.effet, "Art de combat (Griffe spectrale, à 1 case, −5 PV) : le coup utilise la Magie du Spectre contre la Résistance de la cible");
assert.deepEqual([C.ARTS["Tranche esprit"].magique, C.ARTS["Tranche esprit"].coutPV], [true, 5]);

// Fiche du Spectre : stats en base, rang D en Griffe seulement, Volant, aucun PM
const props = S.spectreProps(C.spectreStats(11, 7), 8);
assert.deepEqual([props.base_pv, props.base_for, props.base_res, props.pv, props.base_mvt], [21, 11, 10, 21, 5]);
assert.deepEqual([props.rang_griffe, props.rang_epee, props.tags, props.pm, props.niveau, props.role], ["D", "E", "volant", 0, 8, "neutre"]);

// Unités de test
const ranksE = () => Object.fromEntries(Object.keys(C.WEAPON_TYPES).map(k => [k, "E"]));
const weaponOf = (name) => {
  const w = [...C.WEAPONS, ...C.TOMES].find(x => x.nom === name);
  return { id: name, uuid: name, name, cat: C.WEAPON_TYPES[w.type].magic ? "tome" : "arme", type: w.type, rang: w.rang, pui: w.pui, prec: w.prec, crit: w.crit,
    poids: w.poids, porMin: w.porMin, porMax: w.porMax, dur: w.dur, durMax: w.dur, efficace: "", special: w.special, sansRiposte: false, bonusEsq: 0, bonusRes: 0, equipped: true };
};
const mk = (name, base, weapon, extra = {}) => ({
  name, className: "", classData: null, level: 1, palier: 1, role: "neutre", profil: "infanterie", keywords: ["infanterie"], tags: "",
  base: { mvt: 5, ...base }, hp: base.pv, wounds: 0, jetons: { bouclier: 0, aile: 0, esprit: 0 }, manual: { prec: 0, esq: 0, crit: 0, atq: 0, def: 0 },
  temp: {}, silenced: false, ranks: ranksE(), traits: [], weapons: [weaponOf(weapon)], objects: [], ...extra
});
const st = C.spectreStats(11, 7);
const spectre = mk("Spectre", st, "Griffe spectrale", { ranks: { ...ranksE(), griffe: "D" }, keywords: ["volant"], profil: "volant", traits: [{ name: "Tranche esprit", equipped: true, type: "art" }] });
const foe = mk("Brigand", { pv: 30, for: 8, mag: 0, def: 9, res: 1, tech: 4, vit: 3 }, "Hache bronze");

// Tranche esprit : Mag contre Rés, 5 PV payés au début du combat, aucune durabilité perdue
const plain = E.buildForecast(spectre, foe, spectre.weapons[0], foe.weapons[0], { distance: 1 });
const f = E.buildForecast(spectre, foe, spectre.weapons[0], foe.weapons[0], { distance: 1, artA: "Tranche esprit" });
assert.equal(f.A.art.magicAttack, true);
assert.equal(plain.A.magicAttack, false);
assert.equal(f.A.art.defense, foe.base.res);
assert.equal(plain.A.defense, foe.base.def);
assert.ok(f.A.art.dmg > plain.A.dmg);
assert.equal(f.A.art.coutPV, 5);
const seq = (arr) => { let i = 0; return () => arr[i++ % arr.length]; };
const r = E.resolveCombat(f, seq([100])); // tout rate
assert.equal(r.state.A.hp, st.pv - 5);
const r2 = E.resolveCombat(plain, seq([100])); // tout rate (la durabilité baisse aussi sur un coup raté)
assert.equal(r2.state.A.dur, spectre.weapons[0].dur); // Griffe spectrale : durabilité infinie
assert.equal(r2.state.A.hp, st.pv);
// Il faut plus de 5 PV
assert.equal(E.artRestriction({ ...spectre, hp: 5 }, spectre.weapons[0], "Tranche esprit", 1), "il faut plus de 5 PV");
assert.equal(E.artRestriction(spectre, spectre.weapons[0], "Tranche esprit", 1), null);

// Invocation : trait équipé et 10 jetons Esprit
const shaman = mk("Shaman", { pv: 22, for: 3, mag: 11, def: 4, res: 7, tech: 6, vit: 4 }, "Miasme", { traits: [{ name: "Spectre", equipped: true, type: "special" }] });
assert.equal(S.canSummon({ ...shaman, jetons: { esprit: 9 } }), false);
assert.equal(S.canSummon({ ...shaman, jetons: { esprit: 10 } }), true);
assert.equal(S.canSummon({ ...shaman, traits: [], jetons: { esprit: 10 } }), false);
assert.deepEqual(S.spectreStatsFor(shaman), C.spectreStats(11, 7));

// Menu d'action : entrée « Spectre » avec le nombre de cases libres
const entry = AM.rootEntries({ spectre: [{ id: "nord" }, { id: "est" }] }).find(e => e.id === "spectre");
assert.deepEqual([entry.label, entry.sub], ["Spectre", 2]);
assert.ok(!AM.rootEntries({ spectre: [] }).some(e => e.id === "spectre"));

// Disparition : le Spectre qui tombe, et tous les Spectres d'un Shaman qui tombe
const actor = (id, flag) => ({ id, uuid: `Actor.${id}`, name: id, flags: flag ? { "fe-tactique": { spectre: flag } } : {} });
const sham = actor("sham");
const s1 = actor("s1", { shaman: "Actor.sham" }), s2 = actor("s2", { shaman: "Actor.sham" }), other = actor("s3", { shaman: "Actor.autre" });
game.actors = [sham, s1, s2, other];
assert.ok(S.isSpectre(s1) && !S.isSpectre(sham));
assert.deepEqual(S.spectresOf(sham).map(a => a.id), ["s1", "s2"]);
const foeTok = { actor: actor("foe") };
let p = S.spectresAfterCombat({ A: { actor: s1 }, D: foeTok }, { A: { wounds: 1 }, D: null });
assert.deepEqual(p.lines, []); // sa chute est déjà dans le journal
p = S.spectresAfterCombat({ A: foeTok, D: { actor: sham } }, { A: null, D: { wounds: 1 } });
assert.equal(p.lines.length, 2);
assert.ok(p.lines[0].includes("se dissipe avec son Shaman"));
p = S.spectresAfterCombat({ A: foeTok, D: { actor: sham } }, { A: null, D: null });
assert.deepEqual(p.lines, []);

console.log("spectre ok");
