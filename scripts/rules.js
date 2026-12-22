/**
 * FE Tactique – journal des règles (0.27.0, soutiens revus le 17/12/2026).
 * Règles du jeu écrites pour les joueurs, une page par chapitre. Les tableaux chiffrés (classes, armes, terrain,
 * traits, soutiens, progression) sont générés depuis config.js : le journal suit les valeurs du moteur.
 * Pur : aucune dépendance à Foundry, testable hors Foundry.
 */
import {
  RANKS, RANK_BONUS, WEAPON_TYPES, TRIANGLE_BY_RANK, DOUBLE_THRESHOLD, STAT_CAP, BRONZE_CRIT_MALUS, HACHE_NOIRE_CHANCE, POISON, REQUIEM, DOME_OBSTACLE,
  WEAPONS, TOMES, STAVES, OBJECTS, CLASSES, ADVANCED_CLASSES, ADVANCED_RANK, WEAPON_RANK_COST, KEYWORDS, PROMOTION, TRAITS, COMBAT_ACTIVATIONS, ART_DUR_COST, TRAIT_RULES, TERRAINS, PROFILES, MOVE_COSTS, profileFromKeywords,
  MAX_LEVEL, FREE_POINTS, FREE_DICE, SUPPORT_RANKS, SUPPORT_LINES, SUPPORT_MULTIPLIERS, SUPPORT_PROFILE_POINTS, SUPPORT_LINE_MAX, SUPPORT_RANGE,
  SUPPORT_THRESHOLDS, SUPPORT_GAINS, SUPPORT_CAPS, TRAIT_REQUIRED_SURCHARGE,
  masteryReference, maxDicePerStat, traitSlots, WOUND_MALUS, WOUND_LIMIT, LORD_BONUS, TOKEN_MAX, spectreStats
} from "./config.js";
import { EXP_RULES } from "./experience.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const signed = (v) => (v > 0 ? `+${v}` : v < 0 ? `−${-v}` : "0");
const table = (head, rows) => `<table><thead><tr>${head.map(h => `<th>${h}</th>`).join("")}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
const ul = (items) => `<ul>${items.map(i => `<li>${i}</li>`).join("")}</ul>`;
const note = (html) => `<blockquote>${html}</blockquote>`;
const STAT_SHORT = { pv: "PV", for: "For", mag: "Mag", def: "Déf", res: "Rés", tech: "Tech", vit: "Vit" };
const PROFILE_OF = { pied: "À pied", lourd: "Lourd", monte: "Monté", montelourd: "Monté lourd", volant: "Volant" };
const range = (a, b) => (a === b ? `${a}` : `${a}-${b}`);

/** Nom du journal et du compendium. */
export const RULES_JOURNAL_NAME = "FE – Règles du jeu";
export const RULES_PACK_LABEL = "FE – Règles";

/* ------------------------------------------------------------------ */
/*  Pages                                                              */
/* ------------------------------------------------------------------ */

function pageIntro() {
  return `
<p><b>FE Tactique</b> est un jeu de rôle tactique dans l'esprit des tactical RPG à la Fire Emblem : chaque joueur incarne une ou plusieurs unités d'une armée qui se bat sur une carte quadrillée, monte en niveau, change de classe et noue des liens avec ses compagnons.</p>
<p>Ce journal rassemble toutes les règles. Foundry et le module FE Tactique font presque tous les calculs ; les règles sont là pour que tu saches ce qui se passe et pour prendre les bonnes décisions.</p>
<h2>Les chapitres</h2>
${ul([
    "<b>Créer son unité</b> : stats de départ, points et dés libres, personnage principal.",
    "<b>Les stats</b> : ce que fait chaque stat et comment on calcule Attaque, Précision, Esquive et Critique.",
    "<b>Classes et promotions</b> : les 12 classes de base, les 18 classes avancées, la promotion et le Magister.",
    "<b>Armes et rangs</b> : types d'arme, rangs, durabilité, poids, portée.",
    "<b>Triangle des armes</b> : qui bat qui, et de combien.",
    "<b>Le combat</b> : déroulé d'une attaque, double attaque, riposte, critique, efficacité.",
    "<b>Sceptres et objets</b> : soins, altérations, potions, boosters, Magister ; <b>États et durées</b> : poison, sommeil, folie, malus.",
    "<b>Terrain et déplacement</b> : bonus de terrain et coûts de déplacement par profil.",
    "<b>Tour de jeu</b> : phases, actions possibles, menu d'action.",
    "<b>Traits</b> : emplacements, prix en PM, jetons Bouclier, Ailé, Esprit et Fureur, liste des traits des classes de base et avancées.",
    "<b>Blessures et mort</b> : ce qui arrive quand une unité tombe.",
    "<b>Expérience et niveaux</b> : gains d'EXP, montée de niveau aux d6, points de maîtrise.",
    "<b>Soutiens</b> : relations, jauges, rangs, profil de soutien et bonus en combat.",
    "<b>Convoi, or et butin</b> : inventaire commun, loot, primes.",
    "<b>Catalogue des armes</b> : toutes les armes, tomes, sceptres et objets.",
    "<b>Aide-mémoire Foundry</b> : raccourcis et macros utiles aux joueurs."
  ])}
<h2>Les dés</h2>
${ul([
    "<b>Toucher</b> : on lance <b>deux d100</b> et on fait la moyenne (arrondie à l'inférieur). L'attaque touche si le résultat est inférieur ou égal au taux de toucher. Cela rend les gros taux plus sûrs et les petits taux plus rares que ce qu'ils affichent. Un taux de 100 % ou plus touche toujours, un taux de 0 % rate toujours.",
    "<b>Critique</b> : un seul d100, inférieur ou égal au taux de critique (lancé seulement si le coup touche).",
    "<b>Montée de niveau</b> : des réserves de <b>d6</b>, un par dé de stat ; chaque 6 fait gagner la stat."
  ])}
<h2>Vocabulaire</h2>
${table(["Terme", "Sens"], [
    ["Unité", "Un personnage sur la carte : le tien, un allié ou un ennemi."],
    ["Phase", "Moment où un camp joue toutes ses unités (phase joueur, puis phase ennemie)."],
    ["Tour", "Une phase de chaque camp."],
    ["Case", "Une case de la grille. Les distances se comptent sans diagonale (comme dans les tactical RPG)."],
    ["PM", "Points de maîtrise : la monnaie de progression (traits et dés de stat)."],
    ["EXP", "Expérience : 100 EXP font un niveau."],
    ["Prévision", "La fenêtre qui affiche les chiffres d'un combat avant de le lancer."]
  ])}`;
}

function pageCreation() {
  const des = FREE_DICE;
  return `
<p>Une nouvelle unité commence au <b>niveau 1</b> avec 0 EXP et <b>5 PM</b>.</p>
<h2>1. Les stats de base</h2>
<p>Tout le monde part de <b>15 PV</b> et de <b>5</b> dans chaque autre stat (For, Mag, Déf, Rés, Tech, Vit). La classe de base ajoute ses modificateurs (voir <i>Classes et promotions</i>).</p>
<h2>2. Les points libres</h2>
<p>Tu as <b>${FREE_POINTS} points libres</b> à répartir dans les stats de ton choix. <b>1 point = +1</b> dans une stat, ou <b>+2 PV</b>.</p>
<h2>3. Les dés de stat</h2>
<p>Chaque stat a une réserve de d6 qui sert à la montée de niveau. Au départ :</p>
${ul([
    "<b>1 dé</b> dans chaque stat (PV compris) ;",
    "<b>2 dés de classe</b>, placés par ta classe de base (par exemple Tech et Déf pour le Soldat) ;",
    `<b>${des} dés libres</b> à placer où tu veux (réglage du MJ, ${des} par défaut).`
  ])}
<p>Une stat ne peut pas avoir plus de <b>${maxDicePerStat(1)} dés</b> avant le niveau 10 (voir <i>Expérience et niveaux</i>).</p>
<h2>4. Équipement et trait</h2>
${ul([
    "L'arme de départ de ta classe (une arme de bronze, ou le premier tome ou sceptre de ton école).",
    "Le <b>trait par défaut</b> de ta classe s'il en a un (Bouclier, Ailé ou Esprit), gratuit.",
    "Les 5 PM de départ servent à débloquer d'autres traits ou à acheter des dés."
  ])}
<h2>Profil de soutien</h2>
<p>Répartis <b>${SUPPORT_PROFILE_POINTS} points</b> dans ton profil de soutien (${SUPPORT_LINE_MAX} au plus par ligne), puis valide-le : il ne change plus ensuite (voir <i>Soutiens</i>).</p>
<h2>5. Personnage principal ou secondaire</h2>
<p>Le <b>type d'unité</b> se choisit dans l'onglet Profil de la fiche :</p>
${table(["Type", "Effet"], [
    ["Personnage principal", `Le héros d'un joueur, comme un seigneur : <b>+${LORD_BONUS.pv} PV max</b> et <b>${LORD_BONUS.des} dés libres de plus</b> (${des + LORD_BONUS.des} au lieu de ${des}). Supporte ${WOUND_LIMIT.principal} blessures.`],
    ["Personnage secondaire", `Les autres unités de l'armée. Supporte ${WOUND_LIMIT.secondaire} blessures.`],
    ["Neutre ou allié", "Unité qui n'appartient pas à l'armée (villageois, renforts alliés)."],
    ["Ennemi", "Les adversaires du MJ."]
  ])}
