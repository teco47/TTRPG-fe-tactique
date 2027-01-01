/**
 * FE Tactique (système) – fiches d'acteur et d'objet (ApplicationV2).
 *
 * 0.3.0 : fiches « style A » (écran de statut Fire Emblem, bleu royal et or), validées sur maquette :
 *  - unité : grand portrait, jauges de stats, mode d'édition des stats, effets temporaires en couleur ;
 *  - convoi : ressources, filtre par type d'arme, compteurs en jauges ;
 *  - objets : fiche de lecture par type, bouton « Modifier » qui ouvre un éditeur par blocs avec aperçu en direct.
 * Les valeurs calculées viennent du moteur (system.calc, voir data-models.js).
 */
import { BROKEN, forgeText } from "../forge-rules.js";
import { FIELDS, TYPE_LABELS, BONUS_CHOIX, choicesOf } from "./schema.js";
import { MODULE_ID, MODULE_PATH, WEAPON_TYPES, STAT_LABELS, UNIT_ROLES, STATUS, SUPPORT_RANKS, SUPPORT_LINE_MAX, RANKS } from "../config.js";
import { itemCategory, readUnit, traitBoosts, woundMalus, effectiveStats } from "../engine.js";
import { toggleEquip, useObject, BONUS_LABELS, unitCamp } from "../combat.js";
import { STEP_CRANS, nextSize, readPool, poolProps, improvePool, resizePool, poolText } from "../dice.js";
import { levelUp, buyDie, buyWeaponRank, computeLevelUp, sellTrait } from "../progression.js";
import { classMacro } from "../classes.js";
import { supportsDialog, supportRows, supportProfileRows, lockSupportProfile, resetSupportProfile } from "../supports.js";
import { portraitDialog } from "../levelup-anim.js";
import { timedEffectData } from "../status.js";
import { toConvoy, fromConvoy } from "../convoi.js";
import { MATERIALS } from "../camp-rules.js";
import { materialImg, stockItem } from "../camp.js";

const { HandlebarsApplicationMixin } = foundry.applications.api;
const { ActorSheetV2, ItemSheetV2 } = foundry.applications.sheets;
const TPL = `${MODULE_PATH}/templates`;
const STAT_KEYS = ["pv", "for", "mag", "def", "res", "tech", "vit"];
const STAT_SHORT = { pv: "PV", for: "For", mag: "Mag", def: "Déf", res: "Rés", tech: "Tech", vit: "Vit" };
/** Échelle des jauges : 60 pour les PV, 30 pour les autres stats (au-delà, la jauge est pleine). */
const GAUGE_MAX = { pv: 60 };
const esc = (s) => foundry.utils.escapeHTML(String(s ?? ""));
const signed = (v) => (v > 0 ? `+${v}` : (v < 0 ? `−${-v}` : "0"));
const pct = (v, max) => Math.max(0, Math.min(100, Math.round(100 * v / (max || 1))));

/** Champs d'un type prêts pour le gabarit : valeur, sorte, choix. */
export function fieldsContext(type, system, keys = null) {
  const entries = FIELDS[type] ?? [];
  const list = keys ? keys.map(k => entries.find(e => e[0] === k)).filter(Boolean) : entries;
  return list.map(e => {
    const [key, kind, , label] = e;
    const choices = choicesOf(e);
    return {
      key, kind, label, name: `system.${key}`, value: system[key],
      isNumber: kind === "n", isText: kind === "s", isLong: kind === "t", isBool: kind === "b", isChoice: kind === "c",
      options: choices ? Object.entries(choices).map(([v, l]) => ({ value: v, label: l, selected: String(system[key]) === v })) : null
    };
  });
}

/** Icône d'un objet d'inventaire (type d'arme), sinon l'image de l'objet. */
export function itemIcon(item) {
  const t = item.system?.type_arme ?? (item.type === "sceptre" ? "sceptre" : null);
  return WEAPON_TYPES[t] ? `${MODULE_PATH}/assets/icons/${WEAPON_TYPES[t].icon}` : item.img;
}

const choiceLabel = (type, key, value) => {
  const e = (FIELDS[type] ?? []).find(f => f[0] === key);
  return (e && choicesOf(e)?.[value]) ?? value ?? "";
};

/** Ligne courte d'un objet (sous son nom dans l'inventaire). */
function itemLine(item) {
  const s = item.system ?? {};
  const cat = itemCategory(item);
  const por = (a, b) => (Number(a) === Number(b) ? `${a}` : `${a}-${b}`);
  if (cat === "arme" || cat === "tome") return `Pui ${s.pui} · Préc ${s.prec} · Poids ${s.poids} · ${por(s.por_min, s.por_max)}`;
  if (cat === "sceptre") return `${choiceLabel("sceptre", "effet_sceptre", s.effet_sceptre)} · rang ${s.rang_req} · ${s.portee_mag ? `${s.por_min}-Mag/2` : por(s.por_min, s.por_max)}`;
  if (cat === "objet") {
    if (s.effet_objet === "bonus") return `${signed(Number(s.valeur))} ${BONUS_LABELS[s.tmp_stat] ?? s.tmp_stat} · ${s.tmp_tours} tour(s)`;
    if (s.effet_objet === "soin") return `Soigne ${s.valeur} PV`;
    return choiceLabel("objet", "effet_objet", s.effet_objet);
  }
  return "";
}

/* ================================================================== */
/*  Effets temporaires (effets actifs Foundry, voir status.js)          */
/* ================================================================== */

