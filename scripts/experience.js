/**
 * FE Tactique – expérience (règle du 29/11/2026).
 * EXP à la fin de chaque action (combat, sceptre, action générique), +50 en fin de carte par unité déployée,
 * et un pool d'équipe (objectif principal) gardé au convoi et dépensé en intermède.
 */
import { MODULE_ID, SUPPORT_GAINS, isUnitActor, propsOf, propPath } from "./config.js";
import { applyOperations } from "./socket.js";
import { findConvoy } from "./convoi.js";
import { endOfChapterSupports } from "./supports.js";

const esc = (s) => foundry.utils.escapeHTML ? foundry.utils.escapeHTML(String(s ?? "")) : String(s ?? "");
const DialogV2 = () => foundry.applications.api.DialogV2;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export const EXP_RULES = {
  action: 10,        // parler, coffre, porte, village…
  secondary: 20,     // objectif secondaire, par unité qui y a contribué
  endOfMap: 50,      // fin de carte, par unité déployée
  poolPerUnit: 30    // pool d'objectif principal : 30 × taille de l'armée
};

/* ------------------------------------------------------------------ */
/*  Formules (pures)                                                   */
/* ------------------------------------------------------------------ */

/** Combat : écart = niveau de l'adversaire − niveau de l'unité. Sans kill 10 + écart (1-20), kill 20 + 2 × écart (5-40). */
export function combatExp(gap, kill) {
  const g = Math.round(Number(gap) || 0);
  return kill ? clamp(20 + 2 * g, 5, 40) : clamp(10 + g, 1, 20);
}

/** Sceptre : écart = niveau de référence du chapitre − niveau du soigneur. 15 + écart (5-25). */
export function staffExp(gap) {
  return clamp(15 + Math.round(Number(gap) || 0), 5, 25);
}

/** Pool d'objectif principal : 30 × nombre d'unités de l'armée. */
export function poolForArmy(size) {
  return EXP_RULES.poolPerUnit * Math.max(0, Math.floor(Number(size) || 0));
}

/** Prix d'1 EXP du pool selon l'écart au niveau moyen de l'armée (arrondi) : 1 sous la moyenne, puis 2, 4, 8, 16 par tranche de 2 niveaux. */
export function poolPrice(level, armyMean) {
  const d = Math.round(Number(level) || 1) - Math.round(Number(armyMean) || 1);
  if (d < 0) return 1;
  return 2 * 2 ** Math.min(3, Math.floor(d / 2));
}

/**
 * Coût en pool pour donner `amount` EXP à une unité (niveau, EXP actuelle), en suivant le passage des niveaux :
 * chaque tranche de 100 EXP est payée au prix du niveau où elle tombe. La moyenne de l'armée reste celle du début.
 */
export function poolCost(level, exp, amount, armyMean) {
  let lvl = Math.floor(Number(level) || 1), xp = Math.max(0, Math.floor(Number(exp) || 0)), left = Math.max(0, Math.floor(Number(amount) || 0)), cost = 0;
  lvl += Math.floor(xp / 100); xp %= 100;
  while (left > 0) {
    const step = Math.min(left, 100 - xp);
    cost += step * poolPrice(lvl, armyMean);
    left -= step; xp += step;
    if (xp >= 100) { xp = 0; lvl += 1; }
  }
  return cost;
}

/** Plus grande quantité d'EXP achetable avec `budget`. */
export function maxAffordable(level, exp, budget, armyMean) {
  let lo = 0, hi = Math.max(0, Math.floor(Number(budget) || 0));
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (poolCost(level, exp, mid, armyMean) <= budget) lo = mid; else hi = mid - 1;
  }
  return lo;
}

/* ------------------------------------------------------------------ */
/*  Armée, niveau de référence                                         */
/* ------------------------------------------------------------------ */

