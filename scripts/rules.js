/**
 * FE Tactique – journal des règles.
 * Règles du jeu écrites pour les joueurs, une page par chapitre. Les tableaux chiffrés (classes, armes, terrain,
 * traits, soutiens, progression, intermède, forge) sont générés depuis config.js, camp-rules.js et forge-rules.js :
 * le journal suit les valeurs du moteur. L'utilisation de Foundry par le MJ est décrite dans GUIDE.md.
 * Pur : aucune dépendance à Foundry, testable hors Foundry.
 */
import { STEP_CRANS, nextSize } from "./dice.js";
import {
  RANKS, RANK_BONUS, WEAPON_TYPES, TRIANGLE_BY_RANK, DOUBLE_THRESHOLD, STAT_CAP, BRONZE_CRIT_MALUS, POISON,
  WEAPONS, TOMES, STAVES, OBJECTS, CLASSES, ADVANCED_CLASSES, ELITE_CLASSES, ELEMENTAIRES, BOSS_IMMUNITIES, WEAPON_RANK_COST, KEYWORDS, PROMOTION, TRAITS, COMBAT_ACTIVATIONS, ART_DUR_COST, TRAIT_RULES, TERRAINS, PROFILES, MOVE_COSTS, profileFromKeywords,
  MAX_LEVEL, FREE_POINTS, FREE_CRANS, FREE_D10, CRAN_COST, PROMOTION_HP, SUPPORT_RANKS, SUPPORT_LINES, SUPPORT_MULTIPLIERS, SUPPORT_PROFILE_POINTS, SUPPORT_LINE_MAX, SUPPORT_RANGE,
  SUPPORT_THRESHOLDS, SUPPORT_GAINS, SUPPORT_CAPS, TRAIT_REQUIRED_SURCHARGE,
  masteryReference, traitSlots, WOUND_MALUS, WOUND_LIMIT, LORD_BONUS, TOKEN_MAX, spectreStats, traitSaleFee
} from "./config.js";
import { EXP_RULES } from "./experience.js";
import {
  CAMP_ACTIONS, CARE, CHAR_OF_TYPE, DEGREES, FOODS, LEVELS, MATERIALS, MEAL_MOTIVATION, MEAL_PRICE, MEAL_SUPPORT, MOTIVATION_MAX, PAIR_SUPPORT, PLACES, STUDY, TASTES
} from "./camp-rules.js";
import { BROKEN, FORGE_MATERIALS, FORGE_MAX, forgeText, workCost } from "./forge-rules.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const signed = (v) => (v > 0 ? `+${v}` : v < 0 ? `−${-v}` : "0");
const table = (head, rows) => `<table><thead><tr>${head.map(h => `<th>${h}</th>`).join("")}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
const ul = (items) => `<ul>${items.map(i => `<li>${i}</li>`).join("")}</ul>`;
const ol = (items) => `<ol>${items.map(i => `<li>${i}</li>`).join("")}</ol>`;
const note = (html) => `<blockquote>${html}</blockquote>`;
const STAT_SHORT = { pv: "PV", for: "For", mag: "Mag", def: "Déf", res: "Rés", tech: "Tech", vit: "Vit" };
const STAT_KEYS = Object.keys(STAT_SHORT);
const PROFILE_OF = { pied: "À pied", lourd: "Lourd", monte: "Monté", montelourd: "Monté lourd", volant: "Volant" };
const range = (a, b) => (a === b ? `${a}` : `${a}-${b}`);
const rankPrices = ["C", "B", "A", "S"].map(r => `<b>${r}</b> ${WEAPON_RANK_COST[r]} PM`).join(", ");

/** Nom du journal et du compendium. */
export const RULES_JOURNAL_NAME = "FE – Règles du jeu";
export const RULES_PACK_LABEL = "FE – Règles";

/* ------------------------------------------------------------------ */
/*  Pages                                                              */
/* ------------------------------------------------------------------ */

function pageIntro() {
  return `
<p><b>FE Tactique</b> est un jeu de rôle tactique dans l'esprit de Fire Emblem. Chaque joueur dirige une ou plusieurs unités d'une même armée, qui se bat sur une carte quadrillée, monte en niveau, change de classe et noue des liens.</p>
<p>Foundry fait presque tous les calculs. Ces règles t'expliquent ce qui se passe et t'aident à choisir.</p>
<h2>Une partie en bref</h2>
${ol([
    "<b>La bataille</b> : l'armée et les ennemis jouent chacun leur phase, jusqu'à l'objectif du chapitre.",
    "<b>La fin de carte</b> : les unités gagnent de l'EXP et leurs soutiens progressent.",
    "<b>L'intermède</b> : l'armée s'entraîne, explore, mange, se soigne, achète et répare son équipement."
  ])}
<h2>Les dés</h2>
${ul([
    "<b>Toucher</b> : <b>2d100</b>, dont on prend la moyenne arrondie à l'inférieur. Le coup touche si elle est inférieure ou égale au taux de toucher. Un taux élevé est donc plus sûr qu'il n'en a l'air, et un taux faible moins fiable. À 100 % le coup touche toujours, à 0 % jamais.",
    "<b>Critique</b> : <b>1d100</b> inférieur ou égal au taux de critique, si le coup touche.",
    "<b>Montée de niveau</b> : des dés par stat, du <b>d10</b> au <b>d4</b>. Un dé réussit sur sa plus haute face et donne <b>+1</b>, PV compris."
  ])}
<h2>Vocabulaire</h2>
${table(["Terme", "Sens"], [
    ["Unité", "Un personnage sur la carte : le tien, un allié ou un ennemi."],
    ["Phase, tour", "Pendant une phase, un camp joue toutes ses unités. Un tour comprend une phase de chaque camp."],
    ["Case", "Les distances se comptent en cases, sans diagonale."],
    ["EXP", "Expérience. 100 EXP font un niveau."],
    ["PM", "Points de maîtrise. Ils achètent des traits, de meilleurs dés de stat et des rangs d'arme."],
    ["Cran", "Ce qui réduit un dé de stat à la taille suivante : d10, d8, d6, d4. Plus le dé est petit, plus il réussit souvent."],
    ["Prévision", "La fenêtre qui montre les chiffres d'un combat avant de le lancer."],
    ["Convoi", "L'inventaire commun de l'armée, avec son or."]
  ])}
${note("Sauf mention contraire, les divisions sont arrondies à l'inférieur.")}`;
}

function pageCreation() {
  return `
<p>Une unité commence au <b>niveau 1</b>, avec 0 EXP et <b>5 PM</b>.</p>
${ol([
    "<b>Choisis une classe de base.</b> Elle modifie les stats de départ, qui sont de <b>20 PV</b> et de <b>5</b> partout ailleurs (voir <i>Classes et promotions</i>).",
    `<b>Répartis ${FREE_POINTS} points libres.</b> Un point donne +1 dans une stat, ou +2 PV.`,
    `<b>Améliore tes dés de stat.</b> Chaque stat a 1d10 et ta classe ajoute 2d10. Ajoute ensuite <b>${FREE_D10}d10 libre</b> dans la stat de ton choix, même une stat de ta classe. Place enfin <b>${FREE_CRANS} crans</b> pour réduire tes dés : d10 → d8 coûte ${STEP_CRANS[10]} cran, d8 → d6 ${STEP_CRANS[8]} crans, d6 → d4 ${STEP_CRANS[6]} crans. Le MJ peut régler ces nombres.`,
    "<b>Reçois ton équipement.</b> Ta classe donne une arme de départ, le rang D dans ses types d'arme et, pour certaines, un trait par défaut gratuit.",
    "<b>Dépense tes 5 PM</b> si tu le souhaites, en traits ou en crans.",
    `<b>Remplis ton profil de soutien.</b> Répartis ${SUPPORT_PROFILE_POINTS} points, ${SUPPORT_LINE_MAX} au plus par ligne, puis valide-le : il est définitif (voir <i>Soutiens</i>).`,
    "<b>Choisis tes goûts</b> dans l'onglet Bio. Ils comptent pour les repas (voir <i>Intermède</i>)."
  ])}
