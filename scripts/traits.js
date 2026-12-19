/**
 * FE Tactique – traits automatisés de la révision du 18/12/2026 :
 * effets de début et de fin de phase (Garde ferme, Lecture, Méditation, Bénédiction, Sermon),
 * suites de combat (Larcin, Hantise, Barrel Roll) et capacités spéciales du menu d'action (Siphon, Transport).
 * Classes avancées (19/12/2026) : Escorte, Soulagement, Communion, Frénésie (phases), Représailles, Épines, Soif de sang,
 * Litanie, Moisson, Prémonition, Repli (après le combat), effets des arts, Ralliements, Rugissement, Imposition,
 * Engeance impie, Hache tournoyante, Permutation (menu d'action), Carapace, Vent arrière, Contrat (début de bataille).
 */
import { MODULE_ID, TRAIT_RULES, RALLIES, STATUS, POISON, isUnitActor, propsOf, propPath } from "./config.js";
import { readUnit, effectiveStats, hasTrait, gridDistance, tokenMax, hasKeyword, isImmune } from "./engine.js";
import { tokenOffset, terrainUnderToken } from "./terrain.js";
import { applyOperations, activeGM } from "./socket.js";
import { timedEffectData } from "./status.js";

const esc = (s) => foundry.utils.escapeHTML ? foundry.utils.escapeHTML(String(s ?? "")) : String(s ?? "");

/* ================================================================== */
/*  Partie pure (testable hors Foundry)                                */
/* ================================================================== */

/** Larcin : 5 or × l'écart de Vitesse (rien si la cible est aussi rapide ou plus). */
export function larcinGold(vitA, vitD) {
  return TRAIT_RULES.larcin.or * Math.max(0, Number(vitA) - Number(vitD));
}

/** Le jeton est-il resté sur sa case de début de phase ? (pos et start : { x, y }) */
export function stayedPut(pos, start) {
  return !!start && Number(pos?.x) === Number(start.x) && Number(pos?.y) === Number(start.y);
}

/** Soin plafonné aux PV max. Renvoie les PV gagnés. */
export function healAmount(hp, max, amount) {
  if (hp <= 0) return 0;
  return Math.max(0, Math.min(amount, max - hp));
}

/**
 * Hantise et Barrel Roll après un combat : quels camps peuvent les déclencher ?
 * side : { hasHantise, hasBarrel, hpBefore, hpAfter, dodges, esprit, aile, alive, foeAlive }
 */
export function postCombatOffers(side) {
  const out = [];
  const R = TRAIT_RULES;
  if (side.alive && side.foeAlive && side.hasHantise && side.hpAfter < side.hpBefore && side.esprit >= R.hantise.jetons) out.push("hantise");
  if (side.alive && side.hasBarrel && side.dodges > 0 && side.aile >= R.barrelRoll.jetons) out.push("barrel");
  return out;
}

/* ================================================================== */
/*  Plateau                                                            */
/* ================================================================== */

function tokenCamp(t) {
  const d = (t?.document ?? t)?.disposition;
  return d === CONST.TOKEN_DISPOSITIONS.FRIENDLY ? "joueurs" : (d === CONST.TOKEN_DISPOSITIONS.HOSTILE ? "ennemis" : "neutres");
}
/** Camp dont c'est la phase pour ce jeton (les neutres jouent avec les joueurs). */
export const phaseOf = (t) => (tokenCamp(t) === "ennemis" ? "ennemis" : "joueurs");
const otherCamp = (c) => (c === "ennemis" ? "joueurs" : "ennemis");

function adjacent(token) {
  const o = tokenOffset(token);
  return canvas.tokens.placeables.filter(t => t !== token && !t.document.hidden && t.actor && isUnitActor(t.actor) && gridDistance(o, tokenOffset(t)) === 1);
}
const allies = (token) => adjacent(token).filter(t => tokenCamp(t) === tokenCamp(token));
const foes = (token) => adjacent(token).filter(t => tokenCamp(t) !== tokenCamp(token) && tokenCamp(t) !== "neutres" && tokenCamp(token) !== "neutres");

/** Point de départ de la phase en cours (posé par le cadre de bataille au début de la phase du camp). */
export const phaseStartOf = (token) => (token?.document ?? token)?.getFlag?.(MODULE_ID, "phaseStart") ?? null;

/** Pur : cases (distance de Manhattan) entre la position et la case de départ ; 0 sans case de départ. */
export function cellsMoved(pos, start, size = 100) {
  if (!start || !size) return 0;
  return Math.round(Math.abs(Number(pos?.x) - Number(start.x)) / size + Math.abs(Number(pos?.y) - Number(start.y)) / size);
}
/** Cases parcourues depuis la case de départ de la phase (Incantation, élan de Piétinement et Piqué brutal). */
export function movedFromStart(token) {
  const doc = token?.document ?? token;
  return cellsMoved({ x: doc?.x, y: doc?.y }, phaseStartOf(token), globalThis.canvas?.grid?.size ?? 100);
}

/** Unités visibles à n cases ou moins (sans l'unité elle-même). */
export function unitsWithin(token, n) {
  const o = tokenOffset(token);
  return canvas.tokens.placeables.filter(t => t !== token && !t.document.hidden && t.actor && isUnitActor(t.actor) && gridDistance(o, tokenOffset(t)) <= n
    && readUnit(t.actor, { token: t.document }).hp > 0);
}

/** Pur : case d'arrivée d'une cible repoussée d'une case par l'attaquant (positions en pixels, cases de taille size). */
export function pushCell(att, tgt, size) {
  const dx = Math.sign(Number(tgt.x) - Number(att.x));
  const dy = Math.sign(Number(tgt.y) - Number(att.y));
  if (!dx && !dy) return null;
  // À 1 case (Manhattan), un seul des deux axes bouge
  return { x: Number(tgt.x) + dx * size, y: Number(tgt.y) + dy * size };
}

