/**
 * FE Tactique – fenêtre de prévision façon tactical RPG, résolution du combat, sceptres et objets.
 */
import { DESTROYED_STAVES } from "./forge-rules.js";
import { combatExpAfter, staffExpAfter } from "./experience.js";
import {
  MODULE_ID, MODULE_PATH, WEAPON_TYPES, TERRAINS, COMBAT_ACTIVATIONS, STATUS, DEFAULT_ANIMATIONS, ANIMA_LINES, DEFAULT_IMPACT_FROM_END, SUPPORT_RANGE,
  HACHE_NOIRE_CHANCE, POISON, AEGIS_BONUS, TRAIT_RULES, ART_DUR_COST, INDOOR_TERRAINS, TRAITS, isUnitActor, propsOf, propPath
} from "./config.js";
import {
  readUnit, buildForecast, resolveCombat, weaponRestriction, weaponRange, equippedWeapon, effectiveStats,
  hasTrait, gridDistance, itemCategory, strikeCount, isImmune, availableArts, weaponReach, HEAL_EFFECTS, tokenMax, activationAllowed, furyRules
} from "./engine.js";
import { gardeFermeNow, murDeBoucliers, recueillement, interposers, afterCombatTraits, artAfterEffects, unitsWithin, movedFromStart, isDecorToken } from "./traits.js";
import { eliteSituational, eliteAfterCombat, shieldOptions, shieldData, moveMalusOps } from "./elite.js";
import { isDecaying, decayingOp, decayingText } from "./degressif.js";
import { battleState } from "./battle-hud.js";
import { terrainUnderToken, tokenOffset } from "./terrain.js";
import { applyOperations } from "./socket.js";
import { timedEffectData } from "./status.js";
import { showFloat, showDodge, showShake, strikeFloat } from "./floating.js";
import { playSound, strikeSound } from "./sounds.js";
import { addGold } from "./convoi.js";
import { dropOnDeath } from "./enemies.js";
import { actedOperation } from "./battle-hud.js";
import { combatSupport, awardSupportPoints } from "./supports.js";
import { isSpectre, spectresAfterCombat } from "./spectre.js";

const esc = (s) => foundry.utils.escapeHTML ? foundry.utils.escapeHTML(String(s ?? "")) : String(s ?? "");
const DialogV2 = () => foundry.applications.api.DialogV2;
/** Arts de sceptre (catalogue des traits) : Miraculé (Troubadour), Purification (Monteur de licorne). */
const STAFF_ARTS = {
  "Miraculé": { soin: 5, dur: 5, portee: [1, 1], texte: "+5 PV de soin et effet de Miracle jusqu'au début de ta prochaine phase" },
  "Purification": { soin: 0, dur: 8, portee: [1, 1], purifie: true, texte: "le soin retire aussi tous les états négatifs et malus" }
};
const staffArt = (name) => (STAFF_ARTS[name] ? { ...STAFF_ARTS[name], ...(TRAITS.find(t => t.nom === name)?.artSceptre ?? {}) } : null);

/* ================================================================== */
/*  Contexte de plateau                                                */
/* ================================================================== */

export function camp(token) {
  const d = (token?.document ?? token)?.disposition;
  return d === CONST.TOKEN_DISPOSITIONS.FRIENDLY ? "joueurs" : (d === CONST.TOKEN_DISPOSITIONS.HOSTILE ? "ennemis" : "neutres");
}

/** Camp dont la fin de phase fait expirer un effet posé sur ce jeton (les neutres jouent avec les joueurs). */
export function phaseCamp(token) {
  return camp(token) === "ennemis" ? "ennemis" : "joueurs";
}
const otherCamp = (c) => (c === "ennemis" ? "joueurs" : "ennemis");

/** Effets d'un acteur qui portent ce statut. */
function effectsWithStatus(actor, statusId) {
  return (actor?.effects ?? []).filter(e => e.statuses?.has?.(statusId));
}

/** Opérations : pose une altération (Silence, Sommeil, Folie, poison) en remplaçant celle déjà présente (la durée repart). */
function alterationOps(actor, kind, name, phases, expireCamp, origin = "") {
  const ops = effectsWithStatus(actor, STATUS[kind].id).map(e => ({ op: "deleteEffect", uuid: e.uuid }));
  ops.push({ op: "createEffect", uuid: actor.uuid, data: timedEffectData({ kind, name, expireCamp, phases, origin }) });
  return ops;
}

function adjacentTokens(token) {
  const o = tokenOffset(token);
  return canvas.tokens.placeables.filter(t => t !== token && !t.document.hidden && !isDecorToken(t) && gridDistance(o, tokenOffset(t)) === 1);
}

/** Bonus de situation des traits automatiques qui dépendent du plateau. */
function situational(unit, token, terrain, foeToken, ctx = {}) {
  const s = { prec: 0, esq: 0, crit: 0, atq: 0, def: 0, mag: 0 };
  const notes = [];
  const R = TRAIT_RULES;
  // Garde ferme pendant sa propre phase (l'effet de fin de phase couvre la phase adverse)
  if (hasTrait(unit, "Garde ferme") && gardeFermeNow(token, battleState(canvas.scene).phase)) { s.def += R.gardeFerme.def; notes.push("Garde ferme"); }
  const mur = murDeBoucliers(token);
  if (mur) { s.def += mur.def; notes.push(`Mur de boucliers (${mur.by})`); }
  if (hasTrait(unit, "Recueillement") && recueillement(token)) { s.mag += R.recueillement.mag; notes.push("Recueillement"); }
  if (hasTrait(unit, "Plumage") && unit.jetons.aile > 0) notes.push(`Plumage (+${unit.jetons.aile} Esq)`);
  if (hasTrait(unit, "Rage") && unit.hp <= effectiveStats(unit).pvMax / 2) notes.push("Rage");
  if (hasTrait(unit, "Être des bois") && terrain === "foret") { s.prec += 10; s.esq += 10; notes.push("Être des bois"); }
  if (hasTrait(unit, "Serment")) {
    const lord = adjacentTokens(token).some(t => camp(t) === camp(token) && propsOf(t.actor)?.role === "principal");
    if (lord) { s.prec += 10; notes.push("Serment"); }
  }
  if (hasTrait(unit, "Duelliste") && foeToken) {
    const helped = adjacentTokens(foeToken).some(t => t !== token && camp(t) === camp(foeToken));
    if (!helped) { s.prec += 10; s.esq += 10; notes.push("Duelliste"); }
  }
  // Classes avancées (19/12/2026)
  const phase = battleState(canvas.scene).phase;
  const ownPhase = phaseCamp(token) === phase;
  const alliesWithin = (n) => unitsWithin(token, n).filter(t => camp(t) === camp(token));
  if (hasTrait(unit, "Combat en intérieur") && INDOOR_TERRAINS.includes(terrain)) { s.prec += R.interieur.prec; s.esq += R.interieur.esq; notes.push("Combat en intérieur"); }
  if (hasTrait(unit, "Combat en plaine") && terrain === "plaine") { s.prec += R.plaine.prec; s.vitAtt = (s.vitAtt ?? 0) + R.plaine.vitAtt; notes.push("Combat en plaine"); }
  if (hasTrait(unit, "Phalange")) {
    const spear = adjacentTokens(token).some(t => t.actor && isUnitActor(t.actor) && camp(t) === camp(token)
      && equippedWeapon(readUnit(t.actor, { token: t.document }))?.type === "lance");
    if (spear) { s.for = (s.for ?? 0) + R.phalange.for; s.prec += R.phalange.prec; notes.push("Phalange"); }
  }
  if (hasTrait(unit, "Patience") && !ownPhase) { s.prec += R.patience.prec; s.esq += R.patience.esq; notes.push("Patience"); }
  if (hasTrait(unit, "Formation")) {
    const fliers = Math.min(R.formation.max, alliesWithin(R.formation.portee).filter(t => readUnit(t.actor, { token: t.document }).keywords.includes("volant")).length);
    if (fliers) { s.prec += R.formation.par * fliers; s.esq += R.formation.par * fliers; notes.push(`Formation (+${R.formation.par * fliers})`); }
  }
  if (hasTrait(unit, "Tantivy") && !alliesWithin(R.tantivy.portee).length) { s.prec += R.tantivy.prec; s.esq += R.tantivy.esq; notes.push("Tantivy"); }
  if (hasTrait(unit, "Concentration") && !alliesWithin(R.concentration.portee).length) { s.crit += R.concentration.crit; notes.push("Concentration"); }
  if (hasTrait(unit, "Communion") && terrain === "foret") { s.mag += R.communion.mag; notes.push("Communion"); }
  if (hasTrait(unit, "Incantation") && ownPhase && !movedFromStart(token)) { s.mag += R.incantation.mag; notes.push("Incantation"); }
  if (hasTrait(unit, "Furie") && unit.jetons.fureur > 0) notes.push(`Furie (+${TRAIT_RULES.furie.crit * Math.min(tokenMax(unit, "fureur"), unit.jetons.fureur)} Crit)`);
  // Maléfice : les ennemis adjacents à un Occultiste perdent 1 Esquive par jeton Esprit de celui-ci
  const hex = adjacentTokens(token).filter(t => t.actor && isUnitActor(t.actor) && camp(t) !== camp(token) && camp(t) !== "neutres" && camp(token) !== "neutres")
    .map(t => readUnit(t.actor, { token: t.document })).filter(u => hasTrait(u, "Maléfice") && u.hp > 0)
    .reduce((m, u) => Math.max(m, Math.min(R.malefice.max, u.jetons.esprit)), 0);
  if (hex) { s.esq -= hex; notes.push(`Maléfice (−${hex} Esq)`); }
  // Classes d'élite (0.20.0) : auras, position, tour, Sanctuaire
  const el = eliteSituational(unit, token, foeToken, ctx);
  for (const [k, v] of Object.entries(el.s)) s[k] = (s[k] ?? 0) + v;
  notes.push(...el.notes);
  return { s, notes, joug: el.joug };
}

/** Cases à cocher de la prévision cochées d'office : élan des arts Piétinement, Piqué brutal, Charge blindée et Chute écrasante (4 cases ou plus depuis la case de départ). */
function autoActivations(token) {
  const unit = readUnit(token.actor, { token: token.document });
  const out = {};
  for (const [name, a] of Object.entries(COMBAT_ACTIVATIONS)) {
    if (a.art && hasTrait(unit, name) && movedFromStart(token) >= (ARTS_ELAN[name] ?? 99)) out[name] = true;
  }
  return out;
}
const ARTS_ELAN = { "Piétinement": 4, "Piqué brutal": 4, "Charge blindée": 4, "Chute écrasante": 4 };

