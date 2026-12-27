/**
 * FE Tactique – menu d'action des unités (façon tactical RPG).
 * Alt+A (configurable dans Configurer les contrôles ; Ctrl+A est le « tout sélectionner » de Foundry) avec une unité sélectionnée : la liste des actions
 * disponibles s'affiche à côté du jeton. Flèches haut/bas ou souris pour choisir, Alt+A, Entrée ou clic pour valider,
 * Échap ou clic droit pour revenir en arrière ou fermer.
 */
import { MODULE_ID, TERRAINS, isUnitActor, propsOf, unitPortrait } from "./config.js";
import { readUnit, weaponRestriction, weaponRange, weaponReach, effectiveStats, gridDistance, itemCategory, cannotAttack } from "./engine.js";
import { spectreCells, summonSpectre } from "./spectre.js";
import { siphonTargets, useSiphon, rallyOptions, useRally, healTargets, useHealTrait, canWhirl, useWhirl, swapTargets, useSwap } from "./traits.js";
import { eliteEntries, runElite } from "./elite.js";
import { takeTargets, takeAlly, dropCells, dropAlly, carriedDoc, carriedNote, isCarried, exchangeCarried, exchangeOperation } from "./transport.js";
import { terrainUnderToken, tokenOffset } from "./terrain.js";
import { attackMacro, staffMacro, useObject, toggleEquip, camp } from "./combat.js";
import { applyOperations } from "./socket.js";
import { actedOperation } from "./battle-hud.js";
import { findConvoy, ensureConvoy } from "./convoi.js";
import { grantExp, EXP_RULES } from "./experience.js";
import { playSound } from "./sounds.js";

const esc = (s) => foundry.utils.escapeHTML ? foundry.utils.escapeHTML(String(s ?? "")) : String(s ?? "");
const DialogV2 = () => foundry.applications.api.DialogV2;
const TRADEABLE = ["arme", "tome", "sceptre", "objet"];

/* ================================================================== */
/*  Partie pure (testable hors Foundry)                                */
/* ================================================================== */

/**
 * Entrées du menu racine à partir d'un contexte déjà calculé.
 * ctx : { acted, isGM, attackTargets[], staff: { label, targets[] } | null, items[], tradePartners[], convoy, visit,
 *         carried, transport[], drop[], siphon[], spectre[], rally[], imposition[], engeance[], whirl, swap[] }
 *         (capacités spéciales : Siphon, Spectre (cases libres) ; transport : unité elle-même portée, alliés à prendre, cases où déposer ; classes avancées : Ralliements, Rugissement, Imposition, Engeance impie,
 *          Hache tournoyante, Permutation ; elite[] : capacités des élites, { id, label, icon, list? })
 * Chaque entrée : { id, label, icon, sub? (nombre d'éléments du sous-menu) }.
 */