/** Garde ferme pendant la phase de l'unité : elle n'a pas quitté sa case de départ. */
export function gardeFermeNow(token, phase) {
  if (phase !== phaseOf(token)) return false;
  const doc = token.document ?? token;
  return stayedPut({ x: doc.x, y: doc.y }, phaseStartOf(token));
}

/** Bonus de Mur de boucliers reçu par une unité : un allié adjacent avec le trait et assez de jetons. */
export function murDeBoucliers(token) {
  const R = TRAIT_RULES.murBoucliers;
  const src = allies(token).find(t => {
    const u = readUnit(t.actor, { token: t.document });
    return hasTrait(u, "Mur de boucliers") && u.jetons.bouclier >= R.jetons;
  });
  return src ? { def: R.def, by: src.name } : null;
}

/** Recueillement : aucun allié adjacent. */
export const recueillement = (token) => allies(token).length === 0;

/** Soldats qui peuvent s'interposer pour ce défenseur (alliés adjacents avec Interposition, debout). Le jet se fait à l'attaque. */
export function interposers(defTok) {
  return allies(defTok).filter(t => {
    const u = readUnit(t.actor, { token: t.document });
    return hasTrait(u, "Interposition") && u.hp > 0;
  });
}

/* ================================================================== */
/*  Phases                                                             */
/* ================================================================== */

async function heal(actor, amount, why, lines) {
  const u = readUnit(actor);
  const gain = healAmount(u.hp, effectiveStats(u).pvMax, amount);
  if (!gain) return;
  await actor.update({ [propPath("pv")]: u.hp + gain });
  lines.push(`${esc(actor.name)} récupère ${gain} PV (${why}).`);
}

/**
 * Traits de fin et de début de phase, appelés par « Fin de phase » après l'expiration des effets.
 * Fin de la phase de endingCamp : Garde ferme (+2 Déf jusqu'au début de sa prochaine phase), Lecture (+5 Mag pour sa prochaine phase),
 * remise à zéro de « a combattu » (Méditation). Début de la phase de l'autre camp : Bénédiction, Sermon, Méditation.
 */
export async function phaseTraits(endingCamp, lines = []) {
  const starting = otherCamp(endingCamp);
  const seen = new Set();
  const R = TRAIT_RULES;
  for (const t of canvas.tokens.placeables) {
    const actor = t.actor;
    if (!isUnitActor(actor) || seen.has(actor.uuid)) continue;
    seen.add(actor.uuid);
    const u = readUnit(actor, { token: t.document });
    if (u.hp <= 0) continue;
    const camp = phaseOf(t);
    if (camp === endingCamp) {
      if (hasTrait(u, "Garde ferme") && stayedPut({ x: t.document.x, y: t.document.y }, phaseStartOf(t))) {
        await replaceEffect(actor, "garde-ferme", timedEffectData({ kind: "bonus", name: `Garde ferme (+${R.gardeFerme.def} Déf)`, bonus: { def: R.gardeFerme.def }, expireCamp: starting, phases: 1, origin: "garde-ferme" }));
        lines.push(`${esc(actor.name)} : Garde ferme, +${R.gardeFerme.def} Déf jusqu'au début de sa prochaine phase.`);
      }
      if (hasTrait(u, "Lecture") && !t.document.getFlag(MODULE_ID, "acted")) {
        await replaceEffect(actor, "lecture", timedEffectData({ kind: "bonus", name: `Lecture (+${R.lecture.mag} Mag)`, bonus: { mag: R.lecture.mag }, expireCamp: endingCamp, phases: 1, origin: "lecture" }));
        lines.push(`${esc(actor.name)} : Lecture, +${R.lecture.mag} Mag pendant sa prochaine phase.`);
      }
      if (t.document.getFlag(MODULE_ID, "fought")) await t.document.setFlag(MODULE_ID, "fought", false);
      // Frénésie : −2 jetons Fureur à la fin de chacune de ses phases
      if (hasTrait(u, "Frénésie") && u.jetons.fureur > 0) {
        const left = Math.max(0, u.jetons.fureur - R.frenesie.perte);
        await actor.update({ [propPath("jet_fureur")]: left });
        lines.push(`${esc(actor.name)} : Frénésie, ${left} jeton${left > 1 ? "s" : ""} Fureur.`);
      }
    } else if (camp === starting) {
      if (hasTrait(u, "Soulagement") && !unitsWithin(t, R.soulagement.portee).length) await heal(actor, R.soulagement.pv, "Soulagement", lines);
      if (hasTrait(u, "Communion") && terrainUnderToken(t) === "foret") await heal(actor, R.communion.pv, "Communion", lines);
      if (hasTrait(u, "Escorte")) {
        const walkers = allies(t).filter(a => readUnit(a.actor, { token: a.document }).profil === "pied");
        for (const a of walkers) {
          await replaceEffect(a.actor, "escorte", timedEffectData({ kind: "bonus", name: `Escorte de ${actor.name} (+${R.escorte.mvt} Mvt)`, bonus: { mvt: R.escorte.mvt }, expireCamp: starting, phases: 1, origin: "escorte" }));
        }
        if (walkers.length) lines.push(`Escorte : ${walkers.map(a => esc(a.name)).join(", ")} gagne${walkers.length > 1 ? "nt" : ""} +${R.escorte.mvt} Mouvement pour la phase (${esc(actor.name)}).`);
      }
      if (hasTrait(u, "Méditation") && !t.document.getFlag(MODULE_ID, "fought")) await heal(actor, R.meditation.pv, "Méditation", lines);
      if (hasTrait(u, "Sermon") && allies(t).length) await heal(actor, R.sermon.pv, "Sermon", lines);
      if (hasTrait(u, "Bénédiction")) {
        for (const a of allies(t)) if (isUnitActor(a.actor)) await heal(a.actor, R.benediction.pv, `Bénédiction de ${actor.name}`, lines);
      }
    }
  }
  return lines;
}

