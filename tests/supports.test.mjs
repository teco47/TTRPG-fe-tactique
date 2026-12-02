// Soutiens (règle du 02/12/2026) : profil, plafonds, points, bonus × rang, partenaires de la prévision.
import assert from "node:assert/strict";
globalThis.CONST = { TOKEN_DISPOSITIONS: { FRIENDLY: 1, HOSTILE: -1, NEUTRAL: 0 } };
globalThis.CONFIG = { specialStatusEffects: { DEFEATED: "dead" } };
globalThis.foundry = { utils: { escapeHTML: s => s } };
const M = new URL("../scripts/", import.meta.url).href;
const C = await import(M + "config.js");
const E = await import(M + "engine.js");
const S = await import(M + "supports.js");

// Plafonds : 2 (Esq/Préc/Crit) ou 1 (Puissance/Protection) au niveau 1, +1 aux niveaux 10, 20, 30 ; rien de plus au 40
assert.equal(C.supportLineCap("esq", 1), 2); assert.equal(C.supportLineCap("esq", 10), 3);
assert.equal(C.supportLineCap("esq", 30), 5); assert.equal(C.supportLineCap("esq", 40), 5);
assert.equal(C.supportLineCap("pro", 1), 1); assert.equal(C.supportLineCap("pui", 29), 3); assert.equal(C.supportLineCap("pui", 40), 4);

const mkActor = (id, name, props = {}, flags = {}) => ({ id, uuid: "Actor." + id, name, items: [], effects: [], system: { props: { niveau: 1, pv: 20, ...props } }, flags: { "fe-tactique": flags } });

// Points : 2 au niveau 1, Puissance/Protection coûtent 2
let u = E.readUnit(mkActor("a", "Soldat", { sout_esq: 1, sout_pro: 1 }));
let sp = E.supportPoints(u);
assert.deepEqual([sp.total, sp.used, sp.left], [2, 3, -1]);
u = E.readUnit(mkActor("a", "Soldat", { sout_esq: 1, sout_pro: 1, sout_bonus: 1 }, { supportBought: 1 }));
sp = E.supportPoints(u);
assert.deepEqual([sp.total, sp.left, sp.over.length], [4, 1, 0]);
u = E.readUnit(mkActor("a", "Soldat", { sout_esq: 3 }));
assert.deepEqual(E.supportPoints(u).over, ["esq"]);
const alloc = E.allocation(u);
assert.ok(alloc.alerts.some(a => a.includes("plafond")));

// Bonus × rang : 1 amélioration d'Esq = +3 par rang, 1 de Protection = +1 Déf et +1 Rés par rang
u = E.readUnit(mkActor("a", "Soldat", { sout_esq: 2, sout_pro: 1 }));
assert.deepEqual(E.supportBonus(u, "C"), { esq: 6, prec: 0, crit: 0, atq: 0, def: 1, res: 1 });
assert.deepEqual(E.supportBonus(u, "A"), { esq: 18, prec: 0, crit: 0, atq: 0, def: 3, res: 3 });
assert.deepEqual(E.supportBonus(u, "S"), { esq: 24, prec: 0, crit: 0, atq: 0, def: 4, res: 4 });
assert.equal(E.supportBonus(u, "").esq, 0); // relation possible, pas encore de rang
assert.equal(E.supportBonusText(E.supportBonus(u, "B")), "+12 Esq · +2 Déf/Rés");

// Fiche
const sum = E.sheetSummary(u);
assert.equal(sum.sout_total, 2); assert.equal(sum.sout_cap_esq, "2 / 2"); assert.equal(sum.sout_esq_A, "+18"); assert.equal(sum.sout_prec_C, "—");

// Les bonus Déf/Rés passent dans la prévision par le contexte « situational »
const ranks = {}; for (const k of Object.keys(C.WEAPON_TYPES)) ranks[k] = "E";
const w = { id: "w", name: "Épée bronze", cat: "arme", type: "epee", rang: "E", pui: 3, prec: 90, crit: 0, poids: 0, porMin: 1, porMax: 1, dur: 40, durMax: 40, equipped: true };
const bare = { name: "X", level: 1, palier: 1, base: { pv: 20, for: 5, mag: 0, def: 4, res: 2, tech: 5, vit: 5, mvt: 5 }, hp: 20, wounds: 0, jetons: {}, manual: { prec: 0, esq: 0, crit: 0, atq: 0, def: 0 }, temp: {}, ranks, traits: [], weapons: [w], objects: [], keywords: [] };
const plain = E.combatStats(bare, w, {});
const helped = E.combatStats(bare, w, { situational: { def: 3, res: 3, esq: 18, atq: 2 } });
assert.equal(helped.def - plain.def, 3); assert.equal(helped.res - plain.res, 3); assert.equal(helped.esq - plain.esq, 18); assert.equal(helped.atq - plain.atq, 2);

// Partenaires dans la prévision : même camp, 2 cases au plus, rang C ou plus, debout ; tri par rang
const hero = mkActor("h", "Héros", {}, { supports: { b: "B", c: "A", d: "C", e: "", f: "S" } });
const actors = {
  b: mkActor("b", "Bram", { sout_pro: 1 }), c: mkActor("c", "Cora", { sout_esq: 1 }), d: mkActor("d", "Dain", { sout_crit: 2 }),
  e: mkActor("e", "Eli", { sout_esq: 2 }), f: mkActor("f", "Fen", { sout_esq: 2, pv: 0 })
};
const tok = (id, actor, i, j, disposition = 1) => ({ id, name: actor.name, actor, document: { x: j * 100, y: i * 100, disposition, hidden: false, actorId: actor.id } });
const tH = tok("tH", hero, 5, 5);
const placeables = [tH,
  tok("tB", actors.b, 5, 6),      // 1 case, rang B
  tok("tC", actors.c, 5, 7),      // 2 cases, rang A
  tok("tD", actors.d, 5, 8),      // 3 cases : trop loin
  tok("tE", actors.e, 4, 5),      // relation sans rang
  tok("tF", actors.f, 6, 5),      // à 0 PV
  tok("tX", mkActor("x", "Ennemi", {}, { supports: { h: "A" } }), 5, 4, -1)];
globalThis.canvas = { grid: { size: 100, getOffset: ({ x, y }) => ({ i: Math.floor(y / 100), j: Math.floor(x / 100) }) }, tokens: { placeables } };
const opts = S.supportOptions(tH);
assert.deepEqual(opts.map(o => [o.name, o.rank, o.distance]), [["Cora", "A", 2], ["Bram", "B", 1]]);
assert.equal(opts[0].text, "+9 Esq"); assert.equal(opts[1].text, "+2 Déf/Rés");
const chosen = S.chosenSupport(tH, "tB");
assert.equal(chosen.bonus.def, 2); assert.ok(chosen.note.includes("Bram (B)"));
assert.equal(S.chosenSupport(tH, "tD"), null);

// Relations écrites des deux côtés
const ops = S.relationOps(hero, actors.b, "A");
assert.deepEqual(ops.map(o => Object.entries(o.data)[0]), [["flags.fe-tactique.supports.b", "A"], ["flags.fe-tactique.supports.h", "A"]]);
assert.equal(S.relationOps(hero, actors.b, null)[0].data["flags.fe-tactique.supports.b"], null);
assert.deepEqual(E.readPartners({ flags: { "fe-tactique": { supports: { b: "a", c: null, d: "" } } } }), { b: "A", d: "" });
console.log("supports ok");
