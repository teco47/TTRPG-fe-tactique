/**
 * FE Tactique – traits automatisés de la révision du 18/12/2026 :
 * effets de début et de fin de phase (Garde ferme, Lecture, Méditation, Bénédiction, Sermon),
 * suites de combat (Larcin, Hantise, Barrel Roll) et capacités spéciales du menu d'action (Siphon, Transport).
 */
import { MODULE_ID, TRAIT_RULES, isUnitActor, propsOf, propPath } from "./config.js";
import { readUnit, effectiveStats, hasTrait, gridDistance } from "./engine.js";
import { tokenOffset } from "./terrain.js";
import { applyOperations } from "./socket.js";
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

/** Soldats qui peuvent s'interposer pour ce défenseur (alliés adjacents avec Interposition et 10 jetons Bouclier). */
export function interposers(defTok) {
  return allies(defTok).filter(t => {
    const u = readUnit(t.actor, { token: t.document });
    return hasTrait(u, "Interposition") && u.jetons.bouclier >= TRAIT_RULES.interposition.jetons && u.hp > 0;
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
    } else if (camp === starting) {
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
export function afterCombatTraits(tok, f, result) {
  const ops = [];
  const lines = [];
  const st = result.state;
  let gold = 0;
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
  return { ops, lines, gold };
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

/** Alliés adjacents que l'unité peut porter (elle a Transport et ne porte personne). */
export function rescueTargets(token, unit) {
  if (!hasTrait(unit, "Transport") || carriedOf(token)) return [];
  return allies(token).filter(t => !carriedOf(t));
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
  globalThis.document?.addEventListener("click", (ev) => {
    const btn = ev.target?.closest?.(".fe-trait-btn");
    if (!btn || btn.disabled) return;
    ev.preventDefault();
    onTraitButton(btn).catch(err => console.error(`${MODULE_ID} | trait`, err));
  });
}
