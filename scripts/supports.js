/**
 * FE Tactique – soutiens entre unités (règle du 17/12/2026).
 *
 * - Le MJ définit l'arbre des relations (qui peut se lier avec qui). Chaque relation a un rang (possible, C, B, A, S)
 *   et une jauge de points qui la fait monter d'un rang en fin de chapitre.
 * - Points : +1 avec chaque allié lié à 2 cases ou moins à chaque combat (attaque ou défense) et à chaque sceptre,
 *   +5 en fin de chapitre avec chaque partenaire déployé, +15 pour le groupe de soutien choisi par le MJ.
 * - Chaque unité a un profil de soutien (5 points fixés à la création) : ce qu'elle offre à ses partenaires,
 *   multiplié par le rang (C ×1, B ×1,5, A ×2, S ×2,5).
 * - En combat, une unité reçoit le bonus de tous ses partenaires à 2 cases ou moins, additionné, arrondi au supérieur,
 *   puis plafonné (+15/+5 ; Camaraderie +25/+7 ; Amitié +40/+10).
 * Stockage dans les drapeaux de l'acteur (des deux côtés de la relation) :
 *   flags.fe-tactique.supports = { idActeur: rang }, supportPts = { idActeur: points }, supportLock = { idActeur: true }.
 */
import { MODULE_ID, SUPPORT_RANKS, SUPPORT_RANGE, SUPPORT_GAINS, SUPPORT_LINES, SUPPORT_MULTIPLIERS, SUPPORT_PROFILE_POINTS, SUPPORT_LINE_MAX, isUnitActor, propsOf, propPath } from "./config.js";
import {
  readUnit, readPartners, readSupportPoints, readSupportFrozen, supportBonus, supportBonusText, supportRankIndex,
  receivedSupport, supportGauge, supportRankUp, supportThresholds, gridDistance
} from "./engine.js";
import { tokenOffset } from "./terrain.js";
import { applyOperations } from "./socket.js";

const esc = (s) => foundry.utils.escapeHTML ? foundry.utils.escapeHTML(String(s ?? "")) : String(s ?? "");
const DialogV2 = () => foundry.applications.api.DialogV2;
const rankLabel = (r) => r || "possible";
const STAT_SHORT = { esq: "Esq", prec: "Préc", crit: "Crit", atq: "Atq", def: "Déf", res: "Rés" };

/** Identifiant de l'acteur du monde derrière un jeton (lié ou non). */
export function tokenActorId(token) {
  const doc = token?.document ?? token;
  return doc?.actorId ?? token?.actor?.id ?? null;
}

function isDefeated(token) {
  const actor = token.actor;
  const dead = CONFIG.specialStatusEffects?.DEFEATED ?? "dead";
  if (actor?.statuses?.has?.(dead)) return true;
  const hp = Number(propsOf(actor)?.pv);
  return Number.isFinite(hp) && hp <= 0;
}

function sameSide(a, b) {
  return (a.document?.disposition ?? a.disposition) === (b.document?.disposition ?? b.disposition);
}

/** Les soutiens jouent pour l'armée, et pour un ennemi seulement si « Soutiens actifs » est coché. */
export function supportsActive(actor) {
  const p = propsOf(actor) ?? {};
  return p.role !== "ennemi" || p.sout_actifs === true || p.sout_actifs === "true";
}

/** Alliés liés à `token`, du même camp, visibles, debout, à 2 cases ou moins (rang quelconque, « possible » compris). */
function nearbyRelations(token, exclude = []) {
  if (!token?.actor || !globalThis.canvas?.tokens) return [];
  const partners = readPartners(token.actor);
  if (!Object.keys(partners).length) return [];
  const o = tokenOffset(token);
  const out = [];
  const seen = new Set();
  for (const t of canvas.tokens.placeables) {
    if (t === token || exclude.includes(t) || t.document.hidden || !isUnitActor(t.actor)) continue;
    if (!sameSide(t, token) || isDefeated(t)) continue;
    const id = tokenActorId(t);
    if (!(id in partners) || seen.has(id) || id === tokenActorId(token)) continue;
    const distance = gridDistance(o, tokenOffset(t));
    if (distance > SUPPORT_RANGE) continue;
    seen.add(id);
    out.push({ id: t.id, actorId: id, token: t, name: t.name, rank: partners[id], distance });
  }
  return out;
}

