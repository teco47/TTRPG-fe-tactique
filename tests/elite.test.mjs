// 0.20.0 : dégressifs, élites, limites d'achat, immunités des boss, Folie, migration ; combats joués sur un plateau simulé.
import assert from "node:assert/strict";
console.warn = () => {}; // animations et textes flottants : absents du plateau simulé
console.debug = () => {};
const hooks = {};
globalThis.Hooks = { once() {}, on: (n, f) => (hooks[n] ??= []).push(f), off() {}, callAll() {} };
globalThis.CONST = { TOKEN_DISPOSITIONS: { FRIENDLY: 1, HOSTILE: -1, NEUTRAL: 0 }, TOKEN_DISPLAY_MODES: { HOVER: 30 } };
globalThis.CONFIG = { specialStatusEffects: { DEFEATED: "dead" }, statusEffects: [] };
const chat = [];
globalThis.ChatMessage = { create: async (d) => { chat.push(d.content); return d; }, getSpeaker: () => ({}) };
let dice = [100];
globalThis.Roll = class { constructor(f) { this.f = f; } async evaluate() { const n = Number(this.f.match(/^(\d+)d/)[1]); const r = Array.from({ length: n }, (_, i) => dice[i % dice.length]); this.dice = [{ results: r.map(result => ({ result })) }]; this.total = r[0]; return this; } };
let answer = null;
globalThis.foundry = { utils: { deepClone: x => structuredClone(x), escapeHTML: s => s, randomID: () => Math.random().toString(36).slice(2) }, applications: { api: { DialogV2: { wait: async () => answer, confirm: async () => true } } } };
const settings = { durabilityOnMiss: true, fortHeal: true, supportThresholds: "" };
globalThis.game = { system: { id: "fe-tactique" }, user: { isGM: true, id: "gm", targets: [] }, users: { activeGM: { id: "gm" }, find: () => ({ id: "gm" }) }, modules: { get: () => undefined }, settings: { get: (m, k) => settings[k] }, scenes: [], folders: { find: () => ({ id: "f" }) } };
globalThis.ui = { notifications: { warn: (m) => { chat.push(`! ${m}`); return undefined; }, info() {}, error: (m) => { throw new Error(m); } } };

globalThis.requestAnimationFrame = (f) => setTimeout(() => f(performance.now()), 0);
const M = new URL("../scripts/", import.meta.url).href;
const [C, E, D, L, T, S, SP, G, TR, P, CB, K, AM] = await Promise.all(["config", "engine", "degressif", "elite", "traits", "setup", "spectre", "migration", "terrain", "progression", "combat", "classes", "action-menu"].map(f => import(`${M}${f}.js`)));
const { defaultsOf } = await import(M + "system/schema.js");

/* ---------------- Dégressifs ---------------- */
assert.equal(D.mergeDecaying(3, 5), 5); assert.equal(D.mergeDecaying(5, 3), 5); // même sens : le plus fort
assert.equal(D.mergeDecaying(5, -2), -2); assert.equal(D.mergeDecaying(-4, -3), -4); // sens contraire : le nouveau
assert.deepEqual([D.decay("def", 5), D.decay("def", -1), D.decay("prec", 20), D.decay("esq", -3), D.decay("crit", 0)], [4, 0, 15, 0, 0]);
assert.equal(D.isDecaying("mvt"), false);
assert.equal(D.decayingText({ def: -3, prec: 20 }), "−3 Déf, +20 Préc");

/* ---------------- Données ---------------- */
assert.equal(Object.keys(C.ELITE_CLASSES).length, 24);
for (const [nom, c] of Object.entries(C.ELITE_CLASSES)) {
  assert.ok(c.de.length && c.de.every(b => C.ADVANCED_CLASSES[b]), `${nom} : classe avancée inconnue`);
  assert.equal(c.des.length, 2, nom);
  for (const t of c.traitsDefaut) { const x = C.TRAITS.find(y => y.nom === t); assert.ok(x, `${nom} : ${t}`); assert.equal(C.traitPriceFor(x.prix, x.prixClasses, [nom]), 0, `${nom} : ${t} gratuit`); }
  assert.equal(E.readClass({ ...S.classItemData(nom), id: "x" }).palier, 3);
}
for (const [nom, c] of Object.entries(C.ADVANCED_CLASSES)) assert.ok(c.promotions?.length && c.promotions.every(e => C.ELITE_CLASSES[e]), `${nom} mène à une élite`);
for (const t of C.TRAITS) for (const r of [t.remplace].filter(Boolean)) assert.ok(C.TRAITS.some(x => x.nom === r), `${t.nom} remplace ${r}`);

