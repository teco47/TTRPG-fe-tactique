/**
 * FE Tactique – point d'entrée commun.
 * Module pour Foundry VTT v14 + Custom System Builder 6.x, et cœur du système autonome
 * (importé par scripts/system/main.js : mêmes macros, hooks et réglages).
 */
import { MODULE_ID, WEAPON_TYPES, propsOf } from "./config.js";
import * as config from "./config.js";
import * as engine from "./engine.js";
import { readUnit, sheetSummary, itemCategory, readWeapon, readClass } from "./engine.js";
import { regionTerrain, registerMovementCosts, refreshPlannedPaths, terrainUnderToken, terrainAtPoint, regionsMacro, reportTerrainAtCursor, makeTerrainListApp, registerRegionConfigHook } from "./terrain.js";
import { registerRangeHooks, toggleHoverRange, showRange, clearRange, toggleAnchor, reanchorAll, reanchorTokens, onAnchorSettingChange } from "./range.js";
import { registerTerrainViewSettings, registerTerrainViewHooks, toggleTerrainView, drawTerrainView, clearTerrainView } from "./terrain-view.js";
import { registerDangerSettings, registerDangerHooks, toggleDangerZone, drawDangerZone, clearDangerZone } from "./danger.js";
import { registerSocket } from "./socket.js";
import { registerStatusEffects, registerStatusHooks, syncCounters } from "./status.js";
import { registerBadgeHooks } from "./badge.js";
import { attackMacro, staffMacro, useObject, toggleEquip } from "./combat.js";
import { levelUp, buyDie, endPhase, newUnitDialog, computeLevelUp, registerDefaultHooks, ensureDefaults } from "./progression.js";
import { installAll, installRules, openRules, offerInstall, bonusDialog, newChapter, createUnit, catalogItemData, tokenLookMacro, migrateBarsHover } from "./setup.js";
import { buildTemplates } from "./csb-templates.js";
import { classMacro, classTraitsHTML, registerClassHooks, applyClassChange } from "./classes.js";
import { setupChapter1 } from "./chapter1.js";
import { exportSceneMacro, buildSceneExport, exportWorldMacro } from "./export.js";
import { playSound, preloadSounds } from "./sounds.js";
import { lootMacro, registerLootHooks } from "./loot.js";
import { enemyMacro, createEnemy, registerEnemyHooks, behaviorMacro, setBehavior } from "./enemies.js";
import { convoyMacro, toConvoy, fromConvoy, convoyCount, addGold, findConvoy } from "./convoi.js";
import { registerUnitPanelSettings, registerUnitPanelHooks, toggleUnitPanel } from "./unit-panel.js";
import { expMacro, endOfMapMacro, poolMacro, combatExp, staffExp, poolPrice, poolCost } from "./experience.js";
import { portraitDialog, registerLevelHooks, playLevelAnim, levelAnimData, levelUpReady } from "./levelup-anim.js";
import { registerPhaseBannerSettings, registerPhaseBannerHooks, showPhaseBanner } from "./phase-banner.js";
import { registerBattleHudSettings, registerBattleHudHooks, advanceBattle, resetBattle, toggleBattleFloat } from "./battle-hud.js";
import { registerVnHooks, vnStage } from "./vn.js";
import { supportsDialog, buySupportPoint, supportListHtml, supportOptions } from "./supports.js";
import { registerActionMenu, actionMenuMacro, openMenu, closeMenu } from "./action-menu.js";

/* ------------------------------------------------------------------ */
/*  Valeurs affichées par la fiche CSB                                 */
/* ------------------------------------------------------------------ */
const cache = new Map();
function summaryFor(actor) {
  const key = actor?.uuid ?? actor?.id;
  const now = Date.now();
  const hit = cache.get(key);
  if (hit && now - hit.t < 40) return hit.v;
  const v = sheetSummary(readUnit(actor));
  cache.set(key, { t: now, v });
  return v;
}

/**
 * CSB entoure le résultat d'un script de guillemets simples puis le réévalue :
 * une apostrophe dans le texte casse la formule (affiche ERROR). On la remplace par l'apostrophe typographique.
 */
