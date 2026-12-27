/**
 * FE Tactique – générateur d'ennemis génériques (macro MJ « FE – Générer un ennemi »).
 *
 * Même système que les joueurs : stats de classe, 3 points libres, réserves de d6 (un 6 = +1, +3 en PV).
 * Croissance « moyenne » : chaque montée de niveau donne l'espérance des dés (dés / 6), arrondie à la fin ;
 * croissance « aux dés » : chaque montée est lancée comme celle d'un joueur.
 * Les réserves suivent la limite de dés du niveau (4, 6, 8, 10) : l'ennemi « achète » un dé de plus dans
 * ses stats de classe à chaque palier de 10 niveaux, comme un joueur qui dépense ses PM.
 * Classes avancées et d'élite (0.22.0) : l'ennemi suit un parcours (Soldat › Chevalier › Général) et compte comme promu
 * dès le niveau requis (10, puis 20) : il cumule les bonus et les dés de toutes ses classes.
 */
import { MODULE_ID, STATS, STAT_LABELS, WEAPONS, TOMES, STAVES, BOOSTERS, RANKS, MAX_LEVEL, WEAPON_TYPES, maxDicePerStat, sixGain, propsOf, propPath } from "./config.js";
import { randomGenre, spriteClassOf } from "./sprites.js";
import { resolvePath, lineClass, pathAtLevel, pathLabel, classMinLevel, mainWeaponType } from "./class-line.js";

const esc = (s) => foundry.utils.escapeHTML ? foundry.utils.escapeHTML(String(s ?? "")) : String(s ?? "");
const DialogV2 = () => foundry.applications.api.DialogV2;

export const DIFFICULTIES = {
  facile:    { label: "Facile",    growth: 0.75, flat: -1, extraDice: 0, rankBonus: 0 },
  normal:    { label: "Normal",    growth: 1,    flat: 0,  extraDice: 0, rankBonus: 0 },
  difficile: { label: "Difficile", growth: 1.25, flat: 1,  extraDice: 1, rankBonus: 0 },
  extreme:   { label: "Extrême",   growth: 1.5,  flat: 2,  extraDice: 1, rankBonus: 1 }
};
/** Renfort du boss, ajouté à la difficulté. */
export const BOSS = { flat: 3, pvFlat: 8, extraDice: 1, rankBonus: 1, growth: 0.25 };

export const BEHAVIORS = {
  fonce:    { label: "Fonce",    tip: "Va vers la cible la plus proche et attaque" },
  attend:   { label: "Attend",   tip: "N'agit que si une cible entre dans sa portée" },
  garde:    { label: "Garde",    tip: "Reste près de sa zone (porte, village, trésor)" },
  immobile: { label: "Immobile", tip: "Ne bouge pas, riposte seulement" },
  fuit:     { label: "Fuit",     tip: "Cherche à s'échapper (voleur, messager)" },
  pille:    { label: "Pille",    tip: "Va de village en village et rase ceux qui ne sont pas visités ; ne fait que riposter en chemin" }
};

/** Pure : rang d'arme d'un ennemi selon son niveau (D, puis C au 10, B au 20, A au 30), plus un bonus. */
export function enemyRank(level, bonus = 0) {
  const i = Math.min(3, Math.floor((level) / 10)) + bonus;   // D = index 0
  return RANKS[Math.max(0, Math.min(RANKS.length - 1, i))];
}

/** Pure : palier d'équipement selon le niveau : bronze 1-4, fer 5-9, acier 10-29, argent 30+. */
export function weaponTier(level) {
  if (level <= 4) return "bronze";
  if (level <= 9) return "fer";
  if (level <= 29) return "acier";
  return "argent";
}

const rankIndex = (r) => RANKS.indexOf(r);

/**
 * Pure : arme de base d'une classe au niveau donné (nom du catalogue).
 * parcours : classes précédentes ; stats : stats de l'unité (une classe mixte prend l'arme de sa meilleure stat d'attaque).
 */
