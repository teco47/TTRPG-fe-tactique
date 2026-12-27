/**
 * FE Tactique – traits des classes d'élite sur le plateau (0.20.0).
 * Auras et bonus de situation (prévision), suites de combat, effets de début et de fin de phase, capacités du menu d'action, Guet.
 * Les traits qui ne dépendent que des deux combattants sont dans engine.js ; les invocations sont créées par spectre.js.
 */
import { MODULE_ID, TRAIT_RULES, ANIMA_LINES, ELEMENTAIRES, STATUS, WEAPON_TYPES, isUnitActor, propPath } from "./config.js";
import { readUnit, effectiveStats, equippedWeapon, hasTrait, hasKeyword, gridDistance, weaponRange, weaponRestriction, isMovable, tokenMax, HEAL_EFFECTS } from "./engine.js";
import { tokenOffset, terrainAtPoint, terrainUnderToken, moveCost } from "./terrain.js";
import { applyOperations, activeGM } from "./socket.js";
import { timedEffectData } from "./status.js";
import { decayingOp } from "./degressif.js";
import { battleState } from "./battle-hud.js";
import { isCarried } from "./transport.js";
import { phaseOf, movedFromStart, damageUnit, healAmount, pushCell, turnKey, unitsWithin, tokenCamp } from "./traits.js";
import { invocationsOf, spectreFlag, freeAdjacentCells } from "./spectre.js";

const esc = (s) => foundry.utils.escapeHTML ? foundry.utils.escapeHTML(String(s ?? "")) : String(s ?? "");
const R = TRAIT_RULES;
const otherCamp = (c) => (c === "ennemis" ? "joueurs" : "ennemis");
const unitOf = (t) => readUnit(t.actor, { token: t.document });
const sameCamp = (a, b) => tokenCamp(a) === tokenCamp(b);
const isFoe = (a, b) => !sameCamp(a, b) && tokenCamp(a) !== "neutres" && tokenCamp(b) !== "neutres";
const isDecor = (u) => hasKeyword(u, "decor");
/** Alliés et ennemis à n cases ou moins (debout, hors Décor). */
const alliesIn = (t, n) => unitsWithin(t, n).filter(x => sameCamp(x, t) && !isDecor(unitOf(x)));
const foesIn = (t, n) => unitsWithin(t, n).filter(x => isFoe(x, t) && !isDecor(unitOf(x)));
const setFlag = (doc, data) => ({ op: "update", uuid: doc.uuid, data: Object.fromEntries(Object.entries(data).map(([k, v]) => [`flags.${MODULE_ID}.${k}`, v])) });
const actedOp = (token) => setFlag(token.document, { acted: true });
const say = (token, title, html) => ChatMessage.create({ speaker: ChatMessage.getSpeaker({ token: token.document }), content: `<div class="fe-chat">${title ? `<h3>${esc(title)}</h3>` : ""}<p>${html}</p></div>` });

/* ================================================================== */
/*  Partie pure (testable hors Foundry)                                */
/* ================================================================== */

/** Départ en trombe : +15 Précision et Esquive au tour 1, puis 3 de moins par tour. */
export const trombeBonus = (turn) => Math.max(0, R.trombe.bonus - R.trombe.perte * (Math.max(1, Number(turn) || 1) - 1));
/** Tir au galop : +1 Puissance par tranche de 2 cases, jusqu'à +4. */
export const galopBonus = (cells) => Math.min(R.tirAuGalop.max, Math.floor(Math.max(0, Number(cells) || 0) / R.tirAuGalop.par));
/** Étendard : effet pour x alliés (PV du Drapeau sacré, Mouvement du Drapeau de la fougue). */
export const etendardBonus = (kind, x) => (kind === "sacre" ? x : kind === "fougue" ? Math.floor(x / 3) : 0);
export const ETENDARDS = { sacre: "Drapeau sacré", fougue: "Drapeau de la fougue" };
export const POSTURES = { vent: "Lame venteuse (+10 Esq)", foudre: "Lame foudroyante (+10 Crit)" };

/** Élément d'un tome d'Anima (feu, vent, foudre), ou null. */
export function animaElement(name) {
  return Object.entries(ANIMA_LINES).find(([, names]) => names.includes(name))?.[0] ?? null;
}

/** Élémentaire que donne un terrain. */
export function elementaireOf(terrain) {
  return Object.keys(ELEMENTAIRES).find(k => ELEMENTAIRES[k].terrains.includes(terrain)) ?? "sylphe";
}

/** Case opposée à from par rapport à around (positions en pixels). */
export const oppositeCell = (from, around) => ({ x: 2 * Number(around.x) - Number(from.x), y: 2 * Number(around.y) - Number(from.y) });

/** Case consacrée ? zones : [{ i, j }] centres ; distance de Manhattan. */
export const consecrated = (zones, cell) => (zones ?? []).some(z => Math.abs(z.i - cell.i) + Math.abs(z.j - cell.j) <= R.sanctuaire.portee);

/** Zones restantes après la fin d'une phase du camp endingCamp (3 tours de l'unité qui a consacré). */
export function decaySanctuaries(zones, startingCamp) {
  return (zones ?? []).map(z => (z.camp === startingCamp ? { ...z, tours: z.tours - 1 } : z)).filter(z => z.tours > 0);
}

/* ================================================================== */
/*  Plateau                                                            */
/* ================================================================== */

const sanctuaries = (scene = canvas?.scene) => scene?.flags?.[MODULE_ID]?.sanctuaires ?? [];
export const onSanctuary = (token) => consecrated(sanctuaries(), tokenOffset(token));

/** Case libre où cette unité peut se tenir : dans la carte, sans jeton, terrain franchissable. */
function cellOpen(cell, token, unit = unitOf(token)) {
  const size = canvas.grid.size;
  const W = canvas.dimensions?.sceneRect ?? canvas.dimensions?.rect;
  if (W && !(cell.x >= W.x && cell.y >= W.y && cell.x < W.x + W.width && cell.y < W.y + W.height)) return false;
  if (canvas.tokens.placeables.some(t => t !== token && !t.document.hidden && t.document.x === cell.x && t.document.y === cell.y)) return false;
  return moveCost(terrainAtPoint({ x: cell.x + size / 2, y: cell.y + size / 2 }), unit.profil, { couts: unit.couts }) !== null;
}