<h2>Type d'unité</h2>
${table(["Type", "Effet"], [
    ["Principal", `Le héros d'un joueur. <b>+${LORD_BONUS.pv} PV max</b>, <b>${LORD_BONUS.crans} crans de plus</b>, supporte ${WOUND_LIMIT.principal} blessures.`],
    ["Secondaire", `Une autre unité de l'armée. Supporte ${WOUND_LIMIT.secondaire} blessures.`],
    ["Neutre", "Une unité hors de l'armée : villageois, renfort allié."],
    ["Ennemi", "Un adversaire, joué par le MJ."]
  ])}
${note("Le bloc <b>Reste à attribuer</b> de la fiche compte ce qu'il te reste à placer et signale les erreurs.")}`;
}

function pageStats() {
  return `
${table(["Stat", "Rôle"], [
    ["PV", "Points de vie. À 0, l'unité tombe."],
    ["Force (For)", "Attaque avec une épée, une lance, une hache ou un arc."],
    ["Magie (Mag)", "Attaque avec un tome et puissance des soins."],
    ["Défense (Déf)", "Réduit les dégâts physiques."],
    ["Résistance (Rés)", "Réduit les dégâts magiques."],
    ["Technique (Tech)", "Précision et critique."],
    ["Vitesse (Vit)", "Esquive, double attaque et protection contre les critiques."],
    ["Mouvement (Mvt)", "Points de déplacement par phase, fixés par la classe."]
  ])}
<h2>Stats de combat</h2>
<p>Elles dépendent de l'arme équipée et du <b>rang</b> de l'unité dans ce type d'arme (voir <i>Armes et rangs</i>).</p>
${table(["Stat de combat", "Calcul"], [
    ["Attaque (Atq)", `For (ou Mag) + Puissance de l'arme + bonus de rang`],
    ["Précision (Préc)", `Précision de l'arme + 2 × Tech + bonus de rang`],
    ["Critique (Crit)", `Critique de l'arme + Tech / 2 + bonus de rang`],
    ["Vitesse d'attaque (Vit. att)", "Vit − Poids de l'arme"],
    ["Esquive (Esq)", "2 × Vitesse d'attaque + bonus du terrain"],
    ["Esquive critique (Esq. crit)", "Vit / 4"]
  ])}
<h2>Face à un adversaire</h2>
${table(["Valeur", "Calcul"], [
    ["Taux de toucher", "Précision − Esquive de la cible"],
    ["Dégâts", "Attaque − Déf de la cible (Rés contre la magie), <b>1 au minimum</b>"],
    ["Taux de critique", "Critique − Esquive critique de la cible"],
    ["Double attaque", `Vitesse d'attaque supérieure d'au moins <b>${DOUBLE_THRESHOLD}</b> à celle de l'adversaire`]
  ])}
<p>Le triangle des armes, le terrain, les traits, les soutiens, les blessures et les effets temporaires modifient ces valeurs. La prévision les prend tous en compte. En combat, une stat compte pour <b>${STAT_CAP}</b> au maximum.</p>`;
}

function pageClasses() {
  const weapons = (c) => c.armes.map(t => WEAPON_TYPES[t]?.label ?? t).join(", ");
  const profile = (c) => PROFILE_OF[profileFromKeywords(c.motsCles ?? [])];
  const dice = (c) => c.des.map(s => STAT_SHORT[s]).join(" + ");
  const base = Object.entries(CLASSES).map(([nom, c]) => [
    `<b>${esc(nom)}</b>`, ...STAT_KEYS.map(k => signed(c[k] - (k === "pv" ? 20 : 5))), c.mvt, profile(c), dice(c), esc(weapons(c)), esc(c.traitDefaut || "—")
  ]);
  const promoted = (all) => Object.entries(all).map(([nom, c]) => [
    `<b>${esc(nom)}</b>`, esc(c.de.join(", ")), ...STAT_KEYS.map(k => signed(c.mods[k])), c.mvt, profile(c), dice(c), esc(weapons(c)), esc(c.traitsDefaut.join(", ") || "—")
  ]);
  return `
<p>Une classe fixe le Mouvement, les armes maniables et les mots-clés. Elle modifie aussi les stats, donne 2d10 dans les stats indiquées et parfois un trait par défaut.</p>
<h2>Classes de base</h2>
<p>Les modificateurs s'ajoutent à 20 PV et à 5 dans les autres stats. Toutes les unités commencent au rang D dans tous les types d'arme, mais ne manient que ceux de leur classe.</p>
${table(["Classe", ...Object.values(STAT_SHORT), "Mvt", "Déplacement", "Dés", "Armes", "Trait par défaut"], base)}
<h2>Classes avancées</h2>
<p>La classe avancée s'ajoute à la classe de base : les modificateurs et les dés des deux se cumulent. Le Mouvement, les armes et les mots-clés deviennent ceux de la classe avancée. Ses traits par défaut sont offerts. Chaque promotion donne aussi <b>+${PROMOTION_HP} PV</b>, déjà comptés dans les tableaux.</p>
${table(["Classe", "Depuis", ...Object.values(STAT_SHORT), "Mvt", "Déplacement", "Dés", "Armes", "Traits par défaut"], promoted(ADVANCED_CLASSES))}
<h2>Classes d'élite</h2>
<p>La classe d'élite s'ajoute aux deux autres, avec les mêmes règles. Une unité garde le choix entre toutes les élites de sa classe avancée.</p>
${table(["Classe", "Depuis", ...Object.values(STAT_SHORT), "Mvt", "Déplacement", "Dés", "Armes", "Traits par défaut"], promoted(ELITE_CLASSES))}
<h2>Changer de classe</h2>
${table(["Changement", "Condition", "Effet"], [
    ["Classe de départ", "Niveau 1", "La classe de base se change librement."],
    ["Promotion en classe avancée", `Niveau ${PROMOTION[2].niveau} et un <b>${PROMOTION[2].objet}</b>`, "La classe avancée s'ajoute à la classe de base."],
    ["Promotion en classe d'élite", `Niveau ${PROMOTION[3].niveau} et un <b>${PROMOTION[3].objet}</b>`, "La classe d'élite s'ajoute aux deux autres."],
    ["Équivalence", "Soutien de rang <b>A</b> ou plus avec un allié de la classe visée et un <b>Magister d'équivalence</b>", "La classe actuelle est remplacée par celle du partenaire, avec ses modificateurs et ses dés."]
  ])}
<p>L'unité garde son niveau, ses stats gagnées, ses dés achetés, ses rangs d'arme et ses traits.</p>
<p><b>Rattrapage des dés</b> : si l'unité est promue plus tard que le niveau requis, les 2d10 de sa nouvelle classe sont lancés une fois pour chaque niveau déjà passé depuis (niveau 14 : 4 lancers pour une classe avancée). Attendre ne fait donc rien perdre. Ce rattrapage ne donne pas de PM.</p>
<h2>Mots-clés</h2>
<p>Les mots-clés décrivent la nature d'une unité. Ils déterminent son déplacement et les armes efficaces contre elle. Ils viennent de sa classe et de sa fiche.</p>
${table(["Mot-clé", "Effet"], KEYWORDS.map(k => [`<b>${esc(k.nom)}</b>`, esc(k.effet)]))}`;
}

function pageWeapons() {
  const types = Object.entries(WEAPON_TYPES).map(([k, t]) => [
    esc(t.label), k === "sceptre" ? "Soins et effets" : t.magic ? "Magique : Mag contre Rés" : "Physique : For contre Déf",
    k === "arc" ? "2, pas au contact" : k === "sceptre" ? "selon le sceptre" : t.magic ? "1-2" : "1"
  ]);
  return `
<h2>Types d'arme</h2>
${table(["Type", "Nature", "Portée habituelle"], types)}
<p>Une unité ne manie que les types d'arme de sa classe. Son arme <b>équipée</b> (☆) sert à attaquer et à riposter.</p>
<h2>Rangs d'arme</h2>
<p>Les rangs vont de D à S. Un rang donne un bonus avec ce type d'arme et renforce le triangle. Une arme ne s'utilise qu'à partir de son rang.</p>
${table(["Rang", "Attaque", "Précision", "Critique", "Prix", "Demande"], RANKS.map(r => [`<b>${r}</b>`, ...["atq", "prec", "crit"].map(k => signed(RANK_BONUS[r][k])), WEAPON_RANK_COST[r] ? `${WEAPON_RANK_COST[r]} PM` : "départ",
    { D: "—", C: "une classe de base", B: "une classe avancée", A: "une classe avancée", S: "une classe d'élite" }[r]]))}
