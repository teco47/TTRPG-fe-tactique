/**
 * FE Palettes – échange de palette des jetons, façon Fire Emblem GBA.
 *
 * Le sprite du jeton est redessiné dans une texture où chaque couleur de la palette de base devient la couleur
 * correspondante de la palette choisie (voir swap.js). Le choix est gardé dans le jeton (flag fe-palettes.palette) :
 * il survit au rechargement et tous les joueurs le voient. Sans choix, la palette suit la disposition
 * du jeton si le MJ l'a réglé.
 */
import { BASE_ID, buildUniforms, defaultData, detectBlock, findPalette, isIdentity, normalizeData, resolvePaletteId } from "./core.js";
import { PaletteSwap } from "./swap.js";
import { PaletteEditor, swatchesHTML } from "./editor.js";

export const MODULE_ID = "fe-palettes";
const FLAG = "palette";
const MACRO_ICON = `modules/${MODULE_ID}/icons/palette.svg`;

let cache = null;   // données normalisées
let version = 0;    // change à chaque modification des réglages

export function getData() {
  if (!cache) cache = normalizeData(game.settings.get(MODULE_ID, "data"));
  return cache;
}

export async function saveData(data) {
  await game.settings.set(MODULE_ID, "data", normalizeData(data));
}

/* ------------------------------------------------------------------ */
/* Textures recoloriées                                                */
/* ------------------------------------------------------------------ */

// Une texture recoloriée par couple (image d'origine, palette), partagée par tous les jetons qui l'affichent.
const swaps = new Map();          // clé -> { swap, users: Set<mesh>, base }
const blocks = new WeakMap();     // BaseTexture -> taille des pixels du dessin détectée
let ticking = false;

/** Lit l'image d'origine (image ou image courante de la vidéo) pour détecter la taille de ses pixels. */
function detectBlockOf(base) {
  if (blocks.has(base)) return blocks.get(base);
  const el = base.resource?.source;
  const w = base.realWidth, h = base.realHeight;
  if (!el || !w || !h) return null;
  if (el instanceof HTMLVideoElement && el.readyState < 2) return null;
  try {
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    const ctx = c.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(el, 0, 0, w, h);
    const k = detectBlock(ctx.getImageData(0, 0, w, h).data, w, h);
    if (k !== null) blocks.set(base, k);
    return k;
  } catch (err) {
    console.warn("FE Palettes | taille des pixels non détectée (image d'un autre domaine ?)", err);
    blocks.set(base, 1);
    return 1;
  }
}

function blockFor(data, base) {
  return data.blockSize || detectBlockOf(base) || 1;
}

function getSwap(source, palette, data) {
  const base = source.baseTexture;
  const key = `${base.uid}|${source.frame.x},${source.frame.y},${source.frame.width},${source.frame.height}|${palette.id}|${version}`;
  let entry = swaps.get(key);
  if (!entry) {
    const swap = new PaletteSwap(source, { nearest: data.pixelArt });
    const block = blockFor(data, base);
    swap.configure(buildUniforms(data, palette), block);
    entry = { swap, users: new Set(), base, block, detected: !!(data.blockSize || blocks.has(base)), data, palette };
    swaps.set(key, entry);
  }
  entry.swap.render(canvas.app.renderer);
  return entry;
}

function release(mesh) {
  const state = mesh._fePalette;
  if (!state) return;
  state.entry.users.delete(mesh);
  mesh._fePalette = null;
}

/** À chaque image : redessine les vidéos, finit la détection des pixels, libère les textures plus utilisées. */
function tick() {
  const renderer = canvas?.app?.renderer;
  if (!renderer) return;
  for (const [key, entry] of swaps) {
    for (const mesh of entry.users) if (mesh.destroyed || mesh._fePalette?.entry !== entry) entry.users.delete(mesh);
    if (!entry.users.size) {
      entry.swap.destroy();
      swaps.delete(key);
      continue;
    }
    if (!entry.detected) {
      const k = detectBlockOf(entry.base);
      if (k !== null) {
        entry.detected = true;
        entry.block = k;
        entry.swap.configure(buildUniforms(entry.data, entry.palette), k);
      }
    }
    entry.swap.render(renderer);
  }
}

