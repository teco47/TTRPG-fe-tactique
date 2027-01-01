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
export const RANKS = ["D", "C", "B", "A", "S"];
/** Bonus du rang d'arme (0.20.0) : le rang D ne donne rien, il ne compte que pour le triangle. */
export const RANK_BONUS = {
  D: { atq: 0, prec: 0, crit: 0 }, C: { atq: 2, prec: 5, crit: 2 }, B: { atq: 4, prec: 10, crit: 4 },
  A: { atq: 6, prec: 15, crit: 6 }, S: { atq: 10, prec: 25, crit: 10 }
};

export const WEAPON_TYPES = {
  epee:     { label: "Épée",     magic: false, color: "rouge", icon: "icone-ep.png" },
  lance:    { label: "Lance",    magic: false, color: "bleu",  icon: "icone-la.png" },
  hache:    { label: "Hache",    magic: false, color: "vert",  icon: "icone-ha.png" },
  arc:      { label: "Arc",      magic: false, color: null,    icon: "icone-ar.png" },
  lumiere:  { label: "Lumière",  magic: true,  color: "rouge", icon: "icone-lu.png" },
  anima:    { label: "Anima",    magic: true,  color: "vert",  icon: "icone-an.png" },
  tenebres: { label: "Ténèbres", magic: true,  color: "bleu",  icon: "icone-te.png" },
  sceptre:  { label: "Sceptre",  magic: true,  color: null,    icon: "icone-sc.png" },
  // 0.17.0 : arme des invocations (Spectre du Shaman), hors triangle ; invocation : masquée des fiches qui n'y ont pas de rang
  griffe:   { label: "Griffe",   magic: false, color: null,    icon: "icone-gr.png", invocation: true }
};

/** Rouge bat vert, vert bat bleu, bleu bat rouge. */
export const TRIANGLE_BEATS = { rouge: "vert", vert: "bleu", bleu: "rouge" };
/**
 * Triangle des armes selon le rang de l'unité (25/11/2026) : l'unité avantagée gagne le bonus de SON rang dans le type
 * d'arme qu'elle utilise, l'unité désavantagée subit le malus du rang de l'ADVERSAIRE dans le type de son arme.
 */