/* ================================================================== */
/*  Prévision                                                          */
/* ================================================================== */

function computeForecast(attTok, defTok0, choice) {
  // Interposition : le Soldat prend les coups à la place de son allié, à la même distance
  const guard = choice.interpose ? interposers(defTok0).find(t => t.id === choice.interpose) : null;
  const defTok = guard ?? defTok0;
  const A = readUnit(attTok.actor, { token: attTok.document });
  const D = readUnit(defTok.actor, { token: defTok.document });
  const distance = gridDistance(tokenOffset(attTok), tokenOffset(defTok0));
  const terrainA = terrainUnderToken(attTok);
  const terrainD = terrainUnderToken(defTok);
  const wA = A.weapons.find(w => w.id === choice.weaponId) ?? null;
  const wD = equippedWeapon(D);
  const sitA = situational(A, attTok, terrainA, defTok, { distance, weapon: wA, initie: true });
  const sitD = situational(D, defTok, terrainD, attTok, { distance, weapon: wD });
  // Soutien : tous les partenaires à 2 cases ou moins, additionnés puis plafonnés (règle du 17/12/2026)
  const supA = sitA.joug ? null : combatSupport(attTok, [defTok]); // Joug du Tyran : aucun soutien
  const supD = sitD.joug ? null : combatSupport(defTok, [attTok]);
  for (const [sit, sup] of [[sitA, supA], [sitD, supD]]) {
    if (!sup) continue;
    for (const [k, v] of Object.entries(sup.bonus)) sit.s[k] = (sit.s[k] ?? 0) + v;
  }
  const f = buildForecast(A, D, wA, wD, {
    distance, terrainA, terrainD,
    activationsA: choice.activations ?? {}, activationsD: choice.activationsD ?? {},
    situationalA: sitA.s, situationalD: sitD.s, artA: choice.art || null,
    coupUnique: !!choice.coupUnique, sansRiposte: choice.sansRiposte ?? null
  });
  // Bouclier d'âmes : une invocation adjacente au défenseur encaisse à sa place
  const soul = guard ? null : shieldOptions(defTok).find(t => t.id === choice.bouclier);
  if (soul) { f.shield = shieldData(soul); f.shieldTok = soul; }
  if (guard) { f.interposition = { by: guard.name, for: defTok0.name }; f.defTok = guard; }
  f.notes = { A: [...sitA.notes, ...(f.traitNotes?.A ?? [])], D: [...sitD.notes, ...(f.traitNotes?.D ?? [])] };
  f.support = { A: supA, D: supD };
  f.terrain = { A: terrainA, D: terrainD };
  return f;
}

function weaponChoices(attTok, defTok) {
  const A = readUnit(attTok.actor, { token: attTok.document });
  const distance = gridDistance(tokenOffset(attTok), tokenOffset(defTok));
  return A.weapons.filter(w => w.cat !== "sceptre").map(w => {
    const r = weaponRestriction(A, w);
    const [mn, mx] = weaponReach(A, w); // portée avec les arts qui l'allongent (Tir courbé)
    const inRange = distance >= mn && distance <= mx;
    return { w, ok: !r && inRange, reason: r ?? (inRange ? "" : "hors de portée") };
  });
}

function triIcon(t, mod) {
  const m = mod && (mod.atq || mod.prec) ? ` ${mod.atq > 0 ? "+" : ""}${mod.atq} Atq ${mod.prec > 0 ? "+" : ""}${mod.prec} Préc` : "";
  if (t > 0) return `<span class="fe-tri up" title="Avantage du triangle${m}">▲${m ? `<small>${m}</small>` : ""}</span>`;
  if (t < 0) return `<span class="fe-tri down" title="Désavantage du triangle${m}">▼${m ? `<small>${m}</small>` : ""}</span>`;
  return "";
}

function sideHtml(side, f, key) {
  const w = side.weapon;
  const icon = w ? `<img class="fe-wicon" src="${MODULE_PATH}/assets/icons/${WEAPON_TYPES[w.type]?.icon}">` : "";
  const hpPct = Math.max(0, Math.min(100, Math.round(100 * side.hp / Math.max(1, side.pvMax))));
  const terrain = TERRAINS[f.terrain[key]];
  const tTxt = terrain && (terrain.esq || terrain.def) ? `${terrain.label} (+${terrain.esq} Esq, +${terrain.def} Déf)` : (terrain?.label ?? "");
  const show = side.can;
  const n = strikeCount(side);
  const art = key === "A" && show ? side.art : null;
  const dmgTxt = !show ? "—" : art ? `${art.dmg}${n > 1 ? ` <small>puis ${side.dmg}</small>${n > 2 ? ` <b class="fe-x2">×${n - 1}</b>` : ""}` : ""}` : `${side.dmg}${n > 1 ? ` <b class="fe-x2">×${n}</b>` : ""}`;
  const hitTxt = !show ? "—" : art ? `${Math.min(100, art.hit)} %${n > 1 ? ` <small>puis ${Math.min(100, side.hit)} %</small>` : ""}`
    : (key === "D" && f.A.art && f.A.art.counterHit !== side.hit ? `${Math.min(100, f.A.art.counterHit)} % <small>puis ${Math.min(100, side.hit)} %</small>` : `${Math.min(100, side.hit)} %`);
  const critTxt = !show ? "—" : art ? `${Math.min(100, art.crit)} %${n > 1 ? ` <small>puis ${Math.min(100, side.crit)} %</small>` : ""}` : `${Math.min(100, side.crit)} %`;
  const tags = [];
  if (art) tags.push(`Art : ${art.name} (1er coup, ${art.coutPV ? `−${art.coutPV} PV` : `−${art.dur ?? ART_DUR_COST} Dur`})`);
  if (art?.spend) tags.push(`dépense ${art.spend.n} jeton${art.spend.n > 1 ? "s" : ""} ${art.spend.jeton === "aile" ? "Ailé" : art.spend.jeton}`);
  if (art?.elan === false) tags.push("sans élan : pas de bonus");
  if (art?.double) tags.push("double garanti avant la riposte");
  if (art?.effective && !side.effective) tags.push("Efficace avec l'art (Pui ×3)");
  if (key === "D" && f.interposition) tags.push(`Interposition : prend les coups à la place de ${f.interposition.for}`);
  if (key === "D" && f.shield) tags.push(`Bouclier d'âmes : ${f.shield.name} prend les coups (${f.shield.hp} PV)`);
  if (art?.volee) tags.push("Volée : un coup de plus à la fin, Pui de l'arc ÷ 2");
  if (art?.inverse) tags.push("Conversion : triangle inversé");
  if (art?.drainMoitie) tags.push("rend la moitié des dégâts");
  if (art?.antiSoin) tags.push("si touché : plus de soin");
  if (art?.eclat) tags.push(`éclat : ${art.eclat} dégâts autour de la cible`);
  if (key === "A" && f.critFirst) tags.push("Tempête de plumes : premier coup critique s'il touche");
  if (key === "A" && f.prepay) tags.push(`Pacte de sang : −${f.prepay} PV avant le combat`);
  if (key === "A" && f.coupUnique) tags.push("Guet : un seul coup");
  if (side.effective) tags.push("Efficace (Pui ×3)");
  if (side.brave) tags.push("Deux coups");
  if (side.dual) tags.push("Dual : double garantie");
  if (side.reaver) tags.push("Triangle inversé ×2");
  if (side.magicSword) tags.push("Magique (contre Rés)");
  if (side.devil) tags.push(`${HACHE_NOIRE_CHANCE} % de se blesser`);
  if (w?.special === "luna") tags.push("Ignore la Rés, ne double pas");
  if (side.poison) tags.push("Poison");
  if (side.malus) tags.push(`Malus ${side.malus.value > 0 ? "+" : ""}${side.malus.value} ${BONUS_LABELS[side.malus.stat] ?? side.malus.stat}`);
  if (side.aegis && key === "A") tags.push("Aegis : alliés adjacents +5 Déf/Rés");
  if (side.requiem) tags.push("Requiem");
  if (side.drain) tags.push("Drain");
  if (side.eclipse) tags.push("PV ÷ 2");
  tags.push(...(f.notes[key] ?? []));
  return `
  <div class="fe-side fe-side-${key}">
    <div class="fe-name">${esc(side.unit.name)}</div>
    <div class="fe-weapon">${icon}<span>${w ? esc(w.label ?? w.name) : "Aucune arme"}</span>${triIcon(side.triangle, side.triMod)}</div>
    <div class="fe-hp"><span>PV</span><b>${side.hp}</b><small>/ ${side.pvMax}</small></div>
    <div class="fe-hpbar"><div style="width:${hpPct}%"></div></div>
    <table class="fe-numbers">
      <tr><th>Dégâts</th><td>${dmgTxt}</td></tr>
      <tr><th>Précision</th><td>${hitTxt}</td></tr>
      <tr><th>Critique</th><td>${critTxt}</td></tr>
    </table>
    <div class="fe-terrain">${esc(tTxt)}</div>
    ${f.support?.[key] ? `<div class="fe-support-bonus">🤝 ${esc(f.support[key].names)} : ${esc(f.support[key].text)}</div>` : ""}
    ${tags.length ? `<div class="fe-tags">${tags.map(esc).join(" · ")}</div>` : ""}
    ${!show && side.restriction ? `<div class="fe-warn">${esc(key === "D" ? "Pas de riposte : " : "")}${esc(side.restriction)}</div>` : ""}
  </div>`;
}

function forecastBodyHtml(f) {
  return `
  <div class="fe-forecast">
    ${sideHtml(f.A, f, "A")}
    <div class="fe-vs">VS<small>${f.distance} case${f.distance > 1 ? "s" : ""}</small>${f.desperation ? `<small>Désespoir</small>` : ""}${f.vantage ? `<small>${esc(f.vantage)}</small>` : ""}</div>
    ${sideHtml(f.D, f, "D")}
  </div>`;
}

function controlsHtml(attTok, defTok, choice) {
  const opts = weaponChoices(attTok, defTok).map(({ w, ok, reason }) =>
    `<option value="${w.id}" ${w.id === choice.weaponId ? "selected" : ""} ${ok ? "" : "disabled"}>${esc(w.label ?? w.name)} (${w.broken ? "brisée" : `${w.dur}/${w.durMax}`})${ok ? "" : ` – ${esc(reason)}`}</option>`).join("");
  return `
  <div class="fe-controls">
    <label>Arme : <select name="weaponId">${opts}</select></label>
    <span class="fe-art-slot">${artSelectHtml(attTok, defTok, choice)}</span>
    ${interposeHtml(defTok, choice)}
    ${shieldHtml(defTok, choice)}
  </div>`;
}