export function defaultWeapon(className, level, rank, { parcours = "", stats } = {}) {
  const path = resolvePath(className, parcours);
  const c = lineClass(path);
  const type = mainWeaponType(path, stats);
  if (!type) return null;
  // Tomes et sceptres suivent les mêmes paliers que les armes : tomes de départ jusqu'au niveau 4, D 5-9, C 10-29, A 30+
  const tierRank = { bronze: "D", fer: "D", acier: "C", argent: "A" }[weaponTier(level)];
  const ri = Math.min(rankIndex(rank), rankIndex(tierRank));
  const riWeapon = rankIndex(rank);
  if (WEAPON_TYPES[type]?.magic && type !== "sceptre") {
    // Tomes : le plus fort de l'école accessible au rang, hors armes de siège et armes personnelles
    const list = TOMES.filter(t => t.type === type && RANKS.includes(t.rang) && rankIndex(t.rang) <= ri && !t.sansRiposte && t.porMax <= 2 && t.special === "aucun"
      && (weaponTier(level) !== "bronze" || t.base));
    return list.sort((a, b) => rankIndex(b.rang) - rankIndex(a.rang) || b.pui - a.pui)[0]?.nom ?? c.depart;
  }
  if (type === "sceptre") {
    const list = STAVES.filter(s => s.effetCle === "soin" && !s.porteeMag && rankIndex(s.rang) <= ri);
    return list.sort((a, b) => rankIndex(b.rang) - rankIndex(a.rang))[0]?.nom ?? c.depart;
  }
  const tier = weaponTier(level);
  // Armes de base seulement (bronze, fer, acier, argent) : les variantes se donnent à la main
  const list = WEAPONS.filter(w => w.base && w.type === type && rankIndex(w.rang) <= riWeapon);
  return list.find(w => w.nom.toLowerCase().endsWith(` ${tier}`))?.nom
    ?? list.sort((a, b) => b.pui - a.pui)[0]?.nom ?? c.depart;
}

/**
 * Pure : rang de l'ennemi dans chaque type d'arme de sa classe. Une unité n'a qu'un type au rang S : celui de l'arme
 * portée ; les autres restent au rang A.
 */
export function enemyRanks(armes, rank, mainType) {
  const main = armes.includes(mainType) ? mainType : armes[0];
  return Object.fromEntries(armes.map(t => [t, rank === "S" && t !== main ? "A" : rank]));
}

/** Type d'une arme du catalogue. */
export const weaponTypeOf = (name) => [...WEAPONS, ...TOMES].find(w => w.nom === name)?.type ?? (STAVES.some(s => s.nom === name) ? "sceptre" : null);

/** Les deux premières stats de classe : elles reçoivent les points libres et les dés achetés (0.20.0 : 3 dés par classe). */
const mainStats = (c) => [...new Set(c.desClasse)].slice(0, 2);

/** Pure : réserves de dés de l'ennemi au niveau donné ; les dés d'une promotion comptent dès son niveau requis. */
export function enemyDice(className, level, extraDice = 0, parcours = "") {
  const c = lineClass(pathAtLevel(resolvePath(className, parcours), level));
  const cap = maxDicePerStat(level);
  const dice = {};
  for (const s of STATS) dice[s] = 1 + extraDice;
  for (const d of c.des) dice[d] += 1;
  const bought = Math.floor(level / 10);           // un dé de plus par palier de 10 niveaux, dans les stats de classe
  for (const d of mainStats(c)) dice[d] += bought;
  for (const s of STATS) dice[s] = Math.max(0, Math.min(cap, dice[s]));
  return dice;
}

/**
 * Pure : stats d'un ennemi.
 * opts : { classe, parcours, niveau, difficulte, boss, croissance: "moyenne" | "des", rng }
 * Une classe avancée ou d'élite a un niveau minimum (10 ou 20) : un niveau plus bas est relevé.
 * Renvoie { path, totals, dice, rank, gains, level, rolls }.
 */