export const TRIANGLE_BY_RANK = {
  D: { atq: 2, prec: 4 }, C: { atq: 4, prec: 8 },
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
 * malus : la cible touchée subit un malus (malus: [stat, valeur]), dégressif sauf pour le Mouvement (jusqu'au début de la prochaine phase du lanceur) ;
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
  ["Épée bronze", "epee", 4, 95, null, 0, 50, 200, "D", { base: true }],
  ["Épée fer", "epee", 7, 90, 0, 1, 40, 350, "D", { base: true }],
  ["Épée acier", "epee", 10, 85, 0, 2, 30, 500, "C", { base: true }],
  ["Épée argent", "epee", 13, 80, 0, 3, 20, 1000, "A", { base: true }],
  ["Épée fine", "epee", 5, 95, 5, 0, 30, 250, "D"],
  ["Cuiracide", "epee", 9, 80, 0, 4, 20, 500, "D", { efficace: "blinde", effet: "Efficace contre les unités blindées" }],
  ["Épée longue", "epee", 8, 85, 0, 4, 20, 500, "D", { efficace: "cavalier", effet: "Efficace contre les cavaliers" }],
  ["Dague", "epee", 6, 80, 25, 0, 20, 500, "D"],
  ["Dague de jet", "epee", 6, 70, 10, 1, 20, 650, "C", { portee: P12, effet: "Portée 1-2" }],
  ["Épée-lumière", "epee", 10, 70, 0, 3, 25, 1500, "B", { portee: P12, special: "magique", effet: "Magique : Mag contre la Rés" }],
  ["Fer létal", "epee", 10, 75, 35, 1, 20, 1250, "B"],
  ["Brise-lance", "epee", 10, 75, 0, 3, 15, 900, "B", inverse("lances", "haches")],
  ["Dracocide", "epee", 8, 80, 0, 3, 20, 1250, "B", { efficace: "dragon", effet: "Efficace contre les dragons" }],
  ["Épée dual", "epee", 8, 75, 5, 4, 30, 2000, "A", DUAL],
  ["Épée runique", "epee", 14, 60, 5, 5, 20, 2500, "A", { portee: P12, special: "magique", effet: "Magique : Mag contre la Rés" }],
  // Lances
  ["Lance bronze", "lance", 5, 90, null, 1, 50, 200, "D", { base: true }],
  ["Lance fer", "lance", 8, 85, 0, 2, 40, 350, "D", { base: true }],
  ["Lance acier", "lance", 11, 80, 0, 3, 30, 500, "C", { base: true }],
  ["Lance argent", "lance", 14, 75, 0, 4, 20, 1000, "A", { base: true }],
  ["Lance fine", "lance", 6, 90, 5, 1, 30, 250, "D"],
  ["Caballucide", "lance", 9, 80, 0, 5, 20, 500, "D", { efficace: "cavalier", effet: "Efficace contre les cavaliers" }],
  ["Épieu lourd", "lance", 10, 75, 0, 5, 20, 500, "D", { efficace: "blinde", effet: "Efficace contre les unités blindées" }],
  ["Javelot", "lance", 7, 75, 0, 3, 20, 500, "D", { portee: P12, effet: "Portée 1-2" }],
  ["Petit épieu", "lance", 10, 70, 0, 4, 20, 650, "C", { portee: P12, effet: "Portée 1-2" }],
  ["Épieu", "lance", 13, 65, 0, 5, 20, 2000, "A", { portee: P12, effet: "Portée 1-2" }],
  ["Lance létale", "lance", 11, 70, 35, 2, 20, 1250, "B"],
  ["Brise-hache", "lance", 11, 70, 0, 4, 15, 900, "B", inverse("haches", "épées")],
  ["Lance dual", "lance", 9, 70, 5, 5, 30, 2000, "A", DUAL],
  // Haches
  ["Hache bronze", "hache", 6, 80, null, 2, 50, 200, "D", { base: true }],
  ["Hache fer", "hache", 9, 75, 0, 3, 40, 350, "D", { base: true }],
  ["Hache acier", "hache", 12, 70, 0, 4, 30, 500, "C", { base: true }],
  ["Hache argent", "hache", 15, 65, 0, 5, 20, 1000, "A", { base: true }],
  ["Hallebarde", "hache", 10, 70, 0, 6, 20, 500, "D", { efficace: "cavalier", effet: "Efficace contre les cavaliers" }],
  ["Massue", "hache", 11, 65, 0, 6, 20, 500, "D", { efficace: "blinde", effet: "Efficace contre les unités blindées" }],
  ["Hache noire", "hache", 18, 55, 0, 5, 20, 500, "D", { special: "diabolique", effet: `Quand elle touche : 1 chance sur 4 (${HACHE_NOIRE_CHANCE} %) que le coup frappe son porteur` }],
  ["Bipenne", "hache", 8, 65, 0, 4, 20, 500, "D", { portee: P12, effet: "Portée 1-2" }],
  ["Hache létale", "hache", 12, 60, 35, 3, 20, 1250, "B"],
  ["Brise-lame", "hache", 12, 60, 0, 5, 15, 900, "B", inverse("épées", "lances")],
  ["Tomahawk", "hache", 14, 55, 0, 6, 20, 2000, "A", { portee: P12, effet: "Portée 1-2" }],
  ["Hache dual", "hache", 10, 60, 5, 6, 30, 2000, "A", DUAL],
  // Arcs (portée 2 par défaut)
  ["Arc bronze", "arc", 4, 90, null, 0, 50, 200, "D", { base: true }],
  ["Arc fer", "arc", 7, 85, 0, 1, 40, 350, "D", { base: true }],
  ["Arc acier", "arc", 10, 80, 0, 2, 30, 500, "C", { base: true }],
  ["Arc argent", "arc", 13, 75, 0, 3, 20, 1000, "A", { base: true }],
  ["Arc court", "arc", 6, 75, 0, 2, 20, 500, "D", { portee: P12, effet: "Portée 1-2 : peut tirer au contact" }],
  ["Arc long", "arc", 6, 75, 0, 2, 20, 500, "D", { portee: [2, 3], effet: "Portée 2-3" }],
  ["Arc venin", "arc", 5, 80, 0, 1, 20, 650, "C", { special: "poison", effet: `Empoisonne la cible touchée : ${POISON.degats} PV au début de chacune de ses phases pendant ${POISON.tours} tours (jamais sous 1 PV)` }],
  ["Arc létal", "arc", 10, 70, 35, 1, 20, 1250, "B"],
  ["Arc dual", "arc", 8, 70, 5, 4, 30, 2000, "A", DUAL],
  // Balistes : posées sur la carte par le MJ
  ["Baliste", "arc", 10, 70, 0, 9, 5, 0, "D", { ...SIEGE, effet: "Baliste : portée 3-10, pas de riposte" }],
  ["Baliste-fer", "arc", 14, 60, 0, 9, 5, 0, "D", { portee: [3, 15], sansRiposte: true, effet: "Baliste : portée 3-15, pas de riposte" }],
  ["Baliste létale", "arc", 14, 65, 10, 9, 5, 0, "D", { ...SIEGE, effet: "Baliste : portée 3-10, pas de riposte" }],
  // Invocations (0.17.0) : ne se vendent pas (prix 0)
  ["Griffe spectrale", "griffe", 6, 80, 5, 1, 99, 0, "D", { special: "infinie", effet: "Arme du Spectre : durabilité infinie" }]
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
  ["Flamme", "anima", "D", 6, 90, 0, 1, 50, 250, { base: true }],
  ["Brasier", "anima", "D", 9, 85, 0, 2, 40, 450],
  ["Incinération", "anima", "C", 12, 80, 0, 3, 30, 650],
  ["Bolganone", "anima", "A", 15, 75, 0, 4, 20, 1250],
  ["Bourrasque", "anima", "D", 4, 100, 0, 0, 50, 250, { base: true }],
  ["Vent", "anima", "D", 7, 95, 5, 1, 40, 450],
  ["Tempête", "anima", "C", 10, 90, 10, 2, 30, 650],
  ["Excalibur", "anima", "A", 13, 85, 15, 3, 20, 1250],
  ["Foudre", "anima", "D", 5, 85, 5, 1, 50, 250, { base: true }],
  ["Orage", "anima", "D", 8, 80, 10, 2, 40, 450, { portee: P13, effet: "Portée 1-3" }],
  ["Thoron", "anima", "C", 11, 75, 15, 3, 30, 650, { portee: P13, effet: "Portée 1-3" }],
  ["Fulguration", "anima", "A", 14, 60, 20, 7, 5, 1350, { ...SIEGE, effet: "Siège : portée 3-10, pas de riposte" }],
  // Lumière
  ["Éclat", "lumiere", "D", 5, 100, 0, 2, 50, 250, { base: true }],
  ["Rayon", "lumiere", "D", 8, 95, 0, 3, 40, 450],
  ["Aura", "lumiere", "C", 11, 90, 0, 4, 30, 650],
  ["Divin", "lumiere", "A", 14, 85, 0, 5, 20, 1250],
  ["Flash", "lumiere", "D", 5, 90, 0, 2, 30, 600, { special: "malus", malus: ["prec", -15], effet: "La cible touchée a −15 Préc (dégressif)" }],
  ["Dôme", "lumiere", "D", 0, 0, 0, 2, 10, 450, {
    portee: P13, special: "dome", bonusDef: 5, bonusRes: 5,
    effet: `Ne peut pas attaquer. Équipé : +5 Déf et +5 Rés. Dôme protecteur : invoque un obstacle de ${DOME_OBSTACLE.pv} + ${DOME_OBSTACLE.parMag} × Mag PV sur une case libre à portée 1-3, jusqu'à sa destruction (pas de Déf ni de Rés, n'esquive pas, ne subit ni double ni critique, ne riposte pas). −${DOME_OBSTACLE.cout} durabilité par invocation`
  }],
  ["Aegis", "lumiere", "C", 8, 85, 0, 4, 30, 800, { special: "aegis", effet: "Quand le porteur engage un combat : +5 Déf et +5 Rés (dégressifs) aux alliés qui lui sont adjacents" }],
  ["Purge", "lumiere", "B", 10, 70, 5, 7, 5, 1300, { ...SIEGE, effet: "Siège : portée 3-10, pas de riposte" }],
  ["Requiem", "lumiere", "A", 14, 85, 0, 5, 5, 2500, { special: "requiem", effet: `Équipé : une fois par combat, un coup mortel laisse le porteur à ${REQUIEM.pv} PV et il riposte aussitôt avec Pui × ${REQUIEM.pui}, à n'importe quelle distance ; puis le combat reprend` }],
  // Ténèbres
  ["Miasme", "tenebres", "D", 7, 80, 0, 3, 50, 250, { base: true }],
  ["Flux", "tenebres", "D", 10, 75, 0, 4, 40, 450],
  ["Mort", "tenebres", "C", 13, 70, 0, 5, 30, 650],
  ["Fenrir", "tenebres", "A", 16, 65, 0, 6, 20, 1250],
  ["Fange", "tenebres", "D", 5, 80, 0, 3, 30, 600, { portee: P13, special: "malus", malus: ["def", -3], effet: "Portée 1-3. La cible touchée a −3 Déf (dégressif)" }],
  ["Nuée", "tenebres", "D", 5, 80, 0, 3, 30, 600, { portee: P13, special: "malus", malus: ["vit", -3], effet: "Portée 1-3. La cible touchée a −3 Vit (dégressif)" }],
  ["Banshee", "tenebres", "C", 8, 75, 0, 4, 20, 800, { special: "malus", malus: ["mvt", -2], effet: `La cible touchée a −2 Mouvement ${UNTIL_NEXT}` }],
  ["Nosferatu", "tenebres", "C", 8, 75, 0, 4, 20, 800, { special: "nosferatu", effet: "Rend en PV les dégâts infligés" }],
  ["Luna", "tenebres", "C", 0, 80, 0, 4, 25, 800, { special: "luna", effet: "Ignore la Résistance ; ne double jamais" }],
  ["Éclipse", "tenebres", "B", 0, 25, 0, 4, 5, 1300, { ...SIEGE, special: "eclipse", effet: "Siège : portée 3-10, pas de riposte ; réduit les PV de la cible de moitié" }]
].map(([nom, type, rang, pui, prec, crit, poids, dur, prix, o = {}]) => catalogWeapon({ nom, type, pui, prec, crit, poids, dur, prix, rang }, o));

// [nom, rang, effet (clé), soin de base, portée min, portée max (« mag » = Mag / 2, arrondi à l'inférieur, au moins 1), dur, prix, description]
// Les sceptres d'altération touchent toujours, sauf une cible insensible (mot-clé Insensible).
export const STAVES = [
  ["Soin", "D", "soin", 10, 1, 1, 30, 400, "Soigne 10 + Mag/2 PV"],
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
  ["Eau bénite", "bonus", 5, 3, 1000, "+5 Rés (dégressif)", { stat: "res" }],
  ["Peau de pierre", "bonus", 5, 3, 1000, "+5 Déf (dégressif)", { stat: "def" }],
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
/*  Classes de base (bonus et dés de la 0.23.0)                        */
/* ------------------------------------------------------------------ */
// stats après modificateurs de classe, avant les 3 points libres (base 20 PV / 5 depuis la 0.23.0)
// Budget : la stat d'attaque inutile (Mag des classes physiques, For des mages et du Moine) est à −2 et ne compte pas
// (le Sauvage, qui peut devenir Druide, y met 1 point : Mag −1) ;
// les 6 autres (PV/2, attaque, Déf, Rés, Tech, Vit) totalisent +5 à pied et +3 monté ou volant. Deux d10 par classe.
export const CLASSES = {
  "Soldat":     { pv: 24, for: 6, mag: 3, def: 7, res: 4, tech: 6, vit: 5, des: ["def", "pv"], armes: ["lance"], depart: "Lance bronze", mvt: 4, traitDefaut: "Bouclier" },
  "Écuyer":     { pv: 22, for: 7, mag: 3, def: 6, res: 3, tech: 5, vit: 6, des: ["for", "vit"], armes: ["lance"], depart: "Lance bronze", mvt: 6, traitDefaut: "Canto inférieur", motsCles: ["cavalier"] },
  "Coursier":   { pv: 22, for: 5, mag: 3, def: 4, res: 4, tech: 7, vit: 7, des: ["vit", "for"], armes: ["lance"], depart: "Lance bronze", mvt: 6, traitDefaut: "Ailé, Canto inférieur", motsCles: ["volant"] },
  "Chasseur":   { pv: 22, for: 7, mag: 3, def: 3, res: 5, tech: 7, vit: 7, des: ["tech", "for"], armes: ["arc"], depart: "Arc bronze", mvt: 4 },
  "Voleur":     { pv: 22, for: 6, mag: 3, def: 4, res: 5, tech: 7, vit: 7, des: ["tech", "vit"], armes: ["epee"], depart: "Épée bronze", mvt: 4 },
  "Brute":      { pv: 24, for: 7, mag: 3, def: 7, res: 5, tech: 4, vit: 5, des: ["for", "pv"], armes: ["hache"], depart: "Hache bronze", mvt: 4 },
  "Mercenaire": { pv: 22, for: 6, mag: 3, def: 6, res: 3, tech: 7, vit: 7, des: ["for", "tech"], armes: ["epee"], depart: "Épée bronze", mvt: 4 },
  "Prêtre":     { pv: 22, for: 3, mag: 7, def: 3, res: 7, tech: 6, vit: 6, des: ["mag", "vit"], armes: ["lumiere"], depart: "Éclat", mvt: 4 },
  "Sauvage":    { pv: 24, for: 7, mag: 4, def: 4, res: 4, tech: 5, vit: 7, des: ["for", "vit"], armes: ["hache"], depart: "Hache bronze", mvt: 4 },
  "Moine":      { pv: 22, for: 3, mag: 7, def: 4, res: 7, tech: 5, vit: 6, des: ["res", "mag"], armes: ["sceptre"], depart: "Soin", mvt: 4 },
  "Apprentie":  { pv: 22, for: 3, mag: 7, def: 3, res: 6, tech: 7, vit: 6, des: ["mag", "tech"], armes: ["anima"], depart: "Flamme", mvt: 4 },
  "Shaman":     { pv: 24, for: 3, mag: 7, def: 5, res: 7, tech: 5, vit: 4, des: ["mag", "pv"], armes: ["tenebres"], depart: "Miasme", mvt: 4, traitDefaut: "Esprit" }
};

/* ------------------------------------------------------------------ */
/*  Classes avancées (révision validée par Teco les 18-19/12/2026)     */
/* ------------------------------------------------------------------ */
// Même budget que les classes de base depuis la 0.23.0 : +5 (+3 monté ou volant), 2 PV = 1 point, et deux d10.
// mods : bonus de promotion, ajoutés aux modificateurs de la classe de base (qui reste dans son emplacement).
// mvt : Mouvement de la classe (remplace celui de la classe de base). de : classes de base qui y mènent.
// traitsDefaut : traits gratuits posés à la promotion. promotions : classes d'élite (pas encore écrites).
// Rang offert dans les types d'arme de la classe : D, comme les classes de base (les rangs C, B, A s'achètent en PM).
/** PV offerts par chaque promotion, en plus du budget de la classe (0.23.2) : les classes fragiles gagnent trop peu de PV avec leurs dés. */
export const PROMOTION_HP = 3;
// CM : bonus du budget ; les PV de promotion s'y ajoutent ici, donc « mods » est le total que reçoit l'unité.
const CM = (pv, f, mag, def, res, tech, vit) => ({ pv: pv + PROMOTION_HP, for: f, mag, def, res, tech, vit });
export const ADVANCED_CLASSES = {
  "Chevalier":          { mods: CM(4, 1, 0, 2, -1, 0, 1), des: ["def", "for"], armes: ["lance"], mvt: 4, motsCles: ["blinde"], traitsDefaut: ["Carapace"], de: ["Soldat"], promotions: ["Général", "Grand Chevalier", "Hallebardier"] },
  "Cavalier":           { mods: CM(2, 1, 0, 1, 0, 0, 0), des: ["for", "def"], armes: ["lance"], mvt: 7, motsCles: ["cavalier"], traitsDefaut: ["Canto"], de: ["Soldat", "Écuyer"], promotions: ["Général", "Grand Chevalier", "Archer monté", "Paladin"] },
  "Assassin":           { mods: CM(0, 2, 0, 0, 0, 1, 2), des: ["vit", "for"], armes: ["epee"], mvt: 6, motsCles: [], traitsDefaut: [], de: ["Voleur", "Mercenaire"], promotions: ["Ombre", "Seigneur des serres", "Sorcelâme", "Bretteur"] },
  "Lancier":            { mods: CM(2, 2, 0, 1, 0, 1, 0), des: ["for", "tech"], armes: ["lance"], mvt: 5, motsCles: [], traitsDefaut: [], de: ["Soldat"], promotions: ["Général", "Maître d'arme", "Héraut", "Hallebardier"] },
  "Archer":             { mods: CM(2, 1, 0, 0, 0, 2, 1), des: ["tech", "for"], armes: ["arc"], mvt: 5, motsCles: [], traitsDefaut: [], de: ["Chasseur", "Voleur"], promotions: ["Archer monté", "Seigneur des serres", "Tireur d'élite", "Maître d'arme"] },
  "Épéiste":            { mods: CM(2, 1, 0, 0, 0, 1, 2), des: ["vit", "tech"], armes: ["epee"], mvt: 5, motsCles: [], traitsDefaut: [], de: ["Mercenaire"], promotions: ["Ombre", "Maître d'arme", "Sorcelâme", "Bretteur"] },
  "Chevalier Pégase":   { mods: CM(0, 0, 0, 0, 1, 0, 2), des: ["vit", "res"], armes: ["lance"], mvt: 7, motsCles: ["volant", "cavalier"], traitsDefaut: ["Canto", "Vent arrière"], de: ["Écuyer", "Coursier"], promotions: ["Paladin", "Chevalier faucon", "Monteur de licorne", "Seigneur vouivre"] },
  "Héros":              { mods: CM(2, 1, 0, 1, 0, 1, 1), des: ["for", "tech"], armes: ["epee", "hache"], mvt: 5, motsCles: [], traitsDefaut: [], de: ["Brute", "Mercenaire"], promotions: ["Grand Chevalier", "Parangon", "Tyran", "Chevalier noir"] },
  "Monteur de hibou":   { mods: CM(0, 0, 0, 0, 0, 2, 1), des: ["tech", "vit"], armes: ["epee", "arc"], mvt: 7, motsCles: ["volant"], traitsDefaut: ["Canto"], de: ["Coursier", "Chasseur"], promotions: ["Seigneur des serres", "Chevalier faucon", "Augure céleste"] },
  "Guerrier":           { mods: CM(4, 3, 0, 0, 0, 0, 0), des: ["for", "pv"], armes: ["hache", "arc"], mvt: 5, motsCles: [], traitsDefaut: [], de: ["Chasseur", "Brute"], promotions: ["Maître d'arme", "Tireur d'élite", "Général", "Ravageur"] },
  "Berserker":          { mods: CM(2, 3, 0, 0, 0, 0, 1), des: ["for", "vit"], armes: ["hache"], mvt: 5, motsCles: [], traitsDefaut: ["Frénésie"], de: ["Brute", "Sauvage"], promotions: ["Tyran", "Ravageur"] },
  "Prêtre de bataille": { mods: CM(2, 2, 1, 1, 0, 0, 0), des: ["for", "mag"], armes: ["hache", "lumiere"], mvt: 5, motsCles: [], traitsDefaut: [], de: ["Prêtre", "Brute"], promotions: ["Héraut", "Parangon"] },
  "Chevalier vouivre":  { mods: CM(2, 2, 0, 1, -1, 0, 0), des: ["for", "def"], armes: ["hache"], mvt: 7, motsCles: ["volant", "dragon"], traitsDefaut: ["Canto", "Écailles"], de: ["Coursier", "Sauvage"], promotions: ["Tyran", "Seigneur vouivre", "Belliciste"] },
  "Occultiste":         { mods: CM(2, 0, 2, 0, 1, 1, 0), des: ["mag", "res"], armes: ["tenebres"], mvt: 5, motsCles: [], traitsDefaut: ["Âme liée"], de: ["Shaman"], promotions: ["Belliciste", "Chevalier noir", "Invocateur"] },
  "Druide":             { mods: CM(2, 0, 2, 1, 1, 0, 0), des: ["mag", "def"], armes: ["anima", "tenebres"], mvt: 5, motsCles: [], traitsDefaut: ["Communion"], de: ["Sauvage", "Apprentie", "Shaman"], promotions: ["Chevalier noir", "Invocateur", "Sage"] },
  "Mage":               { mods: CM(0, 0, 2, 0, 0, 2, 1), des: ["mag", "tech"], armes: ["anima"], mvt: 5, motsCles: [], traitsDefaut: [], de: ["Apprentie"], promotions: ["Sorcelâme", "Augure céleste", "Invocateur", "Sage"] },
  "Évêque":             { mods: CM(2, 0, 1, 0, 3, 0, 0), des: ["res", "mag"], armes: ["lumiere", "sceptre"], mvt: 5, motsCles: [], traitsDefaut: [], de: ["Prêtre", "Moine", "Apprentie"], promotions: ["Parangon", "Sage", "Patriarche"] },
  "Troubadour":         { mods: CM(0, 0, 1, 0, 2, 0, 0), des: ["res", "vit"], armes: ["sceptre"], mvt: 7, motsCles: ["cavalier"], traitsDefaut: ["Canto"], de: ["Moine"], promotions: ["Monteur de licorne", "Patriarche", "Augure céleste"] }
};

/* ------------------------------------------------------------------ */
/*  Classes d'élite (validées par Teco les 26-27/12/2026)              */
/* ------------------------------------------------------------------ */
// Même forme que les classes avancées ; de : classes avancées qui y mènent. À partir du niveau 20, avec un Magister supérieur.
export const ELITE_CLASSES = {
  "Général": { mods: CM(2, 1, 0, 2, 0, 0, 1), des: ["def", "pv"], armes: ["lance", "hache"], mvt: 5, motsCles: ["blinde"], traitsDefaut: ["Forteresse"], de: ["Chevalier", "Cavalier", "Lancier", "Guerrier"], promotions: [] },
  "Grand Chevalier": { mods: CM(2, 1, 0, 2, 0, 0, -1), des: ["def", "for"], armes: ["epee", "lance", "hache"], mvt: 7, motsCles: ["cavalier", "blinde"], traitsDefaut: ["Canto supérieur"], de: ["Chevalier", "Cavalier", "Héros"], promotions: [] },
  "Hallebardier": { mods: CM(2, 3, 0, 0, 0, 1, 0), des: ["for", "for"], armes: ["lance"], mvt: 6, motsCles: [], traitsDefaut: ["Bocle"], de: ["Chevalier", "Lancier"], promotions: [] },
  "Paladin": { mods: CM(0, 1, 0, 1, 1, 0, 0), des: ["for", "res"], armes: ["epee", "lance"], mvt: 8, motsCles: ["cavalier"], traitsDefaut: ["Canto supérieur"], de: ["Cavalier", "Chevalier Pégase"], promotions: [] },
  "Archer monté": { mods: CM(0, 0, 0, 0, 0, 2, 1), des: ["tech", "vit"], armes: ["lance", "arc"], mvt: 8, motsCles: ["cavalier"], traitsDefaut: ["Canto supérieur"], de: ["Cavalier", "Archer"], promotions: [] },
  "Bretteur": { mods: CM(0, 0, 0, 0, 0, 2, 3), des: ["vit", "tech"], armes: ["epee"], mvt: 6, motsCles: [], traitsDefaut: ["Postures"], de: ["Assassin", "Épéiste"], promotions: [] },
  "Ombre": { mods: CM(0, 0, 2, 0, 0, 1, 2), des: ["mag", "vit"], armes: ["epee", "tenebres"], mvt: 6, motsCles: [], traitsDefaut: [], de: ["Assassin", "Épéiste"], promotions: [] },
  "Sorcelâme": { mods: CM(2, 1, 1, 0, 0, 1, 1), des: ["mag", "tech"], armes: ["epee", "anima"], mvt: 6, motsCles: [], traitsDefaut: [], de: ["Assassin", "Épéiste", "Mage"], promotions: [] },
  "Maître d'arme": { mods: CM(2, 1, 0, 1, 0, 2, 0), des: ["tech", "for"], armes: ["epee", "lance", "hache", "arc"], mvt: 6, motsCles: [], traitsDefaut: ["Discipline martiale"], de: ["Lancier", "Archer", "Épéiste", "Guerrier"], promotions: [] },
  "Héraut": { mods: CM(2, 0, 0, 2, 2, 0, 0), des: ["def", "res"], armes: ["lance", "lumiere"], mvt: 6, motsCles: [], traitsDefaut: ["Étendard"], de: ["Lancier", "Prêtre de bataille"], promotions: [] },
  "Tireur d'élite": { mods: CM(0, 2, 0, 0, 0, 2, 1), des: ["tech", "for"], armes: ["arc"], mvt: 6, motsCles: [], traitsDefaut: [], de: ["Archer", "Guerrier"], promotions: [] },
  "Seigneur des serres": { mods: CM(2, 1, 0, 0, 0, 1, 0), des: ["tech", "pv"], armes: ["epee", "arc"], mvt: 8, motsCles: ["volant"], traitsDefaut: ["Canto supérieur"], de: ["Assassin", "Archer", "Monteur de hibou"], promotions: [] },
  "Chevalier faucon": { mods: CM(2, 1, 0, 0, 0, 0, 1), des: ["vit", "for"], armes: ["epee", "lance"], mvt: 8, motsCles: ["volant", "cavalier"], traitsDefaut: ["Canto supérieur", "Grâce ailée"], de: ["Chevalier Pégase", "Monteur de hibou"], promotions: [] },
  "Parangon": { mods: CM(4, 1, 0, 1, 1, 0, 0), des: ["res", "pv"], armes: ["epee", "hache", "lumiere"], mvt: 5, motsCles: ["blinde"], traitsDefaut: [], de: ["Héros", "Prêtre de bataille", "Évêque"], promotions: [] },
  "Tyran": { mods: CM(0, 3, 0, 1, -1, 0, 0), des: ["for", "def"], armes: ["hache"], mvt: 7, motsCles: ["volant", "dragon", "blinde"], traitsDefaut: ["Canto supérieur"], de: ["Héros", "Berserker", "Chevalier vouivre"], promotions: [] },
  "Ravageur": { mods: CM(4, 2, 0, 0, 0, 0, 1), des: ["for", "pv"], armes: ["hache"], mvt: 6, motsCles: [], traitsDefaut: ["Fureur domptée"], de: ["Guerrier", "Berserker"], promotions: [] },
  "Seigneur vouivre": { mods: CM(0, 1, 0, 1, 0, 0, 1), des: ["for", "vit"], armes: ["lance", "hache"], mvt: 8, motsCles: ["volant", "dragon"], traitsDefaut: ["Canto supérieur"], de: ["Chevalier Pégase", "Chevalier vouivre"], promotions: [] },
  "Belliciste": { mods: CM(0, 1, 1, 1, 0, 0, 0), des: ["for", "mag"], armes: ["hache", "tenebres"], mvt: 8, motsCles: ["volant", "dragon"], traitsDefaut: ["Canto supérieur"], de: ["Chevalier vouivre", "Occultiste"], promotions: [] },
  "Chevalier noir": { mods: CM(2, 0, 1, 1, 0, 0, 0), des: ["mag", "def"], armes: ["epee", "hache", "tenebres"], mvt: 8, motsCles: ["cavalier"], traitsDefaut: ["Canto supérieur"], de: ["Héros", "Occultiste", "Druide"], promotions: [] },
  "Invocateur": { mods: CM(4, 0, 2, 0, 1, 0, 0), des: ["mag", "pv"], armes: ["anima", "tenebres", "sceptre"], mvt: 6, motsCles: [], traitsDefaut: ["Canal des esprits"], de: ["Occultiste", "Druide", "Mage"], promotions: [] },
  "Sage": { mods: CM(0, 0, 2, 0, 1, 1, 1), des: ["mag", "res"], armes: ["lumiere", "anima", "tenebres", "sceptre"], mvt: 6, motsCles: [], traitsDefaut: ["Discipline magique"], de: ["Druide", "Mage", "Évêque"], promotions: [] },
  "Augure céleste": { mods: CM(0, 0, 1, 0, 0, 2, 0), des: ["mag", "tech"], armes: ["arc", "anima", "sceptre"], mvt: 8, motsCles: ["volant"], traitsDefaut: ["Canto supérieur"], de: ["Monteur de hibou", "Mage", "Troubadour"], promotions: [] },
  "Monteur de licorne": { mods: CM(2, 0, 1, 0, 1, 0, 0), des: ["mag", "res"], armes: ["lance", "lumiere", "sceptre"], mvt: 8, motsCles: ["cavalier"], traitsDefaut: ["Canto supérieur"], de: ["Chevalier Pégase", "Troubadour"], promotions: [] },
  "Patriarche": { mods: CM(2, 0, 2, 0, 2, 0, 0), des: ["mag", "res"], armes: ["lumiere", "sceptre"], mvt: 6, motsCles: [], traitsDefaut: ["Main tendue"], de: ["Évêque", "Troubadour"], promotions: [] }
};
/** Classes obtenues par promotion (avancées et élites). */
export const PROMOTED_CLASSES = { ...ADVANCED_CLASSES, ...ELITE_CLASSES };
/** Rang d'arme de départ de toutes les classes, y compris pour une arme gagnée à la promotion (0.20.0 : le rang E n'existe plus). */
export const START_RANK = RANKS[0];
/** Équipement de départ (ancien rang E) : les travaux de forge y coûtent moitié moins que sur le reste du rang D. */
export const STARTER_ITEMS = ["Épée bronze", "Lance bronze", "Hache bronze", "Arc bronze", "Baliste", "Baliste-fer", "Baliste létale", "Flamme", "Bourrasque", "Foudre", "Éclat", "Miasme", "Soin"];
/** Promotions possibles d'une classe de base (classes avancées qui la nomment dans « de »). */
export function basePromotions(base) {
  return Object.entries(ADVANCED_CLASSES).filter(([, c]) => c.de.includes(base)).map(([nom]) => nom);
}
/** Toutes les classes : { nom: palier }. */
export const CLASS_TIER = { ...Object.fromEntries(Object.keys(CLASSES).map(k => [k, 1])), ...Object.fromEntries(Object.keys(ADVANCED_CLASSES).map(k => [k, 2])), ...Object.fromEntries(Object.keys(ELITE_CLASSES).map(k => [k, 3])) };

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
  { nom: "Bête", cle: "bete", effet: "Animal ou bête sauvage : l'art Dépeçage a +3 Puissance et +10 Précision contre elle" },
  { nom: "Mort-vivant", cle: "mort-vivant", effet: "Mort-vivant : l'art Séraphin (tomes de Lumière) est efficace contre lui" },
  { nom: "Insensible", cle: "insensible", effet: "Insensible aux altérations : Silence, Sommeil, Folie et poison n'ont aucun effet. Pour une seule altération : insensible-silence, insensible-sommeil, insensible-folie ou insensible-poison dans les mots-clés" },
  { nom: "Boss", cle: "boss", effet: "Chef ennemi : Létalité ne le met pas à 0 PV. Immunisé contre Silence, Sommeil, Folie et Entravé, et il ne peut pas être déplacé (Bouclier en avant, Piétinement, Serres, Enlèvement, Poussée, Charge blindée). Les dégâts, le poison et les autres effets marchent" },
  { nom: "Géant", cle: "geant", effet: "Unité de 4 cases (2 × 2) : Enlèvement n'a pas d'effet sur elle" },
  { nom: "Décor", cle: "decor", effet: "Obstacle avec des PV (drapeau, Gnome) : pas de Déf ni de Rés, touché à coup sûr, sans critique ni double attaque, ne riposte pas et ne compte pas comme un allié ou un ennemi pour les traits" }
];
/** Altérations dont un mot-clé Insensible protège. */
export const ALTERATIONS = ["silence", "sommeil", "folie", "poison", "entrave"];
/** Altérations sans effet sur un boss (0.20.0). */
export const BOSS_IMMUNITIES = ["silence", "sommeil", "folie", "entrave"];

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
const ARME_LABEL = { epee: "épée", lance: "lance", hache: "hache", arc: "arc", lumiere: "tome de Lumière", anima: "tome d'Anima", griffe: "Griffe spectrale", sceptre: "sceptre de soin" };
function artText(a) {
  const where = a.portee ? (a.portee[1] >= 99 ? `à ${a.portee[0]} cases ou plus` : a.portee[0] === a.portee[1] ? `à ${a.portee[0]} case${a.portee[0] > 1 ? "s" : ""}` : `à ${a.portee[0]}-${a.portee[1]} cases`) : "";
  const arme = a.tomes ? "tome d'Anima du Vent" : [a.arme].flat().map(x => ARME_LABEL[x]).join(" ou ");
  const cout = a.coutPV ? `−${a.coutPV} PV` : `−${a.dur ?? ART_DUR_COST} Dur`;
  return `Art de combat (${[arme, where, cout].filter(Boolean).join(", ")}) : ${a.effetArt}`;
}
const T = (nom, classes, prix, type, effet, extra = {}) => ({ nom, classes, prix, type, effet, ...extra });
const A = (nom, classes, a, { prix = 4, effet = null } = {}) => ({ nom, classes, prix, type: "art", art: a, effet: effet ?? artText(a) });
// Arts des classes avancées (19/12/2026), options en plus de celles des classes de base :
//   dur (durabilité du coup, sinon ART_DUR_COST), corpsACorps (arme de portée max 1 seulement),
//   jetonsBonus { jeton, par, max } (+1 Pui par tranche de « par » jetons au moment du coup),
//   depense { jeton, max, atq } (dépense jusqu'à « max » jetons au début du combat, +atq Pui par jeton),
//   elan (Mouvement utilisé minimum, case à cocher de la prévision) + bonusElan, recul (la cible recule d'une case),
//   defMult (part de la Déf de la cible qui compte), magique (Mag contre Rés), statMax (plus haute de For ou Mag),
//   esqCombat (le bonus d'Esquive vaut pour tout le combat), double (double coup garanti, avant la riposte),
//   poison, malus { stat: valeur }, entrave (ne peut plus se déplacer),
//   priere (les alliés adjacents récupèrent 1/4 des dégâts), serres (rappel : placer la cible),
//   Élites (0.20.0) : statBonus { stat, div, elan } (+ stat/div Puissance, seulement avec l'élan si elan), minDefRes (la plus faible
//   de Déf ou Rés), drainMoitie (récupère la moitié des dégâts), posture { foudre, vent } (bonus selon la posture), volee (une attaque
//   de plus, Puissance de l'arme ÷ 2 et −10 Précision pendant tout le combat), embroche (moitié des dégâts à l'ennemi derrière la cible),
//   eclat { degats } (dégâts aux ennemis adjacents à la cible, avec l'élan), inverse (triangle inversé), antiSoin (plus de soin),
//   corne (un allié à 3 cases récupère la moitié des dégâts), enlevement (rappel : porter la cible). malus : toujours dégressif.
//   coutPV (0.17.0 : l'art coûte ces PV à l'unité au lieu de la durabilité ; il faut en avoir plus).
const ART_ADV = { prix: 6 };

export const TRAITS = [
  // Voleur
  T("Crochetage", "Voleur", 2, "manuel", "Ouvre portes et coffres sans clé"),
  T("Insaisissable", "Voleur", 4, "auto", "Traverse les cases ennemies"),
  T("Larcin", "Voleur", 4, "auto", "Après un combat qu'il a initié et où il a touché au moins une fois : gagne 5 or × l'écart de Vitesse avec la cible"),
  A("Coup de poignard", "Voleur", art("epee", [1, 1], "+10 Critique", { bonus: { crit: 10 } })),
  T("Vision nocturne", "Voleur, Monteur de hibou", 2, "manuel", "Voit dans le noir comme avec une torche, mais dans un rayon de 5 cases"),
  // Mercenaire
  T("Duelliste", "Mercenaire", 4, "auto", "+10 Précision et +10 Esquive si aucun allié de la cible ne lui est adjacent"),
  T("Prime", "Mercenaire", 2, "auto", "Chaque ennemi tué rapporte 25 or"),
  A("Lame puissante", "Mercenaire", art("epee", [1, 1], "+3 Puissance", { bonus: { atq: 3 } })),
  // Soldat
  T("Bouclier", "Soldat", 0, "jetons", "+1 jeton Bouclier par coup reçu (un double coup en donne 2), maximum 10"),
  T("Garde ferme", "Soldat", 2, "auto", "S'il n'a pas utilisé son Mouvement : +2 Déf jusqu'au début de sa prochaine phase (un déplacement subi ne compte pas)"),
  T("Interposition", "Soldat", 6, "auto", "Quand un allié adjacent est en combat, si 1d100 ≤ Déf + 2 × jetons Bouclier : il prend les coups à la place de cet allié pendant tout le combat. Après le combat, il perd tous ses jetons Bouclier"),
  T("Mur de boucliers", "Soldat", 4, "auto", "Tant qu'il a au moins 8 jetons Bouclier : +3 Déf à chaque allié adjacent"),
  // Écuyer
  T("Charge", "Écuyer", 4, "manuel", "S'il a utilisé au moins 6 de Mouvement : +2 For et +5 Précision pour son prochain combat, jusqu'à la fin de la phase"),
  A("Croc-en-jambe", "Écuyer", art("lance", [1, 1], "+15 Critique si la cible est à pied (Infanterie)", { contre: ["infanterie"], bonusContre: { crit: 15 } })),
  T("Canto inférieur", "Écuyer, Coursier", 0, "manuel", "Après une action (attaque, objet, dialogue…), il peut encore se déplacer de 3 cases au plus (dans la limite de son Mouvement restant)"),
  T("Canto", "Cavalier, Chevalier Pégase, Monteur de hibou, Chevalier vouivre, Troubadour", 0, "manuel", "Après une action, il peut encore se déplacer de 5 cases au plus (dans la limite de son Mouvement restant). Remplace Canto inférieur", { remplace: "Canto inférieur" }),
  T("Serment", "Écuyer", 2, "auto", "+10 Précision s'il est adjacent à un personnage principal (un autre que lui s'il en est un)"),
  // Coursier
  T("Ailé", "Coursier", 0, "jetons", "+1 jeton Ailé par coup esquivé, maximum 10"),
  T("Barrel Roll", "Coursier", 4, "auto", "Après un combat où il a esquivé au moins une attaque : dépense 4 jetons Ailé pour se déplacer de 3 cases"),
  T("Plumage", "Coursier", 4, "auto", "+1 Esquive par jeton Ailé (jusqu'à +10)"),
  A("Piqué", "Coursier", art("lance", [1, 1], "+10 Précision et +10 Esquive", { bonus: { prec: 10, esq: 10 } })),
  // Brute
  A("Fente", "Brute", art("hache", null, "+5 Puissance, −10 Précision", { bonus: { atq: 5, prec: -10 } })),
  T("Rage", "Brute", 6, "auto", "Si PV ≤ 50 % : +3 For et +15 Critique, mais −3 Déf"),
  T("PV +5", "Brute", 2, "boost", "+5 PV max", { stat: "pv", valeur: 5 }),
  // Sauvage
  T("Désespoir", "Sauvage", 6, "auto", "S'il initie un combat avec 50 % de ses PV ou moins : son double coup part juste après sa première attaque, avant la riposte"),
  T("Être des bois", "Sauvage", 4, "auto", "En forêt : +10 Précision et +10 Esquive"),
  T("Forestier", "Chasseur, Sauvage", 2, "auto", "La forêt coûte 1 Mouvement de moins"),
  A("Dépeçage", "Sauvage", art("hache", [1, 1], "+3 Puissance et +10 Précision contre les Bêtes et les Cavaliers", { contre: ["bete", "cavalier"], bonusContre: { atq: 3, prec: 10 } })),
  // Chasseur
  A("Tir au pigeon", "Chasseur", art("arc", [2, 3], "efficace contre les Volants", { efficace: ["volant"] })),
  A("Tir travaillé", "Chasseur", art("arc", [2, 3], "+5 Précision et +2 Puissance", { bonus: { prec: 5, atq: 2 } })),
  A("Tir courbé", "Chasseur", art("arc", [2, 99], "+1 portée", { porteeBonus: 1 })),
  // Prêtre
  T("Miracle", "Prêtre, Moine", 6, "auto", "S'il a au moins 50 % de ses PV et qu'un coup devrait le tuer, il survit à 1 PV"),
  T("Recueillement", "Prêtre", 4, "auto", "Si aucun allié ne lui est adjacent : +3 Mag"),
  A("Séraphin", "Prêtre", art("lumiere", [1, 2], "efficace contre les Morts-vivants", { efficace: ["mort-vivant"] })),
  T("Sermon", "Prêtre", 2, "auto", "Au début de sa phase, s'il est adjacent à au moins un allié : se soigne de 3 PV"),
  // Apprentie
  T("Lecture", "Apprentie", 2, "auto", "S'il n'a pas agi lors de sa phase précédente : +5 Mag jusqu'à la fin de sa prochaine phase"),
  A("Surcharge", "Apprentie", art("anima", [1, 2], "+3 Puissance", { bonus: { atq: 3 } })),
  A("Tornade", "Apprentie", art("anima", null, "efficace contre les Volants", { efficace: ["volant"], tomes: VENT_TOMES })),
  // Shaman
  T("Esprit", "Shaman", 0, "jetons", "+1 jeton Esprit par attaque magique qui inflige des dégâts, maximum 10"),
  T("Hantise", "Shaman", 4, "auto", "Après un combat où il a subi des dégâts : dépense 4 jetons Esprit, l'ennemi a −10 Esquive et −3 Rés (dégressifs)"),
  T("Siphon", "Shaman", 4, "special", "Action : dépense 5 jetons Esprit, un ennemi adjacent subit 5 dégâts et il récupère 5 PV"),
  T("Spectre", "Shaman", 6, "special", "Action : dépense 10 jetons Esprit, invoque un Spectre sur une case adjacente libre. Il le contrôle jusqu'à la fin de la bataille ; il peut en invoquer autant qu'il veut, tous disparaissent s'il tombe"),
  // Moine
  T("Bénédiction", "Moine", 4, "auto", "Au début de chacune de ses phases, soigne 2 PV à chaque allié adjacent"),
  T("Méditation", "Moine", 2, "auto", "Au début de sa phase, s'il n'a pas combattu depuis la fin de sa phase précédente : se soigne de 5 PV"),
  // ---------------- Classes avancées (révision du 18-19/12/2026) ----------------
  // Chevalier
  T("Carapace", "Chevalier", 0, "jetons", "Commence chaque bataille avec 3 jetons Bouclier"),
  T("Combat en intérieur", "Chevalier", 4, "auto", "En intérieur (bâtiment, fort, salle du trône) : +10 Précision et +10 Esquive"),
  A("Coup de bouclier", "Chevalier", art("lance", [1, 1], "", { jetonsBonus: { jeton: "bouclier", par: 2, max: 5 } }), { ...ART_ADV,
    effet: "Art de combat (lance, à 1 case, −5 Dur) : +1 Puissance par tranche de 2 jetons Bouclier qu'il a au moment du coup (jusqu'à +5). Ne dépense pas de jetons" }),
  T("Pavois", "Chevalier", 8, "auto", "Au corps à corps, si 1d100 ≤ Tech + 2 × jetons Bouclier : les dégâts du coup sont divisés par 2, et il perd tous ses jetons Bouclier"),
  A("Bouclier en avant", "Chevalier", art(["lance", "hache"], [1, 1], "", { avance: true, bloque: 5 }), { ...ART_ADV,
    effet: "Art de combat (lance ou hache, à 1 case, −5 Dur) : si le coup touche, l'unité avance d'une case et la cible recule d'une case. Si la cible ne peut pas reculer, aucun ne bouge, mais la cible subit 5 dégâts" }),
  // Cavalier
  T("Combat en plaine", "Cavalier", 4, "auto", "En plaine : +10 Précision et +2 Vitesse d'attaque"),
  T("Escorte", "Cavalier", 4, "auto", "Au début de sa phase, chaque allié à pied qui lui est adjacent gagne +1 Mouvement pour la phase"),
  A("Piétinement", "Cavalier", art("lance", [1, 1], "", { elan: 4, bonusElan: { atq: 4 }, recul: true }), { ...ART_ADV,
    effet: "Art de combat (lance, à 1 case, −5 Dur) : s'il a utilisé au moins 4 de Mouvement, +4 Puissance et la cible recule d'une case" }),
  // Assassin
  T("Furtivité", "Assassin", 4, "auto", "Les attaques à distance (2 cases ou plus) contre lui ont −20 Précision"),
  A("Lame empoisonnée", "Assassin", art("epee", [1, 1], "", { poison: true }), { ...ART_ADV,
    effet: "Art de combat (épée, à 1 case, −5 Dur) : si le coup touche, la cible est empoisonnée (règle du poison de l'Arc venin)" }),
  T("Contrat", "Assassin", 4, "manuel", "Au début de la bataille, lance 1d6 : c'est le nombre de contrats. Le MJ désigne autant d'ennemis. Si l'Assassin tue un ennemi sous contrat : gagne 50 + Tech or"),
  T("Létalité", "Assassin", 8, "auto", "Quand il touche, si 1d100 ≤ Tech/2 : la cible tombe à 0 PV (sauf boss)"),
  // Lancier
  A("Fente longue", "Lancier", art("lance", [2, 2], "", { porteeBonus: 1, corpsACorps: true }), { prix: 4,
    effet: "Art de combat (lance de corps à corps, à 2 cases, −5 Dur) : attaque à 2 cases" }),
  T("Permutation", "Lancier", 4, "special", "Échange sa place avec un allié adjacent ; il peut encore faire une action ensuite. Une fois par tour"),
  T("Phalange", "Lancier", 6, "auto", "Adjacent à un allié qui porte une lance : +2 For et +10 Précision"),
  T("Contre-charge", "Lancier", 6, "auto", "S'il est attaqué par une unité Cavalier ou Bête : il riposte en premier"),
  // Archer
  T("Repli", "Archer", 4, "manuel", "Après un combat à 2 cases ou plus : se déplace d'une case. S'il a aussi Canto, le Repli se fait d'abord, puis le Canto"),
  A("Flèche perforante", "Archer", art("arc", [2, 3], "", { defMult: 0.5 }), { ...ART_ADV,
    effet: "Art de combat (arc, à 2-3 cases, −5 Dur) : ignore la moitié de la Déf de la cible" }),
  A("Flèche lourde", "Archer, Guerrier", art("arc", [2, 2], "", { bonus: { atq: 6, prec: -10 } }), { ...ART_ADV,
    effet: "Art de combat (arc, à 2 cases, −5 Dur) : +6 Puissance, −10 Précision" }),
  T("Contre rapproché", "Archer", 8, "auto", "Peut riposter à 1 case avec un arc"),
  // Épéiste
  T("Patience", "Épéiste", 4, "auto", "Pendant la phase ennemie : +10 Précision et +10 Esquive"),
  A("Tranche voilée", "Épéiste", art("epee", [1, 1], "", { bonus: { esq: 20 }, esqCombat: true }), { ...ART_ADV,
    effet: "Art de combat (épée, à 1 case, −5 Dur) : +20 Esquive pendant ce combat" }),
  A("Double taille", "Épéiste", art("epee", [1, 1], "", { double: true, dur: 8 }), { ...ART_ADV,
    effet: "Art de combat (épée, à 1 case, −8 Dur) : double coup garanti ; le second coup part avant la riposte de la cible, sauf si la cible frappe en premier (Avantage…)" }),
  T("Avantage", "Épéiste", 8, "auto", "S'il est attaqué avec 50 % de ses PV ou moins : il frappe en premier"),
  // Chevalier Pégase
  T("Vent arrière", "Chevalier Pégase", 0, "jetons", "Gagne des jetons Ailé (comme le Coursier) et commence chaque bataille avec 3 jetons Ailé"),
  T("Soulagement", "Chevalier Pégase", 4, "auto", "Au début de sa phase, si aucune unité n'est à 2 cases ou moins : récupère 5 PV"),
  T("Formation", "Chevalier Pégase", 4, "auto", "+5 Précision et +5 Esquive par allié Volant à 2 cases ou moins (jusqu'à +15)"),
  T("Vitesse +4", "Chevalier Pégase", 6, "boost", "+4 Vit", { stat: "vit", valeur: 4 }),
  A("Lance céleste", "Chevalier Pégase", art("lance", [1, 1], "", { depense: { jeton: "aile", max: 5, atq: 1 } }), { ...ART_ADV,
    effet: "Art de combat (lance, à 1 case, −5 Dur) : dépense jusqu'à 5 jetons Ailé, +1 Puissance par jeton" }),
  // Héros
  T("Ralliement Précision", "Héros, Archer monté", 4, "special", "Action : les alliés à 2 cases ou moins ont +20 Précision (dégressif)"),
  T("Second souffle", "Héros", 4, "auto", "Une fois par bataille, quand il passe sous 50 % de ses PV : récupère 10 PV"),
  A("Brise-garde", "Héros", art("hache", [1, 1], "", { malus: { def: -4 } }), { ...ART_ADV,
    effet: "Art de combat (hache, à 1 case, −5 Dur) : la cible a −4 Déf (dégressif)" }),
  T("Sol", "Héros", 8, "auto", "Quand il touche, si 1d100 ≤ Tech : récupère autant de PV que les dégâts infligés"),
  // Monteur de hibou (Canto et Vision nocturne plus haut)
  A("Serres", "Monteur de hibou", art("epee", [1, 1], "", { serres: true }), { ...ART_ADV,
    effet: "Art de combat (épée, à 1 case, −5 Dur) : après le combat, place la cible sur n'importe quelle case adjacente à l'unité où elle peut se tenir" }),
  A("Tir entravant", "Monteur de hibou", art("arc", [2, 2], "", { entrave: true }), { ...ART_ADV,
    effet: "Art de combat (arc, à 2 cases, −5 Dur) : la cible ne peut pas se déplacer jusqu'au début de la prochaine phase de l'unité (sans effet sur un boss, qui subit seulement les dégâts)" }),
  T("Plongeon nocturne", "Monteur de hibou", 4, "auto", "+10 Critique contre une cible qui ne peut pas riposter"),
  // Guerrier
  T("PV +10", "Guerrier", 4, "boost", "+10 PV max", { stat: "pv", valeur: 10 }),
  T("Représailles", "Guerrier", 4, "auto", "S'il a subi des dégâts pendant un combat : l'adversaire subit 3 dégâts après le combat (sans tomber sous 1 PV)"),
  T("Ralliement Force", "Guerrier", 4, "special", "Action : les alliés à 2 cases ou moins ont +5 For (dégressif)"),
  T("Muscles d'acier", "Guerrier", 6, "auto", "Quand un coup le touche, si 1d100 ≤ Tech + PV manquants/2 : les dégâts de ce coup sont réduits de 30 %"),
  // Berserker
  T("Frénésie", "Berserker", 0, "jetons", "+1 jeton Fureur par coup porté ou reçu, maximum 10. Perd 2 jetons à la fin de chacune de ses phases. À 10 jetons, il est pris de Folie et attaque l'unité la plus proche ; il redevient sain dès qu'il retombe à 5 jetons ou moins"),
  T("Furie", "Berserker", 6, "auto", "+2 Critique par jeton Fureur (jusqu'à +20)"),
  T("Déchaînement", "Berserker", 4, "manuel", "Dépense 5 jetons Fureur : +15 Critique pour son prochain combat"),
  T("Hache tournoyante", "Berserker", 4, "special", "Action : dépense jusqu'à 4 jetons Fureur. Chaque jeton inflige 2 dégâts à chaque unité adjacente, alliée comme ennemie (8 au plus)"),
  T("Soif de sang", "Berserker", 6, "auto", "Quand il met un ennemi KO : récupère 5 PV et gagne 3 jetons Fureur"),
  // Prêtre de bataille
  T("Imposition", "Prêtre de bataille", 4, "special", "Action : soigne un allié adjacent de Mag/2 PV, sans sceptre"),
  T("Ralliement Résistance", "Évêque, Troubadour", 4, "special", "Action : les alliés à 2 cases ou moins ont +5 Rés (dégressif)"),
  T("Ralliement Magie", "Prêtre de bataille", 4, "special", "Action : les alliés à 2 cases ou moins ont +5 Mag (dégressif)"),
  A("Châtiment", "Prêtre de bataille", art("hache", [1, 1], "", { magique: true }), { ...ART_ADV,
    effet: "Art de combat (hache, à 1 case, −5 Dur) : le coup est magique (Mag contre Rés)" }),
  T("Litanie", "Prêtre de bataille", 4, "auto", "Quand il met un ennemi KO : les alliés adjacents récupèrent 5 PV"),
  T("Magie +2", "Prêtre de bataille", 4, "boost", "+2 Mag", { stat: "mag", valeur: 2 }),
  // Chevalier vouivre
  T("Écailles", "Chevalier vouivre", 0, "auto", "+3 Déf contre les arcs"),
  T("Tantivy", "Chevalier vouivre", 4, "auto", "Si aucun allié n'est à 2 cases ou moins : +10 Précision et +10 Esquive"),
  T("Rugissement", "Chevalier vouivre", 6, "special", "Action : les ennemis à 2 cases ou moins ont −10 Précision (dégressif)"),
  A("Piqué brutal", "Chevalier vouivre", art("hache", [1, 1], "", { elan: 4, bonusElan: { atq: 5 } }), { ...ART_ADV,
    effet: "Art de combat (hache, à 1 case, −5 Dur) : s'il a utilisé au moins 4 de Mouvement, +5 Puissance" }),
  T("Brise-épée", "Chevalier vouivre", 8, "auto", "Avec une hache équipée, contre un adversaire armé d'une épée : +20 Précision et +20 Esquive"),
  // Occultiste
  T("Âme liée", "Occultiste", 0, "jetons", "Le maximum de jetons Esprit passe à 15"),
  T("Maléfice", "Occultiste", 4, "auto", "Les ennemis qui lui sont adjacents ont −1 Esquive par jeton Esprit (jusqu'à −15)"),
  T("Moisson", "Occultiste", 6, "auto", "Quand une attaque magique met un ennemi KO : +2 jetons Esprit et récupère 5 PV"),
  T("Sceau occulte", "Occultiste", 4, "special", "Action : perd 5 PV (jamais sous 1) et gagne 5 jetons Esprit"),
  T("Engeance impie", "Occultiste", 4, "special", "Action : soigne une unité Mort-vivant adjacente de 5 + Mag/2 PV, sans sceptre"),
  // Druide
  T("Communion", "Druide", 0, "auto", "En forêt : +2 Mag, et récupère 3 PV au début de sa phase"),
  T("Épines", "Druide", 4, "auto", "Un ennemi qui l'attaque au corps à corps subit 5 dégâts après le combat (sans tomber sous 1 PV)"),
  T("Prémonition", "Druide", 4, "auto", "Quand il met un ennemi KO, si 1d100 ≤ Tech : l'EXP qu'il gagne pour ce combat est doublée"),
  A("Racines", "Druide", art("anima", [1, 2], "", { entrave: true }), { ...ART_ADV,
    effet: "Art de combat (tome d'Anima, à 1-2 cases, −5 Dur) : la cible ne peut pas se déplacer jusqu'au début de la prochaine phase de l'unité (sans effet sur un boss, qui subit seulement les dégâts)" }),
  A("Force intérieure", "Druide", art("anima", [1, 1], "", { statMax: true, bonus: { atq: 2 } }), { prix: 4,
    effet: "Art de combat (tome d'Anima, à 1 case, −5 Dur) : le coup utilise la plus haute de For ou Mag, +2 Puissance, contre la Rés" }),
  // Mage
  T("Incantation", "Mage", 2, "auto", "S'il n'a pas utilisé son Mouvement : +3 Mag pour son prochain combat de la phase"),
  T("Concentration", "Mage", 6, "auto", "Si aucun allié n'est à 3 cases ou moins : +15 Critique"),
  T("Contre-sort", "Mage", 6, "auto", "+15 Esquive contre les attaques magiques"),
  T("Ferveur d'Anima", "Mage", 4, "auto", "+2 Puissance avec un tome d'Anima"),
  // Évêque
  T("Toucher guérisseur", "Évêque", 4, "auto", "Ses sceptres de soin rendent 5 PV de plus"),
  A("Prière", "Évêque", art("lumiere", [1, 2], "", { priere: true }), { ...ART_ADV,
    effet: "Art de combat (tome de Lumière, à 1-2 cases, −5 Dur) : chaque allié adjacent à l'Évêque récupère 1/4 des dégâts infligés (arrondi à l'inférieur)" }),
  T("Cœur pur", "Évêque", 4, "auto", "Quand il subit une attaque magique, si 1d100 ≤ Mag/2 (≤ Mag contre un tome de Ténèbres) : les dégâts sont divisés par 2"),
  // Troubadour
  T("Soin au galop", "Troubadour", 4, "auto", "+1 portée pour ses sceptres de soin"),
  T("Soutien Protection", "Troubadour, Grand Chevalier", 4, "auto", "Son profil de soutien gagne +1 point en Protection (Déf et Rés) : le bonus qu'elle offre à ses partenaires augmente d'autant"),
  T("Miraculé", "Troubadour", 6, "art", "Art de combat (sceptre de soin, à 1 case, −5 Dur) : soigne 5 PV de plus, et la cible a l'effet de Miracle jusqu'au début de la prochaine phase de l'unité",
    { artSceptre: { soin: 5, dur: 5, portee: [1, 1] } }),
  // ---------------- Classes d'élite (validées les 26-27/12/2026) ----------------
  // Général
  T("Forteresse", "Général", 0, "jetons", "Gagne des jetons Bouclier comme le Soldat et commence chaque bataille avec 5 jetons. Son maximum de jetons Bouclier passe à 15. Remplace Carapace", { remplace: "Carapace" }),
  T("Ralliement Défense", "Général", 4, "special", "Action : les alliés à 2 cases ou moins ont +5 Déf (dégressif)"),
  T("Émousser", "Général", 6, "auto", "Quand un coup ne lui inflige que 1 dégât (le minimum) : l'attaquant a −3 For (dégressif)"),
  T("Combattant prudent", "Général", 6, "manuel", "Au début d'un combat, dépense 4 jetons Bouclier : ni lui ni son adversaire ne peuvent attaquer deux fois pendant ce combat"),
  T("Bastion", "Général", 8, "manuel", "À la fin de sa phase, dépense 5 jetons Bouclier : +5 Déf et +5 Rés, et il ne peut pas être déplacé, jusqu'au début de sa prochaine phase"),
  // Grand Chevalier
  T("Canto supérieur", "Grand Chevalier, Paladin, Archer monté, Seigneur des serres, Chevalier faucon, Tyran, Seigneur vouivre, Belliciste, Chevalier noir, Augure céleste, Monteur de licorne", 0, "manuel", "Après une action, il peut encore se déplacer de 7 cases au plus (dans la limite de son Mouvement restant). Remplace Canto", { remplace: "Canto" }),
  T("Selle de guerre", "Grand Chevalier", 4, "auto", "Le Poids de ses armes compte 3 de moins"),
  T("Poussée", "Grand Chevalier", 4, "special", "Action : repousse une unité adjacente, alliée ou ennemie, de 2 cases"),
  A("Charge blindée", "Grand Chevalier", art(["epee", "lance", "hache"], [1, 1], "", { elan: 4, statBonus: { stat: "def", div: 4, elan: true }, recul: true, dur: 8 }), { prix: 8,
    effet: "Art de combat (épée, lance ou hache, à 1 case, −8 Dur) : s'il a utilisé au moins 4 de Mouvement, + Déf/4 Puissance et la cible recule d'une case" }),
  // Hallebardier
  T("Bocle", "Hallebardier", 0, "jetons", "S'il n'a aucun trait qui lui donne des jetons Bouclier : il en gagne comme le Soldat, maximum 5"),
  T("Délestage", "Hallebardier", 4, "special", "Au début de sa phase, dépense 3 jetons Bouclier : +2 Mouvement pour la phase"),
  T("Pique plantée", "Hallebardier", 6, "auto", "Un ennemi Cavalier dépense 2 points de Mouvement de plus pour arriver sur une case adjacente à lui"),
  A("Embrochage", "Hallebardier", art("lance", [1, 1], "", { embroche: true, dur: 8 }), { prix: 8,
    effet: "Art de combat (lance, à 1 case, −8 Dur) : un ennemi placé juste derrière la cible subit la moitié des dégâts infligés" }),
  T("Ferveur de la lance", "Hallebardier, Chevalier faucon", 4, "auto", "+2 Puissance avec une lance"),
  // Paladin
  T("Repositionnement", "Paladin", 4, "special", "Action : déplace un allié adjacent sur la case opposée, de l'autre côté du Paladin"),
  T("Rempart monté", "Paladin", 6, "auto", "Les alliés à pied qui lui sont adjacents ont +2 Déf"),
  T("Égide", "Paladin", 8, "auto", "Quand il subit une attaque magique ou à distance, si 1d100 ≤ Tech : les dégâts sont divisés par 2"),
  T("Brise-tome", "Paladin", 8, "auto", "Contre un adversaire armé d'un tome : +20 Précision et +20 Esquive"),
  // Archer monté
  T("Tir au galop", "Archer monté", 6, "auto", "+1 Puissance avec un arc par tranche de 2 cases parcourues avant l'attaque (jusqu'à +4)"),
  T("Harcèlement", "Archer monté", 6, "auto", "Une cible touchée avec un arc a −2 Mouvement jusqu'au début de la prochaine phase de l'unité"),
  A("Volée de flèches", "Archer monté", art("arc", [2, 99], "", { volee: true }), { prix: 8,
    effet: "Art de combat (arc, à 2 cases ou plus, −5 Dur) : une attaque supplémentaire pendant ce combat, qui s'ajoute au double coup dû à la Vitesse. Pendant ce combat, toutes ses attaques ont −10 Précision et la Puissance de son arc est divisée par 2 (arrondie à l'inférieur)" }),
  // Bretteur
  T("Postures", "Bretteur", 0, "special", "Au début de chacune de ses phases, choisit une posture jusqu'à la suivante : Lame venteuse (+10 Esquive) ou Lame foudroyante (+10 Critique)"),
  A("Coupe nette", "Bretteur", art("epee", [1, 1], "", { posture: { foudre: { atq: 4 }, vent: { prec: 20 } } }), { prix: 6,
    effet: "Art de combat (épée, à 1 case, −5 Dur) : +4 Puissance en Lame foudroyante, +20 Précision en Lame venteuse" }),
  T("Ferveur de l'épée", "Bretteur", 4, "auto", "+2 Puissance avec une épée"),
  T("Astra", "Bretteur", 10, "auto", "Quand il attaque à l'épée, si 1d100 ≤ Tech/2 : l'attaque devient 5 coups qui infligent chacun la moitié des dégâts. En Lame foudroyante : +4 Puissance pour ces coups. En Lame venteuse : 10 points de chance de plus. Une fois par combat"),
  // Ombre
  T("Coup bas", "Ombre", 6, "auto", "Quand il initie le combat : la cible perd 4 PV après le combat (jamais sous 1)"),
  A("Lame maléfique", "Ombre", art("epee", [1, 1], "", { magique: true, bonus: { atq: 3 } }), { prix: 6,
    effet: "Art de combat (épée, à 1 case, −5 Dur) : le coup est magique (Mag contre Rés), +3 Puissance" }),
  T("Prise en tenaille", "Ombre", 6, "auto", "+4 Puissance si un allié se trouve de l'autre côté de la cible"),
  T("Pas d'ombre", "Ombre", 8, "special", "Au lieu de se déplacer, perd 5 PV (jamais sous 1) et apparaît sur une case libre adjacente à n'importe quelle unité à 6 cases ou moins"),
  // Sorcelâme
  T("Frappe gardée", "Sorcelâme", 4, "auto", "Quand il initie le combat : +5 Rés pendant ce combat"),
  T("Infusion", "Sorcelâme", 8, "auto", "Après une attaque avec un tome d'Anima, ses épées gardent l'élément jusqu'à la fin de sa prochaine phase : Feu +3 Puissance, Vent +10 Esquive, Foudre +10 Critique"),
  A("Lame d'âme", "Sorcelâme", art("epee", [1, 1], "", { magique: true, statBonus: { stat: "res", div: 4 } }), { prix: 6,
    effet: "Art de combat (épée, à 1 case, −5 Dur) : le coup est magique (Mag contre Rés), + Rés/4 Puissance" }),
  T("Tranche magie", "Sorcelâme", 6, "auto", "Après chaque combat à l'épée, tous les ennemis adjacents à la Sorcelâme ont −2 Rés (dégressif)"),
  // Maître d'arme
  T("Discipline martiale", "Maître d'arme", 0, "auto", "Acheter un rang en Épée, Lance, Hache ou Arc lui coûte 2 PM de moins"),
  T("Ralliement Technique", "Maître d'arme", 4, "special", "Action : les alliés à 2 cases ou moins ont +5 Tech (dégressif)"),
  T("Leçon d'arme", "Maître d'arme", 4, "special", "Action : un allié adjacent qui porte une arme physique a +2 Puissance et +10 Précision pour son prochain combat"),
  T("Entretien", "Maître d'arme", 2, "auto", "Après un combat, si 1d100 ≤ Tech : l'arme utilisée récupère 1 de durabilité (sans dépasser son maximum)"),
  T("Adepte du triangle", "Maître d'arme, Sage", 4, "auto", "Quand il a l'avantage du triangle : +2 Puissance et +10 Esquive. Quand il a le désavantage : −2 Puissance et −10 Esquive"),
  T("Rotation", "Maître d'arme", 8, "auto", "S'il attaque avec un autre type d'arme que lors de son attaque précédente : +3 Puissance et +10 Précision"),
  // Héraut
  T("Étendard", "Héraut", 0, "special", "Au début de la bataille, choisit un étendard ; il peut en changer par une action. X = nombre d'alliés à 2 cases ou moins, lui compris. Drapeau sacré : au début de chacune de ses phases, chacun de ces alliés récupère X PV. Drapeau de la fougue : au début de chacune de ses phases, chacun de ces alliés gagne X/3 de Mouvement pour la phase (arrondi à l'inférieur, minimum 0)"),
  T("Planter le drapeau", "Héraut", 6, "special", "Action : place son étendard sur une case adjacente (un seul à la fois, 15 PV, unité de son camp avec le trait Décor). Ses effets partent alors du drapeau, et X compte les alliés autour du drapeau, Héraut compris s'il est à portée. Changer d'étendard retire celui qui est planté"),
  A("Lance de givre", "Héraut", art("lance", [1, 1], "", { magique: true, statBonus: { stat: "tech", div: 4 } }), { prix: 6,
    effet: "Art de combat (lance, à 1 case, −5 Dur) : le coup est magique (Mag contre Rés), + Tech/4 Puissance" }),
  T("Étendard imposant", "Héraut", 6, "auto", "Son étendard, porté ou planté, compte et touche les alliés à 3 cases ou moins au lieu de 2"),
  // Tireur d'élite
  T("Œil mortel", "Tireur d'élite", 8, "auto", "Quand il touche avec un arc, si 1d100 ≤ Tech/2 : les dégâts du coup sont doublés"),
  T("Longue portée", "Tireur d'élite", 8, "auto", "+1 portée avec un arc"),
  T("Guet", "Tireur d'élite", 10, "special", "Action : jusqu'au début de sa prochaine phase, il attaque le premier ennemi qui termine son déplacement à portée de son arc. Cette attaque est un seul coup, sans riposte"),
  // Seigneur des serres
  T("Œil de rapace", "Seigneur des serres", 4, "auto", "Ses attaques ignorent le bonus d'Esquive du terrain"),
  T("Supériorité aérienne", "Seigneur des serres", 6, "auto", "Contre un Volant : +20 Précision et +20 Esquive"),
  T("Proie isolée", "Seigneur des serres", 6, "auto", "Contre un ennemi sans allié adjacent : +2 Puissance et +10 Critique"),
  { ...A("Enlèvement", "Seigneur des serres", art("epee", [1, 1], "", { enlevement: true, dur: 8 }), { prix: 2, effet: "Art de combat (épée, à 1 case, −8 Dur) : si le coup touche et que la cible n'est ni Blindée, ni un boss, ni Géante, il se déplace ensuite de 3 cases au plus et la repose sur une case adjacente à lui où elle peut se tenir. Il ne peut pas utiliser Canto après un Enlèvement. Remplace Serres" }), remplace: "Serres" },
  // Chevalier faucon
  T("Grâce ailée", "Chevalier faucon", 0, "jetons", "Gagne des jetons Ailé comme le Coursier et commence chaque bataille avec 5 jetons. Remplace Vent arrière", { remplace: "Vent arrière" }),
  T("Ralliement Vitesse", "Chevalier faucon", 4, "special", "Action : les alliés à 2 cases ou moins ont +5 Vit (dégressif)"),
  T("Tempête de plumes", "Chevalier faucon", 6, "manuel", "Au début d'un combat qu'elle initie, dépense 10 jetons Ailé : si sa première attaque touche, elle fait un critique à coup sûr"),
  T("Au-dessus des flèches", "Chevalier faucon", 8, "auto", "Tant qu'elle a au moins 5 jetons Ailé : les armes efficaces contre les Volants ne le sont plus contre elle"),
  // Parangon
  T("Martyr", "Parangon", 6, "special", "Action : perd jusqu'à 20 PV (jamais sous 1) et rend autant de PV à un allié à 2 cases ou moins"),
  T("Renouveau", "Parangon", 4, "auto", "Au début de sa phase : récupère 5 PV"),
  T("Foi inébranlable", "Parangon", 6, "auto", "Une fois par bataille, quand un coup devrait le tuer : il survit à 1 PV et les alliés adjacents récupèrent 10 PV"),
  A("Jugement", "Parangon", art(["epee", "hache"], [1, 1], "", { minDefRes: true, bonus: { atq: 2 }, dur: 8 }), { prix: 8,
    effet: "Art de combat (épée ou hache, à 1 case, −8 Dur) : le coup frappe la plus faible de la Déf ou de la Rés de la cible, +2 Puissance" }),
  // Tyran
  T("Joug", "Tyran", 6, "auto", "Les ennemis adjacents ont −10 Esquive et ne reçoivent aucun bonus de soutien"),
  T("Intimidation", "Tyran", 6, "auto", "Les ennemis à 3 cases ou moins ont −5 Précision et −5 Critique"),
  T("Exécution", "Tyran", 6, "auto", "Contre une cible à 50 % de ses PV ou moins : +4 Puissance"),
  A("Chute écrasante", "Tyran", art("hache", [1, 1], "", { elan: 4, bonusElan: { atq: 5 }, eclat: { degats: 3 }, dur: 8 }), { prix: 8,
    effet: "Art de combat (hache, à 1 case, −8 Dur) : s'il a utilisé au moins 4 de Mouvement, +5 Puissance, et chaque autre ennemi adjacent à la cible subit 3 dégâts" }),
  // Ravageur
  T("Fureur domptée", "Ravageur", 0, "jetons", "Gagne des jetons Fureur comme le Berserker (Frénésie). Le maximum de jetons Fureur passe à 15. La Folie ne se déclenche qu'à 15 jetons, et il redevient sain à 10 ou moins. Remplace Frénésie", { remplace: "Frénésie" }),
  T("Sans crainte", "Ravageur", 4, "auto", "+10 Critique, −3 Déf"),
  T("Danse mortelle", "Ravageur", 10, "auto", "Quand un coup devrait le tuer et qu'il n'est pas pris de Folie, si 1d100 ≤ 5 × ses jetons Fureur (comptés avant ce coup) : il survit avec la moitié de ses PV max et passe à 15 jetons Fureur, ce qui déclenche la Folie"),
  T("Carnage", "Ravageur", 10, "manuel", "Une fois par tour, quand il met un ennemi KO pendant sa phase, dépense 5 jetons Fureur : peut attaquer encore une fois une cible à portée"),
  // Seigneur vouivre
  T("Dévoreur", "Seigneur vouivre", 4, "auto", "Quand il met un ennemi KO : récupère 5 PV"),
  T("Départ en trombe", "Seigneur vouivre", 6, "auto", "+15 Précision et +15 Esquive au premier tour, puis 3 de moins à chaque tour"),
  T("Croc et lance", "Seigneur vouivre", 6, "auto", "Après avoir attaqué à la hache, sa prochaine attaque à la lance a +15 Critique. Après avoir attaqué à la lance, sa prochaine attaque à la hache a +15 Précision"),
  T("Vouivre hargneuse", "Seigneur vouivre", 6, "auto", "Tant qu'au moins deux ennemis lui sont adjacents : +2 Puissance, +10 Précision et +10 Critique"),
  // Belliciste
  T("Fumées noires", "Belliciste", 6, "auto", "Tant qu'il a un tome équipé : les attaques à distance contre lui et contre les alliés adjacents ont −15 Précision"),
  T("Broyage", "Belliciste", 8, "auto", "Avec une hache : +3 Puissance contre une cible qui n'est ni Cavalier ni Volante"),
  T("Coup sauvage", "Belliciste", 8, "auto", "Quand il initie le combat : les autres ennemis à 2 cases ou moins de la cible perdent 4 PV après le combat (jamais sous 1)"),
  // Chevalier noir
  T("Sang noir", "Chevalier noir", 6, "auto", "+1 Puissance par tranche de 10 PV manquants (jusqu'à +4)"),
  T("Pacte de sang", "Chevalier noir", 6, "manuel", "Avant un combat qu'il initie avec un tome, perd 8 PV (jamais sous 1) : +5 Puissance pendant ce combat"),
  T("Sceau magique", "Chevalier noir", 6, "auto", "Quand il touche avec un tome : la cible a −4 Mag (dégressif)"),
  A("Faucheuse", "Chevalier noir", art(["epee", "hache"], [1, 1], "", { drainMoitie: true, dur: 8 }), { prix: 8,
    effet: "Art de combat (épée ou hache, à 1 case, −8 Dur) : récupère la moitié des dégâts infligés" }),
  // Invocateur
  T("Canal des esprits", "Invocateur", 0, "jetons", "Gagne des jetons Esprit comme le Shaman, jusqu'à 15, et commence chaque bataille avec 5 jetons"),
  T("Échange d'âmes", "Invocateur", 4, "special", "Une fois par tour, échange sa place avec une de ses invocations, à n'importe quelle distance"),
  T("Conjuration des esprits", "Invocateur", 8, "special", "Action : dépense 15 jetons Esprit et invoque un Élémentaire sur chaque case adjacente libre (4 au plus). Le terrain de la case décide lequel. Un Élémentaire agit dès la phase suivante, n'attaque pas et ne riposte pas. Sa seule action est sa capacité, à usage unique : il se dissipe ensuite. Sinon il reste jusqu'à la fin de la bataille, ou jusqu'à une nouvelle Conjuration"),
  T("Bouclier d'âmes", "Invocateur", 6, "auto", "Quand une attaque le vise et qu'une de ses invocations lui est adjacente : l'invocation peut prendre les coups à sa place, jusqu'à ce qu'elle tombe"),
  T("Ferveur des Ténèbres", "Invocateur", 4, "auto", "+2 Puissance avec un tome de Ténèbres"),
  // Sage
  T("Discipline magique", "Sage", 0, "auto", "Acheter un rang en Lumière, Anima, Ténèbres ou Sceptre lui coûte 2 PM de moins"),
  T("Économe", "Sage", 2, "auto", "Quand il utilise un tome ou un sceptre, si 1d100 ≤ Mag : aucune durabilité n'est consommée"),
  T("Alternance", "Sage", 8, "auto", "S'il utilise une autre magie (Lumière, Anima, Ténèbres ou Sceptre) que lors de son action précédente : +3 Mag pour cette action"),
  T("Trois écoles", "Sage", 8, "auto", "Après un combat qu'il a initié, selon le tome. Lumière : un allié à 2 cases ou moins récupère 5 PV. Anima : +10 Esquive pour lui (dégressif). Ténèbres : la cible a −3 Rés (dégressif)"),
  // Augure céleste
  T("Tempétueux", "Augure céleste", 4, "auto", "Chaque case à 2 cases ou moins de l'unité coûte 1 de Mouvement de plus aux ennemis Volants qui y entrent"),
  T("Amaterasu", "Augure céleste", 6, "auto", "Au début de sa phase, les alliés à 2 cases ou moins récupèrent 3 PV"),
  T("Vent porteur", "Augure céleste", 6, "special", "Action : les alliés à 2 cases ou moins qui n'ont pas encore agi ont +2 Mouvement pour la phase"),
  A("Flèche orageuse", "Augure céleste", art("arc", [2, 3], "", { magique: true, bonus: { crit: 10 } }), { prix: 6,
    effet: "Art de combat (arc, à 2-3 cases, −5 Dur) : le coup utilise la Mag au lieu de la For, contre la Rés, +10 Critique" }),
  // Monteur de licorne
  T("Vivre pour servir", "Monteur de licorne", 4, "auto", "Quand il soigne un allié avec un sceptre : récupère la moitié des PV rendus"),
  T("Purification", "Monteur de licorne", 4, "art", "Art de sceptre (sceptre de soin, à 1 case, −8 Dur) : le soin retire aussi tous les états négatifs et malus de la cible",
    { artSceptre: { soin: 0, dur: 8, portee: [1, 1], purifie: true } }),
  A("Corne d'argent", "Monteur de licorne", art("lance", [1, 1], "", { corne: true }), { prix: 6,
    effet: "Art de combat (lance, à 1 case, −5 Dur) : un allié à 3 cases ou moins récupère la moitié des dégâts infligés" }),
  T("Inspiration", "Monteur de licorne", 10, "auto", "Les alliés à 2 cases ou moins infligent 2 dégâts de plus et en subissent 2 de moins à chaque coup. Ne se cumule pas avec une autre Inspiration"),
  // Patriarche
  T("Main tendue", "Patriarche", 0, "auto", "+1 portée avec ses sceptres de soin"),
  A("Excommunication", "Patriarche", art("lumiere", [1, 2], "", { malus: { res: -3 }, antiSoin: true }), { prix: 6,
    effet: "Art de combat (tome de Lumière, à 1-2 cases, −5 Dur) : si le coup touche, la cible a −3 Rés (dégressif) et ne peut plus récupérer de PV jusqu'au début de la prochaine phase de l'unité" }),
  A("Conversion", "Patriarche", art("lumiere", [1, 2], "", { inverse: true }), { prix: 6,
    effet: "Art de combat (tome de Lumière, à 1-2 cases, −5 Dur) : le triangle des armes est inversé pendant tout ce combat, ripostes comprises" }),
  T("Sanctuaire", "Patriarche", 8, "special", "Action, −8 Dur sur un sceptre de soin : consacre pendant 3 tours sa case et toutes les cases à 2 cases ou moins. Sur une case consacrée, toute unité, alliée ou ennemie, a +3 Rés et récupère 3 PV au début de sa phase. Un Mort-vivant y perd 3 PV à la place (jamais sous 1)"),
  // Traits communs (toutes classes) : plafond du bonus de soutien reçu (règle du 17/12/2026)
  { nom: "Camaraderie", classes: "", prix: 4, type: "auto", soutien: "B", effet: "Le bonus de soutien reçu peut monter jusqu'à +25 en Esq, Préc et Crit et +7 en Atq, Déf et Rés (au lieu de +15 et +5)" },
  { nom: "Amitié", classes: "", prix: 4, type: "auto", soutien: "A", remplace: "Camaraderie", effet: "Le bonus de soutien reçu peut monter jusqu'à +40 en Esq, Préc et Crit et +10 en Atq, Déf et Rés" },
  // Invocations (0.17.0) : traits donnés aux unités invoquées, qui ne s'achètent pas
  { ...A("Tranche esprit", "Spectre", art("griffe", [1, 1], "le coup utilise la Magie du Spectre contre la Résistance de la cible", { magique: true, coutPV: 5, dur: 0 }), { prix: 0 }), invocation: true }
];

/** Traits retirés par la révision du 18/12/2026 (ils restent sur les fiches mais n'ont plus d'effet). */
export const RETIRED_TRAITS = ["Vétéran", "Fracas", "Boost [+10 Esquive]", "Studieuse", "Chasteté", "Grande corde", "Transport ailé", "Redéploiement", "Transport"];

/** Traits renommés ou remplacés par la révision : ancien nom → nouveau (les fiches sont mises à jour en 0.8.0). */
export const TRAIT_RENAMES = { "Redéploiement": "Canto", "Chasteté": "Recueillement", "Grande corde": "Tir courbé", "Boost [+10 PV]": "PV +5",
  // 0.20.0
  "Fauchage": "Croc-en-jambe", "Ferveur des tomes": "Ferveur d'Anima", "Pacte": "Sceau occulte" };

/** Prix par classe d'un trait (« Voleur: 2; Monteur de hibou: 4 ») : texte du champ prix_classes ↔ objet. */
export function prixClassesText(map) {
  return Object.entries(map ?? {}).map(([c, v]) => `${c}: ${v}`).join("; ");
}
export function parsePrixClasses(text) {
  const out = {};
  for (const part of String(text ?? "").split(/[;\n]+/)) {
    const m = part.match(/^\s*(.+?)\s*:\s*(-?\d+)\s*$/);
    if (m) out[m[1]] = Number(m[2]);
  }
  return out;
}
/** Prix d'un trait pour une unité de ces classes : le plus bas des prix de ses classes, sinon le prix du trait. */
export function traitPriceFor(prix, prixClasses, classNames = []) {
  const map = prixClasses ?? {};
  const hits = classNames.map(c => String(c).trim().toLowerCase())
    .map(c => Object.entries(map).find(([k]) => k.trim().toLowerCase() === c)?.[1]).filter(v => v !== undefined);
  return hits.length ? Math.min(...hits) : Number(prix ?? 0);
}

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
  if (t.stat) Object.assign(system, { boost_stat: t.stat, boost_val: t.valeur ?? 0 });
  if (t.prixClasses || props?.prix_classes) system.prix_classes = prixClassesText(t.prixClasses);
  if (Number(props?.prix_pm) !== t.prix) system.prix_pm = t.prix;
  if (t.remplace && props?.remplace !== t.remplace) system.remplace = t.remplace;
  const same = target === n && Object.entries(system).every(([k, v]) => props?.[k] === v);
  if (same) return null;
  return target !== n ? { name: target, system } : { system };
}

