/**
 * FE Tactique – données de règles (document de conception du 25/11/2026).
 * Tout ce qui est chiffré dans les règles est ici, pour pouvoir l'ajuster sans toucher au moteur.
 */

export const MODULE_ID = "fe-tactique";
/**
 * Dossier du paquet : `modules/fe-tactique` pour le module CSB, `systems/fe-tactique` pour le système autonome.
 * Déduit de l'adresse de ce fichier, pour que les mêmes scripts servent aux deux paquets.
 */
export const MODULE_PATH = (() => {
  try {
    const m = new URL(import.meta.url).pathname.match(new RegExp(`/(modules|systems)/${MODULE_ID}/`));
    if (m) return `${m[1]}/${MODULE_ID}`;
  } catch (e) { /* hors navigateur */ }
  // Hors navigateur (tests, fabrication des compendiums) : le système autonome (0.7.1 : les compendiums pointaient vers modules/)
  return `systems/${MODULE_ID}`;
})();

/* ------------------------------------------------------------------ */
/*  Identifiants fixes des modèles CSB créés par le module             */
/* ------------------------------------------------------------------ */
export const TEMPLATE_IDS = {
  unite: "feTplUnite000001",
  convoi: "feTplConvoi00001",
  arme: "feTplArme0000001",
  tome: "feTplTome0000001",
  sceptre: "feTplSceptre0001",
  objet: "feTplObjet000001",
  trait: "feTplTrait000001",
  classe: "feTplClasse00001",
  motcle: "feTplMotCle00001"
};

/* ------------------------------------------------------------------ */
/*  Deux formats de fiche : module CSB et système autonome             */
/* ------------------------------------------------------------------ */
/** Types d'acteur et d'objet du système autonome (system.json). */
export const SYSTEM_TYPES = new Set(["unite", "convoi", "arme", "tome", "sceptre", "objet", "trait", "classe", "motcle"]);
/** Vrai si le document vient du système autonome (son type est un type FE), faux pour une fiche CSB. */
export const isSystemDoc = (doc) => SYSTEM_TYPES.has(doc?.type) && !doc?.system?.props;
/** Vrai si le monde tourne sur le système autonome FE Tactique plutôt que sur CSB. */
export const isSystemMode = () => globalThis.game?.system?.id === MODULE_ID;
/** Champs d'une fiche : `system.props` en CSB, `system` dans le système autonome (mêmes clés). */
export const propsOf = (doc) => doc?.system?.props ?? (isSystemDoc(doc) ? doc.system : {}) ?? {};
/** Chemin de mise à jour d'un champ : `system.props.<clé>` en CSB, `system.<clé>` dans le système. */
export const propPath = (key, doc = null) => (doc ? isSystemDoc(doc) : isSystemMode()) ? `system.${key}` : `system.props.${key}`;

/** Vrai pour une fiche d'unité FE : modèle CSB « FE – Unité », ou acteur « unite » du système. */
export const isUnitSheet = (actor) => (actor?.type === "unite" && !actor?.system?.props) || actor?.system?.template === TEMPLATE_IDS.unite;
/** Champs modifiés d'une mise à jour (hooks updateActor/updateItem) : `changes.system.props` en CSB, `changes.system` dans le système. */
export const changedProps = (changes) => changes?.system?.props ?? (isSystemMode() ? changes?.system : undefined);
/** Paquet FE actif : le système autonome, sinon le module CSB. */
export const fePackage = () => isSystemMode() ? globalThis.game?.system : globalThis.game?.modules?.get(MODULE_ID);
/** API publique (macros, outils) : `game.system.api` ou `game.modules.get("fe-tactique").api`. */
export const feApi = () => fePackage()?.api;
/** Canal de socket du paquet FE (`system.fe-tactique` ou `module.fe-tactique`). */
export const feChannel = () => `${isSystemMode() ? "system" : "module"}.${MODULE_ID}`;
/** Expression à mettre dans le code des macros pour atteindre l'API, dans les deux paquets. */
export const API_EXPR = `(game.system.id === "${MODULE_ID}" ? game.system : game.modules.get("${MODULE_ID}")).api`;

/** Vrai pour un acteur Convoi (inventaire et compteurs de l'équipe), qui n'est pas une unité. */
export const isConvoi = (actor) => actor?.type === "convoi" || actor?.system?.template === TEMPLATE_IDS.convoi;
/** Vrai pour une unité FE (fiche CSB qui n'est pas un convoi, ou acteur « unite » du système). */
export const isUnitActor = (actor) => (actor?.type === "unite" || !!actor?.system?.props) && !isConvoi(actor);

/** Images par défaut de Foundry : un acteur qui en porte une n'a pas de vrai portrait. */
const DEFAULT_IMGS = new Set(["icons/svg/mystery-man.svg", "icons/svg/mystery-man-black.svg", "icons/svg/cowled.svg", "icons/svg/item-bag.svg"]);
/** Vrai si l'image est vide ou une image par défaut de Foundry. */
export const isDefaultImg = (src) => {
  if (!src) return true;
  const def = globalThis.CONST?.DEFAULT_TOKEN;
  return DEFAULT_IMGS.has(src) || (!!def && src === def);
};
/** Portrait d'une unité : image de l'acteur, sinon celle du jeton (anneau dynamique ignoré). */
export function unitPortrait(actor, tokenDoc) {
  const portrait = actor?.img;
  if (!isDefaultImg(portrait)) return portrait;
  const tok = tokenDoc?.texture?.src || actor?.prototypeToken?.texture?.src;
  return !isDefaultImg(tok) ? tok : (portrait || tok || "");
}

export const TEMPLATE_NAMES = {
  unite: "FE – Unité",
  convoi: "FE – Convoi",
  arme: "FE – Arme",
  tome: "FE – Tome",
  sceptre: "FE – Sceptre",
  objet: "FE – Objet",
  trait: "FE – Trait",
  classe: "FE – Classe",
  motcle: "FE – Mot-clé"
};

/* ------------------------------------------------------------------ */
/*  Armes, rangs, triangle                                             */
/* ------------------------------------------------------------------ */
export const RANKS = ["E", "D", "C", "B", "A", "S"];
/** Bonus par rang au-dessus de E (validé le 23/11). */
export const RANK_BONUS = { pui: 2, prec: 5, crit: 5 };

export const WEAPON_TYPES = {
  epee:     { label: "Épée",     magic: false, color: "rouge", icon: "icone-ep.png" },
  lance:    { label: "Lance",    magic: false, color: "bleu",  icon: "icone-la.png" },
  hache:    { label: "Hache",    magic: false, color: "vert",  icon: "icone-ha.png" },
  arc:      { label: "Arc",      magic: false, color: null,    icon: "icone-ar.png" },
  lumiere:  { label: "Lumière",  magic: true,  color: "rouge", icon: "icone-lu.png" },
  anima:    { label: "Anima",    magic: true,  color: "vert",  icon: "icone-an.png" },
  tenebres: { label: "Ténèbres", magic: true,  color: "bleu",  icon: "icone-te.png" },
  sceptre:  { label: "Sceptre",  magic: true,  color: null,    icon: "icone-sc.png" }
};

/** Rouge bat vert, vert bat bleu, bleu bat rouge. */
export const TRIANGLE_BEATS = { rouge: "vert", vert: "bleu", bleu: "rouge" };
/**
 * Triangle des armes selon le rang de l'unité (25/11/2026) : l'unité avantagée gagne le bonus de SON rang dans le type
 * d'arme qu'elle utilise, l'unité désavantagée subit le malus du rang de l'ADVERSAIRE dans le type de son arme.
 */
export const TRIANGLE_BY_RANK = {
  E: { atq: 0, prec: 0 }, D: { atq: 2, prec: 4 }, C: { atq: 4, prec: 8 },
  B: { atq: 6, prec: 12 }, A: { atq: 8, prec: 16 }, S: { atq: 10, prec: 20 }
};

/** Seuil de double attaque : Vitesse d'attaque supérieure d'au moins 6. */
export const DOUBLE_THRESHOLD = 6;
/** Plafond des stats (utilisé dans les calculs, la fiche peut dépasser). */
export const STAT_CAP = 50;