/** Effets temporaires d'un acteur, prêts pour la fiche. */
export function effectRows(actor) {
  const rows = [];
  for (const e of actor?.effects ?? []) {
    const fl = e.flags?.[MODULE_ID] ?? {};
    const bonus = Object.entries(fl.bonus ?? {}).filter(([, v]) => Number(v));
    // Altérations (0.7.0 : Empoisonné, Endormi, Folie en plus du Silence)
    const state = ["silence", "poison", "sommeil", "folie", "entrave", "alourdi"].find(k => STATUS[k] && e.statuses?.has?.(STATUS[k].id));
    if (!bonus.length && !state) continue;
    const total = bonus.reduce((a, [, v]) => a + Number(v), 0);
    const left = Number(fl.phasesLeft ?? 1);
    rows.push({
      id: e.id, name: e.name, img: e.img, disabled: !!e.disabled,
      text: state && !bonus.length ? STATUS[state].name : bonus.map(([k, v]) => `${BONUS_LABELS[k] ?? k} ${signed(Number(v))}`).join(" · "),
      negative: !!state || total < 0,
      duration: fl.expireCamp ? `${left} tour${left > 1 ? "s" : ""} (phase des ${fl.expireCamp})` : fl.degressif ? "dégressif" : "jusqu'au retrait"
    });
  }
  return rows;
}

/** Stats affichées : total permanent (base + classe + niveaux + traits Boost) et écart temporaire (effets − blessures). */
export function statRowsOf(unit) {
  const boosts = traitBoosts(unit);
  const malus = woundMalus(unit);
  const eff = effectiveStats(unit);
  return STAT_KEYS.map(k => {
    // Base saisie = valeur enregistrée (base_<stat>). Le bonus du personnage principal (+PV) est calculé
    // à part : l'ajouter ici le ferait réenregistrer à chaque validation du champ (bug 0.3.0).
    const base = Number(unit.parts.perso[k]);
    const lord = Number(unit.parts.lord?.[k] ?? 0);
    const cls = Number(unit.parts.classe[k]);
    const niv = Number(unit.parts.niveau[k]);
    const boost = Number(boosts[k] ?? 0);
    const perm = unit.base[k] + boost;
    const temp = k === "pv" ? 0 : Number(unit.temp?.[k] ?? 0);
    const wound = k === "pv" ? 0 : malus;
    const shown = k === "pv" ? eff.pvMax : eff[k];
    const delta = shown - perm;
    const max = GAUGE_MAX[k] ?? 30;
    const parts = [`${base}`, `${cls < 0 ? "− " + (-cls) : "+ " + cls}`, `+ ${niv}`];
    if (lord) parts.push(`+ ${lord} (principal)`);
    if (boost) parts.push(`+ ${boost} (trait)`);
    return {
      key: k, label: STAT_LABELS[k], short: STAT_SHORT[k],
      base, cls: signed(cls) + (lord ? ` (+${lord} principal)` : ""), niv, boost, lord, perm, temp, wound, shown, delta,
      deltaText: delta ? signed(delta) : "", up: delta > 0, down: delta < 0,
      tempText: temp ? signed(temp) : "", tempUp: temp > 0, tempDown: temp < 0,
      woundText: wound ? `−${wound}` : "",
      breakdown: parts.join(" "),
      poolText: poolText(unit.dice[k] ?? [10]),
      pool: (unit.dice[k] ?? [10]).map(size => ({ size, tip: nextSize(size) ? `Réduire en d${nextSize(size)} : ${STEP_CRANS[size]} cran${STEP_CRANS[size] > 1 ? "s" : ""}` : "Remettre en d10 (rend 6 crans)" })),
      w: {
        base: pct(Math.max(0, base + lord), max), cls: pct(Math.max(0, cls), max), niv: pct(Math.max(0, niv + boost), max),
        pos: pct(Math.max(0, delta), max), neg: pct(Math.max(0, -delta), max),
        negLeft: Math.max(0, pct(Math.max(0, base + lord) + Math.max(0, cls) + Math.max(0, niv + boost), max) - pct(Math.max(0, -delta), max))
      },
      tooltip: `${STAT_LABELS[k]} : ${perm} permanent${temp ? `, ${signed(temp)} temporaire` : ""}${wound ? `, −${wound} blessures` : ""}${unit.alourdi && ["tech", "vit"].includes(k) ? ", divisé par deux (Alourdi)" : ""}`
    };
  });
}

/* ================================================================== */
/*  Fiche d'unité                                                      */
/* ================================================================== */
export class UniteSheet extends HandlebarsApplicationMixin(ActorSheetV2) {
  /** Onglet Stats en mode édition (tableau) plutôt qu'en jauges. */
  _editStats = false;