const levelOf = (actor) => Math.max(1, Number(propsOf(actor)?.niveau ?? 1));
const isArmyActor = (a) => isUnitActor(a) && !a.type?.startsWith?.("_") && ["principal", "secondaire"].includes(propsOf(a)?.role);

/** Unités de l'armée des joueurs : acteurs du monde de rôle principal ou secondaire. */
export function armyActors() {
  return game.actors?.filter(isArmyActor) ?? [];
}

export function armyMeanLevel(actors = armyActors()) {
  if (!actors.length) return 1;
  return actors.reduce((s, a) => s + levelOf(a), 0) / actors.length;
}

/** Une unité du camp des joueurs (jeton amical) gagne de l'EXP ; les ennemis et les neutres non. */
function isPlayerToken(token) {
  const doc = token?.document ?? token;
  return doc?.disposition === CONST.TOKEN_DISPOSITIONS.FRIENDLY && isUnitActor(doc.actor);
}

/** Niveau de référence du chapitre : niveau moyen des ennemis de la scène (null s'il n'y en a pas). */
export function chapterReferenceLevel(scene = canvas?.scene) {
  const foes = scene?.tokens?.filter(t => t.disposition === CONST.TOKEN_DISPOSITIONS.HOSTILE && isUnitActor(t.actor)) ?? [];
  if (!foes.length) return null;
  return Math.round(foes.reduce((s, t) => s + levelOf(t.actor), 0) / foes.length);
}

/** Drapeau du convoi : points d'action en plus pour le prochain intermède (objectif secondaire). */
export const CAMP_BONUS_FLAG = "campBonus";
const autoOn = () => { try { return game.settings.get(MODULE_ID, "autoExp") !== false; } catch (e) { return true; } };

/* ------------------------------------------------------------------ */
/*  Gains                                                              */
/* ------------------------------------------------------------------ */

/** Opérations qui ajoutent l'EXP (gains : [{ actor, amount }]). */
function gainOps(gains) {
  const total = new Map();
  for (const { actor, amount } of gains) if (actor && amount > 0) total.set(actor, (total.get(actor) ?? 0) + amount);
  return [...total].map(([actor, amount]) => ({
    op: "update", uuid: actor.uuid, data: { [propPath("exp")]: Math.max(0, Number(propsOf(actor)?.exp ?? 0)) + amount }
  }));
}

function gainLine(actor, amount, why) {
  const after = Math.max(0, Number(propsOf(actor)?.exp ?? 0)) + amount;
  return `<li>${esc(actor.name)} : <b>+${amount} EXP</b>${why ? ` (${esc(why)})` : ""} → ${after}${after >= 100 ? " · <b>montée de niveau !</b>" : ""}</li>`;
}

/** Applique des gains et renvoie le HTML des lignes (avant mise à jour). */
export async function grantExp(gains) {
  // Les invocations (Spectre du Shaman) ne gagnent pas d'EXP
  const list = gains.filter(g => g.actor && g.amount > 0 && !g.actor.flags?.[MODULE_ID]?.spectre);
  if (!list.length) return "";
  const html = list.map(g => gainLine(g.actor, g.amount, g.why)).join("");
  await applyOperations(gainOps(list));
  return html;
}

/** EXP d'un combat : les deux camps, phase joueur comme phase ennemie ; une unité tombée ne gagne rien. */
export async function combatExpAfter(tok, f, fallen) {
  if (!autoOn()) return "";
  const gains = [];
  for (const [k, o] of [["A", "D"], ["D", "A"]]) {
    if (!isPlayerToken(tok[k]) || fallen[k]) continue;
    const gap = Number(f[o].unit.level ?? 1) - Number(f[k].unit.level ?? 1);
    const kill = !!fallen[o];
    gains.push({ actor: tok[k].actor, amount: combatExp(gap, kill), why: kill ? "kill" : "combat" });
  }
  return grantExp(gains);
}