/* ------------------------------------------------------------------ */
/*  Catalogue d'équipement                                             */
/* ------------------------------------------------------------------ */
// crit: null = Bronze : malus de critique (BRONZE_CRIT_MALUS)
export const BRONZE_CRIT_MALUS = 5;

/**
 * Effets spéciaux des armes (révision 0.7.0, validée par Teco le 17/12/2026).
 * dual : double attaque garantie (ne se cumule pas avec la double attaque de Vitesse) ;
 * inverse : inverse le triangle et double son bonus/malus ;
 * magique : arme physique qui frappe avec la Mag contre la Rés (critique possible, rien d'autre) ;
 * diabolique : quand elle touche, HACHE_NOIRE_CHANCE % de chances que le coup frappe son porteur ;
 * poison : la cible touchée est Empoisonnée (POISON) ;
 * malus : la cible touchée subit un malus (malus: [stat, valeur]) jusqu'au début de la prochaine phase du lanceur ;
 * luna : ignore la Rés, ne double jamais ; nosferatu : rend en PV les dégâts infligés ; eclipse : PV de la cible ÷ 2 ;
 * aegis : quand le porteur engage un combat, +5 Déf et +5 Rés aux alliés qui lui sont adjacents ;
 * dome : ne peut pas attaquer, +5 Déf/Rés tant qu'il est équipé, invoque un obstacle (DOME_OBSTACLE) ;
 * requiem : une fois par combat, survit à un coup mortel à REQUIEM.pv PV et riposte aussitôt avec Pui × 2.
 * Anciennes valeurs gardées pour les objets des mondes : brave (deux coups), lumiere et runique (For/2 + Pui, sans critique).
 */
export const HACHE_NOIRE_CHANCE = 25;
/** Arc venin : 5 PV au début de chaque phase de la cible pendant 3 tours, jamais sous 1 PV ; un nouveau poison relance la durée. */
export const POISON = { degats: 5, tours: 3 };
/** Requiem : PV restants après le coup mortel et multiplicateur de Puissance de la riposte. */
export const REQUIEM = { pv: 5, pui: 2 };
/** Dôme : obstacle de 10 + 2 × Mag PV, sans Déf ni Rés, qui n'esquive pas, ne riposte pas et ne subit ni double ni critique. */
export const DOME_OBSTACLE = { pv: 10, parMag: 2, cout: 1 };
/** Aegis : bonus aux alliés adjacents quand le porteur engage un combat. */
export const AEGIS_BONUS = { def: 5, res: 5 };

// [nom, type, pui, préc, crit, poids, dur, prix, rang, options { portee, efficace, special, sansRiposte, effet, base, malus, bonusDef, bonusRes }]
// crit null = bronze (−BRONZE_CRIT_MALUS au critique).
const P12 = [1, 2];
const P13 = [1, 3];
const SIEGE = { portee: [3, 10], sansRiposte: true };
const DUAL = { special: "dual", effet: "Double attaque garantie (ne se cumule pas avec la double attaque de Vitesse)" };
const inverse = (bat, craint) => ({ special: "inverse", effet: `Inverse le triangle et double son effet : avantage contre les ${bat}, désavantage contre les ${craint}` });
export const WEAPONS = [
  // Épées
  ["Épée bronze", "epee", 2, 95, null, 0, 50, 200, "E", { base: true }],
  ["Épée fer", "epee", 5, 90, 0, 1, 40, 350, "D", { base: true }],
  ["Épée acier", "epee", 8, 85, 0, 2, 30, 500, "C", { base: true }],
  ["Épée argent", "epee", 11, 80, 0, 3, 20, 1000, "A", { base: true }],
  ["Épée fine", "epee", 3, 95, 5, 0, 30, 250, "D"],
  ["Cuiracide", "epee", 7, 80, 0, 4, 20, 500, "D", { efficace: "blinde", effet: "Efficace contre les unités blindées" }],
  ["Épée longue", "epee", 6, 85, 0, 4, 20, 500, "D", { efficace: "cavalier", effet: "Efficace contre les cavaliers" }],
  ["Dague", "epee", 4, 80, 25, 0, 20, 500, "D"],
  ["Dague de jet", "epee", 4, 70, 10, 1, 20, 650, "C", { portee: P12, effet: "Portée 1-2" }],
  ["Épée-lumière", "epee", 8, 70, 0, 3, 25, 1500, "B", { portee: P12, special: "magique", effet: "Magique : Mag contre la Rés" }],
  ["Fer létal", "epee", 8, 75, 35, 1, 20, 1250, "B"],
  ["Brise-lance", "epee", 8, 75, 0, 3, 15, 900, "B", inverse("lances", "haches")],
  ["Dracocide", "epee", 6, 80, 0, 3, 20, 1250, "B", { efficace: "dragon", effet: "Efficace contre les dragons" }],
  ["Épée dual", "epee", 6, 75, 5, 4, 30, 2000, "A", DUAL],
  ["Épée runique", "epee", 12, 60, 5, 5, 20, 2500, "A", { portee: P12, special: "magique", effet: "Magique : Mag contre la Rés" }],
  // Lances
  ["Lance bronze", "lance", 3, 90, null, 1, 50, 200, "E", { base: true }],
  ["Lance fer", "lance", 6, 85, 0, 2, 40, 350, "D", { base: true }],
  ["Lance acier", "lance", 9, 80, 0, 3, 30, 500, "C", { base: true }],
  ["Lance argent", "lance", 12, 75, 0, 4, 20, 1000, "A", { base: true }],
  ["Lance fine", "lance", 4, 90, 5, 1, 30, 250, "D"],
  ["Caballucide", "lance", 7, 80, 0, 5, 20, 500, "D", { efficace: "cavalier", effet: "Efficace contre les cavaliers" }],
  ["Épieu lourd", "lance", 8, 75, 0, 5, 20, 500, "D", { efficace: "blinde", effet: "Efficace contre les unités blindées" }],
  ["Javelot", "lance", 5, 75, 0, 3, 20, 500, "D", { portee: P12, effet: "Portée 1-2" }],
  ["Petit épieu", "lance", 8, 70, 0, 4, 20, 650, "C", { portee: P12, effet: "Portée 1-2" }],
  ["Épieu", "lance", 11, 65, 0, 5, 20, 2000, "A", { portee: P12, effet: "Portée 1-2" }],
  ["Lance létale", "lance", 9, 70, 35, 2, 20, 1250, "B"],
  ["Brise-hache", "lance", 9, 70, 0, 4, 15, 900, "B", inverse("haches", "épées")],
  ["Lance dual", "lance", 7, 70, 5, 5, 30, 2000, "A", DUAL],
  // Haches
  ["Hache bronze", "hache", 4, 80, null, 2, 50, 200, "E", { base: true }],
  ["Hache fer", "hache", 7, 75, 0, 3, 40, 350, "D", { base: true }],
  ["Hache acier", "hache", 10, 70, 0, 4, 30, 500, "C", { base: true }],
  ["Hache argent", "hache", 13, 65, 0, 5, 20, 1000, "A", { base: true }],
  ["Hallebarde", "hache", 8, 70, 0, 6, 20, 500, "D", { efficace: "cavalier", effet: "Efficace contre les cavaliers" }],
  ["Massue", "hache", 9, 65, 0, 6, 20, 500, "D", { efficace: "blinde", effet: "Efficace contre les unités blindées" }],
  ["Hache noire", "hache", 16, 55, 0, 5, 20, 500, "D", { special: "diabolique", effet: `Quand elle touche : 1 chance sur 4 (${HACHE_NOIRE_CHANCE} %) que le coup frappe son porteur` }],
  ["Bipenne", "hache", 6, 65, 0, 4, 20, 500, "D", { portee: P12, effet: "Portée 1-2" }],
  ["Hache létale", "hache", 10, 60, 35, 3, 20, 1250, "B"],
  ["Brise-lame", "hache", 10, 60, 0, 5, 15, 900, "B", inverse("épées", "lances")],
  ["Tomahawk", "hache", 12, 55, 0, 6, 20, 2000, "A", { portee: P12, effet: "Portée 1-2" }],
  ["Hache dual", "hache", 8, 60, 5, 6, 30, 2000, "A", DUAL],
  // Arcs (portée 2 par défaut)
  ["Arc bronze", "arc", 2, 90, null, 0, 50, 200, "E", { base: true }],
  ["Arc fer", "arc", 5, 85, 0, 1, 40, 350, "D", { base: true }],
  ["Arc acier", "arc", 8, 80, 0, 2, 30, 500, "C", { base: true }],
  ["Arc argent", "arc", 11, 75, 0, 3, 20, 1000, "A", { base: true }],
  ["Arc court", "arc", 4, 75, 0, 2, 20, 500, "D", { portee: P12, effet: "Portée 1-2 : peut tirer au contact" }],
  ["Arc long", "arc", 4, 75, 0, 2, 20, 500, "D", { portee: [2, 3], effet: "Portée 2-3" }],
  ["Arc venin", "arc", 3, 80, 0, 1, 20, 650, "C", { special: "poison", effet: `Empoisonne la cible touchée : ${POISON.degats} PV au début de chacune de ses phases pendant ${POISON.tours} tours (jamais sous 1 PV)` }],
  ["Arc létal", "arc", 8, 70, 35, 1, 20, 1250, "B"],
  ["Arc dual", "arc", 6, 70, 5, 4, 30, 2000, "A", DUAL],
  // Balistes : posées sur la carte par le MJ
  ["Baliste", "arc", 8, 70, 0, 9, 5, 0, "E", { ...SIEGE, effet: "Baliste : portée 3-10, pas de riposte" }],
  ["Baliste-fer", "arc", 12, 60, 0, 9, 5, 0, "E", { portee: [3, 15], sansRiposte: true, effet: "Baliste : portée 3-15, pas de riposte" }],
  ["Baliste létale", "arc", 12, 65, 10, 9, 5, 0, "E", { ...SIEGE, effet: "Baliste : portée 3-10, pas de riposte" }]
].map(([nom, type, pui, prec, crit, poids, dur, prix, rang, o = {}]) => catalogWeapon({ nom, type, pui, prec, crit, poids, dur, prix, rang }, o));

