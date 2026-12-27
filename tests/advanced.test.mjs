// Classes avancées (révision validée par Teco les 18-19/12/2026) : données, traits automatisés, ordre des coups, procs.
import assert from "node:assert/strict";
globalThis.Hooks ??= { once() {}, on() {} };
globalThis.CONST ??= { TOKEN_DISPOSITIONS: { FRIENDLY: 1, HOSTILE: -1, NEUTRAL: 0 } };
globalThis.foundry ??= { utils: { deepClone: x => structuredClone(x), escapeHTML: s => s } };
globalThis.game ??= { system: { id: "fe-tactique" }, settings: { get() {} } };
const M = new URL("../scripts/", import.meta.url).href;
const E = await import(M + "engine.js");
const C = await import(M + "config.js");
const T = await import(M + "traits.js");
const S = await import(M + "setup.js");

const STATS = ["pv", "for", "mag", "def", "res", "tech", "vit"];

/* ---------------- Données des classes ---------------- */
assert.equal(Object.keys(C.ADVANCED_CLASSES).length, 18);
for (const [nom, c] of Object.entries(C.ADVANCED_CLASSES)) {
  assert.ok(c.de.length && c.de.every(b => C.CLASSES[b]), `${nom} : classe de base inconnue`);
  assert.equal(c.des.length, 3, nom);
  assert.ok(c.des.every(d => STATS.includes(d)), nom);
  assert.ok(c.armes.every(a => C.WEAPON_TYPES[a]), nom);
  for (const t of c.traitsDefaut) {
    const tr = C.TRAITS.find(x => x.nom === t);
    assert.ok(tr, `${nom} : trait par défaut ${t} absent`);
    assert.equal(C.traitPriceFor(tr.prix, tr.prixClasses, [nom]), 0, `${nom} : ${t} doit être gratuit`);
  }
}
// Valeurs validées (decisions.md)
assert.deepEqual(C.ADVANCED_CLASSES["Chevalier"].mods, { pv: 8, for: 2, mag: 0, def: 5, res: -1, tech: 0, vit: 0 });
assert.equal(C.ADVANCED_CLASSES["Chevalier"].mvt, 4);
assert.deepEqual(C.ADVANCED_CLASSES["Héros"].motsCles, []); // à pied, plus Lourd
assert.deepEqual(C.ADVANCED_CLASSES["Héros"].mods, { pv: 4, for: 2, mag: 0, def: 1, res: 1, tech: 1, vit: 1 });
assert.deepEqual(C.ADVANCED_CLASSES["Troubadour"].mods, { pv: 0, for: 0, mag: 2, def: 0, res: 3, tech: 0, vit: 1 });
assert.equal(C.ADVANCED_CLASSES["Troubadour"].mvt, 7);
assert.deepEqual(C.ADVANCED_CLASSES["Occultiste"].mods, { pv: 4, for: 0, mag: 3, def: 0, res: 2, tech: 1, vit: 0 });
assert.deepEqual(C.ADVANCED_CLASSES["Lancier"].mods, { pv: 4, for: 2, mag: 0, def: 2, res: 0, tech: 1, vit: 1 });
// Brute → Prêtre de bataille (4 promotions)
assert.deepEqual(C.basePromotions("Brute"), ["Héros", "Guerrier", "Berserker", "Prêtre de bataille"]);
assert.deepEqual(C.basePromotions("Soldat"), ["Chevalier", "Cavalier", "Lancier"]);
for (const b of Object.keys(C.CLASSES)) assert.ok(C.basePromotions(b).length >= 1, b);

// Objet Classe du catalogue : palier 2, bonus de promotion, traits par défaut, rang D
{
  const d = S.classItemData("Chevalier Pégase");
  assert.equal(d.type, "classe");
  const c = E.readClass({ ...d, id: "x" });
  assert.equal(c.palier, 2); assert.equal(c.mvt, 7); assert.equal(c.rang, "D");
  assert.deepEqual(c.mods, { pv: 0, for: 1, mag: 0, def: 0, res: 2, tech: 1, vit: 2 });
  assert.deepEqual(c.des, ["vit", "res", "pv"]);
  assert.deepEqual(c.motsCles, ["volant", "cavalier"]);
  assert.equal(c.traitDefaut, "Canto, Vent arrière");
  assert.equal(c.profil, "volant");
  assert.equal(E.readClass({ ...S.classItemData("Soldat"), id: "s" }).promotions.join(", "), "Chevalier, Cavalier, Lancier");
  assert.ok(S.catalogItemData("monteur de hibou"));
}