async function replaceEffect(actor, origin, data) {
  for (const e of actor.effects ?? []) if (e.flags?.[MODULE_ID]?.origin === origin) await e.delete();
  await actor.createEmbeddedDocuments("ActiveEffect", [data]);
}

/* ================================================================== */
/*  Après un combat                                                    */
/* ================================================================== */

/**
 * Suites de combat des traits : Larcin (or au convoi), boutons Hantise et Barrel Roll dans le message,
 * « a combattu » pour Méditation. Renvoie { ops, lines, gold } ; l'or est ajouté par l'appelant.
 */
export async function afterCombatTraits(tok, f, result) {
  const ops = [];
  const lines = [];
  const st = result.state;
  let gold = 0;
  const exp = [];
  await advancedAfterCombat(tok, f, result, lines, exp);
  for (const k of ["A", "D"]) if (tok[k]?.document?.uuid) ops.push({ op: "update", uuid: tok[k].document.uuid, data: { [`flags.${MODULE_ID}.fought`]: true } });
  // Larcin : l'attaquant a initié et touché au moins une fois
  if (hasTrait(f.A.unit, "Larcin") && st.A.hits > 0 && tokenCamp(tok.A) === "joueurs") {
    gold = larcinGold(f.A.stats.stats.vit, f.D.stats.stats.vit);
    lines.push(gold > 0 ? `Larcin : ${esc(f.A.unit.name)} vole ${gold} or (écart de Vitesse ${f.A.stats.stats.vit - f.D.stats.stats.vit}).`
      : `Larcin : ${esc(f.D.unit.name)} est aussi rapide que ${esc(f.A.unit.name)}, rien à voler.`);
  }
  for (const k of ["A", "D"]) {
    const o = k === "A" ? "D" : "A";
    const offers = postCombatOffers({
      hasHantise: hasTrait(f[k].unit, "Hantise"), hasBarrel: hasTrait(f[k].unit, "Barrel Roll"),
      hpBefore: f[k].hp, hpAfter: st[k].hp, dodges: st[k].dodges, esprit: st[k].jetons.esprit, aile: st[k].jetons.aile,
      alive: st[k].hp > 0, foeAlive: st[o].hp > 0
    });
    const actor = tok[k]?.actor;
    if (!actor) continue;
    if (offers.includes("hantise")) {
      const R = TRAIT_RULES.hantise;
      lines.push(`<button type="button" class="fe-trait-btn" data-kind="hantise" data-actor="${esc(actor.uuid)}" data-target="${esc(tok[o].actor.uuid)}" data-camp="${otherCamp(phaseOf(tok[k]))}"><i class="fas fa-ghost"></i> Hantise (${R.jetons} Esprit) : ${esc(f[o].unit.name)} ${R.esq} Esq, ${R.res} Rés</button>`);
    }
    if (offers.includes("barrel")) {
      const R = TRAIT_RULES.barrelRoll;
      lines.push(`<button type="button" class="fe-trait-btn" data-kind="barrel" data-actor="${esc(actor.uuid)}"><i class="fas fa-feather"></i> Barrel Roll (${R.jetons} Ailé) : ${esc(f[k].unit.name)} se déplace de ${R.cases} cases</button>`);
    }
  }
  return { ops, lines, gold, exp };
}

/* ------------------------------------------------------------------ */
/*  Classes avancées : après le combat                                 */
/* ------------------------------------------------------------------ */

/** Pur : traits de classe avancée qui se déclenchent après un combat, pour le camp k. side : { … } ; renvoie des clés. */
export function advancedAfterOffers(s) {
  const out = [];
  if (s.alive && s.foeAlive && s.represailles && s.dmgTaken > 0) out.push("represailles");
  if (s.foeAlive && s.epines && s.isDefender && s.distance === 1) out.push("epines");
  if (s.alive && s.killed && s.soif) out.push("soif");
  if (s.killed && s.litanie) out.push("litanie");
  if (s.alive && s.killed && s.moisson && s.magicKill) out.push("moisson");
  if (s.alive && s.killed && s.premonition) out.push("premonition");
  if (s.alive && s.repli && s.distance >= 2) out.push("repli");
  return out;
}

/**
 * Dégâts hors combat (Représailles, Épines, Hache tournoyante) : PV, puis chute comme en combat
 * (Représailles et Épines ne font jamais tomber sous 1 PV : lethal false)
 * (blessure pour l'armée, vaincu pour les autres, butin des ennemis).
 */
export async function damageUnit(token, amount, why, lines, { lethal = true } = {}) {
  const actor = token?.actor;
  if (!actor || amount <= 0) return 0;
  const u = readUnit(actor, { token: token.document });
  if (u.hp <= 0) return 0;
  const dmg = Math.min(amount, lethal ? u.hp : u.hp - 1);
  if (dmg <= 0) return 0;
  const hp = u.hp - dmg;
  const data = { [propPath("pv")]: hp };
  const ops = [];
  if (hp <= 0 && tokenCamp(token) === "joueurs") data[propPath("blessures")] = u.wounds + 1;
  ops.push({ op: "update", uuid: actor.uuid, data });
  if (hp <= 0) ops.push({ op: "status", uuid: actor.uuid, statusId: CONFIG.specialStatusEffects?.DEFEATED ?? "dead", active: true, overlay: true });
  await applyOperations(ops);
  let txt = `${esc(token.name)} subit ${dmg} dégâts (${esc(why)}).`;
  if (hp <= 0) {
    txt += tokenCamp(token) === "joueurs" ? ` Il tombe : ${u.wounds + 1}e blessure.` : " Il est vaincu.";
    if (tokenCamp(token) === "ennemis") { const { dropOnDeath } = await import("./enemies.js"); await dropOnDeath(actor); }
  }
  lines.push(txt);
  return dmg;
}

