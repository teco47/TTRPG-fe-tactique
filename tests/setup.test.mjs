import assert from "node:assert/strict";
globalThis.Hooks = { once() {}, on() {} };
globalThis.CONST = { TOKEN_DISPOSITIONS: { FRIENDLY: 1, HOSTILE: -1 }, TOKEN_DISPLAY_MODES: { OWNER_HOVER: 20, HOVER: 30 } };
globalThis.foundry = { utils: { deepClone: x => structuredClone(x) } };
const T = await import("../scripts/csb-templates.js");
const C = await import("../scripts/config.js");
const pack = T.buildTemplates();
const tplDoc = (t, docName) => ({ id: t.id, documentName: docName, system: { ...t.data, templateSystemUniqueVersion: 42 } });
const items = new Map(pack.items.map(t => [t.id, tplDoc(t, "Item")]));
const actors = new Map(pack.actors.map(t => [t.id, tplDoc(t, "Actor")]));
let created = null, embedded = null;
globalThis.game = { items, actors };
globalThis.Actor = { create: async (d) => (created = d, { createEmbeddedDocuments: async (t, list) => (embedded = list) }) };
const S = await import("../scripts/setup.js");
await S.createUnit({ name: "Soldat test", classe: "Soldat" });
assert.equal(created.system.template, C.TEMPLATE_IDS.unite);
assert.equal(created.system.props.des_tech, 2);
assert.equal(embedded.length, 3);
assert.equal(embedded[0].name, "Soldat"); assert.equal(embedded[0].system.template, C.TEMPLATE_IDS.classe);
assert.equal(embedded[0].system.props.cl_mod_def, 3); assert.equal(embedded[0].system.props.cl_trait, "Bouclier");
assert.equal(embedded[1].name, "Lance bronze"); assert.equal(embedded[1].system.props.equipee, true);
assert.equal(embedded[1].system.props.sans_crit, true);
assert.equal(embedded[2].name, "Bouclier"); assert.equal(embedded[2].system.props.equipe, true);
await S.createUnit({ name: "Moine", classe: "Moine" });
assert.equal(embedded[1].name, "Soin"); assert.equal(embedded[1].system.props.equipee, true);

// Classe et mots-clés lus par le moteur
const E = await import("../scripts/engine.js");
const P = await import("../scripts/progression.js");
const coursier = S.catalogItemData("Coursier");
const volant = S.catalogItemData("Volant");
assert.equal(E.itemCategory(coursier), "classe");
assert.equal(E.itemCategory(volant), "motcle");
const fakeActor = (items, props = {}) => ({ name: "x", items, effects: [], system: { props: { ...P.unitPropsFromClass("Coursier"), ...props } } });
const u = E.readUnit(fakeActor([coursier, S.catalogItemData("Dragon")], { tags: "Monstre" }));
assert.equal(u.className, "Coursier");
assert.deepEqual([...u.keywords].sort(), ["dragon", "monstre", "volant"]);
assert.equal(E.sheetSummary(u).mots_cles, "Volant · Dragon · Monstre");
const arc = { ...S.catalogItemData("Arc fer") };
assert.equal(E.isEffective(E.readUnit(fakeActor([])), E.readWeapon(arc), u), false);
const brasier = E.readWeapon(S.catalogItemData("Brasier"));
assert.equal(E.isEffective(u, brasier, u), true);
// Classes : emplacements, conditions et écarts
const K = await import("../scripts/classes.js");
assert.equal(embedded[0].system.props.cl_mod_res, 3); // Moine : Rés 8 = 5 + 3
const brute = S.catalogItemData("Brute");
const bruteC = E.readClass(brute);
assert.deepEqual(bruteC.mods, { pv: 10, for: 3, mag: -2, def: 2, res: -1, tech: -2, vit: 0 });
// 0.8.0 : budget des classes de base (stat d'attaque inutile à −2, +7 à pied, +5 monté ou volant)
for (const [nom, c] of Object.entries(C.CLASSES)) {
  const m = { pv: c.pv - 15, for: c.for - 5, mag: c.mag - 5, def: c.def - 5, res: c.res - 5, tech: c.tech - 5, vit: c.vit - 5 };
  const magique = m.for === -2 && m.mag > 0;
  assert.equal(magique ? m.for : m.mag, -2, nom);
  const utile = m.pv / 2 + (magique ? m.mag : m.for) + m.def + m.res + m.tech + m.vit;
  assert.equal(utile, C.profileFromKeywords(c.motsCles ?? []) === "pied" ? 7 : 5, nom);
}
// Migration des objets Classe restés en 0.7.1
assert.deepEqual(S.classBalanceUpdate("Mercenaire", { pv: 2, for: 2, mag: 0, def: 0, res: -2, tech: 1, vit: 1 }),
  { props: { cl_mod_pv: 4, cl_mod_for: 2, cl_mod_mag: -2, cl_mod_def: 1, cl_mod_res: -2, cl_mod_tech: 2, cl_mod_vit: 2 }, pvDelta: 2 });