/* ---------------- Traits ---------------- */
const byName = (n) => C.TRAITS.find(t => t.nom === n);
for (const cls of Object.keys(C.ADVANCED_CLASSES)) {
  const own = C.TRAITS.filter(t => t.classes.split(/,\s*/).includes(cls));
  assert.ok(own.length >= 4, `${cls} : ${own.length} traits`);
}
assert.equal(byName("PV +5").prix, 2); assert.equal(byName("PV +5").valeur, 5);
assert.ok(!byName("Boost [+10 PV]"));
assert.equal(C.traitPriceFor(byName("Vision nocturne").prix, byName("Vision nocturne").prixClasses, ["Voleur"]), 2);
assert.equal(C.traitPriceFor(byName("Vision nocturne").prix, byName("Vision nocturne").prixClasses, ["Monteur de hibou"]), 2);
// 0.11.0 : Canto en trois niveaux, tous gratuits et par défaut
assert.equal(byName("Canto inférieur").prix, 0); assert.equal(byName("Canto").prix, 0); assert.equal(byName("Canto").remplace, "Canto inférieur");
// 0.18.1 : 3 cases au plus pour Canto inférieur, 5 pour Canto ; une fiche à l'ancien texte est mise à jour
assert.match(byName("Canto inférieur").effet, /de 3 cases au plus/); assert.match(byName("Canto").effet, /de 5 cases au plus/);
assert.equal(C.traitMigration("Canto", { classes: byName("Canto").classes, type_trait: "manuel", effet: "Après une action, il peut encore se déplacer de 2 cases au plus" }).system.effet, byName("Canto").effet);
assert.ok(!byName("Canto").classes.includes("Écuyer")); assert.equal(C.CLASSES["Écuyer"].traitDefaut, "Canto inférieur"); assert.equal(C.CLASSES.Coursier.traitDefaut, "Ailé, Canto inférieur");
assert.deepEqual(C.cantoPlan(["Écuyer"], ["Canto", "Charge"]), { rename: true, add: false });
assert.deepEqual(C.cantoPlan(["Écuyer", "Cavalier"], ["Canto"]), { rename: false, add: false });
assert.deepEqual(C.cantoPlan(["Coursier"], ["Ailé"]), { rename: false, add: true });
assert.deepEqual(C.cantoPlan(["Soldat"], []), { rename: false, add: false });
assert.ok(!byName("Transport")); assert.ok(C.RETIRED_TRAITS.includes("Transport"));
assert.deepEqual(C.parsePrixClasses(C.prixClassesText({ "Voleur": 2, "Monteur de hibou": 4 })), { "Voleur": 2, "Monteur de hibou": 4 });
assert.equal(byName("Miraculé").type, "art"); assert.ok(!C.ARTS["Miraculé"]); assert.equal(byName("Miraculé").artSceptre.soin, 5);
assert.equal(byName("Double taille").art.dur, 8);
assert.equal(byName("Coup de bouclier").effet, "Art de combat (lance, à 1 case, −5 Dur) : +1 Puissance par tranche de 2 jetons Bouclier qu'il a au moment du coup (jusqu'à +5). Ne dépense pas de jetons");
// Migration : Boost [+10 PV] → PV +5 (boost de 5), Canto reçoit les classes montées et les prix par classe
{
  const m = C.traitMigration("Boost [+10 PV]", { classes: "Brute", type_trait: "boost", effet: "+10 PV max", boost_stat: "pv", boost_val: 10 });
  assert.equal(m.name, "PV +5"); assert.equal(m.system.boost_val, 5);
  const c = C.traitMigration("Canto", { classes: "Écuyer", type_trait: "manuel", effet: byName("Canto").effet });
  assert.ok(c.system.classes.includes("Troubadour")); assert.ok(!c.system.classes.includes("Écuyer"));
}
// Rangs d'arme achetés
assert.deepEqual(C.nextWeaponRank("D"), { next: "C", cost: 4 });
assert.deepEqual(C.nextWeaponRank("C"), { next: "B", cost: 6 });
assert.deepEqual(C.nextWeaponRank("B"), { next: "A", cost: 8 });
assert.deepEqual(C.nextWeaponRank("E"), { next: "C", cost: 4 }); // ancien rang E : lu comme D
assert.deepEqual(C.nextWeaponRank("A"), { next: "S", cost: 10 });

