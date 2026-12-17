/**
 * FE Tactique – soutiens entre unités (règle du 02/12/2026).
 *
 * - Le MJ définit l'arbre des relations (qui peut se lier avec qui) et fait monter les rangs C, B, A, S.
 * - Chaque unité a un profil de soutien (onglet Soutiens de la fiche) : ce qu'elle offre à ses partenaires.
 * - En combat, l'attaquant et le défenseur choisissent chacun un partenaire à 2 cases ou moins ;
 *   ils reçoivent le bonus de ce seul partenaire, multiplié par le rang de leur relation.
 * Les relations sont stockées dans les drapeaux de l'acteur : flags.fe-tactique.supports = { idActeur: rang }.
 */
import { MODULE_ID, SUPPORT_RANKS, SUPPORT_RANGE, SUPPORT_POINT_COST, isUnitActor, propsOf, propPath } from "./config.js";
import { readUnit, readPartners, supportBonus, supportBonusText, supportMultiplier, supportPoints, gridDistance } from "./engine.js";
import { tokenOffset } from "./terrain.js";
import { applyOperations } from "./socket.js";

const esc = (s) => foundry.utils.escapeHTML ? foundry.utils.escapeHTML(String(s ?? "")) : String(s ?? "");
const DialogV2 = () => foundry.applications.api.DialogV2;
const rankLabel = (r) => r || "possible";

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

/**
 * Partenaires possibles d'une unité pour un combat : alliés du même camp, visibles, debout, à 2 cases ou moins,
 * avec une relation de rang C ou plus. Triés du bonus le plus fort au plus faible.
 * exclude : jetons à ignorer (l'adversaire).
 */
export function supportOptions(token, { exclude = [] } = {}) {
  if (!token?.actor || !globalThis.canvas?.tokens) return [];
  const partners = readPartners(token.actor);
  if (!Object.values(partners).some(r => r)) return [];
  const o = tokenOffset(token);
  const out = [];
  for (const t of canvas.tokens.placeables) {
    if (t === token || exclude.includes(t) || t.document.hidden || !isUnitActor(t.actor)) continue;
    if (!sameSide(t, token) || isDefeated(t)) continue;
    const rank = partners[tokenActorId(t)];
    if (!rank) continue;
    const distance = gridDistance(o, tokenOffset(t));
    if (distance > SUPPORT_RANGE) continue;
    const bonus = supportBonus(readUnit(t.actor, { token: t.document }), rank);
    out.push({ id: t.id, token: t, name: t.name, rank, distance, bonus, text: supportBonusText(bonus) });
  }
  return out.sort((a, b) => supportMultiplier(b.rank) - supportMultiplier(a.rank) || a.distance - b.distance);
}

/** Bonus de soutien choisi pour un combat ({ s, note }), ou null. */
export function chosenSupport(token, supportId, exclude = []) {
  if (!supportId) return null;
  const opt = supportOptions(token, { exclude }).find(x => x.id === supportId);
  if (!opt) return null;
  return { ...opt, note: `Soutien ${opt.name} (${opt.rank}) : ${opt.text}` };
}

/* ------------------------------------------------------------------ */
/*  Fiche                                                              */
/* ------------------------------------------------------------------ */

/** Liste des relations pour la fiche : partenaire, rang, et bonus qu'il offre à ce rang. */
export function supportListHtml(actor) {
  const partners = readPartners(actor);
  const ids = Object.keys(partners);
  if (!ids.length) return "<i>Aucune relation. Le MJ les ajoute avec « 🤝 Gérer les soutiens ».</i>";
  const rows = ids.map(id => {
    const other = game.actors?.get(id);
    if (!other) return null;
    const rank = partners[id];
    const gives = rank ? supportBonusText(supportBonus(readUnit(other), rank)) : "—";
    const takes = rank ? supportBonusText(supportBonus(readUnit(actor), rank)) : "—";
    return { name: other.name, rank, gives, takes };
  }).filter(Boolean).sort((a, b) => supportMultiplier(b.rank) - supportMultiplier(a.rank) || a.name.localeCompare(b.name));
  return `<table class="fe-sout-list"><tr><th>Partenaire</th><th>Rang</th><th>Il t’offre</th><th>Tu lui offres</th></tr>${rows.map(r =>
    `<tr><td>${esc(r.name)}</td><td><b>${rankLabel(r.rank)}</b></td><td>${esc(r.gives)}</td><td>${esc(r.takes)}</td></tr>`).join("")}</table>`;
}

/* ------------------------------------------------------------------ */
/*  Achat d'un point de soutien                                        */
/* ------------------------------------------------------------------ */

function pickActor(actor) {
  if (actor) return actor;
  return canvas?.tokens?.controlled?.[0]?.actor ?? game.user.character ?? null;
}