/** Forme commune d'une arme ou d'un tome du catalogue. */
function catalogWeapon(w, o = {}) {
  const magic = ["anima", "lumiere", "tenebres"].includes(w.type);
  // l'arc frappe à 2 cases, les tomes à 1-2
  const defMin = w.type === "arc" ? 2 : 1;
  const defMax = w.type === "arc" || magic ? 2 : 1;
  return {
    ...w,
    porMin: o.portee ? o.portee[0] : defMin, porMax: o.portee ? o.portee[1] : defMax,
    efficace: o.efficace ?? "", special: o.special ?? "aucun", sansRiposte: !!o.sansRiposte, effet: o.effet ?? "", base: !!o.base,
    malusStat: o.malus?.[0] ?? "aucun", malusVal: o.malus?.[1] ?? 0,
    bonusEsq: o.bonusEsq ?? 0, bonusDef: o.bonusDef ?? 0, bonusRes: o.bonusRes ?? 0
  };
}

/** 0.19.0 : noms des armes de base alignés sur Fire Emblem 7 (« Épée de fer » -> « Épée fer »). */
export const WEAPON_RENAMES = Object.fromEntries(["epee", "lance", "hache", "arc"].flatMap(t => {
  const label = { epee: "Épée", lance: "Lance", hache: "Hache", arc: "Arc" }[t];
  return [["bronze", "de bronze"], ["fer", "de fer"], ["acier", "d'acier"], ["argent", "d'argent"]]
    .map(([m, old]) => [`${label} ${old}`, `${label} ${m}`]);
}));

const UNTIL_NEXT = "jusqu'au début de la prochaine phase du lanceur";
// [nom, école, rang, pui, préc, crit, poids, dur, prix, options] (portée 1-2 par défaut)
export const TOMES = [
  // Anima : trois lignes (Feu = puissance, Vent = précision et critique, Foudre = critique et portée)
  ["Flamme", "anima", "E", 4, 90, 0, 1, 50, 250],
  ["Brasier", "anima", "D", 7, 85, 0, 2, 40, 450],
  ["Incinération", "anima", "C", 10, 80, 0, 3, 30, 650],
  ["Bolganone", "anima", "A", 13, 75, 0, 4, 20, 1250],
  ["Bourrasque", "anima", "E", 2, 100, 0, 0, 50, 250],
  ["Vent", "anima", "D", 5, 95, 5, 1, 40, 450],
  ["Tempête", "anima", "C", 8, 90, 10, 2, 30, 650],
  ["Excalibur", "anima", "A", 11, 85, 15, 3, 20, 1250],
  ["Foudre", "anima", "E", 3, 85, 5, 1, 50, 250],
  ["Orage", "anima", "D", 6, 80, 10, 2, 40, 450, { portee: P13, effet: "Portée 1-3" }],
  ["Thoron", "anima", "C", 9, 75, 15, 3, 30, 650, { portee: P13, effet: "Portée 1-3" }],
  ["Fulguration", "anima", "A", 12, 60, 20, 7, 5, 1350, { ...SIEGE, effet: "Siège : portée 3-10, pas de riposte" }],
  // Lumière
  ["Éclat", "lumiere", "E", 3, 100, 0, 2, 50, 250],
  ["Rayon", "lumiere", "D", 6, 95, 0, 3, 40, 450],
  ["Aura", "lumiere", "C", 9, 90, 0, 4, 30, 650],
  ["Divin", "lumiere", "A", 12, 85, 0, 5, 20, 1250],
  ["Flash", "lumiere", "D", 3, 90, 0, 2, 30, 600, { special: "malus", malus: ["prec", -20], effet: `La cible touchée a −20 Préc ${UNTIL_NEXT}` }],
  ["Dôme", "lumiere", "D", 0, 0, 0, 2, 10, 450, {
    portee: P13, special: "dome", bonusDef: 5, bonusRes: 5,
    effet: `Ne peut pas attaquer. Équipé : +5 Déf et +5 Rés. Dôme protecteur : invoque un obstacle de ${DOME_OBSTACLE.pv} + ${DOME_OBSTACLE.parMag} × Mag PV sur une case libre à portée 1-3, jusqu'à sa destruction (pas de Déf ni de Rés, n'esquive pas, ne subit ni double ni critique, ne riposte pas). −${DOME_OBSTACLE.cout} durabilité par invocation`
  }],
  ["Aegis", "lumiere", "C", 6, 85, 0, 4, 30, 800, { special: "aegis", effet: `Quand le porteur engage un combat : +5 Déf et +5 Rés aux alliés qui lui sont adjacents, ${UNTIL_NEXT}` }],
  ["Purge", "lumiere", "B", 8, 70, 5, 7, 5, 1300, { ...SIEGE, effet: "Siège : portée 3-10, pas de riposte" }],
  ["Requiem", "lumiere", "A", 12, 85, 0, 5, 5, 2500, { special: "requiem", effet: `Équipé : une fois par combat, un coup mortel laisse le porteur à ${REQUIEM.pv} PV et il riposte aussitôt avec Pui × ${REQUIEM.pui}, à n'importe quelle distance ; puis le combat reprend` }],
  // Ténèbres
  ["Miasme", "tenebres", "E", 5, 80, 0, 3, 50, 250],
  ["Flux", "tenebres", "D", 8, 75, 0, 4, 40, 450],
  ["Mort", "tenebres", "C", 11, 70, 0, 5, 30, 650],
  ["Fenrir", "tenebres", "A", 14, 65, 0, 6, 20, 1250],
  ["Fange", "tenebres", "D", 3, 80, 0, 3, 30, 600, { portee: P13, special: "malus", malus: ["def", -5], effet: `Portée 1-3. La cible touchée a −5 Déf ${UNTIL_NEXT}` }],
  ["Nuée", "tenebres", "D", 3, 80, 0, 3, 30, 600, { portee: P13, special: "malus", malus: ["vit", -5], effet: `Portée 1-3. La cible touchée a −5 Vit ${UNTIL_NEXT}` }],
  ["Banshee", "tenebres", "C", 6, 75, 0, 4, 20, 800, { special: "malus", malus: ["mvt", -2], effet: `La cible touchée a −2 Mouvement ${UNTIL_NEXT}` }],
  ["Nosferatu", "tenebres", "C", 6, 75, 0, 4, 20, 800, { special: "nosferatu", effet: "Rend en PV les dégâts infligés" }],
  ["Luna", "tenebres", "C", 0, 80, 0, 4, 25, 800, { special: "luna", effet: "Ignore la Résistance ; ne double jamais" }],
  ["Éclipse", "tenebres", "B", 0, 25, 0, 4, 5, 1300, { ...SIEGE, special: "eclipse", effet: "Siège : portée 3-10, pas de riposte ; réduit les PV de la cible de moitié" }]
].map(([nom, type, rang, pui, prec, crit, poids, dur, prix, o = {}]) => catalogWeapon({ nom, type, pui, prec, crit, poids, dur, prix, rang }, o));

