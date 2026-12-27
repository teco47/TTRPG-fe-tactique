/**
 * FE Tactique – cadre de bataille posé sur la scène, comme un plateau de jeu.
 * Le MJ pose des Tiles dans la marge de la carte et choisit leur « Zone FE » (titre, liste, fiche, boutons).
 * Le module affiche l'interface pile sur chaque Tile : elle bouge et zoome avec la carte.
 * Une carte d'interlude utilise les mêmes Tiles avec les zones du camp (camp.js).
 * Tour et phase sont enregistrés sur la scène ; une unité qui a attaqué (ou utilisé un sceptre) est grisée jusqu'à la phase suivante de son camp.
 */
import { MODULE_ID, isUnitActor, unitPortrait } from "./config.js";
import { readUnit, effectiveStats } from "./engine.js";
import { CAMP_ZONES, CAMP_FLOAT_ZONES, isPlaceZone, campZoneHTML, campFont, handleCampClick } from "./camp.js";
import { carrierDoc } from "./transport.js";
import { sceneType } from "./scene-type.js";
import { panelState, onPanelRefresh, refresh, currentToken, tokenPanelHTML, handleTabClick } from "./unit-panel.js";

export const BATTLE_ZONES = { titre: "Titre, objectif et tour", liste: "Liste des unités", fiche: "Fiche de l'unité", boutons: "Boutons de macro" };
export const ZONES = { ...BATTLE_ZONES, ...CAMP_ZONES };
const DEFAULT_BUTTONS = "Attaquer=FE – Attaquer; Sceptre=FE – Utiliser un sceptre; Convoi=FE – Convoi; Niveau=FE – Montée de niveau; Bonus=FE – Bonus temporaire";
const DEFAULT_GM_BUTTONS = "Fin de phase=FE – Fin de phase; Loot=FE – Loot; Ennemi=FE – Générer un ennemi";
const PHASES = { joueurs: "Phase joueur", ennemis: "Phase ennemie" };
/** Camps de la liste, d'après le champ « Type d'unité » (role) de la fiche. */
export const CAMPS = { joueurs: "Armée", allies: "Alliés", ennemis: "Ennemis" };
export const campOfRole = (role) => role === "ennemi" ? "ennemis" : (role === "neutre" ? "allies" : "joueurs");

const esc = (v) => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const setting = (k, d) => { try { return game.settings.get(MODULE_ID, k); } catch (e) { return d; } };

/* ------------------------------------------------------------------ */
/*  Pur (testable hors Foundry)                                        */
/* ------------------------------------------------------------------ */

/** « Libellé=Nom de macro; … » → [{ label, macro }]. Sans « = », le nom de la macro sert de libellé. */
export function parseButtons(text) {
  return String(text ?? "").split(/[;\n]+/).map(s => s.trim()).filter(Boolean).map(s => {
    const i = s.indexOf("=");
    return i < 0 ? { label: s, macro: s } : { label: s.slice(0, i).trim() || s.slice(i + 1).trim(), macro: s.slice(i + 1).trim() };
  }).filter(b => b.macro);
}

/** État de bataille d'une scène, avec les valeurs par défaut. */
export function battleState(scene) {
  const f = scene?.flags?.[MODULE_ID]?.battle ?? {};
  return {
    chapter: f.chapter ?? scene?.navName ?? scene?.name ?? "",
    objective: f.objective ?? "",
    objective2: f.objective2 ?? "",
    turn: Math.max(1, Number(f.turn) || 1),
    phase: PHASES[f.phase] ? f.phase : "joueurs",
    // Compteur de changements de tour/phase : distingue deux passages par le même « tour 3 » (retour en arrière du MJ).
    seq: Math.max(0, Number(f.seq) || 0)
  };
}

/** Phase suivante après la fin de la phase d'un camp. */
export function nextPhase(state, endingCamp) {
  const starting = endingCamp === "joueurs" ? "ennemis" : "joueurs";
  return { ...state, phase: starting, turn: starting === "joueurs" ? state.turn + 1 : state.turn };
}

/** Unités de la liste : lords d'abord, puis par nom. entries : [{ name, role, … }]. */
export function sortRoster(entries) {
  return [...entries].sort((a, b) => Number(b.role === "principal") - Number(a.role === "principal") || a.name.localeCompare(b.name, "fr"));
}