${ul([
    "Tout le monde commence au rang <b>D</b>. Les rangs s'achètent dans l'ordre.",
    "<b>Un rang par chapitre et par type d'arme.</b>",
    "<b>Un seul type d'arme au rang S</b> par unité.",
    "L'entraînement et les traits Discipline réduisent les prix, sauf celui du rang S. Le MJ peut décider autrement."
  ])}
<h2>Lire une arme</h2>
${table(["Valeur", "Effet"], [
    ["Puissance (Pui)", "S'ajoute à l'Attaque."],
    ["Précision (Préc), Critique (Crit)", `S'ajoutent à la Précision et au Critique de l'unité. Une arme de <b>bronze</b> a −${BRONZE_CRIT_MALUS} en Critique.`],
    ["Poids", "Se retire de la Vitesse : une arme lourde réduit l'Esquive et les chances de doubler."],
    ["Portée", "Distance à laquelle l'arme frappe, en cases."],
    ["Durabilité (Dur)", "Baisse de 1 à chaque attaque, même ratée (réglable par le MJ)."],
    ["Efficace contre", "La Puissance de l'arme est <b>triplée</b> contre ce mot-clé."]
  ])}
<h2>Armes brisées</h2>
<p>À 0 de durabilité, une arme est <b>brisée</b>. Elle cesse de frapper pour le reste du combat, puis redevient utilisable avec un malus : Puissance ÷ 2, Précision ${signed(BROKEN.prec)}, Critique ${signed(BROKEN.crit)}, sans art de combat, effet spécial ni bonus de forge. Elle se répare à la <b>forge</b>.</p>
<h2>Armes particulières</h2>
${ul([
    "<b>Dual</b> : l'arme double toujours, en attaque comme en riposte. L'unité ne frappe jamais plus de deux fois.",
    "<b>Brise-lame, Brise-lance, Brise-hache</b> : elles inversent le triangle et doublent son effet. Deux armes de ce genre s'annulent.",
    "<b>Épée-lumière, Épée runique</b> : elles frappent avec la Mag contre la Rés.",
    "<b>Tomes de siège et balistes</b> : leur cible ne peut pas riposter.",
    "<b>Dôme</b> : ce tome n'attaque pas et ne riposte pas. Le MJ pose sur la carte l'obstacle qu'il invoque."
  ])}
<p>Les effets de chaque arme sont dans le <i>Catalogue des armes</i>.</p>`;
}

function pageTriangle() {
  const rows = RANKS.map(r => [r, ...["atq", "prec"].map(k => (TRIANGLE_BY_RANK[r][k] ? `±${TRIANGLE_BY_RANK[r][k]}` : "0"))]);
  return `
<p><b>Rouge bat vert, vert bat bleu, bleu bat rouge.</b></p>
${table(["Couleur", "Arme", "Magie", "Bat", "Craint"], [
    ["<b>Rouge</b>", "Épée", "Lumière", "Vert", "Bleu"],
    ["<b>Vert</b>", "Hache", "Anima", "Bleu", "Rouge"],
    ["<b>Bleu</b>", "Lance", "Ténèbres", "Rouge", "Vert"]
  ])}
<p>Armes et magie partagent le même triangle : une épée a l'avantage sur une hache et sur un tome d'Anima. Les arcs et les sceptres n'en font pas partie.</p>
<h2>Bonus et malus</h2>
<p>L'effet dépend du rang de l'unité <b>avantagée</b>, dans le type d'arme qu'elle utilise. Elle gagne ce bonus et son adversaire subit le même malus.</p>
${table(["Rang de l'unité avantagée", "Attaque", "Précision"], rows)}
<p>Exemple : un Mercenaire (épée, rang D) affronte une Brute (hache). Le Mercenaire a +${TRIANGLE_BY_RANK.D.atq} Attaque et +${TRIANGLE_BY_RANK.D.prec} Précision, la Brute −${TRIANGLE_BY_RANK.D.atq} et −${TRIANGLE_BY_RANK.D.prec}.</p>
<p>La prévision signale l'avantage par ▲ et le désavantage par ▼.</p>`;
}

function pageCombat() {
  return `
<h2>Déroulé</h2>
${ol([
    "Choisis une cible à portée. La <b>prévision</b> affiche les dégâts, les chances de toucher et de critique, et le nombre de coups de chaque camp.",
    "Change d'arme, choisis un art de combat ou active un trait si tu le souhaites, puis valide.",
    "L'attaquant frappe.",
    "Le défenseur <b>riposte</b>, s'il le peut.",
    "Celui qui double frappe une seconde fois."
  ])}
<p>Le combat s'arrête dès qu'une unité tombe à 0 PV. L'attaquant a ensuite terminé son action. Certains traits changent l'ordre des coups.</p>
<h2>Double attaque</h2>
<p>Une unité frappe deux fois si sa <b>Vitesse d'attaque</b> dépasse celle de l'adversaire d'au moins <b>${DOUBLE_THRESHOLD}</b>.</p>
<h2>Riposte</h2>
<p>Le défenseur riposte si l'attaquant est à portée de son arme équipée et s'il peut s'en servir. Une unité ne riposte pas :</p>
${ul([
    "avec un sceptre ou le tome Dôme ;",
    "si elle est endormie, ou sous Silence avec un tome ;",
    "contre un tome de siège ou une baliste."
  ])}
<h2>Dégâts</h2>
${ul([
    "<b>Coup normal</b> : Attaque − Déf (Rés contre la magie), 1 au minimum.",
    "<b>Critique</b> : dégâts <b>× 3</b>.",
    "<b>Arme efficace</b> : Puissance de l'arme <b>× 3</b> avant le calcul."
  ])}
<h2>Arts de combat</h2>
<p>Un art de combat est une attaque spéciale, apprise comme un trait et liée à un type d'arme.</p>
${ul([
    "Il s'utilise seulement quand l'unité <b>engage</b> le combat.",
    "Il porte sur le <b>premier coup</b>. Le second est une attaque normale.",
    `Il coûte <b>${ART_DUR_COST} de durabilité</b> au lieu de 1, sauf mention contraire.`,
    "Il ne s'utilise pas avec une arme brisée, ni en Folie."
  ])}
<h2>Après le combat</h2>
<p>Foundry met à jour les PV, la durabilité, les jetons de traits, l'EXP et les points de soutien. Une unité vaincue peut être blessée (voir <i>Blessures et mort</i>) et un ennemi peut lâcher un butin.</p>`;
}

function pageStaves() {
  const reach = (st) => (st.porteeMag ? `${st.porMin} à Mag/2` : range(st.porMin, st.porMax));
  return `
<h2>Sceptres</h2>
<p>Utiliser un sceptre est une action et rapporte de l'EXP. Une unité qui tient un sceptre ne riposte pas.</p>
${table(["Sceptre", "Rang", "Portée", "Dur", "Prix", "Effet"], STAVES.map(st => [`<b>${esc(st.nom)}</b>`, st.rang, reach(st), st.dur, st.prix, esc(st.effet)]))}
${ul([
    "Une portée « 1 à Mag/2 » vaut toujours au moins 1.",
    "Après <b>Secours</b> ou <b>Téléporte</b>, le joueur déplace le jeton lui-même.",
    "À 0 de durabilité, <b>Silence, Sommeil, Folie, Secours et Téléporte</b> sont détruits. <b>Restauration</b> ne sert plus avant d'être réparé. Les sceptres de soin soignent moitié moins."
  ])}
<h2>Objets</h2>
<p>Utiliser un objet est une action. Équiper une arme n'en est pas une.</p>
${table(["Objet", "Utilisations", "Prix", "Effet"], OBJECTS.map(o => [`<b>${esc(o.nom)}</b>`, o.uses, o.prix || "—", esc(o.effet)]))}`;
}

