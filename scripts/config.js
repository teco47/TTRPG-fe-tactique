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
  return `modules/${MODULE_ID}`;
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
 * Effets spéciaux des armes physiques (0.19.0, inspirés de Fire Emblem 7).
 * brave : deux coups d'affilée à chaque attaque ; inverse : inverse le triangle et double son bonus/malus ;
 * lumiere : magique à distance (For/2 + Pui contre Rés, pas de critique) ; runique : toujours magique et rend les dégâts en PV ;
 * diabolique : quand elle touche, HACHE_NOIRE_CHANCE % de chances que le coup frappe son porteur.
 */
export const HACHE_NOIRE_CHANCE = 30;

// Noms de la version française de Fire Emblem 7 (orthographe moderne). Stats : Pui ≈ Mt × 0,8, Poids ≈ (Wt − 4) × 0,55, prix ≈ 0,6 × FE7.
// [nom, type, pui, préc, crit, poids, dur, prix, rang, options { portee, efficace, special, sansRiposte, effet, base }]
const P12 = [1, 2];
export const WEAPONS = [
  // Armes de base (le générateur d'ennemis s'en sert)
  ["Épée bronze", "epee", 2, 90, null, 0, 50, 120, "E", { base: true }],
  ["Épée fer", "epee", 4, 85, 0, 1, 40, 200, "E", { base: true }],
  ["Épée acier", "epee", 7, 75, 0, 4, 30, 400, "C", { base: true }],
  ["Épée argent", "epee", 10, 80, 0, 3, 20, 1000, "A", { base: true }],
  ["Lance bronze", "lance", 3, 85, null, 1, 50, 120, "E", { base: true }],
  ["Lance fer", "lance", 5, 80, 0, 2, 40, 200, "E", { base: true }],
  ["Lance acier", "lance", 8, 70, 0, 5, 30, 400, "C", { base: true }],
  ["Lance argent", "lance", 11, 75, 0, 4, 20, 1000, "A", { base: true }],
  ["Hache bronze", "hache", 4, 75, null, 2, 50, 120, "E", { base: true }],
  ["Hache fer", "hache", 6, 70, 0, 3, 40, 200, "E", { base: true }],
  ["Hache acier", "hache", 9, 60, 0, 6, 30, 400, "C", { base: true }],
  ["Hache argent", "hache", 12, 65, 0, 5, 20, 1000, "A", { base: true }],
  ["Arc bronze", "arc", 2, 85, null, 0, 50, 120, "E", { base: true }],
  ["Arc fer", "arc", 4, 80, 0, 1, 40, 200, "E", { base: true }],
  ["Arc acier", "arc", 7, 70, 0, 3, 30, 400, "C", { base: true }],
  ["Arc argent", "arc", 10, 75, 0, 2, 20, 1000, "A", { base: true }],
  // Épées
  ["Épée fine", "epee", 3, 95, 5, 0, 30, 290, "D"],
  ["Épée longue", "epee", 5, 85, 0, 4, 18, 760, "D", { efficace: "cavalier", effet: "Efficace contre les cavaliers" }],
  ["Cuiracide", "epee", 6, 80, 0, 4, 18, 760, "D", { efficace: "blinde", effet: "Efficace contre les unités blindées" }],
  ["Wo Dao", "epee", 6, 75, 35, 1, 20, 720, "D"],
  ["Fer létal", "epee", 7, 75, 30, 1, 20, 780, "B"],
  ["Dracocide", "epee", 6, 75, 0, 1, 20, 1800, "B", { efficace: "dragon", effet: "Efficace contre les dragons" }],
  ["Lame acier", "epee", 9, 65, 0, 6, 25, 750, "B"],
  ["Brise-lance", "epee", 7, 75, 5, 3, 15, 1080, "B", { special: "inverse", effet: "Inverse le triangle et double son effet : avantage contre les lances, désavantage contre les haches" }],
  ["Épée-lumière", "epee", 7, 70, 0, 3, 25, 750, "B", { portee: P12, special: "lumiere", effet: "À 2 cases : magique (For/2 + Pui contre la Rés, pas de critique)" }],
  ["Épée héros", "epee", 7, 75, 0, 4, 30, 1800, "A", { special: "brave", effet: "Deux coups d'affilée à chaque attaque" }],
  ["Lame argent", "epee", 11, 60, 0, 5, 15, 1080, "A"],
  ["Épée runique", "epee", 10, 65, 0, 4, 15, 1980, "A", { portee: P12, special: "runique", effet: "Magique (For/2 + Pui contre la Rés, pas de critique), rend en PV les dégâts infligés" }],
  ["Fer impérial", "epee", 16, 85, 0, 3, 25, 9000, "S"],
  // Lances
  ["Lance fine", "lance", 3, 85, 5, 0, 30, 270, "D"],
  ["Javelot", "lance", 4, 65, 0, 4, 20, 240, "D", { portee: P12, effet: "Portée 1-2" }],
  ["Épieu lourd", "lance", 7, 70, 0, 6, 16, 720, "D", { efficace: "blinde", effet: "Efficace contre les unités blindées" }],
  ["Caballucide", "lance", 6, 70, 0, 5, 16, 620, "D", { efficace: "cavalier", effet: "Efficace contre les cavaliers" }],
  ["Petit épieu", "lance", 7, 60, 0, 4, 18, 540, "B", { portee: P12, effet: "Portée 1-2" }],
  ["Lance létale", "lance", 8, 70, 30, 3, 20, 720, "B"],
  ["Brise-hache", "lance", 8, 70, 5, 4, 15, 1170, "B", { special: "inverse", effet: "Inverse le triangle et double son effet : avantage contre les haches, désavantage contre les épées" }],
  ["Épieu", "lance", 10, 70, 5, 3, 15, 5400, "A", { portee: P12, effet: "Portée 1-2" }],
  ["Lance héros", "lance", 8, 70, 0, 6, 30, 4500, "A", { special: "brave", effet: "Deux coups d'affilée à chaque attaque" }],
  ["Rex Hasta", "lance", 17, 80, 0, 4, 25, 9000, "S"],
  // Haches
  ["Bipenne", "hache", 5, 60, 0, 4, 20, 180, "D", { portee: P12, effet: "Portée 1-2" }],
  ["Hallebarde", "hache", 8, 60, 0, 6, 18, 490, "D", { efficace: "cavalier", effet: "Efficace contre les cavaliers" }],
  ["Massue", "hache", 8, 55, 0, 6, 20, 480, "D", { efficace: "blinde", effet: "Efficace contre les unités blindées" }],
  ["Hache noire", "hache", 14, 55, 0, 8, 20, 540, "D", { special: "diabolique", effet: "Quand elle touche : 30 % de chances que le coup frappe son porteur" }],
  ["Hache létale", "hache", 9, 65, 30, 4, 20, 600, "B"],
  ["Brise-lame", "hache", 9, 65, 5, 5, 15, 1260, "B", { special: "inverse", effet: "Inverse le triangle et double son effet : avantage contre les épées, désavantage contre les lances" }],
  ["Tomahawk", "hache", 10, 65, 0, 6, 15, 1800, "A", { portee: P12, effet: "Portée 1-2" }],
  ["Hache héros", "hache", 8, 65, 0, 7, 30, 1350, "A", { special: "brave", effet: "Deux coups d'affilée à chaque attaque" }],
  ["Basilikos", "hache", 18, 75, 0, 5, 25, 9000, "S"],
  // Arcs
  ["Arc court", "arc", 4, 85, 10, 0, 22, 1060, "D"],
  ["Arc long", "arc", 4, 65, 0, 3, 20, 1200, "D", { portee: [2, 3], effet: "Portée 2-3" }],
  ["Arc létal", "arc", 7, 75, 30, 1, 20, 840, "B"],
  ["Arc héros", "arc", 8, 70, 0, 4, 30, 4500, "A", { special: "brave", effet: "Deux coups d'affilée à chaque attaque" }],
  ["Arbalète", "arc", 16, 80, 0, 1, 25, 9000, "S"],
  // Balistes : posées sur la carte par le MJ
  ["Baliste", "arc", 6, 70, 0, 9, 5, 0, "E", { portee: [3, 10], sansRiposte: true, effet: "Baliste : portée 3-10, pas de riposte" }],
  ["Baliste létale", "arc", 10, 65, 10, 9, 5, 0, "E", { portee: [3, 10], sansRiposte: true, effet: "Baliste : portée 3-10, pas de riposte" }],
  ["Baliste-fer", "arc", 10, 60, 0, 9, 5, 0, "E", { portee: [3, 15], sansRiposte: true, effet: "Baliste : portée 3-15, pas de riposte" }]
].map(([nom, type, pui, prec, crit, poids, dur, prix, rang, o = {}]) => ({
  nom, type, pui, prec, crit, poids, dur, prix, rang,
  // l'arc frappe à 2 cases (document de conception)
  porMin: o.portee ? o.portee[0] : (type === "arc" ? 2 : 1), porMax: o.portee ? o.portee[1] : (type === "arc" ? 2 : 1),
  efficace: o.efficace ?? "", special: o.special ?? "aucun", sansRiposte: !!o.sansRiposte, effet: o.effet ?? "", base: !!o.base
}));