// [nom, rang, effet (clé), soin de base, portée min, portée max (« mag » = Mag / 2, arrondi à l'inférieur, au moins 1), dur, prix, description]
// Les sceptres d'altération touchent toujours, sauf une cible insensible (mot-clé Insensible).
export const STAVES = [
  ["Soin", "E", "soin", 10, 1, 1, 30, 400, "Soigne 10 + Mag/2 PV"],
  ["Guérison", "C", "soin", 20, 1, 1, 20, 800, "Soigne 20 + Mag/2 PV"],
  ["Recouvrement", "A", "recouvrement", 0, 1, 1, 10, 1600, "Rend tous ses PV à la cible"],
  ["Restauration", "C", "restauration", 0, 1, 1, 10, 1050, "Retire les états négatifs de la cible (poison, sommeil, Silence, folie, malus)"],
  ["Fortifiant", "B", "soin", 10, 1, "mag", 15, 2000, "Soigne 10 + Mag/2 PV à distance (portée 1 à Mag/2)"],
  ["Halo", "A", "halo", 10, 1, 1, 10, 2000, "Soigne 10 + Mag/2 PV à tous les alliés adjacents au lanceur"],
  ["Silence", "C", "silence", 0, 1, "mag", 5, 1200, `Plus de tome ni de sceptre ${UNTIL_NEXT}. Touche toujours`],
  ["Sommeil", "B", "sommeil", 0, 1, "mag", 5, 2000, `La cible ne peut ni se déplacer ni agir (ni riposter) ${UNTIL_NEXT}. Touche toujours`],
  ["Folie", "B", "folie", 0, 1, "mag", 5, 2000, "La cible attaque l'unité la plus proche pendant 3 tours. Touche toujours"],
  ["Secours", "B", "secours", 0, 1, "mag", 5, 1600, "Téléporte un allié à portée sur une case adjacente au lanceur"],
  ["Téléporte", "A", "teleporte", 0, 1, "mag", 5, 3350, "Téléporte un allié adjacent sur une case libre à portée"]
].map(([nom, rang, effetCle, soin, porMin, porMax, dur, prix, effet]) => ({
  nom, type: "sceptre", rang, effetCle, soin, porMin, porMax: porMax === "mag" ? 1 : porMax, porteeMag: porMax === "mag", dur, prix, effet
}));

/** Boosters : +2 permanent à une stat (+5 PV, +1 Mouvement). */
export const BOOSTERS = [
  ["Robe sainte", "pv", 5], ["Bague vita", "for", 2], ["Poussière d'esprit", "mag", 2], ["Tome secret", "tech", 2],
  ["Aile éclair", "vit", 2], ["Écu dragon", "def", 2], ["Talisman", "res", 2], ["Bottes", "mvt", 1]
];
const BOOSTER_LABEL = { pv: "PV", for: "For", mag: "Mag", tech: "Tech", vit: "Vit", def: "Déf", res: "Rés", mvt: "Mouvement" };

// [nom, effet (clé), valeur, utilisations, prix, description, options { stat, tours }]
export const OBJECTS = [
  ["Potion", "soin", 10, 3, 300, "Soigne 10 PV"],
  ["Concoction", "soin", 20, 3, 600, "Soigne 20 PV"],
  ["Élixir", "soin", 40, 3, 900, "Soigne 40 PV"],
  ["Antidote", "antidote", 0, 3, 300, "Guérit le poison"],
  ["Eau bénite", "bonus", 5, 3, 1000, "+5 Rés pendant 3 tours", { stat: "res", tours: 3 }],
  ["Peau de pierre", "bonus", 5, 3, 1000, "+5 Déf pendant 3 tours", { stat: "def", tours: 3 }],
  ["Torche", "autre", 0, 3, 400, "Éclaire un rayon de 4 cases pendant 3 tours"],
  ["Clé", "cle", 0, 1, 500, "Ouvre une porte ou un coffre"],
  ["Mine", "autre", 0, 1, 600, "Posée sur une case : arrête le déplacement de qui passe dessus et lui inflige 10 dégâts"],
  ["Magister", "magister", 0, 1, 1000, "Promotion d'une classe de base vers une classe avancée, à partir du niveau 10"],
  ["Magister supérieur", "magister", 0, 1, 2500, "Promotion d'une classe avancée vers une classe d'élite, à partir du niveau 20"],
  ["Magister d'équivalence", "magister", 0, 1, 1500, "Passe dans la classe d'un allié avec qui l'unité a un soutien de rang A ou plus (voir règles)"],
  ...BOOSTERS.map(([nom, stat, gain]) => [nom, "booster", gain, 1, 2000, `+${gain} ${BOOSTER_LABEL[stat]} permanent`, { stat }]),
  ["Gemme rouge", "autre", 0, 1, 2500, "Ne s'achète pas : se revend 2500 or"],
  ["Gemme bleue", "autre", 0, 1, 5000, "Ne s'achète pas : se revend 5000 or"],
  ["Gemme blanche", "autre", 0, 1, 10000, "Ne s'achète pas : se revend 10000 or"]
].map(([nom, effetCle, valeur, uses, prix, effet, o = {}]) => ({ nom, effetCle, valeur, uses, prix, effet, stat: o.stat ?? "", tours: o.tours ?? 0 }));

/* ------------------------------------------------------------------ */
/*  Classes de base (équilibrage du 25/11/2026)                        */
/* ------------------------------------------------------------------ */
// stats après modificateurs de classe, avant les 3 points libres (base 15 PV / 5 depuis la 0.33.0)
// Budget : la stat d'attaque inutile (Mag des classes physiques, For des mages et du Moine) est à −2 et ne compte pas ;
// les 6 autres (PV/2, attaque, Déf, Rés, Tech, Vit) totalisent +7 à pied et +5 monté ou volant (monture ≈ 2 points).
export const CLASSES = {
  "Soldat":     { pv: 21, for: 6, mag: 3, def: 8, res: 4, tech: 6, vit: 5, des: ["tech", "def"], armes: ["lance"], depart: "Lance bronze", mvt: 5, traitDefaut: "Bouclier" },
  "Écuyer":     { pv: 21, for: 7, mag: 3, def: 6, res: 3, tech: 5, vit: 6, des: ["for", "vit"], armes: ["lance"], depart: "Lance bronze", mvt: 6, motsCles: ["cavalier"] },
  "Coursier":   { pv: 21, for: 5, mag: 3, def: 4, res: 4, tech: 7, vit: 7, des: ["vit", "vit"], armes: ["lance"], depart: "Lance bronze", mvt: 6, traitDefaut: "Ailé", motsCles: ["volant"] },
  "Chasseur":   { pv: 19, for: 7, mag: 3, def: 3, res: 5, tech: 8, vit: 7, des: ["tech", "for"], armes: ["arc"], depart: "Arc bronze", mvt: 5 },
  "Voleur":     { pv: 19, for: 6, mag: 3, def: 3, res: 5, tech: 8, vit: 8, des: ["tech", "vit"], armes: ["epee"], depart: "Épée bronze", mvt: 5 },
  "Brute":      { pv: 25, for: 8, mag: 3, def: 7, res: 4, tech: 3, vit: 5, des: ["for", "pv"], armes: ["hache"], depart: "Hache bronze", mvt: 5 },
  "Mercenaire": { pv: 19, for: 7, mag: 3, def: 6, res: 3, tech: 7, vit: 7, des: ["for", "def"], armes: ["epee"], depart: "Épée bronze", mvt: 5 },
  "Scribe":     { pv: 19, for: 3, mag: 8, def: 3, res: 7, tech: 6, vit: 6, des: ["mag", "res"], armes: ["lumiere"], depart: "Éclat", mvt: 5 },
  "Sauvage":    { pv: 23, for: 7, mag: 3, def: 5, res: 4, tech: 5, vit: 7, des: ["for", "vit"], armes: ["hache"], depart: "Hache bronze", mvt: 5 },
  "Moine":      { pv: 19, for: 3, mag: 8, def: 3, res: 8, tech: 5, vit: 6, des: ["res", "pv"], armes: ["sceptre"], depart: "Soin", mvt: 5 },
  "Apprentie":  { pv: 19, for: 3, mag: 8, def: 3, res: 6, tech: 7, vit: 6, des: ["mag", "tech"], armes: ["anima"], depart: "Flamme", mvt: 5 },
  "Shaman":     { pv: 19, for: 3, mag: 9, def: 4, res: 7, tech: 6, vit: 4, des: ["mag", "pv"], armes: ["tenebres"], depart: "Miasme", mvt: 5, traitDefaut: "Esprit" }
};

