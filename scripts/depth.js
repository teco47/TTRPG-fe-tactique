/**
 * FE Tactique – profondeur des jetons : un jeton plus bas sur la carte (Y plus grand) passe devant ceux du dessus,
 * pour que les grands sprites qui débordent vers le haut recouvrent la case du dessus sans la cacher à tort.
 * Les jetons sélectionnés ou ciblés passent devant tout le monde.
 *
 * Purement visuel et local : on change l'ordre d'affichage de l'image du jeton (mesh.sort), sans écrire dans la scène.
 * L'élévation reste prioritaire (Foundry trie d'abord par élévation, puis par cet ordre).
 */
import { MODULE_ID } from "./config.js";

/** Au-dessus de tout jeton posé (une carte fait au plus quelques centaines de cases de haut). */
export const RAISED = 1e6;

/** Ordre d'affichage : Y en cases (fraction pendant un déplacement), relevé si le jeton est sélectionné ou ciblé. */
export function depthSort(y, gridSize, { raised = false } = {}) {
  const row = Number(y) / (Number(gridSize) || 100);
  return (raised ? RAISED : 0) + row;
}

const enabled = () => { try { return game.settings.get(MODULE_ID, "tokenDepth") !== false; } catch (e) { return true; } };

export function applyDepth(token) {
  const mesh = token?.mesh;
  if (!mesh || mesh.destroyed || !token.document) return;
  const value = enabled()
    ? depthSort(token.y ?? token.document.y, canvas?.grid?.size, { raised: !!token.controlled || (token.targeted?.size ?? 0) > 0 })
    : (token.document.sort ?? 0);
  if (mesh.sort === value) return;
  mesh.sort = value;
  if (mesh.parent) mesh.parent.sortDirty = true;
}

/** Recalcule tous les jetons de la scène (réglage changé). */
export function refreshDepth() {
  for (const t of canvas?.tokens?.placeables ?? []) applyDepth(t);
}

export function registerDepthHooks() {
  Hooks.on("refreshToken", (token) => applyDepth(token));
  Hooks.on("controlToken", (token) => applyDepth(token));
  Hooks.on("targetToken", (user, token) => applyDepth(token));
  Hooks.on("canvasReady", () => refreshDepth());
}
