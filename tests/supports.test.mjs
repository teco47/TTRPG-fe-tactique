// Soutiens (règle du 17/12/2026) : profil fixe, multiplicateurs, cumul plafonné, jauges, fin de chapitre, prix des traits.
import assert from "node:assert/strict";
globalThis.CONST = { TOKEN_DISPOSITIONS: { FRIENDLY: 1, HOSTILE: -1, NEUTRAL: 0 } };
globalThis.CONFIG = { specialStatusEffects: { DEFEATED: "dead" } };
globalThis.foundry = { utils: { escapeHTML: s => s } };
const M = new URL("../scripts/", import.meta.url).href;
const C = await import(M + "config.js");
const E = await import(M + "engine.js");
const S = await import(M + "supports.js");

const mkActor = (id, name, props = {}, flags = {}, items = []) => ({ id, uuid: "Actor." + id, name, items, effects: [], system: { props: { niveau: 1, pv: 20, ...props } }, flags: { "fe-tactique": flags } });
const trait = (name, equipped = true) => ({ id: name, name, system: { template: C.TEMPLATE_IDS.trait, props: { equipe: equipped, type_trait: "auto", prix_pm: 4 } } });

// Profil : 5 points, 3 au plus par ligne, Puissance et Protection coûtent 1 point
let u = E.readUnit(mkActor("a", "Soldat", { sout_esq: 2, sout_pro: 1, sout_pui: 1 }));
let sp = E.supportPoints(u);
assert.deepEqual([sp.total, sp.used, sp.left, sp.over.length], [5, 4, 1, 0]);
u = E.readUnit(mkActor("a", "Soldat", { sout_esq: 4, sout_prec: 2 }));
sp = E.supportPoints(u);
assert.deepEqual([sp.left, sp.over], [-1, ["esq"]]);
assert.ok(E.allocation(u).alerts.some(a => a.includes("plus de 3 points")));
assert.equal(E.supportPoints(E.readUnit(mkActor("a", "X", { sout_bonus: 1 }))).total, 6);

// Multiplicateurs C ×1, B ×1,5, A ×2, S ×2,5 ; valeurs exactes, arrondies au supérieur à l'affichage
assert.deepEqual(["", "C", "B", "A", "S"].map(E.supportMultiplier), [0, 1, 1.5, 2, 2.5]);
u = E.readUnit(mkActor("a", "Soldat", { sout_esq: 2, sout_pro: 1 }));
assert.deepEqual(E.supportBonus(u, "C"), { esq: 6, prec: 0, crit: 0, atq: 0, def: 1, res: 1 });
assert.deepEqual(E.supportBonus(u, "B"), { esq: 9, prec: 0, crit: 0, atq: 0, def: 1.5, res: 1.5 });
assert.deepEqual(E.supportBonus(u, "A"), { esq: 12, prec: 0, crit: 0, atq: 0, def: 2, res: 2 });
assert.equal(E.supportBonusText(E.supportBonus(u, "B")), "+9 Esq · +2 Déf/Rés");
assert.equal(E.supportBonus(u, "").esq, 0);

// Tableau de la fiche : une ligne par stat, une colonne par rang
const sum = E.sheetSummary(E.readUnit(mkActor("a", "X", { sout_esq: 1, sout_prec: 3, sout_pui: 1 })));
assert.deepEqual(["C", "B", "A", "S"].map(r => sum[`sout_esq_${r}`]), ["+3", "+5", "+6", "+8"]);
assert.deepEqual(["C", "B", "A", "S"].map(r => sum[`sout_prec_${r}`]), ["+9", "+14", "+18", "+23"]);
assert.deepEqual(["C", "B", "A", "S"].map(r => sum[`sout_pui_${r}`]), ["+1", "+2", "+2", "+3"]);
assert.equal(sum.sout_crit_C, "—");
assert.deepEqual([sum.sout_cap_taux, sum.sout_cap_stat, sum.sout_cap_trait], [15, 5, ""]);
const rows = S.supportProfileRows(E.readUnit(mkActor("a", "X", { sout_esq: 2 })));
assert.equal(rows.length, 5); assert.deepEqual(rows[0].ranks.map(r => r.value), ["+6", "+9", "+12", "+15"]);

