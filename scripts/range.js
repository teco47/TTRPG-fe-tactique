/**
 * FE Tactique – affichage à la Fire Emblem : cases atteignables en bleu, portée d'attaque en rouge
 * (vert pour un sceptre). Tient compte des coûts de terrain du profil, des murs, des ennemis et de l'arme équipée.
 */
import { MODULE_ID, isUnitActor } from "./config.js";
import { readUnit, effectiveStats, equippedWeapon, weaponReach, hasTrait } from "./engine.js";
import { terrainAtPoint, moveCost, tokenOffset, zoneCosts } from "./terrain.js";
import { battleState } from "./battle-hud.js";

const LAYER = "fe-range";
const COLORS = { move: 0x2f6fde, attack: 0xd63a3a, staff: 0x3fbf5a };

/* ------------------------------------------------------------------ */
/*  Calcul pur                                                         */
/* ------------------------------------------------------------------ */

const key = (i, j) => `${i},${j}`;

/**
 * Cases atteignables (Dijkstra, 4 voisins).
 * opts : { rows, cols, start: {i,j}, mvt, cost(i,j) -> nombre | null, enemy(i,j) -> bool, wall(a,b) -> bool }
 * Retour : Map "i,j" -> coût dépensé. On traverse les alliés, pas les ennemis (sauf passThrough).
 */
export function reachableCells({ rows, cols, start, mvt, cost, enemy = () => false, wall = () => false, passThrough = false }) {
  const best = new Map([[key(start.i, start.j), 0]]);
  const queue = [[0, start.i, start.j]];
  while (queue.length) {
    queue.sort((a, b) => a[0] - b[0]);
    const [spent, i, j] = queue.shift();
    if (spent > (best.get(key(i, j)) ?? Infinity)) continue;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const ni = i + di, nj = j + dj;
      if (ni < 0 || nj < 0 || ni >= rows || nj >= cols) continue;
      if (!passThrough && enemy(ni, nj)) continue;
      const c = cost(ni, nj);
      if (c === null || c === undefined || !Number.isFinite(c)) continue;
      const total = spent + c;
      if (total > mvt) continue;
      if (wall({ i, j }, { i: ni, j: nj })) continue;
      if (total < (best.get(key(ni, nj)) ?? Infinity)) {
        best.set(key(ni, nj), total);
        queue.push([total, ni, nj]);
      }
    }
  }
  return best;
}

/**
 * Cases à portée depuis les cases où l'unité peut s'arrêter (portée Manhattan [min, max]).
 * occupied(i,j) : case prise par une autre unité (on ne peut pas s'y arrêter).
 */
export function attackCells({ rows, cols, moves, range: [min, max], occupied = () => false, start }) {
  const out = new Set();
  if (max <= 0) return out;
  for (const k of moves.keys()) {
    const [i, j] = k.split(",").map(Number);
    if (occupied(i, j) && !(i === start.i && j === start.j)) continue;
    for (let di = -max; di <= max; di++) {
      for (let dj = -max; dj <= max; dj++) {
        const d = Math.abs(di) + Math.abs(dj);
        if (d < min || d > max) continue;
        const ni = i + di, nj = j + dj;
        if (ni < 0 || nj < 0 || ni >= rows || nj >= cols) continue;
        const nk = key(ni, nj);
        if (!moves.has(nk)) out.add(nk);
      }
    }
  }
  return out;
}

/* ------------------------------------------------------------------ */
/*  Zone ancrée au début de la phase                                   */
/* ------------------------------------------------------------------ */

/**
 * Clé de la phase en cours d'une scène (« 3-joueurs#12 ») : une ancre ne vaut que pour sa phase.
 * Le compteur `seq` change à chaque changement de tour ou de phase, même quand le MJ revient à un tour déjà joué :
 * les anciennes positions de ce tour ne reviennent pas.
 */
export function phaseKey(scene) {
  const st = battleState(scene);
  return `${st.turn}-${st.phase}#${st.seq}`;
}

/** Ancre valable d'un jeton pour la phase `key` (position {x, y} au début de la phase), ou null. */
export function validAnchor(flags, key) {
  const a = flags?.[MODULE_ID]?.anchor;
  return a && a.key === key && Number.isFinite(a.x) && Number.isFinite(a.y) ? a : null;
}