/** Achète un point de soutien avec des PM (3 par défaut, réglage « Prix d'un point de soutien »). */
export async function buySupportPoint(actor) {
  actor = pickActor(actor);
  if (!isUnitActor(actor)) return ui.notifications.warn("Sélectionne une unité FE.");
  const cost = Number(game.settings.get(MODULE_ID, "supportPointCost") ?? SUPPORT_POINT_COST);
  const pm = Number(propsOf(actor).pm ?? 0);
  const sp = supportPoints(readUnit(actor));
  const ok = await DialogV2().confirm({
    window: { title: `Point de soutien – ${actor.name}` },
    content: `<p>Acheter 1 point de soutien pour <b>${cost} PM</b> ?</p><p>PM disponibles : ${pm}. Points de soutien : ${sp.total} (${sp.left} à placer).</p>`,
    rejectClose: false
  }).catch(() => false);
  if (!ok) return;
  if (pm < cost) return ui.notifications.warn("Pas assez de PM.");
  await actor.update({
    [propPath("pm")]: pm - cost,
    [`flags.${MODULE_ID}.supportBought`]: Number(actor.getFlag(MODULE_ID, "supportBought") ?? 0) + 1
  });
  ui.notifications.info(`${actor.name} : +1 point de soutien (à placer dans l'onglet Soutiens).`);
}

/* ------------------------------------------------------------------ */
/*  Gestion des relations (MJ)                                         */
/* ------------------------------------------------------------------ */

/** Unités du monde qui peuvent avoir des soutiens (tout le monde sauf les ennemis). */
function candidateActors() {
  return (game.actors?.contents ?? [...(game.actors ?? [])])
    .filter(a => isUnitActor(a) && propsOf(a)?.role !== "ennemi")
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** Un rang S est unique : renvoie le nom du partenaire S actuel de l'acteur (autre que `except`), ou null. */
export function currentSPartner(actor, except = null) {
  const partners = readPartners(actor);
  const id = Object.keys(partners).find(k => partners[k] === "S" && k !== except);
  return id ? (game.actors?.get(id)?.name ?? id) : null;
}

/**
 * Prépare les opérations pour fixer la relation entre deux acteurs (des deux côtés).
 * rank : "" (relation possible, pas encore de rang), "C" à "S", ou null pour supprimer.
 */
export function relationOps(a, b, rank) {
  const value = rank === null ? null : (SUPPORT_RANKS.includes(rank) ? rank : "");
  return [
    { op: "update", uuid: a.uuid, data: { [`flags.${MODULE_ID}.supports.${b.id}`]: value } },
    { op: "update", uuid: b.uuid, data: { [`flags.${MODULE_ID}.supports.${a.id}`]: value } }
  ];
}

/** Fenêtre du MJ : relations de l'unité, rang de chacune, ajout d'un partenaire. */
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
  const rankOpts = (cur) => [["", "Possible (pas de rang)"], ...SUPPORT_RANKS.map(r => [r, r])]
    .map(([v, l]) => `<option value="${v}" ${v === cur ? "selected" : ""}>${l}</option>`).join("");
  const rows = Object.keys(partners).map(id => {
    const other = game.actors.get(id);
    if (!other) return "";
    return `<tr><td>${esc(other.name)}</td><td><select name="rank_${id}">${rankOpts(partners[id])}</select></td>
      <td><label><input type="checkbox" name="del_${id}"> retirer</label></td></tr>`;
  }).join("");
  const addOpts = candidateActors().filter(a => a.id !== actor.id && !(a.id in partners))
    .map(a => `<option value="${a.id}">${esc(a.name)}</option>`).join("");
  const content = `
    <p>Relations de <b>${esc(actor.name)}</b>. Chaque changement s'applique aux deux unités.</p>
    ${rows ? `<table class="fe-sout-edit"><tr><th>Partenaire</th><th>Rang</th><th></th></tr>${rows}</table>` : "<p><i>Aucune relation pour l'instant.</i></p>"}
    <p><label>Ajouter : <select name="add"><option value="">—</option>${addOpts}</select></label>
       <select name="add_rank">${rankOpts("")}</select></p>
    <p class="hint">Règle : en fin de chapitre, l'armée gagne 1 rang de soutien (+1 si l'objectif secondaire est rempli). Une paire monte d'au plus un rang par chapitre, si ses deux unités ont été déployées au dernier chapitre. Le rang S est unique.</p>`;
  const data = await DialogV2().wait({
    window: { title: `Soutiens – ${actor.name}`, icon: "fa-solid fa-handshake" },
    content,
    buttons: [
      { action: "ok", label: "Enregistrer", default: true, callback: (e, b) => Object.fromEntries(new FormData(b.form).entries()) },
      { action: "cancel", label: "Annuler" }
    ],
    rejectClose: false
  }).catch(() => null);
  if (!data || typeof data !== "object") return;

  const changes = [];
  for (const id of Object.keys(partners)) {
    if (data[`del_${id}`]) changes.push([id, null]);
    else if ((data[`rank_${id}`] ?? "") !== partners[id]) changes.push([id, data[`rank_${id}`] ?? ""]);
  }
  if (data.add) changes.push([data.add, data.add_rank ?? ""]);

  const ops = [];
  const log = [];
  for (const [id, rank] of changes) {
    const other = game.actors.get(id);
    if (!other) continue;
    if (rank === "S") {
      const mine = currentSPartner(actor, id);
      const theirs = currentSPartner(other, actor.id);
      if (mine || theirs) {
        ui.notifications.warn(`Rang S unique : ${mine ? `${actor.name} a déjà un rang S avec ${mine}` : `${other.name} a déjà un rang S avec ${theirs}`}.`);
        continue;
      }
    }
    ops.push(...relationOps(actor, other, rank));
    log.push(rank === null ? `${other.name} : relation retirée` : `${other.name} : ${rankLabel(rank)}`);
  }
  if (!ops.length) return;
  await applyOperations(ops);
  ui.notifications.info(`Soutiens de ${actor.name} : ${log.join(", ")}.`);
}