/* ---------------- Moteur ---------------- */
function unit(name, cls, stats, weaponName, extra = {}) {
  const c = C.CLASSES[cls] ?? C.CLASSES.Soldat;
  const adv = C.ADVANCED_CLASSES[cls];
  const [pv, f, m, d, r, t, v] = stats;
  const w = [...C.WEAPONS, ...C.TOMES].find(x => x.nom === weaponName);
  const weapon = { id: "w1", uuid: "w1", name: w.nom, cat: C.WEAPON_TYPES[w.type].magic ? "tome" : "arme", type: w.type, rang: w.rang,
    pui: w.pui, prec: w.prec, crit: w.crit, poids: w.poids, porMin: w.porMin, porMax: w.porMax, dur: w.dur, durMax: w.dur,
    efficace: w.efficace ?? "", special: w.special, sansRiposte: w.sansRiposte, bonusEsq: w.bonusEsq ?? 0, bonusRes: w.bonusRes ?? 0, equipped: true };
  const ranks = {}; for (const k of Object.keys(C.WEAPON_TYPES)) ranks[k] = "D";
  const kw = adv?.motsCles ?? c.motsCles ?? [];
  const classData = { armes: Object.keys(C.WEAPON_TYPES) };
  return { name, className: cls, classData, level: 10, palier: adv ? 2 : 1, role: "secondaire", profil: C.profileFromKeywords(kw), keywords: C.withDefaultKeyword(kw), tags: "",
    base: { pv, for: f, mag: m, def: d, res: r, tech: t, vit: v, mvt: 5 }, hp: pv, wounds: 0,
    jetons: { bouclier: 0, aile: 0, esprit: 0, fureur: 0 }, manual: { prec: 0, esq: 0, crit: 0, atq: 0, def: 0 },
    temp: {}, silenced: false, ranks, traits: [], weapons: [weapon], objects: [], support: { lines: { esq: 0, prec: 0, crit: 0, pui: 0, pro: 1 } }, ...extra };
}
const tr = (...names) => names.map(name => ({ name, equipped: true, type: C.ARTS[name] ? "art" : "auto" }));
const seq = (arr) => { let i = 0; return () => arr[i++ % arr.length]; };
const LOW = seq([1]); // tout touche, tous les procs passent
const HIGH = seq([100]);