export function generateEnemyStats({ classe, parcours = "", niveau = 1, difficulte = "normal", boss = false, croissance = "moyenne", rng = Math.random }) {
  const path = resolvePath(classe, parcours);
  const c = lineClass(path);
  const level = Math.max(classMinLevel(classe), Math.min(MAX_LEVEL, Math.floor(Number(niveau) || 1)));
  const diff = DIFFICULTIES[difficulte] ?? DIFFICULTIES.normal;
  const growth = diff.growth + (boss ? BOSS.growth : 0);
  const extra = diff.extraDice + (boss ? BOSS.extraDice : 0);

  // Stats de toutes ses classes + 3 points libres du niveau 1 (+1 à chacune des deux stats de la classe de base, +2 PV)
  const totals = {};
  for (const s of STATS) totals[s] = c[s];
  const classStats = mainStats(lineClass(path.slice(0, 1)));
  if (classStats.length === 1) totals[classStats[0]] += classStats[0] === "pv" ? 4 : 2;
  else for (const s of classStats) totals[s] += s === "pv" ? 2 : 1;
  totals.pv += 2;

  // Montées de niveau
  const gains = Object.fromEntries(STATS.map(s => [s, 0]));
  const rolls = [];
  for (let l = 1; l < level; l++) {
    const dice = enemyDice(classe, l, extra, path);
    for (const s of STATS) {
      const per = sixGain(s);
      if (croissance === "des") {
        let sixes = 0;
        for (let i = 0; i < dice[s]; i++) if (Math.floor(rng() * 6) + 1 === 6) sixes++;
        gains[s] += sixes * per * growth;
        if (sixes) rolls.push(`${l + 1} : +${sixes * per} ${STAT_LABELS[s]}`);
      } else {
        gains[s] += (dice[s] / 6) * per * growth;
      }
    }
  }
  const flat = diff.flat + (boss ? BOSS.flat : 0);
  for (const s of STATS) {
    let v = totals[s] + Math.round(gains[s]);
    if (s === "pv") v += 2 * flat + (boss ? BOSS.pvFlat : 0);
    else if (!(s === "mag" && !usesMagic(c)) && !(s === "for" && !usesStrength(c))) v += flat; // la stat d'attaque inutile ne bouge pas
    totals[s] = Math.max(s === "pv" ? 1 : 0, Math.min(s === "pv" ? 99 : 50, v)); // PV sans plafond de stat
  }
  return {
    path, level, totals, gains, rolls,
    dice: enemyDice(classe, level, extra, path),
    rank: enemyRank(level, diff.rankBonus + (boss ? BOSS.rankBonus : 0))
  };
}

const usesMagic = (c) => c.armes.some(t => WEAPON_TYPES[t]?.magic);
const usesStrength = (c) => c.armes.some(t => !WEAPON_TYPES[t]?.magic);

/** Pure : tirage de l'objet porté. chance : 0 à 1. */
export function randomDrop(rng = Math.random, chance = 0.35, level = 1) {
  if (rng() >= chance) return null;
  const pool = ["Potion", "Potion", "Potion", "Clé", level >= 5 ? "Concoction" : "Potion", level >= 10 ? "Booster" : "Potion"];
  const drop = pool[Math.floor(rng() * pool.length)];
  // 0.7.0 : « Booster » devient un des 8 boosters, tiré au hasard
  return drop === "Booster" ? BOOSTERS[Math.floor(rng() * BOOSTERS.length)][0] : drop;
}

/* ------------------------------------------------------------------ */
/*  Étiquette de comportement (bas du jeton), visible du MJ seulement  */
/* ------------------------------------------------------------------ */

/** Dessine (ou retire) l'étiquette de comportement d'un jeton. */
export function drawBehaviorLabel(token) {
  try {
    const old = token.feBehaviorLabel;
    const key = token.actor?.getFlag?.(MODULE_ID, "behavior");
    if (!game.user.isGM || !key || !BEHAVIORS[key]) {
      if (old) { old.destroy(); token.feBehaviorLabel = null; }
      return;
    }
    const text = `${BEHAVIORS[key].label}${token.actor.getFlag(MODULE_ID, "boss") ? " · Boss" : ""}`;
    let label = old;
    if (!label || label.destroyed) {
      label = new PIXI.Text(text, { fontFamily: "Signika, sans-serif", fontSize: 13, fontWeight: "bold", fill: "#ffe08a", stroke: "#000000", strokeThickness: 3 });
      label.anchor.set(0.5, 1);
      token.addChild(label);
      token.feBehaviorLabel = label;
    }
    if (label.text !== text) label.text = text;
    label.position.set(token.w / 2, token.h - 2); // en bas du jeton, pour ne pas cacher la tête
    label.zIndex = 50;
  } catch (e) { /* ignore */ }
}