export function rootEntries(ctx) {
  const out = [];
  if (ctx.carried) return [{ id: "statut", label: "Statut", icon: "fa-id-card" }]; // portée par un allié : elle ne peut rien faire
  if (ctx.acted) {
    out.push({ id: "statut", label: "Statut", icon: "fa-id-card" });
    if (ctx.isGM) out.push({ id: "reactiver", label: "Réactiver (MJ)", icon: "fa-rotate-left" });
    return out;
  }
  if (ctx.attackTargets?.length) out.push({ id: "attaque", label: "Attaque", icon: "fa-hand-fist", sub: ctx.attackTargets.length });
  if (ctx.staff?.targets?.length) out.push({ id: "sceptre", label: ctx.staff.label, icon: "fa-wand-sparkles", sub: ctx.staff.targets.length });
  if (ctx.siphon?.length) out.push({ id: "siphon", label: "Siphon", icon: "fa-ghost", sub: ctx.siphon.length });
  if (ctx.spectre?.length) out.push({ id: "spectre", label: "Spectre", icon: "fa-person-rays", sub: ctx.spectre.length });
  for (const r of ctx.rally ?? []) out.push({ id: `ralliement:${r.id}`, label: r.label, icon: r.id === "Rugissement" ? "fa-dragon" : "fa-flag" });
  if (ctx.imposition?.length) out.push({ id: "imposition", label: "Imposition", icon: "fa-hand-holding-heart", sub: ctx.imposition.length });
  if (ctx.engeance?.length) out.push({ id: "engeance", label: "Engeance impie", icon: "fa-skull", sub: ctx.engeance.length });
  if (ctx.whirl) out.push({ id: "hache-tournoyante", label: "Hache tournoyante", icon: "fa-tornado" });
  if (ctx.swap?.length) out.push({ id: "permutation", label: "Permutation", icon: "fa-arrows-rotate", sub: ctx.swap.length });
  for (const e of ctx.elite ?? []) out.push({ id: `elite:${e.id}`, label: e.label, icon: e.icon, ...(e.list ? { sub: e.list.length } : {}) });
  if (ctx.transport?.length) out.push({ id: "transporter", label: "Transporter", icon: "fa-hands-holding-child", sub: ctx.transport.length });
  if (ctx.drop?.length) out.push({ id: "deposer", label: "Déposer", icon: "fa-person-arrow-down-to-line", sub: ctx.drop.length });
  if (ctx.visit) out.push({ id: "visiter", label: ctx.visit, icon: "fa-house-chimney" });
  if (ctx.items?.length) out.push({ id: "objet", label: "Objet", icon: "fa-sack", sub: ctx.items.length });
  if (ctx.tradePartners?.length) out.push({ id: "echanger", label: "Échanger", icon: "fa-right-left", sub: ctx.tradePartners.length });
  if (ctx.convoy) out.push({ id: "convoi", label: "Convoi", icon: "fa-box-archive" });
  out.push({ id: "statut", label: "Statut", icon: "fa-id-card" });
  out.push({ id: "attendre", label: "Attendre", icon: "fa-hourglass-half" });
  return out;
}

/** Index suivant (dir = +1 / −1), en boucle, en sautant les entrées désactivées. */
export function nextIndex(entries, i, dir) {
  const n = entries.length;
  if (!n) return 0;
  for (let k = 1; k <= n; k++) {
    const j = ((i + dir * k) % n + n) % n;
    if (!entries[j].disabled) return j;
  }
  return i;
}

/**
 * Position du menu (coordonnées écran) : à droite du jeton, à gauche s'il n'y a pas la place,
 * gardé dans la fenêtre. rect : { left, top, right, bottom } du jeton à l'écran.
 */
export function menuPosition(rect, size, viewport, gap = 10) {
  let x = rect.right + gap;
  if (x + size.w > viewport.w - 4) x = rect.left - gap - size.w;
  x = Math.max(4, Math.min(x, viewport.w - size.w - 4));
  const y = Math.max(4, Math.min(rect.top, viewport.h - size.h - 4));
  return { x: Math.round(x), y: Math.round(y) };
}

/** Libellé de l'entrée de sceptre selon les sceptres utilisables. */
/** Sceptres qui soignent (cible : allié blessé). */
export const HEAL_STAVES = ["soin", "recouvrement", "halo"];
/** Sceptres d'altération (cible : ennemi). */
export const HOSTILE_STAVES = ["silence", "sommeil", "folie"];

export function staffLabel(effects) {
  if (effects.length && effects.every(e => HEAL_STAVES.includes(e))) return "Soin";
  return "Sceptre";
}

/* ================================================================== */
/*  Contexte de plateau                                                */
/* ================================================================== */

const dispositions = () => CONST.TOKEN_DISPOSITIONS;

function hostile(a, b) {
  const da = a.document.disposition, db = b.document.disposition;
  const { FRIENDLY: F, HOSTILE: H } = dispositions();
  return (da === F && db === H) || (da === H && db === F);
}

function defeated(token) {
  const dead = CONFIG.specialStatusEffects?.DEFEATED ?? "dead";
  if (token.actor?.statuses?.has?.(dead)) return true;
  const hp = Number(propsOf(token.actor)?.pv);
  return Number.isFinite(hp) && hp <= 0;
}