// Coup de bouclier : +1 Pui par tranche de 2 jetons, au moment du coup (Pavois de la riposte en vantage peut les vider)
{
  const A = unit("Chevalier", "Chevalier", [40, 10, 0, 15, 2, 5, 3], "Lance fer", { traits: tr("Coup de bouclier"), jetons: { bouclier: 7, aile: 0, esprit: 0, fureur: 0 } });
  const D = unit("Cible", "Brute", [60, 6, 0, 5, 0, 0, 0], "Hache bronze");
  const plain = E.buildForecast(A, D, A.weapons[0], D.weapons[0], { distance: 1 });
  const f = E.buildForecast(A, D, A.weapons[0], D.weapons[0], { distance: 1, artA: "Coup de bouclier" });
  assert.equal(f.A.art.atq - plain.A.atq, 3); // 7 jetons → +3
  assert.equal(E.artTokenBonus(C.ARTS["Coup de bouclier"], { bouclier: 12 }), 5); // plafond
}
// Piétinement : bonus seulement avec l'élan coché
{
  const A = unit("Cavalier", "Cavalier", [30, 10, 0, 8, 2, 5, 6], "Lance fer", { traits: tr("Piétinement") });
  const D = unit("Cible", "Brute", [60, 6, 0, 5, 0, 0, 0], "Hache bronze");
  const no = E.buildForecast(A, D, A.weapons[0], D.weapons[0], { distance: 1, artA: "Piétinement" });
  const yes = E.buildForecast(A, D, A.weapons[0], D.weapons[0], { distance: 1, artA: "Piétinement", activationsA: { "Piétinement": true } });
  assert.equal(yes.A.art.atq - no.A.art.atq, 4);
  assert.equal(no.A.art.elan, false); assert.equal(yes.A.art.recul, true); assert.equal(no.A.art.recul, false);
}
// Flèche perforante : moitié de la Déf
{
  const A = unit("Archer", "Archer", [30, 10, 0, 4, 2, 8, 6], "Arc fer", { traits: tr("Flèche perforante") });
  const D = unit("Mur", "Chevalier", [60, 6, 0, 20, 0, 0, 0], "Lance bronze");
  const f = E.buildForecast(A, D, A.weapons[0], D.weapons[0], { distance: 2, artA: "Flèche perforante" });
  assert.equal(f.A.art.defense, 10); assert.equal(f.A.defense, 20);
}
// Fente longue : lance de corps à corps seulement, à 2 cases
{
  const A = unit("Lancier", "Lancier", [30, 10, 0, 8, 2, 5, 6], "Lance fer", { traits: tr("Fente longue") });
  const D = unit("Cible", "Brute", [60, 6, 0, 5, 0, 0, 0], "Hache bronze");
  const f = E.buildForecast(A, D, A.weapons[0], D.weapons[0], { distance: 2, artA: "Fente longue" });
  assert.ok(f.A.can); assert.ok(!f.D.can);
  const jav = unit("Lancier", "Lancier", [30, 10, 0, 8, 2, 5, 6], "Javelot", { traits: tr("Fente longue") });
  assert.equal(E.artRestriction(jav, jav.weapons[0], "Fente longue", 2), "lance de corps à corps seulement");
}
// Châtiment : coup magique (Mag contre Rés) ; Force intérieure : plus haute de For ou Mag, +2
{
  const A = unit("Prêtre de bataille", "Prêtre de bataille", [30, 5, 14, 6, 6, 5, 5], "Hache fer", { traits: tr("Châtiment") });
  const D = unit("Cible", "Chevalier", [60, 6, 0, 20, 2, 0, 0], "Lance bronze");
  const f = E.buildForecast(A, D, A.weapons[0], D.weapons[0], { distance: 1, artA: "Châtiment" });
  assert.equal(f.A.art.defense, 2); assert.ok(f.A.art.magicAttack);
  const dr = unit("Druide", "Druide", [30, 15, 9, 6, 6, 5, 5], "Flamme", { traits: tr("Force intérieure") });
  const g = E.buildForecast(dr, D, dr.weapons[0], D.weapons[0], { distance: 1, artA: "Force intérieure" });
  assert.equal(g.A.art.atq - g.A.atq, 15 - 9 + 2);
}
// Double taille : double garanti, le second coup avant la riposte, 8 de durabilité
{
  const A = unit("Épéiste", "Épéiste", [30, 10, 0, 6, 2, 8, 5], "Épée fer", { traits: tr("Double taille") });
  const D = unit("Rapide", "Voleur", [60, 6, 0, 5, 0, 0, 12], "Épée bronze");
  const f = E.buildForecast(A, D, A.weapons[0], D.weapons[0], { distance: 1, artA: "Double taille" });
  assert.ok(f.A.double); assert.deepEqual(E.strikeOrder(f), ["A", "A", "D", "D"]);
  const r = E.resolveCombat(f, LOW);
  assert.equal(r.state.A.dur, f.A.weapon.dur - 8 - 1);
}
// Contre-charge et Avantage : le défenseur frappe en premier
{
  const A = unit("Cavalier", "Cavalier", [30, 10, 0, 8, 2, 5, 6], "Lance fer");
  const D = unit("Lancier", "Lancier", [30, 10, 0, 8, 2, 5, 6], "Lance fer", { traits: tr("Contre-charge") });
  const f = E.buildForecast(A, D, A.weapons[0], D.weapons[0], { distance: 1 });
  assert.equal(f.vantage, "Contre-charge"); assert.deepEqual(E.strikeOrder(f), ["D", "A"]);
  const ep = unit("Épéiste", "Épéiste", [30, 10, 0, 8, 2, 5, 14], "Épée fer", { traits: tr("Avantage"), hp: 15 });
  const g = E.buildForecast(A, ep, A.weapons[0], ep.weapons[0], { distance: 1 });
  assert.equal(g.vantage, "Avantage"); assert.deepEqual(E.strikeOrder(g), ["D", "A", "D"]);
  const full = E.buildForecast(A, { ...ep, hp: 30 }, A.weapons[0], ep.weapons[0], { distance: 1 });
  assert.equal(full.vantage, null);
}
// Contre rapproché : l'arc riposte à 1 case
{
  const A = unit("Épéiste", "Épéiste", [30, 10, 0, 8, 2, 5, 6], "Épée fer");
  const D = unit("Archer", "Archer", [30, 10, 0, 4, 2, 8, 6], "Arc fer", { traits: tr("Contre rapproché") });
  assert.ok(E.buildForecast(A, D, A.weapons[0], D.weapons[0], { distance: 1 }).D.can);
  assert.ok(!E.buildForecast(A, { ...D, traits: [] }, A.weapons[0], D.weapons[0], { distance: 1 }).D.can);
}
// Écailles, Brise-épée, Furtivité, Contre-sort
{
  const arc = unit("Archer", "Archer", [30, 10, 0, 4, 2, 8, 6], "Arc fer");
  const vou = unit("Vouivre", "Chevalier vouivre", [30, 10, 0, 8, 2, 5, 6], "Hache fer", { traits: tr("Écailles", "Brise-épée") });
  const f = E.buildForecast(arc, vou, arc.weapons[0], vou.weapons[0], { distance: 2 });
  const g = E.buildForecast(arc, { ...vou, traits: [] }, arc.weapons[0], vou.weapons[0], { distance: 2 });
  assert.equal(f.D.stats.def - g.D.stats.def, 3);
  const sw = unit("Épéiste", "Épéiste", [30, 10, 0, 8, 2, 5, 6], "Épée fer");
  const h = E.buildForecast(sw, vou, sw.weapons[0], vou.weapons[0], { distance: 1 });
  const h0 = E.buildForecast(sw, { ...vou, traits: [] }, sw.weapons[0], vou.weapons[0], { distance: 1 });
  assert.equal(h0.A.hit - h.A.hit, 20); // +20 Esq du Chevalier vouivre
  const as = unit("Assassin", "Assassin", [30, 10, 0, 4, 2, 8, 6], "Épée fer", { traits: tr("Furtivité") });
  assert.equal(E.buildForecast(arc, { ...as, traits: [] }, arc.weapons[0], as.weapons[0], { distance: 2 }).A.hit - E.buildForecast(arc, as, arc.weapons[0], as.weapons[0], { distance: 2 }).A.hit, 20);
  const mage = unit("Mage", "Mage", [30, 2, 10, 4, 6, 8, 6], "Flamme", { traits: tr("Contre-sort") });
  const tome = unit("Mage2", "Mage", [30, 2, 10, 4, 6, 8, 6], "Flamme");
  assert.equal(E.buildForecast(tome, { ...mage, traits: [] }, tome.weapons[0], mage.weapons[0], { distance: 2 }).A.hit - E.buildForecast(tome, mage, tome.weapons[0], mage.weapons[0], { distance: 2 }).A.hit, 15);
}
// Plongeon nocturne : +10 Crit contre une cible qui ne riposte pas
{
  const A = unit("Hibou", "Monteur de hibou", [30, 10, 0, 6, 2, 8, 6], "Arc fer", { traits: tr("Plongeon nocturne") });
  const D = unit("Cible", "Brute", [60, 6, 0, 5, 0, 0, 0], "Hache bronze");
  const f = E.buildForecast(A, D, A.weapons[0], D.weapons[0], { distance: 2 });
  const g = E.buildForecast({ ...A, traits: [] }, D, A.weapons[0], D.weapons[0], { distance: 2 });
  assert.equal(f.A.crit - g.A.crit, 10);
}
// Furie, Ferveur d'Anima, Déchaînement, Pacte de sang (bonus de la prévision)
{
  const B = unit("Berserker", "Berserker", [40, 14, 0, 6, 2, 4, 6], "Hache fer", { traits: tr("Furie"), jetons: { bouclier: 0, aile: 0, esprit: 0, fureur: 6 } });
  const s0 = E.combatStats({ ...B, traits: [] }, B.weapons[0]);
  assert.equal(E.combatStats(B, B.weapons[0]).crit - s0.crit, 12);
  assert.equal(E.combatStats({ ...B, traits: [] }, B.weapons[0], { activations: { "Déchaînement": true } }).crit - s0.crit, 15);
  const mg = unit("Mage", "Mage", [30, 2, 10, 4, 6, 8, 6], "Flamme", { traits: tr("Ferveur d'Anima") });
  assert.equal(E.combatStats(mg, mg.weapons[0]).atq - E.combatStats({ ...mg, traits: [] }, mg.weapons[0]).atq, 2);
  const oc = unit("Occultiste", "Occultiste", [30, 2, 10, 4, 6, 8, 6], "Miasme", { traits: tr("Pacte de sang") });
  assert.equal(E.combatStats(oc, oc.weapons[0], { activations: { "Pacte de sang": true } }).atq - E.combatStats(oc, oc.weapons[0]).atq, 5);
}
// Procs : Létalité, Pavois, Muscles d'acier, Cœur pur, Sol, Second souffle
{
  const as = unit("Assassin", "Assassin", [30, 10, 0, 4, 2, 20, 6], "Épée fer", { traits: tr("Létalité") });
  const big = unit("Gros", "Brute", [80, 6, 0, 5, 0, 0, 0], "Hache bronze");
  let r = E.resolveCombat(E.buildForecast(as, big, as.weapons[0], big.weapons[0], { distance: 1 }), LOW);
  assert.equal(r.state.D.hp, 0); assert.ok(r.log[0].lethal);
  const boss = { ...big, keywords: [...big.keywords, "boss"] };
  r = E.resolveCombat(E.buildForecast(as, boss, as.weapons[0], boss.weapons[0], { distance: 1 }), LOW);
  assert.ok(!r.log.some(e => e.lethal));

  const hit = unit("Frappeur", "Brute", [80, 20, 0, 5, 0, 0, 0], "Hache fer");
  const kn = unit("Chevalier", "Chevalier", [80, 6, 0, 5, 2, 5, 0], "Lance bronze", { traits: tr("Pavois"), jetons: { bouclier: 6, aile: 0, esprit: 0, fureur: 0 } });
  const f = E.buildForecast(hit, kn, hit.weapons[0], kn.weapons[0], { distance: 1 });
  r = E.resolveCombat(f, LOW);
  const first = r.log[0];
  assert.ok(first.pavois);
  assert.equal(first.dmg, Math.floor(f.A.dmg * (first.crit ? 3 : 1) / 2));
  // le Pavois vide les jetons (puis Bouclier n'est pas équipé ici : 0)
  assert.equal(r.state.D.jetons.bouclier, 0);
  // à distance : pas de Pavois
  const archer = unit("Archer", "Archer", [30, 20, 0, 4, 2, 0, 0], "Arc fer");
  r = E.resolveCombat(E.buildForecast(archer, kn, archer.weapons[0], kn.weapons[0], { distance: 2 }), LOW);
  assert.ok(!r.log[0].pavois);

  const war = unit("Guerrier", "Guerrier", [80, 6, 0, 5, 0, 50, 0], "Hache bronze", { traits: tr("Muscles d'acier") });
  const ff = E.buildForecast(hit, war, hit.weapons[0], war.weapons[0], { distance: 1 });
  r = E.resolveCombat(ff, seq([1, 1, 1]));
  assert.ok(r.log[0].muscles); assert.equal(r.log[0].dmg, Math.round(ff.A.dmg * 0.7));
  // 0.11.0 : seuil Tech + PV manquants / 2 (Tech 0, 40 PV manquants : jet 20 réussit, 21 échoue)
  {
    const hurt = { ...war, base: { ...war.base, tech: 0 }, hp: 40 };
    const fh = E.buildForecast(hit, hurt, hit.weapons[0], hurt.weapons[0], { distance: 1 });
    assert.ok(E.resolveCombat(fh, seq([1, 1, 20])).log[0].muscles);
    assert.ok(!E.resolveCombat(fh, seq([1, 1, 21])).log[0].muscles);
  }

  const pr = unit("Prêtre", "Prêtre", [60, 2, 20, 4, 2, 0, 0], "Éclat", { traits: tr("Cœur pur") });
  const dark = unit("Shaman", "Shaman", [40, 2, 20, 4, 2, 0, 0], "Miasme");
  const fc = E.buildForecast(dark, pr, dark.weapons[0], pr.weapons[0], { distance: 2 });
  r = E.resolveCombat(fc, seq([1, 1, 15])); // jet 15 ≤ Mag 20 (contre les Ténèbres)
  assert.ok(r.log[0].coeurPur); assert.equal(r.log[0].dmg, Math.floor(fc.A.dmg / 2));

  const he = unit("Héros", "Héros", [40, 12, 0, 6, 2, 50, 6], "Hache fer", { traits: tr("Sol"), hp: 20 });
  r = E.resolveCombat(E.buildForecast(he, big, he.weapons[0], big.weapons[0], { distance: 1 }), seq([1, 1, 100, 1, 100, 100]));
  assert.ok(r.log[0].sol > 0);

  const ss = unit("Héros", "Héros", [40, 6, 0, 0, 0, 0, 0], "Hache bronze", { traits: tr("Second souffle") });
  const brute = unit("Brute", "Brute", [80, 30, 0, 5, 0, 0, 0], "Hache fer");
  const fs = E.buildForecast(brute, ss, brute.weapons[0], ss.weapons[0], { distance: 1 });
  r = E.resolveCombat(fs, seq([1, 1, 100]));
  const s1 = r.log.find(e => e.secondSouffle);
  if (r.log[0].hpAfter.D > 0 || s1) assert.ok(s1 || r.state.D.hp <= 0);
  // déjà utilisé dans la bataille : rien
  r = E.resolveCombat(E.buildForecast(brute, { ...ss, secondSouffleUsed: true }, brute.weapons[0], ss.weapons[0], { distance: 1 }), seq([1, 1, 100]));
  assert.ok(!r.log.some(e => e.secondSouffle));
}
// Miraculé : l'effet de Miracle temporaire sauve à 1 PV
{
  const brute = unit("Brute", "Brute", [80, 40, 0, 5, 0, 0, 0], "Hache fer");
  const t = unit("Allié", "Moine", [30, 2, 8, 2, 2, 0, 0], "Éclat", { miracle: true });
  const r = E.resolveCombat(E.buildForecast(brute, t, brute.weapons[0], t.weapons[0], { distance: 1 }), seq([1, 1, 100]));
  assert.equal(r.state.D.hp, 1); assert.ok(r.log[0].miracle);
}
// Jetons : Frénésie (+1 par coup porté ou reçu), Vent arrière (Ailé sur esquive), Âme liée (Esprit jusqu'à 15)
{
  const B = unit("Berserker", "Berserker", [60, 14, 0, 6, 2, 4, 6], "Hache fer", { traits: tr("Frénésie") });
  const D = unit("Cible", "Brute", [80, 6, 0, 5, 0, 0, 0], "Hache bronze");
  const r = E.resolveCombat(E.buildForecast(B, D, B.weapons[0], D.weapons[0], { distance: 1 }), seq([1, 1, 100]));
  assert.equal(r.state.A.jetons.fureur, r.log.filter(e => e.hit).length);
  const P = unit("Pégase", "Chevalier Pégase", [30, 8, 0, 4, 6, 6, 9], "Lance fer", { traits: tr("Vent arrière") });
  const r2 = E.resolveCombat(E.buildForecast(D, P, D.weapons[0], P.weapons[0], { distance: 1 }), HIGH);
  assert.ok(r2.state.D.jetons.aile >= 1);
  const oc = unit("Occultiste", "Occultiste", [30, 2, 10, 4, 6, 8, 6], "Miasme", { traits: tr("Âme liée") });
  assert.equal(E.tokenMax(oc, "esprit"), 15); assert.equal(E.tokenMax(D, "esprit"), 10);
}
// Lance céleste : dépense jusqu'à 5 jetons Ailé, +1 Pui chacun
{
  const P = unit("Pégase", "Chevalier Pégase", [30, 8, 0, 4, 6, 6, 9], "Lance fer", { traits: tr("Lance céleste"), jetons: { bouclier: 0, aile: 7, esprit: 0, fureur: 0 } });
  const D = unit("Cible", "Brute", [80, 6, 0, 5, 0, 0, 0], "Hache bronze");
  const f = E.buildForecast(P, D, P.weapons[0], D.weapons[0], { distance: 1, artA: "Lance céleste" });
  assert.equal(f.A.art.atq - f.A.atq, 5); assert.deepEqual(f.A.art.spend, { jeton: "aile", n: 5 });
  const r = E.resolveCombat(f, LOW);
  assert.equal(r.state.A.jetons.aile, 2);
}
// Tranche voilée : +20 Esq pendant tout le combat
{
  const A = unit("Épéiste", "Épéiste", [30, 10, 0, 6, 2, 8, 8], "Épée fer", { traits: tr("Tranche voilée") });
  const D = unit("Cible", "Brute", [80, 6, 0, 5, 0, 10, 8], "Hache bronze");
  const f = E.buildForecast(A, D, A.weapons[0], D.weapons[0], { distance: 1, artA: "Tranche voilée" });
  assert.equal(f.D.hit - f.A.art.counterHit, 20);
}
// Soutien Protection : +1 point de Protection dans le profil offert
{
  const tb = unit("Troubadour", "Troubadour", [30, 2, 10, 4, 6, 8, 6], "Éclat", { traits: tr("Soutien Protection") });
  assert.equal(E.supportLines(tb).pro, 2);
  assert.equal(E.supportBonus(tb, "C").def - E.supportBonus({ ...tb, traits: [] }, "C").def, 1);
}
// Soin au galop : +1 portée aux sceptres de soin
{
  const staff = { id: "s", cat: "sceptre", type: "sceptre", porMin: 1, porMax: 1, effetCle: "soin", porteeMag: false, dur: 10 };
  const tb = unit("Troubadour", "Troubadour", [30, 2, 10, 4, 6, 8, 6], "Éclat", { traits: tr("Soin au galop") });
  assert.deepEqual(E.weaponRange(tb, staff), [1, 2]);
  assert.deepEqual(E.weaponRange(tb, { ...staff, effetCle: "silence" }), [1, 1]);
}
// Entravé : Mouvement 0
{
  const u = unit("Cible", "Brute", [30, 6, 0, 5, 0, 0, 0], "Hache bronze", { entrave: true });
  assert.equal(E.effectiveStats(u).mvt, 0);
}