/**
 * Bonus de situation des élites pour cette unité face à foeToken : auras des alliés et des ennemis, position, tour, Sanctuaire.
 * opts : { distance, weapon, initie }. Renvoie { s, notes, joug } ; joug : l'unité ne reçoit aucun soutien.
 */
export function eliteSituational(unit, token, foeToken, { distance = 1, weapon = null, initie = false } = {}) {
  const s = {}, notes = [];
  const add = (name, b) => { for (const [k, v] of Object.entries(b)) s[k] = (s[k] ?? 0) + v; notes.push(name); };
  const armed = !!weapon && weapon.cat !== "sceptre";
  let joug = false;
  const near = unitsWithin(token, 3).map(t => ({ t, u: unitOf(t), d: gridDistance(tokenOffset(token), tokenOffset(t)) }));
  const allies = near.filter(x => sameCamp(x.t, token)), foes = near.filter(x => isFoe(x.t, token) && !isDecor(x.u));
  if (["pied", "lourd"].includes(unit.profil) && allies.some(x => x.d === 1 && hasTrait(x.u, "Rempart monté"))) add("Rempart monté", R.rempart);
  if (allies.some(x => x.d <= R.inspiration.portee && hasTrait(x.u, "Inspiration"))) add("Inspiration", { atq: R.inspiration.atq, def: R.inspiration.def, res: R.inspiration.res });
  if (foes.some(x => x.d === 1 && hasTrait(x.u, "Joug"))) { add("Joug (−10 Esq, pas de soutien)", R.joug); joug = true; }
  if (foes.some(x => x.d <= R.intimidation.portee && hasTrait(x.u, "Intimidation"))) add("Intimidation", { prec: R.intimidation.prec, crit: R.intimidation.crit });
  // Fumées noires : attaques à distance contre un Belliciste au tome, ou contre un de ses alliés adjacents
  if (foeToken && distance >= 2) {
    const smoky = (t) => { const u = unitOf(t); return hasTrait(u, "Fumées noires") && equippedWeapon(u)?.cat === "tome"; };
    if (smoky(foeToken) || unitsWithin(foeToken, 1).some(t => sameCamp(t, foeToken) && smoky(t))) add("Fumées noires", R.fumees);
  }
  if (hasTrait(unit, "Vouivre hargneuse") && foes.filter(x => x.d === 1).length >= R.hargne.ennemis) add("Vouivre hargneuse", { atq: R.hargne.atq, prec: R.hargne.prec, crit: R.hargne.crit });
  if (hasTrait(unit, "Départ en trombe")) {
    const b = trombeBonus(battleState(canvas.scene).turn);
    if (b) add(`Départ en trombe (+${b})`, { prec: b, esq: b });
  }
  if (initie && weapon?.type === "arc" && hasTrait(unit, "Tir au galop")) {
    const b = galopBonus(movedFromStart(token));
    if (b) add(`Tir au galop (+${b} Pui)`, { atq: b });
  }
  if (foeToken && armed && hasTrait(unit, "Prise en tenaille")) {
    const a = token.document, d = foeToken.document;
    const cell = distance === 1 ? oppositeCell(a, d) : null;
    if (cell && allies.concat(unitsWithin(foeToken, 1).map(t => ({ t }))).some(x => x.t !== token && sameCamp(x.t, token) && x.t.document.x === cell.x && x.t.document.y === cell.y)) add("Prise en tenaille", R.tenaille);
  }
  if (foeToken && armed && hasTrait(unit, "Proie isolée") && !alliesIn(foeToken, 1).length) add("Proie isolée", R.proie);
  if (onSanctuary(token)) add("Sanctuaire (+3 Rés)", { res: R.sanctuaire.res });
  return { s, notes, joug };
}

/** Invocations adjacentes qui peuvent prendre les coups (Bouclier d'âmes). */
export function shieldOptions(token) {
  if (!token?.actor || !hasTrait(unitOf(token), "Bouclier d'âmes")) return [];
  const mine = new Set(invocationsOf(token.actor).map(a => a.id));
  return unitsWithin(token, 1).filter(t => mine.has(t.actor.id) && !isDecor(unitOf(t)));
}

/** Données du bouclier pour resolveCombat : l'invocation encaisse avec sa propre défense. */
export function shieldData(token) {
  const u = unitOf(token), st = effectiveStats(u);
  return { name: token.name, tokenId: token.id, hp: u.hp, def: st.def, res: st.res };
}

/* ================================================================== */
/*  Opérations communes                                                */
/* ================================================================== */

/** Soigne un jeton (rien s'il est sous interdiction de soin). */
export async function healToken(token, amount, why, lines) {
  const u = unitOf(token);
  if (u.noHeal) { lines.push(`${esc(token.name)} ne peut pas récupérer de PV.`); return 0; }
  const gain = healAmount(u.hp, effectiveStats(u).pvMax, amount);
  if (!gain) return 0;
  await applyOperations([{ op: "update", uuid: token.actor.uuid, data: { [propPath("pv")]: u.hp + gain } }]);
  lines.push(`${esc(token.name)} récupère ${gain} PV (${esc(why)}).`);
  return gain;
}

/** Malus de Mouvement à durée fixe : ils ne se cumulent pas, on garde le plus fort. */
export function moveMalusOps(actor, value, name, expireCamp) {
  const old = [...(actor.effects ?? [])].filter(e => e.flags?.[MODULE_ID]?.origin === "malus-mvt");
  if (old.some(e => Number(e.flags[MODULE_ID].bonus?.mvt) < value)) return [];
  return [
    ...old.map(e => ({ op: "deleteEffect", uuid: e.uuid })),
    { op: "createEffect", uuid: actor.uuid, data: timedEffectData({ kind: "malus", name, bonus: { mvt: value }, expireCamp, phases: 1, origin: "malus-mvt" }) }
  ];
}

const replaceOps = (actor, origin, data) => [
  ...[...(actor.effects ?? [])].filter(e => e.flags?.[MODULE_ID]?.origin === origin).map(e => ({ op: "deleteEffect", uuid: e.uuid })),
  { op: "createEffect", uuid: actor.uuid, data }
];