${note("Sur la fiche, le bloc <b>Reste à attribuer</b> (onglet Stats) compte les points libres, les dés libres et les PM qu'il te reste, et signale une erreur de répartition.")}`;
}

function pageStats() {
  return `
${table(["Stat", "Rôle"], [
    ["PV", "Points de vie. À 0, l'unité tombe."],
    ["Force (For)", "Attaque avec les armes physiques (épées, lances, haches, arcs)."],
    ["Magie (Mag)", "Attaque avec les tomes ; puissance des soins des sceptres."],
    ["Défense (Déf)", "Réduit les dégâts physiques."],
    ["Résistance (Rés)", "Réduit les dégâts magiques."],
    ["Technique (Tech)", "Précision et critique."],
    ["Vitesse (Vit)", "Esquive, double attaque, protection contre les critiques."],
    ["Mouvement (Mvt)", "Nombre de points de déplacement par phase (fixé par la classe)."]
  ])}
<p>Les stats sont plafonnées à <b>${STAT_CAP}</b> pour les calculs de combat.</p>
<h2>Stats de combat</h2>
<p>Elles dépendent de l'arme équipée et se lisent dans l'onglet Combat de la fiche et dans la prévision.</p>
${table(["Stat de combat", "Calcul"], [
    ["Attaque (Atq)", `For (arme physique) ou Mag (tome) + Puissance de l'arme + <b>${RANK_BONUS.pui} × rang</b>`],
    ["Précision (Préc)", `Précision de l'arme + <b>2 × Tech</b> + <b>${RANK_BONUS.prec} × rang</b>`],
    ["Critique (Crit)", `Critique de l'arme + <b>Tech / 2</b> + <b>${RANK_BONUS.crit} × rang</b>`],
    ["Vitesse d'attaque (Vit. att)", "Vit − Poids de l'arme"],
    ["Esquive (Esq)", "<b>2 × Vitesse d'attaque</b> + bonus du terrain"],
    ["Esquive critique (Esq. crit)", "Vit / 4"],
    ["Défense et Résistance", "Déf (ou Rés) + bonus de défense du terrain"]
  ])}
<p>Le <b>rang</b> compte pour 0 en E, 1 en D, 2 en C, 3 en B, 4 en A et 5 en S, dans le type de l'arme utilisée. Les divisions sont arrondies à l'inférieur.</p>
<h2>Face à un adversaire</h2>
${table(["Valeur", "Calcul"], [
    ["Taux de toucher", "Ta Précision − Esquive de la cible (avec le triangle des armes)"],
    ["Dégâts", "Ton Attaque − Déf de la cible (Rés contre la magie), <b>minimum 1</b>"],
    ["Taux de critique", "Ton Critique − Esquive critique de la cible"],
    ["Double attaque", `Si ta Vitesse d'attaque dépasse celle de l'adversaire d'au moins <b>${DOUBLE_THRESHOLD}</b>`]
  ])}
<h2>Ce qui modifie les stats</h2>
${ul([
    "Les <b>modificateurs de classe</b> et les <b>bonus de promotion</b>.",
    "Les <b>gains de niveau</b> et les <b>Boosters</b> (permanents).",
    "Les <b>traits</b> Boost (permanents tant qu'ils sont équipés) et les traits de combat.",
    "Les <b>bonus et malus temporaires</b> posés par le MJ, qui expirent en fin de phase.",
    "Les <b>blessures</b> : un malus à toutes les stats sauf les PV (voir <i>Blessures et mort</i>).",
    "Le <b>soutien</b> des partenaires proches pendant un combat."
  ])}`;
}

function pageClasses() {
  const weapons = (c) => c.armes.map(t => WEAPON_TYPES[t]?.label ?? t).join(", ");
  const rows = Object.entries(CLASSES).map(([nom, c]) => [
    `<b>${esc(nom)}</b>`,
    signed(c.pv - 15), signed(c.for - 5), signed(c.mag - 5), signed(c.def - 5), signed(c.res - 5), signed(c.tech - 5), signed(c.vit - 5),
    c.mvt, PROFILE_OF[profileFromKeywords(c.motsCles ?? [])],
    c.des.map(s => STAT_SHORT[s]).join(" + "),
    esc(weapons(c)),
    esc(c.traitDefaut ?? "—")
  ]);
  const keywords = Object.entries(CLASSES).filter(([, c]) => c.motsCles?.length)
    .map(([nom, c]) => `${esc(nom)} : ${c.motsCles.map(k => KEYWORDS.find(x => x.cle === k)?.nom ?? k).join(", ")}`);
  return `
<p>La classe donne des <b>modificateurs de stats</b>, <b>2 dés de stat</b>, les <b>types d'arme</b> maniables (au rang D), le <b>Mouvement</b>, parfois un <b>trait par défaut</b> et des <b>mots-clés</b> (qui fixent son déplacement).</p>
<h2>Les 12 classes de base</h2>
${table(["Classe", "PV", "For", "Mag", "Déf", "Rés", "Tech", "Vit", "Mvt", "Profil", "Dés de classe", "Armes", "Trait par défaut"], rows)}
<p>Les modificateurs s'ajoutent à la base de 15 PV et de 5 dans les autres stats. Toutes les classes ont le même budget : la stat d'attaque qui ne leur sert pas est à −2, et les six autres valent +7 au total à pied, +5 pour les classes montées ou volantes (la monture vaut environ 2 points).</p>
<p>Mots-clés de classe : ${keywords.join(" ; ")} ; les autres classes sont Infanterie (mot-clé par défaut).</p>
<h2>Mots-clés</h2>
<p>Les mots-clés décrivent la nature d'une unité. Ils viennent de sa <b>classe actuelle</b>, des objets Mot-clé glissés sur sa fiche et des mots-clés libres de l'onglet Profil. Ils servent à deux choses :</p>
${ul([
    "<b>Le déplacement</b> : Volant → profil Volant ; Cavalier et Blindé → Monté lourd ; Cavalier → Monté ; Blindé → Lourd ; sinon À pied. Une unité sans Cavalier, Blindé ni Volant a d'office le mot-clé <b>Infanterie</b>.",
    "<b>L'efficacité</b> : une arme « efficace contre » un mot-clé triple sa Puissance contre une unité qui le porte (voir <i>Le combat</i>)."
  ])}
${table(["Mot-clé", "Effet"], KEYWORDS.map(k => [`<b>${esc(k.nom)}</b>`, esc(k.effet)]))}
<h2>Paliers et promotions</h2>
<p>Une unité a jusqu'à trois emplacements de classe : <b>Base</b>, <b>Avancée</b> et <b>Élite</b>.</p>
${table(["Changement", "Condition", "Effet"], [
    ["Classe de départ", "Niveau 1", "La classe de base peut encore être changée librement."],
    ["Promotion vers une classe avancée", `Niveau ${PROMOTION[2].niveau} ou plus, et un objet <b>${PROMOTION[2].objet}</b>`, "Ajoute le bonus de promotion et les 2 dés de la nouvelle classe. L'ancienne classe reste dans son emplacement et continue de compter."],
    ["Promotion vers une classe d'élite", `Niveau ${PROMOTION[3].niveau} ou plus, et un objet <b>${PROMOTION[3].objet}</b>`, "Même chose, depuis une classe avancée."],
    ["Magister d'équivalence", "Un soutien de rang <b>A</b> ou plus avec un allié de la classe visée (vérifié par le MJ), et un objet <b>Magister d'équivalence</b>", "Passe dans la classe de ce partenaire : perd les modificateurs et les dés de la classe actuelle, gagne ceux de la nouvelle."]
  ])}