export function titleHTML(st, { isGM = false, turns = true } = {}) {
  return `<div class="fe-bh-title${isGM ? " fe-bh-edit" : ""}" ${isGM ? 'data-action="edit" title="Cliquer pour modifier"' : ""}>
    <div class="fe-bh-chapter">${esc(st.chapter)}</div>
    ${st.objective ? `<div class="fe-bh-obj">Objectif : ${esc(st.objective)}</div>` : ""}
    ${st.objective2 ? `<div class="fe-bh-obj2">${esc(st.objective2)}</div>` : ""}
    ${turns ? `<div class="fe-bh-turn">Tour ${esc(st.turn)} <span class="fe-bh-phase fe-bh-${st.phase}">${PHASES[st.phase]}</span></div>` : ""}
  </div>`;
}

/** Camp affiché : celui demandé s'il a des unités, sinon le premier camp présent. */
export function pickCamp(entries, wanted) {
  const present = Object.keys(CAMPS).filter(c => entries.some(e => campOfRole(e.role) === c));
  return present.includes(wanted) ? wanted : (present[0] ?? "joueurs");
}

/**
 * entries : [{ id, name, img, hp, pvMax, role, acted, selected, hidden, carriedBy (nom du porteur) }] déjà triées, tous camps confondus.
 * Un onglet par camp présent ; seules les unités du camp choisi sont listées.
 */
export function rosterHTML(allEntries, wanted = "joueurs") {
  const camp = pickCamp(allEntries, wanted);
  const present = Object.keys(CAMPS).filter(c => allEntries.some(e => campOfRole(e.role) === c));
  const entries = allEntries.filter(e => campOfRole(e.role) === camp);
  const left = entries.filter(e => !e.acted && !e.carriedBy).length;
  const tabs = present.length > 1
    ? `<nav class="fe-bh-camps">${present.map(c => `<a data-camp="${c}" class="fe-bh-camp-${c}${c === camp ? " on" : ""}">${CAMPS[c]} <span>${allEntries.filter(e => campOfRole(e.role) === c).length}</span></a>`).join("")}</nav>`
    : `<div class="fe-bh-head">${CAMPS[camp]} <span>${entries.length}</span></div>`;
  return `${tabs}
    <div class="fe-bh-roster">${entries.map(e => {
      const pct = Math.max(0, Math.min(100, Math.round(100 * e.hp / (e.pvMax || 1))));
      return `<div class="fe-bh-unit fe-bh-u-${camp}${e.selected ? " sel" : ""}${e.acted ? " done" : ""}${e.hidden || e.carriedBy ? " hid" : ""}" data-token="${esc(e.id)}"${e.carriedBy ? ` title="Porté par ${esc(e.carriedBy)}"` : e.hidden ? ' title="Caché : visible par le MJ seulement"' : ""}>
        ${e.img ? `<img src="${esc(e.img)}" class="${e.role === "principal" ? "lord" : ""}" alt="">` : `<div class="fe-bh-noimg"></div>`}
        <div class="fe-bh-uname">${esc(e.name)}</div>
        <div class="fe-bh-bar${pct <= 50 ? " low" : ""}"><div style="width:${pct}%"></div></div>
      </div>`;
    }).join("") || `<div class="fe-bh-empty">Aucune unité sur la carte</div>`}</div>
    <div class="fe-bh-foot">${left} unité${left > 1 ? "s" : ""} peu${left > 1 ? "vent" : "t"} encore agir</div>`;
}

/**
 * Rectangle d'une Tile en coordonnées de la scène. Foundry v14 place x/y au centre de la Tile :
 * on prend le cadre calculé par Foundry (placeable.bounds) quand il existe, sinon on recentre.
 */
export function tileRect(tile) {
  const b = tile?.object?.bounds;
  if (b && Number.isFinite(b.width) && b.width > 0) return { x: b.x, y: b.y, w: b.width, h: b.height };
  const w = Math.abs(Number(tile.width) || 0), h = Math.abs(Number(tile.height) || 0);
  return { x: (Number(tile.x) || 0) - w / 2, y: (Number(tile.y) || 0) - h / 2, w, h };
}

const zoneStyle = (r) => `left:${r.x}px;top:${r.y}px;width:${r.w}px;height:${r.h}px`;

export function buttonsHTML(buttons, gmButtons = []) {
  const b = (x, gm) => `<button type="button" class="fe-bh-btn${gm ? " gm" : ""}" data-macro="${esc(x.macro)}">${esc(x.label)}</button>`;
  return `<div class="fe-bh-buttons">${buttons.map(x => b(x, false)).join("")}${gmButtons.length ? `<span class="fe-bh-sep"></span>${gmButtons.map(x => b(x, true)).join("")}` : ""}</div>`;
}