function pageStates() {
  return `
<h2>États</h2>
${table(["État", "Effet", "Durée"], [
    ["<b>Empoisonné</b>", `Perd ${POISON.degats} PV au début de chacune de ses phases, sans descendre sous 1 PV. Un nouveau poison relance la durée sans se cumuler.`, `${POISON.tours} tours`],
    ["<b>Silence</b>", "Ne peut utiliser ni tome ni sceptre.", "Jusqu'à la prochaine phase du lanceur"],
    ["<b>Endormi</b>", "Ne peut ni se déplacer, ni agir, ni riposter.", "Jusqu'à la prochaine phase du lanceur"],
    ["<b>Folie</b>", "Attaque l'unité la plus proche, alliée ou ennemie. Ni art, ni capacité, ni trait à choisir ; les traits automatiques marchent. Le MJ la joue.", "3 tours, ou selon les jetons Fureur"],
    ["<b>Entravé</b>", "Ne peut pas se déplacer.", "Jusqu'à la prochaine phase du lanceur"],
    ["<b>Alourdi</b>", "Vitesse et Technique divisées par deux, arrondies à l'inférieur.", "Tant que l'unité en porte une autre"],
    ["<b>Bonus, malus</b>", "Une stat est modifiée.", "Dégressif (voir plus bas)"],
    ["<b>Malus de Mouvement</b>", "Le Mouvement est réduit.", "Jusqu'à la prochaine phase du lanceur"]
  ])}
${ul([
    "Le sceptre <b>Restauration</b> retire tous ces états, sauf Alourdi. L'<b>Antidote</b> guérit le poison.",
    "Une unité <b>Insensible</b> ignore Silence, Sommeil, Folie et le poison.",
    `Un <b>boss</b> est immunisé contre ${BOSS_IMMUNITIES.map(k => ({ silence: "Silence", sommeil: "Sommeil", folie: "Folie", entrave: "Entravé" }[k])).join(", ")}, et on ne peut pas le déplacer. Le poison et les autres effets marchent sur lui.`
  ])}
<h2>Bonus et malus dégressifs</h2>
<p>Les bonus et malus de stats posés sur une unité (Ralliements, tomes, arts, objets, traits) reviennent peu à peu vers 0.</p>
${ul([
    "Au début de chaque phase de l'unité touchée, le modificateur perd <b>1</b>, ou <b>5</b> pour la Précision, l'Esquive et le Critique.",
    "Une stat ne porte qu'<b>un seul</b> modificateur dégressif. Dans le même sens, le plus fort reste. En sens contraire, le nouveau remplace l'ancien.",
    "Exemple : +5 For pendant la phase où il est posé, puis +4 à la phase suivante, puis +3…",
    "Les bonus de combat, les auras (Inspiration, Intimidation…) et les postures n'en font pas partie : ils valent tant que leur condition est remplie."
  ])}
<h2>Durées</h2>
<p>Une durée se compte sur les phases de l'unité qui a lancé l'effet.</p>
${ul([
    "<b>Jusqu'à la prochaine phase</b> : l'effet couvre la phase adverse qui suit.",
    "<b>3 tours</b> : un effet lancé au tour 2 se termine au début de ta phase du tour 5.",
    "<b>Bataille</b> : l'effet reste jusqu'à la fin de la carte."
  ])}
<p>Foundry retire les effets quand le MJ change de phase.</p>`;
}

function pageTerrain() {
  const keys = Object.keys(TERRAINS), profs = Object.keys(PROFILES);
  const bonus = keys.map(k => {
    const t = TERRAINS[k];
    return [`<b>${esc(t.label)}</b>`, t.esq ? `+${t.esq}` : "—", t.def ? `+${t.def}` : "—", t.soin ? `${Math.round(t.soin * 100)} % des PV max` : "—"];
  });
  const costs = keys.map(k => [`<b>${esc(TERRAINS[k].label)}</b>`, ...profs.map(p => MOVE_COSTS[k]?.[p] ?? "✕")]);
  return `
<h2>Se déplacer</h2>
<p>Chaque case coûte des points de Mouvement, selon le terrain et le mode de déplacement de l'unité. ✕ = infranchissable.</p>
${table(["Terrain", ...profs.map(p => PROFILES[p])], costs)}
${ul([
    "On avance case par case, <b>sans diagonale</b>.",
    "On traverse la case d'un allié, pas celle d'un ennemi. On ne s'arrête jamais sur une case occupée.",
    "Tant que l'unité n'a pas agi, elle peut revenir en arrière.",
    "Foundry montre les cases accessibles, mais <b>n'empêche pas de les dépasser</b>. À toi de respecter la limite."
  ])}
<h2>Bonus de terrain</h2>
<p>Le terrain protège l'unité qui s'y trouve. Le soin s'applique au début de la phase de son camp.</p>
${table(["Terrain", "Esquive", "Déf et Rés", "Soin"], bonus)}`;
}

function pageTurn() {
  return `
<p>Un tour comprend la <b>phase des joueurs</b>, puis la <b>phase ennemie</b>. Les unités d'un camp jouent dans l'ordre de leur choix. Les unités neutres jouent pendant la phase des joueurs.</p>
<p>À sa phase, chaque unité peut <b>se déplacer</b>, puis faire <b>une action</b>. Elle est ensuite grisée jusqu'à la prochaine phase de son camp.</p>
<h2>Les actions (Alt+A)</h2>
<p>Sélectionne ton unité et appuie sur <b>Alt+A</b>. Le menu montre ce qu'elle peut faire depuis sa case.</p>
${table(["Entrée", "Usage", "Termine l'action"], [
    ["Attaque", "Attaquer un ennemi à portée.", "Oui"],
    ["Soin, Sceptre", "Utiliser un sceptre sur une cible à portée.", "Oui"],
    ["Capacités de traits", "Siphon, Ralliement, Imposition, Guet, Poussée…", "Oui, sauf Permutation, Postures, Délestage, Pas d'ombre et Échange d'âmes"],
    ["Visiter", `Entrer dans un village : +${EXP_RULES.action} EXP et une récompense du MJ.`, "Oui"],
    ["Objet", "Utiliser un objet ou équiper une arme.", "Utiliser : oui. Équiper : non"],
    ["Transporter", "Prendre un allié voisin (voir <i>Transporter un allié</i>).", "Oui"],
    ["Déposer", "Poser l'unité portée sur une case libre voisine.", "Oui"],
    ["Échanger", "Échanger des objets, ou l'unité portée, avec un allié voisin.", "Non"],
    ["Convoi", "Prendre ou déposer un objet.", "Non"],
    ["Statut", "Ouvrir la fiche.", "Non"],
    ["Attendre", "Finir sans rien faire.", "Oui"]
  ])}
<p>Pour parler à quelqu'un, ouvrir un coffre ou une porte, ou saisir un objectif, annonce-le au MJ.</p>
<h2>Transporter un allié</h2>
<p>Toute unité peut porter une unité voisine de son camp, sauf une unité de grande taille (2 × 2 cases).</p>
${ul([
    "<b>Prendre</b> ou <b>déposer</b> une unité coûte l'action du porteur. Il peut se déplacer avant.",
    "Tant qu'il porte quelqu'un, le porteur est <b>Alourdi</b> : Vitesse et Technique divisées par deux.",
    "On porte <b>une seule unité</b> à la fois. Une unité qui en porte une autre ne peut pas être prise.",
    "L'unité portée quitte la carte : elle n'agit pas, ne peut pas être visée et ne donne pas de soutien.",
    "Elle se dépose sur une case voisine libre où elle peut se tenir. Elle a alors <b>fini son tour</b>.",
    "Le porteur peut <b>la confier à un allié voisin</b> avec <i>Échanger</i>, sans utiliser son action. L'état Alourdi change alors de porteur.",
    "Si le porteur tombe, l'unité portée se retrouve sur la case libre la plus proche."
  ])}
<h2>Fin de chapitre</h2>
${ul([
    `Chaque unité déployée gagne <b>+${EXP_RULES.endOfMap} EXP</b>.`,
    "L'<b>objectif principal</b> remplit le pool d'EXP de l'armée (voir <i>Expérience et niveaux</i>).",
    "L'<b>objectif secondaire</b> donne <b>+1 point d'action</b> au prochain intermède.",
    `Deux unités liées et déployées ensemble gagnent <b>+${SUPPORT_GAINS.chapter} points de soutien</b>. Les paires dont la jauge est pleine montent d'un rang.`
  ])}`;
}

function pageTraits() {
  const byClass = {};
  for (const t of TRAITS) for (const c of t.classes.split(/,\s*/)) (byClass[c] ??= []).push(t);
  const label = { jetons: "auto", boost: "auto", auto: "auto", manuel: "à annoncer", art: "art", special: "menu" };
  const apply = (t) => t.artSceptre ? "art de sceptre" : t.type === "art" ? "art" : COMBAT_ACTIVATIONS[t.nom] ? "prévision" : label[t.type] ?? t.type;
  const price = (t, c) => { const p = t.prixClasses?.[c] ?? t.prix; return p ? `${p} PM` : "offert"; };
  const section = (names) => names.filter(c => byClass[c]).map(c => `<h3>${esc(c)}</h3>${table(["Trait", "Prix", "Effet", "Usage"],
    byClass[c].map(t => [`<b>${esc(t.nom)}</b>`, price(t, c), esc(t.effet), apply(t)]))}`).join("");
  const condition = (t) => [t.soutien ? `soutien de rang ${t.soutien}` : "", t.requis ? `requis : ${esc(t.requis)}` : "", t.remplace ? `remplace ${esc(t.remplace)}` : ""].filter(Boolean).join(", ") || "—";
  const F = TRAIT_RULES.frenesie;
  return `