<p>Lors d'un changement de classe, on <b>garde</b> le niveau, les stats gagnées, les points libres, les dés achetés, les rangs d'arme et les traits. Le Mouvement, les mots-clés de classe (donc le déplacement), le malus de blessure et les armes maniables suivent la nouvelle classe. Une classe peut indiquer les classes vers lesquelles elle mène (« Promotions possibles »).</p>
<h2>Les 18 classes avancées</h2>
<p>Une classe avancée s'ajoute à la classe de base (qui reste et continue de compter) : ses <b>bonus de promotion</b> s'ajoutent aux modificateurs de la classe de base, elle donne <b>2 dés</b> de plus (aucun rang d'arme : seules les classes de base donnent le rang D, à la création ; les rangs s'achètent ensuite avec des PM), et son Mouvement, ses mots-clés et ses armes remplacent ceux de la classe de base. Les traits marqués « défaut » sont offerts à la promotion.</p>
${table(["Classe", "Depuis", "PV", "For", "Mag", "Déf", "Rés", "Tech", "Vit", "Mvt", "Profil", "Dés", "Armes", "Traits par défaut"], Object.entries(ADVANCED_CLASSES).map(([nom, c]) => [
    `<b>${esc(nom)}</b>`, esc(c.de.join(", ")),
    ...["pv", "for", "mag", "def", "res", "tech", "vit"].map(k => signed(c.mods[k])),
    c.mvt, PROFILE_OF[profileFromKeywords(c.motsCles)], c.des.map(s => STAT_SHORT[s]).join(" + "), esc(weapons(c)), esc(c.traitsDefaut.join(", ") || "—")
  ]))}
${note("Les classes d'élite sont en cours d'écriture : leurs noms apparaissent dans les promotions possibles des classes avancées.")}`;
}

function pageWeapons() {
  const types = Object.entries(WEAPON_TYPES).map(([k, t]) => [
    esc(t.label), k === "sceptre" ? "Magie (soins, altérations, déplacements)" : t.magic ? "Magique (Mag contre Rés)" : "Physique (For contre Déf)",
    t.color ? t.color[0].toUpperCase() + t.color.slice(1) : "—",
    k === "arc" ? "2 (les arcs ne frappent pas au contact)" : k === "sceptre" ? "selon le sceptre" : t.magic ? "1-2" : "1"
  ]);
  return `
<h2>Types d'arme</h2>
${table(["Type", "Nature", "Couleur du triangle", "Portée habituelle"], types)}
<p>Une unité ne manie que les types d'arme de ses classes. Une seule arme est <b>équipée</b> à la fois (☆ dans l'inventaire) : c'est elle qui sert en attaque et en riposte.</p>
<h2>Les rangs d'arme</h2>
<p>Chaque type d'arme a un rang : <b>${RANKS.join(" → ")}</b>. Ta classe (de base ou avancée) te donne le rang <b>D</b> dans ses types d'arme. Les rangs suivants s'achètent avec des PM, dans l'ordre : <b>C ${WEAPON_RANK_COST.C} PM</b>, <b>B ${WEAPON_RANK_COST.B} PM</b>, <b>A ${WEAPON_RANK_COST.A} PM</b> (bouton <i>Acheter un rang</i> de la fiche). Une arme demande un rang minimum (colonne Rang du catalogue) : en dessous, l'unité ne peut pas l'utiliser.</p>
<p>Pour l'instant, la montée des rangs au-delà de D se décide avec le MJ, qui la note sur la fiche (onglet Stats).</p>
<p>Chaque rang au-dessus de E donne <b>+${RANK_BONUS.pui} Attaque</b>, <b>+${RANK_BONUS.prec} Précision</b> et <b>+${RANK_BONUS.crit} Critique</b> avec ce type d'arme, et renforce le triangle des armes.</p>
<h2>Les caractéristiques d'une arme</h2>
${table(["Caractéristique", "Effet"], [
    ["Puissance (Pui)", "S'ajoute à l'Attaque."],
    ["Précision (Préc)", "S'ajoute à la Précision."],
    ["Critique (Crit)", `S'ajoute au Critique. Les armes de <b>bronze</b> ont −${BRONZE_CRIT_MALUS} au Critique (sans descendre sous 0 au total).`],
    ["Poids", "Se retire de la Vitesse pour calculer la Vitesse d'attaque (donc l'Esquive et la double attaque)."],
    ["Portée", "Distance en cases à laquelle l'arme frappe."],
    ["Durabilité", "Nombre d'attaques avant que l'arme casse. −1 par attaque (réglage du MJ : seulement si elle touche). À 0, l'arme est <b>brisée</b> : Puissance ÷ 2, Précision −25, Critique −5, plus d'art, d'effet spécial ni de bonus de forge. Elle se répare à la forge."],
    ["Efficace contre", "Contre une cible qui porte ce mot-clé (Cavalier, Blindé, Volant, Dragon…), la Puissance de l'arme est <b>triplée</b>."]
  ])}
<h2>Armes spéciales</h2>
${ul([
    "<b>Armes dual</b> (Épée, Lance, Hache, Arc dual) : double attaque <b>garantie</b>, en attaque comme en riposte, même sans l'écart de Vitesse. Elle ne se cumule pas avec la double attaque de Vitesse (deux coups, jamais quatre).",
    "<b>Brise-lance, Brise-hache, Brise-lame</b> : inversent le triangle des armes et en <b>doublent</b> le bonus ou le malus. Si les deux armes inversent, rien ne change.",
    "<b>Armes magiques</b> (Épée-lumière, Épée runique) : frappent avec la <b>Mag</b> contre la <b>Rés</b> (Attaque = Mag + Puissance + 2 × rang). Rien d'autre ne change : le critique reste possible.",
    `<b>Hache noire</b> : quand elle touche, 1 chance sur 4 (${HACHE_NOIRE_CHANCE} %) que le coup frappe son porteur (son Attaque contre sa propre Déf).`,
    "<b>Armes de jet</b> (Dague de jet, Javelot, Petit épieu, Épieu, Bipenne, Tomahawk) : portée 1-2. <b>Arc court</b> : portée 1-2. <b>Arc long</b> : portée 2-3. <b>Orage, Thoron, Fange, Nuée</b> : portée 1-3.",
    "<b>Armes létales</b> (Dague, Fer létal, Lance, Hache et Arc létal) : gros bonus de Critique.",
    `<b>Arc venin</b> : la cible touchée est <b>empoisonnée</b> (voir <i>États et durées</i>).`,
    "<b>Tomes de siège</b> (Fulguration, Purge, Éclipse) et <b>balistes</b> : très longue portée, la cible ne peut pas riposter.",
    "<b>Éclat, Rayon, Aura, Divin</b> : efficaces contre les <b>morts-vivants</b>.",
    "<b>Flash</b> (−20 Préc), <b>Fange</b> (−5 Déf), <b>Nuée</b> (−5 Vit), <b>Banshee</b> (−2 Mouvement) : la cible touchée subit le malus jusqu'au début de la prochaine phase du lanceur.",
    "<b>Aegis</b> : quand son porteur engage un combat, ses alliés adjacents gagnent +5 Déf et +5 Rés jusqu'au début de sa prochaine phase.",
    `<b>Dôme</b> : ne peut pas attaquer (ni riposter). Équipé : +5 Déf et +5 Rés. Capacité <b>Dôme protecteur</b> : invoque un obstacle de ${DOME_OBSTACLE.pv} + ${DOME_OBSTACLE.parMag} × Mag PV sur une case libre à portée 1-3, qui reste jusqu'à sa destruction. L'obstacle n'a ni Déf ni Rés, n'esquive pas, ne subit ni double attaque ni critique et ne riposte pas. Chaque invocation coûte ${DOME_OBSTACLE.cout} durabilité (le MJ pose l'obstacle).`,
    `<b>Requiem</b> : doit être équipé. Une fois par combat, quand un coup devrait tuer son porteur, il reste à ${REQUIEM.pv} PV et riposte aussitôt avec la Puissance × ${REQUIEM.pui}, à n'importe quelle distance ; puis le combat reprend.`,
    "<b>Luna</b> ignore la Résistance mais ne double jamais. <b>Nosferatu</b> rend en PV les dégâts infligés. <b>Éclipse</b> réduit les PV de la cible de moitié."
  ])}
<p>Le détail de chaque arme est dans le chapitre <i>Catalogue des armes</i>.</p>`;
}

function pageTriangle() {
  const rows = RANKS.map(r => [r, TRIANGLE_BY_RANK[r].atq ? `±${TRIANGLE_BY_RANK[r].atq}` : "0", TRIANGLE_BY_RANK[r].prec ? `±${TRIANGLE_BY_RANK[r].prec}` : "0"]);
  return `
<p>Chaque type d'arme a une couleur. <b>Rouge bat vert, vert bat bleu, bleu bat rouge.</b></p>
${table(["Couleur", "Armes physiques", "Magie", "Bat", "Craint"], [
    ["<b>Rouge</b>", "Épée", "Lumière", "Vert", "Bleu"],
    ["<b>Vert</b>", "Hache", "Anima", "Bleu", "Rouge"],
    ["<b>Bleu</b>", "Lance", "Ténèbres", "Rouge", "Vert"]
  ])}
<p>Une épée a donc l'avantage contre une hache <i>et</i> contre un tome d'Anima ; un tome de Lumière a l'avantage contre une hache ou un tome d'Anima. Deux armes de même couleur sont neutres. Les <b>arcs</b> et les <b>sceptres</b> sont hors du triangle.</p>
<h2>Le bonus dépend du rang</h2>
<p>Le triangle ne donne pas un bonus fixe : il dépend de la maîtrise des combattants.</p>
${ul([
    "L'unité <b>avantagée</b> gagne le bonus de <b>son propre rang</b> dans le type de l'arme qu'elle utilise.",
    "L'unité <b>désavantagée</b> subit le malus du <b>rang de son adversaire</b> dans le type de l'arme de cet adversaire."
  ])}