/* ------------------------------------------------------------------ */
/*  Réglages et hooks                                                  */
/* ------------------------------------------------------------------ */

export function registerBattleHudSettings() {
  const world = (key, data) => game.settings.register(MODULE_ID, key, { scope: "world", config: true, onChange: () => refresh(), ...data });
  world("battleHud", { name: "Cadre de bataille sur les Tiles", hint: "Affiche le titre, la liste des unités, la fiche et les boutons sur les Tiles dont la « Zone FE » est choisie (configuration de la Tile). L'interface fait partie du décor : elle bouge et zoome avec la carte.", type: Boolean, default: true });
  world("battleHudText", { name: "Cadre : taille du texte (en cases)", hint: "Hauteur du texte en fraction de case : 0.25 = un quart de case.", type: Number, default: 0.25, range: { min: 0.08, max: 0.6, step: 0.01 } });
  world("battleHudBackground", { name: "Cadre : fond sombre", hint: "Décoché : fond transparent, pour laisser voir l'image de la Tile.", type: Boolean, default: true });
  world("battleButtons", { name: "Cadre : boutons des joueurs", hint: "Libellé=Nom de la macro, séparés par des points-virgules.", type: String, default: DEFAULT_BUTTONS });
  world("battleButtonsGM", { name: "Cadre : boutons du MJ", hint: "Visibles par le MJ seulement. Même format.", type: String, default: DEFAULT_GM_BUTTONS });
  game.settings.register(MODULE_ID, "battleHudOff", { name: "Cadre : le masquer pour moi", scope: "client", config: true, type: Boolean, default: false, onChange: () => refresh() });
  game.settings.register(MODULE_ID, "battleFloat", { name: "Cadre de bataille en fenêtre flottante", hint: "Affiche le titre, la liste des unités, la fiche et les boutons dans une fenêtre que tu déplaces et redimensionnes sur ton écran, pour toi seulement. Aussi avec le bouton du cadre dans les outils des jetons, Alt+B ou la macro FE – Cadre de bataille (fenêtre).", scope: "client", config: true, type: Boolean, default: false, onChange: () => { syncFloatTool(); refresh(); } });
  game.settings.register(MODULE_ID, "battleFloatRect", { scope: "client", config: false, type: Object, default: {} });
}

export function registerBattleHudHooks() {
  onPanelRefresh(render);
  game.keybindings.register(MODULE_ID, "battleFloatToggle", {
    name: "Cadre de bataille en fenêtre (afficher / masquer)",
    hint: "Fenêtre flottante du cadre de bataille, pour toi seulement.",
    editable: [{ key: "KeyB", modifiers: ["Alt"] }],
    onDown: () => { toggleBattleFloat(); return true; }
  });
  Hooks.on("getSceneControlButtons", addFloatControlButton);
  globalThis.addEventListener?.("resize", () => { if (floatEl && !floatEl.hidden) placeFloat(); });
  for (const h of ["createTile", "updateTile", "deleteTile", "updateScene", "createToken"]) Hooks.on(h, () => refresh());
  Hooks.on("canvasReady", () => { startSync(); refresh(); });
  Hooks.on("refreshTile", (tile) => { if (tile.document?.getFlag?.(MODULE_ID, "zone")) refresh(); });
  Hooks.on("canvasTearDown", () => { stopSync(); if (root) root.hidden = true; });
  Hooks.on("controlToken", () => { panelState.pinned = null; });
  // Unités qui ont agi : grisées sur la carte
  Hooks.on("refreshToken", (token) => {
    if (token.document.getFlag?.(MODULE_ID, "acted") && token.mesh) token.mesh.tint = 0x707070;
  });
  Hooks.on("updateToken", (doc, change) => {
    if (change?.flags?.[MODULE_ID] && "acted" in change.flags[MODULE_ID]) doc.object?.renderFlags?.set({ refreshMesh: true });
  });
  Hooks.on("renderTileConfig", injectTileConfig);
}