/** Unités de la scène que l'on peut viser (visibles, debout, unités FE). */
function boardUnits(except) {
  return canvas.tokens.placeables.filter(t => t !== except && isUnitActor(t.actor) && !defeated(t) && !isCarried(t) && (!t.document.hidden || game.user.isGM));
}

function hpText(t) {
  const u = readUnit(t.actor, { token: t.document });
  return `${u.hp}/${effectiveStats(u).pvMax} PV`;
}

/** Calcule tout ce que le menu propose pour ce jeton. */
export function menuContext(token) {
  const unit = readUnit(token.actor, { token: token.document });
  const here = tokenOffset(token);
  const others = boardUnits(token).map(t => ({ t, d: gridDistance(here, tokenOffset(t)) }));

  // Attaque : ennemis à portée d'au moins une arme utilisable (hors sceptres)
  const arms = unit.weapons.filter(w => !cannotAttack(w) && !weaponRestriction(unit, w));
  const inReach = (ranges, d) => ranges.some(([mn, mx]) => d >= mn && d <= mx);
  const armRanges = arms.map(w => weaponReach(unit, w)); // avec les arts qui allongent la portée (Tir courbé)
  const reach = others.filter(o => (unit.confused || hostile(token, o.t)) && inReach(armRanges, o.d)).sort((a, b) => a.d - b.d);
  // Folie : la cible est l'unité la plus proche à portée, quel que soit son camp
  const attackTargets = (unit.confused ? reach.filter(o => o.d === reach[0].d) : reach)
    .map(o => ({ id: o.t.id, label: o.t.name, note: `${o.d} case${o.d > 1 ? "s" : ""} · ${hpText(o.t)}` }));

  // Sceptres : soins sur un allié blessé, altérations sur un ennemi, Restauration, Secours et Téléporte sur un allié, autre effet sur n'importe qui
  const staves = unit.confused ? [] : unit.weapons.filter(w => w.cat === "sceptre" && !weaponRestriction(unit, w));
  let staff = null;
  if (staves.length) {
    const targets = others.filter(o => staves.some(w => {
      const [mn, mx] = weaponRange(unit, w);
      if (o.d < mn || o.d > mx) return false;
      if (HEAL_STAVES.includes(w.effetCle)) {
        if (camp(o.t) !== camp(token)) return false;
        const u = readUnit(o.t.actor, { token: o.t.document });
        return !u.noHeal && u.hp < effectiveStats(u).pvMax;
      }
      if (HOSTILE_STAVES.includes(w.effetCle)) return hostile(token, o.t);
      if (["restauration", "secours", "teleporte"].includes(w.effetCle)) return camp(o.t) === camp(token);
      return true;
    })).sort((a, b) => a.d - b.d).map(o => ({ id: o.t.id, label: o.t.name, note: hpText(o.t) }));
    staff = { label: staffLabel(staves.map(w => w.effetCle)), targets };
  }

  // Objet : objets à utiliser, armes à équiper
  const items = [];
  for (const item of unit.objects) {
    const p = propsOf(item) ?? {};
    const uses = Number(p.uses ?? 0);
    if (uses > 0) items.push({ id: item.id, kind: "use", label: item.name, note: `${uses}/${p.uses_max ?? uses}`, img: item.img });
  }
  for (const w of unit.weapons) {
    if (w.equipped || weaponRestriction(unit, w)) continue;
    items.push({ id: w.id, kind: "equip", label: `Équiper ${w.label ?? w.name}`, note: w.broken ? "brisée" : `${w.dur}/${w.durMax}`, img: token.actor.items.get(w.id)?.img });
  }

  // Échanger : alliés adjacents du même camp
  const tradePartners = others.filter(o => o.d === 1 && o.t.document.disposition === token.document.disposition)
    .map(o => ({ id: o.t.id, label: o.t.name, note: carriedDoc(o.t) ? `porte ${carriedDoc(o.t).name}` : "" }));

  // Village sous l'unité (unités du camp des joueurs)
  const terrain = terrainUnderToken(token);
  const visit = terrain === "village" && camp(token) === "joueurs" && !token.document.getFlag(MODULE_ID, "visited") ? "Visiter" : null;

  return {
    token, unit,
    acted: !!token.document.getFlag(MODULE_ID, "acted"),
    isGM: game.user.isGM,
    attackTargets, staff, items, tradePartners,
    convoy: !!findConvoy() && camp(token) === "joueurs",
    siphon: siphonTargets(token, unit).map(t => ({ id: t.id, label: t.name, note: hpText(t) })),
    spectre: spectreCells(token, unit),
    carried: isCarried(token),
    transport: takeTargets(token).map(t => ({ id: t.id, label: t.name, note: hpText(t) })),
    drop: dropCells(token),
    rally: rallyOptions(token, unit),
    imposition: healTargets(token, unit, "imposition").map(t => ({ id: t.id, label: t.name, note: hpText(t) })),
    engeance: healTargets(token, unit, "engeance").map(t => ({ id: t.id, label: t.name, note: hpText(t) })),
    whirl: canWhirl(unit),
    elite: eliteEntries(token, unit),
    swap: swapTargets(token, unit).map(t => ({ id: t.id, label: t.name, note: "" })),
    visit, terrain: TERRAINS[terrain]?.label ?? ""
  };
}