function startTicker() {
  if (ticking || !canvas?.app?.ticker) return;
  // Après la mise à jour des vidéos (priorité normale), avant le rendu de la scène (priorité basse).
  canvas.app.ticker.add(tick, null, (PIXI.UPDATE_PRIORITY?.LOW ?? -25) + 10);
  ticking = true;
}

/** Remet la texture d'origine du jeton. */
function restore(mesh) {
  const state = mesh._fePalette;
  if (!state) return;
  if (!mesh.destroyed && mesh.texture === state.entry.swap.texture) mesh.texture = state.orig;
  release(mesh);
}

/** Pose, met à jour ou retire la recoloration d'un jeton posé sur la scène. */
export function refreshToken(token) {
  const mesh = token?.mesh;
  if (!mesh || mesh.destroyed || !token.document) return;
  const data = getData();
  const id = resolvePaletteId(data, token.document.getFlag(MODULE_ID, FLAG), token.document.disposition);
  const palette = id ? findPalette(data, id) : null;
  if (!palette || isIdentity(data, palette)) return restore(mesh);

  let state = mesh._fePalette;
  // Texture d'origine : celle que Foundry a posée (si elle a changé depuis, on repart de la nouvelle).
  const orig = state && mesh.texture === state.entry.swap.texture ? state.orig : mesh.texture;
  if (!orig?.baseTexture) return;
  const entry = getSwap(orig, palette, data);
  if (state?.entry !== entry) {
    if (state) release(mesh);
    entry.users.add(mesh);
    mesh._fePalette = state = { orig, entry };
  }
  if (mesh.texture !== entry.swap.texture) mesh.texture = entry.swap.texture;
  startTicker();
}

export function refreshAll() {
  for (const token of canvas?.tokens?.placeables ?? []) refreshToken(token);
}

/* ------------------------------------------------------------------ */
/* Recoloration des jetons sélectionnés                                */
/* ------------------------------------------------------------------ */

/**
 * Applique une palette aux jetons (par défaut : les jetons sélectionnés).
 * key : id ou nom de palette ; "base" = couleurs d'origine ; null ou "" = suivre la disposition.
 */
export async function setPalette(key, tokens = canvas?.tokens?.controlled ?? []) {
  const docs = tokens.map(t => t.document ?? t).filter(Boolean);
  if (!docs.length) return ui.notifications.warn("FE Palettes : sélectionne au moins un jeton.");
  let id = null;
  if (key != null && key !== "") {
    const palette = findPalette(getData(), key);
    if (!palette) return ui.notifications.warn(`FE Palettes : aucune palette « ${key} ». Vérifie le nom dans les réglages du module.`);
    id = palette.id;
  }
  const mine = docs.filter(d => d.isOwner);
  if (mine.length < docs.length) ui.notifications.warn(`FE Palettes : ${docs.length - mine.length} jeton(s) ignoré(s), ils ne t'appartiennent pas.`);
  for (const doc of mine) {
    if (id) await doc.setFlag(MODULE_ID, FLAG, id);
    else if (doc.getFlag(MODULE_ID, FLAG) !== undefined) await doc.unsetFlag(MODULE_ID, FLAG);
  }
  return mine.length;
}