${table(["Rang", "Attaque", "Précision"], rows)}
<p>Exemple : un Mercenaire (Épée, rang D) attaque une Brute (Hache, rang D). Le Mercenaire gagne +2 Attaque et +4 Précision ; la Brute subit −2 Attaque et −4 Précision en riposte.</p>
<p>Les <b>armes « brise »</b> inversent le triangle et doublent son effet (voir <i>Armes et rangs</i>). La prévision affiche le bonus ou le malus à côté de l'arme (▲ / ▼).</p>`;
}

function pageCombat() {
  return `
<h2>Déroulé d'une attaque</h2>
<ol>
<li>Ton unité se déplace, puis choisit une cible à portée de son arme équipée.</li>
<li>La <b>prévision</b> s'ouvre : dégâts, taux de toucher, taux de critique et nombre de coups de chaque côté, terrain, triangle, soutien choisi. Tu peux y changer d'arme, choisir ton partenaire de soutien et activer tes traits de combat.</li>
<li>Tu valides : les coups s'enchaînent et sont résolus automatiquement, les dés s'affichent dans le chat.</li>
<li>L'unité a agi : elle est grisée jusqu'à la prochaine phase de son camp.</li>
</ol>
<h2>Ordre des coups</h2>
<ol>
<li>L'attaquant frappe.</li>
<li>Le défenseur <b>riposte</b>, s'il peut.</li>
<li>Si l'un des deux double, il frappe une seconde fois (l'attaquant d'abord).</li>
</ol>
<p>Le combat s'arrête dès qu'une unité tombe à 0 PV. Une arme qui se brise en plein combat ne frappe plus jusqu'à la fin de ce combat ; ensuite, elle sert avec son malus.</p>
<h2>Double attaque</h2>
<p>Une unité frappe deux fois si sa <b>Vitesse d'attaque</b> (Vit − Poids de l'arme) dépasse celle de l'adversaire d'au moins <b>${DOUBLE_THRESHOLD}</b>. Une arme <b>dual</b> double toujours, sans cumul avec la Vitesse. <b>Luna</b> ne double jamais.</p>
<h2>Riposte</h2>
<p>Le défenseur riposte seulement si :</p>
${ul([
    "l'attaquant est <b>à portée</b> de son arme équipée (un archer attaqué au contact ne riposte pas) ;",
    "il peut utiliser son arme (bon rang, pas de tome sous Silence, pas endormi) ;",
    "il ne tient pas un <b>sceptre</b> ni le tome <b>Dôme</b> ;",
    "l'arme de l'attaquant ne l'en empêche pas (Fulguration, Purge, Éclipse, balistes)."
  ])}
<h2>Toucher, dégâts et critique</h2>
${ul([
    "<b>Toucher</b> : 2 d100, moyenne ≤ taux de toucher (Précision − Esquive de la cible). 100 % ou plus : touche toujours.",
    "<b>Dégâts</b> : Attaque − Déf de la cible (Rés pour la magie), <b>minimum 1</b>.",
    "<b>Critique</b> : si le coup touche, 1 d100 ≤ taux de critique (Critique − Esquive critique de la cible). Un critique fait <b>(Attaque − Déf) × 3</b>.",
    "<b>Efficacité</b> : une arme efficace contre la cible voit sa Puissance <b>triplée</b> (une Épée longue contre un cavalier, l'art Tir au pigeon contre un volant…)."
  ])}
<h2>Ce qui entre dans la prévision</h2>
${ul([
    "Le <b>terrain</b> sous chaque unité (Esquive et Défense/Résistance).",
    "Le <b>triangle des armes</b> selon les rangs.",
    `Le <b>soutien</b> : chaque unité reçoit le bonus de tous ses partenaires à ${SUPPORT_RANGE} cases ou moins (voir <i>Soutiens</i>).`,
    "Les <b>traits automatiques</b> (Rage, Duelliste, Être des bois, Serment, Plumage, Recueillement, Garde ferme, Mur de boucliers, Miracle, Désespoir…).",
    `L'<b>art de combat</b> choisi par l'attaquant : il ne porte que sur son premier coup et consomme ${ART_DUR_COST} de durabilité (voir <i>Traits</i>).`,
    "<b>Interposition</b> : un Soldat adjacent au défenseur qui a le trait peut tenter de prendre les coups à sa place (1d100 ≤ Déf + 2 × jetons Bouclier, lancé quand l'attaque part). Après le combat, il perd tous ses jetons Bouclier.",
    "Le trait à cocher <b>Charge</b>, quand sa condition est remplie.",
    "Les <b>bonus et malus temporaires</b> et les <b>blessures</b>."
  ])}
<h2>Après le combat</h2>
${ul([
    "Les armes perdent leur durabilité, les jetons de traits se remplissent.",
    "Les effets des armes s'appliquent : poison (Arc venin), malus (Flash, Fange, Nuée, Banshee), bonus d'Aegis.",
    "Les traits d'après combat : Larcin (or au convoi), boutons <b>Hantise</b> et <b>Barrel Roll</b> dans le message quand leur condition est remplie.",
    "Les unités des joueurs encore debout gagnent de l'EXP (voir <i>Expérience et niveaux</i>).",
    "Une unité de joueur à 0 PV reçoit une blessure et quitte la carte (voir <i>Blessures et mort</i>).",
    "Un ennemi vaincu peut lâcher son butin (voir <i>Convoi, or et butin</i>)."
  ])}`;
}

function pageStaves() {
  const porStaff = (st) => (st.porteeMag ? `${st.porMin} à Mag/2` : range(st.porMin, st.porMax));
  const staves = STAVES.map(st => [`<b>${esc(st.nom)}</b>`, st.rang, porStaff(st), st.dur, st.prix, esc(st.effet)]);
  const objects = OBJECTS.map(o => [`<b>${esc(o.nom)}</b>`, o.uses, o.prix || "—", esc(o.effet)]);
  return `
<h2>Sceptres</h2>
<p>Les sceptres se manient avec la Magie. Une unité qui tient un sceptre ne riposte pas. Utiliser un sceptre est l'action de l'unité (elle est grisée ensuite) et rapporte de l'EXP.</p>
${table(["Sceptre", "Rang", "Portée", "Utilisations", "Prix", "Effet"], staves)}
${ul([
    "<b>Soins</b> : soignent un allié blessé de la valeur indiquée + Mag / 2 (arrondi à l'inférieur), sans dépasser ses PV max. <b>Halo</b> soigne tous les alliés adjacents au lanceur. <b>Recouvrement</b> rend tous ses PV à la cible.",
    "<b>Portée « 1 à Mag/2 »</b> : Mag / 2 arrondi à l'inférieur, au moins 1.",
    "<b>Silence</b>, <b>Sommeil</b>, <b>Folie</b> : touchent toujours, sauf une cible <b>insensible</b> (mot-clé Insensible). Voir <i>États et durées</i>.",
    "<b>À 0 utilisation</b> : les sceptres de soin sont brisés et soignent moitié moins, Restauration ne sert plus jusqu'à sa réparation. Silence, Sommeil, Folie, Secours et Téléporte sont <b>détruits</b>.",
    "<b>Restauration</b> retire les états négatifs : poison, sommeil, Silence, folie et malus.",
    "<b>Secours</b> et <b>Téléporte</b> : le joueur déplace le jeton à la main après l'utilisation."
  ])}
<h2>Objets</h2>
<p>Utiliser un objet est l'action de l'unité (▶ dans l'inventaire ou entrée <b>Objet</b> du menu d'action). Équiper une autre arme, en revanche, ne termine pas l'action. Les gemmes ne s'achètent pas : elles se revendent au prix indiqué.</p>
${table(["Objet", "Utilisations", "Prix", "Effet"], objects)}`;
}

