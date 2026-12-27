/**
 * FE Tactique – règles de l'interlude (document « Intermède et tests hors combat », 21/12/2026).
 * Entraînement, étude, fouille, repas et repos : prix, difficultés, chances et résultats.
 * Tout est pur : aucune lecture de Foundry ici, l'interface est dans camp.js.
 */
import { RANKS, normRank, WEAPON_RANK_COST } from "./config.js";

export const CAMP_POINTS = 4;          // points d'action de l'équipe
export const MOTIVATION_MAX = 3;

/** Ordre des lieux de la carte d'interlude. */
export const CAMP_ACTIONS = {
  entr:    { label: "Entraînement", icon: "fa-solid fa-khanda",         seats: 2, mot: -1, text: "Une paire travaille deux types d'arme et réduit le prix de son prochain rang." },
  etude:   { label: "Étude",        icon: "fa-solid fa-book-open",      seats: 2, mot: -1, text: "Une paire étudie ensemble. Les dés seuls comptent, sans bonus." },
  fouille: { label: "Fouille",      icon: "fa-solid fa-gem",            seats: 2, mot: -1, text: "Une paire explore un lieu et rapporte de l'or et des matériaux." },
  repas:   { label: "Repas",        icon: "fa-solid fa-utensils",       seats: 3, mot: 0,  text: "Trois convives partagent un plat. Le score dépend de leurs goûts." },
  repos:   { label: "Repos",        icon: "fa-solid fa-campground",     seats: 1, mot: 2,  text: "Une unité reprend 2 de motivation et peut guérir d'une blessure." }
};

export const DEGREES = ["Excellent", "Très bien", "Bien", "Passable", "Échec"];
/** Points de soutien gagnés par la paire (test) ou par chaque relation à table (repas). */
export const PAIR_SUPPORT = [6, 4, 2, 1, 0];
export const MEAL_SUPPORT = [8, 5, 3, 2, 0];
export const MEAL_MOTIVATION = [2, 1, 1, 0, 0];

export const LEVELS = {
  facile:    { label: "Facile",    dd: 20, prix: 300, or: 0,   tirages: 2, reduc: { C: 1 } },
  moyen:     { label: "Moyen",     dd: 25, prix: 450, or: 100, tirages: 3, reduc: { B: 1, C: 2 } },
  difficile: { label: "Difficile", dd: 30, prix: 600, or: 200, tirages: 4, reduc: { A: 1, B: 2, C: 3 } }
};
export const STUDY = { dd: 20, prix: 300, exp: [40, 20, 10, 5, 0], pm: [1, 1, 0, 0, 0] };
export const MEAL_PRICE = 100;

export const CARE = {
  aucun:      { label: "Sous la tente", prix: 0,    bonus: 0 },
  infirmerie: { label: "Infirmerie",    prix: 500,  bonus: 3 },
  hopital:    { label: "Hôpital",       prix: 1250, bonus: 6 }
};