// Cumul : somme exacte, arrondie au supérieur une seule fois, puis plafonnée par les traits du receveur
const giverPui = E.readUnit(mkActor("g", "G", { sout_pui: 1 }));
const receiver = E.readUnit(mkActor("r", "R"));
let rec = E.receivedSupport(receiver, [{ unit: giverPui, rank: "B" }, { unit: giverPui, rank: "B" }, { unit: giverPui, rank: "B" }]);
assert.equal(rec.bonus.atq, 5); // 4,5 arrondi à 5, pas 2 + 2 + 2
const giverEsq = E.readUnit(mkActor("g2", "G2", { sout_esq: 3, sout_pui: 2 }));
rec = E.receivedSupport(receiver, [{ unit: giverEsq, rank: "S" }, { unit: giverEsq, rank: "A" }]);
assert.equal(rec.raw.esq, 41); assert.equal(rec.bonus.esq, 15); assert.equal(rec.bonus.atq, 5); // 9 Atq plafonné à 5
assert.deepEqual(rec.capped, ["esq", "atq"]);
const cama = E.readUnit(mkActor("r", "R", {}, {}, [trait("Camaraderie")]));
rec = E.receivedSupport(cama, [{ unit: giverEsq, rank: "S" }, { unit: giverEsq, rank: "A" }]);
assert.deepEqual([rec.bonus.esq, rec.bonus.atq, rec.caps.trait], [25, 7, "Camaraderie"]);
const ami = E.readUnit(mkActor("r", "R", {}, {}, [trait("Amitié")]));
rec = E.receivedSupport(ami, [{ unit: giverEsq, rank: "S" }, { unit: giverEsq, rank: "A" }]);
assert.deepEqual([rec.bonus.esq, rec.bonus.atq, rec.capped], [40, 9, ["esq"]]);
assert.equal(E.supportCaps(E.readUnit(mkActor("r", "R", {}, {}, [trait("Amitié", false)]))).taux, 15, "trait non équipé");

// Jauges : seuils 30/45/60/75, vidées à chaque rang, surplus reporté, un rang au plus
assert.deepEqual(C.parseSupportThresholds("30/45/60/75"), { C: 30, B: 45, A: 60, S: 75 });
assert.deepEqual(C.parseSupportThresholds("20, 25 ,30;35"), { C: 20, B: 25, A: 30, S: 35 });
assert.deepEqual(C.parseSupportThresholds("n'importe quoi"), C.SUPPORT_THRESHOLDS);
let g = E.supportGauge("", 12);
assert.deepEqual([g.next, g.need, g.full, g.pct], ["C", 30, false, 40]);
assert.deepEqual(E.supportRankUp("", 34), { rank: "C", points: 4, up: true });
assert.deepEqual(E.supportRankUp("C", 200), { rank: "B", points: 155, up: true }); // un seul rang par chapitre
assert.deepEqual(E.supportRankUp("A", 74), { rank: "A", points: 74, up: false });
assert.deepEqual(E.supportRankUp("B", 70, { blocked: true }), { rank: "B", points: 70, up: false });
assert.equal(E.supportGauge("S", 3).next, null);