/** Fenêtre de choix de la palette pour les jetons sélectionnés (appelée par la macro). */
export async function choosePalette(tokens = canvas?.tokens?.controlled ?? []) {
  if (!tokens.length) return ui.notifications.warn("FE Palettes : sélectionne au moins un jeton.");
  const data = getData();
  const current = tokens[0].document?.getFlag(MODULE_ID, FLAG) ?? "";
  const esc = foundry.utils.escapeHTML ?? (s => String(s));
  const row = (value, label, colors) => `
    <label class="fe-pal-choice">
      <input type="radio" name="palette" value="${esc(value)}" ${value === current ? "checked" : ""}>
      <span class="fe-pal-name">${esc(label)}</span>${colors ? swatchesHTML(colors) : ""}
    </label>`;
  const content = `<p>${tokens.length} jeton(s) sélectionné(s).</p><div class="fe-pal-choices">
    ${data.palettes.map(p => row(p.id, p.id === BASE_ID ? `${p.name} (couleurs d'origine)` : p.name, p.colors)).join("")}
    ${row("", "Selon la disposition du jeton", null)}
  </div>`;
  const { DialogV2 } = foundry.applications.api;
  const choice = await DialogV2.wait({
    window: { title: "Recolorier les jetons", icon: "fa-solid fa-palette" },
    classes: ["fe-palettes"],
    content,
    buttons: [
      { action: "apply", label: "Appliquer", icon: "fa-solid fa-check", default: true,
        callback: (event, button) => button.form.elements.palette?.value ?? "" },
      { action: "cancel", label: "Annuler" }
    ],
    rejectClose: false
  });
  if (choice === null || choice === undefined || choice === "cancel") return;
  return setPalette(choice, tokens);
}

/* ------------------------------------------------------------------ */
/* Macro                                                               */
/* ------------------------------------------------------------------ */

async function ensureMacro() {
  if (!game.user.isGM || game.settings.get(MODULE_ID, "macroCreated")) return;
  const exists = game.macros.some(m => m.getFlag(MODULE_ID, "macro"));
  if (!exists) {
    await Macro.create({
      name: "FE – Recolorier les jetons",
      type: "script",
      img: MACRO_ICON,
      command: [
        "// Recolorie les jetons sélectionnés (palettes : Réglages > FE Palettes).",
        "// Pour viser une palette sans fenêtre : game.modules.get(\"fe-palettes\").api.setPalette(\"Ennemie\");",
        "game.modules.get(\"fe-palettes\")?.api?.choose();"
      ].join("\n"),
      flags: { [MODULE_ID]: { macro: true } }
    });
    ui.notifications.info("FE Palettes : macro « FE – Recolorier les jetons » créée dans le dossier des macros.");
  }
  await game.settings.set(MODULE_ID, "macroCreated", true);
}

/* ------------------------------------------------------------------ */
/* Initialisation                                                      */
/* ------------------------------------------------------------------ */

Hooks.once("init", () => {
  game.settings.register(MODULE_ID, "data", {
    scope: "world",
    config: false,
    type: Object,
    default: defaultData(),
    onChange: () => { cache = null; version++; refreshAll(); }
  });
  game.settings.register(MODULE_ID, "macroCreated", { scope: "world", config: false, type: Boolean, default: false });
  game.settings.registerMenu(MODULE_ID, "editor", {
    name: "Palettes",
    label: "Modifier les palettes",
    hint: "La palette Base liste les couleurs à remplacer dans tes sprites ; chaque autre palette donne leurs remplaçantes, dans le même ordre.",
    icon: "fa-solid fa-palette",
    type: PaletteEditor,
    restricted: true
  });

  const api = {
    setPalette,
    choose: choosePalette,
    palettes: () => getData().palettes.map(p => ({ id: p.id, name: p.name, colors: [...p.colors] })),
    refresh: refreshAll,
    openEditor: () => new PaletteEditor().render(true)
  };
  game.modules.get(MODULE_ID).api = api;
});

Hooks.once("ready", () => { ensureMacro().catch(err => console.error("FE Palettes |", err)); });
Hooks.on("canvasReady", refreshAll);
Hooks.on("drawToken", refreshToken);
Hooks.on("refreshToken", refreshToken);
// Disposition ou choix de palette modifiés (l'appel est léger : rien ne bouge si la palette est la même).
Hooks.on("updateToken", doc => { if (doc.object) refreshToken(doc.object); });