/* ------------------------------------------------------------------ */
/*  Mots-clés d'unité (cibles des armes « efficaces contre »)          */
/* ------------------------------------------------------------------ */
// cle : valeur à écrire dans « Efficace contre » d'une arme
export const KEYWORDS = [
  { nom: "Infanterie", cle: "infanterie", effet: "Unité à pied. Mot-clé par défaut : toute unité qui n'est ni Cavalier, ni Blindé, ni Volant l'a d'office" },
  { nom: "Volant", cle: "volant", effet: "Unité volante : se déplace au profil Volant ; les arts Tir au pigeon et Tornade sont efficaces contre elle" },
  { nom: "Cavalier", cle: "cavalier", effet: "Unité montée : se déplace au profil Monté (Monté lourd si elle est aussi Blindée)" },
  { nom: "Blindé", cle: "blinde", effet: "Unité en armure lourde : se déplace au profil Lourd (Monté lourd si elle est aussi Cavalier)" },
  { nom: "Dragon", cle: "dragon", effet: "Dragon ou unité draconique" },
  { nom: "Monstre", cle: "monstre", effet: "Créature monstrueuse" },
  { nom: "Bête", cle: "bete", effet: "Animal ou bête sauvage : l'art Dépeçage est efficace contre elle" },
  { nom: "Mort-vivant", cle: "mort-vivant", effet: "Mort-vivant : l'art Séraphin (tomes de Lumière) est efficace contre lui" },
  { nom: "Insensible", cle: "insensible", effet: "Insensible aux altérations : Silence, Sommeil, Folie et poison n'ont aucun effet. Pour une seule altération : insensible-silence, insensible-sommeil, insensible-folie ou insensible-poison dans les mots-clés" }
];
/** Altérations dont un mot-clé Insensible protège. */
export const ALTERATIONS = ["silence", "sommeil", "folie", "poison"];

// Types d'unité affichés en petit au-dessus du badge d'arme (ordre d'empilement, du bas vers le haut).
// 0.32.0 : le type vient uniquement des mots-clés (le profil de déplacement en est déduit, voir profileFromKeywords).
export const UNIT_TYPES = {
  blinde:   { label: "Blindé",   icon: "icone-ty-blinde.png" },
  cavalier: { label: "Cavalier", icon: "icone-ty-cavalier.png" },
  volant:   { label: "Volant",   icon: "icone-ty-volant.png" },
  dragon:   { label: "Dragon",   icon: "icone-ty-dragon.png" }
};

/* ------------------------------------------------------------------ */
/*  Profil de déplacement déduit des mots-clés (0.32.0)               */
/* ------------------------------------------------------------------ */
/** Mots-clés qui décident du profil de déplacement. */
export const MOVE_KEYWORDS = ["cavalier", "blinde", "volant"];
/** Mot-clé par défaut d'une unité qui n'a aucun mot-clé de déplacement. */
export const DEFAULT_KEYWORD = "infanterie";
/** Mots-clés équivalents à un ancien profil de déplacement (fiches et classes d'avant 0.32.0). */
export const PROFILE_KEYWORDS = { pied: [], lourd: ["blinde"], monte: ["cavalier"], montelourd: ["cavalier", "blinde"], volant: ["volant"] };
/**
 * Profil de déplacement d'une unité d'après ses mots-clés : Volant l'emporte, puis Cavalier + Blindé (Monté lourd),
 * Cavalier (Monté), Blindé (Lourd), sinon À pied (Infanterie).
 */
export function profileFromKeywords(keywords = []) {
  const k = new Set(keywords);
  if (k.has("volant")) return "volant";
  if (k.has("cavalier") && k.has("blinde")) return "montelourd";
  if (k.has("cavalier")) return "monte";
  if (k.has("blinde")) return "lourd";
  return "pied";
}
/** Ajoute Infanterie si aucun mot-clé de déplacement n'est présent. */
export function withDefaultKeyword(keywords = []) {
  const list = [...new Set(keywords)].filter(k => k !== DEFAULT_KEYWORD);
  return list.some(k => MOVE_KEYWORDS.includes(k)) ? list : [DEFAULT_KEYWORD, ...list];
}

/* ------------------------------------------------------------------ */
/*  Paliers de classe et promotions                                    */
/* ------------------------------------------------------------------ */
export const TIERS = { 1: "Base", 2: "Avancée", 3: "Élite" };
/** Promotion vers le palier indiqué : niveau minimum et objet consommé. */
export const PROMOTION = {
  2: { niveau: 10, objet: "Magister" },
  3: { niveau: 20, objet: "Magister supérieur" }
};
/** Changement de classe hors promotion (soutien de rang A avec un allié de cette classe, vérifié par le MJ). */
export const EQUIVALENCE_ITEM = "Magister d'équivalence";

export const STATS = ["pv", "for", "mag", "def", "res", "tech", "vit"];
export const STAT_LABELS = { pv: "PV", for: "Force", mag: "Magie", def: "Défense", res: "Résistance", tech: "Technique", vit: "Vitesse", mvt: "Mouvement" };

/* ------------------------------------------------------------------ */
/*  Traits des classes de base (révision de Teco du 18/12/2026)        */
/* ------------------------------------------------------------------ */
// type : jetons (génère des jetons, automatisé), boost (automatisé), auto (automatisé par le moteur),
//        art (art de combat, choisi dans la prévision), special (capacité spéciale : compte comme l'action), manuel
// requis : trait demandé (sinon +2 PM) ; remplace : trait remplacé sur la fiche (sinon on paie aussi son prix) ;
// soutien : rang de soutien minimum avec au moins un allié.
// art : { arme (type d'arme), portee [min, max] (distance à laquelle l'art s'utilise, null = celle de l'arme),
//         bonus { atq, prec, esq, crit }, efficace [mots-clés], porteeBonus, tomes [noms] (tomes autorisés) }
export const ART_DUR_COST = 5;
/** Tomes d'Anima de la ligne du Vent (art Tornade). */
export const VENT_TOMES = ["Bourrasque", "Vent", "Tempête", "Excalibur"];
const art = (arme, portee, effet, opts = {}) => ({ arme, portee, ...opts, effetArt: effet });
const ARME_LABEL = { epee: "épée", lance: "lance", hache: "hache", arc: "arc", lumiere: "tome de Lumière", anima: "tome d'Anima" };
function artText(a) {
  const where = a.portee ? (a.portee[1] >= 99 ? `à ${a.portee[0]} cases ou plus` : a.portee[0] === a.portee[1] ? `à ${a.portee[0]} case${a.portee[0] > 1 ? "s" : ""}` : `à ${a.portee[0]}-${a.portee[1]} cases`) : "";
  const arme = a.tomes ? "tome d'Anima du Vent" : ARME_LABEL[a.arme];
  return `Art de combat (${[arme, where, `−${ART_DUR_COST} Dur`].filter(Boolean).join(", ")}) : ${a.effetArt}`;
}
const T = (nom, classes, prix, type, effet, extra = {}) => ({ nom, classes, prix, type, effet, ...extra });
const A = (nom, classes, a) => ({ nom, classes, prix: 4, type: "art", art: a, effet: artText(a) });