/** EXP d'un sceptre, avec le niveau de référence du chapitre (à défaut, l'écart vaut 0). */
export async function staffExpAfter(srcTok) {
  if (!autoOn() || !isPlayerToken(srcTok)) return "";
  const ref = chapterReferenceLevel(srcTok.document?.parent ?? canvas?.scene);
  const gap = ref === null ? 0 : ref - levelOf(srcTok.actor);
  return grantExp([{ actor: srcTok.actor, amount: staffExp(gap), why: "sceptre" }]);
}

function chat(content) {
  return ChatMessage.create({ speaker: ChatMessage.getSpeaker(), content: `<div class="fe-chat fe-exp">${content}</div>` });
}

/* ------------------------------------------------------------------ */
/*  Macros                                                             */
/* ------------------------------------------------------------------ */

/** Macro « FE – Gain d'EXP » : action générique, objectif secondaire ou belle action pour les jetons sélectionnés. */
export async function expMacro() {
  const actors = [...new Set((canvas?.tokens?.controlled ?? []).map(t => t.actor).filter(isUnitActor))];
  if (!actors.length) return ui.notifications.warn("Sélectionne les jetons des unités qui gagnent l'EXP.");
  const res = await DialogV2().wait({
    window: { title: `Gain d'EXP – ${actors.map(a => a.name).join(", ")}`, icon: "fa-solid fa-star" },
    content: `<p>Raison : <select name="why">
        <option value="action|${EXP_RULES.action}">Action : parler, coffre, porte, village (+${EXP_RULES.action})</option>
        <option value="objectif secondaire|${EXP_RULES.secondary}">Objectif secondaire (+${EXP_RULES.secondary})</option>
        <option value="belle action|20">Belle action (+10 à +30)</option>
        <option value="autre|0">Autre</option></select></p>
      <p>EXP (laisse vide pour la valeur de la raison) : <input type="number" name="amount" min="1" max="500" placeholder="auto"></p>`,
    buttons: [
      { action: "ok", label: "Donner", default: true, callback: (e, b) => ({ why: b.form.elements.why.value, amount: b.form.elements.amount.value }) },
      { action: "cancel", label: "Annuler" }
    ],
    rejectClose: false
  }).catch(() => null);
  if (!res || res === "cancel") return;
  const [why, def] = res.why.split("|");
  const amount = Math.floor(Number(res.amount) || Number(def) || 0);
  if (amount <= 0) return ui.notifications.warn("Indique un nombre d'EXP.");
  const html = await grantExp(actors.map(actor => ({ actor, amount, why })));
  return chat(`<h3>Gain d'EXP</h3><ul>${html}</ul>`);
}