/** Choix d'un allié blessé à portée : null si personne, sans question s'il n'y en a qu'un. */
async function pickWounded(token, n, title) {
  const list = [...alliesIn(token, n)].filter(t => { const u = unitOf(t); return u.hp < effectiveStats(u).pvMax && !u.noHeal; });
  if (list.length < 2) return list[0] ?? null;
  const id = await foundry.applications.api.DialogV2.wait({
    window: { title },
    content: `<p>Quel allié récupère les PV ?</p><select name="t">${list.map(t => { const u = unitOf(t); return `<option value="${t.id}">${esc(t.name)} (${u.hp}/${effectiveStats(u).pvMax} PV)</option>`; }).join("")}</select>`,
    buttons: [{ action: "ok", label: "Soigner", default: true, callback: (e, b) => b.form.elements.t.value }], rejectClose: false
  }).catch(() => null);
  return list.find(t => t.id === id) ?? list[0];
}

/* ================================================================== */
/*  Après un combat                                                    */
/* ================================================================== */

/**
 * Suites de combat des élites. Les PV du combat sont déjà enregistrés. Renvoie les lignes du message.
 */
export async function eliteAfterCombat(tok, f, result) {
  const lines = [], st = result.state;
  for (const k of ["A", "D"]) {
    const o = k === "A" ? "D" : "A";
    const me = tok[k], foe = tok[o], unit = f[k].unit, w = f[k].weapon, S = st[k];
    if (!me?.actor) continue;
    const ops = [], name = esc(unit.name), foeName = esc(f[o].unit.name);
    const struck = result.log.some(e => e.who === k), alive = S.hp > 0;
    const foeUp = st[o].hp > 0 && !!foe?.actor && !isDecor(f[o].unit);
    const untilMine = otherCamp(phaseOf(me)); // jusqu'au début de la prochaine phase de l'unité
    if (S.dulled && foeUp) { ops.push(decayingOp(foe.actor, R.emousser, "Émousser")); lines.push(`Émousser : ${foeName} a −3 For (dégressif).`); }
    if (S.entretien) lines.push(`Entretien de ${name}, jet ${S.entretien} : son arme récupère 1 de durabilité.`);
    if (S.foi) {
      ops.push(setFlag(me.actor, { foi: true }));
      for (const a of alliesIn(me, 1)) await healToken(a, R.foi.pv, `Foi inébranlable de ${unit.name}`, lines);
    }
    if (S.danse) lines.push(`Danse mortelle : ${name} survit à ${S.hp} PV et déchaîne sa Fureur.`);
    if (alive && result.fallen[o] && hasTrait(unit, "Dévoreur")) await healToken(me, R.devoreur.pv, "Dévoreur", lines);
    if (foeUp && S.hits > 0 && w?.cat === "tome" && hasTrait(unit, "Sceau magique")) { ops.push(decayingOp(foe.actor, R.sceauMagique, "Sceau magique")); lines.push(`Sceau magique : ${foeName} a −4 Mag (dégressif).`); }
    if (foeUp && S.hits > 0 && w?.type === "arc" && hasTrait(unit, "Harcèlement")) {
      ops.push(...moveMalusOps(foe.actor, R.harcelement.mvt, "Harcèlement (−2 Mvt)", untilMine));
      lines.push(`Harcèlement : ${foeName} a −2 Mouvement jusqu'au début de la prochaine phase de ${name}.`);
    }
    if (alive && struck && w?.type === "epee" && hasTrait(unit, "Tranche magie")) {
      const list = foesIn(me, 1);
      for (const t of list) ops.push(decayingOp(t.actor, R.trancheMagie, "Tranche magie"));
      if (list.length) lines.push(`Tranche magie : ${list.map(t => esc(t.name)).join(", ")} ${list.length > 1 ? "ont" : "a"} −2 Rés (dégressif).`);
    }
    if (alive && struck && w?.type === "anima" && hasTrait(unit, "Infusion")) {
      const element = animaElement(w.name);
      if (element) {
        const own = battleState(canvas.scene).phase === phaseOf(me);
        ops.push(setFlag(me.actor, { infusion: { element, phases: own ? 2 : 1 } }));
        lines.push(`Infusion : les épées de ${name} gardent l'élément ${{ feu: "Feu (+3 Puissance)", vent: "Vent (+10 Esquive)", foudre: "Foudre (+10 Critique)" }[element]} jusqu'à la fin de sa prochaine phase.`);
      }
    }
    // Leçon d'arme : le bonus ne vaut que pour un combat
    for (const e of me.actor.effects ?? []) if (e.flags?.[MODULE_ID]?.origin === "lecon") ops.push({ op: "deleteEffect", uuid: e.uuid });
    await applyOperations(ops);
  }

  const { A, D } = tok, u = f.A.unit, w = f.A.weapon, art = st.A.artUsed ? f.A.art : null;
  if (!A?.actor || !D?.actor) return lines;
  const ops = [], nameA = esc(u.name), nameD = esc(f.D.unit.name), untilA = otherCamp(phaseOf(A)), alive = st.A.hp > 0;
  const targetUp = st.D.hp > 0 && !isDecor(f.D.unit);
  if (targetUp && hasTrait(u, "Coup bas")) await damageUnit(D, R.coupBas.pv, `Coup bas de ${u.name}`, lines, { lethal: false });
  if (hasTrait(u, "Coup sauvage")) for (const t of unitsWithin(D, R.coupSauvage.portee).filter(t => isFoe(t, A))) await damageUnit(t, R.coupSauvage.pv, `Coup sauvage de ${u.name}`, lines, { lethal: false });
  if (art?.eclat) for (const t of unitsWithin(D, 1).filter(t => isFoe(t, A))) await damageUnit(t, art.eclat, art.name, lines);
  if (art?.embroche && st.A.artDmg > 0) {
    const cell = oppositeCell(A.document, D.document);
    const behind = unitsWithin(D, 1).find(t => isFoe(t, A) && t.document.x === cell.x && t.document.y === cell.y);
    if (behind) await damageUnit(behind, Math.floor(st.A.artDmg / 2), art.name, lines);
  }
  if (art?.corne && st.A.artDmg > 1) {
    const ally = await pickWounded(A, R.corne.portee, art.name);
    if (ally) await healToken(ally, Math.floor(st.A.artDmg / 2), art.name, lines);
  }
  if (art?.antiSoin && st.A.artHit && targetUp) {
    const data = timedEffectData({ kind: "malus", name: "Excommunication (plus de soin)", bonus: {}, expireCamp: untilA, phases: 1, origin: "excommunication" });
    data.flags[MODULE_ID].noHeal = true;
    ops.push(...replaceOps(D.actor, "excommunication", data));
    lines.push(`Excommunication : ${nameD} ne peut plus récupérer de PV jusqu'au début de la prochaine phase de ${nameA}.`);
  }
  if (art?.enlevement && st.A.artHit && targetUp) {
    const blocked = !isMovable(f.D.unit) || hasKeyword(f.D.unit, "blinde") || hasKeyword(f.D.unit, "geant") || Number(D.document.width ?? 1) >= 2;
    lines.push(blocked ? `Enlèvement : ${nameD} ne peut pas être emporté.` : `Enlèvement : ${nameA} se déplace de ${R.enlevement.cases} cases au plus et repose ${nameD} sur une case adjacente à lui où il peut se tenir. Pas de Canto ensuite.`);
  }
  if (alive && w?.cat === "tome" && hasTrait(u, "Trois écoles")) {
    if (w.type === "lumiere") { const ally = await pickWounded(A, R.troisEcoles.portee, "Trois écoles"); if (ally) await healToken(ally, R.troisEcoles.pv, "Trois écoles", lines); }
    if (w.type === "anima") { ops.push(decayingOp(A.actor, { esq: R.troisEcoles.esq }, "Trois écoles")); lines.push(`Trois écoles : ${nameA} a +10 Esq (dégressif).`); }
    if (w.type === "tenebres" && targetUp) { ops.push(decayingOp(D.actor, { res: R.troisEcoles.res }, "Trois écoles")); lines.push(`Trois écoles : ${nameD} a −3 Rés (dégressif).`); }
  }
  // Dernière attaque de l'unité (Rotation, Croc et lance) et dernière magie (Alternance)
  if (w) ops.push(setFlag(A.actor, WEAPON_TYPES[w.type]?.magic ? { derniereArme: w.type, derniereMagie: w.type } : { derniereArme: w.type }));
  if (alive && result.fallen.D && !u.confused && hasTrait(u, "Carnage") && st.A.jetons.fureur >= R.carnage.jetons
    && battleState(canvas.scene).phase === phaseOf(A) && A.document.getFlag(MODULE_ID, "carnage") !== turnKey()) {
    lines.push(traitButton("carnage", A, "fa-fire", `Carnage (${R.carnage.jetons} Fureur) : ${u.name} peut attaquer encore une fois`));
  }
  await applyOperations(ops);
  return lines;
}