function pageStates() {
  return `
<h2>Durées</h2>
<p>Toutes les durées se comptent sur les phases de celui qui lance l'effet (le lanceur) :</p>
${ul([
    "<b>Jusqu'à la fin de la bataille</b>.",
    "<b>Jusqu'au début de ma prochaine phase</b> : l'effet couvre la phase adverse qui suit.",
    "<b>Dure 3 tours</b> : de ma phase du tour T jusqu'au début de ma phase du tour T + 3."
  ])}
<h2>États</h2>
${table(["État", "Source", "Effet", "Durée"], [
    ["<b>Empoisonné</b>", "Arc venin", `−${POISON.degats} PV au début de chacune de ses phases, jamais sous 1 PV. Un nouveau poison relance la durée sans se cumuler. Empoisonné pendant sa propre phase (en ripostant contre lui) : le premier effet tombe à la fin du combat. Guéri par un Antidote ou Restauration.`, `${POISON.tours} tours`],
    ["<b>Silence</b>", "Sceptre Silence", "Ni tome ni sceptre.", "jusqu'au début de la prochaine phase du lanceur"],
    ["<b>Endormi</b>", "Sceptre Sommeil", "Ne peut ni se déplacer, ni agir, ni riposter.", "jusqu'au début de la prochaine phase du lanceur"],
    ["<b>Folie</b>", "Sceptre Folie", "Attaque l'unité la plus proche (le MJ la joue).", "3 tours"],
    ["<b>Malus</b>", "Flash, Fange, Nuée, Banshee", "Malus de la stat indiquée.", "jusqu'au début de la prochaine phase du lanceur"]
  ])}
<p>Le moteur pose les états sur le jeton et les retire à la fin de la bonne phase (bouton <b>Fin de phase</b>). Un ennemi <b>Insensible</b> ignore Silence, Sommeil, Folie et poison ; <code>insensible-sommeil</code> (ou <code>-silence</code>, <code>-folie</code>, <code>-poison</code>) dans ses mots-clés le protège d'une seule altération.</p>`;
}

function pageTerrain() {
  const keys = Object.keys(TERRAINS);
  const bonus = keys.map(k => {
    const t = TERRAINS[k];
    return [`<b>${esc(t.label)}</b>`, t.esq ? `+${t.esq}` : "—", t.def ? `+${t.def}` : "—", t.soin ? `${Math.round(t.soin * 100)} % des PV max` : "—"];
  });
  const profs = Object.keys(PROFILES);
  const costs = keys.map(k => [`<b>${esc(TERRAINS[k].label)}</b>`, ...profs.map(p => MOVE_COSTS[k]?.[p] ?? "✕")]);
  return `
<h2>Bonus de terrain</h2>
<p>Le terrain sous une unité améliore son Esquive et sa Défense. Le bonus de défense compte aussi pour la <b>Résistance</b>.</p>
${table(["Terrain", "Esquive", "Déf et Rés", "Soin en début de phase"], bonus)}
<p>Une unité qui commence la phase de son camp sur un fort, un trône ou une porte récupère 10 % de ses PV max.</p>
<h2>Déplacement</h2>
<p>À chaque phase, une unité dépense jusqu'à son <b>Mouvement</b> en points de déplacement. Chaque case coûte selon son terrain et le <b>profil</b> de l'unité, déduit de ses mots-clés (voir <i>Classes et promotions</i>). ✕ = infranchissable.</p>
${table(["Terrain", ...profs.map(p => PROFILES[p])], costs)}
${ul([
    "Les déplacements se font case par case, <b>sans diagonale</b>.",
    "On traverse les cases de ses alliés, pas celles des ennemis (sauf le trait Insaisissable). On ne s'arrête pas sur une case occupée.",
    "Le trait <b>Forestier</b> réduit de 1 le coût de la forêt.",
    "En sélectionnant ton unité, Foundry affiche en <b>bleu</b> les cases atteignables et en <b>rouge</b> la portée de l'arme équipée (vert pour un sceptre). La zone part de la case où l'unité a commencé la phase : tu peux revenir en arrière.",
    "<b>Zone de danger</b> (bouton crâne des outils des jetons ou <b>Alt+D</b>) : colore en violet toutes les cases que les ennemis visibles peuvent attaquer ce tour, avec leur Mouvement, leur terrain et toutes leurs armes. Pour toi seulement.",
    "Foundry affiche le coût mais ne t'empêche pas de dépasser ton Mouvement : arrête-toi à temps !"
  ])}`;
}

function pageTurn() {
  return `
<h2>Phases et tours</h2>
${ul([
    "Un tour se compose de la <b>phase joueur</b> (toute l'armée joue, dans l'ordre que vous voulez), puis de la <b>phase ennemie</b> (le MJ joue les ennemis).",
    "Pendant sa phase, chaque unité peut <b>se déplacer</b> une fois puis faire <b>une action</b>.",
    "Une unité qui a agi est <b>grisée</b> jusqu'à la prochaine phase de son camp.",
    "Au changement de phase, le MJ fait expirer les effets temporaires (Silence, bonus et malus) et soigne les unités sur un fort, un trône ou une porte."
  ])}
<h2>Le menu d'action (Alt+A)</h2>
<p>Sélectionne ton unité et appuie sur <b>Alt+A</b> : le menu propose ce qu'elle peut faire depuis sa case.</p>
${table(["Action", "Quand", "Termine l'action ?"], [
    ["Attaque", "Un ennemi est à portée d'une arme utilisable.", "Oui"],
    ["Soin / Sceptre", "Un sceptre utilisable et une cible valable à portée.", "Oui"],
    ["Visiter", "L'unité est sur un village pas encore visité : +10 EXP et une récompense du MJ.", "Oui"],
    ["Objet", "Utiliser un objet, ou équiper une autre arme.", "Utiliser : oui. Équiper : non."],
    ["Échanger", "Un allié sur une case voisine : chacun donne ce qu'il veut.", "Non"],
    ["Convoi", "Prendre ou déposer un objet dans le convoi.", "Non"],
    ["Statut", "Ouvre la fiche de l'unité.", "Non"],
    ["Attendre", "Toujours.", "Oui"]
  ])}
<p>Souris : survole et clique, clic droit pour revenir. Clavier : flèches, Entrée ou Alt+A pour valider, Échap pour revenir ou fermer.</p>
<h2>Autres actions</h2>
<p>Parler à un personnage, ouvrir un coffre ou une porte (avec une Clé ou le trait Crochetage), saisir un objectif : annonce-le au MJ, qui l'arbitre et donne l'EXP (+${EXP_RULES.action} pour une action de ce type).</p>
<h2>Fin d'un chapitre</h2>
${ul([
    "Chaque chapitre a un <b>objectif principal</b> et souvent un <b>objectif secondaire</b>.",
    "À la fin de la carte, chaque unité déployée gagne +50 EXP, et l'objectif principal remplit le pool d'EXP du convoi.",
    "L'objectif secondaire rempli donne <b>+1 point d'action</b> au prochain intermède. Le MJ fixe les points d'action de chaque intermède (repère : environ la moitié des unités de l'armée).",
    `Les paires déployées ensemble gagnent +${SUPPORT_GAINS.chapter} points de soutien et les jauges pleines font monter leur paire d'un rang (voir <i>Soutiens</i>).`,
    "Au chapitre suivant, les jetons Bouclier, Ailé, Esprit et Fureur repartent de zéro (Carapace : 3 jetons Bouclier, Vent arrière : 3 jetons Ailé), Second souffle redevient utilisable et chaque Assassin avec Contrat lance son 1d6."
  ])}`;
}

function pageTraits() {
  const byClass = {};
  for (const t of TRAITS) for (const c of t.classes.split(/,\s*/)) (byClass[c] ??= []).push(t);
  const label = { jetons: "auto (jetons)", boost: "auto", auto: "auto", manuel: "à annoncer", art: "art de combat (prévision)", special: "menu d'action" };
  const priceOf = (t, c) => t.prixClasses?.[c] ?? t.prix;
  const apply = (t) => t.artSceptre ? "art de sceptre (fenêtre du sceptre)" : COMBAT_ACTIVATIONS[t.nom] ? (t.type === "art" ? "art de combat (élan coché dans la prévision)" : "à activer dans la prévision") : label[t.type] ?? t.type;
  const section = (names) => names.filter(c => byClass[c]).map(c => `<h3>${esc(c)}</h3>${table(["Trait", "Prix", "Effet", "Application"],
    byClass[c].map(t => [`<b>${esc(t.nom)}</b>`, priceOf(t, c) ? `${priceOf(t, c)} PM` : "par défaut", esc(t.effet), apply(t)]))}`).join("");
  const sections = section(Object.keys(CLASSES));
  const advSections = section(Object.keys(ADVANCED_CLASSES));
  const slots = [1, 10, 20, 30, 40].map(l => `${traitSlots(l)} au niveau ${l}`).join(", ");
  return `
<p>Les traits sont les talents de ton unité. Chaque classe a ses traits ; on les <b>débloque</b> en dépensant des PM, puis on les <b>équipe</b> dans un emplacement.</p>
${ul([
    `<b>Emplacements</b> : ${slots}. On ne peut pas équiper deux fois le même trait.`,
    "<b>Débloquer</b> : le prix en PM est retiré quand le trait arrive sur la fiche (glisse-le depuis l'objet Classe ou le catalogue). Le retirer rembourse ses PM.",
    "Un trait débloqué reste acquis même après un changement de classe.",
    `<b>Requis</b> : le trait demande un autre trait. Si l'unité ne l'a pas, elle peut quand même l'acheter en payant <b>+${TRAIT_REQUIRED_SURCHARGE} PM</b>.`,
    "<b>Remplace</b> : le trait remplace un autre trait sur la fiche (sans remboursement). Si l'unité ne l'a pas, elle paie aussi <b>le prix du trait remplacé</b>.",
    "Les surcoûts se cumulent : on remonte la chaîne des traits manquants (Requis et Remplace, dans l'ordre) pour connaître le prix réel. Les autres conditions (rang de soutien, niveau, classe) restent obligatoires.",
    "<b>Application</b> : « auto » = le système l'applique tout seul ; « art de combat » = à choisir dans la prévision ; « menu d'action » = capacité spéciale qui compte comme l'action ; « à activer » = case à cocher dans la prévision ; « à annoncer » = tu le signales au MJ au bon moment."
  ])}