/** Le centre d'un jeton en (x, y), de taille w × h pixels, est-il dans le rectangle de la carte ? Sans rectangle : oui. */
export function onBoard(rect, x, y, w = 0, h = 0) {
  if (!rect) return true;
  const cx = x + w / 2, cy = y + h / 2;
  return cx >= rect.x && cy >= rect.y && cx < rect.x + rect.width && cy < rect.y + rect.height;
}

/**
 * Point de départ à noter au premier déplacement de la phase : la position d'avant le déplacement, sauf si le jeton
 * attendait hors du plateau (renfort posé en cours de tour) : on part alors de la case où il arrive.
 * Retour : {x, y}, ou null si le jeton reste hors du plateau.
 */
export function startPosition(rect, from, to, w = 0, h = 0) {
  if (onBoard(rect, from.x, from.y, w, h)) return { x: from.x, y: from.y };
  if (onBoard(rect, to.x, to.y, w, h)) return { x: to.x, y: to.y };
  return null;
}

export const anchorEnabled = () => { try { return !!game.settings.get(MODULE_ID, "rangeAnchor"); } catch (e) { return false; } };

/** Rectangle de la carte (sans la marge) et taille en pixels d'un jeton. */
function boardRect(scene) { return scene?.dimensions?.sceneRect ?? null; }
function tokenPixels(doc) {
  const size = doc.parent?.dimensions?.size ?? canvas?.grid?.size ?? 100;
  return { w: (doc.width ?? 1) * size, h: (doc.height ?? 1) * size };
}
/** Ancre utilisable d'un jeton pour la phase en cours (ignorée si elle est hors du plateau). */
function currentAnchor(doc) {
  const a = validAnchor(doc.flags, phaseKey(doc.parent));
  if (!a) return null;
  const { w, h } = tokenPixels(doc);
  return onBoard(boardRect(doc.parent), a.x, a.y, w, h) ? a : null;
}

/** Position d'où partent la zone : l'ancre de la phase si le mode est actif, sinon la position actuelle. */
function originOf(token) {
  const doc = token.document;
  if (anchorEnabled()) {
    const a = currentAnchor(doc);
    if (a) return { x: a.x, y: a.y };
  }
  return { x: doc.x, y: doc.y };
}

/**
 * Avant le premier déplacement d'un jeton dans la phase : on note sa position de départ dans la même mise à jour
 * (le joueur qui bouge son jeton a le droit de l'écrire). Les déplacements suivants de la phase ne la changent plus.
 */
function rememberStart(doc, change) {
  if (!anchorEnabled() || !doc.actor || !isUnitActor(doc.actor)) return;
  if (!("x" in change) && !("y" in change)) return;
  if (currentAnchor(doc)) return;
  const { w, h } = tokenPixels(doc);
  const pos = startPosition(boardRect(doc.parent), { x: doc.x, y: doc.y }, { x: change.x ?? doc.x, y: change.y ?? doc.y }, w, h);
  foundry.utils.setProperty(change, `flags.${MODULE_ID}.anchor`, pos ? { key: phaseKey(doc.parent), ...pos } : null);
}

/** Mises à jour qui donnent à ces jetons leur position actuelle comme point de départ (aucun pour ceux hors plateau). */
function reanchorUpdates(scene, docs) {
  const key = phaseKey(scene), rect = boardRect(scene);
  return docs.filter(t => t.actor && isUnitActor(t.actor)).map(t => {
    const { w, h } = tokenPixels(t);
    return { _id: t.id, [`flags.${MODULE_ID}.anchor`]: onBoard(rect, t.x, t.y, w, h) ? { key, x: t.x, y: t.y } : null };
  });
}

/** (MJ) Toutes les unités de la scène prennent leur position actuelle comme point de départ de la phase. */
export async function reanchorAll(scene = canvas?.scene) {
  if (!scene || !game.user.isGM) return;
  const updates = reanchorUpdates(scene, [...scene.tokens]);
  if (updates.length) await scene.updateEmbeddedDocuments("Token", updates);
  ui.notifications.info(`Zones réancrées : ${updates.length} unité${updates.length > 1 ? "s" : ""} partent de leur position actuelle.`);
  refreshSoon();
}