export const TRAITS = [
  // Voleur
  T("Crochetage", "Voleur", 2, "manuel", "Ouvre portes et coffres sans clé"),
  T("Insaisissable", "Voleur", 4, "auto", "Traverse les cases ennemies"),
  T("Larcin", "Voleur", 4, "auto", "Après un combat qu'il a initié et où il a touché au moins une fois : gagne 5 or × l'écart de Vitesse avec la cible"),
  A("Coup de poignard", "Voleur", art("epee", [1, 1], "+10 Critique", { bonus: { crit: 10 } })),
  // Mercenaire
  T("Duelliste", "Mercenaire", 4, "auto", "+10 Précision et +10 Esquive si aucun allié de la cible ne lui est adjacent"),
  T("Prime", "Mercenaire", 2, "auto", "Chaque ennemi tué rapporte 25 or"),
  A("Lame puissante", "Mercenaire", art("epee", [1, 1], "+5 Puissance", { bonus: { atq: 5 } })),
  // Soldat
  T("Bouclier", "Soldat", 0, "jetons", "+1 jeton Bouclier par coup reçu (un double coup en donne 2), maximum 10"),
  T("Garde ferme", "Soldat", 2, "auto", "S'il n'a pas utilisé son Mouvement : +2 Déf jusqu'au début de sa prochaine phase (un déplacement subi ne compte pas)"),
  T("Interposition", "Soldat", 6, "auto", "Dépense 10 jetons Bouclier : prend les coups reçus par un allié adjacent pendant tout un combat"),
  T("Mur de boucliers", "Soldat", 4, "auto", "Tant qu'il a au moins 8 jetons Bouclier : +3 Déf à chaque allié adjacent"),
  // Écuyer
  T("Charge", "Écuyer", 4, "manuel", "S'il a utilisé au moins 6 de Mouvement : +2 For et +5 Précision pour son prochain combat de la phase"),
  T("Canto", "Écuyer", 6, "manuel", "Après une action (attaque, objet, dialogue…), il peut utiliser le reste de son Mouvement"),
  T("Serment", "Écuyer", 2, "auto", "+10 Précision s'il est adjacent à un personnage principal (un autre que lui s'il en est un)"),
  T("Transport", "Écuyer, Coursier", 6, "special", "Débloque les actions « Récupérer un allié » (un allié adjacent est porté) et « Placer l'allié » (sur une case libre adjacente)"),
  // Coursier
  T("Ailé", "Coursier", 0, "jetons", "+1 jeton Ailé par coup esquivé, maximum 10"),
  T("Barrel Roll", "Coursier", 4, "auto", "Après un combat où il a esquivé au moins une attaque : dépense 4 jetons Ailé pour se déplacer de 3 cases"),
  T("Plumage", "Coursier", 4, "auto", "+1 Esquive par jeton Ailé"),
  A("Piqué", "Coursier", art("lance", [1, 1], "+5 Précision et +5 Esquive", { bonus: { prec: 5, esq: 5 } })),
  // Brute
  A("Fente", "Brute", art("hache", null, "+5 Puissance, −5 Précision", { bonus: { atq: 5, prec: -5 } })),
  T("Rage", "Brute", 6, "auto", "Si PV ≤ 50 % : +3 For et +15 Critique, mais −3 Déf"),
  T("Boost [+10 PV]", "Brute", 4, "boost", "+10 PV max", { stat: "pv", valeur: 10 }),
  // Sauvage
  T("Désespoir", "Sauvage", 6, "auto", "S'il initie un combat avec 50 % de ses PV ou moins : son double coup part juste après sa première attaque, avant la riposte"),
  T("Être des bois", "Sauvage", 4, "auto", "En forêt : +10 Précision et +10 Esquive"),
  T("Forestier", "Chasseur, Sauvage", 2, "auto", "La forêt coûte 1 Mouvement de moins"),
  A("Dépeçage", "Sauvage", art("hache", [1, 1], "efficace contre les Bêtes et les Cavaliers", { efficace: ["bete", "cavalier"] })),
  // Chasseur
  A("Tir au pigeon", "Chasseur", art("arc", [2, 3], "efficace contre les Volants", { efficace: ["volant"] })),
  A("Tir travaillé", "Chasseur", art("arc", [2, 3], "+5 Précision et +2 Puissance", { bonus: { prec: 5, atq: 2 } })),
  A("Tir courbé", "Chasseur", art("arc", [2, 99], "+1 portée", { porteeBonus: 1 })),
  // Scribe
  T("Miracle", "Scribe, Moine", 6, "auto", "S'il a au moins 50 % de ses PV et qu'un coup devrait le tuer, il survit à 1 PV"),
  T("Recueillement", "Scribe", 4, "auto", "Si aucun allié ne lui est adjacent : +3 Mag"),
  A("Séraphin", "Scribe", art("lumiere", [1, 2], "efficace contre les Morts-vivants", { efficace: ["mort-vivant"] })),
  T("Sermon", "Scribe", 2, "auto", "Au début de sa phase, s'il est adjacent à au moins un allié : se soigne de 5 PV"),
  // Apprentie
  T("Lecture", "Apprentie", 2, "auto", "S'il n'a pas agi lors de sa phase précédente : +5 Mag jusqu'à la fin de sa prochaine phase"),
  A("Surcharge", "Apprentie", art("anima", [1, 2], "+3 Puissance", { bonus: { atq: 3 } })),
  A("Tornade", "Apprentie", art("anima", null, "efficace contre les Volants", { efficace: ["volant"], tomes: VENT_TOMES })),
  // Shaman
  T("Esprit", "Shaman", 0, "jetons", "+1 jeton Esprit par attaque magique qui inflige des dégâts, maximum 10"),
  T("Hantise", "Shaman", 4, "auto", "Après un combat où il a subi des dégâts : dépense 4 jetons Esprit, l'adversaire a −10 Esquive et −3 Rés jusqu'au début de la prochaine phase du Shaman"),
  T("Siphon", "Shaman", 4, "special", "Action : dépense 5 jetons Esprit, un ennemi adjacent subit 5 dégâts et il récupère 5 PV"),
  T("Spectre", "Shaman", 6, "manuel", "Dépense 10 jetons Esprit : invoque un spectre qu'il contrôle jusqu'à la fin de la bataille (règles d'invocation à venir)"),
  // Moine
  T("Bénédiction", "Moine", 4, "auto", "Au début de chacune de ses phases, soigne 2 PV à chaque allié adjacent"),
  T("Méditation", "Moine", 2, "auto", "Au début de sa phase, s'il n'a pas combattu depuis la fin de sa phase précédente : se soigne de 5 PV"),
  // Traits communs (toutes classes) : plafond du bonus de soutien reçu (règle du 17/12/2026)
  { nom: "Camaraderie", classes: "", prix: 4, type: "auto", soutien: "B", effet: "Le bonus de soutien reçu peut monter jusqu'à +25 en Esq, Préc et Crit et +7 en Atq, Déf et Rés (au lieu de +15 et +5)" },
  { nom: "Amitié", classes: "", prix: 4, type: "auto", soutien: "A", remplace: "Camaraderie", effet: "Le bonus de soutien reçu peut monter jusqu'à +40 en Esq, Préc et Crit et +10 en Atq, Déf et Rés" }
];

/** Traits retirés par la révision du 18/12/2026 (ils restent sur les fiches mais n'ont plus d'effet). */
export const RETIRED_TRAITS = ["Vétéran", "Fracas", "Boost [+10 Esquive]", "Studieuse", "Chasteté", "Grande corde", "Transport ailé", "Redéploiement"];