/**
 * Pur : stats du Spectre (0.17.0), calculées à l'invocation à partir de la Magie et de la Résistance du Shaman
 * (moitiés arrondies à l'inférieur). Le Spectre garde ces stats jusqu'à la fin de la bataille.
 */
export function spectreStats(mag, res) {
  const m = Math.floor(Number(mag) || 0), r = Math.floor(Number(res) || 0);
  const hm = Math.floor(m / 2), hr = Math.floor(r / 2);
  return { pv: 10 + m, for: 6 + hm, mag: 6 + hm, def: 3 + hr, res: 7 + hr, tech: 5 + hm, vit: 5 + hm, mvt: TRAIT_RULES.spectre.mvt };
}

/**
 * Pur : Canto en trois niveaux (0.11.0). Pour une unité (noms de ses classes et de ses traits) :
 * rename = son Canto vient de l'Écuyer (aucune classe avancée ne l'offre) → devient Canto inférieur, PM remboursés ;
 * add = Écuyer ou Coursier sans aucun Canto → reçoit Canto inférieur (trait par défaut).
 */
export function cantoPlan(classNames = [], traitNames = []) {
  const cls = new Set(classNames.map(c => String(c).trim()));
  const tr = new Set(traitNames.map(t => String(t).trim()));
  const offered = [...cls].some(c => (ADVANCED_CLASSES[c]?.traitsDefaut ?? []).includes("Canto"));
  const rename = tr.has("Canto") && !offered;
  const add = !tr.has("Canto") && !tr.has("Canto inférieur") && (cls.has("Écuyer") || cls.has("Coursier"));
  return { rename, add };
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
  sermon: { pv: 3 },
  benediction: { pv: 2 },
  meditation: { pv: 5 },
  larcin: { or: 5 },
  hantise: { jetons: 4, esq: -10, res: -3 },
  barrelRoll: { jetons: 4, cases: 3 },
  siphon: { jetons: 5, degats: 5, soin: 5 },
  // 0.17.0 : Spectre (invocation du Shaman), voir spectreStats
  spectre: { jetons: 10, mvt: 5, rang: "D", arme: "Griffe spectrale", art: "Tranche esprit", mots: "volant" },
  interposition: { mult: 2 },
  // Classes avancées (19/12/2026)
  carapace: { jetons: 3 }, ventArriere: { jetons: 3 },
  interieur: { prec: 10, esq: 10 }, plaine: { prec: 10, vitAtt: 2 },
  escorte: { mvt: 1 }, furtivite: { prec: -20 }, letalite: { div: 2 },
  phalange: { for: 2, prec: 10 }, patience: { prec: 10, esq: 10 },
  soulagement: { pv: 5, portee: 2 }, formation: { par: 5, portee: 2, max: 3 },
  secondSouffle: { pv: 10 }, plongeon: { crit: 10 }, represailles: { degats: 3 }, muscles: { reduction: 0.3 },
  frenesie: { max: 10, perte: 2, folie: 10, sain: 5 }, furie: { crit: 2 }, hacheTournoyante: { max: 4, degats: 2 }, soifDeSang: { pv: 5, jetons: 3 },
  litanie: { pv: 5 }, ecailles: { def: 3 }, tantivy: { prec: 10, esq: 10, portee: 2 }, briseEpee: { prec: 20, esq: 20 },
  ameLiee: { max: 15 }, malefice: { max: 15 }, moisson: { jetons: 2, pv: 5 }, sceauOcculte: { pv: 5, jetons: 5 }, engeance: { base: 5 },
  communion: { mag: 2, pv: 3 }, epines: { degats: 5 }, premonition: { mult: 2 },
  incantation: { mag: 3 }, concentration: { crit: 15, portee: 3 }, contreSort: { esq: 15 }, ferveur: { atq: 2 },
  toucherGuerisseur: { soin: 5 }, soinAuGalop: { portee: 1 }, soutienProtection: { points: 1 },
  ralliement: { portee: 2 },
  // Classes d'élite (0.20.0)
  forteresse: { jetons: 5, max: 15 }, emousser: { for: -3 }, prudent: { jetons: 4 }, bastion: { jetons: 5, def: 5, res: 5 },
  selle: { poids: 3 }, poussee: { cases: 2 }, bocle: { max: 5 }, delestage: { jetons: 3, mvt: 2 }, piquePlantee: { cout: 2 },
  rempart: { def: 2 }, egide: { div: 2 }, briseTome: { prec: 20, esq: 20 }, tirAuGalop: { par: 2, max: 4 }, harcelement: { mvt: -2 }, volee: { prec: -10 },
  postures: { vent: { esq: 10 }, foudre: { crit: 10 } }, astra: { coups: 5, atq: 4, chance: 10 },
  coupBas: { pv: 4 }, tenaille: { atq: 4 }, pasDOmbre: { pv: 5, portee: 6 },
  frappeGardee: { res: 5 }, infusion: { feu: { atq: 3 }, vent: { esq: 10 }, foudre: { crit: 10 } }, trancheMagie: { res: -2 },
  discipline: { reduction: 2 }, lecon: { atq: 2, prec: 10 }, triangleAdepte: { atq: 2, esq: 10 }, rotation: { atq: 3, prec: 10 },
  etendard: { portee: 2, imposant: 3, pv: 15 }, oeilMortel: { div: 2, mult: 2 }, longuePortee: { portee: 1 },
  superiorite: { prec: 20, esq: 20 }, proie: { atq: 2, crit: 10 }, enlevement: { cases: 3 },
  graceAilee: { jetons: 5 }, tempete: { jetons: 10 }, fleches: { jetons: 5 },
  martyr: { pv: 20, portee: 2 }, renouveau: { pv: 5 }, foi: { pv: 10 },
  joug: { esq: -10 }, intimidation: { prec: -5, crit: -5, portee: 3 }, execution: { atq: 4 },
  fureurDomptee: { max: 15, folie: 15, sain: 10 }, sansCrainte: { crit: 10, def: -3 }, danse: { par: 5 }, carnage: { jetons: 5 },
  devoreur: { pv: 5 }, trombe: { bonus: 15, perte: 3 }, crocEtLance: { crit: 15, prec: 15 }, hargne: { ennemis: 2, atq: 2, prec: 10, crit: 10 },
  fumees: { prec: -15 }, broyage: { atq: 3 }, coupSauvage: { pv: 4, portee: 2 },
  sangNoir: { par: 10, max: 4 }, sceauMagique: { mag: -4 },
  canal: { jetons: 5, max: 15 }, conjuration: { jetons: 15 },
  alternance: { mag: 3 }, troisEcoles: { portee: 2, pv: 5, esq: 10, res: -3 },
  tempetueux: { cout: 1, portee: 2 }, amaterasu: { pv: 3, portee: 2 }, ventPorteur: { mvt: 2, portee: 2 },
  corne: { portee: 3 }, inspiration: { portee: 2, atq: 2, def: 2, res: 2 },
  mainTendue: { portee: 1 }, sanctuaire: { dur: 8, tours: 3, portee: 2, res: 3, pv: 3 }
};

