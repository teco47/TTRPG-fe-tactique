// 0.23.0 : dés du d10 au d4, crans, relance discrète, achat en PM, conversion des fiches existantes.
import assert from "node:assert/strict";
globalThis.Hooks = { once() {}, on() {}, off() {}, callAll() {} };
globalThis.CONST = { TOKEN_DISPOSITIONS: { FRIENDLY: 1, HOSTILE: -1, NEUTRAL: 0 }, TOKEN_DISPLAY_MODES: { HOVER: 30 } };
let choice = null, draws = [], rolled = 0;
const chat = [], infos = [];
globalThis.foundry = { utils: { deepClone: x => structuredClone(x), escapeHTML: s => s }, applications: { api: { DialogV2: { wait: async () => choice } } } };
globalThis.ChatMessage = { create: async (d) => { chat.push(d); return d; }, getSpeaker: () => ({}) };
globalThis.ui = { notifications: { warn: (m) => { infos.push(m); }, info: (m) => { infos.push(m); } } };
globalThis.game = { system: { id: "fe-tactique" }, user: { id: "gm", isGM: true }, users: { activeGM: { id: "gm" } }, settings: { get: () => undefined }, socket: { emit() {} } };
// Chaque montée de niveau lance 7 réserves ; draws : une fonction (taille → valeur) par tirage
globalThis.Roll = class {
  constructor(f) { this.formula = f; }
  async evaluate() {
    const draw = draws[Math.floor(rolled++ / 7)];
    this.dice = this.formula.split(" + ").map(t => { const [n, s] = t.split("d").map(Number); return { faces: s, results: Array.from({ length: n }, () => ({ result: draw(s) })) }; });
    return this;
  }
};
const [D, C, P, E, G, K, N, I] = await Promise.all(["dice", "config", "progression", "engine", "migration", "classes", "enemies", "system/import-csb"].map(f => import(`../scripts/${f}.js`)));

/* Réserves */
assert.deepEqual([10, 8, 6, 4].map(D.cransOfDie), [0, 1, 3, 6]);
assert.deepEqual(D.readPool({ des_for: 3, d8_for: 1, d4_for: 1 }, "for"), [4, 8, 10]);
assert.deepEqual(D.readPool({ des_for: 1, d8_for: 2 }, "for"), [8]); // plus de dés réduits que de dés
assert.deepEqual(D.readPool({}, "for"), [10]);
for (const sizes of [[10], [4, 6, 8, 10], [8, 8, 10]]) assert.deepEqual(D.readPool(D.poolProps("vit", sizes), "vit"), sizes);
assert.deepEqual(D.improvePool([8, 10, 10], 10), [8, 8, 10]);
assert.deepEqual(D.improvePool([4], 4), [4]);
assert.deepEqual(D.resizePool([6, 8, 10], -1), [6, 8]); // le moins bon dé part
assert.equal(D.poolText([6, 10, 10]), "d6 + 2d10"); assert.equal(D.poolFormula([6, 10, 10]), "1d6 + 2d10");
assert.equal(D.cransOf(Object.values(D.spendCrans({ a: [10, 10], b: [10] }, ["a", "b"], 5)).flat()), 5);

/* Relance d'un tirage vide : gain moyen comparé au tirage au sort */
{
  const pools = Object.fromEntries(C.STATS.map(s => [s, [10]])), mean = D.meanGains(pools).for;
  let seed = 7; const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  let sum = 0; const n = 40000;
  for (let i = 0; i < n; i++) sum += D.drawPools(pools, rng).for.filter(D.isHit).length;
  assert.ok(Math.abs(sum / n - mean) < 0.008, `${sum / n} ${mean}`);
}

/* Montée de niveau */
const flags = {};
const mk = (props, items = []) => { const a = { uuid: "Actor.a", id: "a", name: "Eirika", type: "unite", isOwner: true, items, effects: [], flags: { "fe-tactique": {} }, system: { ...P.unitPropsFromClass("Voleur"), ...props }, getFlag: (m, k) => a.flags[m]?.[k] };
  a.update = async (d) => { for (const [k, v] of Object.entries(d)) { const p = k.split("."); let x = a; for (const q of p.slice(0, -1)) x = x[q] ??= {}; x[p.at(-1)] = v; } return a; }; return a; };