/** Liste « Zone FE » dans la configuration d'une Tile. */
function injectTileConfig(app, element) {
  const html = element instanceof HTMLElement ? element : element?.[0];
  const tile = app.document;
  if (!html || !tile || html.querySelector(`[name='flags.${MODULE_ID}.zone']`)) return;
  const anchor = html.querySelector("[name='texture.src']")?.closest(".form-group") ?? html.querySelector(".form-group");
  if (!anchor) return;
  const cur = tile.getFlag(MODULE_ID, "zone") ?? "";
  const div = document.createElement("div");
  div.className = "form-group";
  div.innerHTML = `<label>Zone FE</label><div class="form-fields"><select name="flags.${MODULE_ID}.zone">
      <option value="">Aucune</option>${[["Bataille", BATTLE_ZONES], ["Interlude", CAMP_ZONES]].map(([g, zones]) => `<optgroup label="${g}">${Object.entries(zones).map(([k, l]) => `<option value="${k}" ${k === cur ? "selected" : ""}>${l}</option>`).join("")}</optgroup>`).join("")}
    </select></div><p class="hint">FE Tactique affiche cette partie de l'interface sur la Tile. Un lieu d'interlude garde l'image de la Tile et devient un bouton.</p>`;
  anchor.before(div);
  app.setPosition?.({ height: "auto" });
}

/* ------------------------------------------------------------------ */
/*  Tour et phase, unités qui ont agi                                  */
/* ------------------------------------------------------------------ */

/** Après « Fin de phase » (MJ) : avance le tour et dégrise le camp qui commence. */
export async function advanceBattle(endingCamp, scene = canvas?.scene) {
  if (!scene || !game.user.isGM) return;
  const st = nextPhase(battleState(scene), endingCamp);
  await scene.setFlag(MODULE_ID, "battle", { turn: st.turn, phase: st.phase, seq: st.seq + 1 });
  await clearActed(scene, (t) => camp(t) === st.phase);
  await markPhaseStart(scene, st.phase);
}

/** Retient la case de chaque unité du camp qui commence sa phase (Garde ferme : « n'a pas utilisé son Mouvement »). */
async function markPhaseStart(scene, phase) {
  const inPhase = (t) => (camp(t) === "ennemis" ? "ennemis" : "joueurs") === phase;
  const updates = scene.tokens.filter(inPhase).map(t => ({ _id: t.id, [`flags.${MODULE_ID}.phaseStart`]: { x: t.x, y: t.y } }));
  if (updates.length) await scene.updateEmbeddedDocuments("Token", updates);
}

/** Nouveau chapitre (MJ) : tour 1, phase joueur, plus personne de grisé. */
export async function resetBattle(scene = canvas?.scene) {
  if (!scene || !game.user.isGM) return;
  await scene.setFlag(MODULE_ID, "battle", { turn: 1, phase: "joueurs", seq: battleState(scene).seq + 1 });
  await clearActed(scene, () => true);
  await markPhaseStart(scene, "joueurs");
  // Les points de départ de la bataille précédente ne valent plus (même clé « 1-joueurs »).
  const anchors = scene.tokens.filter(t => t.getFlag(MODULE_ID, "anchor")).map(t => ({ _id: t.id, [`flags.${MODULE_ID}.anchor`]: null }));
  if (anchors.length) await scene.updateEmbeddedDocuments("Token", anchors);
}

async function clearActed(scene, filter) {
  const updates = scene.tokens.filter(t => t.getFlag(MODULE_ID, "acted") && filter(t)).map(t => ({ _id: t.id, [`flags.${MODULE_ID}.acted`]: false }));
  if (updates.length) await scene.updateEmbeddedDocuments("Token", updates);
}

function camp(tokenDoc) {
  const d = tokenDoc.disposition;
  return d === CONST.TOKEN_DISPOSITIONS.FRIENDLY ? "joueurs" : (d === CONST.TOKEN_DISPOSITIONS.HOSTILE ? "ennemis" : "neutres");
}

/** Opération (pour applyOperations) qui marque l'unité comme ayant agi. */
export function actedOperation(token) {
  const doc = token?.document ?? token;
  return doc?.uuid ? { op: "update", uuid: doc.uuid, data: { [`flags.${MODULE_ID}.acted`]: true } } : null;
}