/**
 * Élémentaires de l'Invocateur (0.20.0) : 1 PV, une seule capacité à usage unique, puis ils se dissipent.
 * La case d'apparition décide lequel ; stats, portées et terrains validés avec les élites le 26/12/2026.
 */
export const ELEMENTAIRES = {
  dryade: { nom: "Dryade", terrains: ["foret"], mvt: 5, mots: "infanterie", couts: { foret: 1 }, soin: 5, soinForet: 7,
    effet: "chaque allié adjacent récupère 5 PV, 7 s'il est en forêt" },
  sylphe: { nom: "Sylphe", terrains: ["plaine", "route"], mvt: 7, mots: "volant", cible: true, malus: { mvt: -3 },
    effet: "un ennemi adjacent a −3 Mouvement jusqu'au début de la prochaine phase de l'Invocateur" },
  ondine: { nom: "Ondine", terrains: ["riviere", "gue", "pont", "eau"], mvt: 6, mots: "infanterie", couts: { riviere: 1, gue: 1, eau: 1, pont: 1, plaine: 2, "*": 3 }, malus: { def: -3, res: -3 },
    effet: "chaque ennemi adjacent a −3 Déf et −3 Rés (dégressifs)" },
  gnome: { nom: "Gnome", terrains: ["colline", "montagne"], mvt: 5, mots: "infanterie", couts: { colline: 1, montagne: 1 }, obstacle: 20,
    effet: "devient un obstacle de 20 PV sur sa case" },
  salamandre: { nom: "Salamandre", terrains: ["village", "fort", "interieur", "trone", "porte"], mvt: 5, mots: "infanterie", degats: 5,
    effet: "chaque ennemi adjacent subit 5 dégâts (jamais sous 1 PV)" }
};