<p>Les traits sont les talents d'une unité. On les <b>débloque</b> avec des PM, puis on les <b>équipe</b> dans un emplacement. Un trait débloqué reste acquis après un changement de classe.</p>
${table(["Niveau", ...[1, 10, 20, 30, 40].map(String)], [["Emplacements", ...[1, 10, 20, 30, 40].map(traitSlots)]])}
${ul([
    `<b>Requis</b> : si l'unité n'a pas le trait demandé, elle paie <b>${TRAIT_REQUIRED_SURCHARGE} PM de plus</b>.`,
    "<b>Remplace</b> : le nouveau trait prend la place de l'ancien, sans remboursement. Si l'unité n'a pas l'ancien, elle paie aussi son prix."
  ])}
<h2>Vendre un trait</h2>
<p>Pendant l'intermède, une unité peut revendre un trait. Elle récupère son prix <b>moins des frais</b> : ${[["jusqu'à 4 PM", 4], ["jusqu'à 8 PM", 8], ["au-delà", 10]].map(([l, p]) => `<b>${traitSaleFee(p)} PM</b> ${l}`).join(", ")}. Un trait offert ne se vend pas. Un trait vendu se rachète au prix normal.</p>
<h2>Usage</h2>
${table(["Usage", "Sens"], [
    ["auto", "Foundry l'applique tout seul."],
    ["prévision", "À cocher dans la prévision du combat."],
    ["art", "Art de combat, à choisir dans la prévision (voir <i>Le combat</i>)."],
    ["art de sceptre", "À choisir dans la fenêtre du sceptre."],
    ["menu", "Dans le menu d'action (Alt+A)."],
    ["à annoncer", "Le joueur l'annonce et l'applique avec le MJ."]
  ])}
<h2>Jetons</h2>
<p>Certains traits accumulent des jetons, que d'autres traits utilisent. Le maximum est de <b>${TOKEN_MAX}</b> par type, ou plus avec certains traits d'élite. Ils reviennent à zéro à chaque chapitre, sauf avec les traits qui en donnent au départ : ${TRAIT_RULES.carapace.jetons} pour Carapace et Vent arrière, ${TRAIT_RULES.forteresse.jetons} pour Forteresse, Grâce ailée et Canal des esprits.</p>
${table(["Jeton", "Trait", "Se gagne"], [
    ["Bouclier", "Bouclier (Soldat), Forteresse (Général, max 15), Bocle (Hallebardier, max 5)", "+1 par coup reçu"],
    ["Ailé", "Ailé (Coursier), Vent arrière (Chevalier Pégase), Grâce ailée (Chevalier faucon)", "+1 par coup esquivé"],
    ["Esprit", "Esprit (Shaman), Canal des esprits (Invocateur, max 15)", "+1 par attaque magique qui inflige des dégâts"],
    ["Fureur", "Frénésie (Berserker)", `+1 par coup porté ou reçu, −${F.perte} à la fin de sa phase. Folie à ${F.folie}, jusqu'à redescendre à ${F.sain}`],
    ["Fureur", "Fureur domptée (Ravageur)", `Comme la Frénésie, maximum ${TRAIT_RULES.fureurDomptee.max}. Folie à ${TRAIT_RULES.fureurDomptee.folie}, jusqu'à redescendre à ${TRAIT_RULES.fureurDomptee.sain}`]
  ])}
<h2>Traits communs</h2>
${table(["Trait", "Prix", "Condition", "Effet"], TRAITS.filter(t => !t.classes).map(t => [`<b>${esc(t.nom)}</b>`, `${t.prix} PM`, condition(t), esc(t.effet)]))}
<h2>Classes de base</h2>
${section(Object.keys(CLASSES))}
<h2>Classes avancées</h2>
${section(Object.keys(ADVANCED_CLASSES))}
<h2>Classes d'élite</h2>
${section(Object.keys(ELITE_CLASSES))}
${pageSpectre()}
${pageInvocations()}
<h2>Précisions</h2>
${ul([
    "<b>Canto, Repli, Barrel Roll, Serres, Enlèvement</b> : le joueur déplace le jeton lui-même.",
    "<b>Piétinement, Piqué brutal, Charge blindée, Chute écrasante</b> : la case « a utilisé au moins 4 de Mouvement » se coche seule selon la distance parcourue. Corrige-la si le trajet réel était différent.",
    "<b>Combat en intérieur</b> : vaut aussi sur un fort, un trône ou une porte."
  ])}`;
}

/** 0.17.0 : règles du Spectre (trait du Shaman). */
function pageSpectre() {
  const R = TRAIT_RULES.spectre;
  const st = spectreStats(10, 6);
  const griffe = WEAPONS.find(w => w.nom === R.arme);
  const tr = TRAITS.find(t => t.nom === R.art);
  return `
<h2>Invocation : le Spectre du Shaman</h2>
${ul([
    `<b>Invoquer</b> (menu, compte comme l'action) : le Shaman dépense <b>${R.jetons} jetons Esprit</b> et choisit une case adjacente libre. Il peut en invoquer autant qu'il veut, tant qu'il a les jetons.`,
    "<b>Contrôle</b> : le Spectre joue dans le camp du Shaman, avec le même joueur. Il agit à partir de la phase suivante.",
    `<b>Stats</b>, fixées à l'invocation d'après la Mag et la Rés du Shaman (moitiés arrondies à l'inférieur) : PV 10 + Mag, For 6 + Mag/2, Mag 6 + Mag/2, Déf 3 + Rés/2, Rés 7 + Rés/2, Tech 5 + Mag/2, Vit 5 + Mag/2. Mvt ${R.mvt}, <b>Volant</b>. Exemple, Shaman à 10 Mag et 6 Rés : PV ${st.pv}, For ${st.for}, Mag ${st.mag}, Déf ${st.def}, Rés ${st.res}, Tech ${st.tech}, Vit ${st.vit}.`,
    `<b>Arme</b> : ${esc(R.arme)} (Griffe, physique, rang ${R.rang}), ${griffe.pui} Pui, ${griffe.prec} Préc, ${griffe.crit} Crit, ${griffe.poids} Poids, durabilité infinie.`,
    `<b>${esc(R.art)}</b> : ${esc(tr?.effet ?? "")}. Les PV sont payés au début du combat, il faut en avoir plus de ${tr?.art?.coutPV ?? 5}.`,
    "<b>Fin</b> : le Spectre ne gagne pas d'EXP et ne reçoit pas de blessure. Il disparaît s'il tombe, quand son Shaman tombe (tous ses Spectres avec lui) et à la fin de la bataille (Fin de carte ou Nouveau chapitre)."
  ])}`;
}

/** 0.20.0 : Élémentaires de l'Invocateur, drapeau du Héraut, mot-clé Décor. */
function pageInvocations() {
  const R = TRAIT_RULES;
  return `