/** Lieux de fouille : or de base et butin d'un d10 (nombre de faces par matériau). « +100 or » est de l'or, pas un objet. */
export const PLACES = {
  village:  { label: "Village agricole",  or: 150, butin: { "Céréales": 3, "Légumes": 2, "Miel": 2, "Vinaigre": 1, "Viande": 1, "Jadeïth": 1 } },
  riviere:  { label: "Cours d'eau",       or: 100, butin: { "Poisson": 2, "Azuline": 2, "Pierre d'affûtage": 2, "Légumes": 1, "Fruits": 1, "Herbes amères": 1, "Vinaigre": 1 } },
  plage:    { label: "Plage",             or: 100, butin: { "Poisson": 4, "Sel": 2, "Azuline": 2, "Pierre d'affûtage": 1, "Herbes amères": 1 } },
  temple:   { label: "Temple en ruine",   or: 100, butin: { "Parchemin": 3, "Ivoryline": 2, "Fruits": 1, "Miel": 1, "Herbes amères": 1, "Rougalith": 1, "Vinaigre": 1 } },
  bataille: { label: "Champ de bataille", or: 100, butin: { "Pierre d'affûtage": 2, "Céréales": 2, "+100 or": 2, "Parchemin": 1, "Ivoryline": 1, "Viande": 1, "Légumes": 1 } },
  ville:    { label: "Ville",             or: 100, butin: { "Ivoryline": 2, "Parchemin": 2, "Céréales": 1, "Sel": 1, "Vinaigre": 1, "Épices": 1, "Viande": 1, "+100 or": 1 } },
  foret:    { label: "Forêt",             or: 50,  butin: { "Viande": 2, "Fruits": 2, "Jadeïth": 2, "Miel": 2, "Légumes": 1, "Herbes amères": 1 } },
  canyon:   { label: "Canyon",            or: 50,  butin: { "Rougalith": 2, "Épices": 2, "Sel": 2, "Pierre d'affûtage": 2, "Viande": 1, "Fruits": 1 } },
  marais:   { label: "Marais",            or: 0,   butin: { "Herbes amères": 2, "Azuline": 2, "Jadeïth": 2, "Poisson": 1, "Légumes": 1, "Céréales": 1, "Épices": 1 } },
  mine:     { label: "Mine abandonnée",   or: 0,   butin: { "Rougalith": 3, "Pierre d'affûtage": 3, "Azuline": 1, "Jadeïth": 1, "Ivoryline": 1, "Sel": 1 } }
};

/** Goût → condiment. */
export const TASTES = { "sucré": "Miel", "salé": "Sel", "épicé": "Épices", "acide": "Vinaigre", "amer": "Herbes amères" };
/** Matériaux du convoi : prix au marché et usage. */
export const MATERIALS = {
  "Rougalith": { prix: 100, effet: "Forge : épée, Lumière" }, "Azuline": { prix: 100, effet: "Forge : lance, Ténèbres" },
  "Jadeïth": { prix: 100, effet: "Forge : hache, Anima" }, "Ivoryline": { prix: 100, effet: "Forge : arc, sceptre" },
  "Pierre d'affûtage": { prix: 30, effet: "Répare épée, lance, hache et arc" }, "Parchemin": { prix: 30, effet: "Répare tomes et sceptres" },
  "Poisson": { prix: 20, effet: "Aliment" }, "Viande": { prix: 20, effet: "Aliment" }, "Légumes": { prix: 20, effet: "Aliment" },
  "Fruits": { prix: 20, effet: "Aliment" }, "Céréales": { prix: 20, effet: "Aliment" },
  "Miel": { prix: 20, effet: "Condiment sucré" }, "Sel": { prix: 20, effet: "Condiment salé" }, "Épices": { prix: 20, effet: "Condiment épicé" },
  "Vinaigre": { prix: 20, effet: "Condiment acide" }, "Herbes amères": { prix: 20, effet: "Condiment amer" }
};
export const FOODS = ["Poisson", "Viande", "Légumes", "Fruits", "Céréales"];
const DISH_NAMES = {
  "Poisson":  ["Truite au miel", "Hareng salé", "Poisson grillé aux épices", "Saumon mariné au vinaigre", "Brochet aux herbes"],
  "Viande":   ["Jambon au miel", "Saucisson de pays", "Ragoût épicé", "Bœuf mariné", "Rôti aux herbes amères"],
  "Légumes":  ["Carottes glacées au miel", "Potée de légumes", "Légumes sautés aux épices", "Chou aigre", "Endives braisées"],
  "Fruits":   ["Tarte aux pommes", "Melon au sel", "Compote de poires épicée", "Baies acidulées", "Agrumes confits amers"],
  "Céréales": ["Porridge au miel", "Pain de campagne", "Galettes épicées", "Pain au levain", "Bouillie d'orge aux herbes"]
};
/** Les 25 plats : { clé: { label, aliment, gout, condiment } }. */
export const DISHES = Object.fromEntries(FOODS.flatMap((aliment, a) => Object.entries(TASTES).map(([gout, condiment], g) =>
  [`p${a}${g}`, { label: DISH_NAMES[aliment][g], aliment, gout, condiment }])));

