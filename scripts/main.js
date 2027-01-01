/**
 * FE Tactique – point d'entrée commun.
 * Cœur du système autonome pour Foundry VTT v14
 * (importé par scripts/system/main.js : macros, hooks et réglages).
 */
import { MODULE_ID } from "./config.js";
import * as config from "./config.js";
import * as engine from "./engine.js";
import { readUnit } from "./engine.js";
import { regionTerrain, registerMovementCosts, refreshPlannedPaths, terrainUnderToken, terrainAtPoint, regionsMacro, reportTerrainAtCursor, makeTerrainListApp, registerRegionConfigHook } from "./terrain.js";
import { registerRangeHooks, toggleHoverRange, showRange, clearRange, toggleAnchor, reanchorAll, reanchorTokens, onAnchorSettingChange } from "./range.js";
import { registerTerrainViewSettings, registerTerrainViewHooks, toggleTerrainView, drawTerrainView, clearTerrainView } from "./terrain-view.js";
import { registerDangerSettings, registerDangerHooks, toggleDangerZone, drawDangerZone, clearDangerZone } from "./danger.js";
import { registerSocket } from "./socket.js";
import { registerStatusEffects, registerStatusHooks, syncCounters } from "./status.js";
import { registerTransportHooks } from "./transport.js";
import { registerBadgeHooks } from "./badge.js";
import { attackMacro, staffMacro, useObject, toggleEquip } from "./combat.js";
import { levelUp, buyDie, buyWeaponRank, endPhase, computeLevelUp, registerDefaultHooks, ensureDefaults } from "./progression.js";
import { installAll, openRules, offerInstall, bonusDialog, newChapter, createUnit, catalogItemData, tokenLookMacro, regenerateCatalog, applyRingSetting } from "./setup.js";
import { classMacro, registerClassHooks, applyClassChange } from "./classes.js";
import { exportSceneMacro, buildSceneExport } from "./export.js";
import { playSound, preloadSounds } from "./sounds.js";
import { lootMacro, registerLootHooks } from "./loot.js";
import { createEnemy, registerEnemyHooks, behaviorMacro, setBehavior } from "./enemies.js";
import { registerDepthHooks, refreshDepth } from "./depth.js";
import { convoyMacro, toConvoy, fromConvoy, convoyCount, addGold, findConvoy } from "./convoi.js";
import { registerUnitPanelSettings, registerUnitPanelHooks, toggleUnitPanel } from "./unit-panel.js";
import { expMacro, endOfMapMacro, poolMacro, combatExp, staffExp, poolPrice, poolCost } from "./experience.js";
import { portraitDialog, registerLevelHooks, playLevelAnim, levelAnimData, levelUpReady } from "./levelup-anim.js";
import { registerPhaseBannerSettings, registerPhaseBannerHooks, showPhaseBanner } from "./phase-banner.js";
import { registerBattleHudSettings, registerBattleHudHooks, advanceBattle, resetBattle, toggleBattleFloat } from "./battle-hud.js";
import { registerVnHooks, vnStage } from "./vn.js";
import { supportsDialog, buySupportPoint, supportOptions, combatSupport, endOfChapterSupports, lockSupportProfile, resetSupportProfile } from "./supports.js";
import { registerActionMenu, actionMenuMacro, openMenu, closeMenu } from "./action-menu.js";
import { registerTraitHooks } from "./traits.js";
import { registerSceneTypeHooks } from "./scene-type.js";
import { prepareCamp } from "./camp.js";
import { shopWindow, registerShop } from "./shop.js";
import { armyWindow, registerArmy } from "./army.js";
import { enemyMacro, newUnitWindow } from "./gen-window.js";