globalThis.fromUuid = async () => hero;
let hero = mk({});
const up = async (...d) => { draws = d; rolled = 0; chat.length = 0; await P.levelUp(hero); return chat.at(-1); };
// Premier tirage vide : le second seul est montré et compté
let msg = await up(() => 1, (s) => (s === 10 ? 10 : 1));
assert.equal(rolled, 14); assert.equal(msg.rolls.length, 7);
assert.ok(msg.rolls.every(r => r.dice.every(d => d.results.every(x => x.result === 10))));
assert.doesNotMatch(msg.content, /relan|>1<sub/);
assert.equal(hero.system.niveau, 2); assert.equal(hero.system.niv_tech, 2); assert.equal(hero.system.niv_pv, 1);
assert.equal(hero.system.pm, 5); // 9 dés réussis : aucun PM de malchance
// Deux tirages vides : pas de troisième, et tous les PM de malchance
msg = await up(() => 1, () => 2, () => 10);
assert.equal(rolled, 14); assert.equal(hero.system.niveau, 3); assert.equal(hero.system.pm, 5 + 2);
// Un dé réussi dès le premier tirage : pas de relance
msg = await up((s) => s);
assert.equal(rolled, 7); assert.equal(hero.system.niveau, 4);

/* Achat de crans : 2, 4 puis 6 PM */
hero = mk({ pm: 12 });
for (const [size, pm] of [[10, 10], [8, 6], [6, 0]]) { choice = `tech:${size}`; await P.buyDie(hero); assert.equal(hero.system.pm, pm); }
assert.deepEqual(D.readPool(hero.system, "tech"), [4, 10]);
assert.equal(hero.flags["fe-tactique"].cransBought, 6);
assert.equal(E.allocation(E.readUnit(hero)).crans, 6); // les crans libres sont intacts
choice = "tech:10"; await P.buyDie(hero); assert.match(infos.at(-1), /Pas assez/); assert.deepEqual(D.readPool(hero.system, "tech"), [4, 10]);

/* Changement de classe : d10 ajoutés, le moins bon dé perdu, ses crans rendus */
{
  const voleur = E.classFromConfig("Voleur"), brute = E.classFromConfig("Brute");
  const props = { ...P.unitPropsFromClass("Voleur"), d8_tech: 2, d8_vit: 1 };
  const plan = K.planClassChange(props, { 1: voleur }, brute, "initial"), after = { ...props, ...plan.updates };
  assert.deepEqual(["tech", "vit", "for", "pv"].map(s => D.readPool(after, s)), [[8], [8], [10, 10], [10, 10]]);
  assert.deepEqual(K.catchUpGains(["pv", "for"], [[10, 3, 10], [6, 1, 2]]), { pv: 2 });
}

/* Ennemis : chaque difficulté au moins aussi forte que la précédente */
{
  const sum = (o) => N.generateEnemyStats({ classe: "Mercenaire", niveau: 9, ...o }).totals.for;
  const list = ["facile", "normal", "difficile", "extreme"].map(difficulte => sum({ difficulte }));
  assert.deepEqual(list, [...list].sort((a, b) => a - b)); assert.ok(list[3] > list[0]);
}