/**
 * (MJ) Les unités données (par défaut : les jetons sélectionnés) prennent leur position actuelle comme point de
 * départ de la phase. Pour un renfort arrivé en cours de tour, ou une unité replacée à la main.
 */
export async function reanchorTokens(tokens) {
  if (!game.user.isGM) return ui.notifications.warn("Seul le MJ réinitialise le mouvement.");
  const docs = (tokens ?? canvas?.tokens?.controlled ?? []).map(t => t?.document ?? t).filter(Boolean);
  if (!docs.length) return ui.notifications.warn("Sélectionne au moins une unité (ou utilise FE – Réancrer les zones pour toute la scène).");
  const scene = docs[0].parent;
  const updates = reanchorUpdates(scene, docs.filter(d => d.parent === scene));
  if (!updates.length) return ui.notifications.warn("Aucune unité dans la sélection.");
  await scene.updateEmbeddedDocuments("Token", updates);
  const names = docs.filter(d => updates.some(u => u._id === d.id)).map(d => d.name);
  const many = names.length > 1;
  ui.notifications.info(`Mouvement réinitialisé : ${names.join(", ")} ${many ? "partent de leur" : "part de sa"} position actuelle pour ce tour.`);
  refreshSoon();
}

function refreshSoon() { if (typeof canvas !== "undefined" && canvas?.ready) setTimeout(refreshForControlled, 50); }

/** Bouton « Réinitialiser le mouvement » dans le HUD du jeton (clic droit), pour le MJ. */
function addHudButton(hud, html) {
  if (!game.user.isGM) return;
  const doc = hud?.object?.document;
  if (!doc?.actor || !isUnitActor(doc.actor)) return;
  const root = html instanceof HTMLElement ? html : html?.[0];
  const col = root?.querySelector?.(".col.right") ?? root?.querySelector?.(".col.left");
  if (!col || col.querySelector(".fe-reanchor")) return;
  const btn = document.createElement("div");
  btn.className = "control-icon fe-reanchor";
  btn.dataset.tooltip = "FE : réinitialiser le mouvement (la zone part d'ici pour ce tour)";
  btn.setAttribute("aria-label", btn.dataset.tooltip);
  btn.innerHTML = `<i class="fa-solid fa-arrows-rotate"></i>`;
  btn.addEventListener("click", (ev) => {
    ev.preventDefault(); ev.stopPropagation();
    const ctl = canvas.tokens?.controlled ?? [];
    reanchorTokens(ctl.some(t => t.id === doc.id) ? ctl : [doc]);
  });
  col.append(btn);
}

/** Active ou désactive la zone ancrée (MJ). Sans argument : bascule. */
export async function toggleAnchor(on) {
  if (!game.user.isGM) return ui.notifications.warn("Seul le MJ change ce réglage.");
  const value = typeof on === "boolean" ? on : !anchorEnabled();
  await game.settings.set(MODULE_ID, "rangeAnchor", value);
  ui.notifications.info(value ? "Zone ancrée : la zone reste à la position de début de phase." : "Zone ancrée désactivée : la zone suit le jeton.");
  return value;
}

/** Après un changement du réglage : met à jour le bouton et la zone affichée. */
export function onAnchorSettingChange(value) {
  const tool = ui.controls?.controls?.tokens?.tools?.feRangeAnchor;
  if (tool) tool.active = !!value;
  try { ui.controls?.render?.(); } catch (e) { /* ignore */ }
  if (typeof canvas !== "undefined" && canvas?.ready) refreshForControlled();
}