async function addTokens(actor, kind, n) {
  const u = readUnit(actor);
  const v = Math.min(tokenMax(u, kind), (u.jetons[kind] ?? 0) + n);
  await actor.update({ [propPath(`jet_${kind}`)]: v });
  return v;
}

async function advancedAfterCombat(tok, f, result, lines, exp) {
  const st = result.state;
  const R = TRAIT_RULES;
  for (const k of ["A", "D"]) {
    const o = k === "A" ? "D" : "A";
    const unit = f[k].unit;
    const actor = tok[k]?.actor;
    if (!actor) continue;
    // Le coup fatal était-il magique ? (Moisson)
    const fatal = [...result.log].reverse().find(e => e.who === k && e.hit && !e.selfHit);
    const offers = advancedAfterOffers({
      alive: st[k].hp > 0, foeAlive: st[o].hp > 0, killed: !!result.fallen[o], isDefender: k === "D", distance: f.distance,
      dmgTaken: st[k].dmgTaken ?? 0, magicKill: !!fatal && (fatal.art ? !!f.A.art?.magicAttack : !!f[k].magicAttack),
      represailles: hasTrait(unit, "Représailles"), epines: hasTrait(unit, "Épines"), soif: hasTrait(unit, "Soif de sang"),
      litanie: hasTrait(unit, "Litanie"), moisson: hasTrait(unit, "Moisson"), premonition: hasTrait(unit, "Prémonition"), repli: hasTrait(unit, "Repli")
    });
    if (offers.includes("represailles")) await damageUnit(tok[o], R.represailles.degats, `Représailles de ${unit.name}`, lines, { lethal: false });
    if (offers.includes("epines")) await damageUnit(tok[o], R.epines.degats, `Épines de ${unit.name}`, lines, { lethal: false });
    if (offers.includes("soif")) {
      await heal(actor, R.soifDeSang.pv, "Soif de sang", lines);
      const v = await addTokens(actor, "fureur", R.soifDeSang.jetons);
      lines.push(`${esc(unit.name)} : Soif de sang, ${v} jetons Fureur.`);
    }
    if (offers.includes("litanie")) {
      for (const a of allies(tok[k])) if (isUnitActor(a.actor)) await heal(a.actor, R.litanie.pv, `Litanie de ${unit.name}`, lines);
    }
    if (offers.includes("moisson")) {
      await heal(actor, R.moisson.pv, "Moisson", lines);
      const v = await addTokens(actor, "esprit", R.moisson.jetons);
      lines.push(`${esc(unit.name)} : Moisson, ${v} jetons Esprit.`);
    }
    if (offers.includes("premonition") && tokenCamp(tok[k]) === "joueurs") {
      const tech = f[k].stats?.stats?.tech ?? 0;
      const roll = await new Roll("1d100").evaluate();
      const ok = roll.total <= tech;
      // L'EXP du combat (KO) est doublée : on lui ajoute une seconde fois la même somme
      const { combatExp } = await import("./experience.js");
      const gap = Number(f[o].unit.level ?? 1) - Number(unit.level ?? 1);
      const bonus = combatExp(gap, true) * (R.premonition.mult - 1);
      lines.push(`Prémonition de ${esc(unit.name)} : 1d100 = ${roll.total} (Tech ${tech})${ok ? `, EXP du combat doublée (+${bonus}).` : ", rien."}`);
      if (ok && bonus > 0) exp.push({ actor, amount: bonus, why: "Prémonition" });
    }
    if (offers.includes("repli")) {
      lines.push(`Repli : ${esc(unit.name)} peut se déplacer d'une case${hasTrait(unit, "Canto") || hasTrait(unit, "Canto inférieur") ? ", avant son Canto" : ""}.`);
    }
  }
  // Frénésie : à 10 jetons Fureur, la Folie (le crochet du MJ pose l'état)
}

/**
 * Effets des arts de combat après le combat : poison (Lame empoisonnée), malus (Brise-garde), entrave (Tir entravant, Racines),
 * soin des alliés (Prière), recul (Piétinement), rappel de Serres. Renvoie { ops, lines }.
 */