/** Caractéristique du test d'entraînement selon le type d'arme. */
export const CHAR_OF_TYPE = { epee: "Adresse", arc: "Adresse", hache: "Vigueur", lance: "Vigueur", lumiere: "Mental", anima: "Mental", tenebres: "Mental", sceptre: "Mental" };
export const CHARACTERISTICS = ["Vigueur", "Mental", "Adresse"];

/** Bonus d'une caractéristique : le meilleur parmi ses stats, +1 par 5 points (PV : par 10). st = stats effectives. */
export function charBonus(st, name) {
  const by = (k, n) => Math.floor(Math.max(0, Number(st?.[k]) || 0) / n);
  if (name === "Vigueur") return Math.max(by("for", 5), by("def", 5), by("pvMax", 10));
  if (name === "Mental") return Math.max(by("mag", 5), by("res", 5));
  return Math.max(by("tech", 5), by("vit", 5));
}

/** Meilleure caractéristique d'une unité (fouille). */
export function bestCharacteristic(st) {
  return CHARACTERISTICS.reduce((best, c) => charBonus(st, c) > charBonus(st, best) ? c : best);
}

/** Degré (0 Excellent … 4 Échec) selon l'écart au DD. */
export function degreeOf(gap) {
  return gap >= 10 ? 0 : gap >= 5 ? 1 : gap >= 0 ? 2 : gap >= -5 ? 3 : 4;
}

/** Chances des 5 degrés pour 2d20 + bonus contre un DD. */
export function pairChances(bonus, dd) {
  const n = [0, 0, 0, 0, 0];
  for (let a = 1; a <= 20; a++) for (let b = 1; b <= 20; b++) n[degreeOf(a + b + bonus - dd)]++;
  return n.map(x => x / 400);
}

/** EXP de base d'un entraînement selon le niveau de l'unité. */
export function trainingExp(level, difficulty) {
  if (difficulty === "facile") return level <= 10 ? 25 : 0;
  if (difficulty === "moyen") return (level <= 20 ? 25 : 0) + (level < 10 ? 15 : 0);
  return (level <= 30 ? 25 : 0) + (level < 20 ? 15 : 0) + (level < 10 ? 15 : 0);
}

/** Gain d'une unité à l'entraînement : { exp, rank, pm } ; rank = prochain rang à acheter, pm = réduction (0 si aucune). */
export function trainingGain({ level, difficulty, degree, nextRank }) {
  const base = trainingExp(level, difficulty);
  const exp = degree === 4 || !base ? 0 : degree === 3 ? base - 10 : base + (degree < 2 ? 15 : 0);
  const red = degree <= 2 ? (LEVELS[difficulty].reduc[nextRank] ?? 0) : 0;
  return { exp, rank: nextRank, pm: red ? red + (degree === 0 ? 1 : 0) : 0 };
}

/** Prix d'un rang après les réductions d'entraînement : jamais moins de 1 PM ; le rang S ne baisse jamais. reduc : { rank, pm } ou rien. */
export function reducedCost(cost, next, reduc) {
  if (cost === null || cost === undefined || next === "S") return cost;
  return reduc?.rank === next ? Math.max(1, cost - (Number(reduc.pm) || 0)) : cost;
}

/** Cumul des réductions d'un type d'arme : une réduction pour un autre rang ne compte plus. */
export function addReduction(current, { rank, pm }) {
  if (!pm || !rank) return current ?? null;
  return { rank, pm: (current?.rank === rank ? Number(current.pm) || 0 : 0) + pm };
}

/** Or et tirages d'une fouille : { or, tirages, find }. */
export function searchGain({ place, difficulty, degree }) {
  const L = LEVELS[difficulty], gold = (PLACES[place]?.or ?? 0) + L.or;
  if (degree === 0) return { or: gold * 2, tirages: L.tirages + 2, find: true };
  if (degree === 1) return { or: Math.floor(gold * 1.5), tirages: L.tirages + 1, find: false };
  if (degree === 2) return { or: gold, tirages: L.tirages, find: false };
  if (degree === 3) return { or: Math.floor(gold / 2), tirages: 0, find: false };
  return { or: 0, tirages: 0, find: false };
}