/** 0.19.0 : noms des armes de base alignés sur Fire Emblem 7 (« Épée de fer » -> « Épée fer »). */
export const WEAPON_RENAMES = Object.fromEntries(["epee", "lance", "hache", "arc"].flatMap(t => {
  const label = { epee: "Épée", lance: "Lance", hache: "Hache", arc: "Arc" }[t];
  return [["bronze", "de bronze"], ["fer", "de fer"], ["acier", "d'acier"], ["argent", "d'argent"]]
    .map(([m, old]) => [`${label} ${old}`, `${label} ${m}`]);
}));

// [nom, école, rang, pui, préc, crit, poids, dur, prix, special, effet, portée]
export const TOMES = [
  ["Feu", "anima", "E", 4, 85, 0, 1, 40, 240],
  ["Foudre", "anima", "D", 6, 75, 5, 1, 35, 300],
  ["Grand feu", "anima", "C", 8, 80, 0, 3, 30, 520],
  ["Fulguration", "anima", "B", 10, 55, 0, 7, 5, 1100, "siege", "Portée 3-10, pas de riposte", [3, 10]],
  ["Fimbulvetr", "anima", "A", 10, 75, 0, 4, 20, 2600],
  ["Excalibur", "anima", "S", 14, 85, 10, 4, 25, 10800],
  ["Brasier", "anima", "Perso", 11, 80, 5, 4, 20, 0, "aucun", "+5 Esquive, efficace contre les dragons", null, "dragon", 5],
  ["Éclair", "lumiere", "E", 3, 90, 5, 1, 35, 270],
  ["Éclat", "lumiere", "D", 5, 85, 8, 2, 30, 390],
  ["Divin", "lumiere", "C", 6, 80, 10, 4, 25, 1100],
  ["Purge", "lumiere", "B", 8, 70, 5, 7, 5, 1300, "siege", "Portée 3-10, pas de riposte", [3, 10]],
  ["Aura", "lumiere", "A", 10, 80, 15, 5, 20, 3400],
  ["Luce", "lumiere", "S", 13, 90, 25, 5, 25, 13000],
  ["Auréole", "lumiere", "Perso", 12, 85, 5, 4, 20, 0, "aucun", "+5 Rés", null, "", 0, 5],
  ["Ombre", "tenebres", "E", 5, 80, 0, 1, 50, 250],
  ["Flux", "tenebres", "D", 6, 75, 0, 2, 45, 390],
  ["Luna", "tenebres", "C", 0, 90, 20, 4, 35, 2250, "luna", "Ignore la Résistance"],
  ["Nosferatu", "tenebres", "C", 8, 65, 0, 4, 20, 1400, "nosferatu", "Rend en PV les dégâts infligés"],
  ["Éclipse", "tenebres", "B", 0, 25, 0, 4, 5, 1700, "eclipse", "Portée 3-10, pas de riposte ; réduit les PV de la cible de moitié", [3, 10]],
  ["Fenrir", "tenebres", "A", 12, 65, 0, 6, 20, 3900],
  ["Gespenst", "tenebres", "S", 18, 75, 0, 7, 25, 15000]
].map(([nom, type, rang, pui, prec, crit, poids, dur, prix, special = "aucun", effet = "", portee = null, efficace = "", bonusEsq = 0, bonusRes = 0]) => ({
  nom, type, rang, pui, prec, crit, poids, dur, prix,
  porMin: portee ? portee[0] : 1, porMax: portee ? portee[1] : 2,
  special: special === "siege" ? "aucun" : special,
  sansRiposte: special === "siege" || special === "eclipse",
  effet, efficace, bonusEsq, bonusRes
}));