/**
 * Partenaires qui soutiennent une unité dans un combat : relation de rang C ou plus, à 2 cases ou moins.
 * Triés du rang le plus haut au plus bas. exclude : jetons à ignorer (l'adversaire).
 */
export function supportOptions(token, { exclude = [] } = {}) {
  if (!token?.actor || !supportsActive(token.actor)) return [];
  return nearbyRelations(token, exclude)
    .filter(p => p.rank && supportsActive(p.token.actor))
    .map(p => {
      const bonus = supportBonus(readUnit(p.token.actor, { token: p.token.document }), p.rank);
      return { ...p, unit: readUnit(p.token.actor, { token: p.token.document }), bonus, text: supportBonusText(bonus) };
    })
    .sort((a, b) => supportRankIndex(b.rank) - supportRankIndex(a.rank) || a.distance - b.distance);
}

/**
 * Soutien reçu par une unité dans un combat : tous ses partenaires à portée, additionnés et plafonnés.
 * Retourne null s'il n'y a aucun partenaire, sinon { partners, bonus, capped, caps, text, names }.
 */
export function combatSupport(token, exclude = []) {
  const partners = supportOptions(token, { exclude });
  if (!partners.length) return null;
  const unit = readUnit(token.actor, { token: token.document });
  const r = receivedSupport(unit, partners.map(p => ({ unit: p.unit, rank: p.rank })));
  const names = partners.map(p => `${p.name} (${p.rank})`).join(", ");
  const cappedTxt = r.capped.length ? ` · plafond atteint en ${r.capped.map(k => STAT_SHORT[k]).join(", ")}` : "";
  return { partners, bonus: r.bonus, capped: r.capped, caps: r.caps, names, text: `${supportBonusText(r.bonus)}${cappedTxt}` };
}

/* ------------------------------------------------------------------ */
/*  Jauges : gains de points                                           */
/* ------------------------------------------------------------------ */

/** Clé d'une paire, indépendante de l'ordre. */
const pairKey = (a, b) => [a, b].sort().join("|");

/**
 * Opérations qui ajoutent des points à des paires (des deux côtés). gains : [[idA, idB, points]].
 * Les paires gelées (progression bloquée par le MJ) et les relations au rang S sont ignorées.
 */
export function supportGainOps(gains) {
  const sum = new Map();
  for (const [a, b, n] of gains) {
    if (!a || !b || a === b || !n) continue;
    const k = pairKey(a, b);
    sum.set(k, (sum.get(k) ?? 0) + n);
  }
  const ops = [];
  const applied = [];
  for (const [k, n] of sum) {
    const [a, b] = k.split("|").map(id => game.actors?.get(id));
    if (!a || !b) continue;
    const partners = readPartners(a);
    if (!(b.id in partners) || readSupportFrozen(a)[b.id] || readSupportFrozen(b)[a.id] || partners[b.id] === "S") continue;
    const pts = Math.max(readSupportPoints(a)[b.id] ?? 0, readSupportPoints(b)[a.id] ?? 0) + n;
    ops.push(...pairOps(a, b, { points: pts }));
    applied.push({ a, b, gain: n, points: pts });
  }
  return { ops, applied };
}

/** Points d'une action (combat ou sceptre) : +1 entre l'unité et chaque allié lié à 2 cases ou moins. */
export function actionGains(token, exclude = []) {
  if (!token?.actor || !supportsActive(token.actor) || propsOf(token.actor)?.role === "ennemi") return [];
  const me = tokenActorId(token);
  return nearbyRelations(token, exclude)
    .filter(p => propsOf(p.token.actor)?.role !== "ennemi")
    .map(p => [me, p.actorId, SUPPORT_GAINS.action]);
}

/** Applique les points de soutien d'un combat ou d'un sceptre ; renvoie une ligne pour le chat (ou ""). */
export async function awardSupportPoints(tokens, exclude = []) {
  try {
    const gains = tokens.flatMap(t => actionGains(t, exclude));
    if (!gains.length) return "";
    const { ops, applied } = supportGainOps(gains);
    if (!ops.length) return "";
    await applyOperations(ops);
    const t = supportThresholds();
    return applied.map(x => {
      const rank = readPartners(x.a)[x.b.id];
      const g = supportGauge(rank, x.points, t);
      return `${esc(x.a.name)} & ${esc(x.b.name)} +${x.gain}${g.next ? ` (${g.points}/${g.need} vers ${g.next})` : ""}`;
    }).join(" · ");
  } catch (err) {
    console.warn(`${MODULE_ID} | points de soutien`, err);
    return "";
  }
}