const traitButton = (kind, token, icon, label, data = {}) => `<button type="button" class="fe-trait-btn" data-kind="${kind}" data-actor="${esc(token.actor.uuid)}" data-token="${esc(token.document.uuid)}"${Object.entries(data).map(([k, v]) => ` data-${k}="${esc(v)}"`).join("")}><i class="fas ${icon}"></i> ${esc(label)}</button>`;

/* ================================================================== */
/*  Phases                                                             */
/* ================================================================== */

/** Fin de la phase d'une unité : bouton Bastion, durée de l'Infusion. */
export async function eliteEndPhase(token, u, lines) {
  if (hasTrait(u, "Bastion") && !u.confused && u.jetons.bouclier >= R.bastion.jetons) lines.push(traitButton("bastion", token, "fa-shield-halved", `Bastion (${R.bastion.jetons} Bouclier) : ${u.name}, +5 Déf et +5 Rés`, { camp: otherCamp(phaseOf(token)) }));
  const inf = token.actor.flags?.[MODULE_ID]?.infusion;
  if (inf?.element) {
    const left = Number(inf.phases ?? 1) - 1;
    await token.actor.update({ [`flags.${MODULE_ID}.infusion`]: left > 0 ? { element: inf.element, phases: left } : null });
    if (left <= 0) lines.push(`${esc(token.name)} : l'Infusion se dissipe.`);
  }
}

/** Drapeau planté de ce Héraut, ou null. */
export function plantedFlag(actor) {
  const a = invocationsOf(actor, "drapeau")[0];
  return a ? canvas.tokens.placeables.find(t => t.actor?.id === a.id) ?? null : null;
}

/** Début de la phase d'une unité : Renouveau, Amaterasu, Étendard, posture, Sanctuaire. */
export async function eliteStartPhase(token, u, lines) {
  const actor = token.actor;
  if (isDecor(u)) return;
  if (hasTrait(u, "Renouveau")) await healToken(token, R.renouveau.pv, "Renouveau", lines);
  if (hasTrait(u, "Amaterasu")) for (const a of alliesIn(token, R.amaterasu.portee)) await healToken(a, R.amaterasu.pv, `Amaterasu de ${token.name}`, lines);
  if (hasTrait(u, "Étendard") && ETENDARDS[u.etendard]) {
    const src = plantedFlag(actor) ?? token;
    const list = alliesIn(src, hasTrait(u, "Étendard imposant") ? R.etendard.imposant : R.etendard.portee).filter(t => t !== src);
    if (src === token) list.push(token);
    const x = list.length, b = etendardBonus(u.etendard, x);
    if (u.etendard === "sacre") for (const t of list) await healToken(t, b, `Drapeau sacré de ${token.name}`, lines);
    else if (b > 0) {
      for (const t of list) await applyOperations(replaceOps(t.actor, "etendard", timedEffectData({ kind: "bonus", name: `Drapeau de la fougue (+${b} Mvt)`, bonus: { mvt: b }, expireCamp: phaseOf(token), phases: 1, origin: "etendard" })));
      lines.push(`Drapeau de la fougue : ${list.map(t => esc(t.name)).join(", ")} ${x > 1 ? "gagnent" : "gagne"} +${b} Mouvement pour la phase.`);
    }
  }
  if (hasTrait(u, "Postures") && !u.confused) lines.push(`${esc(token.name)} choisit sa posture : ${Object.entries(POSTURES).map(([k, l]) => traitButton("posture", token, "fa-wind", l, { value: k })).join(" ")}`);
  if (onSanctuary(token)) {
    if (hasKeyword(u, "mort-vivant")) await damageUnit(token, R.sanctuaire.pv, "Sanctuaire", lines, { lethal: false });
    else await healToken(token, R.sanctuaire.pv, "Sanctuaire", lines);
  }
}