/* ------------------------------------------------------------------ */
/*  Paramètres                                                         */
/* ------------------------------------------------------------------ */
function registerSettings() {
  const reg = (key, data) => game.settings.register(MODULE_ID, key, { scope: "world", config: true, ...data });
  reg("terrainCosts", { name: "Coûts de déplacement par profil", hint: "Remplace le coût natif des cases par la table du jeu (À pied, Lourd, Monté, Monté lourd, Volant) selon les Régions de terrain.", type: Boolean, default: true, onChange: refreshPlannedPaths });
  reg("weaponBadge", { name: "Badge d'arme sur les jetons", hint: "Affiche l'icône de l'arme équipée en bas à droite du jeton, et au-dessus le type d'unité (Blindé, Cavalier, Volant, Dragon).", type: Boolean, default: true, onChange: () => canvas?.tokens?.placeables.forEach(t => t.renderFlags?.set?.({ refreshState: true })) });
  reg("tokenRing", { name: "Anneau dynamique des jetons", hint: "Coché : les jetons des unités ont l'anneau dynamique de Foundry, coloré selon le type d'unité (bleu joueur, vert neutre, rouge ennemi). Décoché : le sprite seul, sans anneau. Changer la case met à jour toutes les unités et les jetons posés ; un jeton peut toujours être réglé à la main.", type: Boolean, default: true, onChange: (v) => applyRingSetting(v) });
  reg("tokenDepth", { name: "Profondeur des jetons", hint: "Coché : un jeton plus bas sur la carte passe devant ceux du dessus (les grands sprites, comme l'Écuyer ou le Coursier, débordent sur la case du dessus), et les jetons sélectionnés ou ciblés passent devant tout le monde. Affichage seulement, pour chaque joueur.", type: Boolean, default: true, onChange: () => refreshDepth() });
  reg("animations_on", { name: "Animations JB2A / BLFX", hint: "Joue les animations avec Sequencer (JB2A, BLFX) pendant les combats.", type: Boolean, default: true });
  reg("animations", { name: "Animations personnalisées (JSON)", hint: 'Une clé par fonction, avec plusieurs chemins : un chemin installé est tiré au hasard à chaque fois. Ex. {"epee": ["jb2a.sword.melee.01.white.0", "jb2a.sword.melee.01.white.2"]}. Étapes possibles : {"purge": {"lanceur": [...], "cible": [...]}} (lanceur, projectile, cible). Une arme cherche son nom (epee_longue, dague_de_jet…), puis sa variante (epee_magique, lance_distance, hache_distance, anima_feu, anima_vent, anima_foudre, baliste), puis son type (epee, lance, hache, arc, anima, lumiere, tenebres). Autres clés : impact, critique_charge, critique, critique_message, esquive, rate, mort, miracle, requiem, nosferatu, hache_noire_blesse, combat_allie, combat_ennemi, combat_neutre, soin, recouvrement, halo, restauration, silence, sommeil, folie, teleporte, objet. Une clé indiquée remplace sa liste par défaut.', type: String, default: "" });
  reg("impactEnd", { name: "Moment de l'impact (ms depuis la fin de l'animation)", hint: "Le son, les chiffres et le tremblement partent par rapport à la FIN de l'animation d'arme : -200 = 200 ms avant la fin, 0 = à la fin, 100 = 100 ms après. Le coup suivant commence juste après.", type: Number, default: -250, range: { min: -2000, max: 1000, step: 50 } });
  reg("impactEndByWeapon", { name: "Moment de l'impact par type d'arme (JSON)", hint: 'Même règle (ms depuis la fin de l\'animation), pour remplacer le réglage global sur un type. Ex. {"arc": -100, "anima": -400}. Types : epee, lance, hache, arc, anima, lumiere, tenebres.', type: String, default: "" });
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
  reg("freeD10", { name: "D10 libres au niveau 1", hint: "D10 que le joueur ajoute à la création dans la stat de son choix, en plus d'1d10 par stat et des 2d10 de classe.", type: Number, default: config.FREE_D10 });
  reg("freeCrans", { name: "Crans libres au niveau 1", hint: "Crans que le joueur place à la création pour réduire ses dés : d10→d8 coûte 1 cran, d8→d6 2 crans, d6→d4 3 crans.", type: Number, default: config.FREE_CRANS });
  reg("traitCost", { name: "Déduire le prix des traits", hint: "Ajouter un trait à une unité retire son prix en PM ; le retirer les rembourse.", type: Boolean, default: true });
  reg("cranCost", { name: "Prix d'un cran de dé (PM)", hint: "À 2 PM : d10→d8 coûte 2 PM, d8→d6 4 PM, d6→d4 6 PM.", type: Number, default: config.CRAN_COST });
  reg("supportThresholds", { name: "Seuils des jauges de soutien", hint: "Points pour passer au rang C, B, A puis S (la jauge se vide à chaque rang). Format : 30/45/60/75.", type: String, default: Object.values(config.SUPPORT_THRESHOLDS).join("/") });
  reg("supportUniqueS", { name: "Rang S unique", hint: "Coché : une unité n'a qu'un seul partenaire de rang S. À choisir en début de campagne.", type: Boolean, default: false });
  reg("levelAnim", { name: "Animation de montée de niveau", hint: "Après la macro FE – Montée de niveau (ou le bouton du chat à 100 EXP) : écran animé avec le portrait, les dés qui roulent et les gains, chez tous les joueurs. Cadrage du portrait : lien sous la barre de PV de la fiche, ou macro FE – Cadrer le portrait.", type: Boolean, default: true });
  reg("levelAnimHold", { name: "Durée d'affichage après l'animation (s)", hint: "Temps pendant lequel le résultat reste à l'écran une fois tous les dés tombés. 0 : jusqu'au clic.", type: Number, default: 4, range: { min: 0, max: 20, step: 1 } });
  reg("autoExp", { name: "EXP automatique des combats et sceptres", hint: "Après chaque combat et chaque sceptre, les unités des joueurs gagnent l'EXP de la règle : 10 + écart sans kill, 20 + 2 × écart pour un kill, 15 + écart pour un sceptre (écart avec le niveau moyen des ennemis de la scène).", type: Boolean, default: true });
  registerTerrainViewSettings();
  registerDangerSettings();
  registerUnitPanelSettings();
  registerBattleHudSettings();
  registerPhaseBannerSettings();
  game.settings.register(MODULE_ID, "installedVersion", { scope: "world", config: false, type: String, default: "" });
}