assert.equal(S.classBalanceUpdate("Mercenaire", { pv: 2, for: 3, mag: 0, def: 0, res: -2, tech: 1, vit: 1 }), null); // modifiée à la main
assert.equal(S.classBalanceUpdate("Écuyer", { pv: 6, for: 2, mag: -2, def: 1, res: -2, tech: 0, vit: 1 }), null); // inchangée
// Unité faite à la main (10/5 partout, aucun objet Classe) -> choix de la Brute
const blank = { niveau: 1, pv: 10, base_pv: 10, base_for: 5, base_mag: 5, base_def: 5, base_res: 5, base_tech: 5, base_vit: 5, base_mvt: 5,
  des_pv: 1, des_for: 1, des_mag: 1, des_def: 1, des_res: 1, des_tech: 1, des_vit: 1 };
let slots = K.classSlots([], blank);
assert.equal(K.currentTier(slots), 0);
let el = K.classEligibility(bruteC, slots, blank);
assert.equal(el.mode, "initial");
let plan = K.planClassChange(blank, slots, bruteC, "initial");
assert.equal(plan.updates.base_pv, undefined); assert.equal(plan.updates.pv, 20);
assert.equal(plan.updates.des_for, 2); assert.equal(plan.updates.des_pv, 2); assert.equal(plan.updates.base_mvt, 5);
// Mercenaire de 0.1 (classe en texte) qui passe Brute au niveau 1 : on retire Mercenaire puis on ajoute Brute
const merc = P.unitPropsFromClass("Mercenaire");
slots = K.classSlots([], merc);
assert.equal(slots[1].nom, "Mercenaire"); assert.ok(slots[1].virtual);
plan = K.planClassChange(merc, slots, bruteC, K.classEligibility(bruteC, slots, merc).mode);
const bruteProps = P.unitPropsFromClass("Brute");
assert.equal(plan.updates.pv, bruteProps.pv);
for (const k of ["des_pv", "des_for", "des_def"]) assert.equal(plan.updates[k] ?? merc[k], bruteProps[k], k);
// Promotion : classe avancée fictive (palier 2, bonus +2 For +1 Déf, 1 dé For)
const adv = { system: { props: { cl_palier: "2", cl_mvt: 6, cl_profil: "monte", cl_mod_for: 2, cl_mod_def: 1, cl_de1: "for", cl_de2: "aucun" } }, name: "Avancée test", id: "adv" };
const advC = E.readClass(adv);
assert.equal(advC.profil, "monte"); assert.deepEqual(advC.motsCles, ["cavalier"]); // ancien champ Déplacement lu comme mot-clé
const lvl = { ...bruteProps, niveau: 9 };
const bruteItem = { ...brute, id: "b1" };
slots = K.classSlots([bruteItem], lvl);
el = K.classEligibility(advC, slots, lvl, () => false);
assert.equal(el.mode, "promotion"); assert.deepEqual(el.reasons, ["niveau 10 requis", "objet « Magister » manquant"]);
el = K.classEligibility(advC, slots, { ...lvl, niveau: 10 }, (x) => x === "Magister");
assert.deepEqual(el.reasons, []);
plan = K.planClassChange(lvl, slots, advC, "promotion");
assert.equal(plan.updates.base_for, undefined); assert.equal(plan.updates.des_for, bruteProps.des_for + 1);
assert.equal(plan.updates.base_mvt, 6); assert.equal(plan.updates.palier, "2"); assert.equal(plan.lost.length, 0);
// Équivalence vers une classe de base depuis une avancée : perd l'avancée et la base
const advItem = { ...adv };
slots = K.classSlots([bruteItem, advItem], { ...lvl, niveau: 12 });
const coursierC = E.readClass(S.catalogItemData("Coursier"));
el = K.classEligibility(coursierC, slots, { niveau: 12 }, () => true);
assert.equal(el.mode, "equivalence");
plan = K.planClassChange({ ...lvl, base_mvt: 6, des_for: lvl.des_for + 1 }, slots, coursierC, "equivalence");
assert.deepEqual(plan.lost.map(c => c.nom).sort(), ["Avancée test", "Brute"]);
const coursierProps = P.unitPropsFromClass("Coursier");
for (const k of ["des_pv", "des_for", "des_vit"]) assert.equal(plan.updates[k] ?? ({ ...lvl, des_for: lvl.des_for + 1 })[k], coursierProps[k], k);
assert.equal(plan.updates.base_mvt, 6);
// Classe déjà obtenue
assert.equal(K.classEligibility(bruteC, slots, lvl).blocking, true);
// Traits d'une classe
const tl = K.classTraitList("Sauvage");
assert.deepEqual(tl.map(t => t.nom), ["Forestier", "Être des bois", "Désespoir"]);
// Valeurs manquantes
assert.deepEqual(Object.keys(P.missingDefaults({ ...P.unitPropsFromClass("Soldat"), niveau: null, jet_bouclier: "" })).sort(), ["jet_bouclier", "niveau"]);
assert.equal(S.catalogItemData("Fulguration").system.props.sans_riposte, true);
assert.equal(S.catalogItemData("Fulguration").system.props.por_max, 10);
assert.equal(S.catalogItemData("Luna").system.props.special, "luna");
assert.equal(S.catalogItemData("Arc fer").system.props.por_max, 2);
console.log("setup OK");
// Reste à attribuer
{
  const fresh = (props = {}, items = [S.catalogItemData("Soldat")], flags = {}) => E.readUnit({ name: "x", items, effects: [], flags: { "fe-tactique": flags }, system: { props: { ...P.unitPropsFromClass("Soldat"), ...props } } });
  let a = E.allocation(fresh());
  assert.equal(a.points, 3); assert.equal(a.des, 4); assert.equal(a.pm, 5); assert.deepEqual(a.alerts, []);
  a = E.allocation(fresh({ base_for: 7, base_pv: 17, des_for: 3, des_vit: 3 }));
  assert.equal(a.points, 0); assert.equal(a.des, 0);
  a = E.allocation(fresh({ base_for: 9, des_for: 4 }));
  assert.equal(a.points, -1); assert.ok(a.alerts.some(x => x.includes("en trop"))); assert.ok(a.alerts.some(x => x.includes("3d6")));
  // gains de niveau et dés achetés ne comptent pas
  a = E.allocation(fresh({ niveau: 2, niv_for: 1, base_pv: 17, des_tech: 3 }, undefined, { boosts: { pv: 2 }, diceBought: 0 }));
  assert.equal(a.points, 3); assert.equal(a.des, 3);
  a = E.allocation(fresh({ des_tech: 3 }, undefined, { diceBought: 1 }));
  assert.equal(a.des, 4);
  // unité 0.1 sans objet Classe
  a = E.allocation(fresh({}, []));
  assert.equal(a.points, 3);
  const sum = E.sheetSummary(fresh());
  assert.ok(sum.a_attribuer.includes("3 pts de stats") && sum.a_attribuer.includes("4 dés") && sum.a_attribuer.includes("5 PM"));
}
// Colonnes de la fiche et totaux
{
  const u = E.readUnit({ name: "x", items: [S.catalogItemData("Soldat")], effects: [], flags: {}, system: { props: { ...P.unitPropsFromClass("Soldat"), base_for: 6, niv_for: 2 } } });
  assert.equal(u.base.for, 6 + 1 + 2); assert.equal(u.base.pv, 21);
  const sum = E.sheetSummary(u);
  assert.equal(sum.cls_for, "+1"); assert.equal(sum.cls_mag, "−2"); assert.equal(sum.tot_for, 9); assert.equal(sum.tot_pv, 21);
  // Ennemi de niveau 4 : écart avec la classe en gains de niveau
  const g = P.unitPropsFromClass("Brute", { niveau: 4, totals: { pv: 29, for: 10, mag: 4, def: 6, res: 4, tech: 3, vit: 5 } });
  assert.equal(g.base_for, 5); assert.equal(g.niv_for, 2); assert.equal(g.niv_pv, 4); assert.equal(g.pv, 29);
  // PNJ niveau 1 : écart en points libres
  const y = P.unitPropsFromClass("Moine", { totals: { pv: 14, for: 5, mag: 8, def: 3, res: 7, tech: 5, vit: 6 } });
  assert.equal(y.base_pv, 10); assert.equal(y.base_mag, 5); assert.equal(y.niv_mag, 0);
}
console.log("allocation OK");
// Migration 0.5 -> 0.6 : Mercenaire niveau 3 (total For 9 = 7 de classe + 2 gagnés)
{
  let upd = null;
  const old = { ...P.unitPropsFromClass("Mercenaire"), base_pv: 14, base_for: 9, base_mag: 5, base_def: 5, base_res: 3, base_tech: 6, base_vit: 6 };
  const a = { items: [S.catalogItemData("Mercenaire")], system: { props: old }, getFlag: (m, k) => ({ gains: { for: 2 } })[k], update: async (d) => (upd = d) };
  await S.migrateStatModel(a);
  assert.equal(upd["system.props.base_for"], 5); assert.equal(upd["system.props.niv_for"], 2);
  assert.equal(upd["system.props.base_pv"], 10); assert.equal(upd["flags.fe-tactique.statModel"], 2);
}
console.log("migration OK");
// 0.8.0 : migration d'une unité dont l'objet Classe a les modificateurs de la 0.7.1
{
  const cls = S.catalogItemData("Mercenaire");
  Object.assign(cls.system.props, { cl_mod_pv: 2, cl_mod_for: 2, cl_mod_mag: 0, cl_mod_def: 0, cl_mod_res: -2, cl_mod_tech: 1, cl_mod_vit: 1 });
  let itemUpd = null, upd = null;
  const a = { items: [{ ...cls, id: "c1" }], system: { props: { pv: 16 } }, getFlag: () => undefined,
    updateEmbeddedDocuments: async (t, l) => (itemUpd = l), update: async (d) => (upd = d) };
  await S.migrateClassBalance(a);
  assert.equal(itemUpd[0]._id, "c1"); assert.equal(itemUpd[0]["system.props.cl_mod_pv"], 4); assert.equal(itemUpd[0]["system.props.cl_mod_mag"], -2);
  assert.equal(upd["system.props.pv"], 18); assert.equal(upd["flags.fe-tactique.classBalance"], 1);
}
// Rang D offert par la classe de base
{
  const u = E.readUnit({ name: "x", items: [S.catalogItemData("Soldat")], effects: [], flags: {}, system: { props: { ...P.unitPropsFromClass("Soldat"), rang_lance: "E" } } });
  assert.equal(u.ranks.lance, "D"); assert.equal(u.ranks.epee, "E");
  assert.equal(P.unitPropsFromClass("Chasseur").rang_arc, "D");
  const K2 = await import("../scripts/classes.js");
  const blank2 = { niveau: 1, rang_hache: "E" };
  const pl = K2.planClassChange(blank2, {}, E.readClass(S.catalogItemData("Brute")), "initial");
  assert.equal(pl.updates.rang_hache, "D");
}
console.log("rangs OK");
// Apparence du jeton selon le type
{
  await S.createUnit({ name: "Bandit", classe: "Brute", props: { role: "ennemi" } });
  assert.equal(created.prototypeToken.disposition, -1);
  assert.equal(created.prototypeToken.ring.colors.ring, "#ff0000"); assert.equal(created.prototypeToken.ring.enabled, true);
  assert.equal(created.prototypeToken.texture.scaleX, 1); assert.equal(created.prototypeToken.ring.subject.scale, 0.85);
  await S.createUnit({ name: "PJ", classe: "Soldat", props: { role: "principal" } });
  assert.equal(created.prototypeToken.ring.colors.ring, "#1fdaff"); assert.equal(created.prototypeToken.disposition, 1);
  // Allié non joueur : vert, camp amical conservé
  await S.createUnit({ name: "Ysaline", classe: "Moine", props: { role: "neutre" }, disposition: 1 });
  assert.equal(created.prototypeToken.ring.colors.ring, "#73ff00"); assert.equal(created.prototypeToken.disposition, 1);
}
console.log("jetons OK");