/** Choix de l'art de combat (attaquant seulement : un art ne sert que quand on initie). */
function artSelectHtml(attTok, defTok, choice) {
  const A = readUnit(attTok.actor, { token: attTok.document });
  const w = A.weapons.find(x => x.id === choice.weaponId) ?? null;
  const arts = availableArts(A, w, gridDistance(tokenOffset(attTok), tokenOffset(defTok)));
  if (!arts.length) return "";
  const o = arts.map(a => `<option value="${esc(a.name)}" ${a.name === choice.art && !a.reason ? "selected" : ""} ${a.reason ? "disabled" : ""}>${esc(a.name)}${a.reason ? ` – ${esc(a.reason)}` : ""}</option>`).join("");
  return `<label>Art de combat : <select name="art"><option value="">Aucun</option>${o}</select></label>`;
}

/** Interposition : chance de réussite (Déf + 2 × jetons Bouclier). */
function interposeChance(t) {
  const u = readUnit(t.actor, { token: t.document });
  return Math.min(100, effectiveStats(u).def + TRAIT_RULES.interposition.mult * (u.jetons.bouclier ?? 0));
}

/** Interposition : un Soldat adjacent au défenseur peut prendre les coups à sa place, si son jet réussit. */
function interposeHtml(defTok, choice) {
  const list = interposers(defTok);
  if (!list.length) return "";
  const o = list.map(t => `<option value="${esc(t.id)}" ${t.id === choice.interpose ? "selected" : ""}>${esc(t.name)} (${interposeChance(t)} %)</option>`).join("");
  return `<label>Interposition : <select name="interpose"><option value="">Personne</option>${o}</select></label>`;
}

/** Bouclier d'âmes : une invocation adjacente à l'Invocateur peut prendre les coups à sa place (choix du défenseur). */
function shieldHtml(defTok, choice) {
  const list = shieldOptions(defTok);
  if (!list.length) return "";
  const o = list.map(t => `<option value="${esc(t.id)}" ${t.id === choice.bouclier ? "selected" : ""}>${esc(t.name)} (${readUnit(t.actor).hp} PV)</option>`).join("");
  return `<label>Bouclier d'âmes : <select name="bouclier"><option value="">Personne</option>${o}</select></label>`;
}

const TRAIT_TYPE_LABEL = { auto: "auto", boost: "auto", jetons: "jetons", special: "menu" };

/** Panneau latéral des traits d'une unité : traits à activer (cases à cocher), automatiques et manuels. */
function supportPanelHtml(token, other) {
  const sup = combatSupport(token, [other]);
  if (!sup) return `<div class="fe-tsec">Soutien</div><p class="fe-none">Aucun partenaire de soutien à ${SUPPORT_RANGE} cases.</p>`;
  const list = sup.partners.map(p => `<li>${esc(p.name)} (${p.rank}) : ${esc(p.text)}</li>`).join("");
  return `<div class="fe-tsec">Soutien</div><ul class="fe-support-list">${list}</ul><p class="fe-support-total">Total : <b>${esc(sup.text)}</b><br><small>Plafond : +${sup.caps.taux} Esq/Préc/Crit, +${sup.caps.stat} Atq/Déf/Rés${sup.caps.trait ? ` (${esc(sup.caps.trait)})` : ""}</small></p>`;
}

function traitPanelHtml(token, key, active = {}, other = null) {
  const U = readUnit(token.actor, { token: token.document });
  const equipped = U.traits.filter(t => t.equipped);
  const acts = equipped.filter(t => COMBAT_ACTIVATIONS[t.name] && !((COMBAT_ACTIVATIONS[t.name].art || COMBAT_ACTIVATIONS[t.name].attaque) && key === "D")).map(t => {
    const a = COMBAT_ACTIVATIONS[t.name];
    const enough = activationAllowed(U, t.name, a.arme ? { cat: a.arme } : null); // assez de jetons, pas en Folie
    const left = a.jeton ? ` <small>(${U.jetons[a.jeton]} jeton${U.jetons[a.jeton] > 1 ? "s" : ""})</small>` : "";
    return `<label class="fe-act ${enough ? "" : "off"}"><input type="checkbox" name="act_${key}_${esc(t.name)}" ${active[t.name] ? "checked" : ""} ${enough ? "" : "disabled"}> ${esc(a.label)}${left}</label>`;
  }).join("");
  const autos = equipped.filter(t => !COMBAT_ACTIVATIONS[t.name] && TRAIT_TYPE_LABEL[t.type] && t.type !== "art").map(t => `<li>${esc(t.name)}${t.type === "special" ? " <small>(menu d'action)</small>" : ""}</li>`).join("");
  const arts = key === "A" ? equipped.filter(t => t.type === "art" && !COMBAT_ACTIVATIONS[t.name]?.art).map(t => `<li>${esc(t.name)}</li>`).join("") : "";
  const manual = equipped.filter(t => !COMBAT_ACTIVATIONS[t.name] && !TRAIT_TYPE_LABEL[t.type] && t.type !== "art").map(t => `<li>${esc(t.name)}</li>`).join("");
  const jetons = Object.entries({ Bouclier: U.jetons.bouclier, "Ailé": U.jetons.aile, Esprit: U.jetons.esprit, Fureur: U.jetons.fureur }).filter(([, v]) => v > 0).map(([k, v]) => `${k} ${v}`).join(" · ");
  return `
  <aside class="fe-traits fe-traits-${key}">
    <h4>${key === "A" ? "Attaquant" : "Défenseur"} : ${esc(U.name)}</h4>
    ${jetons ? `<div class="fe-jetons">${jetons}</div>` : ""}
    ${supportPanelHtml(token, other)}
    <div class="fe-tsec">À activer</div>
    ${acts || `<p class="fe-none">Aucun trait activable équipé.</p>`}
    ${arts ? `<div class="fe-tsec">Arts de combat <small>(choix en haut)</small></div><ul>${arts}</ul>` : ""}
    ${autos ? `<div class="fe-tsec">Automatiques</div><ul>${autos}</ul>` : ""}
    ${manual ? `<div class="fe-tsec">À gérer à la main</div><ul>${manual}</ul>` : ""}
  </aside>`;
}

function readChoice(form) {
  const activations = {}, activationsD = {};
  for (const el of form?.querySelectorAll?.("input[type=checkbox][name^='act_']") ?? []) {
    if (!el.checked) continue;
    const m = el.name.match(/^act_([AD])_(.+)$/);
    if (m) (m[1] === "A" ? activations : activationsD)[m[2]] = true;
  }
  const field = (n) => form?.elements?.namedItem?.(n)?.value;
  return { weaponId: field("weaponId") ?? null, activations, activationsD, art: field("art") || null, interpose: field("interpose") || null, bouclier: field("bouclier") || null };
}

/** Point d'entrée : jeton contrôlé = attaquant, jeton ciblé (touche T) = défenseur. */
export async function attackMacro(opts = {}) {
  const o = (opts && typeof opts === "object" && !(opts instanceof Event)) ? opts : {};
  const attTok = o.attTok ?? canvas.tokens.controlled[0];
  const defTok = o.defTok ?? [...game.user.targets][0];
  if (!attTok || !defTok) return ui.notifications.warn("Sélectionne ton unité, puis cible l'adversaire (touche T).");
  if (attTok === defTok) return ui.notifications.warn("L'attaquant et la cible sont la même unité.");
  if (!isUnitActor(attTok.actor) || !isUnitActor(defTok.actor)) return ui.notifications.warn("Les deux jetons doivent être des unités FE (modèle « FE – Unité »).");

  const A = readUnit(attTok.actor);
  const eq = equippedWeapon(A);
  // Sceptre équipé, ou aucune arme mais un sceptre : action de sceptre
  // (le menu d'action passe weaponsOnly : son entrée Attaque ne propose que les armes)
  if (!o.weaponsOnly && ((eq?.cat === "sceptre") || (!A.weapons.some(w => w.cat !== "sceptre") && A.weapons.some(w => w.cat === "sceptre")))) {
    return staffMacro(attTok, defTok);
  }

  const choices = weaponChoices(attTok, defTok);
  const first = choices.find(c => c.w.id === eq?.id && c.ok) ?? choices.find(c => c.ok) ?? choices[0];
  if (!first) return ui.notifications.warn(`${A.name} n'a aucune arme.`);
  let choice = { weaponId: first.w.id, activations: autoActivations(attTok), activationsD: {}, art: null, interpose: null, bouclier: null };
  // Cible hors de portée normale mais atteignable avec un art (Tir courbé) : l'art est choisi d'office
  {
    const d = gridDistance(tokenOffset(attTok), tokenOffset(defTok));
    const [, mx] = weaponRange(A, first.w);
    if (d > mx) choice.art = availableArts(A, first.w, d).find(a => !a.reason)?.name ?? null;
  }

  const content = `<div class="fe-forecast-root">${controlsHtml(attTok, defTok, choice)}<div class="fe-forecast-layout">${traitPanelHtml(attTok, "A", choice.activations, defTok)}<div class="fe-forecast-body">${forecastBodyHtml(computeForecast(attTok, defTok, choice))}</div>${traitPanelHtml(defTok, "D", {}, attTok)}</div></div>`;

  let bound = false;
  const bind = (root) => {
    if (bound || !root) return;
    const el = root instanceof HTMLElement ? root : root[0];
    const form = el?.querySelector("form") ?? el?.closest?.("form") ?? el;
    if (!el?.querySelector(".fe-forecast-root")) return;
    bound = true;
    el.addEventListener("change", (ev) => {
      choice = readChoice(form);
      // Changer d'arme refait la liste des arts possibles
      if (ev?.target?.name === "weaponId") {
        const slot = el.querySelector(".fe-art-slot");
        if (slot) { slot.innerHTML = artSelectHtml(attTok, defTok, choice); choice = readChoice(form); }
      }
      const body = el.querySelector(".fe-forecast-body");
      if (body) body.innerHTML = forecastBodyHtml(computeForecast(attTok, defTok, choice));
    });
  };
  const hookId = Hooks.once("renderDialogV2", (app, element) => bind(element ?? app.element));

  const result = await DialogV2().wait({
    window: { title: `Combat : ${A.name} contre ${defTok.name}`, icon: "fa-solid fa-swords" },
    classes: ["fe-forecast-dialog"],
    position: { width: 980 },
    content,
    buttons: [
      { action: "attack", label: "Attaquer", icon: "fa-solid fa-hand-fist", default: true, callback: (event, button) => readChoice(button.form) },
      { action: "cancel", label: "Annuler", icon: "fa-solid fa-xmark" }
    ],
    render: (event, dialog) => bind(dialog?.element ?? event?.target?.element),
    rejectClose: false
  }).catch(() => null);
  Hooks.off("renderDialogV2", hookId);

  if (!result || result === "cancel" || typeof result !== "object") return;
  choice = { ...choice, ...result };
  // Interposition : 1d100 ≤ Déf + 2 × jetons Bouclier, sinon le défenseur prévu encaisse
  if (choice.interpose) {
    const g = interposers(defTok).find(t => t.id === choice.interpose);
    if (g) {
      const seuil = interposeChance(g);
      const r = await new Roll("1d100").evaluate();
      const ok = r.total <= seuil;
      ChatMessage.create({ speaker: ChatMessage.getSpeaker({ token: g.document }), content: `<div class="fe-chat"><p>Interposition de ${esc(g.name)} : 1d100 = ${r.total} (≤ ${seuil}) : ${ok ? `prend les coups à la place de ${esc(defTok.name)}.` : "échoue."}</p></div>` });
      if (!ok) choice.interpose = null;
    } else choice.interpose = null;
  }
  const f = computeForecast(attTok, defTok, choice);
  if (!f.A.can) return ui.notifications.warn(`Attaque impossible : ${f.A.restriction ?? "cible hors de portée"}.`);
  return executeCombat(attTok, f.defTok ?? defTok, f);
}

