/**
 * FE Tactique (système) – description des champs de chaque type d'acteur et d'objet.
 *
 * Les clés sont exactement celles des modèles Custom System Builder du module (0.33.0) :
 * en CSB elles vivent dans `system.props.<clé>`, dans le système dans `system.<clé>`.
 * Le moteur lit les deux grâce à `propsOf()` (config.js), et l'import d'un monde CSB
 * n'a qu'à déplacer `props` d'un cran.
 *
 * Format d'une entrée : [clé, sorte, valeur par défaut, libellé, choix?]
 *   sorte : n = nombre, s = texte court, t = texte long (texte brut, pas de HTML), b = case à cocher, c = liste de choix
 *   choix : tableau de valeurs, ou de paires [valeur, libellé]
 * Ce fichier ne dépend pas de Foundry : il est lu par les tests.
 */

const RANG = ["D", "C", "B", "A", "S"];
const RANG_ARME = [...RANG, "Perso"];
const STATS_CHOIX = [["aucun", "—"], ["pv", "PV"], ["for", "Force"], ["mag", "Magie"], ["def", "Défense"], ["res", "Résistance"], ["tech", "Technique"], ["vit", "Vitesse"]];
/** Stats qu'un bonus temporaire peut modifier (mêmes clés que les effets « bonus » du moteur). */
export const BONUS_CHOIX = [["for", "Force"], ["mag", "Magie"], ["def", "Défense"], ["res", "Résistance"], ["tech", "Technique"], ["vit", "Vitesse"], ["atq", "Attaque"], ["prec", "Précision"], ["esq", "Esquive"], ["crit", "Critique"], ["mvt", "Mouvement"]];
const PALIER = [["1", "Base"], ["2", "Avancée"], ["3", "Élite"]];
const SPECIAL = [
  ["aucun", "Aucun"], ["dual", "Dual (double attaque garantie)"], ["inverse", "Inverse le triangle"], ["magique", "Magique (Mag contre Rés)"],
  ["diabolique", "Diabolique"], ["poison", "Poison"], ["malus", "Malus à la cible"], ["luna", "Luna"], ["nosferatu", "Nosferatu"], ["eclipse", "Éclipse"],
  ["aegis", "Aegis"], ["dome", "Dôme"], ["requiem", "Requiem"], ["infinie", "Durabilité infinie (invocation)"],
  // anciennes valeurs (objets créés avant la 0.7.0)
  ["brave", "Brave (ancien : frappe deux fois)"], ["lumiere", "Lumière (ancien)"], ["runique", "Runique (ancien)"]
];
/** Stat visée par le malus d'une arme (special « malus »). */
const MALUS_CHOIX = [["aucun", "—"], ["prec", "Précision"], ["esq", "Esquive"], ["def", "Défense"], ["res", "Résistance"], ["vit", "Vitesse"], ["for", "Force"], ["mag", "Magie"], ["tech", "Technique"], ["mvt", "Mouvement"]];

const STAT_NOMS = { pv: "PV", for: "Force", mag: "Magie", def: "Défense", res: "Résistance", tech: "Technique", vit: "Vitesse" };
const statFields = Object.entries(STAT_NOMS).flatMap(([k, nom]) => [
  [`base_${k}`, "n", k === "pv" ? 20 : 5, `${nom} : base`],
  [`niv_${k}`, "n", 0, `${nom} : niveaux`],
  [`des_${k}`, "n", 1, `${nom} : dés`],
  ...[8, 6, 4].map(s => [`d${s}_${k}`, "n", 0, `${nom} : dés réduits en d${s}`])
]);
const ARMES = { epee: "Épée", lance: "Lance", hache: "Hache", arc: "Arc", lumiere: "Lumière", anima: "Anima", tenebres: "Ténèbres", sceptre: "Sceptre", griffe: "Griffe" };