export function artAfterEffects(tok, f, result) {
  const ops = [];
  const lines = [];
  const art = f.A.art;
  const st = result.state;
  if (!art || !st.A.artUsed) return { ops, lines };
  const target = tok.D?.actor;
  const name = esc(f.D.unit.name);
  const untilA = otherCamp(phaseOf(tok.A));
  const alive = st.D.hp > 0 && !!target;
  if (st.A.artHit && alive) {
    if (art.poison) {
      if (isImmune(f.D.unit, "poison")) lines.push(`${name} est insensible au poison.`);
      else {
        for (const e of target.effects ?? []) if (e.statuses?.has?.(STATUS.poison.id)) ops.push({ op: "deleteEffect", uuid: e.uuid });
        ops.push({ op: "createEffect", uuid: target.uuid, data: timedEffectData({ kind: "poison", name: "Empoisonné", expireCamp: phaseOf(tok.D), phases: POISON.tours, origin: art.name }) });
        lines.push(`${art.name} : ${name} est empoisonné (−${POISON.degats} PV au début de chacune de ses phases pendant ${POISON.tours} tours).`);
      }
    }
    if (art.malus) {
      const origin = `art:${art.name}`;
      for (const e of target.effects ?? []) if (e.flags?.[MODULE_ID]?.origin === origin) ops.push({ op: "deleteEffect", uuid: e.uuid });
      const txt = Object.entries(art.malus).map(([k, v]) => `${v} ${k === "def" ? "Déf" : k}`).join(", ");
      ops.push({ op: "createEffect", uuid: target.uuid, data: timedEffectData({ kind: "malus", name: `${art.name} (${txt})`, bonus: { ...art.malus }, expireCamp: untilA, phases: 1, origin }) });
      lines.push(`${art.name} : ${name} a ${txt} jusqu'au début de la prochaine phase de ${esc(f.A.unit.name)}.`);
    }
    if (art.entrave) {
      for (const e of target.effects ?? []) if (e.statuses?.has?.(STATUS.entrave.id)) ops.push({ op: "deleteEffect", uuid: e.uuid });
      ops.push({ op: "createEffect", uuid: target.uuid, data: timedEffectData({ kind: "entrave", name: `Entravé (${art.name})`, expireCamp: untilA, phases: 1, origin: art.name }) });
      lines.push(`${art.name} : ${name} ne peut plus se déplacer jusqu'au début de la prochaine phase de ${esc(f.A.unit.name)}.`);
    }
    if (art.recul && tok.D?.document && tok.A?.document) {
      const size = canvas.grid.size;
      const cell = pushCell(tok.A.document, tok.D.document, size);
      const busy = cell && canvas.tokens.placeables.some(t => t !== tok.D && !t.document.hidden && t.document.x === cell.x && t.document.y === cell.y);
      const W = canvas.dimensions?.sceneRect ?? canvas.dimensions?.rect;
      const inside = cell && (!W || (cell.x >= W.x && cell.y >= W.y && cell.x < W.x + W.width && cell.y < W.y + W.height));
      if (cell && !busy && inside) {
        ops.push({ op: "update", uuid: tok.D.document.uuid, data: { x: cell.x, y: cell.y } });
        lines.push(`${art.name} : ${name} recule d'une case (vérifie que le terrain le permet).`);
      } else lines.push(`${art.name} : ${name} ne peut pas reculer (case occupée ou hors de la carte).`);
    }
    // Bouclier en avant : la cible recule d'une case et l'unité avance à sa place ; si la case est prise, 5 dégâts (sans tomber sous 1 PV)
    if (art.avance && tok.D?.document && tok.A?.document) {
      const size = canvas.grid.size;
      const cell = pushCell(tok.A.document, tok.D.document, size);
      const busy = cell && canvas.tokens.placeables.some(t => t !== tok.D && !t.document.hidden && t.document.x === cell.x && t.document.y === cell.y);
      const W = canvas.dimensions?.sceneRect ?? canvas.dimensions?.rect;
      const inside = cell && (!W || (cell.x >= W.x && cell.y >= W.y && cell.x < W.x + W.width && cell.y < W.y + W.height));
      if (cell && !busy && inside) {
        const from = { x: tok.D.document.x, y: tok.D.document.y };
        ops.push({ op: "update", uuid: tok.D.document.uuid, data: { x: cell.x, y: cell.y } });
        ops.push({ op: "update", uuid: tok.A.document.uuid, data: from });
        lines.push(`${art.name} : ${name} recule d'une case et ${esc(f.A.unit.name)} avance (vérifie que le terrain le permet).`);
      } else {
        const hp = Math.max(1, st.D.hp - art.bloque);
        if (hp < st.D.hp) ops.push({ op: "update", uuid: target.uuid, data: { [propPath("pv")]: hp } });
        lines.push(`${art.name} : ${name} ne peut pas reculer, personne ne bouge et il subit ${st.D.hp - hp} dégâts.`);
      }
    }
    if (art.serres) lines.push(`${art.name} : place ${name} sur une case adjacente à ${esc(f.A.unit.name)} où il peut se tenir.`);
  }
  if (art.priere && st.A.artDmg > 0) {
    const amount = Math.floor(st.A.artDmg / 4);
    const list = allies(tok.A);
    const parts = [];
    for (const a of list) {
      const u = readUnit(a.actor, { token: a.document });
      const gain = healAmount(u.hp, effectiveStats(u).pvMax, amount);
      if (!gain) continue;
      ops.push({ op: "update", uuid: a.actor.uuid, data: { [propPath("pv")]: u.hp + gain } });
      parts.push(`${esc(a.name)} +${gain} PV`);
    }
    lines.push(parts.length ? `${art.name} : ${parts.join(", ")}.` : `${art.name} : aucun allié adjacent à soigner.`);
  }
  return { ops, lines };
}

/* ------------------------------------------------------------------ */
/*  Classes avancées : menu d'action                                   */
/* ------------------------------------------------------------------ */

/** Ralliements et Rugissement que l'unité peut lancer. */
export function rallyOptions(token, unit) {
  return Object.keys(RALLIES).filter(n => hasTrait(unit, n)).map(n => ({ id: n, label: n, note: RALLIES[n].label }));
}