/* ------------------------------------------------------------------ */
/*  Fin de chapitre                                                    */
/* ------------------------------------------------------------------ */

/** Paires de relations de l'armée (une fois chacune) : [{ a, b, rank, points, frozen }]. */
export function armyPairs() {
  const actors = (game.actors?.contents ?? [...(game.actors ?? [])]).filter(a => isUnitActor(a) && propsOf(a)?.role !== "ennemi");
  const seen = new Set();
  const out = [];
  for (const a of actors) {
    const partners = readPartners(a);
    for (const id of Object.keys(partners)) {
      const b = game.actors.get(id);
      if (!b || !isUnitActor(b) || propsOf(b)?.role === "ennemi") continue;
      const k = pairKey(a.id, b.id);
      if (seen.has(k)) continue;
      seen.add(k);
      out.push({
        a, b, rank: partners[id],
        points: Math.max(readSupportPoints(a)[id] ?? 0, readSupportPoints(b)[a.id] ?? 0),
        frozen: !!(readSupportFrozen(a)[id] || readSupportFrozen(b)[a.id])
      });
    }
  }
  return out.sort((x, y) => x.a.name.localeCompare(y.a.name) || x.b.name.localeCompare(y.b.name));
}

/** Le rang S est-il unique (réglage du monde) ? */
function uniqueS() {
  try { return !!game.settings.get(MODULE_ID, "supportUniqueS"); } catch { return false; }
}

/**
 * Fin de chapitre : +5 aux paires dont les deux unités étaient déployées, +15 au groupe de soutien,
 * puis chaque jauge pleine fait monter sa paire d'un rang (surplus reporté). Renvoie le HTML du résumé.
 * deployed : acteurs déployés ; group : clé de paire « idA|idB » ou "".
 */
export async function endOfChapterSupports(deployed, group = "") {
  const ids = new Set(deployed.map(a => a.id));
  const pairs = armyPairs();
  const thresholds = supportThresholds();
  const lines = [];
  const ranked = [];
  const sOwners = new Set(pairs.filter(p => p.rank === "S").flatMap(p => [p.a.id, p.b.id]));
  const ops = [];
  for (const p of pairs) {
    let gain = 0;
    if (ids.has(p.a.id) && ids.has(p.b.id)) gain += SUPPORT_GAINS.chapter;
    if (group && pairKey(p.a.id, p.b.id) === group) gain += SUPPORT_GAINS.group;
    if (p.frozen || p.rank === "S") gain = 0;
    let points = p.points + gain;
    let rank = p.rank;
    let note = "";
    const next = supportRankUp(rank, points, { thresholds, blocked: p.frozen });
    if (next.up) {
      if (next.rank === "S" && uniqueS() && (sOwners.has(p.a.id) || sOwners.has(p.b.id))) note = "jauge pleine, mais rang S unique déjà pris";
      else {
        rank = next.rank; points = next.points;
        if (rank === "S") { sOwners.add(p.a.id); sOwners.add(p.b.id); }
        ranked.push(`${esc(p.a.name)} & ${esc(p.b.name)} : <b>rang ${rank}</b>`);
      }
    }
    if (!gain && rank === p.rank && points === p.points) continue;
    ops.push(...pairOps(p.a, p.b, { rank, points }));
    const g = supportGauge(rank, points, thresholds);
    lines.push(`<li>${esc(p.a.name)} & ${esc(p.b.name)}${gain ? ` +${gain}` : ""} : ${rankLabel(rank)}${g.next ? `, ${g.points}/${g.need} vers ${g.next}` : ""}${note ? ` (${note})` : ""}</li>`);
  }
  if (ops.length) await applyOperations(ops);
  const up = ranked.length
    ? `<p>Nouveaux rangs (une conversation à jouer au camp) : ${ranked.join(" · ")}.</p>`
    : "<p>Aucune paire ne monte de rang ce chapitre.</p>";
  return `<h4>Soutiens</h4>${lines.length ? `<ul>${lines.join("")}</ul>` : "<p>Aucun point de soutien gagné.</p>"}${up}`;
}