/** Changement de phase (MJ) : durée des cases consacrées. Appelé après les soins du début de phase. */
export async function sanctuaryPhase(starting, lines) {
  const zones = sanctuaries();
  if (!zones.length) return;
  const next = decaySanctuaries(zones, starting);
  await canvas.scene.setFlag(MODULE_ID, "sanctuaires", next);
  if (next.length < zones.length) lines.push("Un Sanctuaire se dissipe.");
}

/* ================================================================== */
/*  Menu d'action                                                      */
/* ================================================================== */

const once = (token, key) => token.document.getFlag(MODULE_ID, key) !== turnKey();
const unmoved = (token) => movedFromStart(token) === 0;
const item = (t, note = "") => ({ id: t.id, label: t.name, note });
const hp = (t) => { const u = unitOf(t); return `${u.hp}/${effectiveStats(u).pvMax} PV`; };
const DIRS = [["nord", 0, -1], ["sud", 0, 1], ["ouest", -1, 0], ["est", 1, 0]];

/** Case d'arrivée d'une unité repoussée de n cases (s'arrête avant l'obstacle), ou null si elle ne bouge pas. */
export function pushedTo(from, target, n) {
  const size = canvas.grid.size, u = unitOf(target);
  let pos = null, a = { x: from.document.x, y: from.document.y }, b = { x: target.document.x, y: target.document.y };
  for (let i = 0; i < n; i++) {
    const cell = pushCell(a, b, size);
    if (!cell || !cellOpen(cell, target, u)) break;
    pos = cell; a = b; b = cell;
  }
  return pos;
}

/** Cases de Pas d'ombre : libres et adjacentes à une unité à 6 cases ou moins. */
function shadowCells(token) {
  const size = canvas.grid.size, u = unitOf(token), out = new Map();
  for (const t of unitsWithin(token, R.pasDOmbre.portee)) for (const [dir, dx, dy] of DIRS) {
    const c = { x: t.document.x + dx * size, y: t.document.y + dy * size };
    const id = `${c.x}:${c.y}`;
    if (out.has(id) || (c.x === token.document.x && c.y === token.document.y) || !cellOpen(c, token, u)) continue;
    out.set(id, { id, label: `${t.name}, ${dir === "ouest" || dir === "est" ? "à l'" : "au "}${dir}`, note: "" });
  }
  return [...out.values()];
}

/** Sceptre de soin à consacrer : le plus solide. */
const healStaff = (u) => u.weapons.filter(w => w.cat === "sceptre" && HEAL_EFFECTS.includes(w.effetCle) && !w.broken && !weaponRestriction(u, w)).sort((a, b) => b.dur - a.dur)[0] ?? null;

/**
 * Capacités spéciales des élites (et Sceau occulte) que l'unité peut lancer maintenant.
 * Chaque entrée : { id, label, icon, list? (cibles ou choix) }. Aucune en Folie.
 */
export function eliteEntries(token, u) {
  if (u.confused || isDecor(u)) return [];
  const out = [], has = (n) => hasTrait(u, n);
  const push = (id, label, icon, list) => { if (!list || list.length) out.push({ id, label, icon, ...(list ? { list } : {}) }); };
  const el = ELEMENTAIRES[spectreFlag(token)?.kind];
  if (el) {
    push("elementaire", `Capacité de ${el.nom}`, "fa-wand-magic-sparkles", el.cible ? foesIn(token, 1).map(t => item(t, hp(t))) : undefined);
    return out;
  }
  if (has("Postures") && once(token, "postureTour")) push("posture", "Posture", "fa-wind", Object.entries(POSTURES).map(([id, label]) => ({ id, label, note: u.posture === id ? "actuelle" : "" })));
  if (has("Délestage") && u.jetons.bouclier >= R.delestage.jetons && unmoved(token) && once(token, "delestage")) push("delestage", `Délestage (${R.delestage.jetons} Bouclier, +2 Mvt)`, "fa-person-running");
  if (has("Pas d'ombre") && u.hp > 1 && unmoved(token) && !u.entrave && once(token, "ombre")) push("ombre", "Pas d'ombre (−5 PV)", "fa-moon", shadowCells(token));
  if (has("Échange d'âmes") && once(token, "echange")) {
    const mine = new Set(invocationsOf(token.actor).map(a => a.id));
    push("echange", "Échange d'âmes", "fa-arrows-rotate", canvas.tokens.placeables.filter(t => mine.has(t.actor?.id) && !isDecor(unitOf(t))).map(t => item(t)));
  }
  if (has("Étendard")) push("etendard", u.etendard ? "Changer d'étendard" : "Choisir l'étendard", "fa-flag", Object.entries(ETENDARDS).filter(([k]) => k !== u.etendard).map(([id, label]) => ({ id, label, note: "" })));
  if (has("Planter le drapeau") && ETENDARDS[u.etendard]) push("planter", "Planter le drapeau", "fa-flag", freeAdjacentCells(token));
  if (has("Sceau occulte") && u.hp > 1 && u.jetons.esprit < tokenMax(u, "esprit")) push("sceau", "Sceau occulte (−5 PV, +5 Esprit)", "fa-circle-nodes");
  if (has("Conjuration des esprits") && u.jetons.esprit >= R.conjuration.jetons && freeAdjacentCells(token).length) push("conjuration", `Conjuration (${R.conjuration.jetons} Esprit)`, "fa-hurricane");
  if (has("Poussée")) push("poussee", "Poussée", "fa-hand", unitsWithin(token, 1).filter(t => isMovable(unitOf(t)) && pushedTo(token, t, R.poussee.cases)).map(t => item(t)));
  if (has("Repositionnement")) push("repositionnement", "Repositionnement", "fa-arrow-right-arrow-left", alliesIn(token, 1).filter(t => cellOpen(oppositeCell(t.document, token.document), t)).map(t => item(t)));
  if (has("Martyr") && u.hp > 1) push("martyr", "Martyr", "fa-hand-holding-heart", alliesIn(token, R.martyr.portee).filter(t => { const v = unitOf(t); return !v.noHeal && v.hp < effectiveStats(v).pvMax; }).map(t => item(t, hp(t))));
  if (has("Leçon d'arme")) push("lecon", "Leçon d'arme", "fa-chalkboard-user", alliesIn(token, 1).filter(t => equippedWeapon(unitOf(t))?.cat === "arme").map(t => item(t)));
  if (has("Vent porteur") && alliesIn(token, R.ventPorteur.portee).some(t => !t.document.getFlag(MODULE_ID, "acted"))) push("vent", "Vent porteur", "fa-wind");
  if (has("Guet") && equippedWeapon(u)?.type === "arc") push("guet", "Guet", "fa-eye");
  if (has("Sanctuaire") && healStaff(u)) push("sanctuaire", `Sanctuaire (${healStaff(u).name}, −${R.sanctuaire.dur} Dur)`, "fa-place-of-worship");
  return out;
}

