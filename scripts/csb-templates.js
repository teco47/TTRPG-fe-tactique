/**
 * FE Tactique – définition des modèles Custom System Builder (format CSB 6.x).
 * Ces objets sont créés tels quels par l'installeur du module, et exportés dans
 * data/fe-tactique-csb-templates.json pour un import manuel (Paramètres > CSB > Importer les modèles).
 */
import { TEMPLATE_IDS, TEMPLATE_NAMES, WEAPON_TYPES, RANKS, STAT_LABELS, STATS, UNIT_ROLES, SUPPORT_LINES, SUPPORT_RANKS } from "./config.js";

const API = "game.modules.get('fe-tactique')?.api";

/* ------------------------------------------------------------------ */
/*  Fabriques de composants                                            */
/* ------------------------------------------------------------------ */
const base = (key, type, extra = {}) => ({
  key, type, cssClass: "", role: 0, permission: 0, editRole: 0, tooltip: "",
  visibilityFormula: "", editableFormula: "", escapeHTML: false, colSpan: 1, rowSpan: 1, ...extra
});
const panel = (key, contents, { flow = "vertical", title = "", align = "left", cssClass = "", collapsible = false } = {}) =>
  base(key, "panel", { contents, flow, align, verticalAlign: "top", collapsible, defaultCollapsed: false, title, titleStyle: title ? "title" : "default", cssClass });
const label = (key, value, { style = "label", size = "full-size", prefix = "", suffix = "", tooltip = "", rollMessage = "", toChat = false, cssClass = "" } = {}) =>
  base(key, "label", { value, style, size, prefix, suffix, tooltip, icon: "", rollMessage, altRollMessage: "", rollMessageToChat: toChat, altRollMessageToChat: false, cssClass });
const title = (text) => label("", text, { style: "subtitle" });
const number = (key, text, { def = 0, min = "", max = "", size = "small", controls = false, tooltip = "" } = {}) =>
  base(key, "numberField", {
    label: text, defaultValue: String(def), size, minVal: String(min), maxVal: String(max), allowDecimal: false,
    allowRelative: true, showControls: controls, controlsStyle: "hover", inputStyle: "text", tooltip
  });
const text = (key, textLabel, { def = "", size = "full-size" } = {}) =>
  base(key, "textField", { label: textLabel, defaultValue: def, size, charList: "", maxLength: null, autocomplete: false });
const select = (key, textLabel, options, { def, size = "medium" } = {}) =>
  base(key, "select", {
    label: textLabel, defaultValue: def ?? options[0][0], size, selectedOptionType: "custom",
    options: options.map(([k, v]) => ({ key: k, value: v }))
  });
const checkbox = (key, textLabel, def = false) => base(key, "checkbox", { label: textLabel, defaultChecked: def });
const textArea = (key, textLabel) => base(key, "textArea", { label: textLabel, defaultValue: "", style: "sheet", size: "full-size" });
const tabs = (key, list) => base(key, "tabbedPanel", { contents: list.map(([k, name, contents]) => base(k, "tab", { name, contents })) });
const col = (key, colName, value, extra = {}) => ({ ...label(key, value, extra), align: "center", colName });
const itemContainer = (key, titleText, templates, columns, extra = {}) =>
  base(key, "itemContainer", {
    title: titleText, hideEmpty: false, hiddenColumns: [], sortOption: "manual", headDisplay: true,
    showCreate: false, showDelete: true, statusIcon: false, nameAlign: "left", nameLabel: "Nom",
    templateFilter: templates, itemFilterFormula: "", sortPredicates: [],
    rowLayout: columns, head: true, deleteWarning: true, labelWhenEmpty: "Aucun", contents: [], ...extra
  });

/** Valeur calculée par le moteur du module pour la fiche. */
const sheetValue = (stat) => `%{return ${API}?.sheet(entity, '${stat}') ?? '?'}%`;
/** Colonne d'un objet calculée par le module. */
const itemValue = (field) => `%{return ${API}?.itemLabel(linkedEntity, '${field}') ?? ''}%`;