/** Tir de Guet (Tireur d'élite) : un seul coup avec l'arc équipé, sans riposte, et l'unité ne compte pas comme ayant agi. */
export async function watchAttack(attTok, defTok) {
  const w = equippedWeapon(readUnit(attTok.actor, { token: attTok.document }));
  if (!w) return;
  const f = computeForecast(attTok, defTok, { weaponId: w.id, activations: {}, activationsD: {}, art: null, coupUnique: true, sansRiposte: "tir de Guet" });
  if (!f.A.can) return ui.notifications.warn(`Tir de Guet impossible : ${f.A.restriction ?? "cible hors de portée"}.`);
  return executeCombat(attTok, defTok, f, { acts: false });
}

/* ================================================================== */
/*  Exécution                                                          */
/* ================================================================== */

async function rollPool(n) {
  const roll = await new Roll(`${n}d100`).evaluate();
  const values = roll.dice[0].results.map(r => r.result);
  let i = 0;
  return { roll, rng: () => values[i++ % values.length] };
}

function propsUpdate(actor, data) {
  return { op: "update", uuid: actor.uuid, data: Object.fromEntries(Object.entries(data).map(([k, v]) => [propPath(k), v])) };
}

async function executeCombat(attTok, defTok, f, { acts = true } = {}) {
  const { roll, rng } = await rollPool(240); // jusqu'à 16 coups (double attaque, armes braves, Volée, Astra des deux camps), jusqu'à 12 jets chacun
  const result = resolveCombat(f, rng, { durabilityOnMiss: game.settings.get(MODULE_ID, "durabilityOnMiss") });
  const ops = [];

  // L'arme utilisée devient l'arme équipée
  const A = f.A.unit;
  for (const w of A.weapons) {
    const shouldEquip = w.id === f.A.weapon.id;
    if (w.equipped !== shouldEquip && w.cat !== "sceptre") ops.push({ op: "update", uuid: w.uuid, data: { [propPath("equipee")]: shouldEquip } });
  }
  await applyOperations(ops.splice(0));

  // Coups un par un : animation puis PV
  const tok = { A: attTok, D: defTok };
  const lastHp = { A: f.A.hp, D: f.D.hp };
  const stage = startCombatStage([attTok, defTok]);
  try {
  for (const s of result.log) {
    const other = s.who === "A" ? "D" : "A";
    const sw = f[s.who].weapon;
    if (s.requiem) showFloat(tok[other], "Requiem !", "info");
    await playStrike(tok[s.who], tok[other], sw, s, { magicSword: !!f[s.who].magicSword });
    const hpOps = [];
    for (const k of ["A", "D"]) {
      if (s.hpAfter[k] !== lastHp[k]) { hpOps.push(propsUpdate(tok[k].actor, { pv: s.hpAfter[k] })); lastHp[k] = s.hpAfter[k]; }
    }
    await applyOperations(hpOps);
  }
  } finally {
    endCombatStage(stage);
  }
  for (const k of ["A", "D"]) if (result.fallen[k]) playOn(tok[k], "mort");
  if (result.fallen.A || result.fallen.D) setTimeout(() => playSound("mort"), 300);
  for (const k of ["A", "D"]) if (result.fallen[k] && camp(tok[k]) === "ennemis") dropOnDeath(tok[k].actor);

  // Durabilité, jetons, chute
  for (const k of ["A", "D"]) {
    const side = f[k];
    const st = result.state[k];
    const actor = tok[k].actor;
    if (side.weapon && st.dur !== side.weapon.dur) ops.push({ op: "update", uuid: side.weapon.uuid, data: { [propPath("dur")]: st.dur } });
    const j = side.unit.jetons;
    const jUpd = {};
    if (st.jetons.bouclier !== j.bouclier) jUpd.jet_bouclier = st.jetons.bouclier;
    if (st.jetons.aile !== j.aile) jUpd.jet_aile = st.jetons.aile;
    if (st.jetons.esprit !== j.esprit) jUpd.jet_esprit = st.jetons.esprit;
    if (st.jetons.fureur !== (j.fureur ?? 0)) jUpd.jet_fureur = st.jetons.fureur;
    // Traits cochés dans la prévision qui coûtent des jetons : Déchaînement, Combattant prudent, Tempête de plumes (les PV du Pacte de sang sont déjà payés)
    for (const [name, on] of Object.entries(side.activations ?? {})) {
      const a = on ? COMBAT_ACTIVATIONS[name] : null;
      if (!a || !hasTrait(side.unit, name) || !activationAllowed(side.unit, name, side.weapon) || (a.attaque && k === "D")) continue;
      if (a.jeton && a.cout) { const key = `jet_${a.jeton}`; jUpd[key] = Math.max(0, (jUpd[key] ?? st.jetons[a.jeton] ?? 0) - a.cout); }
    }
    // Second souffle : une fois par bataille
    if (st.secondSouffle) ops.push({ op: "update", uuid: actor.uuid, data: { [`flags.${MODULE_ID}.secondSouffle`]: true } });
    const fall = result.fallen[k];
    if (fall && camp(tok[k]) === "joueurs" && !isSpectre(actor)) jUpd.blessures = fall.wounds;
    if (Object.keys(jUpd).length) ops.push(propsUpdate(actor, jUpd));
    if (fall) {
      ops.push({ op: "status", uuid: actor.uuid, statusId: CONFIG.specialStatusEffects?.DEFEATED ?? "dead", active: true, overlay: true });
    }
  }
  // Bouclier d'âmes : l'invocation garde les dégâts pris à la place de l'Invocateur, et se dissipe à 0 PV
  if (result.shield?.dmg && f.shieldTok) {
    ops.push(result.shield.hp > 0 ? propsUpdate(f.shieldTok.actor, { pv: result.shield.hp }) : { op: "spectre", kind: "dismiss", actors: [f.shieldTok.actor.id] });
  }
  // Poison, malus des tomes, Aegis, effets des arts (Lame empoisonnée, Brise-garde, Tir entravant, Racines, Prière, Piétinement, Serres)
  const after = combatAfterEffects(tok, f, result);
  ops.push(...after.ops);
  const artFx = artAfterEffects(tok, f, result);
  ops.push(...artFx.ops);
  after.lines.push(...artFx.lines);
  const acted = acts ? actedOperation(attTok) : null;
  if (acted) ops.push(acted);
  await applyOperations(ops);
  after.lines.push(...await eliteAfterCombat(tok, f, result));

  // Prime : l'or va au convoi
  if (result.fallen.D && hasTrait(f.A.unit, "Prime") && camp(defTok) === "ennemis") await addGold(25, { reason: "Prime" });
  // Traits après le combat : Larcin, Hantise, Barrel Roll, « a combattu » (Méditation)
  const tr = await afterCombatTraits(tok, f, result);
  await applyOperations(tr.ops);
  if (tr.gold > 0) await addGold(tr.gold, { reason: "Larcin" });

  let expHtml = [...after.lines, ...tr.lines].map(l => `<li class="fe-effect">${l}</li>`).join("") + await combatExpAfter(tok, f, result.fallen);
  if (tr.exp?.length) { const { grantExp } = await import("./experience.js"); expHtml += await grantExp(tr.exp); }
  // Jauges de soutien : +1 entre chaque combattant et ses alliés liés à 2 cases ou moins
  const supportLine = await awardSupportPoints([attTok, defTok], [attTok, defTok]);
  if (supportLine) expHtml += `<li class="fe-support-gain">🤝 ${supportLine}</li>`;
  // Spectre : un Spectre tombé disparaît, un Shaman tombé emporte tous ses Spectres (après le message, qui lit encore les fiches)
  const spectres = spectresAfterCombat(tok, result.fallen);
  expHtml += spectres.lines.map(l => `<li class="fe-effect">${l}</li>`).join("");
  await postCombatMessage(attTok, defTok, f, result, roll, expHtml);
  await spectres.dismiss();
}

/**
 * Effets après le combat (0.7.0) : poison (Arc venin), malus (Flash, Fange, Nuée, Banshee), Aegis.
 * Renvoie { ops, lines } ; les malus de stats sont dégressifs, celui de Mouvement dure jusqu'au début de la prochaine phase du lanceur, le poison 3 tours de la cible.
 */