/* ================================================================== */
/*  Affichage                                                          */
/* ================================================================== */

const state = { el: null, token: null, ctx: null, level: "root", entries: [], index: 0, title: "" };

export function isMenuOpen() { return !!state.token; }

function ensureElement() {
  if (state.el) return state.el;
  const el = document.createElement("nav");
  el.id = "fe-action-menu";
  el.hidden = true;
  el.addEventListener("click", (ev) => {
    const li = ev.target.closest?.("[data-i]");
    if (!li) return;
    state.index = Number(li.dataset.i);
    activate();
  });
  el.addEventListener("mousemove", (ev) => {
    const li = ev.target.closest?.("[data-i]");
    if (!li || Number(li.dataset.i) === state.index || state.entries[Number(li.dataset.i)]?.disabled) return;
    state.index = Number(li.dataset.i);
    paint();
  });
  el.addEventListener("contextmenu", (ev) => { ev.preventDefault(); back(); });
  document.body.appendChild(el);
  state.el = el;
  return el;
}

function paint() {
  const el = ensureElement();
  const rows = state.entries.map((e, i) => {
    const icon = e.img ? `<img src="${esc(e.img)}" alt="">` : `<i class="fa-solid ${esc(e.icon ?? "fa-caret-right")}"></i>`;
    return `<li data-i="${i}" class="${i === state.index ? "sel" : ""}${e.disabled ? " off" : ""}">${icon}<span class="lbl">${esc(e.label)}</span>${e.note ? `<span class="note">${esc(e.note)}</span>` : ""}${e.sub ? `<span class="more">▸</span>` : ""}</li>`;
  }).join("");
  el.innerHTML = `${state.title ? `<header>${esc(state.title)}</header>` : ""}<ul>${rows}</ul>`;
  el.hidden = false;
  place();
}

/** Place le menu à côté du jeton (suit le déplacement et le zoom de la vue). */
function place() {
  const el = state.el, token = state.token;
  if (!el || el.hidden || !token || token.destroyed) return;
  const wt = canvas.stage.worldTransform;
  const b = token.bounds ?? { x: token.x, y: token.y, width: token.w, height: token.h };
  const view = canvas.app?.view?.getBoundingClientRect?.() ?? { left: 0, top: 0 };
  const p1 = wt.apply({ x: b.x, y: b.y }), p2 = wt.apply({ x: b.x + b.width, y: b.y + b.height });
  const rect = { left: view.left + p1.x, top: view.top + p1.y, right: view.left + p2.x, bottom: view.top + p2.y };
  const pos = menuPosition(rect, { w: el.offsetWidth, h: el.offsetHeight }, { w: window.innerWidth, h: window.innerHeight });
  el.style.left = `${pos.x}px`;
  el.style.top = `${pos.y}px`;
}