const rankOptions = RANKS.map(r => [r, r]);
const typeOptions = (filter) => Object.entries(WEAPON_TYPES).filter(([k, v]) => filter(k, v)).map(([k, v]) => [k, v.label]);

/* ------------------------------------------------------------------ */
/*  Tableaux                                                           */
/* ------------------------------------------------------------------ */
/** Tableau CSB : rows = tableau de lignes de composants (null = case vide), layout = alignement par colonne (l/c/r). */
const table = (key, rows, { layout = null, cssClass = "fe-table" } = {}) => {
  const cols = Math.max(...rows.map(r => r.length));
  return base(key, "table", {
    cols, rows: rows.length, layout: layout ?? "l" + "c".repeat(cols - 1), cssClass,
    contents: rows.map(r => Array.from({ length: cols }, (_, i) => r[i] ?? null))
  });
};
/** En-tête de colonne. */
const th = (text) => label("", text, { style: "bold", cssClass: "fe-th" });
/** Valeur calculée mise en avant. */
const val = (key, stat, extra = {}) => label(key, sheetValue(stat), { cssClass: "fe-val", ...extra });
const status = (name) => `<img class="fe-ico" src="modules/fe-tactique/assets/status/${name}.svg">`;
const wicon = (type) => `<img class="fe-ico" src="modules/fe-tactique/assets/icons/${WEAPON_TYPES[type].icon}">`;
const meter = (key, value, max) => base(key, "meter", {
  label: "", value, min: "0", max, low: `\${${max.slice(2, -2)} * 0.34}$`, high: `\${${max.slice(2, -2)} * 0.67}$`,
  optimum: max, textOption: "showMax", cssClass: "fe-meter"
});