  static DEFAULT_OPTIONS = {
    classes: ["fe-tactique", "fe-sheet", "fe-a", "fe-unite"],
    position: { width: 740, height: 820 },
    window: { resizable: true },
    form: { submitOnChange: true },
    actions: {
      itemEdit: UniteSheet.#onItemEdit,
      itemDelete: UniteSheet.#onItemDelete,
      traitSell: function (event, target) { return sellTrait(this.document.items.get(target.closest("[data-item-id]")?.dataset.itemId)); },
      itemEquip: UniteSheet.#onItemEquip,
      itemUse: UniteSheet.#onItemUse,
      itemConvoy: UniteSheet.#onItemConvoy,
      editImage: UniteSheet.#onEditImage,
      toggleStats: UniteSheet.#onToggleStats,
      diceAdj: UniteSheet.#onDiceAdj,
      dieStep: UniteSheet.#onDieStep,
      setWounds: UniteSheet.#onSetWounds,
      effectAdd: UniteSheet.#onEffectAdd,
      effectDelete: UniteSheet.#onEffectDelete,
      effectToggle: UniteSheet.#onEffectToggle,
      levelUp: function () { return levelUp(this.document); },
      buyDie: function () { return buyDie(this.document); },
      buyRank: function () { return buyWeaponRank(this.document); },
      classe: function () { return classMacro({ actor: this.document }); },
      supports: function () { return supportsDialog(this.document); },
      lockProfile: function () { return lockSupportProfile(this.document); },
      resetProfile: function () { return resetSupportProfile(this.document); },
      portrait: function () { return portraitDialog(this.document, { readUnit, computeLevelUp }); }
    }
  };

  static PARTS = {
    header: { template: `${TPL}/unite-header.hbs` },
    tabs: { template: `${TPL}/unite-tabs.hbs` },
    combat: { template: `${TPL}/unite-combat.hbs`, scrollable: [""] },
    stats: { template: `${TPL}/unite-stats.hbs`, scrollable: [""] },
    traits: { template: `${TPL}/unite-traits.hbs`, scrollable: [""] },
    soutiens: { template: `${TPL}/unite-soutiens.hbs`, scrollable: [""] },
    profil: { template: `${TPL}/unite-profil.hbs`, scrollable: [""] },
    bio: { template: `${TPL}/unite-bio.hbs`, scrollable: [""] }
  };

  static TABS = {
    primary: {
      tabs: [
        { id: "combat", label: "Combat" }, { id: "stats", label: "Stats" }, { id: "traits", label: "Traits" },
        { id: "soutiens", label: "Soutiens" }, { id: "profil", label: "Profil" },
        { id: "bio", label: "Bio" }
      ],
      initial: "combat"
    }
  };