/** Bouton « Zone ancrée » dans les outils des jetons (MJ). */
function addControlButton(controls) {
  if (!game.user.isGM) return;
  const tokens = Array.isArray(controls) ? controls.find(c => c.name === "token" || c.name === "tokens") : (controls.tokens ?? controls.token);
  if (!tokens) return;
  const tool = {
    name: "feRangeAnchor",
    title: "FE : zone ancrée au début de la phase",
    icon: "fa-solid fa-anchor",
    toggle: true,
    active: anchorEnabled(),
    order: 50,
    visible: true,
    onChange: (event, active) => { if (active !== anchorEnabled()) toggleAnchor(!!active); }
  };
  if (Array.isArray(tokens.tools)) tokens.tools.push(tool);
  else if (tokens.tools) tokens.tools.feRangeAnchor = tool;
}

/* ------------------------------------------------------------------ */
/*  Plateau Foundry                                                    */
/* ------------------------------------------------------------------ */

export function sceneGrid() {
  const d = canvas.dimensions;
  const size = canvas.grid.size;
  const r = d.sceneRect ?? { x: d.sceneX, y: d.sceneY, width: d.sceneWidth, height: d.sceneHeight };
  const i0 = Math.floor(r.y / size), j0 = Math.floor(r.x / size);
  return { i0, j0, rows: Math.ceil(r.height / size), cols: Math.ceil(r.width / size), size };
}

export function hostile(a, b) {
  const da = a.document.disposition, db = b.document.disposition;
  const F = CONST.TOKEN_DISPOSITIONS.FRIENDLY, H = CONST.TOKEN_DISPOSITIONS.HOSTILE;
  return (da === F && db === H) || (da === H && db === F);
}

function wallBetween(a, b) {
  try {
    const backend = CONFIG.Canvas.polygonBackends?.move;
    if (!backend?.testCollision) return false;
    const pa = canvas.grid.getCenterPoint(a), pb = canvas.grid.getCenterPoint(b);
    return !!backend.testCollision(pa, pb, { type: "move", mode: "any" });
  } catch (e) {
    return false;
  }
}

/**
 * Cases atteignables d'une unité sur la scène affichée.
 * opts : { origin: {x, y} (sinon position actuelle), mvt (sinon Mouvement de l'unité) }
 * Retour : { unit, moves, start, rows, cols, i0, j0, occupied(i, j) } ou null.
 */
export function unitMoves(token, { origin = null, mvt = null } = {}) {
  if (!isUnitActor(token?.actor) || !canvas?.grid || canvas.grid.isGridless) return null;
  const unit = readUnit(token.actor, { token: token.document });
  const st = effectiveStats(unit);
  const profil = unit.profil || "pied";
  const forestier = hasTrait(unit, "Forestier");
  const { i0, j0, rows, cols } = sceneGrid();
  const o = tokenOffset(origin ?? { x: token.document.x, y: token.document.y });
  const start = { i: o.i - i0, j: o.j - j0 };

  const others = canvas.tokens.placeables.filter(t => t !== token && !t.document.hidden && t.actor);
  const cellOf = (t) => { const c = tokenOffset(t); return key(c.i - i0, c.j - j0); };
  const enemies = new Set(others.filter(t => hostile(token, t)).map(cellOf));
  const occupiedSet = new Set(others.map(cellOf));
  const terrainCache = new Map();
  const extra = zoneCosts(unit, token.document);
  const cost = (i, j) => {
    const k = key(i, j);
    if (!terrainCache.has(k)) {
      const c = canvas.grid.getCenterPoint({ i: i + i0, j: j + j0 });
      terrainCache.set(k, terrainAtPoint({ x: c.x, y: c.y, elevation: token.document.elevation ?? 0 }));
    }
    const base = moveCost(terrainCache.get(k), profil, { forestier, couts: unit.couts });
    return base === null ? null : base + extra({ i: i + i0, j: j + j0 });
  };
  const moves = reachableCells({
    rows, cols, start, mvt: mvt ?? st.mvt, cost,
    enemy: (i, j) => enemies.has(key(i, j)),
    wall: (a, b) => wallBetween({ i: a.i + i0, j: a.j + j0 }, { i: b.i + i0, j: b.j + j0 }),
    passThrough: hasTrait(unit, "Insaisissable")
  });
  return { unit, moves, start, rows, cols, i0, j0, occupied: (i, j) => occupiedSet.has(key(i, j)) };
}