/* ------------------------------------------------------------------ */
/*  Modèle d'acteur : Unité                                            */
/* ------------------------------------------------------------------ */
function uniteTemplate() {
  const header = panel("custom_header", [
    table("fe_head", [
      [th("Classe"), th("Niveau"), th("EXP"), th("PM"), th("PV"), th("Blessures")],
      [
        val("classe_nom", "classe", { tooltip: "Glisse un objet Classe sur la fiche pour la changer" }),
        number("niveau", "", { def: 1, min: 1, max: 40 }),
        number("exp", "", { def: 0, min: 0 }),
        number("pm", "", { def: 5, min: 0 }),
        panel("fe_head_pv", [
          number("pv", "", { def: 10, min: 0, max: "${pv_max}$", controls: true }),
          label("pv_max", sheetValue("pv_max"), { prefix: "/ ", size: "small" })
        ], { flow: "grid-2" }),
        panel("fe_head_bl", [
          number("blessures", "", { def: 0, min: 0, max: 4, controls: true }),
          label("malus_blessure", sheetValue("malus"), { prefix: "malus −", size: "small", tooltip: "Malus à toutes les stats par blessure" })
        ], { flow: "grid-2" })
      ]
    ], { layout: "cccccc", cssClass: "fe-table fe-head" }),
    meter("", "${pv}$", "${pv_max}$"),
    label("fe_lvl_portrait", "🖼 Cadrer le portrait de montée de niveau", { rollMessage: `%{${API}?.levelPortrait(entity); return '';}%`, tooltip: "Taille, zoom et position du portrait dans l'animation de montée de niveau", cssClass: "fe-link" }),
    label("fe_vn_stage", "🎭 Mettre en scène (visual novel)", { rollMessage: `%{${API}?.vnStage(entity); return '';}%`, tooltip: "Place cette unité sur la scène de Visual Novel Maker (session lancée depuis le Director)", cssClass: "fe-link fe-vn-link" }),
    label("a_attribuer", sheetValue("a_attribuer"), { cssClass: "fe-todo" })
  ], { flow: "vertical" });

  const combat = panel("fe_combat", [
    title("Prévision (arme équipée, hors terrain et triangle)"),
    table("fe_prev", [
      [th("Arme"), th("Portée"), th("Atq"), th("Préc"), th("Crit"), th("Esq"), th("Vit. att."), th("Esq. crit")],
      [val("arme_equipee", "weapon"), val("portee", "portee"), val("attaque", "atq"), val("precision", "prec"),
       val("critique", "crit"), val("esquive", "esq"), val("vit_att", "vit_att"), val("esq_crit", "esq_crit")]
    ]),
    title("Jetons (0 à 10, remis à zéro à chaque chapitre)"),
    table("fe_jetons", [
      [th(`${status("bouclier")} Bouclier`), th(`${status("aile")} Ailé`), th(`${status("esprit")} Esprit`)],
      [number("jet_bouclier", "", { def: 0, min: 0, max: 10, controls: true }),
       number("jet_aile", "", { def: 0, min: 0, max: 10, controls: true }),
       number("jet_esprit", "", { def: 0, min: 0, max: 10, controls: true })]
    ], { layout: "ccc" }),
    itemContainer("inv_armes", "Inventaire (armes, tomes, sceptres et objets)",
      [TEMPLATE_IDS.arme, TEMPLATE_IDS.tome, TEMPLATE_IDS.sceptre, TEMPLATE_IDS.objet], [
        col("c_eq", "Action", itemValue("equip"), { rollMessage: `%{${API}?.toggleEquip(linkedEntity); return '';}%`, tooltip: "Arme : cliquer pour équiper. Objet : cliquer pour l'utiliser" }),
        col("c_type", "Type", itemValue("type")),
        col("c_rang", "Rang", itemValue("rang")),
        col("c_pui", "Pui", itemValue("pui")),
        col("c_prec", "Préc", itemValue("prec")),
        col("c_crit", "Crit", itemValue("crit")),
        col("c_poids", "Poids", itemValue("poids")),
        col("c_por", "Portée", itemValue("portee")),
        col("c_dur", "Dur. / Util.", itemValue("dur")),
        col("c_convoi", "Convoi", "📦", { rollMessage: `%{${API}?.toConvoy(linkedEntity); return '';}%`, tooltip: "Envoyer cet objet au convoi" })
      ]),
    panel("fe_bonus_panel", [
      table("fe_bonus", [
        [th("Préc"), th("Esq"), th("Crit"), th("Atq"), th("Déf/Rés")],
        [number("bon_prec", "", { def: 0 }), number("bon_esq", "", { def: 0 }), number("bon_crit", "", { def: 0 }),
         number("bon_atq", "", { def: 0 }), number("bon_def", "", { def: 0 })]
      ], { layout: "ccccc" })
    ], { title: "Bonus manuels (effets du MJ)", collapsible: true })
  ]);

  const statRow = (s) => [
    th(STAT_LABELS[s]),
    number(`base_${s}`, "", { def: s === "pv" ? 10 : 5, min: 0, tooltip: "Base du personnage : 10 PV / 5, plus points libres et Boosters" }),
    val(`cls_${s}`, `cls_${s}`, { tooltip: "Modificateurs des classes obtenues (Base, Avancée, Élite)" }),
    number(`niv_${s}`, "", { def: 0, tooltip: "Gains des montées de niveau" }),
    val(`tot_${s}`, `tot_${s}`),
    s === "pv" ? val(`eff_${s}`, "pv_max", { tooltip: "PV max avec les traits Boost" })
               : val(`eff_${s}`, s, { tooltip: "Total + traits Boost + bonus temporaires − blessures, plafond 50" }),
    number(`des_${s}`, "", { def: 1, min: 0, max: 12 })
  ];
  const rankTypes = Object.keys(WEAPON_TYPES);
  const stats = panel("fe_stats", [
    title("Reste à attribuer"),
    table("fe_alloc", [
      [th("Points de stats libres"), th("Dés libres"), th("PM"), th("Contrôle")],
      [val("pts_libres", "pts_libres", { tooltip: "3 au niveau 1 (2 PV = 1 point). Calcul : stats de base − classe − gains de niveau." }),
       val("des_libres", "des_libres", { tooltip: "4 au niveau 1 (réglable). Calcul : dés − 1 par stat − dés de classe − dés achetés." }),
       val("pm_restants", "pm_restants"),
       label("alerte", sheetValue("alerte"))]
    ], { layout: "cccc" }),
    table("fe_stats_table", [
      [th("Stat"), th("Base"), th("Classe"), th("Niveau"), th("Total"), th("En combat"), th("Dés")],
      ...["pv", "for", "mag", "def", "res", "tech", "vit"].map(statRow),
      [th("Mouvement"), number("base_mvt", "", { def: 5, min: 0 }), label("", "—"), label("", "—"), val("eff_mvt", "mvt"), val("eff_mvt2", "mvt"), label("", "—")]
    ], { layout: "lcccccc" }),
    title("Rangs d'arme"),
    table("fe_rangs", [
      rankTypes.map(k => th(`${wicon(k)} ${WEAPON_TYPES[k].label}`)),
      rankTypes.map(k => select(`rang_${k}`, "", rankOptions, { def: "E", size: "small" }))
    ], { layout: "c".repeat(rankTypes.length) })
  ]);

  const traits = panel("fe_traits", [
    table("fe_slots", [[th("Emplacements équipés"), label("slots", sheetValue("slots_text"), { cssClass: "fe-val" })]], { layout: "lc" }),
    itemContainer("traits", "Traits", [TEMPLATE_IDS.trait], [
      col("t_eq", "Équipé", itemValue("equip"), { rollMessage: `%{${API}?.toggleEquip(linkedEntity); return '';}%`, tooltip: "Cliquer pour équiper" }),
      col("t_prix", "Prix", itemValue("prix")),
      { ...col("t_effet", "Effet", itemValue("effet")), align: "left" }
    ])
  ]);

  const supportLines = Object.keys(SUPPORT_LINES);
  const soutiens = panel("fe_soutiens", [
    label("fe_sout_manage", "🤝 Gérer les soutiens (MJ)", { rollMessage: `%{${API}?.supports(entity); return '';}%`, tooltip: "Ajouter un partenaire, changer le rang d'une relation (C, B, A, S)", cssClass: "fe-link" }),
    label("fe_sout_buy", "➕ Acheter un point de soutien (PM)", { rollMessage: `%{${API}?.buySupportPoint(entity); return '';}%`, tooltip: "3 PM le point (réglage du module)", cssClass: "fe-link" }),
    title("Relations"),
    label("sout_liste", sheetValue("sout_liste")),
    title("Profil offert aux partenaires"),
    table("fe_sout_points", [
      [th("Points de soutien"), th("Placés"), th("À placer"), th("Points en plus (traits, MJ)"), th("Contrôle")],
      [val("sout_total", "sout_total", { tooltip: "2 au niveau 1 + points achetés avec les PM + points en plus" }),
       val("sout_used", "sout_used", { tooltip: "Esq, Préc, Crit : 1 point par amélioration. Puissance, Protection : 2 points." }),
       val("sout_left", "sout_left"),
       number("sout_bonus", "", { def: 0 }),
       label("sout_alerte", sheetValue("sout_alerte"))]
    ], { layout: "ccccc" }),
    table("fe_sout_table", [
      [th("Ligne"), th("Améliorations"), th("Placées / plafond"), ...SUPPORT_RANKS.map(r => th(`Rang ${r}`))],
      ...supportLines.map(k => [
        th(SUPPORT_LINES[k].label),
        number(`sout_${k}`, "", { def: 0, min: 0, max: 5, controls: true, tooltip: `${SUPPORT_LINES[k].cout} point${SUPPORT_LINES[k].cout > 1 ? "s" : ""} par amélioration, +${SUPPORT_LINES[k].par} par amélioration et par rang` }),
        val(`sout_cap_${k}`, `sout_cap_${k}`, { tooltip: "Plafond : 2 (Esq/Préc/Crit) ou 1 (Puissance/Protection) au niveau 1, +1 aux niveaux 10, 20 et 30" }),
        ...SUPPORT_RANKS.map(r => val(`sout_${k}_${r}`, `sout_${k}_${r}`))
      ])
    ], { layout: "lcccccc" })
  ]);

  const profil = panel("fe_profil", [
    table("fe_profil_table", [
      [th("Rôle"), th("Palier de classe"), th("Mots-clés"), th("Déplacement (d'après les mots-clés)")],
      [select("role", "", Object.entries(UNIT_ROLES).map(([k, r]) => [k, r.label]), { def: "secondaire" }),
       select("palier", "", [["1", "I (base)"], ["2", "II (avancée)"], ["3", "III / élite"]]),
       val("mots_cles", "mots_cles"),
       val("deplacement", "deplacement")]
    ], { layout: "cccc" }),
    title("Classes obtenues (macro « FE – Classe et promotion »)"),
    table("fe_slots_classes", [
      [th("Base"), th("Avancée"), th("Élite")],
      [val("classe_1", "classe_1"), val("classe_2", "classe_2"), val("classe_3", "classe_3")]
    ], { layout: "ccc" }),
    itemContainer("classe_item", "Objets Classe", [TEMPLATE_IDS.classe], [
      col("k_palier", "Palier", itemValue("cl_palier")),
      col("k_mvt", "Mvt", itemValue("cl_mvt")),
      col("k_profil", "Déplacement", itemValue("cl_deplacement")),
      col("k_armes", "Armes", itemValue("cl_armes")),
      col("k_mots", "Mots-clés", itemValue("cl_mots"))
    ]),
    itemContainer("mots_cles_items", "Mots-clés de l'unité", [TEMPLATE_IDS.motcle], [
      { ...col("m_effet", "Effet", itemValue("effet")), align: "left" }
    ]),
    text("tags", "Autres mots-clés (séparés par des virgules)", { def: "" }),
    textArea("notes", "Notes")
  ]);


  const body = panel("custom_body", [
    tabs("fe_tabs", [
      ["tab_combat", "Combat", [combat]],
      ["tab_stats", "Stats", [stats]],
      ["tab_traits", "Traits", [traits]],
      ["tab_soutiens", "Soutiens", [soutiens]],
      ["tab_profil", "Profil", [profil]]
    ])
  ]);

  return {
    id: TEMPLATE_IDS.unite, type: "_template", name: TEMPLATE_NAMES.unite,
    data: {
      header, body, hidden: [], attributeBar: {},
      display: { width: 820, height: 780, fix_size: false, pp_width: 100, pp_height: 100 },
      initiativeFormula: ""
    },
    flags: {}
  };
}