/* ---------------- Rangs, ventes ---------------- */
assert.equal(C.rankBlock("epee", "C", { tier: 1 }), null);
assert.match(C.rankBlock("epee", "B", { tier: 1 }), /avancée/);
assert.match(C.rankBlock("epee", "S", { tier: 2 }), /élite/);
assert.match(C.rankBlock("epee", "C", { tier: 1, bought: ["epee"] }), /chapitre/);
assert.match(C.rankBlock("epee", "S", { tier: 3, ranks: { lance: "S" } }), /une seule arme/);
assert.deepEqual([0, 2, 4, 6, 8, 10].map(C.traitSaleFee), [0, 1, 1, 2, 2, 3]);

/* ---------------- Migration ---------------- */
{
  const oldScribe = { cl_palier: "1", cl_mvt: 5, cl_de1: "mag", cl_de2: "res", cl_mod_mag: 3, cl_promos: "Prêtre, Prêtre de bataille" };
  const oldPriest = { cl_palier: "2", cl_mvt: 5, cl_de1: "mag", cl_de2: "res" };
  const m = G.unitMigration({ classe: "Prêtre", base_mvt: 5, des_mag: 4, des_res: 3, des_vit: 1, des_pv: 1 }, [{ id: "a", name: "Scribe", props: oldScribe }, { id: "b", name: "Prêtre", props: oldPriest }]);
  assert.deepEqual(m.items.map(i => i.name), ["Prêtre", "Évêque"]);
  assert.ok(!("cl_mod_mag" in m.items[0].system)); // modificateurs du MJ gardés
  assert.equal(m.actor.classe, "Évêque");
  assert.deepEqual([m.actor.des_vit, m.actor.des_res, m.actor.des_mag], [2, 2, undefined]); // Prêtre : mag vit ; Évêque : res mag
  assert.equal(m.actor.base_mvt, undefined); // l’Évêque garde le Mouvement de l’ancien Prêtre
  // Deuxième passage : rien ne change
  const again = [["Prêtre", oldScribe, 0], ["Évêque", oldPriest, 1]].map(([name, p, i]) => ({ id: "x", name, props: { ...p, ...m.items[i].system } }));
  assert.equal(G.unitMigration({ classe: "Évêque" }, again), null);
  assert.equal(G.classMigration("Classe du MJ", { cl_de1: "for" }), null);
  const sol = G.unitMigration({ classe: "Soldat", base_mvt: 6, des_pv: 1 }, [{ id: "a", name: "Soldat", props: { cl_palier: "1", cl_mvt: 5, cl_de1: "tech", cl_de2: "def" } }]);
  assert.equal(sol.actor.base_mvt, 5); assert.equal(sol.actor.des_pv, 2); // Bottes gardées
}