  async _prepareContext(options) {
    const ctx = await super._prepareContext(options);
    const actor = this.document;
    const sys = actor.system;
    const calc = sys.calc ?? {};
    const unit = readUnit(actor);
    const items = actor.items.contents.sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0));
    const row = (it) => {
      const s = it.system;
      const cat = itemCategory(it);
      const isWeapon = ["arme", "tome", "sceptre"].includes(cat);
      return {
        id: it.id, name: isWeapon ? forgedName(it.name, s) : it.name, img: itemIcon(it), cat, label: TYPE_LABELS[cat] ?? cat,
        equipped: isWeapon ? !!s.equipee : cat === "trait" ? !!s.equipe : false,
        canEquip: isWeapon || cat === "trait",
        canUse: cat === "objet",
        usage: isWeapon ? `${s.dur} / ${s.dur_max}` : cat === "objet" ? `${s.uses} / ${s.uses_max}` : "",
        line: itemLine(it),
        lootable: !!s.lootable,
        pm: cat === "trait" ? s.prix_pm : null,
        traitType: cat === "trait" ? choiceLabel("trait", "type_trait", s.type_trait) : "",
        effet: s.effet ?? "",
        detail: cat === "classe" ? (FIELDS.classe[0][4].find(([v]) => v === s.cl_palier)?.[1] ?? "") : ""
      };
    };
    const rows = items.map(row);
    const effects = effectRows(actor);
    const woundsMax = Number(calc.blessures_max) || 3;
    const slots = Number(calc.slots) || 0;
    return Object.assign(ctx, {
      actor, system: sys, calc, unit,
      editable: this.isEditable,
      editStats: this._editStats,
      tabs: this._prepareTabs("primary"),
      roleLabel: UNIT_ROLES[sys.role]?.label ?? sys.role,
      hpPct: pct(sys.pv, Number(calc.pv_max) || 1),
      hpLow: sys.pv <= (Number(calc.pv_max) || 1) / 2,
      woundPips: Array.from({ length: woundsMax }, (_, i) => ({ n: i + 1, on: i < sys.blessures })),
      effects,
      inventory: rows.filter(r => ["arme", "tome", "sceptre", "objet"].includes(r.cat)),
      traits: rows.filter(r => r.cat === "trait"),
      slotPips: Array.from({ length: slots }, (_, i) => ({ on: i < (Number(calc.slots_used) || 0) })),
      classes: rows.filter(r => r.cat === "classe"),
      keywords: rows.filter(r => r.cat === "motcle"),
      statRows: statRowsOf(unit),
      combatGrid: [
        ["Atq", calc.atq], ["Préc", calc.prec], ["Crit", calc.crit], ["Esq", calc.esq],
        ["Vit. att.", calc.vit_att], ["Esq. crit", calc.esq_crit], ["Portée", calc.portee], ["Mvt", calc.mvt]
      ].map(([label, value]) => ({ label, value: value ?? "—" })),
      // Griffe (invocations) : seulement sur les fiches qui en portent une (Spectre). Grisé : type que les classes ne donnent pas, au rang D
      ranks: Object.entries(WEAPON_TYPES).filter(([k, w]) => !w.invocation || unit.weapons.some(x => x.type === k)).map(([k, w]) => ({
        key: k, label: w.label, name: `system.rang_${k}`, value: sys[`rang_${k}`], effective: unit.ranks[k],
        dim: unit.ranks[k] === RANKS[0] && !unit.classList.some(c => (c.armes ?? []).includes(k)), icon: `${MODULE_PATH}/assets/icons/${w.icon}`,
        options: RANKS.map(r => ({ value: r, label: r, selected: sys[`rang_${k}`] === r }))
      })),
      bonusOptions: BONUS_CHOIX.map(([value, label]) => ({ value, label })),
      isGM: !!game.user?.isGM,
      isEnemy: sys.role === "ennemi",
      supportRanks: SUPPORT_RANKS,
      supportLineMax: SUPPORT_LINE_MAX,
      supportLocked: !!actor.getFlag?.(MODULE_ID, "supportProfileLocked"),
      supportProfileEditable: this.isEditable && (!actor.getFlag?.(MODULE_ID, "supportProfileLocked") || !!game.user?.isGM),
      supportProfile: supportProfileRows(unit),
      supportRelations: supportRows(actor),
      soutienFields: fieldsContext("unite", sys, sys.role === "ennemi" ? ["sout_actifs"] : ["sout_bonus"]),
      profilFields: fieldsContext("unite", sys, ["role", "palier", "classe", "genre", "tags"]),
      bioIdFields: fieldsContext("unite", sys, ["bio_age", "bio_origine", "bio_occupation"]),
      bioTasteFields: fieldsContext("unite", sys, ["bio_gout_pref", "bio_gout_pref2", "bio_gout_deteste", "bio_aliment_pref", "bio_aliment_pref2", "bio_aliment_deteste"]),
      bioFields: fieldsContext("unite", sys, ["bio_personnalite", "bio_motivation", "bio_histoire", "bio_liens"]),
      bioSecret: (actor.isOwner || game.user?.isGM) ? fieldsContext("unite", sys, ["bio_secret"]) : [],
      jetonFields: fieldsContext("unite", sys, ["jet_bouclier", "jet_aile", "jet_esprit", "jet_fureur"]),
      bonusFields: fieldsContext("unite", sys, ["bon_atq", "bon_prec", "bon_crit", "bon_esq", "bon_def"])
    });
  }

  async _preparePartContext(partId, ctx) {
    ctx = await super._preparePartContext(partId, ctx);
    if (ctx.tabs?.[partId]) ctx.tab = ctx.tabs[partId];
    return ctx;
  }

  #item(target) {
    return this.document.items.get(target.closest("[data-item-id]")?.dataset.itemId);
  }

  static #onItemEdit(event, target) {
    this.#item(target)?.sheet.render(true);
  }

  static async #onItemDelete(event, target) {
    const item = this.#item(target);
    if (!item) return;
    const ok = await foundry.applications.api.DialogV2.confirm({
      window: { title: "Supprimer l'objet" }, content: `<p>Supprimer <b>${esc(item.name)}</b> de ${esc(this.document.name)} ?</p>`
    });
    if (ok) await item.delete();
  }

  /** ☆ : équipe une arme ou un trait (une arme à la fois, emplacements de traits). */
  static async #onItemEquip(event, target) {
    const item = this.#item(target);
    if (item) return toggleEquip(item);
  }

  /** ▶ : utilise un objet (soin, booster, bonus temporaire, Magister…). */
  static async #onItemUse(event, target) {
    const item = this.#item(target);
    if (item) return useObject(item);
  }

  /** 📦 : envoie l'objet au convoi. */
  static async #onItemConvoy(event, target) {
    const item = this.#item(target);
    if (item) return toConvoy(item);
  }

  static async #onEditImage(event, target) {
    if (!this.isEditable) return;
    const fp = new foundry.applications.apps.FilePicker.implementation({
      type: "image", current: this.document.img,
      callback: (path) => this.document.update({ img: path })
    });
    return fp.browse();
  }

  /** ✎ Modifier les stats / ✓ Terminer. */
  static #onToggleStats() {
    this._editStats = !this._editStats;
    return this.render({ parts: ["stats"] });
  }

  /** − / + sur le nombre de dés d'une stat (au moins 1 dé) ; − enlève le moins bon. */
  static async #onDiceAdj(event, target) {
    const key = target.dataset.key;
    const delta = Number(target.dataset.delta) || 0;
    const pool = readPool(this.document.system, key);
    if (pool.length + delta >= 1) await this.#savePool(key, resizePool(pool, delta));
  }

  /** Clic sur un dé : taille suivante ; un d4 redevient un d10. */
  static async #onDieStep(event, target) {
    const { key } = target.dataset, size = Number(target.dataset.size);
    const pool = readPool(this.document.system, key);
    await this.#savePool(key, nextSize(size) ? improvePool(pool, size) : [...resizePool(pool.slice(1), 1)]);
  }

  #savePool(key, sizes) {
    return this.document.update(Object.fromEntries(Object.entries(poolProps(key, sizes)).map(([k, v]) => [`system.${k}`, v])));
  }

  /** Clic sur une pastille de blessure : met le nombre de blessures à cette valeur (ou une de moins si elle est déjà cochée). */
  static async #onSetWounds(event, target) {
    if (!this.isEditable) return;
    const n = Number(target.dataset.n) || 0;
    const current = Number(this.document.system.blessures) || 0;
    await this.document.update({ "system.blessures": current === n ? n - 1 : n });
  }

  /** Ajoute un effet temporaire depuis la ligne « Ajouter » de l'onglet Stats. */
  static async #onEffectAdd(event, target) {
    const box = target.closest(".fe-fx-add");
    const get = (k) => box?.querySelector(`[data-fx="${k}"]`)?.value;
    const stat = get("stat");
    const value = Number(get("val")) || 0;
    if (!value) return ui.notifications.warn("Indique une valeur différente de 0 (négative pour un malus).");
    const turns = Math.max(0, Number(get("tours")) || 0);
    const name = (get("nom") || "").trim() || `${value > 0 ? "Bonus" : "Malus"} ${BONUS_LABELS[stat] ?? stat}`;
    const data = timedEffectData({
      kind: value < 0 ? "malus" : "bonus", name, bonus: { [stat]: value },
      expireCamp: turns ? unitCamp(this.document) : "", phases: Math.max(1, turns)
    });
    await this.document.createEmbeddedDocuments("ActiveEffect", [data]);
  }

  static async #onEffectDelete(event, target) {
    const id = target.closest("[data-effect-id]")?.dataset.effectId;
    await this.document.effects.get(id)?.delete();
  }

  static async #onEffectToggle(event, target) {
    const e = this.document.effects.get(target.closest("[data-effect-id]")?.dataset.effectId);
    if (e) await e.update({ disabled: !e.disabled });
  }
}