/* ------------------------------------------------------------------ */
/*  Modèle d'acteur : Convoi (inventaire et compteurs de l'équipe)     */
/* ------------------------------------------------------------------ */
function convoiTemplate() {
  // Les clés doivent être uniques dans tout le modèle : chaque onglet suffixe ses colonnes.
  const give = (sfx) => col(`v_give_${sfx}`, "Donner", "🎁", { rollMessage: `%{${API}?.fromConvoy(linkedEntity); return '';}%`, tooltip: "Donner cet objet au jeton sélectionné" });
  const c = (field, name, sfx, extra = {}) => ({ ...col(`v_${field}_${sfx}`, name, itemValue(field)), ...extra });
  const weaponCols = (sfx) => [
    give(sfx), c("type", "Type", sfx), c("rang", "Rang", sfx), c("pui", "Pui", sfx), c("prec", "Préc", sfx), c("crit", "Crit", sfx),
    c("poids", "Poids", sfx), c("portee", "Portée", sfx), c("dur", "Dur.", sfx), c("prix_or", "Prix", sfx)
  ];
  const all = [TEMPLATE_IDS.arme, TEMPLATE_IDS.tome, TEMPLATE_IDS.sceptre, TEMPLATE_IDS.objet, TEMPLATE_IDS.trait, TEMPLATE_IDS.classe, TEMPLATE_IDS.motcle];
  const inv = (key, titleText, templates, columns) => itemContainer(key, titleText, templates, columns, { labelWhenEmpty: "Vide" });

  const header = panel("custom_header", [
    table("fe_cv_head", [
      [th("💰 Or"), th("⭐ Pool d'EXP"), th("Chapitre"), th("Renommée"), th("Objets")],
      [number("or", "", { def: 0, min: 0, size: "medium", controls: true }),
       number("pool_exp", "", { def: 0, min: 0, size: "medium", controls: true }),
       number("chapitre", "", { def: 1, min: 0, controls: true }),
       number("renommee", "", { def: 0, controls: true }),
       label("nb_objets", `%{return ${API}?.convoyCount(entity) ?? ''}%`, { cssClass: "fe-val" })]
    ], { layout: "ccccc", cssClass: "fe-table fe-head" })
  ]);

  const suivi = panel("fe_cv_suivi", [
    title("Compteurs de l'équipe (nom libre)"),
    table("fe_cv_trackers", [
      [th("Compteur"), th("Valeur"), th("Max")],
      ...[1, 2, 3, 4, 5, 6].map(i => [text(`trk_nom_${i}`, "", { def: ["Vivres", "Jours de marche", "Réputation (village)", "", "", ""][i - 1] }), number(`trk_val_${i}`, "", { def: 0, controls: true }), number(`trk_max_${i}`, "", { def: 0 })])
    ], { layout: "lcc" }),
    textArea("notes", "Journal de l'équipe")
  ]);

  const body = panel("custom_body", [
    tabs("fe_cv_tabs", [
      ["cv_tout", "Tout", [inv("cv_inv_tout", "Inventaire complet", all, [give("t"), c("categorie", "Catégorie", "t"), c("type", "Type", "t"), c("dur", "Dur. / Util.", "t"), c("prix_or", "Prix", "t")])]],
      ["cv_armes", "Armes", [inv("cv_inv_armes", "Armes", [TEMPLATE_IDS.arme], weaponCols("a"))]],
      ["cv_tomes", "Tomes", [inv("cv_inv_tomes", "Tomes", [TEMPLATE_IDS.tome], weaponCols("m"))]],
      ["cv_sceptres", "Sceptres", [inv("cv_inv_sceptres", "Sceptres", [TEMPLATE_IDS.sceptre], [give("s"), c("rang", "Rang", "s"), c("portee", "Portée", "s"), c("dur", "Dur.", "s"), c("prix_or", "Prix", "s")])]],
      ["cv_objets", "Objets", [inv("cv_inv_objets", "Objets", [TEMPLATE_IDS.objet], [give("o"), c("uses", "Util.", "o"), c("prix_or", "Prix", "o"), c("effet", "Effet", "o", { align: "left" })])]],
      ["cv_autres", "Traits et classes", [inv("cv_inv_autres", "Manuels de traits, classes, mots-clés", [TEMPLATE_IDS.trait, TEMPLATE_IDS.classe, TEMPLATE_IDS.motcle], [give("x"), c("categorie", "Catégorie", "x"), c("effet", "Effet", "x", { align: "left" })])]],
      ["cv_suivi", "Suivi", [suivi]]
    ])
  ]);

  return {
    id: TEMPLATE_IDS.convoi, type: "_template", name: TEMPLATE_NAMES.convoi,
    data: {
      header, body, hidden: [], attributeBar: {},
      display: { width: 760, height: 680, fix_size: false, pp_width: 100, pp_height: 100 },
      initiativeFormula: ""
    },
    flags: {}
  };
}

