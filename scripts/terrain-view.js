/**
 * FE Tactique – filtre de terrain : colore chaque case selon son terrain (lu dans les Régions, comme les coûts
 * de déplacement). Affichage local : chaque joueur et le MJ l'allument pour lui seul, rien n'est envoyé aux autres.
 */
import { MODULE_ID, TERRAINS, TERRAIN_COLORS } from "./config.js";
import { terrainAtPoint } from "./terrain.js";

const LAYER = "fe-terrain-view";
const LEGEND_ID = "fe-terrain-legend";

const setting = (k, d) => { try { return game.settings.get(MODULE_ID, k); } catch (e) { return d; } };
export const terrainViewOn = () => !!setting("terrainView", false);

/** Cases de la scène (centre et coin), sur toute la zone de la carte. */
function sceneCells() {
  const d = canvas.dimensions;
  const size = canvas.grid.size;
  const r = d.sceneRect ?? { x: d.sceneX, y: d.sceneY, width: d.sceneWidth, height: d.sceneHeight };
  const i0 = Math.floor(r.y / size), j0 = Math.floor(r.x / size);
  const rows = Math.ceil(r.height / size) + 1, cols = Math.ceil(r.width / size) + 1;
  const inside = (p) => p.x >= r.x && p.x < r.x + r.width && p.y >= r.y && p.y < r.y + r.height;
  const out = [];
  for (let i = i0; i < i0 + rows; i++) {
    for (let j = j0; j < j0 + cols; j++) {
      const c = canvas.grid.getCenterPoint({ i, j });
      if (inside(c)) out.push({ i, j, center: c });
    }
  }
  return out;
}

/** Terrain de chaque case : [{ i, j, terrain }]. Fonction pure côté calcul, testée hors Foundry. */
export function terrainCells(cells, terrainAt) {
  return cells.map(c => ({ i: c.i, j: c.j, terrain: terrainAt(c.center) }));
}

/** Couleur d'un terrain pour le filtre, ou null si la case reste sans couleur. */
export function terrainColor(terrain, { plains = false } = {}) {
  if (terrain === "plaine" && !plains) return null;
  return TERRAIN_COLORS[terrain] ?? null;
}

export function clearTerrainView() {
  const grid = canvas?.interface?.grid ?? canvas?.grid;
  try { grid?.clearHighlightLayer?.(LAYER); } catch (e) { /* ignore */ }
  document.getElementById(LEGEND_ID)?.remove();
}

/** Dessine le filtre sur la scène affichée (si le joueur l'a allumé). */
export function drawTerrainView() {
  clearTerrainView();
  if (!terrainViewOn() || !canvas?.ready || !canvas.scene || !canvas.grid || canvas.grid.isGridless) return;
  const grid = canvas.interface?.grid ?? canvas.grid;
  if (!grid.highlightPosition) return;
  const alpha = Math.min(1, Math.max(0.05, Number(setting("terrainViewAlpha", 0.5)) || 0.5));
  const plains = !!setting("terrainViewPlains", false);
  const layer = grid.addHighlightLayer?.(LAYER);
  // Sous la zone de déplacement et de portée : le filtre est le premier calque de surbrillance.
  try { layer?.parent?.setChildIndex?.(layer, 0); } catch (e) { /* ignore */ }
  const scene = canvas.scene;
  const cells = terrainCells(sceneCells(), (p) => terrainAtPoint({ x: p.x, y: p.y, elevation: 0 }, scene));
  const seen = new Set();
  for (const { i, j, terrain } of cells) {
    const color = terrainColor(terrain, { plains });
    if (color === null) continue;
    seen.add(terrain);
    const p = canvas.grid.getTopLeftPoint({ i, j });
    grid.highlightPosition(LAYER, { x: p.x, y: p.y, color, alpha });
  }
  if (setting("terrainViewLegend", true)) showLegend([...seen]);
}

/** Légende des couleurs présentes sur la carte, en bas de l'écran. */
function showLegend(terrains) {
  if (!terrains.length) return;
  const order = Object.keys(TERRAINS);
  terrains.sort((a, b) => order.indexOf(a) - order.indexOf(b));
  const hex = (n) => `#${n.toString(16).padStart(6, "0")}`;
  const div = document.createElement("div");
  div.id = LEGEND_ID;
  div.innerHTML = terrains.map(t => `<span class="fe-tl-item"><i style="background:${hex(TERRAIN_COLORS[t])}"></i>${TERRAINS[t].label}</span>`).join("");
  document.body.appendChild(div);
}

/** Allume ou éteint le filtre pour ce joueur seulement. Sans argument : bascule. */
export async function toggleTerrainView(on) {
  const value = typeof on === "boolean" ? on : !terrainViewOn();
  await game.settings.set(MODULE_ID, "terrainView", value);
  return value;
}

/** Après un changement des réglages du filtre : met à jour le bouton et redessine. */
export function onTerrainViewChange() {
  const tool = ui.controls?.controls?.tokens?.tools?.feTerrainView;
  if (tool) tool.active = terrainViewOn();
  try { ui.controls?.render?.(); } catch (e) { /* ignore */ }
  if (typeof canvas !== "undefined" && canvas?.ready) drawTerrainView();
}

/** Bouton « Filtre de terrain » dans les outils des jetons (tout le monde). */
function addControlButton(controls) {
  const tokens = Array.isArray(controls) ? controls.find(c => c.name === "token" || c.name === "tokens") : (controls.tokens ?? controls.token);
  if (!tokens) return;
  const tool = {
    name: "feTerrainView",
    title: "FE : filtre de terrain (pour toi seulement)",
    icon: "fa-solid fa-layer-group",
    toggle: true,
    active: terrainViewOn(),
    order: 51,
    visible: true,
    onChange: (event, active) => { if (!!active !== terrainViewOn()) toggleTerrainView(!!active); }
  };
  if (Array.isArray(tokens.tools)) tokens.tools.push(tool);
  else if (tokens.tools) tokens.tools.feTerrainView = tool;
}

export function registerTerrainViewSettings() {
  const client = (key, data) => game.settings.register(MODULE_ID, key, { scope: "client", config: true, onChange: onTerrainViewChange, ...data });
  client("terrainView", { name: "Filtre de terrain", hint: "Colore les cases selon leur terrain (Régions). Visible par toi seul. Aussi avec le bouton calques des outils des jetons, la touche Alt+F ou la macro FE – Filtre de terrain (on/off).", type: Boolean, default: false });
  client("terrainViewAlpha", { name: "Filtre de terrain : opacité", hint: "De 0,1 (léger) à 1 (opaque).", type: Number, default: 0.5, range: { min: 0.1, max: 1, step: 0.05 } });
  client("terrainViewPlains", { name: "Filtre de terrain : colorer les plaines", hint: "Décoché : les plaines (cases sans Région) restent sans couleur.", type: Boolean, default: false });
  client("terrainViewLegend", { name: "Filtre de terrain : légende", hint: "Affiche en bas de l'écran les couleurs des terrains présents sur la carte.", type: Boolean, default: true });
}

export function registerTerrainViewHooks() {
  Hooks.on("getSceneControlButtons", addControlButton);
  Hooks.on("canvasReady", () => { if (terrainViewOn()) drawTerrainView(); });
  Hooks.on("canvasTearDown", clearTerrainView);
  const later = foundry.utils.debounce ? foundry.utils.debounce(drawTerrainView, 200) : drawTerrainView;
  for (const h of ["createRegion", "updateRegion", "deleteRegion"]) {
    Hooks.on(h, (doc) => { if (terrainViewOn() && doc?.parent === canvas?.scene) later(); });
  }
}