async function editTitle() {
  const scene = canvas?.scene;
  if (!scene || !game.user.isGM) return;
  const st = battleState(scene);
  const data = await foundry.applications.api.DialogV2.wait({
    window: { title: "Cadre de bataille" },
    content: `<div class="form-group"><label>Chapitre</label><input name="chapter" value="${esc(st.chapter)}"></div>
      <div class="form-group"><label>Objectif</label><input name="objective" value="${esc(st.objective)}"></div>
      <div class="form-group"><label>Objectif secondaire</label><input name="objective2" value="${esc(st.objective2)}"></div>
      <div class="form-group"><label>Tour</label><input name="turn" type="number" min="1" value="${st.turn}"></div>
      <div class="form-group"><label>Phase</label><select name="phase">${Object.entries(PHASES).map(([k, l]) => `<option value="${k}" ${k === st.phase ? "selected" : ""}>${l}</option>`).join("")}</select></div>`,
    buttons: [
      { action: "ok", label: "Enregistrer", default: true, callback: (e, b) => Object.fromEntries(["chapter", "objective", "objective2", "turn", "phase"].map(k => [k, b.form.elements[k].value])) },
      { action: "cancel", label: "Annuler" }
    ],
    rejectClose: false
  }).catch(() => null);
  if (!data || data === "cancel") return;
  data.turn = Math.max(1, Number(data.turn) || 1);
  // Tour ou phase changés à la main (retour en arrière pendant un test, etc.) : nouveaux points de départ des zones.
  data.seq = st.seq + (data.turn !== st.turn || data.phase !== st.phase ? 1 : 0);
  await scene.setFlag(MODULE_ID, "battle", data);
}

/* ------------------------------------------------------------------ */
/*  Affichage                                                          */
/* ------------------------------------------------------------------ */
let root = null;
let layer = null;
let lastMatrix = "";
let tickerFn = null;
let rosterCamp = "joueurs"; // onglet de la liste, propre à chaque joueur

function zoneTiles(scene = canvas?.scene) {
  // Une Tile cachée cache sa zone aux joueurs ; le MJ la voit en transparence.
  return (scene?.tiles?.contents ?? []).filter(t => ZONES[t.getFlag(MODULE_ID, "zone")] && (!t.hidden || game.user.isGM));
}

function ensureRoot() {
  if (root) return root;
  root = document.createElement("div");
  root.id = "fe-battle-hud";
  layer = document.createElement("div");
  layer.className = "fe-bh-layer";
  root.appendChild(layer);
  root.addEventListener("click", onClick);
  root.addEventListener("dblclick", onDblClick);
  const board = document.getElementById("board");
  if (board?.parentElement) board.after(root); else document.body.prepend(root);
  return root;
}

/** Recopie la transformation de la caméra (position et zoom) sur la couche HTML. */
function syncTransform() {
  if (!layer || !canvas?.ready || !canvas.stage) return;
  const t = canvas.stage.worldTransform;
  const r = canvas.app?.view?.getBoundingClientRect?.() ?? { left: 0, top: 0 };
  const m = `matrix(${t.a},${t.b},${t.c},${t.d},${t.tx + r.left},${t.ty + r.top})`;
  if (m !== lastMatrix) { layer.style.transform = m; lastMatrix = m; }
}

function startSync() {
  stopSync();
  tickerFn = () => syncTransform();
  canvas.app?.ticker?.add(tickerFn);
}

function stopSync() {
  if (tickerFn) canvas?.app?.ticker?.remove(tickerFn);
  tickerFn = null;
  lastMatrix = "";
}

function rosterEntries(scene) {
  const selected = currentToken()?.id;
  const out = [];
  for (const t of canvas.tokens.placeables) {
    const actor = t.actor;
    const carrier = carrierDoc(t); // une unité portée reste dans la liste, même cachée de la carte
    if (!actor || !isUnitActor(actor) || (t.document.hidden && !game.user.isGM && (!carrier || carrier.hidden))) continue;
    const unit = readUnit(actor, { token: t.document });
    const pvMax = effectiveStats(unit).pvMax;
    out.push({
      id: t.id, name: t.name || actor.name, img: unitPortrait(actor, t.document), role: unit.role,
      hp: unit.hp, pvMax, acted: !!t.document.getFlag(MODULE_ID, "acted"), selected: t.id === selected, hidden: !!t.document.hidden, carriedBy: carrier?.name ?? ""
    });
  }
  return sortRoster(out);
}