/* ---------------- Plateau et phases (pur) ---------------- */
assert.equal(T.cellsMoved({ x: 500, y: 100 }, { x: 100, y: 100 }, 100), 4);
assert.equal(T.cellsMoved({ x: 100, y: 100 }, null, 100), 0);
assert.deepEqual(T.pushCell({ x: 100, y: 100 }, { x: 200, y: 100 }, 100), { x: 300, y: 100 });
assert.deepEqual(T.pushCell({ x: 100, y: 200 }, { x: 100, y: 100 }, 100), { x: 100, y: 0 });
assert.equal(T.frenzyChange(10, false), "on");
assert.equal(T.frenzyChange(7, true), null);
assert.equal(T.frenzyChange(5, true), "off");
assert.equal(T.frenzyChange(9, false), null);
{
  const kn = { traits: tr("Carapace") }, pg = { traits: tr("Vent arrière") };
  assert.deepEqual(T.battleStartTokens(kn), { bouclier: 3, aile: 0, esprit: 0, fureur: 0 });
  assert.deepEqual(T.battleStartTokens(pg), { bouclier: 0, aile: 3, esprit: 0, fureur: 0 });
}
assert.deepEqual(T.advancedAfterOffers({ alive: true, foeAlive: true, represailles: true, dmgTaken: 3, distance: 1 }), ["represailles"]);
assert.deepEqual(T.advancedAfterOffers({ alive: true, foeAlive: true, represailles: true, dmgTaken: 0, distance: 1 }), []);
assert.deepEqual(T.advancedAfterOffers({ alive: false, foeAlive: true, epines: true, isDefender: true, distance: 1 }), ["epines"]);
assert.deepEqual(T.advancedAfterOffers({ alive: true, foeAlive: true, epines: true, isDefender: true, distance: 2 }), []);
assert.deepEqual(T.advancedAfterOffers({ alive: true, killed: true, soif: true, litanie: true, moisson: true, magicKill: false, premonition: true, distance: 1 }), ["soif", "litanie", "premonition"]);
assert.deepEqual(T.advancedAfterOffers({ alive: true, repli: true, distance: 2 }), ["repli"]);

// Terrain Intérieur
assert.ok(C.TERRAINS.interieur && C.INDOOR_TERRAINS.includes("fort"));
console.log("classes avancées ok");