/* ================================================================== */
/*  Fiche de convoi                                                    */
/* ================================================================== */
/** Onglet des quantités de matériaux : une ligne par matériau, même absent du convoi. */
const MATERIAL_TAB = "materiaux";
const isMaterial = (item) => item.name.trim().toLowerCase() in MATERIAL_KEYS;
const MATERIAL_KEYS = Object.fromEntries(Object.keys(MATERIALS).map(n => [n.toLowerCase(), true]));
const CONVOY_FILTERS = [
  { id: "tout", label: "Tout", glyph: "★" },
  { id: MATERIAL_TAB, label: "Matériaux", icon: materialImg("Rougalith") },
  ...Object.entries(WEAPON_TYPES).filter(([, w]) => !w.invocation).map(([id, w]) => ({ id, label: w.label, icon: `${MODULE_PATH}/assets/icons/${w.icon}` })),
  { id: "objet", label: "Objets", glyph: "✚" },
  { id: "autre", label: "Traits, classes et mots-clés", glyph: "…" }
];

function convoyFilterOf(item) {
  const cat = itemCategory(item) ?? item.type;
  if (cat === "arme" || cat === "tome") return item.system?.type_arme;
  if (cat === "sceptre") return "sceptre";
  if (cat === "objet") return "objet";
  return "autre";
}

export class ConvoiSheet extends HandlebarsApplicationMixin(ActorSheetV2) {
  _filter = "tout";

  static DEFAULT_OPTIONS = {
    classes: ["fe-tactique", "fe-sheet", "fe-a", "fe-convoi"],
    position: { width: 620, height: 700 },
    window: { resizable: true },
    form: { submitOnChange: true },
    actions: {
      itemEdit: function (event, target) { this.document.items.get(target.closest("[data-item-id]")?.dataset.itemId)?.sheet.render(true); },
      itemGive: function (event, target) { return fromConvoy(this.document.items.get(target.closest("[data-item-id]")?.dataset.itemId)); },
      itemDelete: ConvoiSheet.#onItemDelete,
      filter: function (event, target) { this._filter = target.dataset.filter; return this.render({ parts: ["main"] }); }
    }
  };

  static PARTS = { main: { template: `${TPL}/convoi.hbs`, scrollable: [".fe-cv-list"] } };

  async _prepareContext(options) {
    const ctx = await super._prepareContext(options);
    const sys = this.document.system;
    const all = this.document.items.contents.sort((a, b) => a.name.localeCompare(b.name));
    const items = all.filter(it => this._filter === "tout" || convoyFilterOf(it) === this._filter);
    const trackers = [1, 2, 3, 4, 5, 6].map(i => {
      const val = Number(sys[`trk_val_${i}`]) || 0, max = Number(sys[`trk_max_${i}`]) || 0;
      return {
        i, named: !!String(sys[`trk_nom_${i}`] ?? "").trim(), nomValue: sys[`trk_nom_${i}`], val, max,
        pct: max ? pct(val, max) : 100, hasMax: max > 0,
        nom: `system.trk_nom_${i}`, valName: `system.trk_val_${i}`, maxName: `system.trk_max_${i}`
      };
    });
    return Object.assign(ctx, {
      actor: this.document, system: sys, editable: this.isEditable,
      resources: [["or", "Or"], ["pool_exp", "EXP en réserve"], ["chapitre", "Chapitre"], ["renommee", "Renommée"]]
        .map(([k, label]) => ({ name: `system.${k}`, value: sys[k], label, suffix: k === "or" ? "G" : "" })),
      filters: CONVOY_FILTERS.map(f => ({ ...f, active: f.id === this._filter, count: f.id === "tout" ? all.length : f.id === MATERIAL_TAB ? all.filter(isMaterial).length : all.filter(it => convoyFilterOf(it) === f.id).length })),
      materials: this._filter === MATERIAL_TAB ? Object.entries(MATERIALS).map(([name, m], i) => ({ name, i, effet: m.effet, img: materialImg(name), count: Number(stockItem(this.document, name)?.system?.uses ?? 0) })) : null,
      canStock: game.user.isGM,
      filterLabel: CONVOY_FILTERS.find(f => f.id === this._filter)?.label ?? "Tout",
      trackers, namedTrackers: trackers.filter(t => t.named),
      items: items.map(it => {
        const s = it.system ?? {};
        const cat = itemCategory(it);
        const usage = ["arme", "tome", "sceptre"].includes(cat) ? `${s.dur} / ${s.dur_max}` : cat === "objet" ? `${s.uses} / ${s.uses_max}` : "";
        return { id: it.id, name: forgedName(it.name, s), img: itemIcon(it), label: TYPE_LABELS[cat] ?? it.type, usage, prix: s.prix ?? "", line: itemLine(it) };
      })
    });
  }

