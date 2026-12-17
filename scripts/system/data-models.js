/**
 * FE Tactique (système) – modèles de données (TypeDataModel) construits depuis schema.js.
 */
import { FIELDS, choicesOf } from "./schema.js";
import { readUnit, sheetSummary } from "../engine.js";
import { MODULE_ID } from "../config.js";

/** Champs Foundry d'un type, d'après sa description. */
function buildSchema(type) {
  const f = foundry.data.fields;
  const out = {};
  for (const entry of FIELDS[type]) {
    const [key, kind, initial, label] = entry;
    const common = { required: true, label };
    switch (kind) {
      case "n": out[key] = new f.NumberField({ ...common, nullable: false, initial }); break;
      case "b": out[key] = new f.BooleanField({ ...common, initial }); break;
      case "c": out[key] = new f.StringField({ ...common, blank: false, initial, choices: choicesOf(entry) }); break;
      default: out[key] = new f.StringField({ ...common, blank: true, initial });
    }
  }
  return out;
}

/** CSB stockait parfois les nombres en texte et laissait des cases vides : on remet des valeurs valides. */
function cleanLegacy(type, source) {
  for (const entry of FIELDS[type]) {
    const [key, kind, initial] = entry;
    if (!(key in source)) continue;
    const v = source[key];
    if (kind === "n" && (v === "" || v === null || !Number.isFinite(Number(v)))) source[key] = initial;
    else if (kind === "c") {
      const choices = choicesOf(entry);
      if (v === null || v === undefined || !(String(v) in choices)) source[key] = initial;
      else source[key] = String(v);
    } else if (kind === "b" && typeof v !== "boolean") source[key] = v === "true" || v === 1 || v === "1";
  }
  return source;
}

const modelFor = (type) => class extends foundry.abstract.TypeDataModel {
  static defineSchema() { return buildSchema(type); }
  static migrateData(source) { return super.migrateData(cleanLegacy(type, source)); }
};

/** Unité : les valeurs calculées par le moteur sont rangées dans `system.calc` (lecture seule, non sauvegardées). */
export class UniteData extends modelFor("unite") {
  static defineSchema() {
    const f = foundry.data.fields;
    return {
      ...super.defineSchema(),
      // Barre de jeton PV / PV max. Recalculée à chaque préparation (voir prepareDerivedData) ;
      // déclarée dans le schéma pour que Foundry la propose comme barre et la rende modifiable depuis le HUD.
      barre_pv: new f.SchemaField({
        value: new f.NumberField({ required: true, nullable: false, initial: 15 }),
        max: new f.NumberField({ required: true, nullable: false, initial: 15 })
      }, { label: "PV (barre)" })
    };
  }

  prepareDerivedData() {
    super.prepareDerivedData();
    try {
      this.calc = sheetSummary(readUnit(this.parent));
    } catch (err) {
      console.warn(`${MODULE_ID} | calcul de la fiche`, err);
      this.calc = {};
    }
    const max = Number(this.calc.pv_max) || this.pv;
    // Barre de jeton : PV / PV max (modifiée via FeActor.modifyTokenAttribute).
    this.barre_pv.value = this.pv;
    this.barre_pv.max = max;
  }
}

export const ConvoiData = modelFor("convoi");
export const ITEM_MODELS = Object.fromEntries(
  ["arme", "tome", "sceptre", "objet", "trait", "classe", "motcle"].map(t => [t, modelFor(t)])
);