function render() {
  const scene = canvas?.scene;
  const tiles = setting("battleHud", true) && !setting("battleHudOff", false) ? zoneTiles(scene) : [];
  const hadFiche = panelState.suppressed;
  const floatOn = floatOpen();
  // La fiche est déjà dans une Tile ou dans la fenêtre flottante : pas de panneau fixe en double.
  // Sur une carte d'interlude, elle cacherait le panneau du camp.
  panelState.suppressed = floatOn || sceneType(scene) === "interlude" || tiles.some(t => t.getFlag(MODULE_ID, "zone") === "fiche");
  renderFloat(floatOn);
  if (!tiles.length) {
    if (root) root.hidden = true;
    if (hadFiche !== panelState.suppressed) refresh();
    return;
  }
  ensureRoot();
  root.classList.toggle("fe-bh-plain", !setting("battleHudBackground", true));
  layer.style.setProperty("--fe-bh-font", `${Math.round((scene.grid?.size ?? 100) * setting("battleHudText", 0.25))}px`);
  const st = battleState(scene);
  const hasPlaces = tiles.some(t => isPlaceZone(t.getFlag(MODULE_ID, "zone")));
  const html = tiles.map(t => {
    const zone = t.getFlag(MODULE_ID, "zone");
    const inner = zoneInner(zone, scene, st, { tabs: !hasPlaces }), rect = tileRect(t);
    const font = CAMP_ZONES[zone] ? `;--fe-bh-font:${campFont(zone, rect)}px` : "";
    return `<div class="fe-bh-zone fe-bh-${zone}${isPlaceZone(zone) ? " fe-bh-lieu" : ""}${t.hidden ? " fe-bh-hidden" : ""}" style="${zoneStyle(rect)}${font}">${inner}</div>`;
  }).join("");
  // Garde la position de défilement de la liste
  const scroll = layer.querySelector(".fe-bh-roster")?.scrollTop ?? 0;
  const campScroll = layer.querySelector(".fe-camp-panel")?.scrollTop ?? 0;
  layer.innerHTML = html;
  const campPanel = layer.querySelector(".fe-camp-panel");
  if (campPanel) campPanel.scrollTop = campScroll;
  const roster = layer.querySelector(".fe-bh-roster");
  if (roster) roster.scrollTop = scroll;
  root.hidden = false;
  if (!tickerFn) startSync();
  syncTransform();
  if (hadFiche !== panelState.suppressed) refresh();
}

/** Contenu d'une zone du cadre (Tile ou fenêtre flottante). */
function zoneInner(zone, scene, st, { tabs = false } = {}) {
  try {
    if (CAMP_ZONES[zone]) return campZoneHTML(zone, scene, { tabs });
    if (zone === "titre") return titleHTML(st, { isGM: game.user.isGM, turns: sceneType(scene) === "bataille" });
    if (zone === "liste") return rosterHTML(rosterEntries(scene), rosterCamp);
    if (zone === "boutons") return buttonsHTML(parseButtons(setting("battleButtons", DEFAULT_BUTTONS)), game.user.isGM ? parseButtons(setting("battleButtonsGM", DEFAULT_GM_BUTTONS)) : []);
    if (zone === "fiche") {
      const tok = currentToken();
      return tok ? `<div class="fe-bh-sheet">${tokenPanelHTML(tok)}</div>` : `<div class="fe-bh-empty">Sélectionne une unité</div>`;
    }
  } catch (err) {
    console.warn(`${MODULE_ID} | cadre de bataille (${zone})`, err);
  }
  return "";
}

/* ------------------------------------------------------------------ */
/*  Fenêtre flottante (propre à chaque joueur)                         */
/* ------------------------------------------------------------------ */
let floatEl = null;
let floatBody = null;
let floatDrag = null;
let floatSaveTimer = null;
export const FLOAT_ZONES = ["titre", "liste", "fiche", "boutons"];
const FLOAT_DEFAULT = { left: 120, top: 80, width: 340, height: 560, collapsed: false };

const floatOpen = () => !!setting("battleFloat", false);

/**
 * Pur : garde la fenêtre dans l'écran (au moins la barre de titre visible et attrapable).
 * rect : { left, top, width, height }, vw/vh : taille de l'écran.
 */
export function clampFloatRect(rect, vw, vh) {
  const r = { ...FLOAT_DEFAULT, ...(rect ?? {}) };
  const num = (v, d) => Number.isFinite(Number(v)) ? Number(v) : d;
  const width = Math.max(220, Math.min(num(r.width, FLOAT_DEFAULT.width), Math.max(220, vw)));
  const height = Math.max(120, Math.min(num(r.height, FLOAT_DEFAULT.height), Math.max(120, vh)));
  const left = Math.max(0, Math.min(num(r.left, FLOAT_DEFAULT.left), Math.max(0, vw - 80)));
  const top = Math.max(0, Math.min(num(r.top, FLOAT_DEFAULT.top), Math.max(0, vh - 32)));
  return { left, top, width, height, collapsed: !!r.collapsed };
}