  /** Champs de quantité (MJ) : hors du formulaire de la fiche, chaque changement passe par la file de la boutique. */
  _onRender(context, options) {
    super._onRender?.(context, options);
    for (const input of this.element.querySelectorAll("[data-materiau]")) {
      const commit = async (ev) => {
        ev.stopPropagation();
        const n = Math.max(0, Math.floor(Number(input.value)) || 0);
        input.value = n;
        if (!input.isConnected || n === Number(input.defaultValue)) return;
        input.defaultValue = n;
        const { setMaterial } = await import("../shop.js");
        await setMaterial(input.dataset.materiau, n);
      };
      input.addEventListener("change", commit);
      input.addEventListener("blur", commit); // saisie reprise après un nouvel affichage : pas d'événement « change »
      input.addEventListener("focus", () => input.select());
    }
  }

  /** La fiche se redessine après chaque quantité : la saisie en cours dans le champ suivant est gardée. */
  _preSyncPartState(partId, newElement, priorElement, state) {
    super._preSyncPartState(partId, newElement, priorElement, state);
    const old = priorElement.querySelector("[data-materiau]:focus");
    const next = old && newElement.querySelector(`#${old.id}`);
    if (next && old.value !== old.defaultValue) next.value = old.value;
    state.feMaterial = next ? { id: old.id, typed: old.value !== old.defaultValue } : null;
  }

  _syncPartState(partId, newElement, priorElement, state) {
    super._syncPartState(partId, newElement, priorElement, state);
    const input = state.feMaterial && newElement.querySelector(`#${state.feMaterial.id}`);
    if (!input) return;
    input.focus();
    // Un champ numérique n'a pas de curseur réglable : réécrire la valeur le place à la fin.
    if (state.feMaterial.typed) { const v = input.value; input.value = ""; input.value = v; }
  }

  static async #onItemDelete(event, target) {
    const item = this.document.items.get(target.closest("[data-item-id]")?.dataset.itemId);
    if (!item) return;
    const ok = await foundry.applications.api.DialogV2.confirm({
      window: { title: "Supprimer l'objet" }, content: `<p>Supprimer <b>${esc(item.name)}</b> du convoi ?</p>`
    });
    if (ok) await item.delete();
  }
}

/* ================================================================== */
/*  Fiche d'objet : lecture (style A) et éditeur avec aperçu            */
/* ================================================================== */

/** Blocs de l'éditeur, par type. Les clés absentes d'un bloc vont dans « Réglages ». */
const EDIT_GROUPS = {
  arme: [["Identité", ["type_arme", "rang_req", "special"]], ["Combat", ["pui", "prec", "crit", "poids", "prix"]], ["Portée et usure", ["por_min", "por_max", "dur", "dur_max", "forge"]], ["Avancé", ["bonus_esq", "bonus_def", "bonus_res", "efficace", "malus_stat", "malus_val"]]],
  sceptre: [["Identité", ["rang_req", "effet_sceptre", "soin_base", "prix"]], ["Portée et utilisations", ["por_min", "por_max", "dur", "dur_max", "forge"]]],
  objet: [["Effet", ["effet_objet", "valeur", "prix", "booster_stat"]], ["Bonus temporaire", ["tmp_stat", "tmp_tours"]], ["Utilisations", ["uses", "uses_max"]]],
  trait: [["Réglages", ["prix_pm", "type_trait", "classes", "prix_classes"]], ["Boost", ["boost_stat", "boost_val"]]],
  classe: [["Identité", ["cl_palier", "cl_mvt", "cl_rang"]], ["Modificateurs", ["cl_mod_pv", "cl_mod_for", "cl_mod_mag", "cl_mod_def", "cl_mod_res", "cl_mod_tech", "cl_mod_vit"]], ["Dés et équipement", ["cl_de1", "cl_de2", "cl_armes", "cl_depart", "cl_trait", "cl_mots", "cl_promos"]]],
  motcle: [["Réglages", ["mc_cle"]]]
};
EDIT_GROUPS.tome = EDIT_GROUPS.arme;

const FLAG_LABELS = { equipee: "Équipée", equipe: "Équipé", lootable: "Lâché à la mort", sans_riposte: "Pas de riposte", sans_crit: "Sans critique" };
const CLASS_MODS = [["pv", "PV"], ["for", "For"], ["mag", "Mag"], ["def", "Déf"], ["res", "Rés"], ["tech", "Tech"], ["vit", "Vit"]];

/** Nom avec le niveau de forge, et rappel de ce que la forge ou la casse change. */
const forgedName = (name, s) => (Number(s.forge) > 0 ? `${name} +${s.forge}` : name);
function forgeChips(type, s) {
  const out = [];
  if (Number(s.forge) > 0) out.push(`Forge +${s.forge} : ${forgeText(type, Number(s.forge))}`);
  if (Number(s.dur_max) > 0 && Number(s.dur) <= 0) out.push(type === "sceptre" ? "Brisé : soins ÷ 2" : `Brisée : Pui ÷ 2, Préc −${-BROKEN.prec}, Crit −${-BROKEN.crit}`);
  return out;
}