function showRoot(keepIndex = false) {
  state.ctx = menuContext(state.token);
  state.level = "root";
  state.title = state.ctx.carried ? `${state.token.name} est porté par un allié` : state.ctx.acted ? `${state.token.name} a déjà agi` : "";
  const prev = state.entries[state.index]?.id;
  state.entries = rootEntries(state.ctx);
  const again = keepIndex ? state.entries.findIndex(e => e.id === prev) : -1;
  state.index = again >= 0 ? again : 0;
  paint();
}

function showSub(id) {
  const c = state.ctx;
  const back = { id: "_back", label: "Retour", icon: "fa-arrow-left" };
  const lists = {
    attaque: { title: "Attaque : quelle cible ?", list: c.attackTargets.map(t => ({ ...t, icon: "fa-crosshairs" })) },
    sceptre: { title: `${c.staff?.label} : quelle cible ?`, list: (c.staff?.targets ?? []).map(t => ({ ...t, icon: "fa-heart" })) },
    objet: { title: "Objet", list: c.items.map(t => ({ ...t, icon: t.kind === "equip" ? "fa-shield-halved" : "fa-flask" })) },
    echanger: { title: "Échanger avec…", list: c.tradePartners.map(t => ({ ...t, icon: "fa-user" })) },
    siphon: { title: "Siphon : quel ennemi ?", list: (c.siphon ?? []).map(t => ({ ...t, icon: "fa-ghost" })) },
    spectre: { title: "Spectre : sur quelle case ?", list: (c.spectre ?? []).map(t => ({ ...t, icon: "fa-location-dot" })) },
    transporter: { title: "Transporter quel allié ?", list: (c.transport ?? []).map(t => ({ ...t, icon: "fa-user" })) },
    deposer: { title: `Déposer ${carriedDoc(state.token)?.name ?? "l'unité"} où ?`, list: (c.drop ?? []).map(t => ({ ...t, icon: "fa-location-dot" })) },
    imposition: { title: "Imposition : quel allié ?", list: (c.imposition ?? []).map(t => ({ ...t, icon: "fa-heart" })) },
    engeance: { title: "Engeance impie : quel mort-vivant ?", list: (c.engeance ?? []).map(t => ({ ...t, icon: "fa-skull" })) },
    ...Object.fromEntries((c.elite ?? []).filter(e => e.list).map(e => [`elite:${e.id}`, { title: `${e.label} : quel choix ?`, list: e.list.map(t => ({ ...t, icon: e.icon })) }])),
    permutation: { title: "Permutation : avec quel allié ?", list: (c.swap ?? []).map(t => ({ ...t, icon: "fa-user" })) }
  };
  const l = lists[id];
  if (!l) return;
  state.level = id;
  state.title = l.title;
  state.entries = [...l.list, back];
  state.index = 0;
  paint();
}

export function openMenu(token) {
  if (!token || !isUnitActor(token.actor)) return false;
  if (!token.isOwner) { ui.notifications.warn(`Tu ne contrôles pas ${token.name}.`); return false; }
  state.token = token;
  ensureElement();
  showRoot();
  addKeyListener();
  return true;
}

export function closeMenu() {
  state.token = null;
  state.ctx = null;
  state.entries = [];
  if (state.el) state.el.hidden = true;
  removeKeyListener();
}

function back() {
  if (state.level === "root") return closeMenu();
  const from = state.level;
  showRoot();
  const i = state.entries.findIndex(e => e.id === from);
  if (i >= 0) { state.index = i; paint(); }
}

function move(dir) {
  state.index = nextIndex(state.entries, state.index, dir);
  paint();
}

/* ================================================================== */
/*  Actions                                                            */
/* ================================================================== */

async function markActed(token) {
  const op = actedOperation(token);
  if (op) await applyOperations([op]);
}