function combatAfterEffects(tok, f, result) {
  const ops = [];
  const lines = [];
  const st = result.state;
  for (const k of ["A", "D"]) {
    const o = k === "A" ? "D" : "A";
    const side = f[k];
    if (!st[k].hits || st[o].hp <= 0 || !tok[o]?.actor) continue;
    const actor = tok[o].actor;
    const name = esc(f[o].unit.name);
    if (side.poison) {
      if (isImmune(f[o].unit, "poison")) lines.push(`${name} est insensible au poison.`);
      else {
        ops.push(...alterationOps(actor, "poison", "Empoisonné", POISON.tours, phaseCamp(tok[o]), side.weapon?.name ?? ""));
        let txt = `${name} est empoisonné : −${POISON.degats} PV au début de chacune de ses phases pendant ${POISON.tours} tours.`;
        // Empoisonné pendant sa propre phase (en ripostant contre lui) : premier tic à la fin du combat
        if (o === "A") {
          const tick = Math.min(POISON.degats, st.A.hp - 1);
          if (tick > 0) { ops.push(propsUpdate(actor, { pv: st.A.hp - tick })); showFloat(tok.A, `−${tick} poison`, "degats"); }
          txt += ` Premier effet tout de suite : −${Math.max(0, tick)} PV.`;
        }
        lines.push(txt);
      }
    }
    if (side.malus) {
      const w = side.weapon;
      const { stat, value } = side.malus;
      const label = `${value > 0 ? "+" : "−"}${Math.abs(value)} ${BONUS_LABELS[stat] ?? stat}`;
      if (isDecaying(stat)) {
        ops.push(decayingOp(actor, { [stat]: value }, w.name));
        lines.push(`${name} subit ${esc(label)} (${esc(w.name)}, dégressif).`);
      } else {
        // Mouvement : jusqu'au début de la prochaine phase du lanceur, soit la fin de la phase du camp opposé
        ops.push(...moveMalusOps(actor, value, `${w.name} (${label})`, otherCamp(phaseCamp(tok[k]))));
        lines.push(`${name} subit ${esc(label)} (${esc(w.name)}) jusqu'au début de la prochaine phase de ${esc(side.unit.name)}.`);
      }
    }
  }
  // Aegis : le porteur engage le combat, ses alliés adjacents gagnent +5 Déf/Rés (dégressif)
  if (f.A.aegis && f.A.can) {
    const allies = adjacentTokens(tok.A).filter(t => t.actor && isUnitActor(t.actor) && camp(t) === camp(tok.A));
    for (const t of allies) ops.push(decayingOp(t.actor, AEGIS_BONUS, "Aegis"));
    if (allies.length) lines.push(`Aegis : ${allies.map(t => esc(t.name)).join(", ")} gagne${allies.length > 1 ? "nt" : ""} ${decayingText(AEGIS_BONUS)} (dégressif).`);
  }
  return { ops, lines };
}

/* ================================================================== */
/*  Message de chat                                                    */
/* ================================================================== */

/** Traits déclenchés par un coup (jets de d100) : Pavois, Muscles d'acier, Cœur pur, Sol, Second souffle. */
function procText(s) {
  const p = [];
  if (s.pavois) p.push(`Pavois, jet ${s.pavoisRoll} : ÷ 2`);
  if (s.muscles) p.push(`Muscles d'acier, jet ${s.musclesRoll} (≤ ${s.musclesSeuil}) : −${Math.round(TRAIT_RULES.muscles.reduction * 100)} %`);
  if (s.coeurPur) p.push(`Cœur pur, jet ${s.coeurRoll} : ÷ 2`);
  if (s.lethal) p.push(`jet ${s.lethalRoll}`);
  if (s.sol) p.push(`Sol : +${s.sol} PV`);
  if (s.astra) p.push(`Astra, coup ${s.astra} sur ${TRAIT_RULES.astra.coups}`);
  if (s.plumes) p.push("Tempête de plumes");
  if (s.oeil) p.push(`Œil mortel, jet ${s.oeilRoll} : × ${TRAIT_RULES.oeilMortel.mult}`);
  if (s.shield) p.push(`${esc(s.shield)} encaisse${s.shieldDown ? " et se dissipe" : ""}`);
  if (s.egide) p.push(`Égide, jet ${s.egideRoll} : ÷ ${TRAIT_RULES.egide.div}`);
  if (s.danse) p.push(`Danse mortelle, jet ${s.danseRoll} (≤ ${s.danseSeuil}) : survit`);
  if (s.foi) p.push("Foi inébranlable : survit à 1 PV");
  if (s.econome) p.push(`Économe, jet ${s.economeRoll} : pas de durabilité`);
  if (s.secondSouffle) p.push(`Second souffle : +${s.secondSouffle} PV`);
  return p.length ? ` <small>(${p.join(" · ")})</small>` : "";
}