/* ---------------- Plateau simulé ---------------- */
const docs = new Map();
const set = (o, path, v) => { const k = path.split("."); let x = o; for (const p of k.slice(0, -1)) x = x[p] ??= {}; x[k.at(-1)] = v; };
const docBase = (uuid, o) => { Object.assign(o, { uuid, isOwner: true, getFlag: (m, k) => k.split(".").reduce((a, p) => a?.[p], o.flags?.[m]), setFlag: async (m, k, v) => set(o, `flags.${m}.${k}`, v), update: async (d) => { for (const [k, v] of Object.entries(d)) set(o, k, v); return o; } }); docs.set(uuid, o); return o; };
let n = 0;
function makeActor({ name, cls, stats = {}, weapon, traits = [], flags = {}, tags = "", jetons = {}, role = "secondaire", hp }) {
  const id = `a${++n}`, uuid = `Actor.${id}`;
  const sys = { ...defaultsOf("unite"), classe: cls ?? "", role, niveau: 10, tags };
  for (const [k, v] of Object.entries(stats)) sys[`base_${k}`] = v;
  for (const [k, v] of Object.entries(jetons)) sys[`jet_${k}`] = v;
  for (const t of Object.keys(C.WEAPON_TYPES)) sys[`rang_${t}`] = "A";
  const a = docBase(uuid, { id, name, type: "unite", system: sys, flags: { "fe-tactique": flags }, items: [], effects: [], statuses: new Set(), img: "x.png", ownership: {} });
  const add = (type, d, uid) => { const it = docBase(`${uuid}.Item.${uid}`, { id: uid, name: d.name, type, system: { ...defaultsOf(type), ...(d.system?.props ?? d.system) }, flags: {}, parent: a }); a.items.push(it); return it; };
  if (weapon) for (const [i, w] of [weapon].flat().entries()) { const d = S.catalogItemData(w); add(d.type, d, `w${i}`).system.equipee = i === 0; }
  for (const t of traits) { const d = S.catalogItemData(t); assert.ok(d, `trait ${t}`); add("trait", d, `t${a.items.length}`).system.equipe = true; }
  a.items.get = (i) => a.items.find(x => x.id === i);
  a.system.pv = hp ?? E.effectiveStats(E.readUnit(a)).pvMax;
  a.createEmbeddedDocuments = async (type, list) => { for (const d of list) { const eid = `e${++n}`; const e = docBase(`${uuid}.ActiveEffect.${eid}`, { ...structuredClone(d), id: eid, statuses: new Set(d.statuses) }); e.delete = async () => { a.effects.splice(a.effects.indexOf(e), 1); docs.delete(e.uuid); }; (type === "ActiveEffect" ? a.effects : a.items).push(e); } return list; };
  a.toggleStatusEffect = async (s) => a.statuses.add(s);
  a.getActiveTokens = () => [];
  return a;
}
const scene = docBase("Scene.s", { flags: { "fe-tactique": { battle: { turn: 1, phase: "joueurs", seq: 1 } } }, regions: [], grid: { size: 100 }, dimensions: { size: 100, sceneRect: { x: 0, y: 0, width: 2000, height: 2000 } }, tokens: [] });
const tokens = [];
tokens.get = (id) => tokens.find(t => t.id === id);
globalThis.canvas = { ready: true, scene, grid: { size: 100, getOffset: (p) => ({ i: Math.floor(p.y / 100), j: Math.floor(p.x / 100) }), getCenterPoint: (o) => ({ x: o.j * 100 + 50, y: o.i * 100 + 50 }), getTopLeftPoint: (o) => ({ x: o.j * 100, y: o.i * 100 }) }, dimensions: scene.dimensions, tokens: { placeables: tokens, controlled: [], get: (id) => tokens.get(id) } };
globalThis.fromUuid = async (u) => docs.get(u) ?? null;
globalThis.fromUuidSync = (u) => docs.get(u) ?? null;
game.actors = { get: (id) => [...docs.values()].find(d => d.type === "unite" && d.id === id), filter: (f) => [...docs.values()].filter(d => d.type === "unite").filter(f), find: (f) => game.actors.filter(f)[0], [Symbol.iterator]: function* () { yield* game.actors.filter(() => true); } };
function put(o, x, y, side = 1) {
  const actor = o.system ? o : makeActor(o), id = `t${++n}`;
  const doc = docBase(`Scene.s.Token.${id}`, { id, name: actor.name, actor, actorId: actor.id, actorLink: true, disposition: side, hidden: false, x: x * 100, y: y * 100, width: 1, height: 1, elevation: 0, texture: { src: "x.png" }, parent: scene, flags: { "fe-tactique": { phaseStart: { x: x * 100, y: y * 100 } } } });
  const tok = { id, name: actor.name, actor, document: doc, isOwner: true, get center() { return { x: doc.x + 50, y: doc.y + 50 }; }, setTarget() {} };
  doc.object = tok; tokens.push(tok); scene.tokens.push(doc);
  return tok;
}
const clear = () => { tokens.length = 0; scene.tokens.length = 0; chat.length = 0; scene.flags["fe-tactique"] = { battle: { turn: 1, phase: "joueurs", seq: ++n } }; for (const k of [...docs.keys()]) if (k !== "Scene.s") docs.delete(k); };
scene.deleteEmbeddedDocuments = async (t, ids) => { for (const id of ids) { const i = tokens.findIndex(x => x.id === id); if (i >= 0) tokens.splice(i, 1); const j = scene.tokens.findIndex(x => x.id === id); if (j >= 0) scene.tokens.splice(j, 1); } };
scene.createEmbeddedDocuments = async (t, list) => list.map(d => { const tok = put(d.actor, d.x / 100, d.y / 100, d.disposition); Object.assign(tok.document.flags["fe-tactique"], d.flags?.["fe-tactique"]); return tok; });
scene.updateEmbeddedDocuments = async (t, list) => { for (const { _id, ...d } of list) await scene.tokens.find(x => x.id === _id)?.update(d); };
game.scenes = [scene];
globalThis.Actor = { create: async (d) => { const a = makeActor({ name: d.name, cls: "" }); Object.assign(a.system, d.system); a.flags = d.flags; a.getTokenDocument = async (p) => ({ toObject: () => ({ ...p, actor: a, disposition: d.prototypeToken.disposition, flags: {} }) }); a.delete = async () => docs.delete(a.uuid); return a; } };
const u = (t) => E.readUnit(t.actor, { token: t.document });
const bonus = (t, k) => u(t).temp[k];
const strong = { pv: 60, for: 20, mag: 20, def: 10, res: 10, tech: 20, vit: 10 };
const weak = { pv: 60, for: 5, mag: 5, def: 5, res: 5, tech: 5, vit: 5 };
/** Joue un combat par la fenêtre de prévision (mêmes chemins que dans Foundry). rolls : résultats des d100, répétés. */
async function fight(a, d, choice = {}, rolls = [1]) {
  dice = rolls; answer = { weaponId: "w0", activations: {}, activationsD: {}, art: null, ...choice };
  const before = chat.length;
  await CB.attackMacro({ attTok: a, defTok: d, weaponsOnly: true });
  return chat.slice(before).join("\n");
}