/** Pur : contenu de la fenêtre, une section par zone. inner(zone) → HTML de la zone. zones : celles du type de carte. */
export function floatBodyHTML(inner, zones = FLOAT_ZONES) {
  return zones.map(z => `<div class="fe-bh-zone fe-bh-${z}">${inner(z)}</div>`).join("");
}

/** Affiche (true), masque (false) ou bascule la fenêtre flottante. Réglage propre à ce joueur. */
export async function toggleBattleFloat(force) {
  const on = force === undefined ? !floatOpen() : !!force;
  await game.settings.set(MODULE_ID, "battleFloat", on);
  return on;
}

/** Bouton « Cadre de bataille en fenêtre » dans les outils des jetons (tout le monde). */
function addFloatControlButton(controls) {
  const tokens = Array.isArray(controls) ? controls.find(c => c.name === "token" || c.name === "tokens") : (controls.tokens ?? controls.token);
  if (!tokens) return;
  const tool = {
    name: "feBattleFloat",
    title: "FE : interface de la carte en fenêtre, combat ou camp (pour toi seulement)",
    icon: "fa-solid fa-chess-board",
    toggle: true,
    active: floatOpen(),
    order: 52,
    visible: true,
    onChange: (event, active) => { if (!!active !== floatOpen()) toggleBattleFloat(!!active); }
  };
  if (Array.isArray(tokens.tools)) tokens.tools.push(tool);
  else if (tokens.tools) tokens.tools.feBattleFloat = tool;
}

function syncFloatTool() {
  const c = ui.controls?.controls;
  const tokens = Array.isArray(c) ? c.find(x => x.name === "token" || x.name === "tokens") : (c?.tokens ?? c?.token);
  const tool = Array.isArray(tokens?.tools) ? tokens.tools.find(t => t.name === "feBattleFloat") : tokens?.tools?.feBattleFloat;
  if (tool) tool.active = floatOpen();
  try { ui.controls?.render?.(); } catch (e) { /* ignore */ }
}

let floatPending = {}; // changements pas encore enregistrés (l'enregistrement attend la fin du geste)

function floatRect() {
  return clampFloatRect({ ...(setting("battleFloatRect", {}) ?? {}), ...floatPending }, window.innerWidth, window.innerHeight);
}

function saveFloatRect(patch) {
  floatPending = { ...floatPending, ...patch };
  clearTimeout(floatSaveTimer);
  floatSaveTimer = setTimeout(() => {
    const data = { ...FLOAT_DEFAULT, ...(setting("battleFloatRect", {}) ?? {}), ...floatPending };
    floatPending = {};
    game.settings.set(MODULE_ID, "battleFloatRect", data).catch(() => {});
  }, 250);
}

function ensureFloat() {
  if (floatEl) return floatEl;
  floatEl = document.createElement("section");
  floatEl.id = "fe-battle-float";
  floatEl.className = "fe-bh-float";
  floatEl.innerHTML = `<header class="fe-bf-bar" title="Glisser pour déplacer">
      <span class="fe-bf-title">Cadre de bataille</span>
      <a class="fe-bf-btn" data-float="collapse" title="Réduire / déplier">▁</a>
      <a class="fe-bf-btn" data-float="close" title="Fermer (Alt+B)">✕</a>
    </header><div class="fe-bf-body"></div>`;
  floatBody = floatEl.querySelector(".fe-bf-body");
  floatEl.addEventListener("click", (ev) => {
    const b = ev.target.closest?.("[data-float]");
    if (b) {
      if (b.dataset.float === "close") toggleBattleFloat(false);
      else { const c = !floatEl.classList.contains("collapsed"); floatEl.classList.toggle("collapsed", c); saveFloatRect({ collapsed: c }); placeFloat(); }
      return;
    }
    onClick(ev);
  });
  floatEl.addEventListener("dblclick", onDblClick);
  const bar = floatEl.querySelector(".fe-bf-bar");
  bar.addEventListener("pointerdown", (ev) => {
    if (ev.button !== 0 || ev.target.closest?.("[data-float]")) return;
    const r = floatEl.getBoundingClientRect();
    floatDrag = { dx: ev.clientX - r.left, dy: ev.clientY - r.top };
    bar.setPointerCapture?.(ev.pointerId);
    ev.preventDefault();
  });
  bar.addEventListener("pointermove", (ev) => {
    if (!floatDrag) return;
    const r = clampFloatRect({ ...floatRect(), left: ev.clientX - floatDrag.dx, top: ev.clientY - floatDrag.dy }, window.innerWidth, window.innerHeight);
    floatEl.style.left = `${r.left}px`;
    floatEl.style.top = `${r.top}px`;
  });
  const endDrag = (ev) => {
    if (!floatDrag) return;
    floatDrag = null;
    bar.releasePointerCapture?.(ev.pointerId);
    saveFloatRect({ left: parseFloat(floatEl.style.left) || 0, top: parseFloat(floatEl.style.top) || 0 });
  };
  bar.addEventListener("pointerup", endDrag);
  bar.addEventListener("pointercancel", endDrag);
  // Redimensionnement (poignée en bas à droite, CSS resize) : on retient la taille.
  if (typeof ResizeObserver !== "undefined") {
    new ResizeObserver(() => {
      if (floatEl.hidden || floatEl.classList.contains("collapsed")) return;
      const w = Math.round(floatEl.offsetWidth), h = Math.round(floatEl.offsetHeight);
      const cur = floatRect();
      if (w && h && (Math.abs(w - cur.width) > 1 || Math.abs(h - cur.height) > 1)) saveFloatRect({ width: w, height: h });
    }).observe(floatEl);
  }
  document.body.appendChild(floatEl);
  placeFloat();
  return floatEl;
}