/* ------------------------------------------------------------------ */
/*  Modèles d'objets                                                   */
/* ------------------------------------------------------------------ */
/**
 * Tableau de formulaire : paires [libellé, champ], `perRow` paires par ligne.
 * Un champ marqué wide occupe toute la largeur restante de sa ligne.
 */
const form = (key, pairs, perRow = 2) => {
  const rows = [];
  let row = [];
  for (const [text, field, wide] of pairs) {
    if (wide) {
      if (row.length) { rows.push(row); row = []; }
      rows.push([{ ...th(text), role: field.role ?? 0 }, { ...field, colSpan: perRow * 2 - 1 }]);
      continue;
    }
    row.push({ ...th(text), role: field.role ?? 0 }, field);
    if (row.length === perRow * 2) { rows.push(row); row = []; }
  }
  if (row.length) rows.push(row);
  return table(key, rows, { layout: "lc".repeat(perRow), cssClass: "fe-table fe-form" });
};
const n = (key, def = 0, extra = {}) => number(key, "", { def, ...extra });
const sel = (key, options, def) => select(key, "", options, { def, size: "full-size" });
const txt = (key) => text(key, "", { def: "" });
const chk = (key, def = false) => checkbox(key, "", def);
/** Champ visible du MJ seulement (rôle minimum : MJ). */
const gmOnly = (field) => ({ ...field, role: 4 });
/** Case « Lootable » : lâché par un ennemi vaincu, nom en vert dans l'inventaire. */
const lootPair = () => ["Lootable (MJ)", gmOnly(chk("lootable"))];

