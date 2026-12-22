/**
 * FE Tactique – type de carte : bataille, interlude ou autre.
 * Demandé à la création d'une scène, puis modifiable dans sa configuration (champ « Type de carte FE »).
 * Il décide de ce qu'affichent la fenêtre flottante et le bouton « Cadre » : interface de combat ou de camp.
 */
import { MODULE_ID } from "./config.js";

export const SCENE_TYPES = {
  bataille:  { label: "Bataille",  icon: "fa-solid fa-chess-board", tip: "Tours, phases, liste des unités et fiche." },
  interlude: { label: "Interlude", icon: "fa-solid fa-campground",  tip: "Lieux du camp, programme de l'équipe et motivation." },
  autre:     { label: "Autre",     icon: "fa-solid fa-map",         tip: "Ville, voyage, scène de RP : ni tours, ni programme." }
};

/** Type d'une scène. Sans choix (scènes d'avant la 0.16.0) : bataille, comme avant. */
export function sceneType(scene) {
  const t = scene?.flags?.[MODULE_ID]?.sceneType;
  return SCENE_TYPES[t] ? t : "bataille";
}

/** Pur : faut-il demander le type ? Pas pour une copie ou un import, déjà remplis, ni si le type est déjà choisi. */
export function shouldAskType(scene) {
  const count = (c) => c?.size ?? c?.length ?? 0;
  return !scene?.pack && !SCENE_TYPES[scene?.flags?.[MODULE_ID]?.sceneType] && !count(scene?.tokens) && !count(scene?.tiles) && !count(scene?.walls);
}

async function askType(scene) {
  const type = await foundry.applications.api.DialogV2.wait({
    window: { title: `Type de carte : ${scene.name}`, icon: "fa-solid fa-map" },
    content: `<p>À quoi sert cette carte ?</p><ul>${Object.values(SCENE_TYPES).map(t => `<li><b>${t.label}</b> : ${t.tip}</li>`).join("")}</ul>
      <p class="hint">Tu peux changer d'avis dans la configuration de la scène.</p>`,
    buttons: Object.entries(SCENE_TYPES).map(([action, t]) => ({ action, label: t.label, icon: t.icon, default: action === "bataille" })),
    rejectClose: false
  }).catch(() => null);
  if (!SCENE_TYPES[type]) return;
  await scene.setFlag(MODULE_ID, "sceneType", type);
  if (type === "interlude") ui.notifications.info("Carte d'interlude : choisis son image de fond, affiche-la, puis lance la macro « FE – Préparer l'interlude » pour poser les tiles du camp.");
}

/** Champ « Type de carte FE » dans la configuration d'une scène. */
function injectSceneConfig(app, element) {
  const html = element instanceof HTMLElement ? element : element?.[0];
  const scene = app.document;
  if (!html || !scene || html.querySelector(`[name='flags.${MODULE_ID}.sceneType']`)) return;
  const anchor = html.querySelector("[name='name']")?.closest(".form-group");
  if (!anchor) return;
  const cur = sceneType(scene);
  const div = document.createElement("div");
  div.className = "form-group";
  div.innerHTML = `<label>Type de carte FE</label><div class="form-fields"><select name="flags.${MODULE_ID}.sceneType">
      ${Object.entries(SCENE_TYPES).map(([k, t]) => `<option value="${k}" ${k === cur ? "selected" : ""}>${t.label}</option>`).join("")}
    </select></div><p class="hint">Choisit l'interface FE de la carte : combat, camp, ou une version sans tours.</p>`;
  anchor.after(div);
}

export function registerSceneTypeHooks() {
  Hooks.on("renderSceneConfig", injectSceneConfig);
  Hooks.on("createScene", (scene, options, userId) => {
    if (userId === game.user.id && game.user.isGM && shouldAskType(scene)) askType(scene);
  });
}