/** Matériau d'un d10 sur la table d'un lieu. */
export function lootOf(place, d10) {
  let n = d10;
  for (const [name, faces] of Object.entries(PLACES[place]?.butin ?? {})) { n -= faces; if (n <= 0) return name; }
  return null;
}

/** Goûts d'une unité, nettoyés : { aime: [2 goûts, 2 aliments], deteste: [goût, aliment] }. */
export function cleanTastes(raw) {
  const known = [...Object.keys(TASTES), ...FOODS];
  const list = (v) => [...new Set(Array.isArray(v) ? v : [])].filter(x => known.includes(x));
  const aime = list(raw?.aime);
  return { aime, deteste: list(raw?.deteste).filter(x => !aime.includes(x)) };
}

/** Points d'un convive pour un plat (−2 à +2). */
export function tasteScore(raw, dish) {
  const t = cleanTastes(raw), d = [dish?.gout, dish?.aliment];
  return d.filter(x => t.aime.includes(x)).length - d.filter(x => t.deteste.includes(x)).length;
}

/** Degré d'un repas selon le score des trois convives. */
export function mealDegree(score) {
  return score >= 5 ? 0 : score >= 3 ? 1 : score >= 1 ? 2 : score >= -1 ? 3 : 4;
}

export const restDD = (level) => 15 + Math.floor((Number(level) || 1) / 5);
/** Chance de guérir une blessure : 1d20 + bonus contre le DD. */
export const restChance = (bonus, dd) => Math.max(0, Math.min(1, (21 - (dd - bonus)) / 20));

/** Prochain rang à acheter dans un type d'arme (null au rang S). */
export function nextRankOf(rank) {
  const next = RANKS[RANKS.indexOf(normRank(rank)) + 1];
  return next in WEAPON_RANK_COST ? next : null;
}

/** Prix en or d'une action. */
export function goldCost(entry, options) {
  if (entry.act === "entr") return LEVELS[options.entr[entry.opt]?.niveau]?.prix ?? 0;
  if (entry.act === "etude") return STUDY.prix;
  if (entry.act === "repas") return MEAL_PRICE;
  if (entry.act === "repos") return CARE[options.soins[entry.opt]]?.prix ?? 0;
  return 0;
}

/** Ce que le MJ propose, nettoyé : { entr: [{ types: [a, b], niveau }], lieux, plats, soins }. */
export function cleanOptions(raw) {
  const arr = (v) => Array.isArray(v) ? v : Object.values(v ?? {});
  const soins = arr(raw?.soins).filter(k => CARE[k]);
  return {
    entr: arr(raw?.entr).filter(o => LEVELS[o?.niveau] && arr(o.types).filter(t => CHAR_OF_TYPE[t]).length === 2).map(o => ({ types: arr(o.types), niveau: o.niveau })),
    lieux: arr(raw?.lieux).filter(k => PLACES[k]),
    plats: arr(raw?.plats).filter(k => DISHES[k]),
    soins: ["aucun", ...soins.filter(k => k !== "aucun")]
  };
}

/** Propositions tirées au hasard (3 entraînements, 3 lieux, 3 plats), que le MJ peut corriger. */
export function randomOptions(rng = Math.random) {
  const pick = (list, n) => { const l = [...list]; return Array.from({ length: Math.min(n, l.length) }, () => l.splice(Math.floor(rng() * l.length), 1)[0]); };
  const types = pick(Object.keys(CHAR_OF_TYPE), 6);
  return {
    entr: Object.keys(LEVELS).map((niveau, i) => ({ types: types.slice(i * 2, i * 2 + 2), niveau })),
    lieux: pick(Object.keys(PLACES), 3), plats: pick(Object.keys(DISHES), 3), soins: ["aucun"]
  };
}

/** Liste des choix d'une action. */
export function optionsOf(act, options) {
  if (act === "entr") return options.entr;
  if (act === "fouille") return options.lieux;
  if (act === "repas") return options.plats;
  if (act === "repos") return options.soins;
  return ["etude"];
}