/* ------------------------------------------------------------------ */
/*  Fiche                                                              */
/* ------------------------------------------------------------------ */

/** Relations d'une unité pour la fiche : partenaire, rang, jauge, ce qu'il offre et ce qu'on lui offre. */
export function supportRows(actor) {
  const partners = readPartners(actor);
  const points = readSupportPoints(actor);
  const frozen = readSupportFrozen(actor);
  const thresholds = supportThresholds();
  const me = readUnit(actor);
  return Object.keys(partners).map(id => {
    const other = game.actors?.get(id);
    if (!other) return null;
    const rank = partners[id];
    const g = supportGauge(rank, points[id] ?? 0, thresholds);
    return {
      id, name: other.name, img: other.img, rank: rankLabel(rank), rankIndex: supportRankIndex(rank),
      gives: rank ? supportBonusText(supportBonus(readUnit(other), rank)) : "—",
      takes: rank ? supportBonusText(supportBonus(me, rank)) : "—",
      gauge: g.next ? `${g.points} / ${g.need} vers ${g.next}` : "rang maximum",
      pct: g.pct, full: g.full, max: !g.next, frozen: !!frozen[id]
    };
  }).filter(Boolean).sort((a, b) => b.rankIndex - a.rankIndex || a.name.localeCompare(b.name));
}

/** Tableau HTML des relations (fenêtre des joueurs, panneau d'unité). */
export function supportListHtml(actor) {
  const rows = supportRows(actor);
  if (!rows.length) return "<i>Aucune relation. Le MJ les ajoute avec « 🤝 Gérer les soutiens ».</i>";
  return `<table class="fe-sout-list"><tr><th>Partenaire</th><th>Rang</th><th>Jauge</th><th>Il t’offre</th><th>Tu lui offres</th></tr>${rows.map(r =>
    `<tr><td>${esc(r.name)}</td><td><b>${esc(r.rank)}</b></td><td>${r.frozen ? "🔒 " : ""}${esc(r.gauge)}</td><td>${esc(r.gives)}</td><td>${esc(r.takes)}</td></tr>`).join("")}</table>`;
}

/** Tableau du profil : une ligne par stat, une colonne par rang. */
export function supportProfileRows(unit) {
  return Object.entries(SUPPORT_LINES).map(([k, l]) => {
    const n = Number(unit.support?.lines?.[k]) || 0;
    return {
      key: k, label: l.label, points: n, name: `system.sout_${k}`,
      ranks: SUPPORT_RANKS.map(r => ({ rank: r, value: n ? `+${Math.ceil(n * l.par * SUPPORT_MULTIPLIERS[r] - 1e-9)}` : "—" }))
    };
  });
}

/* ------------------------------------------------------------------ */
/*  Profil : validation et remise à zéro                               */
/* ------------------------------------------------------------------ */

function pickActor(actor) {
  if (actor) return actor;
  return canvas?.tokens?.controlled?.[0]?.actor ?? game.user.character ?? null;
}

/** Verrouille le profil de soutien (les points ne se modifient plus, sauf remise à zéro par le MJ). */
export async function lockSupportProfile(actor) {
  actor = pickActor(actor);
  if (!isUnitActor(actor)) return;
  const u = readUnit(actor);
  const used = Object.values(u.support.lines).reduce((s, v) => s + v, 0);
  const total = SUPPORT_PROFILE_POINTS + (Number(u.support.extra) || 0);
  if (Object.values(u.support.lines).some(v => v > SUPPORT_LINE_MAX)) return ui.notifications.warn(`${SUPPORT_LINE_MAX} points au plus par ligne.`);
  if (used > total) return ui.notifications.warn(`${used - total} point(s) de trop dans le profil.`);
  if (used < total) {
    const ok = await DialogV2().confirm({
      window: { title: `Profil de soutien – ${actor.name}` },
      content: `<p>Il reste <b>${total - used}</b> point(s) à placer. Valider quand même ? Seul le MJ pourra ensuite modifier le profil.</p>`,
      rejectClose: false
    }).catch(() => false);
    if (!ok) return;
  }
  await actor.setFlag(MODULE_ID, "supportProfileLocked", true);
}

