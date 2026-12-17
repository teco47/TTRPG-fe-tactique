/**
 * FE Tactique (système) – fiches d'acteur et d'objet (ApplicationV2).
 *
 * Première version : mêmes informations que la fiche CSB, sans ses formules.
 * Les valeurs calculées viennent du moteur (system.calc, voir data-models.js).
 */
import { FIELDS, TYPE_LABELS, choicesOf } from "./schema.js";
import { MODULE_ID, MODULE_PATH, WEAPON_TYPES, STAT_LABELS, UNIT_ROLES } from "../config.js";
import { itemCategory, readUnit } from "../engine.js";
import { toggleEquip, useObject } from "../combat.js";
import { levelUp, buyDie, computeLevelUp } from "../progression.js";
import { classMacro } from "../classes.js";
import { supportsDialog, buySupportPoint, supportListHtml } from "../supports.js";
import { portraitDialog } from "../levelup-anim.js";

const { HandlebarsApplicationMixin } = foundry.applications.api;
const { ActorSheetV2, ItemSheetV2 } = foundry.applications.sheets;
const TPL = `${MODULE_PATH}/templates`;
const STAT_KEYS = ["pv", "for", "mag", "def", "res", "tech", "vit"];

/** Champs d'un type prêts pour le gabarit : valeur, sorte, choix. */
function fieldsContext(type, system, keys = null) {
  return FIELDS[type]
    .filter(e => !keys || keys.includes(e[0]))
    .map(e => {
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
function itemIcon(item) {
  const t = item.system?.type_arme ?? (item.type === "sceptre" ? "sceptre" : null);
  return WEAPON_TYPES[t] ? `${MODULE_PATH}/assets/icons/${WEAPON_TYPES[t].icon}` : item.img;
}

/* ================================================================== */
/*  Fiche d'unité                                                      */
/* ================================================================== */
export class UniteSheet extends HandlebarsApplicationMixin(ActorSheetV2) {
  static DEFAULT_OPTIONS = {
    classes: ["fe-tactique", "fe-sheet", "fe-unite"],
    position: { width: 720, height: 760 },
    window: { resizable: true },
    form: { submitOnChange: true },
    actions: {
      itemEdit: UniteSheet.#onItemEdit,
      itemDelete: UniteSheet.#onItemDelete,
      itemEquip: UniteSheet.#onItemEquip,
      itemUse: UniteSheet.#onItemUse,
      editImage: UniteSheet.#onEditImage,
      levelUp: function () { return levelUp(this.document); },
      buyDie: function () { return buyDie(this.document); },
      classe: function () { return classMacro({ actor: this.document }); },
      supports: function () { return supportsDialog(this.document); },
      buySupport: function () { return buySupportPoint(this.document); },
      portrait: function () { return portraitDialog(this.document, { readUnit, computeLevelUp }); }
    }
  };

  static PARTS = {
    header: { template: `${TPL}/unite-header.hbs` },
    tabs: { template: "templates/generic/tab-navigation.hbs" },
    combat: { template: `${TPL}/unite-combat.hbs`, scrollable: [""] },
    stats: { template: `${TPL}/unite-stats.hbs`, scrollable: [""] },
    traits: { template: `${TPL}/unite-traits.hbs`, scrollable: [""] },
    soutiens: { template: `${TPL}/unite-soutiens.hbs`, scrollable: [""] },
    profil: { template: `${TPL}/unite-profil.hbs`, scrollable: [""] }
  };

  static TABS = {
    primary: {
      tabs: [
        { id: "combat", label: "Combat" }, { id: "stats", label: "Stats" }, { id: "traits", label: "Traits" },
        { id: "soutiens", label: "Soutiens" }, { id: "profil", label: "Profil" }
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
        id: it.id, name: it.name, img: itemIcon(it), cat, label: TYPE_LABELS[cat] ?? cat,
        equipped: isWeapon ? !!s.equipee : cat === "trait" ? !!s.equipe : false,
        canEquip: isWeapon || cat === "trait",
        canUse: cat === "objet",
        usage: isWeapon ? `${s.dur} / ${s.dur_max}` : cat === "objet" ? `${s.uses} / ${s.uses_max}` : "",
        lootable: !!s.lootable,
        detail: cat === "trait" ? `${s.prix_pm} PM` : cat === "classe" ? (FIELDS.classe[0][4].find(([v]) => v === s.cl_palier)?.[1] ?? "") : ""
      };
    };
    const rows = items.map(row);
    return Object.assign(ctx, {
      actor, system: sys, calc, unit,
      editable: this.isEditable,
      tabs: this._prepareTabs("primary"),
      roleLabel: UNIT_ROLES[sys.role]?.label ?? sys.role,
      hpPct: Math.round(100 * Math.max(0, Math.min(1, sys.pv / (Number(calc.pv_max) || 1)))),
      inventory: rows.filter(r => ["arme", "tome", "sceptre", "objet"].includes(r.cat)),
      traits: rows.filter(r => r.cat === "trait"),
      classes: rows.filter(r => r.cat === "classe"),
      keywords: rows.filter(r => r.cat === "motcle"),
      statRows: STAT_KEYS.map(k => ({
        key: k, label: STAT_LABELS[k],
        base: sys[`base_${k}`], niv: sys[`niv_${k}`], des: sys[`des_${k}`],
        classe: calc[`cls_${k}`] ?? "", total: calc[`tot_${k}`] ?? "",
        combat: k === "pv" ? calc.pv_max : calc[k]
      })),
      ranks: Object.entries(WEAPON_TYPES).map(([k, w]) => ({
        key: k, label: w.label, name: `system.rang_${k}`, value: sys[`rang_${k}`], effective: unit.ranks[k],
        options: FIELDS.unite.find(e => e[0] === `rang_${k}`)[4].map(r => ({ value: r, label: r, selected: sys[`rang_${k}`] === r }))
      })),
      supportList: supportListHtml(actor),
      soutienFields: fieldsContext("unite", sys, ["sout_esq", "sout_prec", "sout_crit", "sout_pui", "sout_pro", "sout_bonus"]),
      profilFields: fieldsContext("unite", sys, ["role", "palier", "classe", "base_mvt", "tags"]),
      combatFields: fieldsContext("unite", sys, ["jet_bouclier", "jet_aile", "jet_esprit", "bon_atq", "bon_prec", "bon_crit", "bon_esq", "bon_def"])
    });
  }

  async _preparePartContext(partId, ctx) {
    ctx = await super._preparePartContext(partId, ctx);
    if (ctx.tabs?.[partId]) ctx.tab = ctx.tabs[partId];
    return ctx;
  }

  static #onItemEdit(event, target) {
    this.document.items.get(target.closest("[data-item-id]")?.dataset.itemId)?.sheet.render(true);
  }

  static async #onItemDelete(event, target) {
    const item = this.document.items.get(target.closest("[data-item-id]")?.dataset.itemId);
    if (!item) return;
    const ok = await foundry.applications.api.DialogV2.confirm({
      window: { title: "Supprimer l'objet" }, content: `<p>Supprimer <b>${foundry.utils.escapeHTML(item.name)}</b> de ${foundry.utils.escapeHTML(this.document.name)} ?</p>`
    });
    if (ok) await item.delete();
  }

  /** ☆ : équipe une arme ou un trait (mêmes règles que le module : une arme à la fois, emplacements de traits). */
  static async #onItemEquip(event, target) {
    const item = this.document.items.get(target.closest("[data-item-id]")?.dataset.itemId);
    if (item) return toggleEquip(item);
  }

  /** ▶ : utilise un objet (soin, booster, Magister…). */
  static async #onItemUse(event, target) {
    const item = this.document.items.get(target.closest("[data-item-id]")?.dataset.itemId);
    if (item) return useObject(item);
  }

  static async #onEditImage(event, target) {
    if (!this.isEditable) return;
    const fp = new foundry.applications.apps.FilePicker.implementation({
      type: "image", current: this.document.img,
      callback: (path) => this.document.update({ img: path })
    });
    return fp.browse();
  }
}