function itemTemplate(cat, headerContents, bodyContents) {
  return {
    id: TEMPLATE_IDS[cat], type: "_equippableItemTemplate", name: TEMPLATE_NAMES[cat],
    data: {
      header: panel("custom_header", headerContents, { flow: "vertical" }),
      body: panel("custom_body", bodyContents),
      hidden: [],
      display: { width: 620, height: 600, fix_size: false, pp_width: 64, pp_height: 64 }
    },
    flags: {}
  };
}

const specialOptions = [["aucun", "Aucun"], ["luna", "Ignore la Résistance"], ["nosferatu", "Rend les dégâts en PV"], ["eclipse", "Réduit les PV de moitié"],
  ["brave", "Deux coups d'affilée (arme héros)"], ["inverse", "Inverse le triangle ×2 (Brise-…)"], ["lumiere", "Magique à distance (Épée-lumière)"],
  ["runique", "Magique et rend les PV (Épée runique)"], ["diabolique", "30 % de se blesser (Hache noire)"]];

function weaponBody(magic) {
  return [
    title("Caractéristiques"),
    form("fe_w_stats", [
      ["Puissance", n("pui")], ["Précision", n("prec", 80)],
      ["Critique", n("crit")], ["Bronze (−5 Critique)", chk("sans_crit")],
      ["Poids", n("poids")], ["Prix (or)", n("prix", 0, { min: 0 })],
      ["Portée min", n("por_min", 1, { min: 0 })], ["Portée max", n("por_max", magic ? 2 : 1, { min: 0 })],
      ["Durabilité", n("dur", 40, { min: 0, controls: true })], ["Durabilité max", n("dur_max", 40, { min: 0 })]
    ]),
    title("Effets"),
    form("fe_w_special", [
      ["Effet spécial", sel("special", specialOptions, "aucun")], ["Empêche la riposte", chk("sans_riposte")],
      ["Bonus Esquive", n("bonus_esq")], ["Bonus Rés", n("bonus_res")],
      ["Efficace contre (mots-clés)", txt("efficace"), true],
      ["Équipée", chk("equipee")], lootPair(),
      ["Description", txt("effet"), true]
    ])
  ];
}