/** Ralliement (alliés) ou Rugissement (ennemis) à 2 cases ou moins, jusqu'au début de la prochaine phase de l'unité. Compte comme l'action. */
export async function useRally(token, name) {
  const r = RALLIES[name];
  if (!r) return;
  const n = TRAIT_RULES.ralliement.portee;
  const mine = tokenCamp(token);
  const list = unitsWithin(token, n).filter(t => r.cible === "allies" ? tokenCamp(t) === mine : (tokenCamp(t) !== mine && tokenCamp(t) !== "neutres" && mine !== "neutres"));
  const origin = `rally:${name}`;
  const ops = [];
  for (const t of list) {
    for (const e of t.actor.effects ?? []) if (e.flags?.[MODULE_ID]?.origin === origin) ops.push({ op: "deleteEffect", uuid: e.uuid });
    ops.push({ op: "createEffect", uuid: t.actor.uuid, data: timedEffectData({ kind: r.cible === "allies" ? "bonus" : "malus", name: `${name} (${r.label})`, bonus: { ...r.bonus }, expireCamp: otherCamp(phaseOf(token)), phases: 1, origin }) });
  }
  ops.push({ op: "update", uuid: token.document.uuid, data: { [`flags.${MODULE_ID}.acted`]: true } });
  await applyOperations(ops);
  ChatMessage.create({ speaker: ChatMessage.getSpeaker({ token: token.document }), content: `<div class="fe-chat"><h3>${esc(name)}</h3><p>${list.length ? `${list.map(t => esc(t.name)).join(", ")} : ${esc(r.label)} jusqu'au début de la prochaine phase de ${esc(token.name)}.` : "Personne à 2 cases ou moins."}</p></div>` });
}

/** Cibles d'Imposition (alliés adjacents blessés) et d'Engeance impie (Morts-vivants adjacents blessés). */
export function healTargets(token, unit, kind) {
  const trait = kind === "engeance" ? "Engeance impie" : "Imposition";
  if (!hasTrait(unit, trait)) return [];
  const pool = kind === "engeance" ? adjacent(token) : allies(token);
  return pool.filter(t => {
    const u = readUnit(t.actor, { token: t.document });
    if (kind === "engeance" && !hasKeyword(u, "mort-vivant")) return false;
    return u.hp > 0 && u.hp < effectiveStats(u).pvMax;
  });
}

/** Imposition (Mag/2) ou Engeance impie (5 + Mag/2) sur une unité adjacente, sans sceptre. Compte comme l'action. */
export async function useHealTrait(token, target, kind) {
  const u = readUnit(token.actor, { token: token.document });
  const mag = effectiveStats(u).mag;
  const amount = (kind === "engeance" ? TRAIT_RULES.engeance.base : 0) + Math.floor(mag / 2);
  const lines = [];
  await heal(target.actor, amount, kind === "engeance" ? "Engeance impie" : "Imposition", lines);
  await applyOperations([{ op: "update", uuid: token.document.uuid, data: { [`flags.${MODULE_ID}.acted`]: true } }]);
  ChatMessage.create({ speaker: ChatMessage.getSpeaker({ token: token.document }), content: `<div class="fe-chat"><h3>${kind === "engeance" ? "Engeance impie" : "Imposition"}</h3><p>${lines.join(" ") || `${esc(target.name)} n'a pas besoin de soin.`}</p></div>` });
}

/** Hache tournoyante possible : le trait et au moins 1 jeton Fureur. */
export const canWhirl = (unit) => hasTrait(unit, "Hache tournoyante") && unit.jetons.fureur > 0;

/** Hache tournoyante : n jetons Fureur (1 à 4), 2 dégâts par jeton à chaque unité adjacente, alliés compris. Compte comme l'action. */
export async function useWhirl(token) {
  const u = readUnit(token.actor, { token: token.document });
  const R = TRAIT_RULES.hacheTournoyante;
  const max = Math.min(R.max, u.jetons.fureur);
  if (max <= 0) return ui.notifications.warn(`${token.name} n'a pas de jeton Fureur.`);
  const n = await foundry.applications.api.DialogV2.wait({
    window: { title: "Hache tournoyante" },
    content: `<p>Jetons Fureur à dépenser (${R.degats} dégâts par jeton à chaque unité adjacente, alliés compris) :</p><select name="n">${Array.from({ length: max }, (_, i) => `<option value="${i + 1}" ${i + 1 === max ? "selected" : ""}>${i + 1} (${(i + 1) * R.degats} dégâts)</option>`).join("")}</select>`,
    buttons: [{ action: "ok", label: "Frapper", default: true, callback: (e, b) => Number(b.form.elements.n.value) }, { action: "cancel", label: "Annuler" }],
    rejectClose: false
  }).catch(() => null);
  if (!Number.isFinite(n) || n <= 0) return;
  const targets = adjacent(token);
  await applyOperations([
    { op: "update", uuid: token.actor.uuid, data: { [propPath("jet_fureur")]: u.jetons.fureur - n } },
    { op: "update", uuid: token.document.uuid, data: { [`flags.${MODULE_ID}.acted`]: true } }
  ]);
  const lines = [];
  for (const t of targets) await damageUnit(t, n * R.degats, "Hache tournoyante", lines);
  ChatMessage.create({ speaker: ChatMessage.getSpeaker({ token: token.document }), content: `<div class="fe-chat"><h3>Hache tournoyante</h3><p>${esc(token.name)} dépense ${n} jeton${n > 1 ? "s" : ""} Fureur.</p>${lines.length ? `<ul>${lines.map(l => `<li>${l}</li>`).join("")}</ul>` : "<p>Personne autour.</p>"}</div>` });
}

/** Clé du tour et de la phase en cours (Permutation : une fois par tour). */
function turnKey() {
  const b = globalThis.canvas?.scene?.flags?.[MODULE_ID]?.battle ?? {};
  return `${b.turn ?? 1}-${b.seq ?? 0}`;
}

/** Alliés adjacents avec qui échanger sa place (Permutation, une fois par tour). */
export function swapTargets(token, unit) {
  if (!hasTrait(unit, "Permutation") || token.document.getFlag(MODULE_ID, "permutation") === turnKey()) return [];
  return allies(token);
}

/** Permutation : les deux jetons échangent leur case ; l'unité peut encore agir. */
export async function useSwap(token, ally) {
  const a = token.document, b = ally.document;
  await applyOperations([
    { op: "update", uuid: a.uuid, data: { x: b.x, y: b.y, [`flags.${MODULE_ID}.permutation`]: turnKey() } },
    { op: "update", uuid: b.uuid, data: { x: a.x, y: a.y } }
  ]);
  ChatMessage.create({ speaker: ChatMessage.getSpeaker({ token: a }), content: `<div class="fe-chat"><p>Permutation : ${esc(token.name)} et ${esc(ally.name)} échangent leur place.</p></div>` });
}

/* ------------------------------------------------------------------ */
/*  Classes avancées : début de bataille et Frénésie                   */
/* ------------------------------------------------------------------ */

/** Pur : jetons de départ d'une unité pour une nouvelle bataille (Carapace : 3 Bouclier, Vent arrière : 3 Ailé). */
export function battleStartTokens(unit) {
  const R = TRAIT_RULES;
  return {
    bouclier: hasTrait(unit, "Carapace") ? R.carapace.jetons : 0,
    aile: hasTrait(unit, "Vent arrière") ? R.ventArriere.jetons : 0,
    esprit: 0, fureur: 0
  };
}

/** Contrat : 1d6 contrats pour chaque Assassin de la scène qui a le trait. Renvoie les lignes du message. */
export async function rollContracts() {
  const lines = [];
  const seen = new Set();
  for (const t of canvas?.tokens?.placeables ?? []) {
    if (!t.actor || !isUnitActor(t.actor) || seen.has(t.actor.uuid)) continue;
    seen.add(t.actor.uuid);
    const u = readUnit(t.actor, { token: t.document });
    if (!hasTrait(u, "Contrat")) continue;
    const roll = await new Roll("1d6").evaluate();
    lines.push(`${esc(t.name)} : ${roll.total} contrat${roll.total > 1 ? "s" : ""} (50 + Tech = ${50 + effectiveStats(u).tech} or par ennemi sous contrat tué). Le MJ désigne les cibles.`);
  }
  return lines;
}

/** Pur : état de Folie de la Frénésie selon les jetons Fureur : "on" (poser), "off" (retirer) ou null. */
export function frenzyChange(fureur, mad) {
  const R = TRAIT_RULES.frenesie;
  if (!mad && fureur >= R.folie) return "on";
  if (mad && fureur <= R.sain) return "off";
  return null;
}

/** Pose ou retire la Folie de la Frénésie (MJ actif). */
async function syncFrenzy(actor) {
  const u = readUnit(actor);
  if (!hasTrait(u, "Frénésie")) return;
  const mine = (actor.effects ?? []).filter(e => e.flags?.[MODULE_ID]?.origin === "frenesie");
  const change = frenzyChange(u.jetons.fureur, mine.length > 0);
  if (change === "on") {
    await actor.createEmbeddedDocuments("ActiveEffect", [timedEffectData({ kind: "folie", name: "Folie (Frénésie)", expireCamp: "", phases: 1, origin: "frenesie" })]);
    ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor }), content: `<div class="fe-chat"><p>${esc(actor.name)} est pris de <b>Folie</b> (10 jetons Fureur) : il attaque l'unité la plus proche jusqu'à retomber à ${TRAIT_RULES.frenesie.sain} jetons.</p></div>` });
  } else if (change === "off") {
    for (const e of mine) await e.delete();
    ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor }), content: `<div class="fe-chat"><p>${esc(actor.name)} retrouve ses esprits.</p></div>` });
  }
}

