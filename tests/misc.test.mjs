import assert from "node:assert/strict";
import fs from "node:fs";
const M = new URL("../scripts/", import.meta.url).href;
const P = await import(M + "progression.js");
let r = P.computeLevelUp(1, { pv: [6, 2], for: [6], mag: [1], def: [2], res: [3], tech: [4, 6], vit: [5] });
assert.equal(r.gains.pv, 2); assert.equal(r.gains.for, 1); assert.equal(r.sixes, 3); assert.equal(r.pm, 0);
r = P.computeLevelUp(4, { pv: [1], for: [1], mag: [1], def: [1], res: [1], tech: [1], vit: [1] });
assert.equal(r.newLevel, 5); assert.equal(r.pm, 2 + 5);
const props = P.unitPropsFromClass("Écuyer", { role: "principal" });
assert.equal(props.des_for, 2); assert.equal(props.des_vit, 2); assert.equal(props.base_mvt, 6); assert.equal(props.profil, "monte");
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