/* Conversion d'une fiche 0.22.0 */
{
  const soldat = { cl_palier: "1", cl_mvt: 4, cl_mod_pv: 6, cl_mod_for: 1, cl_mod_mag: -2, cl_mod_def: 3, cl_mod_res: -1, cl_mod_tech: 1, cl_mod_vit: 0, cl_de1: "tech", cl_de2: "def", cl_de3: "pv" };
  const old = { role: "secondaire", classe: "Soldat", niveau: 8, pm: 4, base_pv: 17, niv_pv: 11, pv: 30, niv_for: 3, des_pv: 3, des_for: 3, des_mag: 1, des_def: 3, des_res: 1, des_tech: 3, des_vit: 1 };
  const m = G.unitDiceMigration(old, [{ id: "s", name: "Soldat", props: soldat }], { diceBought: 2, boosts: { pv: 5 } });
  assert.deepEqual(m.items[0].system, { cl_de1: "def", cl_de2: "pv", cl_mod_pv: 4, cl_mod_def: 2 });
  assert.equal(m.actor.base_pv, 22); // 2 PV de points libres gardés
  assert.equal(m.actor.niv_pv, 5 + 2); // booster entier, 6 PV de dés → 2
  assert.equal(m.actor.pv, 30 + (22 + 4 + 7) - (17 + 6 + 11));
  assert.equal(m.refund, 6); assert.equal(m.actor.pm, 10); assert.equal(m.actor.niv_for, undefined);
  const u = E.readUnit({ name: "x", type: "unite", effects: [], flags: {}, items: [{ id: "s", name: "Soldat", type: "classe", system: { ...soldat, ...m.items[0].system } }], system: { ...old, ...m.actor } });
  const a = E.allocation(u);
  assert.deepEqual([a.points, a.crans, a.des, a.alerts.length], [2, 6, 1, 0]);
  assert.equal(u.hp, u.base.pv - 4); // même écart au maximum qu'avant (34 PV max, 30 PV)
}
assert.equal(G.unitDiceMigration({ role: "ennemi", classe: "Brute" }, []), null);
assert.equal(G.unitDiceMigration({ role: "neutre", classe: "Spectre", base_pv: 9 }, []), null);
assert.deepEqual(G.unitDiceMigration({ classe: "À moi", base_pv: 15 }, [{ id: "c", name: "À moi", props: { cl_de1: "for", cl_de2: "vit", cl_mod_pv: 2 } }]).items, []);
// Import d'un monde CSB : toujours d'anciennes fiches
{
  const { TEMPLATE_IDS } = C;
  const a = I.convertActor({ _id: "z", name: "Vieux", type: "character", flags: { "fe-tactique": { diceBought: 1 } }, system: { template: TEMPLATE_IDS.unite, props: { classe: "Scribe", niveau: 3, pm: 1, base_pv: 15, pv: 18, des_mag: 4 } },
    items: [{ _id: "k", name: "Scribe", type: "equippableItem", system: { template: TEMPLATE_IDS.classe, props: { cl_palier: "1", cl_mvt: 5, cl_mod_pv: 4, cl_de1: "mag", cl_de2: "res" } } }] });
  assert.equal(a.items[0].name, "Prêtre"); assert.equal(a.items[0].system.cl_mod_pv, 2);
  assert.deepEqual([a.system.base_pv, a.system.pm, a.system.des_mag, a.system.des_vit], [20, 4, 2, 2]);
  assert.equal(a.flags["fe-tactique"].des10, true);
}
/* 0.24.0 : +2 Puissance sur les armes déjà posées */
{
  const pw = G.weaponPowerMigration;
  assert.deepEqual([pw("Épée bronze", { pui: 2 }), pw("Flamme", { pui: "4" })], [{ pui: 4 }, { pui: 6 }]);
  assert.deepEqual([pw("Épée bronze", { pui: 4 }), pw("Épée bronze", { pui: 9 }), pw("Lame du MJ", { pui: 2 }), pw("Luna", { pui: 0 }), pw("Épée bronze", {})], [null, null, null, null, null]);
  for (const w of [...C.WEAPONS, ...C.TOMES]) if (w.pui) { const m = pw(w.nom, { pui: w.pui - 2 }); assert.equal(m.pui, w.pui); assert.equal(pw(w.nom, m), null); } // relancer ne change rien
  const arme = { _id: "e", name: "Épée bronze", type: "equippableItem", system: { template: C.TEMPLATE_IDS.arme, props: { type_arme: "epee", pui: 2 } } };
  assert.equal(I.convertActor({ _id: "u", name: "U", type: "character", system: { template: C.TEMPLATE_IDS.unite, props: { classe: "Voleur" } }, items: [arme] }).items[0].system.pui, 4);
  assert.equal(I.convertExport([arme]).items[0].system.pui, 4);
}
console.log("dés OK");
