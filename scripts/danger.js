/**
 * FE Tactique – zone de danger ennemie, comme dans Fire Emblem : toutes les cases que les unités ennemies
 * peuvent attaquer ce tour (déplacement avec les coûts de terrain de leur profil + portée de leurs armes).
 * Affichage local : chaque joueur et le MJ l'allument pour lui seul, comme le filtre de terrain.
 */
import { MODULE_ID, propsOf } from "./config.js";
import { weaponRange, weaponRestriction } from "./engine.js";
import { unitMoves } from "./range.js";

const LAYER = "fe-danger";
const TERRAIN_LAYER = "fe-terrain-view";
export const DANGER_COLOR = 0x9b2fd6;

const key = (i, j) => `${i},${j}`;
const setting = (k, d) => { try { return game.settings.get(MODULE_ID, k); } catch (e) { return d; } };
export const dangerOn = () => !!setting("dangerZone", false);

/* ------------------------------------------------------------------ */
/*  Calcul pur                                                         */
/* ------------------------------------------------------------------ */

/**
 * Portées qui menacent : une par arme offensive que l'unité peut manier (arme cassée, rang trop bas,
 * tome sous Silence et sceptres exclus). weapons : objets de readWeapon ; restrict(w) -> raison ou null.
 */
export function threatRanges(weapons, rangeOf, restrict = () => null) {
  const out = [];
  for (const w of weapons ?? []) {
    if (!w || w.cat === "sceptre" || w.special === "dome" || restrict(w)) continue;
    const [min, max] = rangeOf(w);
    if (max > 0 && !out.some(r => r[0] === min && r[1] === max)) out.push([min, max]);
  }
  return out;
}

/**
 * Cases menacées par une unité : à portée d'une de ses armes depuis une case où elle peut s'arrêter
 * (sa case de départ, ou une case atteignable libre). Contrairement à attackCells, les cases de
 * déplacement comptent aussi : une unité qui s'y trouve peut être attaquée depuis la case voisine.
 */
export function threatCells({ rows, cols, moves, ranges, occupied = () => false, start }) {
  const out = new Set();
  if (!ranges?.length) return out;
  const reach = Math.max(...ranges.map(r => r[1]));
  for (const k of moves.keys()) {
    const [i, j] = k.split(",").map(Number);
    if (occupied(i, j) && !(i === start.i && j === start.j)) continue;
    for (let di = -reach; di <= reach; di++) {
      for (let dj = -reach; dj <= reach; dj++) {
        const d = Math.abs(di) + Math.abs(dj);
        if (!ranges.some(([min, max]) => d >= min && d <= max)) continue;
        const ni = i + di, nj = j + dj;
        if (ni < 0 || nj < 0 || ni >= rows || nj >= cols) continue;
        out.add(key(ni, nj));
      }
    }
  }
  return out;
}

/** Mouvement pris en compte pour la zone : 0 pour un ennemi « Immobile » (il ne fait que riposter sur place). */
export function dangerMovement(behavior, mvt) {
  return behavior === "immobile" ? 0 : mvt;
}

/* ------------------------------------------------------------------ */
/*  Plateau Foundry                                                    */
/* ------------------------------------------------------------------ */

/** Jetons ennemis pris en compte : hostiles, visibles, avec des PV. */
function enemyTokens() {
  const H = CONST.TOKEN_DISPOSITIONS.HOSTILE;
  return (canvas.tokens?.placeables ?? []).filter(t => {
    const doc = t.document;
    if (doc.disposition !== H || doc.hidden || !t.actor) return false;
    if (!game.user.isGM && t.visible === false) return false; // caché par la vision ou le brouillard
    const pv = Number(propsOf(t.actor)?.pv);
    return !(Number.isFinite(pv) && pv <= 0);
  });
}

/** Union des cases menacées par tous les ennemis visibles de la scène : { cells: Set, i0, j0, count }. */
export function computeDangerZone() {
  const cells = new Set();
  let i0 = 0, j0 = 0, count = 0;
  for (const t of enemyTokens()) {
    let z;
    try {
      const behavior = t.actor.getFlag?.(MODULE_ID, "behavior");
      z = unitMoves(t, { mvt: dangerMovement(behavior, null) });
    } catch (e) {
      console.warn(`${MODULE_ID} | zone de danger : ${t.name}`, e);
      continue;
    }
    if (!z) continue;
    const ranges = threatRanges(z.unit.weapons, (w) => weaponRange(z.unit, w), (w) => weaponRestriction(z.unit, w));
    if (!ranges.length) continue;
    ({ i0, j0 } = z);
    count++;
    for (const k of threatCells({ rows: z.rows, cols: z.cols, moves: z.moves, ranges, start: z.start, occupied: z.occupied })) cells.add(k);
  }
  return { cells, i0, j0, count };
}

export function clearDangerZone() {
  const grid = canvas?.interface?.grid ?? canvas?.grid;
  try { grid?.clearHighlightLayer?.(LAYER); } catch (e) { /* ignore */ }
}