function armeTemplate() {
  return itemTemplate("arme", [
    form("fe_w_head", [["Type", sel("type_arme", typeOptions((k, v) => !v.magic))], ["Rang", sel("rang_req", rankOptions.concat([["Perso", "Perso"]]), "E")]])
  ], weaponBody(false));
}

function tomeTemplate() {
  return itemTemplate("tome", [
    form("fe_w_head", [["École", sel("type_arme", typeOptions((k, v) => v.magic && k !== "sceptre"))], ["Rang", sel("rang_req", rankOptions.concat([["Perso", "Perso"]]), "E")]])
  ], weaponBody(true));
}

function sceptreTemplate() {
  return itemTemplate("sceptre", [
    form("fe_s_head", [["Rang", sel("rang_req", rankOptions, "E")],
      ["Effet", sel("effet_sceptre", [["soin", "Soin (base + Mag/2)"], ["recouvrement", "Soin complet"], ["silence", "Silence"], ["autre", "Autre (manuel)"]], "soin")]])
  ], [
    title("Caractéristiques"),
    form("fe_s_stats", [
      ["Soin de base", n("soin_base", 10, { min: 0 })], ["Prix (or)", n("prix", 0, { min: 0 })],
      ["Portée min", n("por_min", 1, { min: 0 })], ["Portée max", n("por_max", 1, { min: 0 })],
      ["Durabilité", n("dur", 20, { min: 0, controls: true })], ["Durabilité max", n("dur_max", 20, { min: 0 })],
      ["Équipé", chk("equipee")], lootPair(),
      ["Description", txt("effet"), true]
    ])
  ]);
}