/** Un entraînement ou un plat ne se choisit qu'une fois par intermède. */
export function optionTaken(prog, act, opt) {
  return ["entr", "repas"].includes(act) && prog.some(p => p.act === act && p.opt === opt);
}

/**
 * Motivation d'une unité en comptant les actions prévues et pas encore résolues.
 */
export function plannedMotivation(current, id, prog) {
  const spent = prog.filter(p => !p.done && p.units.some(u => u.id === id) && CAMP_ACTIONS[p.act].mot < 0).length;
  return Math.max(0, Math.min(MOTIVATION_MAX, current) - spent);
}

/**
 * Pourquoi cette action ne peut pas être ajoutée au programme (texte), ou null si tout va bien.
 * camp : { points, prog, options } ; entry : { act, opt, niveau, units: [{ id }] } ; gold : or du convoi ;
 * mot(id) : motivation actuelle ; stock(nom) : quantité au convoi.
 */
export function entryProblem(camp, entry, { gold = 0, mot = () => MOTIVATION_MAX, stock = () => 0 } = {}) {
  const A = CAMP_ACTIONS[entry.act];
  if (!A) return "Action inconnue.";
  if (optionsOf(entry.act, camp.options)[entry.opt] === undefined) return "Le MJ n'a rien proposé ici.";
  if (camp.prog.length >= camp.points) return "Plus de point d'action.";
  if (optionTaken(camp.prog, entry.act, entry.opt)) return "Ce choix est déjà pris.";
  const ids = entry.units.map(u => u.id);
  if (ids.length !== A.seats || new Set(ids).size !== ids.length) return `Il faut ${A.seats} unité${A.seats > 1 ? "s" : ""}.`;
  if (A.mot < 0 && ids.some(id => plannedMotivation(mot(id), id, camp.prog) < 1)) return "Une unité n'a plus de motivation.";
  const waiting = camp.prog.filter(p => !p.done);
  const spent = waiting.reduce((s, p) => s + goldCost(p, camp.options), 0);
  if (goldCost(entry, camp.options) > gold - spent) return "Pas assez d'or au convoi.";
  if (entry.act === "repas") {
    const dish = DISHES[camp.options.plats[entry.opt]];
    const used = (name) => waiting.filter(p => p.act === "repas").map(p => DISHES[camp.options.plats[p.opt]]).filter(d => d?.aliment === name || d?.condiment === name).length;
    const missing = [dish.aliment, dish.condiment].filter(n => stock(n) - used(n) < 1);
    if (missing.length) return `Il manque au convoi : ${missing.join(", ")}.`;
  }
  return null;
}

/** Champs « Repas » de l'onglet Bio (clés sans accent, « aucun » si vide) ↔ goûts du repas { aime, deteste }. */
const bioKey = (v) => String(v ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
export function tastesFromBio(p = {}) {
  const taste = (k) => Object.keys(TASTES).find(g => bioKey(g) === p[k]), food = (k) => FOODS.find(f => bioKey(f) === p[k]);
  return cleanTastes({
    aime: [taste("bio_gout_pref"), taste("bio_gout_pref2"), food("bio_aliment_pref"), food("bio_aliment_pref2")].filter(Boolean),
    deteste: [taste("bio_gout_deteste"), food("bio_aliment_deteste")].filter(Boolean)
  });
}
export function tastesToBio(raw) {
  const t = cleanTastes(raw), tastes = (l) => l.filter(v => v in TASTES), foods = (l) => l.filter(v => FOODS.includes(v)), key = (v) => (v ? bioKey(v) : "aucun");
  return {
    bio_gout_pref: key(tastes(t.aime)[0]), bio_gout_pref2: key(tastes(t.aime)[1]), bio_gout_deteste: key(tastes(t.deteste)[0]),
    bio_aliment_pref: key(foods(t.aime)[0]), bio_aliment_pref2: key(foods(t.aime)[1]), bio_aliment_deteste: key(foods(t.deteste)[0])
  };
}
