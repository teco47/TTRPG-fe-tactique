/**
 * FE Tactique – sprites des classes : portrait et jeton par défaut d'une unité.
 *
 * Chaque classe a un sprite animé (.webm, 24 × 24 ou 24 × 32 px de jeu agrandis 8 fois, fond transparent) et une image fixe
 * tirée de sa première image (.png, cadrée sur le personnage) pour le portrait, qui s'affiche partout où Foundry attend une image (fiche, barre latérale, HUD, chat).
 * Le sprite suit le genre de l'unité (champ « Genre » de l'onglet Profil) : sans genre, la version sans suffixe, sinon
 * (M), sinon (F) ; avec un genre, sa version si elle existe, sinon celle par défaut. Le générateur d'ennemis peut tirer
 * le genre au hasard parmi les sprites de la classe. La promotion donne le sprite de la nouvelle classe ; une classe sans sprite garde celui du palier précédent.
 *
 * Le système ne remplace que les images par défaut (silhouette de Foundry, vide, ou un autre sprite de classe) :
 * un portrait ou un jeton choisi à la main n'est jamais touché.
 */
import { MODULE_PATH } from "./config.js";

export const SPRITE_DIR = "assets/sprites";

/**
 * Classe → fichiers (sans extension) : n = version sans suffixe, m = (M), f = (F).
 * Sprite par défaut (genre non précisé) : n, sinon m, sinon f (règle de Teco : Nom > (M) > (F)).
 * Prêtre et Évêque gardent leurs noms de fichiers d'avant 0.20.0 (scribe-*, pretre-*) : les images déjà choisies dans un monde restent valables.
 */
export const CLASS_SPRITES = {
  "Soldat":     { n: "soldat" },
  "Écuyer":     { m: "ecuyer-m", f: "ecuyer-f" },
  "Coursier":   { n: "coursier" },
  "Chasseur":   { m: "chasseur-m", f: "chasseur-f" },
  "Voleur":     { m: "voleur-m", f: "voleur-f" },
  "Brute":      { n: "brute" },
  "Mercenaire": { m: "mercenaire-m", f: "mercenaire-f" },
  "Prêtre":     { m: "scribe-m", f: "scribe-f" },
  "Sauvage":    { n: "sauvage" },
  "Moine":      { m: "moine-m", f: "moine-f" },
  "Apprentie":  { m: "apprentie-m", f: "apprentie-f" },
  "Shaman":     { n: "shaman", m: "shaman-m", f: "shaman-f" },
  // Classes avancées
  "Chevalier":          { n: "chevalier" },
  "Cavalier":           { m: "cavalier-m", f: "cavalier-f" },
  "Lancier":            { n: "lancier" },
  "Chevalier Pégase":   { n: "chevalier-pegase" },
  "Archer":             { m: "archer-m", f: "archer-f" },
  "Assassin":           { n: "assassin", m: "assassin-m", f: "assassin-f" },
  "Épéiste":            { m: "epeiste-m", f: "epeiste-f" },
  "Héros":              { m: "heros-m", f: "heros-f" },
  "Monteur de hibou":   { n: "monteur-de-hibou" },
  "Guerrier":           { m: "guerrier-m", f: "guerrier-f" },
  "Berserker":          { n: "berserker", m: "berserker-m" },
  "Prêtre de bataille": { m: "pretre-de-bataille-m", f: "pretre-de-bataille-f" },
  "Chevalier vouivre":  { n: "chevalier-vouivre" },
  "Occultiste":         { n: "occultiste" },
  "Druide":             { m: "druide-m", f: "druide-f" },
  "Mage":               { m: "mage-m", f: "mage-f" },
  "Évêque":             { m: "pretre-m", f: "pretre-f" },
  "Troubadour":         { m: "troubadour-m", f: "troubadour-f" },
  // Classes d'élite
  "Général":             { n: "general" },
  "Grand Chevalier":     { m: "grand-chevalier-m", f: "grand-chevalier-f" },
  "Hallebardier":        { m: "hallebardier-m", f: "hallebardier-f" },
  "Paladin":             { m: "paladin-m", f: "paladin-f" },
  "Archer monté":        { n: "archer-monte" },
  "Bretteur":            { m: "bretteur-m", f: "bretteur-f" },
  "Ombre":               { n: "ombre" },
  "Sorcelâme":           { m: "sorcelame-m", f: "sorcelame-f" },
  "Maître d'arme":       { m: "maitre-d-arme-m", f: "maitre-d-arme-f" },
  "Héraut":              { n: "heraut" },
  "Tireur d'élite":      { m: "tireur-d-elite-m", f: "tireur-d-elite-f" },
  "Seigneur des serres": { n: "seigneur-des-serres" },
  "Chevalier faucon":    { n: "chevalier-faucon" },
  "Parangon":            { n: "parangon" },
  "Tyran":               { n: "tyran" },
  "Ravageur":            { n: "ravageur" },
  "Seigneur vouivre":    { n: "seigneur-vouivre" },
  "Belliciste":          { n: "belliciste" },
  "Chevalier noir":      { n: "chevalier-noir" },
  "Invocateur":          { n: "invocateur" },
  "Sage":                { m: "sage-m", f: "sage-f" },
  "Augure céleste":      { n: "augure-celeste" },
  "Monteur de licorne":  { m: "monteur-de-licorne-m", f: "monteur-de-licorne-f" },
  "Patriarche":          { m: "patriarche-m", f: "patriarche-f" }
};