async function postCombatMessage(attTok, defTok, f, result, roll, expHtml = "") {
  const rows = result.log.map(s => {
    const rate = s.rate >= 100 ? "auto" : `${s.rate} %`;
    const dice = s.rolls.length ? ` <small>(${s.rolls.join(" + ")}) / 2 = ${s.value}</small>` : "";
    const res = s.selfHit
      ? `<b class="fe-miss">Se retourne contre ${esc(s.attacker)} !</b> −${s.dmg} PV <small>(Hache noire, jet ${s.devilRoll})</small>`
      : s.hit
      ? `${s.art ? `<i>${esc(s.art)}</i> : ` : ""}<b class="fe-hit">${s.requiemStrike ? "Riposte du Requiem ! " : ""}${s.lethal ? "LÉTALITÉ ! " : ""}${s.crit ? "CRITIQUE ! " : "Touché"}</b> −${s.dmg} PV${procText(s)}${s.miracle ? " (Miracle !)" : ""}${s.requiem ? ` (Requiem : ${esc(s.defender)} survit à ${s.hpAfter[s.who === "A" ? "D" : "A"]} PV)` : ""}${s.drain ? `, +${s.drain} PV drainés` : ""}`
      : `${s.art ? `<i>${esc(s.art)}</i> : ` : ""}<span class="fe-miss">${s.requiemStrike ? "Riposte du Requiem : raté" : "Raté"}</span>`;
    return `<tr><td>${esc(s.attacker)}</td><td>${rate}${dice}</td><td>${res}${s.broke ? `<br><i>${esc(s.broke)} se brise !</i>` : ""}</td></tr>`;
  }).join("");

  const fallLine = (k, tokenRef) => {
    const fall = result.fallen[k];
    if (!fall) return "";
    const name = esc(f[k].unit.name);
    if (isSpectre(tokenRef?.actor)) return `<p class="fe-fall">${name} tombe et se dissipe.</p>`;
    if (camp(tokenRef) !== "joueurs") return `<p class="fe-fall">${name} est vaincu.</p>`;
    if (fall.dead) return `<p class="fe-fall dead">${name} tombe et reçoit sa ${fall.wounds}e blessure : <b>mort définitive</b> (voir avec le MJ).</p>`;
    return `<p class="fe-fall">${name} tombe : ${fall.wounds}e blessure, il quitte la carte.</p>`;
  };
  const prime = result.fallen.D && hasTrait(f.A.unit, "Prime") && camp(defTok) === "ennemis" ? `<p>Prime : +25 or au convoi (${esc(f.A.unit.name)}).</p>` : "";

  const content = `
  <div class="fe-chat">
    <h3>${esc(f.A.unit.name)} ⚔ ${esc(f.D.unit.name)}</h3>
    ${f.interposition ? `<p class="fe-sub">🛡 ${esc(f.interposition.by)} s'interpose pour ${esc(f.interposition.for)}.</p>` : ""}
    <p class="fe-sub">${esc(f.A.weapon?.label ?? "")} contre ${esc(f.D.weapon?.label ?? "aucune arme")} · ${f.distance} case(s)${f.D.can ? "" : ` · pas de riposte (${esc(f.D.restriction ?? "")})`}</p>
    ${["A", "D"].filter(k => f.support?.[k]).map(k => `<p class="fe-sub">🤝 ${esc(f[k].unit.name)} soutenu par ${esc(f.support[k].names)} : ${esc(f.support[k].text)}</p>`).join("")}
    <table class="fe-log"><tr><th>Attaquant</th><th>Toucher (2RN)</th><th>Résultat</th></tr>${rows}</table>
    <p class="fe-final">${esc(f.A.unit.name)} : ${result.state.A.hp}/${f.A.pvMax} PV · ${esc(f.D.unit.name)} : ${result.state.D.hp}/${f.D.pvMax} PV</p>
    ${fallLine("A", attTok)}${fallLine("D", defTok)}${prime}${expHtml ? `<ul class="fe-exp">${expHtml}</ul>` : ""}
  </div>`;
  return ChatMessage.create({
    speaker: ChatMessage.getSpeaker({ token: attTok.document }),
    content,
    rolls: [roll],
    flags: { [MODULE_ID]: { combat: true } }
  });
}

/* ================================================================== */
/*  Animations (Sequencer + JB2A)                                      */
/* ================================================================== */

function animationTable() {
  let custom = {};
  try { custom = JSON.parse(game.settings.get(MODULE_ID, "animations") || "{}"); } catch (e) { /* JSON invalide : ignoré */ }
  return { ...DEFAULT_ANIMATIONS, ...custom };
}

const ANIM_ROLES = ["lanceur", "projectile", "cible"];

/** Pure : clé d'animation tirée d'un nom (« Épée longue » -> « epee_longue »). */
export function animationSlug(name) {
  return String(name ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
}

/** Pure : étapes d'une entrée du tableau. Une liste seule va dans le rôle par défaut. */
export function animationSteps(entry, defaultRole = "cible") {
  const steps = { lanceur: [], projectile: [], cible: [] };
  if (entry == null) return steps;
  if (Array.isArray(entry) || typeof entry === "string") { steps[defaultRole] = [].concat(entry); return steps; }
  if (typeof entry === "object") for (const r of ANIM_ROLES) steps[r] = [].concat(entry[r] ?? []);
  return steps;
}

/**
 * Pure : clés d'animation d'une arme, de la plus précise à la plus générale :
 * nom de l'arme, épée magique, lignée d'Anima, arme lancée (2 cases ou plus), baliste, type.
 */
export function weaponAnimationKeys(weapon, { distance = 1, magicSword = false } = {}) {
  if (!weapon) return [];
  const keys = [animationSlug(weapon.name)];
  const type = weapon.type;
  if (magicSword) keys.push("epee_magique", weapon.special === "runique" ? "tenebres" : "lumiere");
  if (type === "anima") {
    const line = Object.entries(ANIMA_LINES).find(([, names]) => names.includes(weapon.name))?.[0];
    if (line) keys.push(`anima_${line}`);
  }
  if (["epee", "lance", "hache"].includes(type) && distance >= 2) keys.push(`${type}_distance`);
  if (type === "arc" && Number(weapon.porMin) >= 3) keys.push("baliste");
  keys.push(type);
  return [...new Set(keys.filter(Boolean))];
}

/** Pure : un chemin au hasard parmi ceux de la liste qui existent (null si aucun). */
export function pickAnimation(list, exists = () => true, rng = Math.random) {
  const found = [...new Set([].concat(list ?? []).map(k => String(k ?? "").trim()).filter(Boolean))].filter(k => exists(k));
  if (!found.length) return null;
  return found[Math.min(found.length - 1, Math.floor(rng() * found.length))];
}

/**
 * Pure : étapes à jouer pour la première clé dont au moins un chemin est installé ;
 * chaque étape reçoit un chemin tiré au hasard (ou null).
 */
export function resolveAnimation(table, keys, { defaultRole = "cible", exists = () => true, rng = Math.random } = {}) {
  for (const key of [].concat(keys)) {
    if (!(key in (table ?? {}))) continue;
    const steps = animationSteps(table[key], defaultRole);
    const out = Object.fromEntries(ANIM_ROLES.map(r => [r, pickAnimation(steps[r], exists, rng)]));
    if (ANIM_ROLES.some(r => out[r])) return { key, ...out };
  }
  return null;
}

function sequencerReady() {
  return !!(game.modules.get("sequencer")?.active && window.Sequencer?.Database && globalThis.Sequence);
}
const animExists = (key) => { try { return Sequencer.Database.entryExists(key); } catch (e) { return false; } };
function animationsOn() {
  try { return game.settings.get(MODULE_ID, "animations_on") !== false; } catch (e) { return true; }
}

/** Étapes d'animation d'une ou plusieurs clés (null sans Sequencer ou sans chemin installé). */
export function animationFor(keys, defaultRole = "cible") {
  if (!sequencerReady()) return null;
  return resolveAnimation(animationTable(), keys, { defaultRole, exists: animExists });
}

/** Chemin d'animation d'une fonction jouée sur un jeton (tiré au hasard parmi ceux installés). */
export function findAnimation(kind) {
  const a = animationFor(kind);
  return a ? (a.cible ?? a.projectile ?? a.lanceur) : null;
}

/** Moment de l'impact d'un type d'arme, en ms depuis la fin de son animation (réglages, sinon défaut). */
export function impactFromEnd(type) {
  let custom = {};
  try { custom = JSON.parse(game.settings.get(MODULE_ID, "impactEndByWeapon") || "{}"); } catch (e) { /* JSON invalide : ignoré */ }
  let global = DEFAULT_IMPACT_FROM_END;
  try { global = game.settings.get(MODULE_ID, "impactEnd"); } catch (e) { /* ignore */ }
  return computeImpactFromEnd(type, custom, global);
}

/** Pure : ms depuis la fin de l'animation (négatif = avant la fin) ; surcharge par type, sinon réglage global. */
export function computeImpactFromEnd(type, custom = {}, global = DEFAULT_IMPACT_FROM_END) {
  const pick = (v) => (v === "" || v == null || !Number.isFinite(Number(v)) ? null : Number(v));
  const value = pick(custom?.[type]) ?? pick(global) ?? DEFAULT_IMPACT_FROM_END;
  return Math.max(-5000, Math.min(5000, Math.round(value)));
}

async function playStrike(src, tgt, weapon, strike, opts = {}) {
  const impact = () => {
    if (impact.fired) return;
    impact.fired = true;
    if (strike.crit) triggerCritHook(src, tgt, weapon, strike);
    const victim = strike.selfHit ? src : tgt; // Hache noire : le porteur se blesse
    playImpactEffects(src, tgt, victim, weapon, strike);
    const fl = strikeFloat(strike);
    playSound(strikeSound(strike));
    if (strike.hit) showShake(victim, !!strike.crit);
    else showDodge(tgt, src);
    showFloat(victim, fl.text, fl.kind);
    if (strike.drain) showFloat(src, `+${strike.drain}`, "soin");
    if (strike.siphon) showFloat(src, `+${strike.siphon} Siphon`, "soin");
    if (strike.broke) { showFloat(src, `${strike.broke} se brise !`, "info"); setTimeout(() => playSound("arme_brisee"), 350); }
  };
  await playStrikeAnimation(src, tgt, weapon, strike, impact, opts);
  impact(); // sans animation, ou si l'animation a échoué avant l'impact
}

/**
 * Critique : crochet pour les modules de mise en scène (Cinematic Cut-ins, etc.).
 * - Hooks.callAll("feTactique.critique", { attacker, target, weapon, strike }) ;
 * - réglage « Macro de critique » : la macro nommée est exécutée avec attacker, target (jetons), actor, token, weapon, strike.
 */
function triggerCritHook(src, tgt, weapon, strike) {
  const data = { attacker: src, target: tgt, weapon, strike };
  try { Hooks.callAll("feTactique.critique", data); } catch (err) { console.warn(`${MODULE_ID} | crochet critique`, err); }
  playCritCutIn(src, tgt, weapon, strike);
  let name = "";
  try { name = String(game.settings.get(MODULE_ID, "critMacro") ?? "").trim(); } catch (e) { /* ignore */ }
  if (!name) return;
  const macro = game.macros?.getName?.(name) ?? game.macros?.find(m => m.name === name) ?? (name.includes(".") ? fromUuidSync(name) : null);
  if (!macro) return console.warn(`${MODULE_ID} | macro de critique introuvable : ${name}`);
  try { macro.execute({ ...data, actor: src?.actor, token: src }); } catch (err) { console.warn(`${MODULE_ID} | macro de critique`, err); }
}

/** Pure : données du cut-in de critique (format de Cinematic Cut-ins : api.play). */
export function critCutInPayload({ name, actorId, img, weaponName, dmg }, { theme = "impact", duration = 2.5 } = {}) {
  const payload = {
    theme: theme || "impact", format: "popout",
    text: `${name ?? "?"} – CRITIQUE !`,
    subText: `${weaponName ? weaponName + " · " : ""}−${dmg ?? "?"} PV`,
    customDuration: Number(duration) > 0 ? Number(duration) : 2.5
  };
  if (actorId) { payload.actorId = actorId; payload.characterImageSource = "actor"; }
  else if (img) payload.img = img;
  return payload;
}

/** Cut-in de critique avec Cinematic Cut-ins, s'il est actif (api.play le diffuse à tous). */
function playCritCutIn(src, tgt, weapon, strike) {
  try {
    if (!game.settings.get(MODULE_ID, "critCutIn")) return;
    const mod = game.modules.get("cinematic-cut-ins");
    const api = mod?.active ? mod.api : null;
    if (!api?.play) return;
    const actor = src?.actor;
    const payload = critCutInPayload(
      { name: src?.name ?? actor?.name, actorId: actor?.isToken ? null : actor?.id, img: actor?.img ?? src?.document?.texture?.src, weaponName: weapon?.name, dmg: strike?.dmg },
      { theme: game.settings.get(MODULE_ID, "critCutInTheme"), duration: game.settings.get(MODULE_ID, "critCutInDuration") }
    );
    Promise.resolve(api.play(payload)).catch(err => console.warn(`${MODULE_ID} | cut-in`, err));
  } catch (err) {
    console.warn(`${MODULE_ID} | cut-in`, err);
  }
}

/** Ajoute à la séquence une animation jouée sur un jeton. */
function addOn(seq, token, kind, scale = 1.5) {
  const a = animationFor(kind);
  const file = a ? (a.cible ?? a.projectile ?? a.lanceur) : null;
  if (!file || !token) return false;
  seq.effect().file(file).atLocation(token).scaleToObject(scale);
  return true;
}

/**
 * Impact : critique (craquement, message, secousse), coup physique, esquive et « Raté », Hache noire,
 * Miracle, Requiem, Nosferatu. Ne bloque pas.
 */
function playImpactEffects(src, tgt, victim, weapon, strike) {
  if (!animationsOn() || !sequencerReady()) return;
  try {
    const seq = new Sequence();
    let any = false;
    if (strike.crit) {
      any = addOn(seq, victim, "critique", 1.6) || any;
      any = addOn(seq, victim, "critique_message", 1.2) || any;
      try { seq.canvasPan().shake({ duration: 450, strength: 12, rotation: false }); any = true; } catch (e) { /* Sequencer trop ancien */ }
    } else if (strike.hit) {
      if (!WEAPON_TYPES[weapon?.type]?.magic) any = addOn(seq, victim, "impact", 1.2) || any;
    } else {
      any = addOn(seq, tgt, "esquive", 1.2) || any;
      any = addOn(seq, tgt, "rate", 1.2) || any;
    }
    if (strike.hit && strike.selfHit) any = addOn(seq, src, "hache_noire_blesse", 1.3) || any;
    if (strike.miracle) any = addOn(seq, tgt, "miracle", 1.6) || any;
    if (strike.requiem) any = addOn(seq, tgt, "requiem", 1.6) || any;
    if (strike.drain) {
      const beam = animationFor("nosferatu", "projectile");
      const file = beam ? (beam.projectile ?? beam.cible) : null;
      if (file) { seq.effect().file(file).atLocation(tgt).stretchTo(src); any = true; }
    }
    if (any) seq.play();
  } catch (err) {
    console.warn(`${MODULE_ID} | impact`, err);
  }
}

async function playStrikeAnimation(src, tgt, weapon, strike, onImpact, { magicSword = false } = {}) {
  if (!animationsOn()) return;
  const distance = src && tgt ? gridDistance(tokenOffset(src), tokenOffset(tgt)) : 1;
  const anim = weapon ? animationFor(weaponAnimationKeys(weapon, { distance, magicSword }), "projectile") : null;
  if (!anim) { await new Promise(r => setTimeout(r, 250)); return; }
  const fromEnd = impactFromEnd(weapon.type);
  try {
    const seq = new Sequence();
    // Critique : l'attaquant se charge avant de frapper
    if (strike.crit) {
      const charge = findAnimation("critique_charge");
      if (charge) seq.effect().file(charge).atLocation(src).scaleToObject(1.8).waitUntilFinished(-500);
    }
    // L'impact se règle sur la fin de la dernière animation de l'arme (sur la cible, sinon le projectile, sinon le lanceur)
    const last = anim.cible ? "cible" : (anim.projectile ? "projectile" : "lanceur");
    // Étape sur le lanceur (Purge…)
    if (anim.lanceur) seq.effect().file(anim.lanceur).atLocation(src).scaleToObject(1.8).waitUntilFinished(last === "lanceur" ? fromEnd : -300);
    // Sequencer choisit la longueur (15ft, 30ft…) qui correspond à la distance
    if (anim.projectile) seq.effect().file(anim.projectile).atLocation(src).stretchTo(tgt).missed(!strike.hit).waitUntilFinished(last === "projectile" ? fromEnd : -600);
    if (anim.cible) seq.effect().file(anim.cible).atLocation(tgt).scaleToObject(1.5).missed(!strike.hit).waitUntilFinished(fromEnd);
    // Son, chiffres et tremblement : fromEnd ms par rapport à la fin (négatif = avant la fin)
    seq.thenDo(() => onImpact());
    await seq.play();
  } catch (err) {
    console.warn(`${MODULE_ID} | animation`, err);
  }
}

/** Pure : clé du socle de combat selon la disposition du jeton (1 amical, -1 hostile, sinon neutre). */
export function combatStageKey(disposition) {
  return disposition === 1 ? "combat_allie" : (disposition === -1 ? "combat_ennemi" : "combat_neutre");
}

/** Socle animé sous les jetons pendant le combat (effet persistant, retiré par endCombatStage). */
function startCombatStage(tokens) {
  if (!animationsOn() || !sequencerReady()) return null;
  const name = `fe-combat-stage-${foundry.utils.randomID()}`;
  try {
    const seq = new Sequence();
    let any = false;
    for (const t of tokens) {
      const a = t ? animationFor(combatStageKey(t.document?.disposition)) : null;
      const file = a ? (a.cible ?? a.projectile ?? a.lanceur) : null;
      if (!file) continue;
      seq.effect().file(file).attachTo(t, { bindVisibility: true }).scaleToObject(1.6).belowTokens().persist().name(name).fadeIn(300).fadeOut(300);
      any = true;
    }
    if (!any) return null;
    seq.play();
    return name;
  } catch (err) {
    console.warn(`${MODULE_ID} | socle de combat`, err);
    return null;
  }
}

function endCombatStage(name) {
  if (!name) return;
  setTimeout(() => {
    try { Sequencer.EffectManager.endEffects({ name }); } catch (err) { console.warn(`${MODULE_ID} | socle de combat`, err); }
  }, 600);
}

async function playOn(target, kind) {
  if (!animationsOn()) return;
  const key = findAnimation(kind);
  if (!key) return;
  try { await new Sequence().effect().file(key).atLocation(target).scaleToObject(1.5).play(); } catch (e) { /* ignore */ }
}

/* ================================================================== */
/*  Sceptres                                                           */
/* ================================================================== */

/** Retire les états négatifs et les malus d'une unité (Restauration, Purification) ; la Fureur redescend à son seuil sain. Renvoie le texte. */
function cleanse(actor, T, ops) {
  const kinds = ["poison", "sommeil", "folie", "silence", "entrave", "malus"].map(k => STATUS[k].id);
  const gone = [...(actor.effects ?? [])].filter(e => kinds.some(id => e.statuses?.has?.(id))
    || Object.values(e.flags?.[MODULE_ID]?.bonus ?? {}).reduce((a, v) => a + (Number(v) || 0), 0) < 0);
  for (const e of gone) ops.push({ op: "deleteEffect", uuid: e.uuid });
  let text = gone.length ? `${esc(T.name)} est libéré de : ${gone.map(e => esc(e.name)).join(", ")}.` : `${esc(T.name)} n'avait aucun état négatif.`;
  // Folie : les jetons Fureur retombent au seuil où l'unité redevient saine (Frénésie 5, Fureur domptée 10)
  const sain = furyRules(T)?.sain;
  if (sain !== undefined && T.jetons.fureur > sain) {
    ops.push(propsUpdate(actor, { jet_fureur: sain }));
    text += ` Jetons Fureur ramenés à ${sain}.`;
  }
  return text;
}

