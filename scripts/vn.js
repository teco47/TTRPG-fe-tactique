/**
 * FE Tactique – scènes RP avec Visual Novel Maker (GlitchSmith).
 * API publique documentée : game.modules.get("visual-novel-maker").api
 * (addCharacterToStage(actor), isActive(), openDirector()…).
 * Les expressions, la boîte de dialogue et le Director restent réglés dans VNM.
 */
import { MODULE_ID, MODULE_PATH } from "./config.js";

export const VNM_ID = "visual-novel-maker";

/** API de VNM si le module est actif, sinon null. */
export function vnmApi() {
  const mod = game.modules.get(VNM_ID);
  return mod?.active ? (mod.api ?? null) : null;
}

/**
 * Pure : acteurs à mettre en scène, sans doublon.
 * Ordre : acteur passé (fiche), sinon acteurs des jetons sélectionnés, sinon personnage du joueur.
 */
export function stageCandidates(actor, tokens = [], userCharacter = null) {
  const list = actor ? [actor] : (tokens.length ? tokens.map(t => t?.actor) : [userCharacter]);
  const seen = new Set();
  return list.filter(a => {
    if (!a) return false;
    const key = a.uuid ?? a.id;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** Met en scène l'acteur de la fiche, ou les unités sélectionnées, dans Visual Novel Maker. */
export async function vnStage(actor) {
  const api = vnmApi();
  if (!api?.addCharacterToStage) return ui.notifications.warn("Visual Novel Maker n'est pas actif dans ce monde.");
  const actors = stageCandidates(actor, canvas?.tokens?.controlled ?? [], game.user.character);
  if (!actors.length) return ui.notifications.warn("Sélectionne une ou plusieurs unités à mettre en scène.");
  const allowed = actors.filter(a => game.user.isGM || a.isOwner);
  if (allowed.length < actors.length) ui.notifications.warn("Tu ne peux mettre en scène que tes propres unités.");
  for (const a of allowed) {
    try {
      await api.addCharacterToStage(a);
    } catch (err) {
      console.warn(`${MODULE_ID} | Visual Novel Maker`, err);
      ui.notifications.error(`${a.name} n'a pas pu être mis en scène. Le MJ doit d'abord lancer une session dans le Director de Visual Novel Maker (clap dans les contrôles de jetons).`);
      return;
    }
  }
}

/** Pure : police Alegreya (thème Parchemin), ajoutée aux polices de Foundry. */
export function alegreyaFont(path = MODULE_PATH) {
  return {
    editor: true,
    fonts: [
      { urls: [`${path}/assets/fonts/Alegreya-VF.ttf`], weight: "400 900" },
      { urls: [`${path}/assets/fonts/Alegreya-Italic-VF.ttf`], weight: "400 900", style: "italic" }
    ]
  };
}

/** Le lien « Mettre en scène » de la fiche n'est visible que si VNM est actif (classe sur <body>). */
export function registerVnHooks() {
  if (globalThis.CONFIG?.fontDefinitions && !CONFIG.fontDefinitions.Alegreya) CONFIG.fontDefinitions.Alegreya = alegreyaFont();
  Hooks.once("ready", () => {
    globalThis.document?.body?.classList?.toggle("fe-vnm", !!vnmApi());
  });
}