// [nom, rang, effet (clé), soin de base, portée min, portée max, dur, prix, description]
export const STAVES = [
  ["Soin", "E", "soin", 10, 1, 1, 20, 300, "Soigne 10 + Mag/2 PV"],
  ["Guérison", "D", "soin", 15, 1, 1, 20, 600, "Soigne 15 + Mag/2 PV"],
  ["Silence", "C", "silence", 0, 2, 6, 10, 900, "La cible ne peut plus utiliser de tome jusqu'à la fin de sa prochaine phase. Touche automatiquement"],
  ["Restauration", "B", "soin", 20, 1, 1, 20, 900, "Soigne 20 + Mag/2 PV"],
  ["Recouvrement", "A", "recouvrement", 0, 1, 1, 10, 1200, "Soin complet"]
].map(([nom, rang, effetCle, soin, porMin, porMax, dur, prix, effet]) => ({
  nom, type: "sceptre", rang, effetCle, soin, porMin, porMax, dur, prix, effet
}));

// [nom, effet (clé), valeur, utilisations, prix, description]
export const OBJECTS = [
  ["Potion", "soin", 10, 3, 200, "Soigne 10 PV"],
  ["Élixir", "soin", 20, 3, 400, "Soigne 20 PV"],
  ["Clé", "cle", 0, 1, 200, "Ouvre un coffre ou une porte"],
  ["Fleur", "autre", 0, 1, 0, "Objet de quête : à offrir à quelqu'un (ex. Flogi au chapitre 1)"],
  ["Booster", "booster", 2, 1, 0, "+2 permanent à une stat (+5 pour les PV, +1 pour le Mouvement)"],
  ["Magister", "magister", 0, 1, 600, "Promotion d'une classe de base vers une classe avancée, à partir du niveau 10"],
  ["Magister supérieur", "magister", 0, 1, 1400, "Promotion d'une classe avancée vers une classe d'élite, à partir du niveau 20"],
  ["Magister d'équivalence", "magister", 0, 1, 1400, "Passe dans la classe d'un allié avec qui l'unité a un soutien de rang A ou plus (voir règles)"]
].map(([nom, effetCle, valeur, uses, prix, effet]) => ({ nom, effetCle, valeur, uses, prix, effet }));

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
  "Scribe":     { pv: 19, for: 3, mag: 8, def: 3, res: 7, tech: 6, vit: 6, des: ["mag", "res"], armes: ["lumiere"], depart: "Éclair", mvt: 5 },
  "Sauvage":    { pv: 23, for: 7, mag: 3, def: 5, res: 4, tech: 5, vit: 7, des: ["for", "vit"], armes: ["hache"], depart: "Hache bronze", mvt: 5 },
  "Moine":      { pv: 19, for: 3, mag: 8, def: 3, res: 8, tech: 5, vit: 6, des: ["res", "pv"], armes: ["sceptre"], depart: "Soin", mvt: 5 },
  "Apprentie":  { pv: 19, for: 3, mag: 8, def: 3, res: 6, tech: 7, vit: 6, des: ["mag", "tech"], armes: ["anima"], depart: "Feu", mvt: 5 },
  "Shaman":     { pv: 19, for: 3, mag: 9, def: 4, res: 7, tech: 6, vit: 4, des: ["mag", "pv"], armes: ["tenebres"], depart: "Ombre", mvt: 5, traitDefaut: "Esprit" }
};