/** Traits renommés ou remplacés par la révision : ancien nom → nouveau (les fiches sont mises à jour en 0.8.0). */
export const TRAIT_RENAMES = { "Redéploiement": "Canto", "Transport ailé": "Transport", "Chasteté": "Recueillement", "Grande corde": "Tir courbé" };

/**
 * Pur : mise à jour d'un trait déjà posé sur une fiche (0.8.0). Le prix payé ne change pas (remboursement juste).
 * Renvoie { name?, system } ou null si rien ne change.
 */
export function traitMigration(name, props) {
  const n = String(name ?? "").trim();
  const target = TRAIT_RENAMES[n] ?? n;
  const t = TRAITS.find(x => x.nom === target);
  if (!t) {
    if (!RETIRED_TRAITS.includes(n) || String(props?.effet ?? "").includes("(retiré)")) return null;
    return { system: { effet: `${props?.effet ?? ""} (retiré)`.trim(), type_trait: "manuel" } };
  }
  const system = { classes: t.classes, type_trait: t.type, effet: t.effet };
  const same = target === n && Object.entries(system).every(([k, v]) => props?.[k] === v);
  if (same) return null;
  return target !== n ? { name: target, system } : { system };
}

/** Arts de combat par nom de trait. */
export const ARTS = Object.fromEntries(TRAITS.filter(t => t.art).map(t => [t.nom, t.art]));

/** Seuils et valeurs des traits automatisés (révision du 18/12/2026). */
export const TRAIT_RULES = {
  murBoucliers: { jetons: 8, def: 3 },
  gardeFerme: { def: 2 },
  rage: { atq: 3, crit: 15, def: -3 },
  recueillement: { mag: 3 },
  lecture: { mag: 5 },
  sermon: { pv: 5 },
  benediction: { pv: 2 },
  meditation: { pv: 5 },
  larcin: { or: 5 },
  hantise: { jetons: 4, esq: -10, res: -3 },
  barrelRoll: { jetons: 4, cases: 3 },
  siphon: { jetons: 5, degats: 5, soin: 5 },
  interposition: { jetons: 10 }
};

/** Traits à cocher dans la prévision quand leur condition est remplie : bonus appliqués pendant le combat. */
export const COMBAT_ACTIVATIONS = {
  "Charge": { jeton: null, cout: 0, label: "Charge : +2 For, +5 Préc (a utilisé au moins 6 de Mouvement)", bonus: { for: 2, prec: 5 } }
};

/* ------------------------------------------------------------------ */
/*  Terrain (validé le 25/11/2026)                                     */
/* ------------------------------------------------------------------ */
export const TERRAINS = {
  plaine:   { label: "Plaine",        esq: 0,  def: 0 },
  route:    { label: "Route",         esq: 0,  def: 0 },
  pont:     { label: "Pont",          esq: 0,  def: 0 },
  foret:    { label: "Forêt",         esq: 15, def: 1 },
  colline:  { label: "Colline",       esq: 20, def: 1 },
  fort:     { label: "Fort",          esq: 15, def: 2, soin: 0.1 },
  trone:    { label: "Trône",         esq: 20, def: 3, soin: 0.1 },
  porte:    { label: "Porte",         esq: 20, def: 3, soin: 0.1 },
  village:  { label: "Village",       esq: 5,  def: 0 },
  riviere:  { label: "Rivière",       esq: 0,  def: 0 },
  gue:      { label: "Gué",           esq: 0,  def: 0 },
  montagne: { label: "Montagne",      esq: 25, def: 2 },
  eau:      { label: "Eau profonde",  esq: 0,  def: 0 },
  mur:      { label: "Mur",           esq: 0,  def: 0 }
};

/** Couleurs du filtre de terrain (affichage local, bouton calques des outils des jetons). */
export const TERRAIN_COLORS = {
  plaine:   0xb8d98a,
  route:    0xd9b77a,
  pont:     0x9c6b3c,
  foret:    0x1f8a3a,
  colline:  0xb3a33a,
  fort:     0x8e5bd6,
  trone:    0xffcf3d,
  porte:    0xc0392b,
  village:  0xf08a24,
  riviere:  0x4aa8ff,
  gue:      0x7fe0e0,
  montagne: 0x6e4a2a,
  eau:      0x1a3fb0,
  mur:      0x2b2b2b
};

/** Mots-clés reconnus dans le nom d'une Région (sans accents, en minuscules). L'ordre compte. */
export const TERRAIN_KEYWORDS = [
  ["eau profonde", "eau"], ["mer", "eau"], ["lac", "eau"],
  ["foret", "foret"], ["bois", "foret"], ["bosquet", "foret"],
  ["colline", "colline"],
  ["fort", "fort"], ["grenier", "fort"],
  ["trone", "trone"],
  ["porte", "porte"],
  ["village", "village"], ["maison", "village"], ["eglise", "village"],
  ["riviere", "riviere"], ["ruisseau", "riviere"],
  ["gue", "gue"],
  ["montagne", "montagne"],
  ["mur", "mur"], ["batiment", "mur"], ["palissade", "mur"],
  ["pont", "pont"], ["route", "route"], ["plaine", "plaine"]
];

export const PROFILES = {
  pied:       "À pied",
  lourd:      "Lourd",
  monte:      "Monté",
  montelourd: "Monté lourd",
  volant:     "Volant"
};

// null = infranchissable
export const MOVE_COSTS = {
  plaine:   { pied: 1, lourd: 1, monte: 1, montelourd: 1, volant: 1 },
  route:    { pied: 1, lourd: 1, monte: 1, montelourd: 1, volant: 1 },
  pont:     { pied: 1, lourd: 1, monte: 1, montelourd: 1, volant: 1 },
  trone:    { pied: 1, lourd: 1, monte: 1, montelourd: 1, volant: 1 },
  porte:    { pied: 1, lourd: 1, monte: 1, montelourd: 1, volant: 1 },
  village:  { pied: 1, lourd: 1, monte: 1, montelourd: 1, volant: 1 },
  fort:     { pied: 2, lourd: 2, monte: 2, montelourd: 2, volant: 1 },
  foret:    { pied: 2, lourd: 2, monte: 3, montelourd: 4, volant: 1 },
  colline:  { pied: 3, lourd: 4, monte: 4, montelourd: 4, volant: 1 },
  riviere:  { pied: 4, lourd: 5, monte: 5, montelourd: null, volant: 1 },
  gue:      { pied: 4, lourd: 5, monte: 5, montelourd: null, volant: 1 },
  montagne: { pied: 5, lourd: null, monte: null, montelourd: null, volant: 1 },
  eau:      { pied: null, lourd: null, monte: null, montelourd: null, volant: 1 },
  mur:      { pied: null, lourd: null, monte: null, montelourd: null, volant: null }
};

/* ------------------------------------------------------------------ */
/*  Progression                                                        */
/* ------------------------------------------------------------------ */
export const MAX_LEVEL = 40;
/** Au niveau 1 : 3 points de stats libres (2 PV = 1 point) et 4 dés libres (réglage du module). */
export const FREE_POINTS = 3;
export const FREE_DICE = 4;
/* ------------------------------------------------------------------ */
/*  Soutiens (règle du 17/12/2026)                                     */
/* ------------------------------------------------------------------ */
/** Rangs de soutien, du plus faible au plus fort. */
export const SUPPORT_RANKS = ["C", "B", "A", "S"];
/** Multiplicateur du profil selon le rang de la relation. */
export const SUPPORT_MULTIPLIERS = { C: 1, B: 1.5, A: 2, S: 2.5 };
/**
 * Lignes du profil de soutien : ce que l'unité offre à ses partenaires.
 * par = bonus par point et par multiplicateur ; famille = plafond qui s'applique (taux : Esq/Préc/Crit, stat : Atq/Déf/Rés).
 */