<h2>Invocation : les Élémentaires de l'Invocateur</h2>
<p>La <b>Conjuration des esprits</b> dépense ${R.conjuration.jetons} jetons Esprit et fait apparaître un Élémentaire sur chaque case adjacente libre. Le terrain de la case décide lequel. Un Élémentaire a 1 PV et 0 dans les autres stats. Il n'attaque pas et ne riposte pas. Sa capacité sert une fois, dans le menu d'action, puis il se dissipe.</p>
${table(["Élémentaire", "Terrain", "Mvt", "Capacité"], Object.values(ELEMENTAIRES).map(e => [`<b>${esc(e.nom)}</b>`, e.terrains.map(t => esc(TERRAINS[t].label)).join(", "), e.mvt, esc(e.effet)]))}
${ul([
    "Un nouvel appel remplace les anciens Élémentaires. Ils disparaissent aussi quand l'Invocateur tombe et à la fin de la bataille.",
    "Avec <b>Bouclier d'âmes</b>, le joueur de l'Invocateur choisit dans la prévision l'invocation adjacente qui prend les coups. Elle encaisse avec sa propre défense, et les coups qui restent après sa chute touchent l'Invocateur."
  ])}
<h2>Décor : le drapeau du Héraut et l'obstacle du Gnome</h2>
<p>Un Décor occupe une case et a des PV, mais ni Déf ni Rés. Il est toujours touché, sans critique ni double attaque. Il n'agit pas, on ne peut pas le déplacer et il ne compte pas comme un allié ou un ennemi pour les traits. Le drapeau planté a ${R.etendard.pv} PV.</p>`;
}

function pageWounds() {
  const tiers = { 1: "De base", 2: "Avancée", 3: "D'élite" };
  return `
<p>Une unité de l'armée qui tombe à 0 PV <b>quitte la carte</b> pour le reste du chapitre et reçoit <b>1 blessure</b>.</p>
<p>Chaque blessure réduit toutes les stats sauf les PV, selon la classe actuelle :</p>
${table(["Classe", "Malus par blessure"], Object.entries(WOUND_MALUS).map(([p, m]) => [tiers[p], `−${m}`]))}
<h2>Mort définitive</h2>
<p>Un personnage <b>principal</b> supporte <b>${WOUND_LIMIT.principal} blessures</b>, un <b>secondaire</b> <b>${WOUND_LIMIT.secondaire}</b>. La blessure suivante est mortelle.</p>
<h2>Guérir</h2>
<p>L'action <b>Repos</b> de l'intermède peut guérir une blessure (voir <i>Intermède</i>).</p>`;
}

function pageExp() {
  const refs = [["1 à 9", 1], ["10 à 19", 10], ["20 à 29", 20], ["30 et plus", 30]].map(([l, a]) => [l, masteryReference(a)]);
  const steps = [10, 8, 6].map(s => [`d${s} → d${nextSize(s)}`, STEP_CRANS[s], `${STEP_CRANS[s] * CRAN_COST} PM`, `1 sur ${s} → 1 sur ${nextSize(s)}`]);
  return `
<h2>Gagner de l'EXP</h2>
<p>L'<b>écart</b> est le niveau de l'ennemi moins celui de ton unité. Se défendre rapporte autant qu'attaquer.</p>
${table(["Source", "EXP"], [
    ["Combat", "10 + écart (de 1 à 20)"],
    ["Combat où l'unité tue l'ennemi", "20 + 2 × écart (de 5 à 40)"],
    ["Sceptre", "15 + écart avec le niveau moyen des ennemis (de 5 à 25)"],
    ["Parler, visiter, ouvrir un coffre ou une porte", EXP_RULES.action],
    ["Contribuer à l'objectif secondaire", EXP_RULES.secondary],
    ["Belle action, au choix du MJ", "10 à 30"],
    ["Fin de carte, par unité déployée", EXP_RULES.endOfMap]
  ])}
<h2>Monter de niveau</h2>
<p><b>100 EXP</b> font un niveau, jusqu'au niveau ${MAX_LEVEL}. Clique alors sur <b>Monter de niveau</b>.</p>
${ol([
    "Chaque stat lance ses dés. Un dé <b>réussit sur sa plus haute face</b> (10 sur un d10, 4 sur un d4) et donne <b>+1</b> à la stat, PV compris.",
    "Tu gagnes des <b>PM</b> si les dés sont mauvais : la référence de ton niveau moins le nombre de dés réussis.",
    "Tous les <b>5 niveaux</b>, tu gagnes <b>5 PM</b> de plus."
  ])}
${table(["Niveau avant la montée", "Référence de PM"], refs)}
<p>Exemple : au niveau 4, un seul dé réussi donne ${masteryReference(4)} − 1 = ${masteryReference(4) - 1} PM. L'unité passe au niveau 5 et gagne aussi les 5 PM du palier.</p>
<h2>Dépenser ses PM</h2>
${table(["Achat", "Prix"], [
    ["Un trait", "Voir <i>Traits</i>"],
    ["Améliorer un dé de stat", "2, 4 ou 6 PM selon le dé (prix du cran réglable par le MJ)"],
    ["Un rang d'arme", rankPrices + " (voir <i>Armes et rangs</i>)"]
  ])}
<h2>Améliorer un dé</h2>
<p>Une classe donne des d10, à la création comme à la promotion. Chacun se réduit séparément : plus il est petit, plus il réussit souvent.</p>
${table(["Dé", "Crans", "Prix", "Chance de réussir"], steps)}
<h2>Le pool d'EXP</h2>
<p>Réussir l'objectif principal verse <b>${EXP_RULES.poolPerUnit} EXP par unité de l'armée</b> dans un pool commun. L'équipe le répartit entre deux chapitres. Il aide surtout les unités en retard, car le prix dépend du niveau moyen de l'armée :</p>
${table(["Niveau de l'unité", "Prix d'1 EXP"], [["Sous la moyenne", 1], ["Jusqu'à +1", 2], ["+2 ou +3", 4], ["+4 ou +5", 8], ["+6 et plus", 16]])}`;
}

function pageSupports() {
  const fmt = (v) => String(v).replace(".", ",");
  const ceil = (v) => Math.ceil(v - 1e-9);
  const lines = Object.values(SUPPORT_LINES).map(l => [`<b>${esc(l.label)}</b>`, l.stats.length > 1 ? "Déf et Rés" : l.court,
    ...SUPPORT_RANKS.map(r => `+${fmt(l.par * SUPPORT_MULTIPLIERS[r])}`)]);
  const caps = [...SUPPORT_CAPS].reverse().map(c => [c.trait ? `Trait <b>${esc(c.trait)}</b>` : "De base", `+${c.taux}`, `+${c.stat}`]);
  const t = SUPPORT_THRESHOLDS;
  let total = 0;
  const cumul = SUPPORT_RANKS.map(r => (total += t[r]));
  const esq = Object.values(SUPPORT_LINES).find(l => l.par === 3)?.par ?? 3;
  return `
<p>Deux unités liées se renforcent quand elles combattent proches l'une de l'autre. Le MJ décide qui peut se lier avec qui.</p>
<h2>En combat</h2>
<p>Une unité reçoit le bonus de <b>tous ses partenaires</b> de rang C ou plus situés à <b>${SUPPORT_RANGE} cases ou moins</b>, en attaque comme en défense. Les bonus s'additionnent, le total est arrondi au supérieur, puis limité par un plafond :</p>
${table(["Plafond", "Esq, Préc, Crit", "Atq, Déf, Rés"], caps)}
<h2>Le profil de soutien</h2>
<p>Ton profil est le bonus que ton unité offre à ses partenaires. À la création, répartis <b>${SUPPORT_PROFILE_POINTS} points</b>, <b>${SUPPORT_LINE_MAX} au plus par ligne</b>. Chaque point offre, selon le rang de la relation :</p>
${table(["Ligne", "Bonus", ...SUPPORT_RANKS], lines)}
<p>Exemple : 2 points d'Esquive offrent +${ceil(2 * esq * SUPPORT_MULTIPLIERS.C)} Esq au rang C et +${ceil(2 * esq * SUPPORT_MULTIPLIERS.A)} au rang A.</p>
<p>Une fois validé, le profil ne change plus. Seul le MJ peut le rouvrir.</p>
<h2>Progresser</h2>
${table(["Source", "Points"], [
    [`Combattre ou utiliser un sceptre avec un partenaire à ${SUPPORT_RANGE} cases ou moins`, `+${SUPPORT_GAINS.action}`],
    ["Finir un chapitre en étant déployées toutes les deux", `+${SUPPORT_GAINS.chapter}`],
    ["Partager un repas", `jusqu'à +${Math.max(...MEAL_SUPPORT)}`],
    ["S'entraîner, étudier ou fouiller ensemble", `jusqu'à +${Math.max(...PAIR_SUPPORT)}`]
  ])}