/** Dessine la zone de danger sur la scène affichée (si le joueur l'a allumée). */
export function drawDangerZone() {
  clearDangerZone();
  if (!dangerOn() || !canvas?.ready || !canvas.scene || !canvas.grid || canvas.grid.isGridless) return;
  const grid = canvas.interface?.grid ?? canvas.grid;
  if (!grid.highlightPosition) return;
  const alpha = Math.min(1, Math.max(0.05, Number(setting("dangerZoneAlpha", 0.3)) || 0.3));
  const layer = grid.addHighlightLayer?.(LAYER);
  // Au-dessus du filtre de terrain, sous la zone bleue et rouge de l'unité sélectionnée.
  try {
    const parent = layer?.parent;
    const terrain = grid.highlightLayers?.[TERRAIN_LAYER];
    const idx = terrain && terrain.parent === parent ? parent.getChildIndex(terrain) + 1 : 0;
    parent?.setChildIndex?.(layer, Math.min(idx, parent.children.length - 1));
  } catch (e) { /* ignore */ }
  const { cells, i0, j0 } = computeDangerZone();
  for (const k of cells) {
    const [i, j] = k.split(",").map(Number);
    const p = canvas.grid.getTopLeftPoint({ i: i + i0, j: j + j0 });
    grid.highlightPosition(LAYER, { x: p.x, y: p.y, color: DANGER_COLOR, border: DANGER_COLOR, alpha });
  }
}

/** Allume ou éteint la zone de danger pour ce joueur seulement. Sans argument : bascule. */
export async function toggleDangerZone(on) {
  const value = typeof on === "boolean" ? on : !dangerOn();
  await game.settings.set(MODULE_ID, "dangerZone", value);
  return value;
}

/** Après un changement des réglages : met à jour le bouton et redessine. */
export function onDangerChange() {
  const tool = ui.controls?.controls?.tokens?.tools?.feDangerZone;
  if (tool) tool.active = dangerOn();
  try { ui.controls?.render?.(); } catch (e) { /* ignore */ }
  if (typeof canvas !== "undefined" && canvas?.ready) drawDangerZone();
}

/** Bouton « Zone de danger » dans les outils des jetons (tout le monde). */
function addControlButton(controls) {
  const tokens = Array.isArray(controls) ? controls.find(c => c.name === "token" || c.name === "tokens") : (controls.tokens ?? controls.token);
  if (!tokens) return;
  const tool = {
    name: "feDangerZone",
    title: "FE : zone de danger ennemie (pour toi seulement)",
    icon: "fa-solid fa-skull",
    toggle: true,
    active: dangerOn(),
    order: 52,
    visible: true,
    onChange: (event, active) => { if (!!active !== dangerOn()) toggleDangerZone(!!active); }
  };
  if (Array.isArray(tokens.tools)) tokens.tools.push(tool);
  else if (tokens.tools) tokens.tools.feDangerZone = tool;
}

export function registerDangerSettings() {
  const client = (key, data) => game.settings.register(MODULE_ID, key, { scope: "client", config: true, onChange: onDangerChange, ...data });
  client("dangerZone", { name: "Zone de danger ennemie", hint: "Colore en violet toutes les cases que les ennemis visibles peuvent attaquer ce tour (déplacement, terrain et portée de toutes leurs armes). Visible par toi seul. Aussi avec le bouton crâne des outils des jetons, la touche Alt+D ou la macro FE – Zone de danger (on/off).", type: Boolean, default: false });
  client("dangerZoneAlpha", { name: "Zone de danger : opacité", hint: "De 0,1 (léger) à 1 (opaque).", type: Number, default: 0.3, range: { min: 0.1, max: 1, step: 0.05 } });
}

export function registerDangerHooks() {
  Hooks.on("getSceneControlButtons", addControlButton);
  Hooks.on("canvasReady", () => { if (dangerOn()) drawDangerZone(); });
  Hooks.on("canvasTearDown", clearDangerZone);
  const redraw = foundry.utils.debounce ? foundry.utils.debounce(drawDangerZone, 250) : drawDangerZone;
  const later = () => { if (dangerOn() && canvas?.ready) redraw(); };
  const onScene = (doc) => { if (doc?.parent === canvas?.scene) later(); };
  for (const h of ["createToken", "deleteToken", "createRegion", "updateRegion", "deleteRegion", "createWall", "updateWall", "deleteWall"]) Hooks.on(h, onScene);
  // Déplacement : on attend la fin de l'animation pour lire la position finale.
  Hooks.on("updateToken", (doc) => {
    if (doc?.parent !== canvas?.scene || !dangerOn()) return;
    const t = doc.object;
    const p = t?.movementAnimationPromise;
    if (p?.then) p.then(later, later); else later();
  });
  Hooks.on("updateActor", later);
  for (const h of ["createItem", "updateItem", "deleteItem"]) Hooks.on(h, (item) => { if (item?.parent) later(); });
  // Vision du joueur : un ennemi qui entre ou sort du champ de vision.
  Hooks.on("sightRefresh", later);
}
