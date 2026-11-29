/**
 * FE Tactique – sons de combat et d'événements.
 * Joués pour tous les joueurs (AudioHelper diffusé), sur le canal d'interface de Foundry.
 * Fichiers dans assets/sounds/ ; remplaçables par le réglage « Sons personnalisés (JSON) ».
 */
import { MODULE_ID, MODULE_PATH } from "./config.js";

const S = (f) => `${MODULE_PATH}/assets/sounds/${f}`;

/** Sons par défaut : une liste = un fichier tiré au hasard. */
export const DEFAULT_SOUNDS = {
  touche: [S("touche-210.ogg"), S("touche-211.ogg"), S("touche-212.ogg")],
  critique: [S("critique.ogg")],
  rate: [S("rate.ogg")],
  arme_brisee: [S("arme-brisee.ogg")],
  mort: [S("mort.ogg")],
  niveau: [S("niveau.ogg")],
  point: [S("point.ogg")],
  coffre: [S("coffre.ogg")]
};

/** Pure : quel son pour une attaque du journal de combat. */
export function strikeSound(strike) {
  if (!strike?.hit) return "rate";
  return strike.crit ? "critique" : "touche";
}

function soundTable() {
  let custom = {};
  try { custom = JSON.parse(game.settings.get(MODULE_ID, "sounds") || "{}"); } catch (e) { /* JSON invalide : ignoré */ }
  return { ...DEFAULT_SOUNDS, ...custom };
}

/**
 * Joue un son chez tout le monde (ou sur ce poste seulement avec local: true).
 * kind : touche, critique, rate, arme_brisee, mort, niveau, point, coffre (ou un chemin).
 * Renvoie la promesse du Sound de Foundry (undefined si les sons sont coupés).
 */
export function playSound(kind, { volume, local = false } = {}) {
  try {
    if (!game.settings.get(MODULE_ID, "sounds_on")) return;
    const list = [].concat(soundTable()[kind] ?? (String(kind).includes("/") ? kind : []));
    if (!list.length) return;
    const src = list[Math.floor(Math.random() * list.length)];
    const vol = volume ?? Number(game.settings.get(MODULE_ID, "soundVolume") ?? 0.7);
    const AH = foundry.audio?.AudioHelper ?? globalThis.AudioHelper;
    return AH.play({ src, volume: vol, autoplay: true, loop: false, channel: "interface" }, !local);
  } catch (err) {
    console.warn(`${MODULE_ID} | son ${kind}`, err);
  }
}

const AHelper = () => foundry.audio?.AudioHelper ?? globalThis.AudioHelper;
const loading = new Map();

/** Liste des fichiers d'un son (ou de tous les sons). */
export function soundFiles(kind) {
  const table = soundTable();
  const kinds = kind ? [kind] : Object.keys(table);
  return [...new Set(kinds.flatMap(k => [].concat(table[k] ?? (String(k).includes("/") ? k : []))))].filter(Boolean);
}

/** Précharge les fichiers sur ce poste (cache audio de Foundry) ; une seule fois par fichier. */
export function preloadSounds(kind) {
  const AH = AHelper();
  if (!AH?.preloadSound) return Promise.resolve();
  return Promise.all(soundFiles(kind).map(src => {
    if (!loading.has(src)) loading.set(src, Promise.resolve(AH.preloadSound(src)).catch(err => { loading.delete(src); console.warn(`${MODULE_ID} | préchargement ${src}`, err); }));
    return loading.get(src);
  }));
}
