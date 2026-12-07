import assert from "node:assert/strict";
import fs from "node:fs";
const M = new URL("../scripts/", import.meta.url).href;
const P = await import(M + "progression.js");
let r = P.computeLevelUp(1, { pv: [6, 2], for: [6], mag: [1], def: [2], res: [3], tech: [4, 6], vit: [5] });
assert.equal(r.gains.pv, 2); assert.equal(r.gains.for, 1); assert.equal(r.sixes, 3); assert.equal(r.pm, 0);
r = P.computeLevelUp(4, { pv: [1], for: [1], mag: [1], def: [1], res: [1], tech: [1], vit: [1] });
assert.equal(r.newLevel, 5); assert.equal(r.pm, 2 + 5);
const props = P.unitPropsFromClass("Écuyer", { role: "principal" });
assert.equal(props.des_for, 2); assert.equal(props.des_vit, 2); assert.equal(props.base_mvt, 6); assert.equal(props.profil, undefined); // 0.32.0 : déplacement déduit des mots-clés
const T = await import(M + "csb-templates.js");
const pack = T.buildTemplates();
const keys = [];
const walk = (c, path) => {
  if (!c || typeof c !== "object") return;
  if (c.type && c.key !== undefined) {
    if (c.key !== "") { assert.match(c.key, /^[A-Za-z0-9_]+$/, `clé invalide ${c.key}`); keys.push(c.key); }
  }
  for (const k of ["contents", "rowLayout"]) if (Array.isArray(c[k])) c[k].forEach(x => walk(x, path + "/" + c.key));
};
for (const tpl of [...pack.actors, ...pack.items]) {
  keys.length = 0;
  walk(tpl.data.header, tpl.name); walk(tpl.data.body, tpl.name);
  const dup = keys.filter((k, i) => keys.indexOf(k) !== i);
  assert.deepEqual(dup, [], `doublons dans ${tpl.name}: ${dup}`);
  console.log(tpl.name, keys.length, "composants à clé");
}
fs.writeFileSync(new URL("../data/fe-tactique-csb-templates.json", import.meta.url), JSON.stringify(pack, null, "\t"));
console.log("misc OK");

// Expérience (règle du 29/11/2026)
const X = await import(M + "experience.js");
assert.equal(X.combatExp(0, false), 10); assert.equal(X.combatExp(3, false), 13); assert.equal(X.combatExp(-15, false), 1); assert.equal(X.combatExp(15, false), 20);
assert.equal(X.combatExp(0, true), 20); assert.equal(X.combatExp(5, true), 30); assert.equal(X.combatExp(-10, true), 5); assert.equal(X.combatExp(20, true), 40);
assert.equal(X.staffExp(0), 15); assert.equal(X.staffExp(-20), 5); assert.equal(X.staffExp(20), 25);
assert.equal(X.poolForArmy(12), 360); assert.equal(X.poolForArmy(30), 900);
assert.deepEqual([4, 5, 6, 7, 8, 9, 10, 11, 12, 20].map(l => X.poolPrice(l, 5)), [1, 2, 2, 4, 4, 8, 8, 16, 16, 16]);
assert.equal(X.poolCost(4, 50, 50, 5), 50);            // niveau 4 sous la moyenne 5 : prix 1
assert.equal(X.poolCost(4, 50, 100, 5), 50 + 50 * 2);  // passe au niveau 5 : prix 2
assert.equal(X.maxAffordable(4, 50, 150, 5), 100);
console.log("expérience OK");

// Animation de montée de niveau
const LA = await import(M + "levelup-anim.js");
assert.equal(LA.gaugeMax("pv", 26), 60); assert.equal(LA.gaugeMax("for", 13), 30); assert.equal(LA.gaugeMax("for", 29), 40);
assert.equal(LA.levelUpReady(90, 100), true); assert.equal(LA.levelUpReady(100, 120), false); assert.equal(LA.levelUpReady(230, 130, true), true); assert.equal(LA.levelUpReady(150, 50, true), false);
{
  const dice = { pv: [6, 2, 4], for: [3, 6, 1, 5, 6], mag: [4], def: [2, 5, 3, 1], res: [6, 3], tech: [5, 2, 4], vit: [1, 6, 3, 2, 5] };
  const res = P.computeLevelUp(24, dice);
  const d = LA.levelAnimData({ name: "Maëlle", className: "Élite", level: 24, before: { pv: 52, for: 27, mag: 6, def: 22, res: 12, tech: 19, vit: 25 }, res, dice, img: "a.webp" });
  assert.equal(d.diceCount, 23); assert.equal(d.sixes, 5); assert.equal(d.to, 25); assert.equal(d.pm, 5);
  assert.equal(d.rows[0].gain, 2); assert.equal(d.rows[1].gain, 2); assert.equal(d.points, 6);
  const tl = LA.diceTimeline(d.rows);
  assert.equal(tl.dice.flat().length, 23); assert.ok(tl.end < 5);
  assert.match(LA.stageHTML(d, { final: true }), /▲ \+2/);
}
assert.ok(Math.abs(LA.rollStart(2.26) - 2.41) < 1e-9); assert.equal(LA.rollStart(0), 1.8); assert.equal(LA.rollStart(undefined), 1.8);
console.log("animation OK");
{
  const C = await import(M + "config.js");
  const tok = { texture: { src: "tokens/eirika-token.webp" } };
  assert.equal(C.unitPortrait({ img: "portraits/eirika.webp" }, tok), "portraits/eirika.webp");
  assert.equal(C.unitPortrait({ img: "icons/svg/mystery-man.svg" }, tok), "tokens/eirika-token.webp");
  assert.equal(C.unitPortrait({ img: "" }, tok), "tokens/eirika-token.webp");
  assert.equal(C.unitPortrait({ img: "", prototypeToken: tok }, null), "tokens/eirika-token.webp");
  assert.equal(C.unitPortrait({ img: "icons/svg/mystery-man.svg" }, { texture: { src: "icons/svg/mystery-man.svg" } }), "icons/svg/mystery-man.svg");
  console.log("portrait OK");
}