<h2>Arts de combat</h2>
<p>Un art de combat est une attaque spéciale liée à un type d'arme. Il se choisit dans la prévision, au moment d'attaquer.</p>
${ul([
    "Il ne s'utilise que quand l'unité <b>initie</b> le combat, jamais en riposte.",
    "Il ne porte que sur la <b>première attaque</b> : si l'unité double, le deuxième coup est une attaque normale. Son bonus d'Esquive vaut contre la riposte qui suit ce premier coup.",
    `Le coup consomme <b>${ART_DUR_COST} de durabilité</b> au total (pas ${ART_DUR_COST} + 1).`,
    "« À 2-3 cases » : distance à laquelle l'art s'utilise. Un gain de portée est écrit dans l'effet (« +1 portée »).",
    "Un art « efficace contre » triple la Puissance de l'arme contre ces cibles, comme une arme efficace."
  ])}
<h2>Début et fin de phase</h2>
${ul([
    `<b>Garde ferme</b> : à la fin de sa phase, si le Soldat est resté sur sa case de départ, +${TRAIT_RULES.gardeFerme.def} Déf jusqu'au début de sa prochaine phase (et pendant sa phase tant qu'il ne bouge pas).`,
    `<b>Lecture</b> : à la fin de sa phase, si l'unité n'a pas agi, +${TRAIT_RULES.lecture.mag} Mag pendant sa prochaine phase.`,
    `<b>Bénédiction</b>, <b>Sermon</b>, <b>Méditation</b> : soins au début de la phase de l'unité (${TRAIT_RULES.benediction.pv}, ${TRAIT_RULES.sermon.pv} et ${TRAIT_RULES.meditation.pv} PV).`,
    "Ces effets passent au bouton <b>Fin de phase</b> du MJ."
  ])}
<h2>Les jetons</h2>
<p>Des traits par défaut remplissent des jetons (maximum <b>${TOKEN_MAX}</b> chacun, 15 jetons Esprit avec Âme liée), dépensés par d'autres traits de la même famille. Ils sont affichés sur la fiche et sur le jeton, et reviennent à zéro à chaque nouveau chapitre (Carapace et Vent arrière : 3 jetons au départ).</p>
${table(["Jeton", "Classe", "Se gagne"], [
    ["Bouclier", "Soldat (et ses promotions)", "+1 par coup reçu"],
    ["Ailé", "Coursier, Chevalier Pégase (Vent arrière)", "+1 par coup esquivé"],
    ["Esprit", "Shaman (et ses promotions)", "+1 par attaque magique qui inflige des dégâts"],
    ["Fureur", "Berserker (Frénésie)", `+1 par coup porté ou reçu ; −${TRAIT_RULES.frenesie.perte} à la fin de chacune de ses phases ; Folie à ${TRAIT_RULES.frenesie.folie}, sain à ${TRAIT_RULES.frenesie.sain} ou moins (Restauration retire la Folie et ramène à ${TRAIT_RULES.frenesie.sain})`]
  ])}
<h2>Traits des classes de base</h2>
${sections}
${pageSpectre()}
<h2>Traits des classes avancées</h2>
<p>Un trait de classe avancée s'achète une fois la promotion faite. Un trait partagé peut avoir un prix différent selon la classe (Vision nocturne : 2 PM pour le Voleur, 4 PM pour le Monteur de hibou ; Canto inférieur est offert à l'Écuyer et au Coursier, Canto aux classes montées et volantes, qui remplace Canto inférieur ; les élites auront Canto supérieur, 3 cases). Les durées « jusqu'au début de la prochaine phase de l'unité » comptent la phase de l'unité qui a le trait.</p>
${ul([
    "<b>Ralliements</b> et <b>Rugissement</b> (menu d'action) : touchent les unités à 2 cases ou moins et comptent comme l'action. Famille des Ralliements : Précision ou Esquive +10 (4 PM), Critique +10 (6 PM), Force ou Magie +2 (4 PM), Défense ou Résistance +3 (4 PM).",
    "<b>Canto</b> : après une action, l'unité peut encore se déplacer de 1 case (Canto inférieur), 2 cases (Canto) ou 3 cases (Canto supérieur), dans la limite de son Mouvement restant. Le joueur déplace le jeton à la main.",
    "<b>Bouclier en avant</b> : si la case derrière la cible est libre, la cible recule et l'unité avance à sa place ; sinon personne ne bouge et la cible subit 5 dégâts, sans tomber sous 1 PV.",
    "<b>Prémonition</b> : après un KO, 1d100 ≤ Tech double l'EXP gagnée pour ce combat.",
    "<b>Piétinement</b> et <b>Piqué brutal</b> : la case « a utilisé au moins 4 de Mouvement » de la prévision est cochée d'office si le jeton est à 4 cases ou plus de sa case de départ ; décoche-la ou coche-la selon le vrai trajet.",
    "<b>Pavois</b>, <b>Muscles d'acier</b>, <b>Cœur pur</b>, <b>Létalité</b>, <b>Sol</b> : jets de d100 faits par le système à chaque coup, affichés dans le journal du combat.",
    "<b>Miraculé</b> : case à cocher dans la fenêtre du sceptre, à 1 case, avec un sceptre de soin.",
    "<b>Combat en intérieur</b> : forts, trônes, portes et Régions dont le nom contient « intérieur », « salle » ou « couloir » (terrain Intérieur)."
  ])}
${advSections}
<h2>Traits communs</h2>
<p>Toutes les classes peuvent les débloquer.</p>
${table(["Trait", "Prix", "Condition", "Effet"], TRAITS.filter(t => !t.classes).map(t => [`<b>${esc(t.nom)}</b>`, `${t.prix} PM`,
    [t.soutien ? `un soutien de rang ${t.soutien}` : "", t.requis ? `Requis : ${esc(t.requis)}` : "", t.remplace ? `Remplace : ${esc(t.remplace)}` : ""].filter(Boolean).join(" · ") || "—", esc(t.effet)]))}`;
}

function pageWounds() {
  const malus = Object.entries(WOUND_MALUS).map(([p, m]) => [p === "1" ? "Base" : p === "2" ? "Avancée" : "Élite", `−${m}`]);
  return `
<p>Il n'y a pas de mort immédiate : une unité de l'armée qui tombe à 0 PV est <b>blessée</b>.</p>
${ul([
    "Elle reçoit <b>1 blessure</b> et <b>quitte la carte</b> pour le reste du chapitre.",
    `Chaque blessure donne un <b>malus à toutes les stats</b> (sauf les PV), selon le palier de la classe actuelle.`,
    `Un <b>personnage principal</b> supporte <b>${WOUND_LIMIT.principal} blessures</b>, un <b>personnage secondaire</b> <b>${WOUND_LIMIT.secondaire}</b>. La blessure suivante est une <b>mort définitive</b>.`,
    "Les ennemis vaincus sont simplement retirés de la carte."
  ])}
${table(["Palier de la classe", "Malus par blessure"], malus)}
<p>Exemple : un personnage secondaire de classe de base avec 2 blessures a −6 en For, Mag, Déf, Rés, Tech et Vit. Une troisième chute serait fatale.</p>
${note("Les blessures se lisent dans l'en-tête de la fiche avec leur malus. Le MJ décide comment elles se soignent entre les chapitres.")}`;
}

function pageExp() {
  const ranges = [["1 à 9", 1], ["10 à 19", 10], ["20 à 29", 20], ["30 et plus", 30]].map(([l, a]) => [l, masteryReference(a)]);
  const dice = [["1 à 9", 1], ["10 à 19", 10], ["20 à 30", 20], ["31 et plus", 31]].map(([l, a]) => [l, `${maxDicePerStat(a)}d6`]);
  return `
<h2>Gagner de l'EXP</h2>
<p>L'<b>écart</b> est le niveau de l'adversaire moins le niveau de ton unité.</p>
${table(["Source", "EXP"], [
    ["Combat (ton unité reste debout)", "10 + écart (entre 1 et 20)"],
    ["Combat avec un kill", "20 + 2 × écart (entre 5 et 40)"],
    ["Sceptre", "15 + écart avec le niveau moyen des ennemis (entre 5 et 25)"],
    ["Action : parler, coffre, porte, village", `+${EXP_RULES.action}`],
    ["Objectif secondaire (unités qui y ont contribué)", `+${EXP_RULES.secondary}`],
    ["Belle action (au choix du MJ)", "+10 à +30"],
    ["Fin de carte (chaque unité déployée)", `+${EXP_RULES.endOfMap}`]
  ])}