export function registerEnemyHooks() {
  const draw = drawBehaviorLabel;
  Hooks.on("refreshToken", draw);
  Hooks.on("drawToken", draw);
  Hooks.on("updateActor", (actor, change) => {
    if (!change?.flags?.[MODULE_ID]) return;
    for (const t of actor.getActiveTokens?.() ?? []) draw(t);
  });
  // Jetons non liés : le changement passe par le delta du jeton.
  Hooks.on("updateToken", (doc, change) => {
    if (!change?.delta?.flags?.[MODULE_ID] && !change?.actorData?.flags?.[MODULE_ID]) return;
    if (doc.object) draw(doc.object);
  });
}

/* ------------------------------------------------------------------ */
/*  Macro « FE – Comportement » : change l'ordre des jetons choisis     */
/* ------------------------------------------------------------------ */

/** Applique un comportement (clé de BEHAVIORS, ou "" pour l'enlever) aux jetons donnés. Jeton non lié : propre à ce jeton. */
export async function setBehavior(tokens, behavior) {
  let n = 0;
  for (const t of tokens) {
    const actor = t.actor;
    if (!actor) continue;
    if (behavior && BEHAVIORS[behavior]) await actor.setFlag(MODULE_ID, "behavior", behavior);
    else await actor.unsetFlag(MODULE_ID, "behavior");
    drawBehaviorLabel(t.object ?? t);
    n++;
  }
  return n;
}

/** Macro : choisit le comportement des jetons sélectionnés. */
export async function behaviorMacro() {
  if (!game.user.isGM) return ui.notifications.warn("Réservé au MJ.");
  const tokens = canvas.tokens?.controlled ?? [];
  if (!tokens.length) return ui.notifications.warn("Sélectionne un ou plusieurs jetons d'ennemis.");
  const current = tokens[0].actor?.getFlag?.(MODULE_ID, "behavior") ?? "";
  const names = [...new Set(tokens.map(t => t.name))].join(", ");
  const options = [["", "Aucun (pas d'étiquette)"], ...Object.entries(BEHAVIORS).map(([k, b]) => [k, `${b.label} – ${b.tip}`])];
  const res = await DialogV2().wait({
    window: { title: "Comportement", icon: "fa-solid fa-chess-knight" },
    position: { width: 460 },
    content: `<p>${esc(tokens.length)} jeton(s) : ${esc(names)}</p>
      <div class="form-group"><label>Comportement</label><select name="behavior">${optionList(options, current)}</select></div>`,
    buttons: [
      { action: "ok", label: "Appliquer", icon: "fa-solid fa-check", default: true, callback: (event, button) => ({ behavior: button.form.elements.behavior.value }) },
      { action: "cancel", label: "Annuler", icon: "fa-solid fa-xmark" }
    ],
    rejectClose: false
  }).catch(() => null);
  if (!res || typeof res !== "object") return;
  const n = await setBehavior(tokens, res.behavior);
  const label = BEHAVIORS[res.behavior]?.label ?? "aucun";
  ui.notifications.info(`Comportement « ${label} » appliqué à ${n} jeton(s).`);
}

/* ------------------------------------------------------------------ */
/*  Création (la fenêtre est dans gen-window.js)                       */
/* ------------------------------------------------------------------ */

function optionList(entries, selected) {
  return entries.map(([v, l]) => `<option value="${esc(v)}" ${v === selected ? "selected" : ""}>${esc(l)}</option>`).join("");
}