/** Clic sur un bouton de trait dans le chat (Hantise, Barrel Roll). */
async function onTraitButton(btn) {
  const actor = await fromUuid(btn.dataset.actor);
  if (!actor) return ui.notifications.warn("Unité introuvable.");
  if (!actor.isOwner && !game.user.isGM) return ui.notifications.warn(`Seul le joueur de ${actor.name} ou le MJ peut l'utiliser.`);
  const u = readUnit(actor);
  const kind = btn.dataset.kind;
  const ops = [];
  let text = "";
  if (kind === "hantise") {
    const R = TRAIT_RULES.hantise;
    if (u.jetons.esprit < R.jetons) return ui.notifications.warn(`${actor.name} n'a plus ${R.jetons} jetons Esprit.`);
    const target = await fromUuid(btn.dataset.target);
    if (!target) return ui.notifications.warn("Cible introuvable.");
    ops.push({ op: "update", uuid: actor.uuid, data: { [propPath("jet_esprit")]: u.jetons.esprit - R.jetons } });
    for (const e of target.effects ?? []) if (e.flags?.[MODULE_ID]?.origin === "hantise") ops.push({ op: "deleteEffect", uuid: e.uuid });
    ops.push({ op: "createEffect", uuid: target.uuid, data: timedEffectData({ kind: "malus", name: `Hantise (${R.esq} Esq, ${R.res} Rés)`, bonus: { esq: R.esq, res: R.res }, expireCamp: btn.dataset.camp, phases: 1, origin: "hantise" }) });
    text = `${esc(actor.name)} hante ${esc(target.name)} : ${R.esq} Esq et ${R.res} Rés jusqu'au début de sa prochaine phase.`;
  } else if (kind === "barrel") {
    const R = TRAIT_RULES.barrelRoll;
    if (u.jetons.aile < R.jetons) return ui.notifications.warn(`${actor.name} n'a plus ${R.jetons} jetons Ailé.`);
    ops.push({ op: "update", uuid: actor.uuid, data: { [propPath("jet_aile")]: u.jetons.aile - R.jetons } });
    text = `${esc(actor.name)} fait un Barrel Roll : il peut se déplacer de ${R.cases} cases.`;
  } else return;
  await applyOperations(ops);
  btn.disabled = true;
  ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor }), content: `<div class="fe-chat"><p>${text}</p></div>` });
}