/* ------------------------------------------------------------------ */
/*  Hooks                                                              */
/* ------------------------------------------------------------------ */
Hooks.once("init", () => {
  registerLootHooks();
  registerEnemyHooks();
  registerDepthHooks();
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
  registerSceneTypeHooks();
  registerArmy();
  registerShop();
  registerTraitHooks();
  registerTransportHooks();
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
    attack: attackMacro, staff: staffMacro, regenCatalog: regenerateCatalog, classe: classMacro, levelUp, buyDie, buyRank: buyWeaponRank, endPhase, bonusDialog, newChapter, newUnit: newUnitWindow, army: armyWindow, shop: shopWindow, prepareCamp, regions: regionsMacro, tokenLook: tokenLookMacro, exportScene: exportSceneMacro, playSound, loot: lootMacro, enemy: enemyMacro, createEnemy, behavior: behaviorMacro, setBehavior, convoi: convoyMacro, toConvoy, fromConvoy, convoyCount, addGold, findConvoy, buildSceneExport: (api) => buildSceneExport(api ?? config.feApi()), showRange, clearRange, toggleAnchor, terrainView: toggleTerrainView, drawTerrainView, clearTerrainView, dangerZone: toggleDangerZone, drawDangerZone, clearDangerZone, reanchorAll, reanchorTokens, unitPanel: toggleUnitPanel, battleFloat: toggleBattleFloat, phaseBanner: showPhaseBanner, advanceBattle, resetBattle, gainExp: expMacro, endOfMap: endOfMapMacro, expPool: poolMacro, levelPortrait: (actor) => portraitDialog(actor, { readUnit, computeLevelUp }), playLevelAnim, vnStage, supports: supportsDialog, buySupportPoint, supportOptions, combatSupport, endOfChapterSupports, lockSupportProfile, resetSupportProfile, actionMenu: actionMenuMacro, openActionMenu: openMenu, closeActionMenu: closeMenu,
    // Installation
    install: installAll, rules: openRules,
    // Fiche
    toggleEquip, useObject,
    // Outils
    createUnit, catalogItemData, ensureDefaults, regionTerrain, applyClassChange, readUnit, terrainUnderToken, terrainAtPoint, syncCounters, computeLevelUp, levelAnimData, levelUpReady, combatExp, staffExp, poolPrice, poolCost,
    engine, config
  };
});

Hooks.once("setup", () => registerStatusEffects());

Hooks.once("ready", async () => {
  registerStatusEffects();
  registerSocket();
  preloadSounds(); // chaque poste charge les sons du module (et les sons personnalisés) dès l'ouverture du monde
  await offerInstall();
});

for (const h of ["createRegion", "updateRegion", "deleteRegion"]) Hooks.on(h, refreshPlannedPaths);