/** Entrées gratuites : le menu se rouvre après elles. */
const FREE = ["posture", "delestage", "ombre", "echange"];

/** Lance une capacité du menu. choice : id de la cible, de la case ou du choix. Renvoie true si l'unité peut encore agir. */
export async function runElite(token, id, choice = null) {
  const u = unitOf(token), actor = token.actor, doc = token.document;
  if (u.confused) return ui.notifications.warn(`${token.name} est en Folie : aucune capacité.`);
  const target = choice ? canvas.tokens.get(choice) : null;
  const camp = phaseOf(token), name = esc(token.name);
  const moveOp = (t, c) => ({ op: "update", uuid: t.document.uuid, data: { x: c.x, y: c.y } });
  const jetons = (kind, n) => ({ op: "update", uuid: actor.uuid, data: { [propPath(`jet_${kind}`)]: n } });
  switch (id) {
    case "posture":
      await applyOperations([setFlag(actor, { posture: choice }), setFlag(doc, { postureTour: turnKey() })]);
      say(token, "", `${name} adopte la posture ${esc(POSTURES[choice])}.`);
      break;
    case "delestage":
      await applyOperations([jetons("bouclier", u.jetons.bouclier - R.delestage.jetons), setFlag(doc, { delestage: turnKey() }),
        ...replaceOps(actor, "delestage", timedEffectData({ kind: "bonus", name: "Délestage (+2 Mvt)", bonus: { mvt: R.delestage.mvt }, expireCamp: camp, phases: 1, origin: "delestage" }))]);
      say(token, "Délestage", `${name} dépense ${R.delestage.jetons} jetons Bouclier : +2 Mouvement pour la phase.`);
      break;
    case "ombre": {
      const [x, y] = choice.split(":").map(Number);
      await applyOperations([{ op: "update", uuid: actor.uuid, data: { [propPath("pv")]: Math.max(1, u.hp - R.pasDOmbre.pv) } },
        { op: "update", uuid: doc.uuid, data: { x, y, [`flags.${MODULE_ID}.ombre`]: turnKey(), [`flags.${MODULE_ID}.phaseStart`]: { x, y } } }]);
      await applyOperations(replaceOps(actor, "ombre", timedEffectData({ kind: "entrave", name: "Pas d'ombre (déplacement utilisé)", expireCamp: camp, phases: 1, origin: "ombre" })));
      say(token, "Pas d'ombre", `${name} perd ${u.hp - Math.max(1, u.hp - R.pasDOmbre.pv)} PV et surgit de l'ombre. Il peut encore agir, mais plus se déplacer.`);
      break;
    }
    case "echange": {
      if (!target) return;
      const a = { x: doc.x, y: doc.y }, b = { x: target.document.x, y: target.document.y };
      await applyOperations([{ op: "update", uuid: doc.uuid, data: { ...b, [`flags.${MODULE_ID}.echange`]: turnKey() } }, moveOp(target, a)]);
      say(token, "Échange d'âmes", `${name} et ${esc(target.name)} échangent leur place.`);
      break;
    }
    case "etendard": {
      const first = !u.etendard, flag = invocationsOf(actor, "drapeau").map(a => a.id);
      const ops = [setFlag(actor, { etendard: choice })];
      if (flag.length) ops.push({ op: "spectre", kind: "dismiss", actors: flag });
      if (!first) ops.push(actedOp(token));
      await applyOperations(ops);
      say(token, "Étendard", `${name} brandit le ${ETENDARDS[choice]}.${flag.length ? " Le drapeau planté est retiré." : ""}`);
      return first;
    }
    case "planter": {
      const cell = freeAdjacentCells(token).find(c => c.id === choice);
      if (!cell) return;
      await applyOperations([{ op: "spectre", kind: "flag", shaman: doc.uuid, x: cell.x, y: cell.y }]);
      say(token, "Planter le drapeau", `${name} plante le ${ETENDARDS[u.etendard]} (${R.etendard.pv} PV). Ses effets partent du drapeau.`);
      break;
    }
    case "sceau": {
      const loss = Math.min(R.sceauOcculte.pv, u.hp - 1), n = Math.min(tokenMax(u, "esprit"), u.jetons.esprit + R.sceauOcculte.jetons);
      await applyOperations([{ op: "update", uuid: actor.uuid, data: { [propPath("pv")]: u.hp - loss, [propPath("jet_esprit")]: n } }, actedOp(token)]);
      say(token, "Sceau occulte", `${name} perd ${loss} PV et passe à ${n} jetons Esprit.`);
      break;
    }
    case "conjuration":
      await applyOperations([{ op: "spectre", kind: "conjure", shaman: doc.uuid }]);
      say(token, "Conjuration des esprits", `${name} dépense ${R.conjuration.jetons} jetons Esprit : un Élémentaire apparaît sur chaque case adjacente libre. Ils agiront à partir de la prochaine phase.`);
      break;
    case "poussee": {
      const c = target && pushedTo(token, target, R.poussee.cases);
      if (!c) return;
      await applyOperations([moveOp(target, c), actedOp(token)]);
      say(token, "Poussée", `${name} repousse ${esc(target.name)}.`);
      break;
    }
    case "repositionnement":
      if (!target) return;
      await applyOperations([moveOp(target, oppositeCell(target.document, doc)), actedOp(token)]);
      say(token, "Repositionnement", `${name} fait passer ${esc(target.name)} de l'autre côté.`);
      break;
    case "martyr": {
      if (!target) return;
      const v = unitOf(target), max = Math.min(R.martyr.pv, u.hp - 1, effectiveStats(v).pvMax - v.hp);
      if (max <= 0) return;
      const n = await foundry.applications.api.DialogV2.wait({
        window: { title: "Martyr" }, content: `<p>PV donnés à ${esc(target.name)} (${max} au plus) :</p><input type="number" name="n" value="${max}" min="1" max="${max}">`,
        buttons: [{ action: "ok", label: "Donner", default: true, callback: (e, b) => Number(b.form.elements.n.value) }, { action: "cancel", label: "Annuler" }], rejectClose: false
      }).catch(() => null);
      if (!Number.isFinite(n) || n <= 0) return true;
      const pv = Math.min(max, Math.floor(n));
      await applyOperations([{ op: "update", uuid: actor.uuid, data: { [propPath("pv")]: u.hp - pv } }, { op: "update", uuid: target.actor.uuid, data: { [propPath("pv")]: v.hp + pv } }, actedOp(token)]);
      say(token, "Martyr", `${name} perd ${pv} PV, ${esc(target.name)} récupère ${pv} PV.`);
      break;
    }
    case "lecon":
      if (!target) return;
      await applyOperations([...replaceOps(target.actor, "lecon", timedEffectData({ kind: "bonus", name: "Leçon d'arme (+2 Atq, +10 Préc, prochain combat)", bonus: { ...R.lecon }, origin: "lecon" })), actedOp(token)]);
      say(token, "Leçon d'arme", `${esc(target.name)} a +2 Puissance et +10 Précision pour son prochain combat.`);
      break;
    case "vent": {
      const list = alliesIn(token, R.ventPorteur.portee).filter(t => !t.document.getFlag(MODULE_ID, "acted"));
      await applyOperations([...list.flatMap(t => replaceOps(t.actor, "vent-porteur", timedEffectData({ kind: "bonus", name: "Vent porteur (+2 Mvt)", bonus: { mvt: R.ventPorteur.mvt }, expireCamp: camp, phases: 1, origin: "vent-porteur" }))), actedOp(token)]);
      say(token, "Vent porteur", `${list.map(t => esc(t.name)).join(", ")} : +2 Mouvement pour la phase.`);
      break;
    }
    case "guet": {
      const data = timedEffectData({ kind: "bonus", name: "Guet", bonus: {}, expireCamp: otherCamp(camp), phases: 1, origin: "guet" });
      data.flags[MODULE_ID].guet = true;
      await applyOperations([...replaceOps(actor, "guet", data), actedOp(token)]);
      say(token, "Guet", `${name} attaquera le premier ennemi qui termine son déplacement à portée de son arc.`);
      break;
    }
    case "sanctuaire": {
      const w = healStaff(u);
      if (!w) return;
      const o = tokenOffset(token);
      await applyOperations([{ op: "update", uuid: w.uuid, data: { [propPath("dur")]: Math.max(0, w.dur - R.sanctuaire.dur) } },
        setFlag(canvas.scene, { sanctuaires: [...sanctuaries(), { i: o.i, j: o.j, camp, tours: R.sanctuaire.tours }] }), actedOp(token)]);
      say(token, "Sanctuaire", `${name} consacre les cases à ${R.sanctuaire.portee} cases ou moins pendant ${R.sanctuaire.tours} tours : +3 Rés et 3 PV au début de sa phase pour toute unité qui s'y trouve, −3 PV pour un Mort-vivant.`);
      break;
    }
    case "elementaire":
      await runElementaire(token, target);
      break;
  }
  return FREE.includes(id);
}