<p>L'EXP de combat compte en phase joueur comme en phase ennemie : se défendre rapporte aussi.</p>
<h2>Le pool d'EXP</h2>
<p>Réussir l'objectif principal verse <b>${EXP_RULES.poolPerUnit} × la taille de l'armée</b> dans le pool d'EXP du convoi. Entre deux chapitres, l'équipe le dépense pour les unités de son choix. Le prix d'1 EXP dépend de l'écart entre le niveau de l'unité et le niveau moyen de l'armée :</p>
${table(["Niveau de l'unité", "Prix d'1 EXP"], [["Sous la moyenne", "1"], ["Moyenne à +1", "2"], ["+2 à +3", "4"], ["+4 à +5", "8"], ["+6 et plus", "16"]])}
<p>C'est un bon moyen de remettre à niveau une unité en retard.</p>
<h2>Monter de niveau</h2>
<p><b>100 EXP font un niveau</b> (niveau maximum ${MAX_LEVEL}). Un bouton <b>Monter de niveau</b> apparaît alors dans le chat.</p>
<ol>
<li>Chaque stat lance sa réserve de d6.</li>
<li>Chaque <b>6</b> fait gagner <b>+1</b> dans la stat (<b>+2</b> pour les PV).</li>
<li>Tu gagnes des <b>PM de malchance</b> : la référence de ta tranche de niveau moins le nombre de 6 obtenus (minimum 0). Moins tu as de chance aux dés, plus tu gagnes de PM.</li>
<li>Tous les <b>5 niveaux</b> (5, 10, 15…), tu gagnes <b>+5 PM</b> de palier.</li>
</ol>
${table(["Niveau avant la montée", "Référence de PM"], ranges)}
<p>Exemple : au niveau 4, tu obtiens un seul 6 : tu gagnes 2 − 1 = 1 PM. En passant au niveau 5, tu gagnes en plus les 5 PM de palier.</p>
<h2>Limite de dés par stat</h2>
<p>Une stat ne peut pas avoir plus de dés que la limite de ton niveau actuel :</p>
${table(["Niveau", "Dés max par stat"], dice)}
<h2>Dépenser ses PM</h2>
${table(["Achat", "Prix"], [
    ["Débloquer un trait", "Son prix (2 à 8 PM)"],
    ["Un dé de stat", "3 PM (dans la limite de dés par stat)"],
    ["Un rang d'arme", `C ${WEAPON_RANK_COST.C} PM, B ${WEAPON_RANK_COST.B} PM, A ${WEAPON_RANK_COST.A} PM, dans l'ordre et dans les types d'arme de tes classes`]
  ])}`;
}

function pageSupports() {
  const fmt = (v) => String(v).replace(".", ",");
  const ceil = (v) => Math.ceil(v - 1e-9);
  const lines = Object.values(SUPPORT_LINES).map(l => [`<b>${esc(l.label)}</b>`,
    l.stats.length > 1 ? `+${l.par} Déf et +${l.par} Rés` : `+${l.par} ${l.court}`]);
  const grid = Object.values(SUPPORT_LINES).filter((l, i, all) => all.findIndex(x => x.par === l.par) === i).flatMap(l =>
    [1, 2, 3].map(n => [`${l.par === 3 ? "Esq / Préc / Crit" : "Puissance ou Protection"}, ${n} point${n > 1 ? "s" : ""}`,
      ...SUPPORT_RANKS.map(r => `+${ceil(n * l.par * SUPPORT_MULTIPLIERS[r])}`)]));
  const caps = [...SUPPORT_CAPS].reverse().map(c => [c.trait ? `<b>${esc(c.trait)}</b>` : "De base", `+${c.taux}`, `+${c.stat}`]);
  const t = SUPPORT_THRESHOLDS;
  return `
<p>Deux unités liées par un soutien se renforcent quand elles combattent côte à côte. Chaque unité offre <b>le même bonus à tous ses partenaires</b> : c'est son <b>profil de soutien</b>, multiplié par le rang de la relation. Une unité reçoit le bonus de <b>tous</b> ses partenaires proches, dans la limite de son plafond.</p>
<h2>Relations et rangs</h2>
${ul([
    "Le MJ définit qui peut se lier avec qui. Une relation commence « possible » (pas encore de bonus).",
    `Rangs : ${SUPPORT_RANKS.map(r => `<b>${r}</b> (×${fmt(SUPPORT_MULTIPLIERS[r])})`).join(", ")}.`,
    "Le MJ décide en début de campagne si le rang <b>S</b> est unique (un seul partenaire S par unité).",
    "Le rang <b>A</b> permet le Magister d'équivalence (passer dans la classe du partenaire)."
  ])}
<h2>La jauge de soutien</h2>
<p>Chaque relation a sa jauge, visible dans l'onglet Soutiens des deux fiches. Elle se remplit ainsi :</p>
${table(["Source", "Points"], [
    [`Combat (en attaque ou en défense) ou sceptre, avec un allié lié à ${SUPPORT_RANGE} cases ou moins`, `+${SUPPORT_GAINS.action} avec chacun`],
    ["Fin de chapitre, si les deux unités étaient déployées", `+${SUPPORT_GAINS.chapter}`]
  ])}
<p>Échanger, parler, utiliser le convoi ou attendre ne rapporte pas de points. Tout est compté par Foundry.</p>
${table(["Rang visé", "C", "B", "A", "S"], [["Points de la jauge", t.C, t.B, t.A, t.S], ["Total cumulé", t.C, t.C + t.B, t.C + t.B + t.A, t.C + t.B + t.A + t.S]])}
${ul([
    "La jauge se <b>vide à chaque rang</b> ; le surplus est reporté.",
    "On monte d'<b>au plus un rang par chapitre</b>, au camp, en fin de chapitre. Chaque rang gagné donne lieu à une <b>conversation</b>.",
    "Le MJ peut <b>bloquer la progression</b> d'une relation (🔒) pour des raisons d'histoire.",
    "Les seuils se règlent dans les paramètres du système (« Seuils des jauges de soutien »)."
  ])}
<h2>Profil de soutien</h2>
<p>À la création, tu répartis <b>${SUPPORT_PROFILE_POINTS} points</b> dans les lignes de l'onglet Soutiens, <b>${SUPPORT_LINE_MAX} au plus par ligne</b>, puis tu valides le profil. Il ne change plus ensuite (seul le MJ peut le remettre à zéro) : la progression vient des rangs et des traits.</p>
${table(["Ligne", "Bonus d'un point au rang C"], lines)}
<p>Bonus offert par <b>un partenaire</b>, selon les points de la ligne et le rang :</p>
${table(["Ligne", ...SUPPORT_RANKS], grid)}
<p>Exemple : un Soldat avec 2 points d'Esquive et 1 de Protection offre +6 Esq et +1 Déf/Rés au rang C, et +12 Esq et +2 Déf/Rés au rang A.</p>
<h2>En combat</h2>
${ul([
    `Chaque unité reçoit le bonus de <b>tous ses partenaires</b> à <b>${SUPPORT_RANGE} cases ou moins</b> (debout, relation de rang C ou plus), en attaque comme en défense.`,
    "On additionne les bonus exacts de tous les partenaires, puis on <b>arrondit le total au supérieur</b>.",
    "Le total est ensuite <b>plafonné</b> selon les traits de l'unité qui reçoit :"
  ])}
${table(["Plafond", "Esq, Préc, Crit", "Atq, Déf, Rés"], caps)}
${ul([
    "Le bonus s'affiche sous le terrain (🤝) dans la prévision et s'ajoute aux chiffres du combat.",
    "Les ennemis n'ont pas de soutiens, sauf ceux pour qui le MJ coche « Soutiens actifs »."
  ])}`;
}

function pageConvoy() {
  return `
<h2>Le convoi</h2>
${ul([
    "Le convoi est l'inventaire commun de l'armée : or, objets en réserve, renommée et compteurs de l'équipe.",
    "Depuis l'inventaire d'une unité, 📦 envoie un objet au convoi ; depuis le convoi, 🎁 donne un objet à l'unité sélectionnée.",
    "Sur la carte, une unité accède au convoi par l'entrée <b>Convoi</b> de son menu d'action.",
    "Le pool d'EXP de l'objectif principal est gardé au convoi."
  ])}
<h2>Or</h2>
${ul([
    "L'or du butin et des primes arrive directement au convoi.",
    "Il sert à acheter armes et objets chez les marchands (prix dans le catalogue).",
    "Trait <b>Prime</b> (Mercenaire) : +25 or par ennemi tué. Trait <b>Larcin</b> (Voleur) : vole 10 or × l'écart de Vitesse."
  ])}