async function activate() {
  const e = state.entries[state.index];
  if (!e || e.disabled) return;
  const token = state.token;
  if (e.id === "_back") return back();
  if (state.level === "root") {
    if (e.sub) return showSub(e.id);
    closeMenu();
    try { return await rootAction(e.id, token); } catch (err) { console.error(`${MODULE_ID} | menu d'action`, err); }
    return;
  }
  const level = state.level;
  const ctx = state.ctx;
  closeMenu();
  try {
    if (level === "attaque" || level === "sceptre") {
      const target = canvas.tokens.get(e.id);
      if (!target) return;
      target.setTarget?.(true, { releaseOthers: true });
      if (level === "attaque") return await attackMacro({ attTok: token, defTok: target, weaponsOnly: true });
      return await staffMacro(token, target);
    }
    if (level === "objet") {
      const item = token.actor.items.get(e.id);
      if (!item) return;
      const entry = ctx.items.find(i => i.id === e.id);
      if (entry?.kind === "equip") { await toggleEquip(item); return openMenu(token); }
      const used = await useObject(item);
      if (used === true) await markActed(token);
      return;
    }
    if (level === "siphon" || level === "transporter") {
      const target = canvas.tokens.get(e.id);
      if (!target) return;
      return level === "siphon" ? await useSiphon(token, target) : await takeAlly(token, target);
    }
    if (level === "imposition" || level === "engeance") {
      const target = canvas.tokens.get(e.id);
      if (target) await useHealTrait(token, target, level);
      return;
    }
    if (level === "permutation") {
      const ally = canvas.tokens.get(e.id);
      if (ally) await useSwap(token, ally);
      return openMenu(token);
    }
    if (level === "spectre") {
      const cell = (ctx.spectre ?? []).find(c => c.id === e.id);
      if (cell) await summonSpectre(token, cell);
      return;
    }
    if (level.startsWith("elite:")) {
      if (await runElite(token, level.slice("elite:".length), e.id)) openMenu(token);
      return;
    }
    if (level === "deposer") {
      const cell = (ctx.drop ?? []).find(c => c.id === e.id);
      if (cell) await dropAlly(token, cell);
      return;
    }
    if (level === "echanger") {
      const partner = canvas.tokens.get(e.id);
      if (partner) await tradeDialog(token, partner);
      return openMenu(token);
    }
  } catch (err) {
    console.error(`${MODULE_ID} | menu d'action`, err);
  }
}

async function rootAction(id, token) {
  if (id.startsWith("ralliement:")) return useRally(token, id.slice("ralliement:".length));
  if (id === "hache-tournoyante") return useWhirl(token);
  if (id.startsWith("elite:")) {
    if (await runElite(token, id.slice("elite:".length))) openMenu(token);
    return;
  }
  switch (id) {
    case "attendre":
      await markActed(token);
      return;
    case "reactiver":
      await token.document.update({ [`flags.${MODULE_ID}.acted`]: false });
      return;
    case "statut":
      return token.actor.sheet?.render(true);
    case "convoi":
      return ensureConvoy({ open: true });
    case "visiter":
      return visitVillage(token);
  }
}

/** Visite d'un village : EXP d'action, message au MJ pour la récompense, l'unité a agi. */
async function visitVillage(token) {
  const actor = token.actor;
  const html = await grantExp([{ actor, amount: EXP_RULES.action, why: "village" }]);
  await applyOperations([
    { op: "update", uuid: token.document.uuid, data: { [`flags.${MODULE_ID}.visited`]: true } },
    actedOperation(token)
  ].filter(Boolean));
  playSound("coffre");
  return ChatMessage.create({
    speaker: ChatMessage.getSpeaker({ token: token.document }),
    content: `<div class="fe-chat"><h3>${esc(token.name)} visite le village</h3><p>Les habitants accueillent l'unité. Le MJ peut offrir une récompense (macro FE – Loot, présentation « Village visité »).</p>${html ? `<ul class="fe-exp">${html}</ul>` : ""}</div>`
  });
}

