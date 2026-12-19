/**
 * FE Tactique – sprites des classes : portrait et jeton par défaut d'une unité.
 *
 * Chaque classe de base a un sprite animé (.webm, 128 px, fond transparent) et une image fixe tirée de sa première
 * image (.png) pour le portrait, qui s'affiche partout où Foundry attend une image (fiche, barre latérale, HUD, chat).
 * Le sprite suit le genre de l'unité (champ « Genre » de l'onglet Profil) ; une classe qui n'a qu'un sprite le donne
 * aux deux genres. Les classes avancées sans sprite gardent celui de la classe de base.
 *
 * Le système ne remplace que les images par défaut (silhouette de Foundry, vide, ou un autre sprite de classe) :
 * un portrait ou un jeton choisi à la main n'est jamais touché.
 */
import { MODULE_PATH } from "./config.js";

export const SPRITE_DIR = "assets/sprites";

/** Classe → fichier (sans extension) par genre. Le Lancier sert aussi au Soldat (lance et bouclier). */
export const CLASS_SPRITES = {
  "Soldat":     { m: "lancier", f: "lancier" },
  "Lancier":    { m: "lancier", f: "lancier" },
  "Écuyer":     { m: "ecuyer-m", f: "ecuyer-f" },
  "Coursier":   { m: "coursier", f: "coursier" },
  "Chasseur":   { m: "chasseur-m", f: "chasseur-f" },
  "Voleur":     { m: "voleur-m", f: "voleur-f" },
  "Brute":      { m: "brute", f: "brute" },
  "Mercenaire": { m: "mercenaire-m", f: "mercenaire-f" },
  "Scribe":     { m: "scribe-m", f: "scribe-f" },
  "Sauvage":    { m: "sauvage", f: "sauvage" },
  "Moine":      { m: "moine-m", f: "moine-f" },
  "Apprentie":  { m: "apprentie-m", f: "apprentie-f" },
  "Shaman":     { m: "shaman-m", f: "shaman-f" }
};

const DEFAULT_IMAGES = new Set(["", "icons/svg/mystery-man.svg"]);

/** Sprite d'une classe pour un genre ("m" par défaut) : { token, portrait } ou null. */
export function classSprite(className, genre = "m") {
  const entry = CLASS_SPRITES[String(className ?? "").trim()];
  if (!entry) return null;
  const file = entry[genre === "f" ? "f" : "m"];
  const base = `${MODULE_PATH}/${SPRITE_DIR}/${file}`;
  return { token: `${base}.webm`, portrait: `${base}.png` };
}

/** Vrai si l'image est une image par défaut que le système peut remplacer (vide, silhouette, sprite de classe). */
export function isDefaultImage(src) {
  const s = String(src ?? "").trim();
  return DEFAULT_IMAGES.has(s) || s.includes(`/${SPRITE_DIR}/`);
}

/**
 * Classe qui donne le sprite : celle du plus haut palier qui en a un.
 * classes : [{ nom, palier }].
 */
export function spriteClass(classes) {
  const withSprite = (classes ?? []).filter(c => CLASS_SPRITES[String(c?.nom ?? "").trim()]);
  if (!withSprite.length) return null;
  return withSprite.reduce((best, c) => (Number(c.palier) || 1) > (Number(best.palier) || 1) ? c : best).nom;
}

/**
 * Changements d'image à appliquer à une unité : { img?, token? } (chemins), vide si rien à faire.
 * img : portrait actuel ; tokenSrc : image du jeton (prototype ou jeton posé).
 */
export function spritePlan({ classes, genre, img, tokenSrc }) {
  const cls = spriteClass(classes);
  if (!cls) return {};
  const sprite = classSprite(cls, genre);
  const plan = {};
  if (isDefaultImage(img) && img !== sprite.portrait) plan.img = sprite.portrait;
  if (isDefaultImage(tokenSrc) && tokenSrc !== sprite.token) plan.token = sprite.token;
  return plan;
}

/* ------------------------------------------------------------------ */
/*  Foundry                                                            */
/* ------------------------------------------------------------------ */

const classesOf = (actor) => actor.items.filter(i => i.type === "classe")
  .map(i => ({ nom: i.name, palier: Number(i.system?.cl_palier) || 1 }));

/** Applique le sprite de classe à une unité (fiche, prototype du jeton, jetons posés qui ont une image par défaut). */
export async function applyClassSprite(actor) {
  if (!actor || actor.type !== "unite" || !actor.isOwner) return;
  const classes = classesOf(actor);
  const genre = actor.system?.genre;
  // Unité non liée (jeton posé) : son portrait et l'image de son jeton.
  if (actor.isToken) {
    const token = actor.token;
    const plan = spritePlan({ classes, genre, img: actor.img, tokenSrc: token?.texture?.src });
    if (plan.img) await actor.update({ img: plan.img });
    if (plan.token && token) await token.update({ "texture.src": plan.token });
    return;
  }
  const plan = spritePlan({ classes, genre, img: actor.img, tokenSrc: actor.prototypeToken?.texture?.src });
  const changes = {};
  if (plan.img) changes.img = plan.img;
  if (plan.token) changes["prototypeToken.texture.src"] = plan.token;
  if (Object.keys(changes).length) await actor.update(changes);
  // Jetons liés déjà posés sur les scènes.
  const sprite = classSprite(spriteClass(classes), genre);
  if (!sprite) return;
  for (const scene of game.scenes ?? []) {
    if (!scene.canUserModify?.(game.user, "update")) continue;
    const updates = scene.tokens.filter(t => t.actorLink && t.actorId === actor.id && isDefaultImage(t.texture?.src) && t.texture?.src !== sprite.token)
      .map(t => ({ _id: t.id, "texture.src": sprite.token }));
    if (updates.length) await scene.updateEmbeddedDocuments("Token", updates);
  }
}

/** Branche les sprites : création d'une unité, ajout ou retrait d'une classe, changement de genre. */
export function registerClassSprites() {
  const mine = (userId) => userId === game.user.id;
  Hooks.on("createActor", (actor, options, userId) => { if (mine(userId)) applyClassSprite(actor); });
  Hooks.on("createItem", (item, options, userId) => { if (mine(userId) && item.type === "classe" && item.parent) applyClassSprite(item.parent); });
  Hooks.on("deleteItem", (item, options, userId) => { if (mine(userId) && item.type === "classe" && item.parent) applyClassSprite(item.parent); });
  Hooks.on("updateActor", (actor, change, options, userId) => {
    if (mine(userId) && foundry.utils.hasProperty(change, "system.genre")) applyClassSprite(actor);
  });
}