${table(["Rang visé", ...SUPPORT_RANKS], [["Points nécessaires", ...SUPPORT_RANKS.map(r => t[r])], ["Total depuis le début", ...cumul]])}
${ul([
    "Une paire dont la jauge est pleine monte de rang à la <b>fin du chapitre</b>, d'un seul rang à la fois. Les points en trop sont gardés.",
    "Chaque nouveau rang est l'occasion d'une conversation entre les deux personnages.",
    "Le MJ peut bloquer une relation (🔒) pour les besoins de l'histoire, ou limiter chaque unité à un seul soutien de rang S.",
    "Le rang <b>A</b> permet de prendre la classe de son partenaire (voir <i>Classes et promotions</i>)."
  ])}`;
}

function pageConvoy() {
  return `
<h2>Le convoi</h2>
<p>Le convoi contient l'or, les objets en réserve, les matériaux et le pool d'EXP de l'armée.</p>
${ul([
    "Pendant une bataille, une unité y accède par l'entrée <b>Convoi</b> de son menu d'action.",
    "Depuis la fiche d'une unité, 📦 envoie un objet au convoi. Depuis le convoi, <b>Donner</b> remet un objet à l'unité sélectionnée.",
    "La <b>renommée</b> est une valeur libre : elle n'a pas d'effet, le MJ en fait ce qu'il veut."
  ])}
<h2>L'or</h2>
<p>L'or appartient à toute l'armée. Il vient du butin, des fouilles et de certains traits. Il paie la boutique, la forge et les activités de l'intermède.</p>
<h2>Le butin</h2>
<p>Un ennemi vaincu, un coffre ou un village peut donner un butin, annoncé dans le chat. Sélectionne l'unité qui doit le recevoir et clique sur <b>Récupérer</b>. L'or va directement au convoi.</p>`;
}

function pageCamp() {
  const degreeRow = (values, f = (x) => x) => values.map(f);
  const plus = (n) => (n ? `+${n}` : "—");
  const loot = (b) => Object.entries(b).map(([n, f]) => (f > 1 ? `${esc(n)} (${f})` : esc(n))).join(", ");
  const chars = ["Vigueur", "Mental", "Adresse"].map(c => [`<b>${c}</b>`,
    { Vigueur: "For / 5, Déf / 5 ou PV max / 10", Mental: "Mag / 5 ou Rés / 5", Adresse: "Tech / 5 ou Vit / 5" }[c],
    Object.entries(CHAR_OF_TYPE).filter(([, v]) => v === c).map(([k]) => WEAPON_TYPES[k].label).join(", ")]);
  const reduc = (r) => Object.entries(r).map(([k, v]) => `${k} −${v}`).join(", ");
  const trainExp = { facile: "25 jusqu'au niveau 10", moyen: "25 jusqu'au niveau 20, +15 avant le niveau 10", difficile: "25 jusqu'au niveau 30, +15 avant le niveau 20, +15 avant le niveau 10" };
  return `
<p>Entre deux batailles, l'équipe dépense des <b>points d'action</b> sur la carte d'interlude. Le MJ en fixe le nombre et choisit ce qui est proposé.</p>
<h2>Les cinq activités</h2>
<p>Chaque activité coûte 1 point d'action. Le même entraînement ou le même plat ne se choisit qu'une fois par intermède.</p>
${table(["Activité", "Unités", "Motivation", "Prix"], [
    ["Entraînement", CAMP_ACTIONS.entr.seats, signed(CAMP_ACTIONS.entr.mot), `${Object.values(LEVELS).map(l => l.prix).join(", ")} or`],
    ["Étude", CAMP_ACTIONS.etude.seats, signed(CAMP_ACTIONS.etude.mot), `${STUDY.prix} or`],
    ["Fouille", CAMP_ACTIONS.fouille.seats, signed(CAMP_ACTIONS.fouille.mot), "gratuit"],
    ["Repas", CAMP_ACTIONS.repas.seats, "selon le plat", `${MEAL_PRICE} or, 1 aliment, 1 condiment`],
    ["Repos", CAMP_ACTIONS.repos.seats, signed(CAMP_ACTIONS.repos.mot), "selon les soins"]
  ])}
<p>La <b>motivation</b> va de 0 à ${MOTIVATION_MAX}. Une unité à 0 ne peut plus s'entraîner, étudier ni fouiller. Chaque intermède en rend 1.</p>
<h2>Le test à deux</h2>
<p>Pour l'entraînement, l'étude et la fouille, chaque unité lance <b>1d20</b>. On additionne les deux dés et les bonus, puis on compare le total à la difficulté (DD). La paire gagne aussi des points de soutien si elle est liée.</p>
${table(["Écart avec le DD", "+10 ou plus", "+5 à +9", "0 à +4", "−5 à −1", "−6 ou moins"], [
    ["<b>Résultat</b>", ...DEGREES],
    ["<b>Soutien</b>", ...degreeRow(PAIR_SUPPORT, plus)]
  ])}
<p>Le bonus d'une unité est le meilleur calcul de sa caractéristique :</p>
${table(["Caractéristique", "Bonus", "Entraînement"], chars)}
<h2>Entraînement</h2>
<p>Chaque unité travaille l'un des deux types d'arme proposés. Elle gagne de l'EXP et paie moins cher son prochain rang dans ce type.</p>
${table(["Niveau", "DD", "Prix", "Réduction du prochain rang (PM)", "EXP"], Object.entries(LEVELS).map(([k, l]) => [`<b>${l.label}</b>`, l.dd, `${l.prix} or`, reduc(l.reduc), trainExp[k]]))}
${ul([
    "La réduction demande un résultat Bien ou mieux. Excellent la renforce de 1 PM. Un rang coûte toujours au moins 1 PM, et le prix du rang S ne baisse jamais.",
    "Si l'entraînement rapporte de l'EXP à l'unité : +15 avec Très bien ou Excellent, −10 avec Passable, rien avec Échec."
  ])}
<h2>Étude</h2>
<p>DD ${STUDY.dd}, sans bonus. Chaque unité gagne :</p>
${table(["", ...DEGREES], [["EXP", ...degreeRow(STUDY.exp, plus)], ["PM", ...degreeRow(STUDY.pm, plus)]])}
<h2>Fouille</h2>
<p>Choisis un lieu et une difficulté. Chaque unité utilise sa meilleure caractéristique.</p>
${table(["Difficulté", "DD", "Or en plus", "Tirages"], Object.values(LEVELS).map(l => [`<b>${l.label}</b>`, l.dd, plus(l.or), l.tirages]))}
${table(["Résultat", "Or", "Tirages"], [
    ["Excellent", "× 2", "+2, et une trouvaille choisie par le MJ"], ["Très bien", "× 1,5", "+1"], ["Bien", "normal", "normal"], ["Passable", "÷ 2", "aucun"], ["Échec", "aucun", "aucun"]
  ])}
<p>Chaque tirage est un d10 sur la table du lieu. Le chiffre entre parenthèses est le nombre de faces, 1 s'il n'est pas indiqué.</p>
${table(["Lieu", "Or", "Tirages"], Object.values(PLACES).map(p => [`<b>${esc(p.label)}</b>`, p.or, loot(p.butin)]))}
<h2>Repas</h2>
<p>Un plat réunit un aliment et un goût. Chaque convive donne <b>+1</b> pour chacun des deux qu'il aime et <b>−1</b> pour chacun qu'il déteste.</p>
${table(["Score", "5 ou 6", "3 ou 4", "1 ou 2", "−1 ou 0", "−2 ou moins"], [
    ["<b>Motivation par convive</b>", ...degreeRow(MEAL_MOTIVATION, plus)],
    ["<b>Soutien par paire liée</b>", ...degreeRow(MEAL_SUPPORT, plus)]
  ])}