// 0.32.0 : migration du champ Déplacement
{
  assert.deepEqual(S.classProfileMigration({ cl_profil: "monte", cl_mots: "" }), { cl_mots: "cavalier", cl_profil: "" });
  assert.deepEqual(S.classProfileMigration({ cl_profil: "montelourd", cl_mots: "Cavalier" }), { cl_mots: "Cavalier, blinde", cl_profil: "" });
  assert.deepEqual(S.classProfileMigration({ cl_profil: "pied", cl_mots: "dragon" }), { cl_mots: "dragon", cl_profil: "" });
  assert.equal(S.classProfileMigration({ cl_mots: "volant" }), null);
  assert.deepEqual(S.unitProfileMigration({ profil: "monte", tags: "" }, ["cavalier"]), { profil: "", tags: "" }); // déjà donné par la classe
  assert.deepEqual(S.unitProfileMigration({ profil: "lourd", tags: "Dragon" }, ["infanterie", "dragon"]), { profil: "", tags: "Dragon, blinde" });
  assert.equal(S.unitProfileMigration({ tags: "x" }, []), null);
  console.log("migration du déplacement OK");
}

// 0.33.0 : le Coursier manie la lance
assert.deepEqual(C.CLASSES.Coursier.armes, ["lance"]);
assert.equal(C.CLASSES.Coursier.depart, "Lance bronze");
assert.equal(S.catalogItemData("Coursier").system.props.cl_armes, "lance");
assert.equal(P.unitPropsFromClass("Coursier").rang_lance, "D");
assert.equal(P.unitPropsFromClass("Coursier").rang_epee, "E");
await S.createUnit({ name: "Coursier test", classe: "Coursier" });
assert.equal(embedded[1].name, "Lance bronze");
assert.deepEqual(S.coursierClassFix("Coursier", { cl_armes: "epee", cl_depart: "Épée bronze" }), { cl_armes: "lance", cl_depart: "Lance bronze" });
assert.deepEqual(S.coursierClassFix("Coursier", { cl_armes: "epee", cl_depart: "Épée fer" }), { cl_armes: "lance" });
assert.equal(S.coursierClassFix("Coursier", { cl_armes: "lance", cl_depart: "Lance bronze" }), null);
assert.equal(S.coursierClassFix("Coursier", { cl_armes: "epee, arc" }), null);
assert.equal(S.coursierClassFix("Mercenaire", { cl_armes: "epee" }), null);
assert.deepEqual(S.coursierRankFix({ rang_epee: "D", rang_lance: "E" }), { rang_lance: "D", rang_epee: "E" });
assert.deepEqual(S.coursierRankFix({ rang_epee: "C", rang_lance: "D" }), { rang_lance: "C", rang_epee: "E" });
assert.equal(S.coursierRankFix({ rang_epee: "E", rang_lance: "D" }), null);

// 0.33.0 : base de 15 PV
assert.equal(E.STAT_BASELINE.pv, 15);
assert.equal(P.unitPropsFromClass("Coursier").base_pv, 15);
assert.equal(P.unitPropsFromClass("Coursier").pv, 21);
assert.equal(S.catalogItemData("Coursier").system.props.cl_mod_pv, 6);
assert.deepEqual(S.pvBaseFix({ base_pv: 12, pv: 18 }), { base_pv: 17, pv: 23 });
assert.deepEqual(S.pvBaseFix({ base_pv: "", pv: 9 }), { pv: 14 });
assert.equal(S.pvBaseFix({}), null);
assert.equal(E.readClass({ system: { props: { cl_palier: "1", cl_pv: 16 } } }).mods.pv, 6); // avant 0.2.0 : stats absolues sur base 10