function objetTemplate() {
  return itemTemplate("objet", [
    form("fe_o_head", [["Effet", sel("effet_objet", [["soin", "Soin"], ["cle", "Clé"], ["booster", "Booster"], ["magister", "Magister"], ["autre", "Autre (manuel)"]], "autre")], ["Valeur", n("valeur")]])
  ], [
    form("fe_o_stats", [
      ["Utilisations", n("uses", 1, { min: 0, controls: true })], ["Utilisations max", n("uses_max", 1, { min: 0 })],
      ["Prix (or)", n("prix", 0, { min: 0 })], lootPair(),
      ["Description", txt("effet"), true]
    ])
  ]);
}

function traitTemplate() {
  return itemTemplate("trait", [
    form("fe_t_head", [
      ["Prix (PM)", n("prix_pm", 2, { min: 0 })],
      ["Automatisation", sel("type_trait", [["manuel", "Manuel (le MJ applique)"], ["auto", "Automatique"], ["boost", "Boost"], ["jetons", "Génère des jetons"]], "manuel")],
      ["Classe(s)", txt("classes"), true]
    ])
  ], [
    form("fe_t_boost", [
      ["Stat du Boost", sel("boost_stat", [["aucun", "—"], ["pv", "PV"], ["for", "Force"], ["mag", "Magie"], ["def", "Défense"], ["res", "Résistance"], ["tech", "Technique"], ["vit", "Vitesse"], ["prec", "Précision"], ["esq", "Esquive"], ["crit", "Critique"]], "aucun")],
      ["Valeur", n("boost_val")],
      ["Équipé", chk("equipe")],
      ["Effet", txt("effet"), true]
    ])
  ]);
}

const SHORT = { pv: "PV", for: "For", mag: "Mag", def: "Déf", res: "Rés", tech: "Tech", vit: "Vit" };
const statOptions = [["aucun", "—"], ...STATS.map(k => [k, STAT_LABELS[k]])];

function classeTemplate() {
  return itemTemplate("classe", [
    form("fe_cl_head", [
      ["Palier", sel("cl_palier", [["1", "Base"], ["2", "Avancée"], ["3", "Élite"]], "1")],
      ["Mouvement", n("cl_mvt", 5, { min: 0 })]
    ])
  ], [
    title("Modificateurs de stats (classe de base) ou bonus de promotion"),
    table("fe_cl_stats", [
      STATS.map(k => th(SHORT[k])),
      STATS.map(k => n(`cl_mod_${k}`))
    ], { layout: "c".repeat(STATS.length) }),
    form("fe_cl_info", [
      ["Dé de classe 1", sel("cl_de1", statOptions, "aucun")], ["Dé de classe 2", sel("cl_de2", statOptions, "aucun")],
      ["Rang offert dans ses armes", sel("cl_rang", rankOptions, "D")],
      ["Types d'arme", txt("cl_armes"), true],
      ["Arme de départ", txt("cl_depart"), true],
      ["Trait par défaut", txt("cl_trait"), true],
      ["Mots-clés (cavalier, blinde, volant : donnent le déplacement ; aucun = infanterie)", txt("cl_mots"), true],
      ["Promotions possibles", txt("cl_promos"), true],
      ["Description", txt("effet"), true]
    ]),
    title("Traits déblocables (glisse un trait sur la fiche d'une unité pour le débloquer)"),
    label("cl_traits", `%{return ${API}?.classTraits(entity) ?? ''}%`, { cssClass: "fe-traits-box" })
  ]);
}

function motCleTemplate() {
  return itemTemplate("motcle", [
    form("fe_mc_head", [["Clé (à écrire dans « Efficace contre »)", txt("mc_cle"), true]])
  ], [
    form("fe_mc_body", [["Description", txt("effet"), true]])
  ]);
}

export function buildTemplates() {
  return {
    isCustomSystemExport: true,
    actors: [uniteTemplate(), convoiTemplate()],
    items: [armeTemplate(), tomeTemplate(), sceptreTemplate(), objetTemplate(), traitTemplate(), classeTemplate(), motCleTemplate()]
  };
}