<p>Aliments : ${FOODS.map(f => f.toLowerCase()).join(", ")}. Goûts : ${Object.entries(TASTES).map(([g, c]) => `${g} (${esc(c.toLowerCase())})`).join(", ")}.</p>
<h2>Repos</h2>
<p>Une unité regagne ${CAMP_ACTIONS.repos.mot} de motivation. Si elle est blessée, elle lance <b>1d20 + Vigueur + soins</b> contre un DD de <b>15 + niveau / 5</b>. Une réussite guérit une blessure.</p>
${table(["Soins", "Prix", "Bonus"], Object.values(CARE).map(c => [`<b>${esc(c.label)}</b>`, c.prix ? `${c.prix} or` : "gratuit", plus(c.bonus)]))}`;
}

function pageShop() {
  const families = [["Épée, tome de Lumière", "epee"], ["Lance, tome d'Anima", "lance"], ["Hache, tome de Ténèbres", "hache"], ["Arc", "arc"], ["Sceptre", "sceptre"]];
  const levels = Array.from({ length: FORGE_MAX }, (_, i) => i + 1);
  const cost = (rang, forge) => workCost({ type: "epee", rang, forge }, "forger").or;
  const supplies = ["Pierre d'affûtage", "Parchemin"];
  const used = (n) => (FORGE_MATERIALS[n] ? `${supplies.includes(n) ? "Améliorer et réparer" : "Améliorer"} : ${FORGE_MATERIALS[n]}` : MATERIALS[n].effet);
  return `
<h2>La boutique</h2>
<p>Le MJ ouvre la boutique et choisit ses articles. L'or vient du convoi.</p>
${table(["Rayon", "Articles", "Va à"], [
    ["Armurerie", "Armes, tomes et sceptres", "l'unité choisie"],
    ["Bazar", "Objets", "l'unité choisie"],
    ["Marché", "Matériaux", "le convoi"],
    ["Forge", "Réparation et amélioration", "l'arme choisie"]
  ])}
<h2>Améliorer une arme</h2>
<p>Une arme s'améliore jusqu'à <b>+${FORGE_MAX}</b>. Le tableau donne le bonus total de chaque niveau.</p>
${table(["Arme", ...levels.map(n => `+${n}`)], families.map(([l, k]) => [`<b>${l}</b>`, ...levels.map(n => forgeText(k, n))]))}
<p>« PV » est le soin en plus. « Prot. » est un bonus de Déf et de Rés pour le porteur du sceptre.</p>
<p>Prix en or, selon le rang de l'arme :</p>
${table(["Rang", ...levels.map(n => `+${n}`)], RANKS.map(r => [r, ...levels.map(n => cost(r, n - 1))]))}
<p>Pour chaque tranche de 100 or, il faut aussi <b>une pierre</b> (Rougalith, Azuline, Jadeïth ou Ivoryline) et <b>une fourniture</b> : une Pierre d'affûtage pour une arme, un Parchemin pour un tome ou un sceptre.</p>
<h2>Réparer une arme</h2>
<p>La réparation rend toute la durabilité. Elle coûte autant d'or que le <b>niveau actuel</b> de l'arme dans le tableau (la colonne +1 si elle n'est pas améliorée), et une fourniture par tranche de 100 or. Aucune pierre n'est nécessaire.</p>
<p>Une arme personnelle se paie comme une arme de rang S. Un sceptre détruit ne se répare pas.</p>
<h2>Matériaux</h2>
${table(["Matériau", "Prix", "Usage"], Object.entries(MATERIALS).map(([n, m]) => [`<b>${esc(n)}</b>`, m.prix, esc(used(n))]))}`;
}

function pageCatalog() {
  const crit = (c) => (c === null ? `−${BRONZE_CRIT_MALUS}` : c);
  const head = ["Arme", "Rang", "Pui", "Préc", "Crit", "Poids", "Portée", "Dur", "Prix", "Effet"];
  const row = (w) => {
    const stats = w.special === "dome" ? ["—", "—", "—"] : [w.pui, w.prec, crit(w.crit)];
    return [`<b>${esc(w.nom)}</b>`, w.rang, ...stats, w.poids, range(w.porMin, w.porMax), w.special === "infinie" ? "∞" : w.dur, w.prix || "—", esc(w.effet || "")];
  };
  const list = (all, type) => table(head, all.filter(w => w.type === type).map(row));
  return `
<p>Les armes sont aussi dans le compendium <b>FE – Catalogue</b>. Une arme sans prix ne s'achète pas. Les sceptres sont dans <i>Sceptres et objets</i>.</p>
<h2>Épées</h2>${list(WEAPONS, "epee")}
<h2>Lances</h2>${list(WEAPONS, "lance")}
<h2>Haches</h2>${list(WEAPONS, "hache")}
<h2>Arcs</h2>${list(WEAPONS, "arc")}
<p>Les balistes sont des engins que le MJ pose sur la carte.</p>
<h2>Griffes (invocations)</h2>${list(WEAPONS, "griffe")}
<h2>Tomes d'Anima</h2>${list(TOMES, "anima")}
<h2>Tomes de Lumière</h2>${list(TOMES, "lumiere")}
<h2>Tomes de Ténèbres</h2>${list(TOMES, "tenebres")}`;
}

function pageFoundry() {
  return `
<h2>Raccourcis</h2>
${table(["Touche", "Effet"], [
    ["<b>Alt+A</b>", "Menu d'action de l'unité sélectionnée"],
    ["<b>T</b>", "Cibler l'unité survolée"],
    ["<b>Alt+R</b>", "Déplacement et portée de l'unité survolée"],
    ["<b>Alt+D</b>", "Zone de danger : les cases que les ennemis peuvent attaquer"],
    ["<b>Alt+F</b>", "Colorer les cases selon leur terrain"],
    ["<b>Alt+T</b>", "Terrain et coût de la case survolée"],
    ["<b>Alt+U</b>", "Afficher ou masquer la fiche rapide de l'unité"],
    ["<b>Alt+B</b>", "Cadre de bataille en fenêtre, ou programme du camp sur une carte d'interlude"]
  ])}
<p>Quand tu sélectionnes une unité, les cases bleues sont accessibles. Les rouges sont à portée de son arme, les vertes à portée de son sceptre.</p>
<h2>La fiche</h2>
${table(["Onglet", "Contenu"], [
    ["Combat", "Stats de combat, jetons et inventaire : ☆ équiper, ▶ utiliser, 📦 envoyer au convoi"],
    ["Stats", "Points et dés à placer, détail des stats, rangs d'arme"],
    ["Traits", "Traits débloqués et emplacements"],
    ["Soutiens", "Profil de soutien, relations et jauges"],
    ["Profil", "Type d'unité, classes, déplacement et mots-clés"],
    ["Bio", "Histoire du personnage et goûts pour les repas"]
  ])}
<h2>Macros utiles</h2>
${table(["Macro", "Usage"], [
    ["FE – Gestion de l'armée", "Voir toutes les unités dans un tableau"],
    ["FE – Nouvelle unité", "Créer un personnage"],
    ["FE – Montée de niveau", "Monter de niveau avec 100 EXP"],
    ["FE – Classe et promotion", "Choisir sa classe ou se promouvoir"],
    ["FE – Améliorer un dé de stat", "Dépenser des PM pour réduire un dé"],
    ["FE – Acheter un rang d'arme", "Dépenser des PM pour un rang"],
    ["FE – Pool d'EXP", "Répartir l'EXP commune"],
    ["FE – Soutiens", "Voir les soutiens de l'unité"],
    ["FE – Convoi", "Ouvrir le convoi"],
    ["FE – Règles du jeu", "Ouvrir ce journal"]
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
    ["Intermède", pageCamp()],
    ["Boutique et forge", pageShop()],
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