/** Ralliements et Rugissement (menu d'action) : bonus et malus dégressifs (0.20.0), à 2 cases ou moins, sans le lanceur. */
export const RALLIES = {
  // Barème unique (27/12/2026) : +5 aux stats, +20 en Précision et Esquive. Esquive n'a pas de classe.
  "Ralliement Précision": { cible: "allies", bonus: { prec: 20 }, label: "+20 Préc" },
  "Ralliement Esquive": { cible: "allies", bonus: { esq: 20 }, label: "+20 Esq" },
  "Ralliement Force": { cible: "allies", bonus: { for: 5 }, label: "+5 For" },
  "Ralliement Magie": { cible: "allies", bonus: { mag: 5 }, label: "+5 Mag" },
  "Ralliement Technique": { cible: "allies", bonus: { tech: 5 }, label: "+5 Tech" },
  "Ralliement Vitesse": { cible: "allies", bonus: { vit: 5 }, label: "+5 Vit" },
  "Ralliement Défense": { cible: "allies", bonus: { def: 5 }, label: "+5 Déf" },
  "Ralliement Résistance": { cible: "allies", bonus: { res: 5 }, label: "+5 Rés" },
  "Rugissement": { cible: "ennemis", bonus: { prec: -10 }, label: "−10 Préc" }
};