/** Macro « FE – Fin de carte » (MJ) : +50 aux unités déployées (jetons amicaux de la scène) et pool d'objectif au convoi. */
export async function endOfMapMacro() {
  if (!game.user.isGM) return ui.notifications.warn("Seul le MJ termine une carte.");
  const scene = canvas?.scene;
  const deployed = [...new Set((scene?.tokens ?? []).filter(t => isPlayerToken(t) && ["principal", "secondaire"].includes(propsOf(t.actor)?.role)).map(t => t.actor))];
  const army = armyActors();
  const size = Math.max(army.length, deployed.length);
  const res = await DialogV2().wait({
    window: { title: "Fin de carte", icon: "fa-solid fa-flag-checkered" },
    content: `<p>Unités déployées sur la scène : <b>${deployed.length}</b> (${deployed.map(a => esc(a.name)).join(", ") || "aucune"}). Chacune gagne <b>+${EXP_RULES.endOfMap} EXP</b>.</p>
      <p><label><input type="checkbox" name="main" checked> Objectif principal accompli</label></p>
      <p><label><input type="checkbox" name="second"> Objectif secondaire accompli</label></p>
      <p>Taille de l'armée : <input type="number" name="size" value="${size}" min="0" style="width:5em"> → pool de ${EXP_RULES.poolPerUnit} × taille au convoi.</p>
      <p>Soutiens : +${SUPPORT_GAINS.chapter} points à chaque paire déployée ensemble.</p>
      <p class="hint">Les jauges pleines font ensuite monter leur paire d'un rang (surplus reporté).</p>`,
    buttons: [
      { action: "ok", label: "Valider", default: true, callback: (e, b) => ({ main: b.form.elements.main.checked, second: b.form.elements.second.checked, size: b.form.elements.size.value }) },
      { action: "cancel", label: "Annuler" }
    ],
    rejectClose: false
  }).catch(() => null);
  if (!res || res === "cancel") return;
  let html = await grantExp(deployed.map(actor => ({ actor, amount: EXP_RULES.endOfMap, why: "fin de carte" })));
  let poolLine = "";
  if (res.main) {
    const add = poolForArmy(res.size);
    const convoy = findConvoy();
    if (!convoy) ui.notifications.warn("Aucun convoi : crée-le avec la macro « FE – Convoi » pour garder le pool d'EXP.");
    else {
      const total = Math.max(0, Number(propsOf(convoy)?.pool_exp ?? 0)) + add;
      await applyOperations([{ op: "update", uuid: convoy.uuid, data: { [propPath("pool_exp")]: total } }]);
      poolLine = `<p>Objectif principal : <b>+${add} EXP</b> au pool du convoi (total ${total}).</p>`;
    }
  }
  // Soutiens (règle du 17/12/2026, groupe de soutien retiré en 0.16.1) : +5 aux paires déployées, puis montées de rang
  const supportHtml = await endOfChapterSupports(deployed);
  // Objectif secondaire (0.16.1) : +1 point d'action au prochain intermède, gardé sur le convoi jusqu'à « Préparer l'interlude »
  let secondLine = "";
  if (res.second) {
    const convoy = findConvoy();
    if (!convoy) ui.notifications.warn("Aucun convoi : crée-le avec la macro « FE – Convoi » pour garder le point d'action de l'objectif secondaire.");
    else {
      const bonus = Math.max(0, Number(convoy.getFlag(MODULE_ID, CAMP_BONUS_FLAG)) || 0) + 1;
      await convoy.setFlag(MODULE_ID, CAMP_BONUS_FLAG, bonus);
      secondLine = `<p>Objectif secondaire : <b>+1 point d'action</b> au prochain intermède.</p>`;
    }
  }
  // Fin de la bataille : les unités portées sont reposées, les Spectres disparaissent
  const { releaseAll } = await import("./transport.js");
  await releaseAll();
  const { dismissAllSpectres } = await import("./spectre.js");
  const gone = await dismissAllSpectres();
  const spectreLine = gone ? `<p>${gone} Spectre${gone > 1 ? "s se dissipent" : " se dissipe"}.</p>` : "";
  return chat(`<h3>Fin de carte</h3><ul>${html || "<li>Aucune unité déployée.</li>"}</ul>${poolLine}${secondLine}${supportHtml}${spectreLine}`);
}