function placeFloat() {
  if (!floatEl) return;
  const r = floatRect();
  floatEl.classList.toggle("collapsed", r.collapsed);
  Object.assign(floatEl.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: r.collapsed ? "" : `${r.height}px` });
}

function renderFloat(on) {
  if (!on) { if (floatEl) floatEl.hidden = true; return; }
  const wasHidden = !floatEl || floatEl.hidden;
  ensureFloat();
  if (wasHidden) placeFloat();
  const scene = canvas?.scene;
  const camp = !!scene && sceneType(scene) === "interlude";
  floatEl.querySelector(".fe-bf-title").textContent = camp ? "Camp" : "Cadre de bataille";
  let html;
  if (!scene || !canvas?.ready) html = `<div class="fe-bh-empty">Aucune scène affichée</div>`;
  else {
    const st = battleState(scene);
    html = floatBodyHTML((z) => zoneInner(z, scene, st, { tabs: true }), camp ? CAMP_FLOAT_ZONES : FLOAT_ZONES);
  }
  const scroll = floatBody.querySelector(".fe-bh-roster")?.scrollTop ?? 0;
  const bodyScroll = floatBody.scrollTop;
  floatBody.innerHTML = html;
  const roster = floatBody.querySelector(".fe-bh-roster");
  if (roster) roster.scrollTop = scroll;
  floatBody.scrollTop = bodyScroll;
  floatEl.hidden = false;
}

function tokenById(id) {
  return canvas.tokens.get(id) ?? null;
}

async function onClick(ev) {
  if (handleTabClick(ev) || handleCampClick(ev)) return;
  const campTab = ev.target.closest?.("[data-camp]");
  if (campTab) { rosterCamp = campTab.dataset.camp; return refresh(); }
  if (ev.target.closest?.("[data-action='edit']")) return editTitle();
  const btn = ev.target.closest?.("[data-macro]");
  if (btn) {
    const name = btn.dataset.macro;
    const macro = game.macros.getName(name) ?? (name.includes(".") ? await fromUuid(name).catch(() => null) : null);
    if (!macro) return ui.notifications.warn(`Macro introuvable : ${name}`);
    return macro.execute();
  }
  const card = ev.target.closest?.("[data-token]");
  if (card) {
    const token = tokenById(card.dataset.token);
    if (!token) return;
    const carrier = carrierDoc(token)?.object;
    if (carrier) panelState.pinned = token; // portée : on montre sa fiche et on va à son porteur
    else if (token.isOwner) { token.control({ releaseOthers: true }); panelState.pinned = null; }
    else panelState.pinned = token;
    const at = (carrier ?? token).center;
    canvas.animatePan({ x: at.x, y: at.y, duration: 250 });
    refresh();
  }
}

function onDblClick(ev) {
  const card = ev.target.closest?.("[data-token]");
  const token = card ? tokenById(card.dataset.token) : null;
  if (token?.actor?.testUserPermission?.(game.user, "OBSERVER")) token.actor.sheet.render(true);
}