/**
 * Prix en PM d'un rang d'arme acheté (0.20.0). Tout le monde commence au rang D.
 * Palier de classe demandé : C en classe de base, B et A en classe avancée, S en classe d'élite (une seule arme par unité).
 * Un rang par chapitre et par arme. Le prix du rang S ne baisse jamais (entraînement, Disciplines).
 */
export const WEAPON_RANK_COST = { C: 4, B: 6, A: 8, S: 10 };
export const WEAPON_RANK_TIER = { C: 1, B: 2, A: 2, S: 3 };

/** Rang connu : les anciens rangs E et les valeurs vides comptent comme D. */
export function normRank(rank) {
  const r = String(rank ?? "").toUpperCase();
  return RANKS.includes(r) ? r : START_RANK;
}

/** Pur : achat du rang suivant dans un type d'arme : { next, cost } (cost null si le rang ne s'achète pas). */
export function nextWeaponRank(rank) {
  const next = RANKS[RANKS.indexOf(normRank(rank)) + 1] ?? null;
  return { next, cost: next ? (WEAPON_RANK_COST[next] ?? null) : null };
}

/**
 * Pur : pourquoi ce rang ne peut pas être acheté (null s'il peut l'être).
 * tier : palier de la classe actuelle ; ranks : rangs de l'unité ; bought : types d'arme déjà montés pendant ce chapitre.
 */