/** Crée l'acteur (et le jeton). Utilisable en script : api.createEnemy({ classe: "Général", parcours: "Soldat › Chevalier › Général", niveau: 24, boss: true }). */
export async function createEnemy({ classe, parcours = "", niveau = 1, nom = "", difficulte = "normal", croissance = "moyenne", genre = "aleatoire", boss = false, behavior = "fonce", arme = "", arme2 = "", objet = "aleatoire", drop = true, place = false, gen = null }) {
  const { createUnit } = await import("./setup.js");
  gen ??= generateEnemyStats({ classe, parcours, niveau, difficulte, boss, croissance }); // gen : stats déjà tirées par la fenêtre
  const path = gen.path, c = lineClass(path);
  const weapon = arme || defaultWeapon(classe, gen.level, gen.rank, { parcours: path, stats: gen.totals });
  const carried = objet === "aleatoire" ? randomDrop(Math.random, 1 / 3, gen.level) : (objet || null);
  const items = [weapon, arme2, carried].filter(Boolean);
  const name = nom || `${classe}${boss ? " (boss)" : ""}`;

  const props = { niveau: gen.level, role: "ennemi", totals: gen.totals, pm: 0, genre: genre === "aleatoire" ? randomGenre(spriteClassOf(path)) : genre };
  for (const s of STATS) props[`des_${s}`] = gen.dice[s];
  for (const [t, r] of Object.entries(enemyRanks(c.armes, gen.rank, weaponTypeOf(weapon)))) props[`rang_${t}`] = r;
  const diffLabel = DIFFICULTIES[difficulte]?.label ?? difficulte;
  props.notes = [
    `Généré : ${classe} niveau ${gen.level}, ${diffLabel}${boss ? ", boss" : ""}, croissance ${croissance === "des" ? "aux dés" : "moyenne"}.`,
    path.length > 1 ? `Parcours : ${pathLabel(path)}.` : "",
    `Comportement : ${BEHAVIORS[behavior]?.label ?? behavior} (${BEHAVIORS[behavior]?.tip ?? ""}).`,
    carried ? `Porte : ${carried}${drop ? " (lâché à sa mort)" : ""}.` : ""
  ].filter(Boolean).join(" ");

  let folder = game.folders.find(f => f.type === "Actor" && f.name === "Ennemis générés");
  if (!folder) folder = await Folder.create({ name: "Ennemis générés", type: "Actor", color: "#7a1f1f" });

  const actor = await createUnit({ name, classe, parcours: path, props, items, equip: weapon, folder, link: false, defaultTrait: true });
  if (!actor) return null;
  const flags = { behavior, boss, generated: { classe, parcours: pathLabel(path), niveau: gen.level, difficulte, croissance } };
  await actor.update({ [`flags.${MODULE_ID}`]: flags, "prototypeToken.name": name });
  if (carried && drop) {
    const it = actor.items.find(i => i.name === carried);
    if (it) await it.update({ [propPath("lootable")]: true });
  }

  if (place && canvas?.scene) {
    try {
      const size = canvas.grid.size;
      const center = canvas.stage.pivot;
      const x = Math.floor(center.x / size) * size, y = Math.floor(center.y / size) * size;
      const td = await actor.getTokenDocument({ x, y });
      await canvas.scene.createEmbeddedDocuments("Token", [td.toObject()]);
    } catch (err) {
      console.warn(`${MODULE_ID} | pose du jeton`, err);
    }
  }
  const st = gen.totals;
  ui.notifications.info(`${name} créé (niv. ${gen.level}) : ${st.pv} PV, For ${st.for}, Mag ${st.mag}, Déf ${st.def}, Rés ${st.res}, Tech ${st.tech}, Vit ${st.vit} – ${weapon}${carried ? `, porte ${carried}` : ""}.`);
  return actor;
}

/** Objets qu'un ennemi vaincu lâche : case « Lootable » de la fiche, plus l'ancien flag drop (ennemis d'avant 0.15.4). */
export function lootableItems(actor) {
  const dropId = actor?.getFlag?.(MODULE_ID, "drop");
  return [...(actor?.items ?? [])].filter(i => {
    const v = propsOf(i)?.lootable;
    return v === true || v === "true" || (dropId && i.id === dropId);
  });
}

/** Ennemi vaincu qui porte des objets lootables : message Loot automatique, une seule fois. */
export async function dropOnDeath(actor) {
  try {
    const items = lootableItems(actor);
    if (!items.length) return;
    const { postLootMessage } = await import("./loot.js");
    const one = items.length === 1;
    await postLootMessage({
      title: `${actor.name} lâche ${one ? "un objet" : "des objets"}`,
      text: `${actor.name} est vaincu et laisse tomber :`, gold: 0,
      items: items.map(i => ({ uuid: i.uuid, name: i.name, img: i.img, qty: 1 }))
    });
    // L'objet n'est plus lootable : pas de second loot si l'unité retombe.
    const { applyOperations } = await import("./socket.js");
    await applyOperations(items.map(i => ({ op: "update", uuid: i.uuid, data: { [propPath("lootable")]: false } })));
    if (actor.getFlag(MODULE_ID, "drop")) await actor.unsetFlag(MODULE_ID, "drop").catch(() => {});
  } catch (err) {
    console.warn(`${MODULE_ID} | objet lâché`, err);
  }
}