/** Invocations → fichier : clé vide pour le Spectre du Shaman, sinon « drapeau » (Héraut) ou l'Élémentaire (config.js). */
export const SUMMON_SPRITES = {
  "": "spectre", drapeau: "drapeau", dryade: "esprit-dryade", sylphe: "esprit-sylphe", ondine: "esprit-ondine",
  gnome: "esprit-gnome", salamandre: "esprit-salamandre"
};

/** Sprite d'une invocation : { token, portrait } ou null. */
export function summonSprite(kind) {
  const file = SUMMON_SPRITES[kind || ""];
  return file ? { token: `${MODULE_PATH}/${SPRITE_DIR}/${file}.webm`, portrait: `${MODULE_PATH}/${SPRITE_DIR}/${file}.png` } : null;
}

/** Ordre de recherche selon le genre. */
const ORDER = { defaut: ["n", "m", "f"], m: ["m", "n", "f"], f: ["f", "n", "m"] };

/** Genres qui donnent un sprite distinct pour une classe : "defaut" (sans suffixe), "m", "f". */
export function spriteGenres(className) {
  const entry = CLASS_SPRITES[String(className ?? "").trim()];
  if (!entry) return [];
  return [["n", "defaut"], ["m", "m"], ["f", "f"]].filter(([k]) => entry[k]).map(([, g]) => g);
}

/** Genre tiré au hasard parmi les sprites de la classe (unités générées). */
export function randomGenre(className, rng = Math.random) {
  const list = spriteGenres(className);
  return list.length ? list[Math.floor(rng() * list.length)] : "defaut";
}

const DEFAULT_IMAGES = new Set(["", "icons/svg/mystery-man.svg"]);

/** Sprite d'une classe pour un genre ("defaut", "m", "f") : { token, portrait } ou null. */
export function classSprite(className, genre = "defaut") {
  const entry = CLASS_SPRITES[String(className ?? "").trim()];
  if (!entry) return null;
  const key = (ORDER[genre] ?? ORDER.defaut).find(k => entry[k]);
  const base = `${MODULE_PATH}/${SPRITE_DIR}/${entry[key]}`;
  return { token: `${base}.webm`, portrait: `${base}.png` };
}

/**
 * Grands sprites (24 × 32 px de jeu, image 192 × 256) : rapport hauteur / largeur. Les autres sont carrés (vérifié par les tests).
 * Le portrait de tous les sprites est un carré cadré sur le personnage (tools/sprite-portraits.sh).
 */
export const TALL_SPRITES = Object.fromEntries([
  "coursier", "ecuyer-m", "ecuyer-f", "berserker", "berserker-m", "cavalier-m", "cavalier-f", "chevalier-pegase",
  "chevalier-vouivre", "guerrier-m", "guerrier-f", "lancier", "monteur-de-hibou", "pretre-de-bataille-m",
  "pretre-de-bataille-f", "troubadour-m", "troubadour-f",
  "general", "grand-chevalier-m", "grand-chevalier-f", "hallebardier-m", "hallebardier-f", "paladin-m", "paladin-f",
  "archer-monte", "heraut", "seigneur-des-serres", "chevalier-faucon", "tyran", "ravageur", "seigneur-vouivre", "belliciste",
  "chevalier-noir", "augure-celeste", "monteur-de-licorne-m", "monteur-de-licorne-f", "patriarche-m", "patriarche-f",
  "spectre"
].map(f => [f, 4 / 3]));