/** Macro « FE – Pool d'EXP » : dépense le pool du convoi pour une unité de l'armée, au prix relatif à l'armée. */
export async function poolMacro() {
  const convoy = findConvoy();
  if (!convoy) return ui.notifications.warn("Aucun convoi dans ce monde : le MJ le crée avec la macro « FE – Convoi ».");
  const army = armyActors().filter(a => a.isOwner || game.user.isGM);
  if (!army.length) return ui.notifications.warn("Aucune unité de l'armée (rôle principal ou secondaire) que tu contrôles.");
  const pool = Math.max(0, Number(propsOf(convoy)?.pool_exp ?? 0));
  if (pool <= 0) return ui.notifications.info("Le pool d'EXP du convoi est vide.");
  const mean = armyMeanLevel();
  const selected = canvas?.tokens?.controlled?.[0]?.actor;
  const sorted = [...army].sort((a, b) => levelOf(a) - levelOf(b) || a.name.localeCompare(b.name));
  const opts = sorted.map(a => {
    const p = poolPrice(levelOf(a), mean);
    return `<option value="${a.id}" ${a === selected ? "selected" : ""}>${esc(a.name)} – niv. ${levelOf(a)}, ${Number(propsOf(a)?.exp ?? 0)} EXP – prix ${p}</option>`;
  }).join("");
  const priceTable = `<table class="fe-log"><tr><th>Niveau de l'unité</th><th>Prix d'1 EXP</th></tr>
    <tr><td>Sous la moyenne</td><td>1</td></tr><tr><td>Moyenne à +1</td><td>2</td></tr><tr><td>+2 à +3</td><td>4</td></tr><tr><td>+4 à +5</td><td>8</td></tr><tr><td>+6 et plus</td><td>16</td></tr></table>`;

  let bound = false;
  const bind = (root) => {
    const el = root instanceof HTMLElement ? root : root?.[0];
    if (bound || !el?.querySelector(".fe-pool")) return;
    bound = true;
    const refresh = () => {
      const a = game.actors.get(el.querySelector("[name=unit]").value);
      const amount = Math.floor(Number(el.querySelector("[name=amount]").value) || 0);
      const out = el.querySelector(".fe-pool-cost");
      if (!a || !out) return;
      const exp = Number(propsOf(a)?.exp ?? 0);
      const cost = poolCost(levelOf(a), exp, amount, mean);
      out.innerHTML = `Coût : <b>${cost}</b> / ${pool}${cost > pool ? " · <b>pool insuffisant</b>" : ""} · maximum achetable : ${maxAffordable(levelOf(a), exp, pool, mean)} EXP`;
    };
    el.addEventListener("input", refresh); el.addEventListener("change", refresh); refresh();
  };
  const hookId = Hooks.once("renderDialogV2", (app, element) => bind(element ?? app.element));
  const res = await DialogV2().wait({
    window: { title: `Pool d'EXP du convoi : ${pool}`, icon: "fa-solid fa-star" },
    content: `<div class="fe-pool"><p>Niveau moyen de l'armée : <b>${Math.round(mean)}</b> (${armyActors().length} unités).</p>${priceTable}
      <p>Unité : <select name="unit">${opts}</select></p>
      <p>EXP à donner : <input type="number" name="amount" value="10" min="1" step="1" style="width:6em"></p>
      <p class="fe-pool-cost"></p></div>`,
    buttons: [
      { action: "ok", label: "Dépenser", default: true, callback: (e, b) => ({ unit: b.form.elements.unit.value, amount: b.form.elements.amount.value }) },
      { action: "cancel", label: "Annuler" }
    ],
    render: (event, dialog) => bind(dialog?.element ?? event?.target?.element),
    rejectClose: false
  }).catch(() => null);
  Hooks.off("renderDialogV2", hookId);
  if (!res || res === "cancel") return;
  const actor = game.actors.get(res.unit);
  const amount = Math.floor(Number(res.amount) || 0);
  if (!actor || amount <= 0) return;
  const fresh = Math.max(0, Number(propsOf(findConvoy())?.pool_exp ?? 0));
  const cost = poolCost(levelOf(actor), Number(propsOf(actor)?.exp ?? 0), amount, mean);
  if (cost > fresh) return ui.notifications.warn(`Pool insuffisant : ${cost} demandés, ${fresh} disponibles.`);
  await applyOperations([
    { op: "update", uuid: convoy.uuid, data: { [propPath("pool_exp")]: fresh - cost } },
    ...gainOps([{ actor, amount }])
  ]);
  return chat(`<h3>Pool d'EXP</h3><ul>${gainLine(actor, amount, `pool, coût ${cost}`)}</ul><p class="fe-sub">Pool restant : ${fresh - cost}.</p>`);
}