/* ================================================================== */
/*  Capacités spéciales du menu d'action                               */
/* ================================================================== */

/** Cibles de Siphon : ennemis adjacents, si l'unité a le trait et assez de jetons Esprit. */
export function siphonTargets(token, unit) {
  if (!hasTrait(unit, "Siphon") || unit.jetons.esprit < TRAIT_RULES.siphon.jetons) return [];
  return foes(token).filter(t => readUnit(t.actor, { token: t.document }).hp > 0);
}

/** Siphon : 5 dégâts à un ennemi adjacent (jamais sous 1 PV), 5 PV pour le Shaman, 5 jetons Esprit. Compte comme l'action. */
export async function useSiphon(token, target) {
  const R = TRAIT_RULES.siphon;
  const u = readUnit(token.actor, { token: token.document });
  const v = readUnit(target.actor, { token: target.document });
  if (u.jetons.esprit < R.jetons) return ui.notifications.warn(`${token.name} n'a pas ${R.jetons} jetons Esprit.`);
  const dmg = Math.min(R.degats, Math.max(0, v.hp - 1));
  const gain = healAmount(u.hp, effectiveStats(u).pvMax, R.soin);
  await applyOperations([
    { op: "update", uuid: token.actor.uuid, data: { [propPath("jet_esprit")]: u.jetons.esprit - R.jetons, [propPath("pv")]: u.hp + gain } },
    { op: "update", uuid: target.actor.uuid, data: { [propPath("pv")]: v.hp - dmg } },
    { op: "update", uuid: token.document.uuid, data: { [`flags.${MODULE_ID}.acted`]: true } }
  ]);
  ChatMessage.create({ speaker: ChatMessage.getSpeaker({ token: token.document }), content: `<div class="fe-chat"><h3>Siphon</h3><p>${esc(target.name)} subit ${dmg} dégâts, ${esc(token.name)} récupère ${gain} PV (−${R.jetons} Esprit).</p></div>` });
}

/** Unité portée par ce jeton (Transport), ou null. */
export const carriedOf = (token) => token.document.getFlag(MODULE_ID, "carrying") ?? null;

/** Alliés adjacents que l'unité peut porter : aucun depuis le retrait de Transport. */
export function rescueTargets(token, unit) {
  // Transport est retiré (0.11.0) : plus de nouveau portage. Un allié déjà porté peut encore être posé (placeTargets).
  return [];
}

/** Cases libres adjacentes où poser l'allié porté : [{ id, label, x, y }]. */
export function dropCells(token) {
  if (!carriedOf(token)) return [];
  const size = canvas.grid.size;
  const { x, y } = token.document;
  const busy = new Set(canvas.tokens.placeables.filter(t => !t.document.hidden).map(t => `${t.document.x},${t.document.y}`));
  const dirs = [["nord", "Au nord", 0, -1], ["sud", "Au sud", 0, 1], ["ouest", "À l'ouest", -1, 0], ["est", "À l'est", 1, 0]];
  const W = canvas.dimensions?.sceneRect ?? canvas.dimensions?.rect;
  return dirs.map(([id, label, dx, dy]) => ({ id, label, note: "", x: x + dx * size, y: y + dy * size }))
    .filter(c => !busy.has(`${c.x},${c.y}`) && (!W || (c.x >= W.x && c.y >= W.y && c.x < W.x + W.width && c.y < W.y + W.height)));
}

/** Récupérer un allié : il disparaît de la carte, porté par l'unité. Compte comme l'action. */
export async function rescueAlly(token, ally) {
  await applyOperations([
    { op: "update", uuid: ally.document.uuid, data: { hidden: true, [`flags.${MODULE_ID}.carriedBy`]: token.document.id } },
    { op: "update", uuid: token.document.uuid, data: { [`flags.${MODULE_ID}.carrying`]: ally.document.id, [`flags.${MODULE_ID}.acted`]: true } }
  ]);
  ChatMessage.create({ speaker: ChatMessage.getSpeaker({ token: token.document }), content: `<div class="fe-chat"><p>${esc(token.name)} récupère ${esc(ally.name)}.</p></div>` });
}

/** Placer l'allié porté sur une case libre adjacente. Compte comme l'action. */
export async function dropAlly(token, cell) {
  const id = carriedOf(token);
  const ally = id ? canvas.scene.tokens.get(id) : null;
  const ops = [{ op: "update", uuid: token.document.uuid, data: { [`flags.${MODULE_ID}.carrying`]: null, [`flags.${MODULE_ID}.acted`]: true } }];
  if (ally) ops.push({ op: "update", uuid: ally.uuid, data: { hidden: false, x: cell.x, y: cell.y, [`flags.${MODULE_ID}.carriedBy`]: null } });
  await applyOperations(ops);
  if (ally) ChatMessage.create({ speaker: ChatMessage.getSpeaker({ token: token.document }), content: `<div class="fe-chat"><p>${esc(token.name)} pose ${esc(ally.name)}.</p></div>` });
}

export function registerTraitHooks() {
  Hooks.on("updateActor", (actor, changes) => {
    if (game.user.id !== activeGM()?.id || !isUnitActor(actor)) return;
    const p = changes?.system?.props ?? changes?.system;
    if (p && "jet_fureur" in p) syncFrenzy(actor).catch(err => console.error(`${MODULE_ID} | Frénésie`, err));
  });
  globalThis.document?.addEventListener("click", (ev) => {
    const btn = ev.target?.closest?.(".fe-trait-btn");
    if (!btn || btn.disabled) return;
    ev.preventDefault();
    onTraitButton(btn).catch(err => console.error(`${MODULE_ID} | trait`, err));
  });
}