/** MJ : remet le profil à zéro et le déverrouille. */
export async function resetSupportProfile(actor) {
  actor = pickActor(actor);
  if (!isUnitActor(actor) || !game.user.isGM) return;
  const ok = await DialogV2().confirm({
    window: { title: `Profil de soutien – ${actor.name}` },
    content: "<p>Remettre les 5 points du profil de soutien à zéro et le rendre modifiable ?</p>",
    rejectClose: false
  }).catch(() => false);
  if (!ok) return;
  await actor.update({
    ...Object.fromEntries(Object.keys(SUPPORT_LINES).map(k => [propPath(`sout_${k}`), 0])),
    [`flags.${MODULE_ID}.supportProfileLocked`]: false
  });
}

/** Ancienne macro « Acheter un point de soutien » : les points ne s'achètent plus (règle du 17/12/2026). */
export function buySupportPoint() {
  ui.notifications.info("Les points de soutien ne s'achètent plus : le profil (5 points) se fixe à la création. Supprime la macro « FE – Acheter un point de soutien ».");
}

/* ------------------------------------------------------------------ */
/*  Gestion des relations (MJ)                                         */
/* ------------------------------------------------------------------ */

/** Unités qui peuvent se lier avec `actor` : l'armée entre elle, les ennemis aux soutiens actifs entre eux. */
function candidateActors(actor) {
  const enemy = propsOf(actor)?.role === "ennemi";
  return (game.actors?.contents ?? [...(game.actors ?? [])])
    .filter(a => isUnitActor(a) && (enemy ? (propsOf(a)?.role === "ennemi" && supportsActive(a)) : propsOf(a)?.role !== "ennemi"))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** Partenaire S actuel de l'acteur (autre que `except`), ou null. */
export function currentSPartner(actor, except = null) {
  const partners = readPartners(actor);
  const id = Object.keys(partners).find(k => partners[k] === "S" && k !== except);
  return id ? (game.actors?.get(id)?.name ?? id) : null;
}

/**
 * Opérations qui écrivent une relation des deux côtés.
 * rank : "" (possible), "C" à "S", ou null pour supprimer la relation. points, frozen : facultatifs.
 */
export function pairOps(a, b, { rank, points, frozen } = {}) {
  const data = (other) => {
    const d = {};
    if (rank === null) {
      // null = relation retirée (readPartners ignore les valeurs nulles)
      d[`flags.${MODULE_ID}.supports.${other.id}`] = null;
      d[`flags.${MODULE_ID}.supportPts.${other.id}`] = null;
      d[`flags.${MODULE_ID}.supportLock.${other.id}`] = null;
      return d;
    }
    if (rank !== undefined) d[`flags.${MODULE_ID}.supports.${other.id}`] = SUPPORT_RANKS.includes(rank) ? rank : "";
    if (points !== undefined) d[`flags.${MODULE_ID}.supportPts.${other.id}`] = Math.max(0, Math.round(Number(points) || 0));
    if (frozen !== undefined) d[`flags.${MODULE_ID}.supportLock.${other.id}`] = !!frozen;
    return d;
  };
  return [
    { op: "update", uuid: a.uuid, data: data(b) },
    { op: "update", uuid: b.uuid, data: data(a) }
  ];
}

/** Ancienne forme (rang seul), gardée pour les appels existants. */
export function relationOps(a, b, rank) {
  return pairOps(a, b, { rank });
}

/** Fenêtre du MJ : relations de l'unité (rang, points de jauge, blocage), ajout d'un partenaire. */
export async function supportsDialog(actor) {
  actor = pickActor(actor);
  if (!isUnitActor(actor)) return ui.notifications.warn("Sélectionne une unité FE (ou ouvre sa fiche).");
  if (actor.isToken || actor.token) actor = game.actors.get(actor.id) ?? actor;
  if (!game.user.isGM) {
    return DialogV2().prompt({
      window: { title: `Soutiens – ${actor.name}` },
      content: `${supportListHtml(actor)}<p class="hint">Seul le MJ modifie les relations et les rangs.</p>`,
      rejectClose: false
    }).catch(() => null);
  }
  const partners = readPartners(actor);
  const points = readSupportPoints(actor);
  const frozen = readSupportFrozen(actor);
  const rankOpts = (cur) => [["", "Possible"], ...SUPPORT_RANKS.map(r => [r, r])]
    .map(([v, l]) => `<option value="${v}" ${v === cur ? "selected" : ""}>${l}</option>`).join("");
  const thresholds = supportThresholds();
  const rows = Object.keys(partners).map(id => {
    const other = game.actors.get(id);
    if (!other) return "";
    const g = supportGauge(partners[id], points[id] ?? 0, thresholds);
    return `<tr><td>${esc(other.name)}</td><td><select name="rank_${id}">${rankOpts(partners[id])}</select></td>
      <td><input type="number" name="pts_${id}" value="${points[id] ?? 0}" min="0" style="width:5em"> ${g.next ? `/ ${g.need}` : ""}</td>
      <td><label title="Progression bloquée"><input type="checkbox" name="lock_${id}" ${frozen[id] ? "checked" : ""}> 🔒</label></td>
      <td><label><input type="checkbox" name="del_${id}"> retirer</label></td></tr>`;
  }).join("");
  const addOpts = candidateActors(actor).filter(a => a.id !== actor.id && !(a.id in partners))
    .map(a => `<option value="${a.id}">${esc(a.name)}</option>`).join("");
  const content = `
    <p>Relations de <b>${esc(actor.name)}</b>. Chaque changement s'applique aux deux unités.</p>
    ${rows ? `<table class="fe-sout-edit"><tr><th>Partenaire</th><th>Rang</th><th>Jauge</th><th></th><th></th></tr>${rows}</table>` : "<p><i>Aucune relation pour l'instant.</i></p>"}
    <p><label>Ajouter : <select name="add"><option value="">—</option>${addOpts}</select></label>
       <select name="add_rank">${rankOpts("")}</select></p>
    <p class="hint">Jauges : ${SUPPORT_RANKS.map(r => `${r} ${thresholds[r]}`).join(", ")} points. +${SUPPORT_GAINS.action} par combat ou sceptre à ${SUPPORT_RANGE} cases, +${SUPPORT_GAINS.chapter} en fin de chapitre si les deux sont déployés, +${SUPPORT_GAINS.group} pour le groupe de soutien. Un rang au plus par chapitre. 🔒 bloque la progression.${uniqueS() ? " Le rang S est unique." : ""}</p>`;
  const data = await DialogV2().wait({
    window: { title: `Soutiens – ${actor.name}`, icon: "fa-solid fa-handshake" },
    content,
    position: { width: 560 },
    buttons: [
      { action: "ok", label: "Enregistrer", default: true, callback: (e, b) => Object.fromEntries(new FormData(b.form).entries()) },
      { action: "cancel", label: "Annuler" }
    ],
    rejectClose: false
  }).catch(() => null);
  if (!data || typeof data !== "object") return;

  const ops = [];
  const log = [];
  for (const id of Object.keys(partners)) {
    const other = game.actors.get(id);
    if (!other) continue;
    if (data[`del_${id}`]) { ops.push(...pairOps(actor, other, { rank: null })); log.push(`${other.name} : relation retirée`); continue; }
    let rank = data[`rank_${id}`] ?? "";
    const pts = Math.max(0, Math.round(Number(data[`pts_${id}`]) || 0));
    const lock = !!data[`lock_${id}`];
    if (rank === partners[id] && pts === (points[id] ?? 0) && lock === !!frozen[id]) continue;
    if (rank === "S" && partners[id] !== "S" && uniqueS()) {
      const mine = currentSPartner(actor, id);
      const theirs = currentSPartner(other, actor.id);
      if (mine || theirs) {
        ui.notifications.warn(`Rang S unique : ${mine ? `${actor.name} a déjà un rang S avec ${mine}` : `${other.name} a déjà un rang S avec ${theirs}`}.`);
        rank = partners[id];
      }
    }
    ops.push(...pairOps(actor, other, { rank, points: pts, frozen: lock }));
    log.push(`${other.name} : ${rankLabel(rank)}, ${pts} pt${pts > 1 ? "s" : ""}${lock ? " 🔒" : ""}`);
  }
  if (data.add) {
    const other = game.actors.get(data.add);
    if (other) { ops.push(...pairOps(actor, other, { rank: data.add_rank ?? "", points: 0, frozen: false })); log.push(`${other.name} : ${rankLabel(data.add_rank)}`); }
  }
  if (!ops.length) return;
  await applyOperations(ops);
  ui.notifications.info(`Soutiens de ${actor.name} : ${log.join(", ")}.`);
}