const combatFields = (types, porMax) => [
  ["type_arme", "c", types[0][0], "Type", types],
  ["rang_req", "c", "D", "Rang requis", RANG_ARME],
  ["pui", "n", 0, "Puissance"],
  ["prec", "n", 80, "Précision"],
  ["crit", "n", 0, "Critique"],
  ["sans_crit", "b", false, "Ne peut pas faire de critique"],
  ["poids", "n", 0, "Poids"],
  ["prix", "n", 0, "Prix"],
  ["por_min", "n", 1, "Portée min"],
  ["por_max", "n", porMax, "Portée max"],
  ["dur", "n", 40, "Durabilité"],
  ["dur_max", "n", 40, "Durabilité max"],
  ["forge", "n", 0, "Forge (0 à 4)"],
  ["special", "c", "aucun", "Spécial", SPECIAL],
  ["sans_riposte", "b", false, "L'adversaire ne riposte pas"],
  ["bonus_esq", "n", 0, "Bonus d'esquive"],
  ["bonus_def", "n", 0, "Bonus de défense"],
  ["bonus_res", "n", 0, "Bonus de résistance"],
  ["malus_stat", "c", "aucun", "Malus infligé : stat", MALUS_CHOIX],
  ["malus_val", "n", 0, "Malus infligé : valeur"],
  ["efficace", "s", "", "Efficace contre (mots-clés)"],
  ["equipee", "b", false, "Équipée"],
  ["lootable", "b", false, "Lâchée à la mort"],
  ["effet", "t", "", "Effet"]
];

/** Goûts et aliments des repas de l'intermède (préférences de la Bio). */
export const GOUTS = [["aucun", "—"], ["sucre", "Sucré"], ["sale", "Salé"], ["epice", "Épicé"], ["acide", "Acide"], ["amer", "Amer"]];
export const ALIMENTS = [["aucun", "—"], ["poisson", "Poisson"], ["viande", "Viande"], ["legumes", "Légumes"], ["fruits", "Fruits"], ["cereales", "Céréales"]];