/* Dégressif posé par les opérations, un seul effet par stat, un cran par phase */
{
  clear();
  const t = put({ name: "X", cls: "Soldat", stats: strong }, 5, 5);
  await D.applyDecaying(t.actor, { def: -3, prec: -15 }, "Test"); await D.applyDecaying(t.actor, { def: -4 }, "Autre"); await D.applyDecaying(t.actor, { def: -2 }, "Encore");
  assert.equal(t.actor.effects.length, 2); assert.equal(bonus(t, "def"), -4);
  await D.decayAll(t.actor);
  assert.equal(bonus(t, "def"), -3); assert.equal(bonus(t, "prec"), -10);
  await D.applyDecaying(t.actor, { def: 5 }); assert.equal(bonus(t, "def"), 5);
}
/* Ralliement : le lanceur est exclu, 2 cases, dégressif */
{
  clear();
  const r = put({ name: "Rallieur", cls: "Soldat", traits: ["Ralliement Défense"] }, 5, 5), a = put({ name: "Ami", cls: "Soldat" }, 6, 6), far = put({ name: "Loin", cls: "Soldat" }, 9, 5);
  await T.useRally(r, "Ralliement Défense");
  assert.deepEqual([r, a, far].map(t => bonus(t, "def")), [0, 5, 0]);
  assert.equal(r.document.getFlag("fe-tactique", "acted"), true);
}
/* Combat avec suites : Coup bas, Sceau magique, Trois écoles, Dévoreur, drapeaux de rotation */
{
  clear();
  const a = put({ name: "Ombre", cls: "Assassin", stats: strong, weapon: "Épée fer", traits: ["Coup bas"] }, 5, 5), d = put({ name: "Cible", cls: "Soldat", stats: { ...weak, pv: 200 }, weapon: "Lance bronze", role: "ennemi" }, 6, 5, -1);
  const txt = await fight(a, d, {}, [100]); // tout rate ou presque
  assert.match(txt, /Coup bas/); assert.equal(a.actor.getFlag("fe-tactique", "derniereArme"), "epee");
  clear();
  const s = put({ name: "Sage", cls: "Mage", stats: strong, weapon: "Flamme", traits: ["Sceau magique", "Trois écoles", "Harcèlement"] }, 5, 5), e = put({ name: "Cible", cls: "Soldat", stats: { ...weak, pv: 200 }, weapon: "Lance bronze" }, 7, 5, -1);
  await fight(s, e, {}, [1]);
  assert.equal(bonus(e, "mag"), -4); assert.equal(bonus(s, "esq"), 10);
}
/* Pacte de sang : 8 PV payés une seule fois ; Tempête de plumes : 10 jetons, critique sûr */
{
  clear();
  const k = put({ name: "Noir", cls: "Mage", stats: strong, weapon: "Flamme", traits: ["Pacte de sang"] }, 5, 5), d = put({ name: "Cible", cls: "Soldat", stats: { ...weak, pv: 200 }, weapon: "Lance bronze" }, 7, 5, -1);
  const hp = u(k).hp;
  await fight(k, d, { activations: { "Pacte de sang": true } }, [1, 1, 100]);
  assert.equal(u(k).hp, hp - 8);
  clear();
  const f = put({ name: "Faucon", cls: "Chevalier Pégase", stats: strong, weapon: "Lance fer", traits: ["Tempête de plumes"], jetons: { aile: 10 } }, 5, 5), g = put({ name: "Cible", cls: "Brute", stats: { ...weak, pv: 200 }, weapon: "Hache bronze" }, 6, 5, -1);
  const txt = await fight(f, g, { activations: { "Tempête de plumes": true } }, [1, 1, 100]);
  assert.match(txt, /CRITIQUE/); assert.equal(u(f).jetons.aile, 0);
}
/* Excommunication : plus de soin ; malus dégressif */
{
  clear();
  const p = put({ name: "Patriarche", cls: "Prêtre", stats: strong, weapon: "Éclat", traits: ["Excommunication"] }, 5, 5), d = put({ name: "Cible", cls: "Soldat", stats: { ...weak, pv: 200 }, weapon: "Lance bronze", traits: ["Renouveau"] }, 7, 5, -1);
  await fight(p, d, { art: "Excommunication" }, [1, 1, 100]);
  assert.equal(u(d).noHeal, true); assert.equal(bonus(d, "res"), -3);
  const lines = [], hp = u(d).hp;
  await L.eliteStartPhase(d, u(d), lines); assert.equal(u(d).hp, hp);
}
/* Boss : ni entravé ni déplacé ; Charge blindée repousse les autres */
{
  for (const boss of [false, true]) {
    clear();
    const c = put({ name: "Cuirasse", cls: "Chevalier", stats: strong, weapon: "Lance fer", traits: ["Charge blindée"] }, 5, 5), d = put({ name: "Chef", cls: "Soldat", stats: { ...weak, pv: 200 }, weapon: "Lance bronze", flags: { boss } }, 6, 5, -1);
    await fight(c, d, { art: "Charge blindée", activations: { "Charge blindée": true } }, [1, 1, 100]);
    assert.equal(d.document.x, boss ? 600 : 700);
    const o = put({ name: "Hibou", cls: "Archer", stats: strong, weapon: "Arc fer", traits: ["Tir entravant"] }, 5, 6);
    o.document.x = d.document.x; o.document.y = 700;
    await fight(o, d, { art: "Tir entravant" }, [1, 1, 100]);
    assert.equal(u(d).entrave, !boss, `entrave ${boss}`);
    assert.equal(E.isImmune(u(d), "sommeil"), boss); assert.equal(E.isImmune(u(d), "poison"), false);
  }
}
/* Folie : ni art, ni capacité ; la cible est l'unité la plus proche, même alliée */
{
  clear();
  const b = put({ name: "Ravageur", cls: "Brute", stats: strong, weapon: "Hache fer", traits: ["Hache tournoyante", "Poussée", "Fureur domptée"], jetons: { fureur: 15 } }, 5, 5), ally = put({ name: "Ami", cls: "Soldat" }, 6, 5);
  put({ name: "Ennemi", cls: "Soldat" }, 5, 7, -1);
  let m = AM.menuContext(b);
  assert.ok(m.whirl && m.elite.some(x => x.id === "poussee")); assert.equal(m.attackTargets.length, 0);
  assert.equal(T.frenzyChange(10, false, E.furyRules(u(b))), null); assert.equal(T.frenzyChange(15, false, E.furyRules(u(b))), "on"); assert.equal(T.frenzyChange(10, true, E.furyRules(u(b))), "off");
  await b.actor.createEmbeddedDocuments("ActiveEffect", [{ name: "Folie", statuses: [C.STATUS.folie.id], flags: {} }]);
  m = AM.menuContext(b);
  assert.ok(!m.whirl); assert.deepEqual(m.elite, []); assert.deepEqual(m.attackTargets.map(t => t.id), [ally.id]);
}
/* Bouclier d'âmes, Conjuration, capacités des Élémentaires, obstacle du Gnome */
{
  clear();
  const inv = put({ name: "Invocateur", cls: "Shaman", stats: strong, weapon: "Miasme", traits: ["Conjuration des esprits", "Canal des esprits", "Bouclier d'âmes", "Échange d'âmes"], jetons: { esprit: 15 } }, 5, 5);
  scene.regions = [{ name: "Forêt", polygonTree: { testPoint: (p) => p.y < 500 } }, { name: "Colline", polygonTree: { testPoint: (p) => p.y > 600 } }];
  await L.runElite(inv, "conjuration");
  assert.equal(u(inv).jetons.esprit, 0);
  assert.deepEqual(tokens.slice(1).map(t => t.name).sort(), ["Dryade", "Gnome", "Sylphe", "Sylphe"]);
  const gnome = tokens.find(t => t.name === "Gnome"), sylphe = tokens.find(t => t.name === "Sylphe"), dryade = tokens.find(t => t.name === "Dryade");
  assert.equal(u(gnome).hp, 1); assert.equal(u(sylphe).profil, "volant"); assert.equal(u(dryade).couts.foret, 1);
  await L.runElite(inv, "echange", sylphe.id); assert.equal(inv.document.x, sylphe.document.x === 500 ? inv.document.x : -1);
  await L.runElite(gnome, "elementaire");
  assert.equal(u(gnome).hp, 20); assert.ok(u(gnome).keywords.includes("decor")); assert.deepEqual(L.eliteEntries(gnome, u(gnome)), []);
  // Un Sylphe adjacent encaisse et se dissipe
  const shields = L.shieldOptions(inv);
  assert.ok(shields.length >= 1);
  const foe = put({ name: "Archer", cls: "Archer", stats: strong, weapon: "Arc fer" }, inv.document.x / 100, inv.document.y / 100 + 2, -1);
  const hp = u(inv).hp, count = tokens.length;
  await fight(foe, inv, { bouclier: shields[0].id }, [1, 1, 100, 100, 100, 1]);
  assert.ok(u(inv).hp <= hp); assert.equal(tokens.length, count - 1);
  scene.regions = [];
}
/* Étendard : drapeau planté, soins ; Décor touché à coup sûr */
{
  clear();
  const h = put({ name: "Héraut", cls: "Lancier", stats: strong, weapon: "Lance fer", traits: ["Étendard", "Planter le drapeau", "Étendard imposant"], hp: 20 }, 5, 5), a = put({ name: "Ami", cls: "Soldat", hp: 5 }, 8, 5);
  assert.equal(await L.runElite(h, "etendard", "sacre"), true);
  const cell = L.eliteEntries(h, u(h)).find(x => x.id === "planter").list.find(c => c.id === "est");
  await L.runElite(h, "planter", cell.id);
  const flag = L.plantedFlag(h.actor);
  assert.equal(u(flag).hp, 15); assert.equal(E.isMovable(u(flag)), false);
  const lines = []; await L.eliteStartPhase(h, u(h), lines);
  assert.equal(u(a).hp, 7); assert.equal(u(h).hp, 22);
  const f = E.buildForecast(u(put({ name: "Brigand", cls: "Brute", stats: weak, weapon: "Hache fer", role: "ennemi" }, 7, 5, -1)), u(flag), u(tokens.at(-1)).weapons[0], null, { distance: 1 });
  assert.equal(f.A.hit, 100); assert.equal(f.D.can, false); assert.equal(f.A.double, false);
}
/* Actions simples : Poussée, Repositionnement, Leçon d'arme, Vent porteur, Sceau occulte, Pas d'ombre, Sanctuaire, Guet */
{
  clear();
  const p = put({ name: "Polyvalent", cls: "Évêque", stats: strong, weapon: ["Arc fer", "Soin"], traits: ["Poussée", "Repositionnement", "Leçon d'arme", "Vent porteur", "Sceau occulte", "Pas d'ombre", "Sanctuaire", "Martyr"] }, 5, 5);
  const a = put({ name: "Ami", cls: "Soldat", weapon: "Lance fer", hp: 5 }, 6, 5), d = put({ name: "Ennemi", cls: "Soldat", stats: weak, weapon: "Lance fer" }, 5, 6, -1);
  const ids = L.eliteEntries(p, u(p)).map(x => x.id);
  for (const id of ["poussee", "repositionnement", "lecon", "vent", "sceau", "ombre", "sanctuaire", "martyr"]) assert.ok(ids.includes(id), id);
  await L.runElite(p, "poussee", d.id); assert.equal(d.document.y, 800);
  await L.runElite(p, "repositionnement", a.id); assert.equal(a.document.x, 400);
  await L.runElite(p, "lecon", a.id); assert.equal(bonus(a, "atq"), 2);
  await L.runElite(p, "vent"); assert.equal(E.effectiveStats(u(a)).mvt, 6);
  const hp = u(p).hp; await L.runElite(p, "sceau"); assert.equal(u(p).hp, hp - 5); assert.equal(u(p).jetons.esprit, 5);
  answer = 8; await L.runElite(p, "martyr", a.id); assert.equal(u(a).hp, 13);
  await L.runElite(p, "sanctuaire");
  assert.ok(L.onSanctuary(p) && L.onSanctuary(a)); assert.ok(!L.onSanctuary(d));
  assert.equal(L.eliteSituational(u(a), a, d).s.res, 3);
  for (let i = 0; i < 3; i++) await L.sanctuaryPhase("joueurs", []);
  assert.ok(!L.onSanctuary(p));
  const cell = L.eliteEntries(p, u(p)).find(x => x.id === "ombre").list[0];
  assert.equal(await L.runElite(p, "ombre", cell.id), true); assert.equal(E.effectiveStats(u(p)).mvt, 0);
}
{
  clear();
  const g = put({ name: "Guetteur", cls: "Archer", stats: strong, weapon: "Arc fer", traits: ["Guet"] }, 5, 5), d = put({ name: "Ennemi", cls: "Soldat", stats: { ...weak, pv: 200 }, weapon: "Lance fer" }, 9, 5, -1);
  await L.runElite(g, "guet"); assert.equal(u(g).guet, true);
  L.registerEliteHooks();
  d.document.x = 700; for (const h of hooks.updateToken) h(d.document, { x: 700 });
  await new Promise(r => setTimeout(r, 10));
  assert.match(chat.at(-1), /data-kind="guet"/);
  dice = [1, 1, 100];
  assert.equal(await L.eliteButton("guet", g.actor, { dataset: { token: g.document.uuid, target: d.document.uuid } }), "");
  assert.ok(u(d).hp < E.effectiveStats(u(d)).pvMax); assert.equal(u(g).guet, false);
}
/* Situations : tenaille, proie isolée, joug, intimidation, trombe, galop */
{
  clear();
  const o = put({ name: "Ombre", cls: "Assassin", stats: strong, weapon: "Épée fer", traits: ["Prise en tenaille", "Départ en trombe"] }, 5, 5), d = put({ name: "Tyran", cls: "Brute", stats: weak, weapon: "Hache fer", traits: ["Joug", "Intimidation"] }, 6, 5, -1);
  put({ name: "Ami", cls: "Soldat" }, 7, 5);
  const r = L.eliteSituational(u(o), o, d, { distance: 1, weapon: u(o).weapons[0], initie: true });
  assert.equal(r.s.atq, 4); assert.equal(r.joug, true); assert.equal(r.s.esq, 15 - 10); assert.equal(r.s.prec, 15 - 5);
  assert.deepEqual([1, 2, 5, 6, 9].map(L.trombeBonus), [15, 12, 3, 0, 0]);
  assert.deepEqual([0, 1, 2, 5, 12].map(L.galopBonus), [0, 0, 1, 2, 4]);
}
/* Phases : Bastion proposé, Fureur domptée, jetons de départ, zones de Mouvement */
{
  clear();
  const g = put({ name: "Général", cls: "Chevalier", stats: strong, weapon: "Lance fer", traits: ["Forteresse", "Bastion"], jetons: { bouclier: 9 } }, 5, 5), r = put({ name: "Ravageur", cls: "Brute", traits: ["Fureur domptée"], jetons: { fureur: 12 } }, 9, 9);
  assert.equal(T.battleStartTokens(u(g)).bouclier, 5);
  await P.endPhase("joueurs");
  assert.match(chat.at(-1), /data-kind="bastion"/); assert.equal(u(r).jetons.fureur, 10);
  await L.eliteButton("bastion", g.actor, { dataset: { token: g.document.uuid, camp: "ennemis" } });
  assert.equal(u(g).jetons.bouclier, 4); assert.equal(u(g).immobile, true); assert.equal(bonus(g, "def"), 5);
  await P.endPhase("ennemis"); assert.equal(u(g).immobile, false);
  clear();
  const pike = put({ name: "Pique", cls: "Soldat", traits: ["Pique plantée"] }, 5, 5), cav = put({ name: "Cavalier", cls: "Cavalier", tags: "cavalier" }, 9, 5, -1);
  const extra = TR.zoneCosts(u(cav), cav.document);
  assert.equal(extra({ i: 5, j: 6 }), 2); assert.equal(extra({ i: 5, j: 7 }), 0);
  assert.equal(TR.zoneCosts(u(pike), pike.document)({ i: 5, j: 8 }), 0);
  assert.equal(TR.moveCost("eau", "pied", { couts: C.ELEMENTAIRES.ondine.couts }), 1); assert.equal(TR.moveCost("mur", "pied", { couts: C.ELEMENTAIRES.ondine.couts }), null);
}
/* Sceptres : Purification et Vivre pour servir */
{
  clear();
  const m = put({ name: "Licorne", cls: "Troubadour", stats: strong, weapon: "Soin", traits: ["Purification", "Vivre pour servir"], hp: 20 }, 5, 5), a = put({ name: "Ami", cls: "Soldat", stats: strong, hp: 10 }, 6, 5);
  await D.applyDecaying(a.actor, { def: -4 }, "Test");
  answer = { id: "w0", art: "Purification" };
  const dur = u(m).weapons[0].dur;
  await CB.staffMacro(m, a);
  const gain = u(a).hp - 10;
  assert.ok(gain > 0); assert.equal(bonus(a, "def"), 0); assert.equal(u(m).hp, 20 + Math.floor(gain / 2)); assert.equal(u(m).weapons[0].dur, dur - 8);
}
/* Astra : 5 coups à demi-dégâts ; Œil mortel ; Émousser */
{
  clear();
  const b = put({ name: "Bretteur", cls: "Mercenaire", stats: { ...strong, tech: 30 }, weapon: "Épée fer", traits: ["Astra"] }, 5, 5), d = put({ name: "Cible", cls: "Brute", stats: { ...weak, pv: 200, vit: 10 }, weapon: "Hache bronze" }, 6, 5, -1);
  const f = E.buildForecast(u(b), u(d), u(b).weapons[0], u(d).weapons[0], { distance: 1 });
  const seq = (arr) => { let i = 0; return () => arr[Math.min(i++, arr.length - 1)]; };
  const r = E.resolveCombat(f, seq([1, 50]));
  assert.equal(r.log.filter(x => x.astra).length, 5);
}
console.log("élites ok");
process.exit(0);