/** Capacité à usage unique d'un Élémentaire, qui se dissipe ensuite (le Gnome devient un obstacle). */
async function runElementaire(token, target) {
  const kind = spectreFlag(token).kind, el = ELEMENTAIRES[kind], lines = [];
  if (kind === "dryade") for (const t of alliesIn(token, 1)) await healToken(t, terrainUnderToken(t) === "foret" ? el.soinForet : el.soin, el.nom, lines);
  if (kind === "salamandre") for (const t of foesIn(token, 1)) await damageUnit(t, el.degats, el.nom, lines, { lethal: false });
  if (kind === "ondine") {
    const list = foesIn(token, 1);
    await applyOperations(list.map(t => decayingOp(t.actor, el.malus, el.nom)));
    if (list.length) lines.push(`${list.map(t => esc(t.name)).join(", ")} : −3 Déf et −3 Rés (dégressifs).`);
  }
  if (kind === "sylphe") {
    if (!target) return;
    await applyOperations(moveMalusOps(target.actor, el.malus.mvt, "Sylphe (−3 Mvt)", otherCamp(phaseOf(token))));
    lines.push(`${esc(target.name)} a −3 Mouvement jusqu'au début de la prochaine phase de l'Invocateur.`);
  }
  if (kind === "gnome") lines.push(`${esc(token.name)} devient un obstacle de ${el.obstacle} PV.`);
  await say(token, `Capacité de ${el.nom}`, `${lines.join("<br>") || "Aucune unité concernée."}`);
  await applyOperations([kind === "gnome" ? { op: "spectre", kind: "obstacle", token: token.document.uuid } : { op: "spectre", kind: "dismiss", actors: [token.actor.id] }]);
}

/* ================================================================== */
/*  Boutons du chat                                                    */
/* ================================================================== */