/** Rapport hauteur / largeur du sprite d'un chemin (1 si carré ou inconnu). */
export function spriteRatio(src) {
  const m = String(src ?? "").match(new RegExp(`/${SPRITE_DIR}/([^/]+)\\.webm$`));
  return (m && TALL_SPRITES[m[1]]) || 1;
}

/**
 * Image du jeton pour un sprite : largeur d'une case, sans déformation ; un grand sprite déborde vers le haut
 * (un tiers de case), les pieds au même niveau que ceux des carrés. anchorY = 1 − 0,5 / rapport (0,5 carré, 0,625 pour 24 × 32).
 * Échelle 1 pour tous : la marge autour du personnage est dans l'image.
 */
export const SPRITE_SCALE = 1;
export function tokenTexture(src) {
  const ratio = spriteRatio(src);
  const scale = SPRITE_SCALE;
  return { src, fit: "width", anchorX: 0.5, anchorY: 1 - 0.5 / ratio, scaleX: scale, scaleY: scale };
}

/** Vrai si le jeton (texture { src, fit, anchorX, anchorY }) montre un sprite de classe mal posé. */
export function textureNeedsFix(texture) {
  const src = texture?.src;
  if (!String(src ?? "").includes(`/${SPRITE_DIR}/`)) return false;
  const want = tokenTexture(src);
  return texture.fit !== want.fit || Number(texture.anchorX ?? 0.5) !== want.anchorX || Number(texture.anchorY ?? 0.5) !== want.anchorY
    || Math.abs(Number(texture.scaleX ?? 1)) !== want.scaleX || Math.abs(Number(texture.scaleY ?? 1)) !== want.scaleY;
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

/** Classe qui donne le sprite d'un parcours [base, avancée, élite] : la dernière, sinon la précédente. */
export const spriteClassOf = (path) => spriteClass(path.map((nom, i) => ({ nom, palier: i + 1 }))) ?? path.at(-1);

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

/** Champs de texture à écrire ; un jeton retourné à la main (échelle négative) reste retourné. */
export function textureUpdate(prefix, src, old = {}) {
  const t = tokenTexture(src);
  if (Number(old?.scaleX) < 0) t.scaleX *= -1;
  if (Number(old?.scaleY) < 0) t.scaleY *= -1;
  return Object.fromEntries(Object.entries(t).map(([k, v]) => [`${prefix}${k}`, v]));
}

/**
 * Applique le sprite de classe à une unité (fiche, prototype du jeton, jetons posés qui ont une image par défaut).
 * Un jeton qui montre déjà un sprite est remis à la bonne taille (largeur d'une case, grands sprites qui débordent).
 */
export async function applyClassSprite(actor) {
  if (!actor || actor.type !== "unite" || !actor.isOwner) return;
  const classes = classesOf(actor);
  const genre = actor.system?.genre;
  // Unité non liée (jeton posé) : son portrait et l'image de son jeton.
  if (actor.isToken) {
    const token = actor.token;
    const plan = spritePlan({ classes, genre, img: actor.img, tokenSrc: token?.texture?.src });
    if (plan.img) await actor.update({ img: plan.img });
    if (token && (plan.token || textureNeedsFix(token.texture))) await token.update(textureUpdate("texture.", plan.token ?? token.texture.src, token.texture));
    return;
  }
  const proto = actor.prototypeToken?.texture;
  const plan = spritePlan({ classes, genre, img: actor.img, tokenSrc: proto?.src });
  const changes = {};
  if (plan.img) changes.img = plan.img;
  if (plan.token || textureNeedsFix(proto)) Object.assign(changes, textureUpdate("prototypeToken.texture.", plan.token ?? proto.src, proto));
  if (Object.keys(changes).length) await actor.update(changes);
  // Jetons liés déjà posés sur les scènes.
  const sprite = classSprite(spriteClass(classes), genre);
  for (const scene of game.scenes ?? []) {
    if (!scene.canUserModify?.(game.user, "update")) continue;
    const updates = scene.tokens.filter(t => t.actorLink && t.actorId === actor.id).map(t => {
      const src = t.texture?.src;
      if (sprite && isDefaultImage(src) && src !== sprite.token) return { _id: t.id, ...textureUpdate("texture.", sprite.token, t.texture) };
      if (textureNeedsFix(t.texture)) return { _id: t.id, ...textureUpdate("texture.", src, t.texture) };
      return null;
    }).filter(Boolean);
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