// Prix des traits : Requis (+2 PM si absent), Remplace (prix du trait remplacé), chaînes cumulées
const cat = {
  camaraderie: { nom: "Camaraderie", prix: 4 }, amitie: { nom: "Amitié", prix: 4, remplace: "Camaraderie" },
  pistage: { nom: "Pistage", prix: 2 }, traque: { nom: "Traque", prix: 4, requis: "Pistage" }, tirdelite: { nom: "Tir d'élite", prix: 6, requis: "Traque" },
  maitre: { nom: "Maître", prix: 6, remplace: "Tir d'élite" }
};
const key = (n) => n.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z]/gi, "").toLowerCase();
const look = (n) => cat[key(n)] ?? null;
assert.equal(E.traitPrice(cat.amitie, ["Camaraderie"], look).total, 4);
assert.equal(E.traitPrice(cat.amitie, [], look).total, 8);
assert.equal(E.traitPrice(cat.traque, [], look).total, 6);
assert.equal(E.traitPrice(cat.tirdelite, ["Traque"], look).total, 6);
assert.equal(E.traitPrice(cat.tirdelite, [], look).total, 10); // +2 Traque, +2 Pistage
assert.equal(E.traitPrice(cat.tirdelite, ["Pistage"], look).total, 8);
assert.equal(E.traitPrice(cat.maitre, [], look).total, 16); // 6 + (6 + 2 + 2)
assert.equal(E.traitPrice(cat.maitre, ["Tir d'élite"], look).total, 6);
assert.ok(E.traitPrice(cat.amitie, [], look).detail[0].includes("remplace Camaraderie"));
const loop = { a: { nom: "A", prix: 1, requis: "B" }, b: { nom: "B", prix: 1, requis: "A" } };
assert.equal(E.traitPrice(loop.a, [], n => loop[n.toLowerCase()]).total, 5, "boucle de prérequis");
const amitie = C.TRAITS.find(t => t.nom === "Amitié");
assert.deepEqual([amitie.prix, amitie.remplace, amitie.soutien], [4, "Camaraderie", "A"]);
assert.equal(C.TRAITS.find(t => t.nom === "Camaraderie").soutien, "B");
assert.equal(E.bestSupportRank(E.readUnit(mkActor("h", "H", {}, { supports: { b: "B", c: "", d: "A" } }))), "A");

// Partenaires dans la prévision : même camp, 2 cases au plus, rang C ou plus, debout ; tous comptent
const hero = mkActor("h", "Héros", {}, { supports: { b: "B", c: "A", d: "C", e: "", f: "S" }, supportPts: { b: 10, e: 29 } });
const actors = {
  b: mkActor("b", "Bram", { sout_pro: 1 }, { supports: { h: "B" }, supportPts: { h: 10 } }), c: mkActor("c", "Cora", { sout_esq: 1 }, { supports: { h: "A" } }),
  d: mkActor("d", "Dain", { sout_crit: 2 }, { supports: { h: "C" } }), e: mkActor("e", "Eli", { sout_esq: 2 }, { supports: { h: "" }, supportPts: { h: 29 } }),
  f: mkActor("f", "Fen", { sout_esq: 2, pv: 0 }, { supports: { h: "S" } })
};
const tok = (id, actor, i, j, disposition = 1) => ({ id, name: actor.name, actor, document: { x: j * 100, y: i * 100, disposition, hidden: false, actorId: actor.id } });
const tH = tok("tH", hero, 5, 5);
const tX = tok("tX", mkActor("x", "Ennemi", { role: "ennemi" }, { supports: { h: "A" } }), 5, 4, -1);
const placeables = [tH,
  tok("tB", actors.b, 5, 6),      // 1 case, rang B
  tok("tC", actors.c, 5, 7),      // 2 cases, rang A
  tok("tD", actors.d, 5, 8),      // 3 cases : trop loin
  tok("tE", actors.e, 4, 5),      // relation sans rang
  tok("tF", actors.f, 6, 5),      // à 0 PV
  tX];
globalThis.canvas = { grid: { size: 100, getOffset: ({ x, y }) => ({ i: Math.floor(y / 100), j: Math.floor(x / 100) }) }, tokens: { placeables } };
const opts = S.supportOptions(tH);
assert.deepEqual(opts.map(o => [o.name, o.rank, o.distance]), [["Cora", "A", 2], ["Bram", "B", 1]]);
assert.equal(opts[0].text, "+6 Esq"); assert.equal(opts[1].text, "+2 Déf/Rés");
const sup = S.combatSupport(tH, [tX]);
assert.deepEqual(sup.bonus, { esq: 6, prec: 0, crit: 0, atq: 0, def: 2, res: 2 });
assert.equal(sup.names, "Cora (A), Bram (B)");
assert.equal(S.combatSupport(tX), null, "ennemi sans « Soutiens actifs »");

