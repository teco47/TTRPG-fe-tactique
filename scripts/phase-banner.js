/**
 * FE Tactique – bannière plein écran « Phase joueur / Phase ennemie » (maquette A « Bandeau classique », validée par Teco le 07/12/2026).
 * Une bande de la couleur du camp traverse l'écran de gauche à droite, le texte glisse en sens inverse, puis tout repart.
 * Tour et phase sont des flags de la scène : chaque poste reçoit la mise à jour et joue la bannière lui-même (pas de socket).
 */
import { MODULE_ID } from "./config.js";

const DURATION = 2600; // ms, doit couvrir les animations CSS (.fe-pb-*)
const LABELS = { joueurs: "Phase Joueur", ennemis: "Phase Ennemie", allies: "Phase Alliée" };

const esc = (v) => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

/* ------------------------------------------------------------------ */
/*  Pur (testable hors Foundry)                                        */
/* ------------------------------------------------------------------ */

/** Clé tour + phase lue dans les flags d'une scène (« 3-ennemis »), ou "" sans bataille enregistrée. */
export function bannerKey(scene) {
  const b = scene?.flags?.[MODULE_ID]?.battle;
  if (!b) return "";
  const phase = LABELS[b.phase] ? b.phase : "joueurs";
  return `${Math.max(1, Number(b.turn) || 1)}-${phase}`;
}

/** Contenu de la bannière. phase : "joueurs" | "ennemis" | "allies". */
export function bannerHTML({ phase = "joueurs", turn = 1 } = {}) {
  const p = LABELS[phase] ? phase : "joueurs";
  return `<div class="fe-pb-dim"></div><div class="fe-pb-band"></div>
<div class="fe-pb-text"><small>Tour ${esc(Math.max(1, Number(turn) || 1))}</small><b>${LABELS[p]}</b></div>`;
}

/* ------------------------------------------------------------------ */
/*  Affichage                                                          */
/* ------------------------------------------------------------------ */
let el = null;
let timer = null;
const lastKey = new Map(); // scène → dernière clé vue sur ce poste

/** Joue la bannière sur ce poste. Sans argument : phase et tour de la scène affichée. */
export function showPhaseBanner(phase, turn) {
  if (phase === undefined) {
    const b = canvas?.scene?.flags?.[MODULE_ID]?.battle ?? {};
    phase = b.phase; turn = b.turn;
  }
  el?.remove();
  clearTimeout(timer);
  el = document.createElement("div");
  el.id = "fe-phase-banner";
  el.className = `fe-pb-${LABELS[phase] ? phase : "joueurs"}`;
  el.setAttribute("aria-live", "polite");
  el.innerHTML = bannerHTML({ phase, turn });
  document.body.appendChild(el);
  const mine = el;
  timer = setTimeout(() => { mine.remove(); if (el === mine) el = null; }, DURATION);
}

function enabled() {
  try { return game.settings.get(MODULE_ID, "phaseBanner"); } catch (e) { return true; }
}

export function registerPhaseBannerSettings() {
  game.settings.register(MODULE_ID, "phaseBanner", {
    name: "Bannière de phase",
    hint: "Affiche « Phase Joueur » ou « Phase Ennemie » en plein écran à chaque changement de phase ou de tour. Réglage propre à chaque joueur.",
    scope: "client", config: true, type: Boolean, default: true
  });
}

export function registerPhaseBannerHooks() {
  Hooks.on("canvasReady", (c) => { if (c.scene) lastKey.set(c.scene.id, bannerKey(c.scene)); });
  Hooks.on("updateScene", (scene, change) => {
    const f = change?.flags?.[MODULE_ID];
    if (!f || !("battle" in f || "-=battle" in f)) return;
    const key = bannerKey(scene);
    const changed = key && key !== lastKey.get(scene.id);
    lastKey.set(scene.id, key);
    // Seulement la scène affichée : modifier le chapitre ou l'objectif ne rejoue rien.
    if (!changed || scene.id !== canvas?.scene?.id || !enabled()) return;
    const b = scene.flags[MODULE_ID].battle;
    showPhaseBanner(b.phase, b.turn);
  });
}