/** Ce que montre la fiche de lecture et l'aperçu, d'après le type et les données (pures, sans Foundry). */
export function itemView(type, s, name = "") {
  const por = `${s.por_min}${Number(s.por_max) !== Number(s.por_min) ? `-${s.por_max}` : ""}`;
  const v = { name, type, typeLabel: TYPE_LABELS[type] ?? type, stats: [], flags: [], chips: [], mods: null, rank: null, rankLabel: "", pm: null, use: null, extra: "", sub: "" };
  const flag = (k) => (k in s ? { label: FLAG_LABELS[k], on: !!s[k] } : null);
  if (type === "arme" || type === "tome") {
    const w = WEAPON_TYPES[s.type_arme];
    v.sub = `${w?.label ?? s.type_arme} · ${w?.magic ? "magique" : "physique"}`;
    v.name = forgedName(name, s);
    v.rank = s.rang_req; v.rankLabel = "rang requis";
    v.stats = [["Pui", s.pui], ["Préc", s.prec], ["Crit", s.sans_crit ? "—" : s.crit], ["Poids", s.poids], ["Portée", por]];
    v.use = { label: "Durabilité", cur: s.dur, max: s.dur_max };
    const extra = forgeChips(s.type_arme, s);
    if (s.special && s.special !== "aucun") extra.push(choiceLabel(type, "special", s.special));
    if (String(s.efficace ?? "").trim()) extra.push(`Efficace contre : ${s.efficace}`);
    if (Number(s.bonus_esq)) extra.push(`Esquive ${signed(Number(s.bonus_esq))}`);
    if (Number(s.bonus_def)) extra.push(`Défense ${signed(Number(s.bonus_def))}`);
    if (Number(s.bonus_res)) extra.push(`Résistance ${signed(Number(s.bonus_res))}`);
    if (s.special === "malus" && s.malus_stat && s.malus_stat !== "aucun" && Number(s.malus_val)) extra.push(`Cible : ${BONUS_LABELS[s.malus_stat] ?? s.malus_stat} ${signed(Number(s.malus_val))}`);
    if (Number(s.prix)) extra.push(`${s.prix} G`);
    v.chips = extra;
    v.flags = ["equipee", "lootable", "sans_riposte", "sans_crit"].map(flag).filter(Boolean);
  } else if (type === "sceptre") {
    v.sub = `Sceptre · ${choiceLabel("sceptre", "effet_sceptre", s.effet_sceptre)}`;
    v.name = forgedName(name, s);
    v.chips = forgeChips("sceptre", s);
    v.rank = s.rang_req; v.rankLabel = "rang requis";
    v.stats = [["Soin", s.soin_base], ["Portée", s.portee_mag ? `${s.por_min}-Mag/2` : por], ["Prix", `${s.prix} G`]];
    v.use = { label: "Utilisations", cur: s.dur, max: s.dur_max };
    v.flags = ["equipee", "lootable"].map(flag).filter(Boolean);
  } else if (type === "objet") {
    const effet = choiceLabel("objet", "effet_objet", s.effet_objet);
    v.sub = `Objet · ${effet}`;
    v.stats = s.effet_objet === "bonus"
      ? [["Bonus", `${BONUS_LABELS[s.tmp_stat] ?? s.tmp_stat} ${signed(Number(s.valeur))}`], ["Durée", `${s.tmp_tours} t.`], ["Prix", `${s.prix} G`]]
      : [["Effet", effet], ["Valeur", s.valeur], ["Prix", `${s.prix} G`]];
    v.use = { label: "Utilisations", cur: s.uses, max: s.uses_max };
    v.flags = ["lootable"].map(flag).filter(Boolean);
  } else if (type === "trait") {
    v.sub = `Trait ${choiceLabel("trait", "type_trait", s.type_trait).toLowerCase()}${String(s.classes ?? "").trim() ? ` · ${s.classes}` : ""}`;
    v.pm = s.prix_pm;
    v.stats = [["Type", choiceLabel("trait", "type_trait", s.type_trait)], ["Boost", s.boost_stat && s.boost_stat !== "aucun" ? `${choiceLabel("trait", "boost_stat", s.boost_stat)} ${signed(Number(s.boost_val))}` : "—"]];
    v.flags = ["equipe"].map(flag).filter(Boolean);
  } else if (type === "classe") {
    v.sub = `Classe · ${choiceLabel("classe", "cl_palier", s.cl_palier)}`;
    v.rank = s.cl_rang; v.rankLabel = "rang offert";
    const dice = [s.cl_de1, s.cl_de2];
    v.mods = CLASS_MODS.map(([k, label]) => {
      const n = Number(s[`cl_mod_${k}`]) || 0;
      return { label, value: signed(n), up: n > 0, down: n < 0, die: dice.includes(k), dice: dice.filter(d => d === k).length };
    });
    v.chips = [["Mouvement", s.cl_mvt], ["Armes", s.cl_armes], ["Départ", s.cl_depart], ["Trait", s.cl_trait], ["Mots-clés", s.cl_mots]]
      .filter(([, x]) => String(x ?? "").trim()).map(([a, b]) => `${a} : ${b}`);
    v.promos = String(s.cl_promos ?? "").split(/[,;]+/).map(x => x.trim()).filter(Boolean);
    v.stats = CLASS_MODS.map(([k, label]) => [label, signed(Number(s[`cl_mod_${k}`]) || 0)]).concat([["Mvt", s.cl_mvt]]);
  } else if (type === "motcle") {
    v.sub = "Mot-clé";
    v.stats = [["Clé", s.mc_cle || "—"]];
  }
  if (v.use) v.use.pct = pct(Number(v.use.cur), Number(v.use.max));
  v.desc = s.effet ?? "";
  return v;
}