/** Calcule et affiche la zone d'une unité. */
export function showRange(token) {
  clearRange();
  const grid = canvas?.interface?.grid ?? canvas?.grid;
  if (!grid?.highlightPosition) return;
  const z = unitMoves(token, { origin: token ? originOf(token) : null });
  if (!z) return;
  const { unit, moves, start, rows, cols, i0, j0, occupied } = z;
  const w = equippedWeapon(unit);
  const range = w ? weaponReach(unit, w) : [0, 0]; // avec Tir courbé
  const attacks = attackCells({ rows, cols, moves, range, start, occupied });

  grid.addHighlightLayer?.(LAYER);
  const paint = (k, color) => {
    const [i, j] = k.split(",").map(Number);
    const p = canvas.grid.getTopLeftPoint({ i: i + i0, j: j + j0 });
    grid.highlightPosition(LAYER, { x: p.x, y: p.y, color, border: color, alpha: 0.35 });
  };
  for (const k of moves.keys()) paint(k, COLORS.move);
  const atkColor = w?.cat === "sceptre" ? COLORS.staff : COLORS.attack;
  for (const k of attacks) paint(k, atkColor);
  shown = token.id;
}

let shown = null;

/** Attend la fin de l'animation de déplacement d'un jeton (v13+ : movementAnimationPromise). */
async function afterMovement(doc) {
  const t = doc.object;
  try {
    for (let n = 0; n < 3; n++) {
      const p = t?.movementAnimationPromise ?? t?.animationContexts?.values?.().next?.().value?.promise ?? null;
      if (!p) break;
      await p;
    }
  } catch (e) { /* animation interrompue */ }
}
export function clearRange() {
  const grid = canvas?.interface?.grid ?? canvas?.grid;
  try { grid?.clearHighlightLayer?.(LAYER); } catch (e) { /* ignore */ }
  shown = null;
}

function refreshForControlled() {
  if (!game.settings.get(MODULE_ID, "rangeOnSelect")) return clearRange();
  const ctl = canvas.tokens?.controlled ?? [];
  if (ctl.length === 1) showRange(ctl[0]);
  else clearRange();
}

export function registerRangeHooks() {
  Hooks.on("controlToken", () => setTimeout(refreshForControlled, 0));
  Hooks.on("preUpdateToken", (doc, change) => { try { rememberStart(doc, change); } catch (e) { console.warn(`${MODULE_ID} | ancre`, e); } });
  Hooks.on("getSceneControlButtons", addControlButton);
  Hooks.on("renderTokenHUD", (hud, html) => { try { addHudButton(hud, html); } catch (e) { console.warn(`${MODULE_ID} | HUD`, e); } });
  // Après un déplacement ou un changement d'équipement, on recalcule.
  const later = foundry.utils.debounce ? foundry.utils.debounce(refreshForControlled, 150) : refreshForControlled;
  // Fin de déplacement : on efface la zone au départ, puis on la recalcule quand l'animation du jeton est finie.
  Hooks.on("updateToken", (doc, change) => {
    const moved = ["x", "y", "elevation"].some(k => k in (change ?? {}));
    if (!moved) { if (shown) later(); return; }
    const watched = shown === doc.id || canvas.tokens?.controlled?.some(t => t.id === doc.id);
    if (!watched) { if (shown) later(); return; }
    if (!anchorEnabled()) clearRange(); // zone ancrée : elle ne bouge pas, inutile de l'effacer pendant l'animation
    afterMovement(doc).then(() => later());
  });
  // Changement de phase : les ancres de la phase précédente ne valent plus.
  Hooks.on("updateScene", (scene, change) => {
    if (shown && scene === canvas?.scene && foundry.utils.hasProperty(change ?? {}, `flags.${MODULE_ID}.battle`)) later();
  });
  Hooks.on("updateItem", () => { if (shown) later(); });
  Hooks.on("updateActor", () => { if (shown) later(); });
  Hooks.on("canvasTearDown", clearRange);
}

/** Raccourci : zone du jeton survolé (ennemis compris), ou efface. */
export function toggleHoverRange() {
  const t = canvas.tokens?.hover ?? canvas.tokens?.controlled?.[0];
  if (!t || shown === t.id) return clearRange();
  showRange(t);
}