const csbSafe = (v) => typeof v === "string" ? v.replace(/'/g, "’").replace(/\\/g, "/") : v;

function sheet(actor, stat) {
  return csbSafe(sheetRaw(actor, stat));
}

function sheetRaw(actor, stat) {
  try {
    if (!actor) return "?";
    const s = summaryFor(actor);
    if (stat === "slots_text") return `${s.slots_used} / ${s.slots}`;
    if (stat === "pv_max") return s.pv_max;
    if (stat === "sout_liste") return supportListHtml(actor);
    return s[stat] ?? "?";
  } catch (err) {
    console.warn(`${MODULE_ID} | fiche`, err);
    return "?";
  }
}

function itemLabel(item, field) {
  return csbSafe(itemLabelRaw(item, field));
}

function itemLabelRaw(item, field) {
  try {
    if (!item) return "";
    const p = propsOf(item) ?? {};
    const cat = itemCategory(item);
    const on = (v) => v === true || v === "true";
    switch (field) {
      case "equip": return cat === "objet" ? "▶ Utiliser" : (cat === "trait" ? (on(p.equipe) ? "★" : "☆") : (on(p.equipee) ? "★" : "☆"));
      case "type": return cat === "objet" ? "Objet" : (cat === "sceptre" ? "Sceptre" : (WEAPON_TYPES[p.type_arme]?.label ?? ""));
      case "rang": return p.rang_req ?? "";
      case "pui": return ["sceptre", "objet"].includes(cat) ? "—" : (p.pui ?? 0);
      case "prec": return ["sceptre", "objet"].includes(cat) ? "—" : (p.prec ?? 0);
      case "crit": return ["sceptre", "objet"].includes(cat) ? "—" : (on(p.sans_crit) ? Number(p.crit ?? 0) - config.BRONZE_CRIT_MALUS : (p.crit ?? 0));
      case "poids": return ["sceptre", "objet"].includes(cat) ? "—" : (p.poids ?? 0);
      case "portee": { const w = readWeapon(item); return w ? (w.porMin === w.porMax ? `${w.porMin}` : `${w.porMin}-${w.porMax}`) : ""; }
      case "dur": return cat === "objet" ? `${p.uses ?? 0}/${p.uses_max ?? p.uses ?? 0}` : `${p.dur ?? 0}/${p.dur_max ?? p.dur ?? 0}`;
      case "uses": return `${p.uses ?? 0}/${p.uses_max ?? p.uses ?? 0}`;
      case "prix": return `${p.prix_pm ?? 0} PM`;
      case "prix_or": return p.prix !== undefined ? `${p.prix} or` : "—";
      case "categorie": return { arme: "Arme", tome: "Tome", sceptre: "Sceptre", objet: "Objet", trait: "Trait", classe: "Classe", motcle: "Mot-clé" }[cat] ?? "";
      case "effet": return p.effet ?? "";
      case "cl_palier": return config.TIERS[p.cl_palier] ?? "";
      case "cl_profil": // avant 0.32.0
      case "cl_deplacement": return config.PROFILES[readClass(item).profil] ?? "";
      case "cl_armes": return String(p.cl_armes ?? "").split(/[,;]+/).map(x => x.trim()).filter(Boolean).map(x => WEAPON_TYPES[x]?.label ?? x).join(", ");
      case "cl_mots": return String(p.cl_mots ?? "").split(/[,;]+/).map(x => x.trim()).filter(Boolean).map(x => config.KEYWORDS.find(k => k.cle === x)?.nom ?? x).join(", ");
      default: return p[field] ?? "";
    }
  } catch (err) {
    return "";
  }
}

/* ------------------------------------------------------------------ */
/*  Paramètres                                                         */
/* ------------------------------------------------------------------ */
function registerSettings() {
  const reg = (key, data) => game.settings.register(MODULE_ID, key, { scope: "world", config: true, ...data });
  reg("terrainCosts", { name: "Coûts de déplacement par profil", hint: "Remplace le coût natif des cases par la table du jeu (À pied, Lourd, Monté, Monté lourd, Volant) selon les Régions de terrain.", type: Boolean, default: true, onChange: refreshPlannedPaths });
  reg("weaponBadge", { name: "Badge d'arme sur les jetons", hint: "Affiche l'icône de l'arme équipée en bas à droite du jeton, et au-dessus le type d'unité (Blindé, Cavalier, Volant, Dragon).", type: Boolean, default: true, onChange: () => canvas?.tokens?.placeables.forEach(t => t.renderFlags?.set?.({ refreshState: true })) });
  reg("animations_on", { name: "Animations JB2A", hint: "Joue les animations avec Sequencer et JB2A pendant les combats.", type: Boolean, default: true });
  reg("animations", { name: "Animations personnalisées (JSON)", hint: 'Exemple : {"epee": ["jb2a.greatsword.melee.standard.white"]}. Clés : epee, lance, hache, arc, anima, lumiere, tenebres, critique, critique_charge, rate, soin, silence.', type: String, default: "" });
  reg("impactOffset", { name: "Décalage de l'impact (ms)", hint: "Avance (négatif) ou retarde (positif) le son, les chiffres et le tremblement par rapport à l'animation d'arme. Exemple : -200 si l'impact arrive trop tard.", type: Number, default: 0, range: { min: -1500, max: 1500, step: 50 } });
  reg("impactTiming", { name: "Moment de l'impact par arme (JSON)", hint: 'Délai en ms depuis le début de l\'animation d\'arme. Par défaut : {"epee":500,"lance":500,"hache":600,"arc":700,"anima":750,"lumiere":750,"tenebres":750}. N\'indique que les armes à changer, ex. {"arc":900}.', type: String, default: "" });
  reg("critCutIn", { name: "Cut-in sur les critiques (Cinematic Cut-ins)", hint: "Si le module Cinematic Cut-ins est actif : un cut-in avec le portrait de l'attaquant, « CRITIQUE ! », l'arme et les dégâts, visible par tous.", type: Boolean, default: true });
  reg("critCutInTheme", { name: "Thème du cut-in de critique", hint: "Identifiant du thème personnel de Cinematic Cut-ins, en minuscules : impact, blitz, brush, cinematic, scope, broadcast…", type: String, default: "impact" });
  reg("critCutInDuration", { name: "Durée du cut-in de critique (s)", type: Number, default: 2.5, range: { min: 1, max: 8, step: 0.5 } });
  reg("critMacro", { name: "Macro de critique", hint: "Nom (ou UUID) d'une macro lancée à chaque critique, au moment de l'impact, par le joueur qui attaque. Elle reçoit attacker et target (jetons), actor, token, weapon et strike. Sert à brancher un module de cut-in (Cinematic Cut-ins…). Vide : rien.", type: String, default: "" });
  reg("sounds_on", { name: "Sons de combat", hint: "Touché, critique, raté, arme brisée, unité vaincue, montée de niveau. Entendus par tous les joueurs (volume « Interface » de Foundry).", type: Boolean, default: true });
  reg("soundVolume", { name: "Volume des sons FE", hint: "De 0 à 1, multiplié par le volume Interface de chaque joueur.", type: Number, default: 0.7, range: { min: 0, max: 1, step: 0.05 } });
  reg("sounds", { name: "Sons personnalisés (JSON)", hint: 'Exemple : {"critique": ["sounds/mon-crit.ogg"]}. Clés : touche, critique, rate, arme_brisee, mort, niveau, point, coffre.', type: String, default: "", onChange: () => preloadSounds() });
  game.settings.register(MODULE_ID, "damageNumbers", { name: "Nombres de dégâts sur les jetons", hint: "Affiche au-dessus des jetons les dégâts, les critiques, les coups ratés et les soins (effet texte Sequencer, ou texte natif de Foundry sans Sequencer ; visible par tous). Réglage propre à chaque joueur.", scope: "client", config: true, type: Boolean, default: true });
  reg("durabilityOnMiss", { name: "Un coup raté use l'arme", hint: "Décoché : seule une attaque qui touche coûte 1 point de durabilité.", type: Boolean, default: true });
  reg("fortHeal", { name: "Soin des forts et trônes", hint: "La macro de fin de phase soigne 10 % des PV max des unités du camp qui commence sa phase sur un fort, un trône ou une porte.", type: Boolean, default: true });
  game.settings.register(MODULE_ID, "rangeOnSelect", { name: "Zone de déplacement et de portée", hint: "Quand tu sélectionnes une unité : cases atteignables en bleu, portée de l'arme équipée en rouge (vert pour un sceptre). Alt+R montre la zone de l'unité survolée.", scope: "client", config: true, type: Boolean, default: true, onChange: () => clearRange() });
  reg("rangeAnchor", { name: "Zone ancrée au début de la phase", hint: "Coché : la zone bleue et rouge part de la position de l'unité au début de la phase, même après qu'elle a bougé (on garde sa portée de base sous les yeux). Décoché : la zone suit le jeton. Aussi en cours de partie : bouton ancre dans les outils des jetons (MJ) ou macro FE – Zone ancrée (on/off).", type: Boolean, default: true, onChange: onAnchorSettingChange });
  const TerrainApp = makeTerrainListApp();
  if (TerrainApp) game.settings.registerMenu(MODULE_ID, "terrainList", { name: "Terrains reconnus", label: "Voir la liste des terrains", hint: "Noms exacts, mots reconnus, bonus et coûts de déplacement par profil.", icon: "fas fa-mountain", type: TerrainApp, restricted: false });
  reg("freeDice", { name: "Dés libres au niveau 1", hint: "Nombre de dés de stats que le joueur place librement à la création (en plus d'1 dé par stat et des 2 dés de classe).", type: Number, default: config.FREE_DICE });
  reg("traitCost", { name: "Déduire le prix des traits", hint: "Ajouter un trait à une unité retire son prix en PM ; le retirer les rembourse.", type: Boolean, default: true });
  reg("dieCost", { name: "Prix d'un dé de stat (PM)", type: Number, default: 3 });
  reg("supportPointCost", { name: "Prix d'un point de soutien (PM)", hint: "Chaque unité a 2 points de soutien au niveau 1 ; les suivants s'achètent avec des PM.", type: Number, default: config.SUPPORT_POINT_COST });
  reg("levelAnim", { name: "Animation de montée de niveau", hint: "Après la macro FE – Montée de niveau (ou le bouton du chat à 100 EXP) : écran animé avec le portrait, les dés qui roulent et les gains, chez tous les joueurs. Cadrage du portrait : lien sous la barre de PV de la fiche, ou macro FE – Cadrer le portrait.", type: Boolean, default: true });
  reg("levelAnimHold", { name: "Durée d'affichage après l'animation (s)", hint: "Temps pendant lequel le résultat reste à l'écran une fois tous les dés tombés. 0 : jusqu'au clic.", type: Number, default: 4, range: { min: 0, max: 20, step: 1 } });
  reg("autoExp", { name: "EXP automatique des combats et sceptres", hint: "Après chaque combat et chaque sceptre, les unités des joueurs gagnent l'EXP de la règle : 10 + écart sans kill, 20 + 2 × écart pour un kill, 15 + écart pour un sceptre (écart avec le niveau moyen des ennemis de la scène).", type: Boolean, default: true });
  registerTerrainViewSettings();
  registerDangerSettings();
  registerUnitPanelSettings();
  registerBattleHudSettings();
  registerPhaseBannerSettings();
  game.settings.register(MODULE_ID, "barsHover", { scope: "world", config: false, type: Boolean, default: false });
  game.settings.register(MODULE_ID, "installedVersion", { scope: "world", config: false, type: String, default: "" });
}

/* ------------------------------------------------------------------ */
/*  Hooks                                                              */
/* ------------------------------------------------------------------ */
Hooks.once("init", () => {
  registerLootHooks();
  registerEnemyHooks();
  registerSettings();
  game.keybindings.register(MODULE_ID, "terrainInfo", {
    name: "Terrain sous le curseur",
    hint: "Affiche le terrain de la case survolée, les Régions qui la couvrent et le coût de déplacement pour le jeton sélectionné.",
    editable: [{ key: "KeyT", modifiers: ["Alt"] }],
    onDown: () => { reportTerrainAtCursor(); return true; }
  });
  game.keybindings.register(MODULE_ID, "rangeInfo", {
    name: "Zone de l'unité survolée",
    hint: "Affiche (ou efface) les cases atteignables et la portée de l'unité survolée, alliée ou ennemie.",
    editable: [{ key: "KeyR", modifiers: ["Alt"] }],
    onDown: () => { toggleHoverRange(); return true; }
  });
  game.keybindings.register(MODULE_ID, "terrainView", {
    name: "Filtre de terrain (pour toi seulement)",
    hint: "Colore les cases selon leur terrain. Les autres joueurs ne voient rien.",
    editable: [{ key: "KeyF", modifiers: ["Alt"] }],
    onDown: () => { toggleTerrainView(); return true; }
  });
  game.keybindings.register(MODULE_ID, "dangerZone", {
    name: "Zone de danger ennemie (pour toi seulement)",
    hint: "Colore toutes les cases que les ennemis visibles peuvent attaquer ce tour. Les autres joueurs ne voient rien.",
    editable: [{ key: "KeyD", modifiers: ["Alt"] }],
    onDown: () => { toggleDangerZone(); return true; }
  });
  registerActionMenu();
  registerRangeHooks();
  registerTerrainViewHooks();
  registerDangerHooks();
  registerRegionConfigHook();
  registerMovementCosts();
  registerStatusHooks();
  registerBadgeHooks();
  registerClassHooks();
  registerDefaultHooks();
  registerUnitPanelHooks();
  registerBattleHudHooks();
  registerPhaseBannerHooks();
  registerLevelHooks(levelUp);
  registerVnHooks();
  config.fePackage().api = {
    // Macros
    attack: attackMacro, staff: staffMacro, classe: classMacro, levelUp, buyDie, endPhase, bonusDialog, newChapter, newUnit: newUnitDialog, setupChapter1, regions: regionsMacro, tokenLook: tokenLookMacro, exportScene: exportSceneMacro, exportWorld: exportWorldMacro, playSound, loot: lootMacro, enemy: enemyMacro, createEnemy, behavior: behaviorMacro, setBehavior, convoi: convoyMacro, toConvoy, fromConvoy, convoyCount, addGold, findConvoy, buildSceneExport: (api) => buildSceneExport(api ?? config.feApi()), showRange, clearRange, toggleAnchor, terrainView: toggleTerrainView, drawTerrainView, clearTerrainView, dangerZone: toggleDangerZone, drawDangerZone, clearDangerZone, reanchorAll, reanchorTokens, unitPanel: toggleUnitPanel, battleFloat: toggleBattleFloat, phaseBanner: showPhaseBanner, advanceBattle, resetBattle, gainExp: expMacro, endOfMap: endOfMapMacro, expPool: poolMacro, levelPortrait: (actor) => portraitDialog(actor, { readUnit, computeLevelUp }), playLevelAnim, vnStage, supports: supportsDialog, buySupportPoint, supportOptions, actionMenu: actionMenuMacro, openActionMenu: openMenu, closeActionMenu: closeMenu,
    // Installation
    install: installAll, installRules, barsHover: () => migrateBarsHover({ force: true }), rules: openRules, templates: buildTemplates,
    // Fiche CSB
    sheet, itemLabel, toggleEquip, useObject, classTraits: (item) => csbSafe(classTraitsHTML(item)),
    // Outils
    createUnit, catalogItemData, ensureDefaults, regionTerrain, applyClassChange, readUnit, terrainUnderToken, terrainAtPoint, syncCounters, computeLevelUp, levelAnimData, levelUpReady, combatExp, staffExp, poolPrice, poolCost,
    engine, config
  };
});

Hooks.once("setup", () => registerStatusEffects());

Hooks.once("ready", async () => {
  registerStatusEffects(); // CSB peut remplacer CONFIG.statusEffects à l'initialisation
  registerSocket();
  preloadSounds(); // chaque poste charge les sons du module (et les sons personnalisés) dès l'ouverture du monde
  if (!config.isSystemMode() && game.system.id !== "custom-system-builder") {
    ui.notifications.error("FE Tactique fonctionne avec le système Custom System Builder, ou comme système autonome.");
    return;
  }
  await offerInstall();
});

for (const h of ["createRegion", "updateRegion", "deleteRegion"]) Hooks.on(h, refreshPlannedPaths);
