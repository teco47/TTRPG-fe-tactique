/**
 * FE Tactique – badge de l'arme équipée en bas à droite du jeton,
 * et icônes de type d'unité (Blindé, Cavalier, Volant, Dragon) en plus petit juste au-dessus.
 */
import { MODULE_ID, MODULE_PATH, WEAPON_TYPES, UNIT_TYPES, isUnitActor } from "./config.js";
import { readUnit, equippedWeapon, unitTypes } from "./engine.js";

const BADGE = "feWeaponBadge";
const TYPE_BADGE = "feUnitTypeBadge";
const findBadge = (token) => token.children?.find(c => c._feBadge) ?? null;
const findTypeBadges = (token) => token.children?.filter(c => c._feTypeBadge) ?? [];

function iconsFor(token) {
  const actor = token?.actor;
  if (!isUnitActor(actor)) return { weapon: null, types: [] };
  const unit = readUnit(actor);
  const w = equippedWeapon(unit);
  const file = w ? WEAPON_TYPES[w.type]?.icon : null;
  return {
    weapon: file ? { path: `${MODULE_PATH}/assets/icons/${file}`, broken: w.dur <= 0 } : null,
    types: unitTypes(unit).map(cle => `${MODULE_PATH}/assets/icons/${UNIT_TYPES[cle].icon}`)
  };
}

function clearAll(token) {
  findBadge(token)?.destroy();
  for (const s of findTypeBadges(token)) s.destroy();
}

function drawTypeBadges(token, paths, weaponSize) {
  const sprites = findTypeBadges(token);
  if (sprites.map(s => s._fePath).join("|") !== paths.join("|")) {
    for (const s of sprites) s.destroy();
    sprites.length = 0;
    for (const path of paths) {
      const s = PIXI.Sprite.from(path);
      s.name = TYPE_BADGE;
      s._feTypeBadge = true;
      s._fePath = path;
      token.addChild(s);
      sprites.push(s);
    }
  }
  // Centrées au-dessus de l'emplacement du badge d'arme, empilées vers le haut
  const size = Math.max(12, Math.round(Math.min(token.w, token.h) * 0.22));
  const x = token.w - 1 - weaponSize + Math.round((weaponSize - size) / 2);
  let y = token.h - 1 - weaponSize - size;
  for (const s of sprites) {
    s.width = size;
    s.height = size;
    s.position.set(x, y);
    s.zIndex = 100;
    y -= size;
  }
}

export function drawBadge(token) {
  try {
    if (!game.settings.get(MODULE_ID, "weaponBadge")) { clearAll(token); return; }
    const icons = iconsFor(token);
    const weaponSize = Math.max(16, Math.round(Math.min(token.w, token.h) * 0.32));
    let sprite = findBadge(token);
    if (!icons.weapon) sprite?.destroy();
    else {
      if (!sprite || sprite._fePath !== icons.weapon.path) {
        sprite?.destroy();
        sprite = PIXI.Sprite.from(icons.weapon.path);
        sprite.name = BADGE;
        sprite._feBadge = true;
        sprite._fePath = icons.weapon.path;
        token.addChild(sprite);
      }
      sprite.width = weaponSize;
      sprite.height = weaponSize;
      sprite.position.set(token.w - weaponSize - 1, token.h - weaponSize - 1);
      sprite.alpha = icons.weapon.broken ? 0.35 : 1;
      sprite.zIndex = 100;
    }
    drawTypeBadges(token, icons.types, weaponSize);
  } catch (err) {
    console.warn(`${MODULE_ID} | badge`, err);
  }
}

export function refreshBadgesFor(actor) {
  if (!canvas?.ready) return;
  for (const t of canvas.tokens.placeables) {
    if (t.actor === actor || t.actor?.id === actor?.id) drawBadge(t);
  }
}

export function registerBadgeHooks() {
  Hooks.on("drawToken", (token) => drawBadge(token));
  Hooks.on("refreshToken", (token) => drawBadge(token));
  const onItem = (item) => { if (item.parent?.documentName === "Actor") refreshBadgesFor(item.parent); };
  Hooks.on("updateItem", onItem);
  Hooks.on("createItem", onItem);
  Hooks.on("deleteItem", onItem);
  Hooks.on("updateActor", (actor) => refreshBadgesFor(actor));
}