export const FIELDS = {
  unite: [
    ["niveau", "n", 1, "Niveau"],
    ["exp", "n", 0, "EXP"],
    ["pm", "n", 5, "PM"],
    ["motivation", "n", 3, "Motivation (interlude, 0 à 3)"],
    ["pv", "n", 15, "PV actuels"], // CSB : 10 ; ici = PV max d'une unité neuve (base 15)
    ["blessures", "n", 0, "Blessures"],
    ["jet_bouclier", "n", 0, "Jetons Bouclier"],
    ["jet_aile", "n", 0, "Jetons Ailé"],
    ["jet_esprit", "n", 0, "Jetons Esprit"],
    ["jet_fureur", "n", 0, "Jetons Fureur"],
    ["bon_prec", "n", 0, "Bonus Précision"],
    ["bon_esq", "n", 0, "Bonus Esquive"],
    ["bon_crit", "n", 0, "Bonus Critique"],
    ["bon_atq", "n", 0, "Bonus Attaque"],
    ["bon_def", "n", 0, "Bonus Défense"],
    ...statFields,
    ["base_mvt", "n", 4, "Mouvement"],
    ...Object.entries(ARMES).map(([k, nom]) => [`rang_${k}`, "c", "D", `Rang ${nom}`, RANG]),
    ["sout_bonus", "n", 0, "Points de profil en plus (MJ)"],
    ["sout_actifs", "b", false, "Soutiens actifs (ennemi)"],
    ["sout_esq", "n", 0, "Soutien : Esquive"],
    ["sout_prec", "n", 0, "Soutien : Précision"],
    ["sout_crit", "n", 0, "Soutien : Critique"],
    ["sout_pui", "n", 0, "Soutien : Puissance"],
    ["sout_pro", "n", 0, "Soutien : Protection"],
    ["role", "c", "secondaire", "Type d'unité", [["principal", "Personnage principal (joueur)"], ["secondaire", "Personnage secondaire (joueur)"], ["neutre", "Neutre ou allié"], ["ennemi", "Ennemi"]]],
    ["palier", "c", "1", "Palier", PALIER],
    ["classe", "s", "", "Classe (texte, si pas d'objet Classe)"],
    ["genre", "c", "defaut", "Genre (sprite de classe)", [["defaut", "Par défaut"], ["m", "Masculin"], ["f", "Féminin"]]],
    ["tags", "s", "", "Autres mots-clés (séparés par des virgules)"],
    ["notes", "t", "", "Notes"],
    // 0.15.0 : onglet Bio
    ["bio_age", "s", "", "Âge"],
    ["bio_origine", "s", "", "Origine"],
    ["bio_occupation", "s", "", "Avant l'armée"],
    ["bio_personnalite", "t", "", "Personnalité"],
    ["bio_motivation", "t", "", "Motivation"],
    ["bio_histoire", "t", "", "Histoire"],
    ["bio_liens", "t", "", "Liens"],
    ["bio_secret", "t", "", "Secret (visible du joueur et du MJ)"],
    // Préférences pour les repas de l'intermède
    ["bio_gout_pref", "c", "aucun", "Goût préféré 1", GOUTS],
    ["bio_gout_pref2", "c", "aucun", "Goût préféré 2", GOUTS],
    ["bio_gout_deteste", "c", "aucun", "Goût détesté", GOUTS],
    ["bio_aliment_pref", "c", "aucun", "Aliment préféré 1", ALIMENTS],
    ["bio_aliment_pref2", "c", "aucun", "Aliment préféré 2", ALIMENTS],
    ["bio_aliment_deteste", "c", "aucun", "Aliment détesté", ALIMENTS]
  ],
  convoi: [
    ["or", "n", 0, "Or"],
    ["pool_exp", "n", 0, "Réserve d'EXP"],
    ["chapitre", "n", 1, "Chapitre"],
    ["renommee", "n", 0, "Renommée"],
    ...[1, 2, 3, 4, 5, 6].flatMap(i => [
      [`trk_nom_${i}`, "s", ["Vivres", "Jours de marche", "Réputation (village)"][i - 1] ?? "", `Compteur ${i}`],
      [`trk_val_${i}`, "n", 0, `Compteur ${i} : valeur`],
      [`trk_max_${i}`, "n", 0, `Compteur ${i} : max`]
    ]),
    ["notes", "t", "", "Journal de l'équipe"]
  ],
  arme: combatFields([["epee", "Épée"], ["lance", "Lance"], ["hache", "Hache"], ["arc", "Arc"], ["griffe", "Griffe"]], 1),
  tome: combatFields([["lumiere", "Lumière"], ["anima", "Anima"], ["tenebres", "Ténèbres"]], 2),
  sceptre: [
    ["rang_req", "c", "D", "Rang requis", RANG],
    ["effet_sceptre", "c", "soin", "Effet", [
      ["soin", "Soin"], ["recouvrement", "Recouvrement"], ["restauration", "Restauration (retire les états)"], ["halo", "Halo (alliés adjacents)"],
      ["silence", "Silence"], ["sommeil", "Sommeil"], ["folie", "Folie"], ["secours", "Secours"], ["teleporte", "Téléporte"], ["autre", "Autre"]
    ]],
    ["soin_base", "n", 10, "Soin de base"],
    ["prix", "n", 0, "Prix"],
    ["por_min", "n", 1, "Portée min"],
    ["por_max", "n", 1, "Portée max"],
    ["portee_mag", "b", false, "Portée max = Mag / 2"],
    ["dur", "n", 20, "Utilisations"],
    ["dur_max", "n", 20, "Utilisations max"],
    ["forge", "n", 0, "Forge (0 à 4)"],
    ["equipee", "b", false, "Équipé"],
    ["lootable", "b", false, "Lâché à la mort"],
    ["effet", "t", "", "Description"]
  ],
  objet: [
    ["effet_objet", "c", "autre", "Effet", [["soin", "Soin"], ["antidote", "Antidote"], ["cle", "Clé"], ["booster", "Booster"], ["magister", "Magister"], ["bonus", "Bonus temporaire"], ["autre", "Autre"]]],
    ["valeur", "n", 0, "Valeur"],
    // 0.3.0 : objet « Bonus temporaire » (ex. Eau bénite : +5 Rés dégressif ; la durée ne sert qu'au Mouvement)
    ["tmp_stat", "c", "res", "Bonus : stat", BONUS_CHOIX],
    ["tmp_tours", "n", 1, "Bonus : durée (tours, Mouvement seulement)"],
    // 0.7.0 : stat d'un booster (« choix » : demandée à l'utilisation)
    ["booster_stat", "c", "choix", "Booster : stat", [["choix", "Au choix"], ["pv", "PV"], ["for", "Force"], ["mag", "Magie"], ["def", "Défense"], ["res", "Résistance"], ["tech", "Technique"], ["vit", "Vitesse"], ["mvt", "Mouvement"]]],
    ["uses", "n", 1, "Utilisations"],
    ["uses_max", "n", 1, "Utilisations max"],
    ["prix", "n", 0, "Prix"],
    ["lootable", "b", false, "Lâché à la mort"],
    ["effet", "t", "", "Description"]
  ],
  trait: [
    ["prix_pm", "n", 2, "Prix (PM)"],
    ["prix_classes", "s", "", "Prix par classe (« Voleur: 2; Monteur de hibou: 4 »)"],
    ["type_trait", "c", "manuel", "Type", [["manuel", "Manuel"], ["auto", "Automatique"], ["boost", "Boost"], ["jetons", "Jetons"], ["art", "Art de combat"], ["special", "Capacité spéciale"]]],
    ["classes", "s", "", "Classe(s)"],
    ["boost_stat", "c", "aucun", "Stat boostée", [...STATS_CHOIX, ["prec", "Précision"], ["esq", "Esquive"], ["crit", "Critique"]]],
    ["boost_val", "n", 0, "Valeur du boost"],
    ["requis", "s", "", "Requis (trait, sinon +2 PM)"],
    ["remplace", "s", "", "Remplace (trait, sinon on paie aussi son prix)"],
    ["requis_soutien", "c", "aucun", "Soutien requis (rang minimum)", [["aucun", "Aucun"], ["C", "Rang C"], ["B", "Rang B"], ["A", "Rang A"], ["S", "Rang S"]]],
    ["equipe", "b", false, "Équipé"],
    ["effet", "t", "", "Effet"]
  ],
  classe: [
    ["cl_palier", "c", "1", "Palier", PALIER],
    ["cl_mvt", "n", 4, "Mouvement"],
    ...Object.entries(STAT_NOMS).map(([k, nom]) => [`cl_mod_${k}`, "n", 0, `Modificateur ${nom}`]),
    ["cl_de1", "c", "aucun", "Dé de classe 1", STATS_CHOIX],
    ["cl_de2", "c", "aucun", "Dé de classe 2", STATS_CHOIX],
    ["cl_rang", "c", "D", "Rang offert", RANG],
    ["cl_armes", "s", "", "Armes (types séparés par des virgules)"],
    ["cl_depart", "s", "", "Équipement de départ"],
    ["cl_trait", "s", "", "Trait par défaut"],
    ["cl_mots", "s", "", "Mots-clés"],
    ["cl_promos", "s", "", "Promotions possibles"],
    ["effet", "t", "", "Description"]
  ],
  motcle: [
    ["mc_cle", "s", "", "Clé"],
    ["effet", "t", "", "Effet"]
  ]
};

export const ACTOR_TYPES = ["unite", "convoi"];
export const ITEM_TYPES = ["arme", "tome", "sceptre", "objet", "trait", "classe", "motcle"];

export const TYPE_LABELS = {
  unite: "Unité", convoi: "Convoi",
  arme: "Arme", tome: "Tome", sceptre: "Sceptre", objet: "Objet", trait: "Trait", classe: "Classe", motcle: "Mot-clé"
};

/** Choix d'une entrée sous forme { valeur: libellé }. */
export function choicesOf(entry) {
  const opts = entry[4];
  if (!opts) return null;
  return Object.fromEntries(opts.map(o => Array.isArray(o) ? o : [o, o]));
}

/** Données par défaut d'un type (utile aux tests et à la création d'unités). */
export function defaultsOf(type) {
  return Object.fromEntries((FIELDS[type] ?? []).map(([k, , def]) => [k, def]));
}
