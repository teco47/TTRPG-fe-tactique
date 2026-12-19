/**
 * FE Palettes – échange de palette des jetons, façon Fire Emblem GBA.
 *
 * Un filtre (shader) posé sur l'image du jeton remplace chaque couleur de la palette de base par la couleur
 * correspondante de la palette choisie. Le choix est gardé dans le jeton (flag fe-palettes.palette) :
 * il survit au rechargement et tous les joueurs le voient. Sans choix, la palette suit la disposition
 * du jeton si le MJ l'a réglé.
 */
import {
  BASE_ID, FRAGMENT_SHADER, MAX_COLORS, buildUniforms, defaultData, findPalette, isIdentity, normalizeData, resolvePaletteId
} from "./core.js";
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
/* Filtre                                                              */
/* ------------------------------------------------------------------ */

function makeFilter() {
  const filter = new PIXI.Filter(undefined, FRAGMENT_SHADER, {
    uFrom: new Float32Array(MAX_COLORS * 3),
    uTo: new Float32Array(MAX_COLORS * 3),
    uCount: 0,
    uTol: 0,
    uGray: 0
  });
  filter.padding = 0;
  filter.resolution = canvas?.app?.renderer?.resolution ?? window.devicePixelRatio ?? 1;
  return filter;
}

/** Pixel art : pas de lissage ni de mipmaps, sinon les bords mélangent deux couleurs que le shader ne reconnaît plus. */
function sharpen(texture) {
  const base = texture?.baseTexture;
  if (!base) return;
  const nearest = PIXI.SCALE_MODES.NEAREST;
  const off = PIXI.MIPMAP_MODES?.OFF ?? 0;
  if (base.scaleMode === nearest && base.mipmap === off) return;
  if (typeof base.setStyle === "function") base.setStyle(nearest, off);
  else { base.scaleMode = nearest; base.mipmap = off; }
}

function removeFilter(mesh) {
  const filter = mesh._fePalette?.filter;
  if (!filter) return;
  const rest = (mesh.filters ?? []).filter(f => f !== filter);
  mesh.filters = rest.length ? rest : null;
  filter.destroy?.();
  mesh._fePalette = null;
}

/** Pose, met à jour ou retire le filtre d'un jeton posé sur la scène. */
export function refreshToken(token) {
  const mesh = token?.mesh;
  if (!mesh || mesh.destroyed || !token.document) return;
  const data = getData();
  const id = resolvePaletteId(data, token.document.getFlag(MODULE_ID, FLAG), token.document.disposition);
  const palette = id ? findPalette(data, id) : null;
  if (!palette || isIdentity(data, palette)) return removeFilter(mesh);

  if (data.pixelArt) sharpen(mesh.texture);
  const key = `${palette.id}|${version}`;
  let state = mesh._fePalette;
  if (!state) state = mesh._fePalette = { filter: makeFilter(), key: null };
  if (state.key !== key) {
    const u = buildUniforms(data, palette);
    const uni = state.filter.uniforms;
    uni.uFrom.set(u.uFrom);
    uni.uTo.set(u.uTo);
    uni.uCount = u.uCount;
    uni.uTol = u.uTol;
    uni.uGray = u.uGray;
    state.key = key;
  }
  if (!mesh.filters?.includes(state.filter)) mesh.filters = [...(mesh.filters ?? []), state.filter];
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