/* ------------------------------------------------------------------ */
/*  Mots-clés d'unité (cibles des armes « efficaces contre »)          */
/* ------------------------------------------------------------------ */
// cle : valeur à écrire dans « Efficace contre » d'une arme
export const KEYWORDS = [
  { nom: "Infanterie", cle: "infanterie", effet: "Unité à pied. Mot-clé par défaut : toute unité qui n'est ni Cavalier, ni Blindé, ni Volant l'a d'office" },
  { nom: "Volant", cle: "volant", effet: "Unité volante : se déplace au profil Volant ; les arcs avec Tir au pigeon sont efficaces contre elle" },
  { nom: "Cavalier", cle: "cavalier", effet: "Unité montée : se déplace au profil Monté (Monté lourd si elle est aussi Blindée)" },
  { nom: "Blindé", cle: "blinde", effet: "Unité en armure lourde : se déplace au profil Lourd (Monté lourd si elle est aussi Cavalier)" },
  { nom: "Dragon", cle: "dragon", effet: "Dragon ou unité draconique" },
  { nom: "Monstre", cle: "monstre", effet: "Créature monstrueuse" }
];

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
/*  Traits des classes de base (version de Teco du 25/11/2026)         */
/* ------------------------------------------------------------------ */
// type : jetons (génère des jetons, automatisé), boost (automatisé), auto (automatisé par le moteur), manuel
// requis : trait demandé (sinon +2 PM) ; remplace : trait remplacé sur la fiche (sinon on paie aussi son prix) ;
// soutien : rang de soutien minimum avec au moins un allié.
export const TRAITS = [
  { nom: "Bouclier", classes: "Soldat", prix: 0, type: "jetons", effet: "+1 jeton Bouclier par coup reçu (un double coup en donne 2), maximum 10" },
  { nom: "Garde ferme", classes: "Soldat", prix: 2, type: "manuel", effet: "+2 Déf s'il ne s'est pas déplacé ce tour" },
  { nom: "Mur de boucliers", classes: "Soldat", prix: 4, type: "manuel", effet: "Dépense 4 jetons Bouclier : +3 Déf à chaque allié adjacent jusqu'à sa prochaine phase" },
  { nom: "Interposition", classes: "Soldat", prix: 6, type: "manuel", effet: "Dépense 10 jetons Bouclier : prend les coups reçus par un allié adjacent pendant tout un combat" },
  { nom: "Serment", classes: "Écuyer", prix: 2, type: "auto", effet: "+10 Précision s'il est adjacent à un personnage principal" },
  { nom: "Charge", classes: "Écuyer", prix: 4, type: "manuel", effet: "S'il s'est déplacé d'au moins 6 cases : +2 For et +5 Précision jusqu'à la fin de son activation" },
  { nom: "Redéploiement", classes: "Écuyer", prix: 6, type: "manuel", effet: "Après une action (attaque, objet, dialogue, etc.), il peut utiliser le reste de son déplacement" },
  { nom: "Ailé", classes: "Coursier", prix: 0, type: "jetons", effet: "+1 jeton Ailé par coup esquivé, maximum 10" },
  { nom: "Boost [+10 Esquive]", classes: "Coursier", prix: 4, type: "boost", stat: "esq", valeur: 10, effet: "+10 Esquive" },
  { nom: "Piqué", classes: "Coursier", prix: 2, type: "manuel", effet: "Dépense 2 jetons Ailé avant un combat : +10 Critique" },
  { nom: "Barrel Roll", classes: "Coursier", prix: 4, type: "manuel", effet: "S'il sort d'un combat après avoir esquivé un coup, dépense 4 jetons Ailé pour se déplacer de 3 cases" },
  { nom: "Transport ailé", classes: "Coursier", prix: 6, type: "manuel", effet: "Prend un allié adjacent, se déplace de 2 cases par jeton Ailé dépensé (au plus son Mouvement), puis dépose l'allié sur une case adjacente. Sinon, l'allié va sur la case libre la plus proche et subit 5 dégâts par case d'écart. Compte comme son action" },
  { nom: "Forestier", classes: "Chasseur, Sauvage", prix: 2, type: "auto", effet: "La forêt coûte 1 Mouvement de moins" },
  { nom: "Tir au pigeon", classes: "Chasseur", prix: 4, type: "auto", effet: "Ses arcs sont efficaces contre les unités volantes" },
  { nom: "Grande corde", classes: "Chasseur", prix: 6, type: "auto", effet: "+1 portée maximale avec un arc" },
  { nom: "Crochetage", classes: "Voleur", prix: 2, type: "manuel", effet: "Ouvre portes et coffres sans clé" },
  { nom: "Insaisissable", classes: "Voleur", prix: 4, type: "manuel", effet: "Traverse les cases ennemies" },
  { nom: "Larcin", classes: "Voleur", prix: 4, type: "manuel", effet: "Vole 10 or × l'écart de Vitesse avec la cible" },
  { nom: "Boost [+10 PV]", classes: "Brute", prix: 4, type: "boost", stat: "pv", valeur: 10, effet: "+10 PV max" },
  { nom: "Fracas", classes: "Brute", prix: 4, type: "manuel", effet: "Pendant tout le combat : −10 Précision et +5 For, et −5 durabilité de la hache par coup porté. Si une attaque touche, la cible recule d'une case et perd 3 Déf jusqu'à la fin de la prochaine phase ennemie" },
  { nom: "Rage", classes: "Brute", prix: 6, type: "auto", effet: "Sous la moitié de ses PV : +3 For et +15 Critique" },
  { nom: "Prime", classes: "Mercenaire", prix: 2, type: "auto", effet: "Chaque ennemi tué rapporte 25 or" },
  { nom: "Duelliste", classes: "Mercenaire", prix: 4, type: "auto", effet: "+10 Précision et +10 Esquive si aucun allié de la cible ne lui est adjacent" },
  { nom: "Vétéran", classes: "Mercenaire", prix: 4, type: "manuel", effet: "Paye 200 or pour relancer un jet de toucher" },
  { nom: "Lecture", classes: "Scribe, Apprentie", prix: 2, type: "manuel", effet: "S'il n'a fait aucune action au tour précédent : +5 Mag jusqu'à la fin de la phase joueur" },
  { nom: "Chasteté", classes: "Scribe", prix: 4, type: "manuel", effet: "Si aucun personnage du sexe opposé (ou du même sexe, au choix du MJ) ne lui est adjacent : +10 Précision et +3 Mag" },
  { nom: "Miracle", classes: "Scribe, Moine", prix: 6, type: "auto", effet: "S'il a au moins 50 % de ses PV et qu'un coup devrait le tuer, il survit à 1 PV" },
  { nom: "Être des bois", classes: "Sauvage", prix: 4, type: "auto", effet: "En forêt : +10 Précision et +10 Esquive" },
  { nom: "Désespoir", classes: "Sauvage", prix: 6, type: "auto", effet: "S'il engage un combat avec 50 % de ses PV ou moins, il porte toutes ses attaques avant la riposte de la cible" },
  { nom: "Méditation", classes: "Moine", prix: 2, type: "manuel", effet: "Au début de sa phase, s'il n'a eu aucun combat depuis le début de sa phase précédente : soigne 10 % de ses PV max" },
  { nom: "Bénédiction", classes: "Moine", prix: 4, type: "manuel", effet: "Au début de chaque phase joueur, soigne 2 PV à chaque allié adjacent" },
  { nom: "Studieuse", classes: "Apprentie", prix: 2, type: "manuel", effet: "+5 EXP par tour sans agir" },
  { nom: "Surcharge", classes: "Apprentie", prix: 4, type: "manuel", effet: "Pendant tout le combat : +1 portée maximale et +5 Mag, et −5 durabilité du tome par coup porté" },
  { nom: "Esprit", classes: "Shaman", prix: 0, type: "jetons", effet: "+1 jeton Esprit par attaque magique qui inflige des dégâts, maximum 10" },
  { nom: "Hantise", classes: "Shaman", prix: 4, type: "manuel", effet: "Réaction : dès qu'un ennemi adjacent lui inflige des dégâts, le joueur peut dépenser 4 jetons Esprit : l'ennemi a −10 Esquive et −3 Rés jusqu'à la fin de la prochaine phase joueur" },
  { nom: "Siphon", classes: "Shaman", prix: 4, type: "manuel", effet: "Dépense 5 jetons Esprit : sa prochaine attaque qui touche le soigne de la moitié des dégâts infligés" },
  { nom: "Spectre", classes: "Shaman", prix: 6, type: "manuel", effet: "Dépense 10 jetons Esprit : sa prochaine attaque est un critique garanti" },
  // Traits communs (toutes classes) : plafond du bonus de soutien reçu (règle du 17/12/2026)
  { nom: "Camaraderie", classes: "", prix: 4, type: "auto", soutien: "B", effet: "Le bonus de soutien reçu peut monter jusqu'à +25 en Esq, Préc et Crit et +7 en Atq, Déf et Rés (au lieu de +15 et +5)" },
  { nom: "Amitié", classes: "", prix: 4, type: "auto", soutien: "A", remplace: "Camaraderie", effet: "Le bonus de soutien reçu peut monter jusqu'à +40 en Esq, Préc et Crit et +10 en Atq, Déf et Rés" }
];