/* ================================================================== */
/*  Fiche de convoi                                                    */
/* ================================================================== */
export class ConvoiSheet extends HandlebarsApplicationMixin(ActorSheetV2) {
  static DEFAULT_OPTIONS = {
    classes: ["fe-tactique", "fe-sheet", "fe-convoi"],
    position: { width: 600, height: 640 },
    window: { resizable: true },
    form: { submitOnChange: true },
    actions: {
      itemEdit: (event, target) => fromUuidSync(target.closest("[data-uuid]")?.dataset.uuid)?.sheet.render(true)
    }
  };

  static PARTS = { main: { template: `${TPL}/convoi.hbs`, scrollable: [""] } };

  async _prepareContext(options) {
    const ctx = await super._prepareContext(options);
    const sys = this.document.system;
    return Object.assign(ctx, {
      actor: this.document, system: sys, editable: this.isEditable,
      mainFields: fieldsContext("convoi", sys, ["or", "pool_exp", "chapitre", "renommee"]),
      trackers: [1, 2, 3, 4, 5, 6].map(i => ({
        nom: { name: `system.trk_nom_${i}`, value: sys[`trk_nom_${i}`] },
        val: { name: `system.trk_val_${i}`, value: sys[`trk_val_${i}`] },
        max: { name: `system.trk_max_${i}`, value: sys[`trk_max_${i}`] }
      })),
      items: this.document.items.contents.map(it => ({ uuid: it.uuid, name: it.name, img: itemIcon(it), label: TYPE_LABELS[it.type] ?? it.type }))
    });
  }
}

/* ================================================================== */
/*  Fiche d'objet (générique, d'après schema.js)                       */
/* ================================================================== */
export class FeItemSheet extends HandlebarsApplicationMixin(ItemSheetV2) {
  static DEFAULT_OPTIONS = {
    classes: ["fe-tactique", "fe-sheet", "fe-item"],
    position: { width: 520, height: "auto" },
    window: { resizable: true },
    form: { submitOnChange: true }
  };

  static PARTS = { main: { template: `${TPL}/item.hbs` } };

  async _prepareContext(options) {
    const ctx = await super._prepareContext(options);
    const item = this.document;
    const fields = fieldsContext(item.type, item.system);
    return Object.assign(ctx, {
      item, system: item.system, editable: this.isEditable,
      typeLabel: TYPE_LABELS[item.type] ?? item.type,
      shortFields: fields.filter(f => !f.isLong && !f.isBool),
      boolFields: fields.filter(f => f.isBool),
      longFields: fields.filter(f => f.isLong)
    });
  }
}

/** Enregistre les fiches du système comme fiches par défaut. */
export function registerSheets() {
  const { DocumentSheetConfig } = foundry.applications.apps;
  DocumentSheetConfig.registerSheet(Actor, MODULE_ID, UniteSheet, { types: ["unite"], makeDefault: true, label: "Fiche d'unité FE" });
  DocumentSheetConfig.registerSheet(Actor, MODULE_ID, ConvoiSheet, { types: ["convoi"], makeDefault: true, label: "Fiche de convoi FE" });
  DocumentSheetConfig.registerSheet(Item, MODULE_ID, FeItemSheet, { makeDefault: true, label: "Fiche d'objet FE" });
}