export function rankBlock(type, next, { tier = 1, ranks = {}, bought = [] } = {}) {
  if (!next) return "rang maximum";
  const need = WEAPON_RANK_TIER[next] ?? 1;
  if (tier < need) return `demande une classe ${need === 3 ? "d'élite" : "avancée"}`;
  if (bought.includes(type)) return "déjà monté pendant ce chapitre";
  if (next === "S" && Object.entries(ranks).some(([t, r]) => t !== type && normRank(r) === "S")) return "une seule arme au rang S par unité";
  return null;
}

/** Pur : coût de la vente d'un trait (0.20.0) : 1 PM jusqu'à 4 PM, 2 PM jusqu'à 8 PM, 3 PM au-delà. */
export const traitSaleFee = (price) => (price <= 0 ? 0 : price <= 4 ? 1 : price <= 8 ? 2 : 3);

/** Terrains « en intérieur » pour Combat en intérieur. */
export const INDOOR_TERRAINS = ["interieur", "fort", "trone", "porte"];

/** Traits à cocher dans la prévision quand leur condition est remplie : bonus appliqués pendant le combat. */
export const COMBAT_ACTIVATIONS = {
  "Charge": { jeton: null, cout: 0, label: "Charge : +2 For, +5 Préc (a utilisé au moins 6 de Mouvement, jusqu'à la fin de la phase)", bonus: { for: 2, prec: 5 } },
  "Déchaînement": { jeton: "fureur", cout: 5, label: "Déchaînement : +15 Crit (dépense 5 jetons Fureur)", bonus: { crit: 15 } },
  "Combattant prudent": { jeton: "bouclier", cout: 4, prudent: true, label: "Combattant prudent : aucune attaque double pendant ce combat (dépense 4 jetons Bouclier)" },
  "Tempête de plumes": { jeton: "aile", cout: 10, attaque: true, label: "Tempête de plumes : la première attaque, si elle touche, est critique (dépense 10 jetons Ailé)" },
  "Pacte de sang": { jeton: null, cout: 0, pv: 8, attaque: true, arme: "tome", label: "Pacte de sang : +5 Puissance (tome, perd 8 PV avant le combat)", bonus: { atq: 5 } },
  // attaque : seulement pour celui qui initie. Élan des arts (Piétinement, Piqué brutal, Charge blindée, Chute écrasante) : cochée d'office si le jeton est à 4 cases ou plus de sa case de départ
  "Piétinement": { jeton: null, cout: 0, art: true, label: "Piétinement : a utilisé au moins 4 de Mouvement" },
  "Piqué brutal": { jeton: null, cout: 0, art: true, label: "Piqué brutal : a utilisé au moins 4 de Mouvement" },
  "Charge blindée": { jeton: null, cout: 0, art: true, label: "Charge blindée : a utilisé au moins 4 de Mouvement" },
  "Chute écrasante": { jeton: null, cout: 0, art: true, label: "Chute écrasante : a utilisé au moins 4 de Mouvement" }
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
  interieur: { label: "Intérieur",    esq: 0,  def: 0 },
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
  interieur: 0xa08b74,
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
  ["interieur", "interieur"], ["salle", "interieur"], ["couloir", "interieur"],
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
  interieur: { pied: 1, lourd: 1, monte: 1, montelourd: 1, volant: 1 },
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
/** Au niveau 1 : 3 points de stats libres (2 PV = 1 point) et 6 crans pour réduire ses dés (réglage « freeCrans »). */
export const FREE_POINTS = 3;
export const FREE_CRANS = 6;
/** Au niveau 1 : d10 à ajouter dans la stat de son choix, même une stat de classe (réglage « freeD10 »). */
export const FREE_D10 = 1;
/** Prix d'un cran en PM (réglage « cranCost ») : d10→d8 2 PM, d8→d6 4 PM, d6→d4 6 PM. */
export const CRAN_COST = 2;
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
/** Gains de points : combat ou sceptre à 2 cases, fin de chapitre (partenaires déployés). Le groupe de soutien (+15) est retiré en 0.16.1 : l'intermède donne déjà des points. */
export const SUPPORT_GAINS = { action: 1, chapter: 5 };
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
/** Personnage principal (lord) : meilleure croissance (crans libres en plus) et PV de départ en plus. */
export const LORD_BONUS = { crans: 3, pv: 3 };

/* ------------------------------------------------------------------ */
/*  États                                                              */
/* ------------------------------------------------------------------ */
export const STATUS = {
  bouclier: { id: "fe-bouclier", name: "Jetons Bouclier", img: `${MODULE_PATH}/assets/status/bouclier.svg`, prop: "jet_bouclier" },
  aile:     { id: "fe-aile",     name: "Jetons Ailé",     img: `${MODULE_PATH}/assets/status/aile.svg`,     prop: "jet_aile" },
  esprit:   { id: "fe-esprit",   name: "Jetons Esprit",   img: `${MODULE_PATH}/assets/status/esprit.svg`,   prop: "jet_esprit" },
  fureur:   { id: "fe-fureur",   name: "Jetons Fureur",   img: `${MODULE_PATH}/assets/status/fureur.svg`,   prop: "jet_fureur" },
  blessure: { id: "fe-blessure", name: "Blessures",       img: `${MODULE_PATH}/assets/status/blessure.svg`, prop: "blessures" },
  silence:  { id: "fe-silence",  name: "Silence",         img: `${MODULE_PATH}/assets/status/silence.svg` },
  poison:   { id: "fe-poison",   name: "Empoisonné",      img: `${MODULE_PATH}/assets/status/poison.svg` },
  sommeil:  { id: "fe-sommeil",  name: "Endormi",         img: `${MODULE_PATH}/assets/status/sommeil.svg` },
  folie:    { id: "fe-folie",    name: "Folie",           img: `${MODULE_PATH}/assets/status/folie.svg` },
  bonus:    { id: "fe-bonus",    name: "Bonus temporaire", img: `${MODULE_PATH}/assets/status/bonus.svg` },
  malus:    { id: "fe-malus",    name: "Malus temporaire", img: `${MODULE_PATH}/assets/status/malus.svg` },
  entrave:  { id: "fe-entrave",  name: "Entravé",         img: `${MODULE_PATH}/assets/status/entrave.svg` },
  alourdi:  { id: "fe-alourdi",  name: "Alourdi",         img: `${MODULE_PATH}/assets/status/alourdi.svg` }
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
/** Réglage « Anneau dynamique des jetons » (activé hors Foundry et tant que le réglage n'est pas enregistré). */
export function ringEnabled() {
  try { return globalThis.game?.settings?.get(MODULE_ID, "tokenRing") !== false; } catch (e) { return true; }
}

/* ------------------------------------------------------------------ */
/*  Animations JB2A et BLFX (un chemin installé tiré au hasard)        */
/* ------------------------------------------------------------------ */
/**
 * Moment de l'impact (son, chiffres, tremblement), en ms depuis la FIN de l'animation d'arme :
 * -250 = 250 ms avant la fin, 0 = à la fin, +100 = 100 ms après. Réglable en global et par type d'arme.
 */
export const DEFAULT_IMPACT_FROM_END = -250;

// Chaque entrée : une liste de chemins (un chemin installé est tiré au hasard), ou des étapes
// { lanceur: [...], projectile: [...], cible: [...] } : sur l'attaquant, de l'attaquant vers la cible, sur la cible.
// Une liste seule vaut « projectile » pour une arme et « cible » pour les autres fonctions.
// Sans longueur (15ft, 30ft…) au bout du chemin, Sequencer prend celle qui correspond à la distance.
const SOIN = ["jb2a.healing_generic.200px.green"];
const V024 = (path) => [0, 2, 4].map(i => `${path}.${i}`);
export const DEFAULT_ANIMATIONS = {
  // Armes : nom de l'arme, puis variante, puis type (voir weaponAnimationKeys)
  epee: V024("jb2a.sword.melee.01.white"),
  epee_fine: V024("jb2a.rapier.melee.01.white"),
  epee_magique: ["jb2a.sword.melee.fire.blue"],
  cuiracide: ["jb2a.melee_attack.01.bonesword.01"],
  epee_longue: ["jb2a.greatsword.melee.standard.white"],
  dague: ["jb2a.dagger.melee.02.white"],
  dague_de_jet: ["jb2a.dagger.throw.01.white"],
  fer_letal: V024("jb2a.scimitar.melee.01.white"),
  lance: V024("jb2a.spear.melee.01.white"),
  lance_distance: ["jb2a.spear.throw.01"],
  caballucide: V024("jb2a.halberd.melee.01.white"),
  lance_letale: V024("jb2a.glaive.melee.01.white"),
  hache: ["jb2a.handaxe.melee.standard.white"],
  hache_distance: ["jb2a.handaxe.throw.01"],
  hache_noire: ["jb2a.greataxe.melee.fire.dark_purple"],
  arc: ["jb2a.arrow.physical.white.01"],
  arc_venin: ["jb2a.arrow.poison.green.02"],
  baliste: ["jb2a.bolt.physical.white"],
  griffe: { cible: ["jb2a.claws.400px.red", "jb2a.claws.200px.red"] }, // Griffe spectrale (0.17.0)
  anima: ["jb2a.fire_bolt.orange"],
  anima_feu: ["jb2a.fire_bolt.orange"],
  anima_vent: ["jb2a.ranged_slash.instant.001.greenyellow"],
  anima_foudre: { cible: ["jb2a.lightning_strike.yellow.0"] },
  fulguration: ["jb2a.chain_lightning.primary.yellow"],
  lumiere: ["jb2a.guiding_bolt.01.yellow"],
  purge: { lanceur: ["jb2a.divine_smite.caster.blueyellow"], cible: ["jb2a.divine_smite.target.blueyellow"] },
  tenebres: ["jb2a.eldritch_blast.dark_purple"],
  eclipse: { cible: ["jb2a.energy_field.02.above.purple"] },
  luna: { cible: ["jb2a.energy_attack.01.dark_purple.1"] },
  // Moment du coup
  impact: ["jb2a.impact.001.blue", "jb2a.impact.004.orange"], // coup physique qui touche, hors critique
  critique_charge: ["jb2a.extras.tmfx.outpulse.circle.01.fast"],
  critique: ["jb2a.impact.ground_crack.orange.01"],
  critique_message: ["jb2a.ui.critical.red.0"],
  esquive: ["jb2a.smoke.puff.side.grey"],
  rate: ["jb2a.ui.miss.white"],
  mort: ["jb2a.icon.skull.dark_red"],
  miracle: ["jb2a.markers.light.intro.blue"],
  requiem: ["jb2a.divine_smite.caster.standard.yellowwhite"],
  nosferatu: ["jb2a.energy_beam.normal.dark_purplered.02"], // de la cible vers l'attaquant
  hache_noire_blesse: ["jb2a.impact.dark.01.red.0"],
  // Socle sous les deux jetons pendant le combat, selon leur camp
  combat_allie: ["jb2a.token_stage.round.blue.01.04"],
  combat_ennemi: ["jb2a.token_stage.round.red.01.04"],
  combat_neutre: ["jb2a.token_stage.round.green.01.04"],
  // Sceptres
  soin: SOIN, // Soin, Guérison, Fortifiant
  recouvrement: ["jb2a.cure_wounds.400px.green"],
  halo: ["jb2a.template_circle.out_pulse.02.burst.greenorange"], // sur le lanceur ; chaque allié soigné joue « soin »
  restauration: ["jb2a.markers.light.complete.green"],
  silence: ["jb2a.markers.mute.purple.02"],
  sommeil: ["jb2a.sleep.target.dark_purple"],
  folie: ["jb2a.markers.stun.purple.01"],
  teleporte: ["jb2a.teleport.01.green"], // Téléporte et Secours, sur l'allié déplacé
  // Objets utilisés (Potion, Élixir, Antidote, boosters, Eau bénite…) : comme le soin
  objet: SOIN
};

/** Lignées des tomes d'Anima, pour leurs animations. */
export const ANIMA_LINES = {
  feu: ["Flamme", "Brasier", "Incinération", "Bolganone"],
  vent: ["Bourrasque", "Vent", "Tempête", "Excalibur"],
  foudre: ["Foudre", "Orage", "Thoron"]
};