/** Traits activables avant un combat dans la fenêtre de prévision (coût en jetons). */
export const COMBAT_ACTIVATIONS = {
  "Piqué":   { jeton: "aile",   cout: 2,  label: "Piqué (2 Ailé) : +10 Critique" },
  "Spectre": { jeton: "esprit", cout: 10, label: "Spectre (10 Esprit) : critique garanti" },
  "Siphon":  { jeton: "esprit", cout: 5,  label: "Siphon (5 Esprit) : soigne la moitié des dégâts" },
  "Fracas":  { jeton: null,     cout: 0,  label: "Fracas : −10 Préc, +5 For, −5 durabilité par coup" },
  "Surcharge": { jeton: null,   cout: 0,  label: "Surcharge : +1 portée, +5 Mag, −5 durabilité par coup" },
  // Traits à condition (le joueur coche s'il remplit la condition) : bonus appliqués pendant le combat
  "Garde ferme": { jeton: null, cout: 0, label: "Garde ferme : +2 Déf (ne s'est pas déplacé ce tour)", bonus: { def: 2 } },
  "Charge":      { jeton: null, cout: 0, label: "Charge : +2 For, +5 Préc (déplacé d'au moins 6 cases)", bonus: { for: 2, prec: 5 } },
  "Lecture":     { jeton: null, cout: 0, label: "Lecture : +5 Mag (aucune action au tour précédent)", bonus: { mag: 5 } },
  "Chasteté":    { jeton: null, cout: 0, label: "Chasteté : +10 Préc, +3 Mag (condition du trait remplie)", bonus: { prec: 10, mag: 3 } }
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