/* ================================================================== */
/*  Échange                                                            */
/* ================================================================== */

function tradeItems(actor) {
  return actor.items.filter(i => TRADEABLE.includes(itemCategory(i)));
}

function tradeColumn(token, key) {
  const actor = token.actor;
  const load = carriedDoc(token);
  const items = tradeItems(actor);
  const rows = items.map(i => {
    const p = propsOf(i) ?? {};
    const cat = itemCategory(i);
    const note = cat === "objet" ? `${p.uses ?? 0}/${p.uses_max ?? p.uses ?? 0}` : `${p.dur ?? 0}/${p.dur_max ?? p.dur ?? 0}`;
    const eq = p.equipee === true || p.equipee === "true" ? " ★" : "";
    return `<label class="fe-trade-row"><input type="checkbox" name="${key}" value="${i.id}"><img src="${esc(i.img)}" alt=""><span>${esc(i.name)}${eq}</span><small>${esc(note)}</small></label>`;
  }).join("");
  const unit = load ? `<label class="fe-trade-row"><input type="checkbox" name="${key}Unit"><img src="${esc(unitPortrait(load.actor, load))}" alt=""><span>${esc(load.name)} (unité portée)</span><small>${esc(carriedNote(load))}</small></label>` : "";
  return `<div class="fe-trade-col"><h4>${esc(actor.name)} donne</h4>${unit + rows || "<p class=\"fe-sub\">Rien à échanger.</p>"}</div>`;
}

/** Données d'un objet prêtes à créer chez l'autre unité (jamais équipé à l'arrivée). */
export function transferData(item) {
  const data = item.toObject();
  delete data._id;
  if (propsOf(data) && "equipee" in propsOf(data)) propsOf(data).equipee = false;
  return data;
}

async function tradeDialog(token, partner) {
  const a = token.actor, b = partner.actor;
  const res = await DialogV2().wait({
    window: { title: `Échanger : ${token.name} ⇄ ${partner.name}`, icon: "fa-solid fa-right-left" },
    classes: ["fe-trade-dialog"],
    content: `<div class="fe-trade">${tradeColumn(token, "give")}${tradeColumn(partner, "take")}</div><p class="fe-sub">Coche ce que chaque unité donne. L'échange ne termine pas l'action.</p>`,
    buttons: [
      { action: "ok", label: "Échanger", icon: "fa-solid fa-right-left", default: true, callback: (ev, btn) => ({
        give: [...btn.form.querySelectorAll("input[name=give]:checked")].map(x => x.value),
        giveUnit: !!btn.form.querySelector("input[name=giveUnit]:checked"),
        takeUnit: !!btn.form.querySelector("input[name=takeUnit]:checked"),
        take: [...btn.form.querySelectorAll("input[name=take]:checked")].map(x => x.value)
      }) },
      { action: "cancel", label: "Annuler" }
    ],
    rejectClose: false
  }).catch(() => null);
  if (!res || typeof res !== "object" || (!res.give.length && !res.take.length && !res.giveUnit && !res.takeUnit)) return;
  const units = res.giveUnit || res.takeUnit;
  if (units && !exchangeCarried(carriedDoc(token)?.id ?? null, carriedDoc(partner)?.id ?? null, res.giveUnit, res.takeUnit)) {
    return ui.notifications.warn("Une unité ne peut en porter qu'une seule : coche les deux unités portées pour les échanger.");
  }
  const give = res.give.map(id => a.items.get(id)).filter(Boolean);
  const take = res.take.map(id => b.items.get(id)).filter(Boolean);
  const ops = [];
  if (give.length) ops.push({ op: "createItems", uuid: b.uuid, data: give.map(transferData) });
  if (take.length) ops.push({ op: "createItems", uuid: a.uuid, data: take.map(transferData) });
  for (const i of [...give, ...take]) ops.push({ op: "delete", uuid: i.uuid });
  if (units) ops.push(exchangeOperation(token, partner, res.giveUnit, res.takeUnit)); // le MJ poste le message du transport
  await applyOperations(ops);
  if (!give.length && !take.length) return;
  const list = (arr) => arr.map(i => `<b>${esc(i.name)}</b>`).join(", ");
  const lines = [];
  if (give.length) lines.push(`${esc(token.name)} donne ${list(give)} à ${esc(partner.name)}.`);
  if (take.length) lines.push(`${esc(partner.name)} donne ${list(take)} à ${esc(token.name)}.`);
  ChatMessage.create({ speaker: ChatMessage.getSpeaker({ token: token.document }), content: `<div class="fe-chat"><h3>Échange</h3><p>${lines.join("<br>")}</p></div>` });
}