export async function staffMacro(srcTok, tgtTok) {
  srcTok ??= canvas.tokens.controlled[0];
  tgtTok ??= [...game.user.targets][0];
  if (!srcTok || !tgtTok) return ui.notifications.warn("Sélectionne l'unité au sceptre, puis cible l'unité visée (touche T).");
  const S = readUnit(srcTok.actor, { token: srcTok.document });
  const staves = S.weapons.filter(w => w.cat === "sceptre");
  if (!staves.length) return ui.notifications.warn(`${S.name} n'a pas de sceptre.`);
  const distance = gridDistance(tokenOffset(srcTok), tokenOffset(tgtTok));
  const opts = staves.map(w => {
    const r = weaponRestriction(S, w);
    const [mn, mx] = weaponRange(S, w);
    const ok = !r && distance >= mn && distance <= mx;
    return `<option value="${w.id}" ${ok ? "" : "disabled"}>${esc(w.label ?? w.name)} (${w.broken ? "brisée" : `${w.dur}/${w.durMax}`})${ok ? "" : ` – ${esc(r ?? "hors de portée")}`}</option>`;
  }).join("");
  // Arts de sceptre (Miraculé, Purification), choisis au moment de soigner, à 1 case ; aucun en Folie
  const arts = Object.keys(STAFF_ARTS).filter(n => !S.confused && hasTrait(S, n)).filter(n => { const [mn, mx] = staffArt(n).portee; return distance >= mn && distance <= mx; });
  const choice = await DialogV2().wait({
    window: { title: `Sceptre : ${S.name} → ${tgtTok.name}`, icon: "fa-solid fa-wand-sparkles" },
    content: `<label>Sceptre : <select name="staff">${opts}</select></label><p>Distance : ${distance} case(s).</p>
      ${arts.length ? `<label>Art de sceptre : <select name="art"><option value="">Aucun</option>${arts.map(n => `<option value="${esc(n)}">${esc(n)} (−${staffArt(n).dur} Dur) : ${esc(staffArt(n).texte)}</option>`).join("")}</select></label>` : ""}`,
    buttons: [
      { action: "use", label: "Utiliser", default: true, callback: (e, b) => ({ id: b.form.elements.staff.value, art: b.form.elements.art?.value || null }) },
      { action: "cancel", label: "Annuler" }
    ],
    rejectClose: false
  }).catch(() => null);
  if (!choice || choice === "cancel") return;
  const w = staves.find(s => s.id === choice.id);
  if (!w) return;
  const artName = choice.art && !w.broken && HEAL_EFFECTS.includes(w.effetCle) ? choice.art : null;
  const art = staffArt(artName);
  const miracule = artName === "Miraculé";
  const st = effectiveStats(S);
  // Alternance (Sage) : +3 Mag si sa dernière magie n'était pas un sceptre
  const alterne = hasTrait(S, "Alternance") && S.lastMagic && S.lastMagic !== w.type;
  if (alterne) st.mag += TRAIT_RULES.alternance.mag;
  const T = readUnit(tgtTok.actor, { token: tgtTok.document });
  const tStats = effectiveStats(T);
  const ops = [];
  let text = "", healed = 0; // PV rendus aux autres (Vivre pour servir)
  // Toucher guérisseur : +5 PV avec les sceptres de soin (Soin, Guérison, Fortifiant, Halo) ; Miraculé : +5 PV
  const healBonus = (hasTrait(S, "Toucher guérisseur") ? TRAIT_RULES.toucherGuerisseur.soin : 0) + (art?.soin ?? 0);
  const halved = (n) => (w.broken ? Math.floor(n / 2) : n); // sceptre brisé : soins ÷ 2
  const heal = halved(w.soin + Math.floor(st.mag / 2) + healBonus);
  const ALTER = { silence: ["Silence", 1, "est réduit au Silence (ni tome ni sceptre)"], sommeil: ["Endormi", 1, "s'endort : ni déplacement ni action"], folie: ["Folie", 3, "est pris de Folie : il attaque l'unité la plus proche pendant 3 tours"] };
  if (w.effetCle === "soin" || w.effetCle === "recouvrement") {
    const amount = w.effetCle === "recouvrement" ? halved(tStats.pvMax) : heal;
    const newHp = T.noHeal ? T.hp : Math.max(T.hp, Math.min(tStats.pvMax, T.hp + amount));
    if (tgtTok !== srcTok) healed = newHp - T.hp;
    await playOn(tgtTok, w.effetCle === "recouvrement" ? "recouvrement" : "soin");
    ops.push(propsUpdate(tgtTok.actor, { pv: newHp }));
    text = T.noHeal ? `${esc(T.name)} ne peut pas récupérer de PV (Excommunication).` : `${esc(T.name)} récupère ${newHp - T.hp} PV (${newHp}/${tStats.pvMax}).`;
    showFloat(tgtTok, `+${newHp - T.hp}`, "soin");
    if (art?.purifie) text += ` Purification : ${cleanse(tgtTok.actor, T, ops)}`;
    if (miracule) {
      for (const e of tgtTok.actor.effects ?? []) if (e.flags?.[MODULE_ID]?.origin === "miracule") ops.push({ op: "deleteEffect", uuid: e.uuid });
      const data = timedEffectData({ kind: "bonus", name: `Miraculé (Miracle, de ${S.name})`, bonus: {}, expireCamp: otherCamp(phaseCamp(srcTok)), phases: 1, origin: "miracule" });
      data.flags[MODULE_ID].miracle = true;
      ops.push({ op: "createEffect", uuid: tgtTok.actor.uuid, data });
      text += ` Miraculé : s'il a au moins 50 % de ses PV, un coup mortel le laisse à 1 PV, jusqu'au début de la prochaine phase de ${esc(S.name)}.`;
    }
  } else if (w.effetCle === "halo") {
    // Halo : soigne tous les alliés adjacents au lanceur
    const allies = adjacentTokens(srcTok).filter(t => t.actor && isUnitActor(t.actor) && camp(t) === camp(srcTok));
    const parts = [];
    playOn(srcTok, "halo");
    for (const t of allies) {
      const U = readUnit(t.actor, { token: t.document });
      const max = effectiveStats(U).pvMax;
      const hp = U.noHeal ? U.hp : Math.min(max, U.hp + heal);
      if (hp <= U.hp) continue;
      healed += hp - U.hp;
      playOn(t, "soin");
      showFloat(t, `+${hp - U.hp}`, "soin");
      ops.push(propsUpdate(t.actor, { pv: hp }));
      parts.push(`${esc(U.name)} +${hp - U.hp} PV (${hp}/${max})`);
    }
    text = parts.length ? `Halo : ${parts.join(", ")}.` : "Halo : aucun allié adjacent blessé.";
  } else if (w.effetCle === "restauration") {
    await playOn(tgtTok, "restauration");
    text = cleanse(tgtTok.actor, T, ops);
  } else if (ALTER[w.effetCle]) {
    const [name, phases, verb] = ALTER[w.effetCle];
    if (isImmune(T, w.effetCle)) {
      showFloat(tgtTok, "Insensible", "info");
      text = `${esc(T.name)} est insensible : ${esc(w.name)} n'a aucun effet.`;
    } else {
      await playOn(tgtTok, w.effetCle);
      showFloat(tgtTok, name, "info");
      // Touche toujours. Silence et Sommeil : jusqu'au début de la prochaine phase du lanceur ; Folie : 3 tours.
      ops.push(...alterationOps(tgtTok.actor, w.effetCle, name, phases, phaseCamp(tgtTok), w.name));
      text = `${esc(T.name)} ${verb}${phases === 1 ? ` jusqu'au début de la prochaine phase de ${esc(S.name)}` : ""}.`;
    }
  } else if (w.effetCle === "secours") {
    playOn(tgtTok, "teleporte");
    text = `${esc(w.name)} : déplace ${esc(T.name)} sur une case adjacente à ${esc(S.name)}.`;
  } else if (w.effetCle === "teleporte") {
    playOn(tgtTok, "teleporte");
    text = `${esc(w.name)} : déplace ${esc(T.name)} sur une case libre à ${weaponRange(S, w)[1]} cases ou moins.`;
  } else {
    text = `${esc(w.name)} est utilisé : effet à appliquer par le MJ.`;
  }
  // Vivre pour servir : la moitié des PV rendus
  if (healed > 1 && hasTrait(S, "Vivre pour servir") && !S.noHeal) {
    const gain = Math.min(Math.floor(healed / 2), effectiveStats(S).pvMax - S.hp);
    if (gain > 0) { ops.push(propsUpdate(srcTok.actor, { pv: S.hp + gain })); showFloat(srcTok, `+${gain}`, "soin"); text += ` Vivre pour servir : ${esc(S.name)} récupère ${gain} PV.`; }
  }
  if (alterne) text += " Alternance : +3 Mag.";
  ops.push({ op: "update", uuid: srcTok.actor.uuid, data: { [`flags.${MODULE_ID}.derniereMagie`]: w.type, [`flags.${MODULE_ID}.derniereArme`]: w.type } });
  const dur = Math.max(0, w.dur - (art?.dur ?? 1));
  // Le sceptre utilisé devient l'arme équipée : les autres armes sont déséquipées
  for (const o of S.weapons) if (o.id !== w.id && o.equipped) ops.push({ op: "update", uuid: o.uuid, data: { [propPath("equipee")]: false } });
  const destroyed = dur === 0 && DESTROYED_STAVES.includes(w.effetCle);
  ops.push(destroyed ? { op: "delete", uuid: w.uuid } : { op: "update", uuid: w.uuid, data: { [propPath("dur")]: dur, [propPath("equipee")]: true } });
  const acted = actedOperation(srcTok);
  if (acted) ops.push(acted);
  await applyOperations(ops);
  let expHtml = await staffExpAfter(srcTok);
  // Jauges de soutien : +1 entre l'unité au sceptre et ses alliés liés à 2 cases ou moins
  const supportLine = await awardSupportPoints([srcTok], [srcTok]);
  if (supportLine) expHtml += `<li class="fe-support-gain">🤝 ${supportLine}</li>`;
  return ChatMessage.create({
    speaker: ChatMessage.getSpeaker({ token: srcTok.document }),
    content: `<div class="fe-chat"><h3>${esc(S.name)} utilise ${esc(w.label ?? w.name)}</h3><p>${text}</p><p class="fe-sub">Durabilité ${dur}/${w.durMax}${destroyed ? " : le sceptre est détruit !" : w.broken ? " : sceptre brisé, soins ÷ 2" : dur === 0 ? " : le sceptre se brise !" : ""}</p>${expHtml ? `<ul class="fe-exp">${expHtml}</ul>` : ""}</div>`
  });
}

