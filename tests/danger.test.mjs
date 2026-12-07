import assert from "node:assert/strict";
globalThis.Hooks = { on() {}, once() {} };
globalThis.foundry = { utils: {} };
globalThis.CONST = { TOKEN_DISPOSITIONS: { FRIENDLY: 1, HOSTILE: -1, NEUTRAL: 0 }, TOKEN_DISPLAY_MODES: { NONE: 0, CONTROL: 10, OWNER_HOVER: 20, HOVER: 30, OWNER: 40, ALWAYS: 50 } };
const D = await import("../scripts/danger.js");
const R = await import("../scripts/range.js");

// Portées : sceptre, arme cassée et doublons exclus
const ws = [
  { cat: "arme", porMin: 1, porMax: 1 }, { cat: "arme", porMin: 1, porMax: 1 },
  { cat: "arme", porMin: 2, porMax: 2, broken: true }, { cat: "sceptre", porMin: 1, porMax: 1 },
  { cat: "tome", porMin: 1, porMax: 2 }
];
const ranges = D.threatRanges(ws, (w) => [w.porMin, w.porMax], (w) => w.broken ? "arme cassée" : null);
assert.deepEqual(ranges, [[1, 1], [1, 2]]);
assert.deepEqual(D.threatRanges([{ cat: "sceptre", porMin: 1, porMax: 1 }], (w) => [w.porMin, w.porMax]), []);

// Ennemi en (2,2), Mvt 1, épée : cases de déplacement + 1 autour
const cost = () => 1;
const moves = R.reachableCells({ rows: 5, cols: 5, start: { i: 2, j: 2 }, mvt: 1, cost });
const sword = D.threatCells({ rows: 5, cols: 5, moves, ranges: [[1, 1]], start: { i: 2, j: 2 } });
assert.ok(sword.has("2,2") && sword.has("2,3") && sword.has("2,4") && sword.has("1,3"));
assert.ok(!sword.has("0,0") && !sword.has("4,4"));
assert.equal(sword.size, 13); // losange de rayon 2
// Arc (2) immobile : anneau à distance 2, pas la case voisine
const still = R.reachableCells({ rows: 5, cols: 5, start: { i: 2, j: 2 }, mvt: D.dangerMovement("immobile", 5) ?? 0, cost });
const bow = D.threatCells({ rows: 5, cols: 5, moves: still, ranges: [[2, 2]], start: { i: 2, j: 2 } });
assert.ok(bow.has("0,2") && bow.has("1,1") && !bow.has("2,3") && !bow.has("2,2"));
assert.equal(D.dangerMovement("fonce", 5), 5);
// Case occupée par un autre ennemi : on ne s'y arrête pas
const occ = D.threatCells({ rows: 5, cols: 5, moves, ranges: [[1, 1]], start: { i: 2, j: 2 }, occupied: (i, j) => i === 2 && j === 3 });
assert.ok(!occ.has("2,4"));
assert.ok(D.threatCells({ rows: 5, cols: 5, moves, ranges: [], start: { i: 2, j: 2 } }).size === 0);
console.log("danger OK");

// Barre de PV au survol pour tous
globalThis.game = { settings: { get: () => false } };
const S = await import("../scripts/setup.js");
const M = CONST.TOKEN_DISPLAY_MODES;
assert.deepEqual(S.barsHoverUpdate({ displayBars: M.OWNER_HOVER, bar1: { attribute: "attributeBar.pv" } }), { displayBars: M.HOVER });
assert.deepEqual(S.barsHoverUpdate({ displayBars: M.NONE, bar1: { attribute: null } }), { displayBars: M.HOVER, "bar1.attribute": "attributeBar.pv" });
assert.equal(S.barsHoverUpdate({ displayBars: M.HOVER, bar1: { attribute: "attributeBar.pv" } }), null);
assert.equal(S.barsHoverUpdate({ displayBars: M.ALWAYS, bar1: { attribute: "attributeBar.pv" } }), null);
assert.equal(S.tokenBars().displayBars, M.HOVER);
console.log("barres OK");