/* ================================================================== */
/*  Clavier et hooks                                                   */
/* ================================================================== */

let keyHandler = null;

function addKeyListener() {
  if (keyHandler) return;
  keyHandler = (ev) => {
    if (!state.token) return;
    const tag = ev.target?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || ev.target?.isContentEditable) return;
    const k = ev.code;
    let handled = true;
    if (k === "ArrowDown") move(1);
    else if (k === "ArrowUp") move(-1);
    else if (k === "Enter" || k === "NumpadEnter" || k === "Space") activate();
    else if (k === "Escape" || k === "Backspace" || k === "ArrowLeft") back();
    else if (k === "ArrowRight") { const e = state.entries[state.index]; if (e?.sub) activate(); }
    else handled = false;
    if (handled) { ev.preventDefault(); ev.stopPropagation(); ev.stopImmediatePropagation?.(); }
  };
  window.addEventListener("keydown", keyHandler, true);
  document.addEventListener("pointerdown", outsideClick, true);
}

function removeKeyListener() {
  if (keyHandler) window.removeEventListener("keydown", keyHandler, true);
  keyHandler = null;
  document.removeEventListener("pointerdown", outsideClick, true);
}

function outsideClick(ev) {
  if (state.el && !state.el.contains(ev.target)) closeMenu();
}

/** Touche du menu : ouvre, ou valide l'entrée choisie si le menu est déjà ouvert. */
function onKey() {
  if (state.token) { activate(); return true; }
  const token = canvas?.ready ? canvas.tokens.controlled.find(t => isUnitActor(t.actor)) : null;
  if (!token) return false; // pas d'unité sélectionnée : la touche garde son usage de Foundry
  return openMenu(token);
}

export function registerActionMenu() {
  game.keybindings.register(MODULE_ID, "actionMenu", {
    name: "Menu d'action de l'unité",
    hint: "Avec une unité sélectionnée : affiche ses actions à côté du jeton (Attaque, Soin, Objet, Échanger, Attendre…). Appuie de nouveau pour valider, Échap pour revenir ; la souris marche aussi (clic pour choisir, clic droit pour revenir).",
    editable: [{ key: "KeyA", modifiers: ["Alt"] }],
    precedence: CONST.KEYBINDING_PRECEDENCE?.PRIORITY ?? 0,
    onDown: () => onKey()
  });
  Hooks.on("canvasPan", () => place());
  Hooks.on("canvasTearDown", () => closeMenu());
  Hooks.on("controlToken", (token, controlled) => { if (!controlled && token === state.token) closeMenu(); });
  Hooks.on("refreshToken", (token) => { if (token === state.token) place(); });
  Hooks.on("updateToken", (doc, change) => {
    if (doc !== state.token?.document || state.level !== "root") return;
    if ("x" in change || "y" in change || change.flags?.[MODULE_ID]) showRoot(true);
  });
  Hooks.on("deleteToken", (doc) => { if (doc === state.token?.document) closeMenu(); });
}

/** Macro / console : ouvre le menu de l'unité sélectionnée. */
export function actionMenuMacro() {
  const token = canvas.tokens.controlled.find(t => isUnitActor(t.actor));
  if (!token) return ui.notifications.warn("Sélectionne d'abord une de tes unités.");
  return openMenu(token);
}