export const SUPPORT_LINES = {
  esq: { label: "Esquive", court: "Esq", par: 3, famille: "taux", stats: ["esq"] },
  prec: { label: "Précision", court: "Préc", par: 3, famille: "taux", stats: ["prec"] },
  crit: { label: "Critique", court: "Crit", par: 3, famille: "taux", stats: ["crit"] },
  pui: { label: "Puissance (For/Mag)", court: "Atq", par: 1, famille: "stat", stats: ["atq"] },
  pro: { label: "Protection (Déf/Rés)", court: "Déf/Rés", par: 1, famille: "stat", stats: ["def", "res"] }
};
/** Profil fixé à la création : 5 points, 3 au plus par ligne. */
export const SUPPORT_PROFILE_POINTS = 5;
export const SUPPORT_LINE_MAX = 3;
/** Distance maximale (en cases) entre une unité et ses partenaires de soutien. */
export const SUPPORT_RANGE = 2;
/** Jauge : points pour passer au rang suivant (la jauge se vide à chaque rang ; réglage « Seuils des jauges »). */
export const SUPPORT_THRESHOLDS = { C: 30, B: 45, A: 60, S: 75 };
/** Gains de points : combat ou sceptre à 2 cases, fin de chapitre (partenaires déployés), groupe de soutien du MJ. */
export const SUPPORT_GAINS = { action: 1, chapter: 5, group: 15 };
/** Bonus maximum qu'une unité peut recevoir de tous ses partenaires réunis, selon ses traits. */
export const SUPPORT_CAPS = [
  { trait: "Amitié", taux: 40, stat: 10 },
  { trait: "Camaraderie", taux: 25, stat: 7 },
  { trait: null, taux: 15, stat: 5 }
];
/** Surcoût d'un trait « Requis » absent de la fiche. */
export const TRAIT_REQUIRED_SURCHARGE = 2;

/** Seuils de jauge lus dans un texte « 30/45/60/75 » (valeurs par défaut si le texte est invalide). */
export function parseSupportThresholds(text) {
  const n = String(text ?? "").split(/[\/,;\s]+/).map(Number).filter(v => Number.isFinite(v) && v > 0);
  if (n.length !== SUPPORT_RANKS.length) return { ...SUPPORT_THRESHOLDS };
  return Object.fromEntries(SUPPORT_RANKS.map((r, i) => [r, Math.round(n[i])]));
}

/** Référence de points de maîtrise par tranche de niveaux. */
export function masteryReference(level) {
  if (level <= 9) return 2;
  if (level <= 19) return 4;
  if (level <= 29) return 5;
  return 6;
}
/** Dés maximum par stat selon le niveau. */
export function maxDicePerStat(level) {
  if (level <= 9) return 3;
  if (level <= 19) return 6;
  if (level <= 30) return 9;
  return 12;
}
/** Emplacements de traits : 4, puis +2 aux niveaux 10, 20, 30, 40. */
export function traitSlots(level) {
  return 4 + 2 * Math.min(4, Math.floor(level / 10));
}

/* ------------------------------------------------------------------ */
/*  Blessures                                                          */
/* ------------------------------------------------------------------ */
/** Malus par blessure selon le palier de classe : −3 (I), −5 (II), −7 (III et élite). */
export const WOUND_MALUS = { 1: 3, 2: 5, 3: 7 };
/** Blessures supportées : la mort survient à la blessure suivante. */
export const WOUND_LIMIT = { principal: 3, secondaire: 2 };
/** Personnage principal (lord) : meilleure croissance (dés libres en plus) et PV de départ en plus. */
export const LORD_BONUS = { des: 2, pv: 3 };

/* ------------------------------------------------------------------ */
/*  États                                                              */
/* ------------------------------------------------------------------ */
export const STATUS = {
  bouclier: { id: "fe-bouclier", name: "Jetons Bouclier", img: `${MODULE_PATH}/assets/status/bouclier.svg`, prop: "jet_bouclier" },
  aile:     { id: "fe-aile",     name: "Jetons Ailé",     img: `${MODULE_PATH}/assets/status/aile.svg`,     prop: "jet_aile" },
  esprit:   { id: "fe-esprit",   name: "Jetons Esprit",   img: `${MODULE_PATH}/assets/status/esprit.svg`,   prop: "jet_esprit" },
  blessure: { id: "fe-blessure", name: "Blessures",       img: `${MODULE_PATH}/assets/status/blessure.svg`, prop: "blessures" },
  silence:  { id: "fe-silence",  name: "Silence",         img: `${MODULE_PATH}/assets/status/silence.svg` },
  poison:   { id: "fe-poison",   name: "Empoisonné",      img: `${MODULE_PATH}/assets/status/poison.svg` },
  sommeil:  { id: "fe-sommeil",  name: "Endormi",         img: `${MODULE_PATH}/assets/status/sommeil.svg` },
  folie:    { id: "fe-folie",    name: "Folie",           img: `${MODULE_PATH}/assets/status/folie.svg` },
  bonus:    { id: "fe-bonus",    name: "Bonus temporaire", img: `${MODULE_PATH}/assets/status/bonus.svg` },
  malus:    { id: "fe-malus",    name: "Malus temporaire", img: `${MODULE_PATH}/assets/status/malus.svg` }
};
export const TOKEN_MAX = 10;

/* ------------------------------------------------------------------ */
/*  Types d'unité : rôle, camp et anneau dynamique du jeton            */
/* ------------------------------------------------------------------ */
// disposition : 1 amical, 0 neutre, -1 hostile
export const UNIT_ROLES = {
  principal:  { label: "Personnage principal (joueur)",  disposition: 1,  ring: "#1fdaff" },
  secondaire: { label: "Personnage secondaire (joueur)", disposition: 1,  ring: "#1fdaff" },
  neutre:     { label: "Neutre ou allié (secondaire)",   disposition: 0,  ring: "#73ff00" },
  ennemi:     { label: "Ennemi (secondaire)",            disposition: -1, ring: "#ff0000" }
};
/** Jeton à taille normale ; c'est le portrait qui rétrécit dans l'anneau (Subject Scale Correction). */
export const TOKEN_SCALE = 1;
export const RING_SUBJECT_SCALE = 0.85;

/* ------------------------------------------------------------------ */
/*  Animations JB2A (premier chemin trouvé dans la base Sequencer)     */
/* ------------------------------------------------------------------ */
/**
 * Délai (ms) entre le début de l'animation d'arme et le moment où le coup porte : son, chiffres, tremblement.
 * Réglable par type dans « Moment de l'impact (JSON) », plus un décalage global.
 */
export const DEFAULT_IMPACT_DELAYS = {
  epee: 500, lance: 500, hache: 600, arc: 700, anima: 750, lumiere: 750, tenebres: 750, sceptre: 500, defaut: 500
};

export const DEFAULT_ANIMATIONS = {
  epee: ["jb2a.sword.melee.01.white", "jb2a.shortsword.melee.01.white", "jb2a.melee_generic.slash.01.orange"],
  lance: ["jb2a.spear.melee.01.white", "jb2a.melee_generic.piercing.01.orange", "jb2a.melee_generic.slash.01.orange"],
  hache: ["jb2a.handaxe.melee.standard.white", "jb2a.greataxe.melee.standard.white", "jb2a.melee_generic.slash.01.orange"],
  arc: ["jb2a.arrow.physical.white.01", "jb2a.arrow.physical.white"],
  anima: ["jb2a.fire_bolt.orange", "jb2a.fire_bolt"],
  lumiere: ["jb2a.guiding_bolt.01.yellowblue", "jb2a.guiding_bolt", "jb2a.magic_missile"],
  tenebres: ["jb2a.eldritch_blast.purple", "jb2a.eldritch_blast", "jb2a.ray_of_enfeeblement"],
  critique: ["jb2a.impact.ground_crack.orange.01", "jb2a.impact.004.orange", "jb2a.impact.orange"],
  critique_charge: ["jb2a.extras.tmfx.outpulse.circle.01.fast", "jb2a.energy_strands.overlay.orange.01", "jb2a.static_electricity.01.orange", "jb2a.divine_smite.caster.reversed.orange"],
  rate: [], // vide : le texte flottant « Raté » suffit (ex. ["jb2a.ui.miss.white"] pour ajouter l'animation JB2A)
  soin: ["jb2a.healing_generic.200px.green", "jb2a.healing_generic", "jb2a.cure_wounds.400px.blue"],
  silence: ["jb2a.markers.light.complete.purple", "jb2a.markers.light"]
};