<h2>Butin</h2>
${ul([
    "Certains ennemis portent un objet qu'ils lâchent à leur mort. Quand ils tombent, un message <b>Loot</b> apparaît dans le chat.",
    "Coffres, villages et récompenses arrivent de la même façon.",
    "Le premier joueur qui clique sur <b>Récupérer</b> donne le butin à l'unité qu'il a sélectionnée. Les armes arrivent non équipées."
  ])}`;
}

/** 0.17.0 : règles du Spectre (trait du Shaman). */
function pageSpectre() {
  const R = TRAIT_RULES.spectre;
  const st = spectreStats(10, 6);
  const tr = TRAITS.find(t => t.nom === R.art);
  return `
<h3>Invocation : le Spectre du Shaman</h3>
${ul([
    `<b>Invoquer</b> (menu d'action, compte comme l'action) : le Shaman dépense <b>${R.jetons} jetons Esprit</b> et choisit une case adjacente libre. Il peut en invoquer autant qu'il veut, tant qu'il a les jetons.`,
    "<b>Contrôle</b> : le Spectre joue dans le camp du Shaman, avec le même joueur. Il agit à partir de la phase suivante.",
    `<b>Stats</b>, fixées à l'invocation d'après la Magie et la Résistance du Shaman (moitiés arrondies à l'inférieur) : PV 10 + Mag, For 6 + Mag/2, Mag 6 + Mag/2, Déf 3 + Rés/2, Rés 7 + Rés/2, Tech 5 + Mag/2, Vit 5 + Mag/2. Mvt ${R.mvt}, <b>Volant</b>. Exemple, Shaman à 10 Mag et 6 Rés : PV ${st.pv}, For ${st.for}, Mag ${st.mag}, Déf ${st.def}, Rés ${st.res}, Tech ${st.tech}, Vit ${st.vit}.`,
    `<b>Arme</b> : ${esc(R.arme)} (Griffe, physique, rang ${R.rang}), 4 Pui, 80 Préc, 5 Crit, 1 Poids, durabilité infinie. Il ne peut rien porter d'autre.`,
    `<b>${esc(R.art)}</b> : ${esc(tr?.effet ?? "")}. Les PV sont payés au début du combat ; il faut en avoir plus de ${tr?.art?.coutPV ?? 5}.`,
    "<b>Fin</b> : le Spectre ne gagne pas d'EXP et ne reçoit pas de blessure. Il disparaît s'il tombe, quand son Shaman tombe (tous ses Spectres avec lui) et à la fin de la bataille (Fin de carte ou Nouveau chapitre)."
  ])}`;
}

function pageCatalog() {
  const crit = (c) => (c === null ? `−${BRONZE_CRIT_MALUS}` : c);
  const byType = (type) => WEAPONS.filter(w => w.type === type).map(w => [`<b>${esc(w.nom)}</b>`, w.rang, w.pui, w.prec, crit(w.crit), w.poids, range(w.porMin, w.porMax), w.special === "infinie" ? "∞" : w.dur, w.prix || "—", esc(w.effet || "")]);
  const head = ["Arme", "Rang", "Pui", "Préc", "Crit", "Poids", "Portée", "Dur", "Prix", "Effet"];
  const atk = (t, v) => (t.special === "dome" ? "—" : v);
  const tomes = (school) => TOMES.filter(t => t.type === school).map(t => [`<b>${esc(t.nom)}</b>`, t.rang, atk(t, t.pui), atk(t, t.prec), atk(t, t.crit), t.poids, range(t.porMin, t.porMax), t.dur, t.prix || "—", esc(t.effet || "")]);
  return `
<p>Le catalogue complet est aussi dans le compendium <b>FE – Armes</b>. « — » au prix : arme qui ne s'achète pas.</p>
<h2>Épées</h2>${table(head, byType("epee"))}
<h2>Lances</h2>${table(head, byType("lance"))}
<h2>Haches</h2>${table(head, byType("hache"))}
<h2>Arcs</h2>${table(head, byType("arc"))}
<p>Les balistes sont des engins posés sur la carte par le MJ.</p>
<h2>Griffes (invocations)</h2>${table(head, byType("griffe"))}
<h2>Tomes d'Anima</h2>${table(head, tomes("anima"))}
<h2>Tomes de Lumière</h2>${table(head, tomes("lumiere"))}
<h2>Tomes de Ténèbres</h2>${table(head, tomes("tenebres"))}
<p>Les sceptres et les objets sont détaillés dans <i>Sceptres et objets</i>.</p>`;
}

function pageFoundry() {
  return `
<h2>Raccourcis</h2>
${table(["Touche", "Effet"], [
    ["<b>Alt+A</b>", "Menu d'action de l'unité sélectionnée."],
    ["<b>T</b>", "Cibler l'unité survolée (pour attaquer, ou consulter la fiche d'un ennemi)."],
    ["<b>Alt+R</b>", "Afficher ou effacer la zone de déplacement et de portée de l'unité survolée (ennemis compris)."],
    ["<b>Alt+F</b>", "Filtre de terrain : colore les cases selon leur terrain, pour toi seulement."],
    ["<b>Alt+D</b>", "Zone de danger : colore en violet les cases que les ennemis peuvent attaquer ce tour, pour toi seulement."],
    ["<b>Alt+T</b>", "Terrain et coût de la case survolée."],
    ["<b>Alt+U</b>", "Afficher ou masquer le panneau de l'unité sélectionnée."],
    ["<b>Alt+B</b>", "Cadre de bataille dans une fenêtre flottante (liste des unités, objectif, tour)."]
  ])}
<h2>Macros utiles aux joueurs</h2>
${table(["Macro", "Usage"], [
    ["FE – Attaquer", "Sélectionne ton unité, cible l'adversaire (T), lance : prévision puis combat."],
    ["FE – Utiliser un sceptre", "Soin, Recouvrement ou Silence sur l'unité ciblée."],
    ["FE – Montée de niveau", "Lance les réserves de d6 de l'unité sélectionnée (aussi via le bouton du chat)."],
    ["FE – Acheter un dé de stat", "3 PM le dé."],
    ["FE – Acheter un rang d'arme", `C ${WEAPON_RANK_COST.C} PM, B ${WEAPON_RANK_COST.B} PM, A ${WEAPON_RANK_COST.A} PM.`],
    ["FE – Soutiens", "Voir les soutiens de l'unité sélectionnée."],
    ["FE – Classe et promotion", "Choisir sa classe de départ ou se promouvoir."],
    ["FE – Pool d'EXP", "Dépenser le pool d'EXP du convoi."],
    ["FE – Convoi", "Ouvrir le convoi."],
    ["FE – Règles du jeu", "Ouvrir ce journal."]
  ])}
<h2>La fiche d'unité</h2>
${table(["Onglet", "Contenu"], [
    ["Combat", "Stats de combat avec l'arme équipée, jetons, inventaire (☆ équiper, ▶ utiliser, 📦 envoyer au convoi)."],
    ["Stats", "Reste à attribuer, stats (Base, Classe, Niveau, Total, En combat), dés, rangs d'arme."],
    ["Traits", "Emplacements et traits (☆ pour équiper)."],
    ["Soutiens", "Profil de soutien (ce que tu offres, par rang), plafond de ce que tu reçois, relations et jauges."],
    ["Profil", "Type d'unité, classes, déplacement, mots-clés, notes."]
  ])}`;
}

/** Pages du journal, dans l'ordre : [{ name, html }]. */
export function rulesPages() {
  return [
    ["Introduction", pageIntro()],
    ["Créer son unité", pageCreation()],
    ["Les stats", pageStats()],
    ["Classes et promotions", pageClasses()],
    ["Armes et rangs", pageWeapons()],
    ["Triangle des armes", pageTriangle()],
    ["Le combat", pageCombat()],
    ["Sceptres et objets", pageStaves()],
    ["États et durées", pageStates()],
    ["Terrain et déplacement", pageTerrain()],
    ["Tour de jeu", pageTurn()],
    ["Traits", pageTraits()],
    ["Blessures et mort", pageWounds()],
    ["Expérience et niveaux", pageExp()],
    ["Soutiens", pageSupports()],
    ["Convoi, or et butin", pageConvoy()],
    ["Catalogue des armes", pageCatalog()],
    ["Aide-mémoire Foundry", pageFoundry()]
  ].map(([name, html]) => ({ name, html: html.trim() }));
}

/** Données Foundry du journal (JournalEntry avec une page texte par chapitre), lisible par tous. */
export function rulesJournalData({ moduleId = "fe-tactique", version = "", observer = 2 } = {}) {
  return {
    name: RULES_JOURNAL_NAME,
    ownership: { default: observer },
    flags: { [moduleId]: { rules: true, version } },
    pages: rulesPages().map((p, i) => ({
      name: p.name, type: "text", sort: (i + 1) * 100,
      title: { show: true, level: 1 },
      text: { content: p.html, format: 1 },
      ownership: { default: -1 },
      flags: { [moduleId]: { rules: true } }
    }))
  };
}