/** Aperçu (infobulle d'inventaire) en HTML, mis à jour pendant la saisie. */
export function previewHtml(view, img) {
  const right = view.rank ?? (view.pm !== null && view.pm !== undefined ? `${view.pm} PM` : "");
  const stats = view.stats.map(([a, b]) => `<div><span>${esc(a)}</span><em>${esc(b)}</em></div>`).join("");
  const use = view.use ? `<div><span>${esc(view.use.label)}</span><em>${esc(view.use.cur)}/${esc(view.use.max)}</em></div>` : "";
  return `<div class="fe-tip-h"><img src="${esc(img)}" alt=""><b>${esc(view.name)}</b><span>${esc(right)}</span></div>`
    + `<div class="fe-tip-s">${stats}${use}</div>${view.desc ? `<p>${esc(view.desc)}</p>` : ""}`;
}

export class FeItemSheet extends HandlebarsApplicationMixin(ItemSheetV2) {
  /** Éditeur ouvert (sinon fiche de lecture). */
  _editing = false;

  static DEFAULT_OPTIONS = {
    classes: ["fe-tactique", "fe-sheet", "fe-a", "fe-item"],
    position: { width: 520, height: "auto" },
    window: { resizable: true },
    form: { submitOnChange: true },
    actions: {
      toggleEdit: FeItemSheet.#onToggleEdit,
      editImage: FeItemSheet.#onEditImage
    }
  };

  static PARTS = { main: { template: `${TPL}/item.hbs` } };

  get title() {
    return this._editing ? `Modifier : ${this.document.name}` : super.title;
  }

  async _prepareContext(options) {
    const ctx = await super._prepareContext(options);
    const item = this.document;
    const sys = item.system;
    const fields = fieldsContext(item.type, sys);
    const byKey = Object.fromEntries(fields.map(f => [f.key, f]));
    const used = new Set();
    const groups = (EDIT_GROUPS[item.type] ?? []).map(([legend, keys]) => {
      const list = keys.map(k => byKey[k]).filter(Boolean);
      list.forEach(f => used.add(f.key));
      return { legend, fields: list };
    }).filter(g => g.fields.length);
    const rest = fields.filter(f => !used.has(f.key) && !f.isBool && !f.isLong);
    if (rest.length) groups.push({ legend: "Réglages", fields: rest });
    const view = itemView(item.type, sys, item.name);
    const img = itemIcon(item);
    return Object.assign(ctx, {
      item, system: sys, editable: this.isEditable, editing: this._editing && this.isEditable,
      typeLabel: TYPE_LABELS[item.type] ?? item.type, img, view,
      groups, boolFields: fields.filter(f => f.isBool), longFields: fields.filter(f => f.isLong),
      descLabel: item.type === "classe" ? "Description" : "Effet",
      preview: previewHtml(view, img)
    });
  }

  _onRender(context, options) {
    super._onRender?.(context, options);
    // Aperçu en direct : un seul écouteur par fenêtre (l'élément reste le même d'un rendu à l'autre).
    if (this._previewBound) return;
    this._previewBound = true;
    this.element.addEventListener("input", () => this.#refreshPreview());
  }

  #refreshPreview() {
    const box = this.element?.querySelector("[data-fe-preview]");
    if (!box) return;
    try {
      const form = this.element.tagName === "FORM" ? this.element : this.element.querySelector("form");
      const FDE = foundry.applications?.ux?.FormDataExtended ?? globalThis.FormDataExtended;
      const data = foundry.utils.expandObject(new FDE(form).object);
      const doc = this.document;
      const sys = { ...(doc.system.toObject?.() ?? doc.system), ...(data.system ?? {}) };
      box.innerHTML = previewHtml(itemView(doc.type, sys, data.name ?? doc.name), itemIcon({ type: doc.type, img: doc.img, system: sys }));
    } catch (err) { console.warn(`${MODULE_ID} | aperçu`, err); }
  }

  static async #onToggleEdit() {
    this._editing = !this._editing;
    await this.render();
    this.setPosition({ width: this._editing ? 780 : 520, height: "auto" });
  }

  static async #onEditImage() {
    if (!this.isEditable) return;
    const fp = new foundry.applications.apps.FilePicker.implementation({
      type: "image", current: this.document.img,
      callback: (path) => this.document.update({ img: path })
    });
    return fp.browse();
  }
}

/** Enregistre les fiches du système comme fiches par défaut. */
export function registerSheets() {
  const { DocumentSheetConfig } = foundry.applications.apps;
  DocumentSheetConfig.registerSheet(Actor, MODULE_ID, UniteSheet, { types: ["unite"], makeDefault: true, label: "Fiche d'unité FE" });
  DocumentSheetConfig.registerSheet(Actor, MODULE_ID, ConvoiSheet, { types: ["convoi"], makeDefault: true, label: "Fiche de convoi FE" });
  DocumentSheetConfig.registerSheet(Item, MODULE_ID, FeItemSheet, { makeDefault: true, label: "Fiche d'objet FE" });
}