// Gains d'une action : +1 avec chaque allié lié à 2 cases (rang « possible » compris), pas avec les ennemis
const gains = S.actionGains(tH, [tX]);
assert.deepEqual(gains.map(x => x[1]).sort(), ["b", "c", "e"]);
assert.deepEqual(S.actionGains(tX), []);
globalThis.game = { actors: Object.assign(Object.values({ ...actors, h: hero }), { get: (id) => ({ ...actors, h: hero })[id], contents: Object.values({ ...actors, h: hero }) }), settings: { get: () => undefined } };
const { ops, applied } = S.supportGainOps([...gains, ["h", "b", 1]]);
assert.equal(applied.find(x => x.b.id === "b" || x.a.id === "b").points, 12);
assert.deepEqual(ops.filter(o => o.uuid === "Actor.e").map(o => o.data), [{ "flags.fe-tactique.supportPts.h": 30 }]);
assert.equal(S.supportGainOps([["h", "f", 1]]).ops.length, 0, "rang S : jauge pleine");
const frozen = mkActor("z", "Zed", {}, { supports: { h: "C" }, supportLock: { h: true } });
game.actors.push(frozen); const prevGet = game.actors.get; game.actors.get = (id) => id === "z" ? frozen : prevGet(id);
hero.flags["fe-tactique"].supports.z = "C";
assert.equal(S.supportGainOps([["h", "z", 1]]).ops.length, 0, "progression bloquée");

// Écriture des relations des deux côtés
const pops = S.pairOps(hero, actors.b, { rank: "A", points: 7, frozen: true });
assert.deepEqual(pops[0].data, { "flags.fe-tactique.supports.b": "A", "flags.fe-tactique.supportPts.b": 7, "flags.fe-tactique.supportLock.b": true });
assert.deepEqual(pops[1].data, { "flags.fe-tactique.supports.h": "A", "flags.fe-tactique.supportPts.h": 7, "flags.fe-tactique.supportLock.h": true });
assert.equal(S.pairOps(hero, actors.b, { rank: null })[0].data["flags.fe-tactique.supports.b"], null);
assert.deepEqual(E.readPartners({ flags: { "fe-tactique": { supports: { b: "a", c: null, d: "" } } } }), { b: "A", d: "" });
assert.deepEqual(E.readSupportPoints({ flags: { "fe-tactique": { supportPts: { b: 12, c: null } } } }), { b: 12 });

// Paires de l'armée (une fois chacune) et fin de chapitre
const pairs = S.armyPairs();
assert.ok(pairs.some(p => [p.a.id, p.b.id].sort().join() === "b,h" && p.points === 10));
assert.equal(pairs.filter(p => [p.a.id, p.b.id].includes("h") && [p.a.id, p.b.id].includes("b")).length, 1);
// Fin de chapitre : +5 aux paires déployées (plus de groupe de soutien depuis 0.16.1), montée d'un rang si la jauge est pleine (surplus reporté)
const all = { ...actors, h: hero, z: frozen };
for (const a of Object.values(all)) a.update = async (data) => {
  for (const [k, v] of Object.entries(data)) {
    const parts = k.split("."); let o = a;
    for (const p of parts.slice(0, -1)) o = (o[p] ??= {});
    o[parts.at(-1)] = v;
  }
};
globalThis.fromUuid = async (uuid) => all[uuid.split(".")[1]];
game.user = { isGM: true };
const html = await S.endOfChapterSupports([hero, actors.b, actors.e]);
assert.equal(E.readPartners(hero).e, "C"); // 29 + 5 = 34 → C, reste 4
assert.equal(E.readSupportPoints(hero).e, 4); assert.equal(E.readSupportPoints(actors.e).h, 4);
assert.equal(E.readSupportPoints(hero).b, 15); assert.equal(E.readPartners(hero).b, "B"); // 10 + 5, pas encore A
assert.equal(E.readSupportPoints(hero).c ?? 0, 0, "Cora n'était pas déployée");
assert.equal(E.readPartners(hero).z, "C", "progression bloquée");
assert.ok(html.includes("rang C") && html.includes("conversation"));
console.log("supports ok");