/* ================================================================== */
/*  Objets                                                             */
/* ================================================================== */

/** Libellés courts des bonus temporaires. */
export const BONUS_LABELS = { for: "For", mag: "Mag", def: "Déf", res: "Rés", tech: "Tech", vit: "Vit", atq: "Atq", prec: "Préc", esq: "Esq", crit: "Crit", mvt: "Mvt" };

/** Camp d'une unité d'après son type (pour l'expiration des effets) : les ennemis ont leur phase, tous les autres jouent en phase joueurs. */
export function unitCamp(actor) {
  return String(propsOf(actor)?.role ?? "secondaire") === "ennemi" ? "ennemis" : "joueurs";
}

export async function useObject(item) {
  const actor = item?.parent;
  if (!actor) return;
  const p = propsOf(item) ?? {};
  const uses = Number(p.uses ?? 0);
  if (uses <= 0) return ui.notifications.warn(`${item.name} n'a plus d'utilisation.`);
  const unit = readUnit(actor);
  const st = effectiveStats(unit);
  const effet = p.effet_objet ?? "autre";
  if (effet === "magister") {
    const { classMacro } = await import("./classes.js");
    return classMacro({ actor });
  }
  const ops = [];
  let text = "";
  if (effet === "soin") {
    if (unit.noHeal) return ui.notifications.warn(`${actor.name} ne peut pas récupérer de PV (Excommunication).`);
    const newHp = Math.min(st.pvMax, unit.hp + Number(p.valeur ?? 0));
    ops.push(propsUpdate(actor, { pv: newHp }));
    text = `${esc(actor.name)} récupère ${newHp - unit.hp} PV (${newHp}/${st.pvMax}).`;
    const t = actor.getActiveTokens?.()[0];
    if (t) showFloat(t, `+${newHp - unit.hp}`, "soin");
  } else if (effet === "antidote") {
    const gone = effectsWithStatus(actor, STATUS.poison.id);
    if (!gone.length) return ui.notifications.warn(`${actor.name} n'est pas empoisonné.`);
    for (const e of gone) ops.push({ op: "deleteEffect", uuid: e.uuid });
    text = `${esc(actor.name)} est guéri du poison.`;
  } else if (effet === "booster") {
    // 0.7.0 : chaque booster vise une stat (Robe sainte : PV, Bague vita : For…) ; « choix » la demande
    const fixed = String(p.booster_stat ?? "choix");
    const stat = fixed !== "choix" ? fixed : await DialogV2().wait({
      window: { title: `${item.name} : quelle stat ?` },
      content: `<select name="stat">${["pv", "for", "mag", "def", "res", "tech", "vit", "mvt"].map(s => `<option value="${s}">${s.toUpperCase()}</option>`).join("")}</select>`,
      buttons: [{ action: "ok", label: "Appliquer", default: true, callback: (e, b) => b.form.elements.stat.value }, { action: "cancel", label: "Annuler" }],
      rejectClose: false
    }).catch(() => null);
    if (!stat || stat === "cancel") return;
    const gain = stat === "pv" ? 5 : (stat === "mvt" ? 1 : 2);
    const key = `base_${stat}`;
    const current = Number(propsOf(actor)[key] ?? 0);
    const upd = { [key]: current + gain };
    if (stat === "pv") upd.pv = unit.hp + gain;
    ops.push(propsUpdate(actor, upd));
    if (stat !== "mvt") ops.push({ op: "update", uuid: actor.uuid, data: { [`flags.${MODULE_ID}.boosts.${stat}`]: Number(actor.getFlag(MODULE_ID, "boosts")?.[stat] ?? 0) + gain } });
    text = `${esc(actor.name)} gagne +${gain} ${stat.toUpperCase()} de façon permanente.`;
  } else if (effet === "bonus") {
    // 0.3.0 : bonus temporaire (Eau bénite…), qui expire à la fin de la N-ième phase du camp de l'unité.
    const stat = String(p.tmp_stat ?? "res");
    const value = Number(p.valeur ?? 0);
    const turns = Math.max(1, Number(p.tmp_tours ?? 1) || 1);
    if (!value) return ui.notifications.warn(`${item.name} : la valeur du bonus est à 0.`);
    if (isDecaying(stat)) {
      ops.push(decayingOp(actor, { [stat]: value }, item.name));
      text = `${esc(actor.name)} utilise ${esc(item.name)} : ${decayingText({ [stat]: value })} (dégressif).`;
    } else {
      ops.push({ op: "createEffect", uuid: actor.uuid, data: timedEffectData({ kind: value < 0 ? "malus" : "bonus", name: item.name, bonus: { [stat]: value }, expireCamp: unitCamp(actor), phases: turns, origin: item.uuid }) });
      text = `${esc(actor.name)} utilise ${esc(item.name)} : ${value > 0 ? "+" : ""}${value} ${BONUS_LABELS[stat] ?? stat} pendant ${turns} tour${turns > 1 ? "s" : ""}.`;
    }
  } else {
    text = `${esc(actor.name)} utilise ${esc(item.name)} : ${esc(p.effet ?? "effet à appliquer par le MJ")}.`;
  }
  ops.push({ op: "update", uuid: item.uuid, data: { [propPath("uses")]: uses - 1 } });
  if (["soin", "antidote", "booster", "bonus"].includes(effet)) {
    const t = actor.getActiveTokens?.()[0];
    if (t) playOn(t, "objet");
  }
  await applyOperations(ops);
  ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor }), content: `<div class="fe-chat"><h3>${esc(item.name)}</h3><p>${text}</p><p class="fe-sub">Utilisations restantes : ${uses - 1}</p></div>` });
  return true;
}

/** Équiper une arme (désé­quipe les autres) ou basculer un trait. */
export async function toggleEquip(item) {
  const actor = item?.parent;
  if (!actor) return;
  const cat = itemCategory(item);
  if (cat === "objet") return useObject(item);
  if (cat === "trait") {
    const on = !(propsOf(item)?.equipe === true || propsOf(item)?.equipe === "true");
    if (on) {
      const unit = readUnit(actor);
      const used = unit.traits.filter(t => t.equipped).length;
      const slots = 4 + 2 * Math.min(4, Math.floor(unit.level / 10));
      if (used >= slots) ui.notifications.warn(`${actor.name} a déjà ${used} traits équipés sur ${slots} emplacements.`);
      if (unit.traits.some(t => t.equipped && t.name.trim().toLowerCase() === item.name.trim().toLowerCase())) {
        return ui.notifications.warn("Deux emplacements ne peuvent pas porter le même trait.");
      }
    }
    return item.update({ [propPath("equipe")]: on });
  }
  if (!["arme", "tome", "sceptre"].includes(cat)) return;
  const updates = actor.items.filter(i => ["arme", "tome", "sceptre"].includes(itemCategory(i)) && i.id !== item.id && (propsOf(i)?.equipee === true))
    .map(i => ({ _id: i.id, [propPath("equipee")]: false }));
  updates.push({ _id: item.id, [propPath("equipee")]: true });
  return actor.updateEmbeddedDocuments("Item", updates);
}