/** Boutons des élites (Bastion, posture, Carnage, Guet). Renvoie le texte du message, false si rien n'a été fait, null si le bouton n'est pas à nous. */
export async function eliteButton(kind, actor, btn) {
  if (!["bastion", "posture", "carnage", "guet"].includes(kind)) return null;
  const doc = await fromUuid(btn.dataset.token);
  const token = doc?.object, u = readUnit(actor, { token: doc });
  const refuse = (msg) => { ui.notifications.warn(msg); return false; };
  if (!token) return refuse("Le jeton n'est pas sur la scène affichée.");
  if (u.confused) return refuse(`${doc.name} est en Folie.`);
  if (u.hp <= 0) return refuse(`${doc.name} est hors de combat.`);
  if (kind === "posture") {
    if (!once(token, "postureTour")) return refuse(`${doc.name} a déjà choisi sa posture.`);
    await runElite(token, "posture", btn.dataset.value);
    return "";
  }
  if (kind === "bastion") {
    if (u.immobile || u.jetons.bouclier < R.bastion.jetons) return refuse(`${doc.name} n'a plus ${R.bastion.jetons} jetons Bouclier.`);
    if (battleState(canvas.scene).phase !== btn.dataset.camp) return refuse("Trop tard : Bastion se lance à la fin de la phase de l'unité.");
    const data = timedEffectData({ kind: "bonus", name: "Bastion (+5 Déf, +5 Rés)", bonus: { def: R.bastion.def, res: R.bastion.res }, expireCamp: btn.dataset.camp, phases: 1, origin: "bastion" });
    data.flags[MODULE_ID].immobile = true;
    await applyOperations([{ op: "update", uuid: actor.uuid, data: { [propPath("jet_bouclier")]: u.jetons.bouclier - R.bastion.jetons } }, ...replaceOps(actor, "bastion", data)]);
    return `Bastion : ${esc(doc.name)} a +5 Déf et +5 Rés et ne peut pas être déplacé, jusqu'au début de sa prochaine phase.`;
  }
  if (kind === "carnage") {
    if (!once(token, "carnage") || u.jetons.fureur < R.carnage.jetons) return refuse("Carnage n'est plus possible.");
    await applyOperations([{ op: "update", uuid: actor.uuid, data: { [propPath("jet_fureur")]: u.jetons.fureur - R.carnage.jetons } }, setFlag(doc, { carnage: turnKey(), acted: false })]);
    return `Carnage : ${esc(doc.name)} dépense ${R.carnage.jetons} jetons Fureur et peut attaquer encore une fois, une cible à portée (sans se déplacer).`;
  }
  // Guet
  const target = (await fromUuid(btn.dataset.target))?.object;
  if (!u.guet) return refuse(`${doc.name} n'est plus en Guet.`);
  if (!target || !guetReach(token, u, target)) return refuse("La cible n'est plus à portée.");
  await applyOperations([...(actor.effects ?? [])].filter(e => e.flags?.[MODULE_ID]?.guet).map(e => ({ op: "deleteEffect", uuid: e.uuid })));
  const { watchAttack } = await import("./combat.js");
  await watchAttack(token, target);
  return "";
}

/* ================================================================== */
/*  Guet et affichage du Sanctuaire                                    */
/* ================================================================== */

function guetReach(token, u, target) {
  const w = equippedWeapon(u);
  if (w?.type !== "arc" || weaponRestriction(u, w)) return false;
  const [mn, mx] = weaponRange(u, w), d = gridDistance(tokenOffset(token), tokenOffset(target));
  return d >= mn && d <= mx;
}

const announced = new Set();

/** Un ennemi vient de se déplacer : le MJ propose le tir de Guet dans le chat. */
async function checkGuet(doc) {
  const moved = doc.object;
  if (!moved || !isUnitActor(doc.actor) || doc.hidden || isCarried(moved) || unitOf(moved).hp <= 0) return;
  for (const t of canvas.tokens.placeables) {
    if (t === moved || !t.actor || !isUnitActor(t.actor) || !isFoe(t, moved)) continue;
    const u = unitOf(t);
    if (!u.guet || u.hp <= 0 || u.confused || u.asleep || !guetReach(t, u, moved)) continue;
    const key = `${turnKey()}|${t.id}|${moved.id}|${doc.x},${doc.y}`;
    if (announced.has(key)) continue;
    announced.add(key);
    await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ token: t.document }), content: `<div class="fe-chat"><p>Guet : ${esc(doc.name)} termine son déplacement à portée de ${esc(t.name)}.</p>${traitButton("guet", t, "fa-eye", `Tirer sur ${doc.name} (un coup, sans riposte)`, { target: doc.uuid })}</div>` });
  }
}

const LAYER = "fe-sanctuaire";
/** Colore les cases consacrées de la scène affichée. */
export function drawSanctuaries() {
  const grid = canvas?.interface?.grid ?? canvas?.grid;
  try { grid?.clearHighlightLayer?.(LAYER); } catch (e) { /* ignore */ }
  const zones = sanctuaries();
  if (!canvas?.ready || !zones.length || !grid?.highlightPosition) return;
  grid.addHighlightLayer?.(LAYER);
  const n = R.sanctuaire.portee, done = new Set();
  for (const z of zones) for (let di = -n; di <= n; di++) for (let dj = -n; dj <= n; dj++) {
    const i = z.i + di, j = z.j + dj, k = `${i},${j}`;
    if (Math.abs(di) + Math.abs(dj) > n || done.has(k)) continue;
    done.add(k);
    const p = canvas.grid.getTopLeftPoint({ i, j });
    grid.highlightPosition(LAYER, { x: p.x, y: p.y, color: 0xffe28a, border: 0xffd24a, alpha: 0.25 });
  }
}

export function registerEliteHooks() {
  Hooks.on("updateToken", (doc, change) => {
    if (!("x" in change || "y" in change) || doc.parent !== canvas?.scene || game.user.id !== activeGM()?.id) return;
    const p = doc.object?.movementAnimationPromise;
    Promise.resolve(p).catch(() => null).then(() => checkGuet(doc)).catch(err => console.error(`${MODULE_ID} | Guet`, err));
  });
  Hooks.on("canvasReady", drawSanctuaries);
  Hooks.on("updateScene", (scene, change) => { if (scene === canvas?.scene && change?.flags?.[MODULE_ID] && "sanctuaires" in change.flags[MODULE_ID]) drawSanctuaries(); });
}
