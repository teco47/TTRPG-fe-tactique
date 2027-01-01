/**
 * FE Tactique – classes : emplacements Base / Avancée / Élite, choix de classe, promotion et Magister d'équivalence.
 *
 * Les modificateurs de classe ne sont pas recopiés dans les stats : la fiche les calcule à partir des objets Classe
 * de l'unité (colonne « Classe »). Un changement de classe retire donc les dés des classes perdues, ajoute ceux de
 * la nouvelle, ajuste les PV actuels et le Mouvement. Le niveau, les stats gagnées, les points libres, les dés achetés,
 * les rangs d'arme et les traits débloqués ne bougent pas.
 */
import { DIE_GAIN, readPool, poolProps, resizePool } from "./dice.js";
import { MODULE_ID, RANKS, normRank, STATS, STAT_LABELS, TIERS, PROMOTION, EQUIVALENCE_ITEM, TRAITS, TEMPLATE_IDS, propsOf, propPath, isUnitSheet, isSystemDoc, isSystemMode, traitPriceFor, parsePrixClasses } from "./config.js";
import { readClass, classFromConfig, itemCategory } from "./engine.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const DialogV2 = () => foundry.applications.api.DialogV2;
const n = (v, d = 0) => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v))) ? d : Number(v);
const signed = (v) => (v > 0 ? `+${v}` : `${v}`);

/* ------------------------------------------------------------------ */
/*  Calculs purs                                                       */
/* ------------------------------------------------------------------ */

/**
 * Emplacements de classe d'une unité { 1: cls, 2: cls, 3: cls }.
 * Une unité sans objet Classe mais dont le champ « classe » nomme une classe de base (fiches 0.1) a un emplacement virtuel.
 */
export function classSlots(items, props = {}, { exclude = null } = {}) {
  const slots = {};
  for (const item of items ?? []) {
    if (item.id && item.id === exclude) continue;
    if (itemCategory(item) !== "classe") continue;
    const c = readClass(item);
    slots[c.palier] ??= c;
  }
  if (!Object.keys(slots).length) {
    const v = classFromConfig(String(props.classe ?? "").trim());
    if (v) slots[1] = { ...v, virtual: true };
  }
  return slots;
}

export const currentTier = (slots) => Math.max(0, ...Object.keys(slots).map(Number));

/**
 * Mode et conditions d'un changement vers la classe cls.
 * has(nomObjet) : l'unité possède cet objet avec au moins une utilisation.
 * Retour : { mode: "initial" | "promotion" | "equivalence" | null, item: objet à consommer, reasons: [..], blocking }
 */
export function classEligibility(cls, slots, props, has = () => false) {
  const t = cls.palier;
  const ct = currentTier(slots);
  const level = n(props.niveau, 1);
  const reasons = [];
  if (Object.values(slots).some(s => s.nom === cls.nom)) return { mode: null, item: null, reasons: ["classe déjà obtenue"], blocking: true };
  if (ct === 0) {
    if (t !== 1) return { mode: null, item: null, reasons: ["il faut d'abord une classe de base"], blocking: true };
    return { mode: "initial", item: null, reasons, blocking: false };
  }
  if (t === 1 && ct === 1 && level <= 1) return { mode: "initial", item: null, reasons, blocking: false };
  if (t === ct + 1) {
    const rule = PROMOTION[t];
    if (level < rule.niveau) reasons.push(`niveau ${rule.niveau} requis`);
    const promos = slots[ct]?.promotions ?? [];
    if (promos.length && !promos.some(p => p.toLowerCase() === cls.nom.toLowerCase())) reasons.push(`pas une promotion de ${slots[ct].nom}`);
    if (!has(rule.objet)) reasons.push(`objet « ${rule.objet} » manquant`);
    return { mode: "promotion", item: rule.objet, reasons, blocking: false };
  }
  if (!has(EQUIVALENCE_ITEM)) reasons.push(`objet « ${EQUIVALENCE_ITEM} » manquant`);
  return { mode: "equivalence", item: EQUIVALENCE_ITEM, reasons, blocking: false, note: "soutien de rang A avec un allié de cette classe" };
}

/**
 * Plan d'un changement de classe : mises à jour de la fiche, classes perdues.
 * initial : remplace la classe de base. promotion : ajoute l'emplacement suivant.
 * equivalence : perd la classe actuelle ; si la nouvelle est d'un palier inférieur, perd aussi les classes de ce palier et au-dessus.
 */
export function planClassChange(props, slots, cls, mode) {
  const t = cls.palier;
  const ct = currentTier(slots);
  let lostTiers = [];
  if (mode === "initial") lostTiers = slots[1] ? [1] : [];
  else if (mode === "equivalence" && ct > 0) lostTiers = Object.keys(slots).map(Number).filter(x => x >= Math.min(t, ct));
  if (slots[t] && !lostTiers.includes(t)) lostTiers.push(t);
  const lost = lostTiers.map(x => slots[x]).filter(Boolean);

  const delta = Object.fromEntries(STATS.map(s => [s, 0]));
  const dice = Object.fromEntries(STATS.map(s => [s, 0]));
  for (const c of lost) {
    for (const s of STATS) delta[s] -= n(c.mods?.[s]);
    for (const d of c.des) if (d in dice) dice[d] -= 1;
  }
  for (const s of STATS) delta[s] += n(cls.mods?.[s]);
  for (const d of cls.des) if (d in dice) dice[d] += 1;

  const previous = ct > 0 ? slots[ct] : null;
  const mvtDelta = cls.mvt - (previous?.mvt ?? 4);
  const updates = { classe: cls.nom, palier: String(t), base_mvt: n(props.base_mvt, 4) + mvtDelta };
  for (const s of STATS) {
    // Un dé perdu est le moins bon de la stat ; les crans qu'il portait redeviennent libres (allocation du moteur)
    if (dice[s]) Object.assign(updates, poolProps(s, resizePool(readPool(props, s), dice[s])));
  }
  if (delta.pv && props.pv !== undefined && props.pv !== null && props.pv !== "") updates.pv = Math.max(1, n(props.pv) + delta.pv);
  // Rang offert par la nouvelle classe dans ses types d'arme
  for (const t of cls.armes ?? []) {
    if (RANKS.indexOf(normRank(cls.rang)) > RANKS.indexOf(normRank(props[`rang_${t}`]))) updates[`rang_${t}`] = cls.rang;
  }
  const keep = Object.entries(slots).filter(([x]) => !lostTiers.includes(Number(x))).map(([, c]) => c);
  return { updates, lost, keep, delta, dice, mvtDelta, tier: t };
}

/** Pur : niveaux à rattraper avec les dés d'une classe obtenue par promotion (un lancer par niveau gagné depuis le niveau minimum du palier). */
export function catchUpLevels(tier, level) {
  const min = PROMOTION[tier]?.niveau;
  return min ? Math.max(0, n(level, 1) - min) : 0;
}

/**
 * Pur : dés de classe rattrapés à la promotion (0.20.0). des : dés de la classe ; rolls : un tableau de résultats par dé.
 * Ce sont des d10 : un 10 donne +1 à la stat du dé, PV compris. Aucun PM.
 */
export function catchUpGains(des, rolls) {
  const gains = {};
  des.forEach((d, i) => { const hits = (rolls[i] ?? []).filter(v => v === 10).length; if (hits) gains[d] = (gains[d] ?? 0) + hits * DIE_GAIN; });
  return gains;
}

/** Traits remplacés de proche en proche (Canto supérieur → Canto → Canto inférieur). */
export function replacedChain(name) {
  const out = [];
  for (let t = TRAITS.find(x => x.nom === name)?.remplace; t && !out.includes(t); t = TRAITS.find(x => x.nom === t)?.remplace) out.push(t);
  return out;
}

/** Résumé lisible d'un plan. */
export function describePlan(plan, cls) {
  const parts = [];
  const stats = STATS.filter(s => plan.delta[s]).map(s => `${STAT_LABELS[s]} ${signed(plan.delta[s])}`);
  if (stats.length) parts.push(stats.join(", "));
  const dice = STATS.filter(s => plan.dice[s]).map(s => `${signed(plan.dice[s])} d10 ${STAT_LABELS[s]}`);
  if (dice.length) parts.push(dice.join(", "));
  if (plan.mvtDelta) parts.push(`Mouvement ${signed(plan.mvtDelta)}`);
  if (plan.lost.length) parts.push(`perd ${plan.lost.map(c => c.nom).join(" et ")}`);
  return `${cls.nom} (${TIERS[cls.palier]}) : ${parts.length ? parts.join(" ; ") : "aucun changement de stats"}`;
}

/** Traits d'une classe : catalogue du module + objets Trait du monde dont le champ Classe(s) la nomme. */
export function classTraitList(className, worldTraits = []) {
  const hit = (classes) => String(classes ?? "").split(/[,;]+/).map(x => x.trim().toLowerCase()).includes(className.trim().toLowerCase());
  const out = new Map();
  for (const t of TRAITS) if (hit(t.classes)) out.set(t.nom, { nom: t.nom, prix: traitPriceFor(t.prix, t.prixClasses, [className]), effet: t.effet, uuid: null });
  for (const i of worldTraits) {
    const p = propsOf(i) ?? {};
    if (hit(p.classes) && !out.has(i.name)) out.set(i.name, { nom: i.name, prix: traitPriceFor(n(p.prix_pm), parsePrixClasses(p.prix_classes), [className]), effet: p.effet ?? "", uuid: i.uuid ?? null });
  }
  return [...out.values()].sort((a, b) => a.prix - b.prix || a.nom.localeCompare(b.nom));
}

/* ------------------------------------------------------------------ */
/*  Fiche : liste des traits d'une classe                              */
/* ------------------------------------------------------------------ */

export function classTraitsHTML(item) {
  try {
    if (!item) return "";
    const worldTraits = (globalThis.game?.items?.contents ?? []).filter(i => itemCategory(i) === "trait");
    const list = classTraitList(item.name, worldTraits);
    if (!list.length) return "<p><i>Aucun trait trouvé pour cette classe (crée des objets Trait dont le champ « Classe(s) » contient son nom).</i></p>";
    const owner = item.parent;
    const owned = new Set([...(owner?.items ?? [])].filter(i => itemCategory(i) === "trait").map(i => i.name));
    // Lien glissable vers le trait du compendium « FE – Catalogue » (sinon l'objet du monde)
    const pack = globalThis.game?.packs?.get?.("world.fe-catalogue");
    const uuidOf = (t) => {
      const e = pack?.index?.find?.(x => x.name === t.nom && (x.type === "equippableItem"));
      if (e) return `Compendium.${pack.collection}.Item.${e._id}`;
      return t.uuid ?? globalThis.game?.items?.find?.(i => i.name === t.nom && itemCategory(i) === "trait")?.uuid ?? null;
    };
    const link = (t) => {
      const uuid = uuidOf(t);
      return uuid
        ? `<a class="content-link" draggable="true" data-link data-uuid="${uuid}" data-type="Item" data-tooltip="Glisse sur la fiche d'une unité pour débloquer"><i class="fas fa-star"></i>${esc(t.nom)}</a>`
        : `<b>${esc(t.nom)}</b>`;
    };
    const rows = list.map(t => `<tr><td>${owner ? (owned.has(t.nom) ? "✓" : "") : ""}</td><td>${link(t)}</td><td style="text-align:center">${t.prix === 0 ? "défaut" : `${t.prix} PM`}</td><td>${esc(t.effet)}</td></tr>`).join("");
    return `<table class="fe-traits-list"><thead><tr><th>${owner ? "Acquis" : ""}</th><th>Trait</th><th>Prix</th><th>Effet</th></tr></thead><tbody>${rows}</tbody></table>`;
  } catch (err) {
    console.warn(`${MODULE_ID} | traits de classe`, err);
    return "";
  }
}

/* ------------------------------------------------------------------ */
/*  Application dans Foundry                                           */
/* ------------------------------------------------------------------ */

function findUsable(actor, name) {
  return actor.items.find(i => itemCategory(i) === "objet" && i.name.toLowerCase() === name.toLowerCase() && n(propsOf(i)?.uses) > 0) ?? null;
}

function classDocData(source) {
  const d = source.toObject ? source.toObject() : foundry.utils.deepClone(source);
  delete d._id; delete d.folder; delete d.ownership; delete d.sort;
  if (d.flags?.[MODULE_ID]) delete d.flags[MODULE_ID].catalog;
  return d;
}

/**
 * Applique un changement de classe à une unité.
 * source : objet Classe (du monde, ou déjà sur l'acteur si existingItemId est donné).
 */
export async function applyClassChange(actor, source, { mode = null, existingItemId = null, consume = true } = {}) {
  const cls = readClass(source);
  const props = propsOf(actor) ?? {};
  const slots = classSlots(actor.items, props, { exclude: existingItemId });
  const has = (name) => !!findUsable(actor, name);
  const elig = classEligibility(cls, slots, props, has);
  const finalMode = mode ?? elig.mode ?? "equivalence";
  const plan = planClassChange(props, slots, cls, finalMode);

  // Classes perdues : on supprime leurs objets. Emplacement virtuel conservé : on crée son objet.
  const toDelete = plan.lost.filter(c => !c.virtual && c.id).map(c => c.id);
  if (toDelete.length) await actor.deleteEmbeddedDocuments("Item", toDelete);
  const toCreate = [];
  if (!existingItemId) toCreate.push(classDocData(source));
  for (const c of plan.keep) {
    if (!c.virtual) continue;
    const { catalogItemData } = await import("./setup.js");
    const d = catalogItemData(c.nom);
    if (d) toCreate.push(classDocData(d));
  }
  if (toCreate.length) await actor.createEmbeddedDocuments("Item", toCreate, { feSkipClass: true });
  await actor.update(Object.fromEntries(Object.entries(plan.updates).map(([k, v]) => [propPath(k), v])));

  // Promotion : les dés de la nouvelle classe sont lancés une fois par niveau gagné depuis le niveau minimum du palier
  const catchUp = finalMode === "promotion" ? catchUpLevels(cls.palier, props.niveau) : 0;
  const rolls = [];
  let gains = {};
  if (catchUp && cls.des.length) {
    for (let i = 0; i < cls.des.length; i++) rolls.push(await new Roll(`${catchUp}d10`).evaluate());
    gains = catchUpGains(cls.des, rolls.map(r => r.dice[0].results.map(x => x.result)));
    const p = propsOf(actor) ?? {};
    const upd = Object.fromEntries(Object.entries(gains).map(([k, v]) => [propPath(`niv_${k}`), n(p[`niv_${k}`]) + v]));
    if (gains.pv) upd[propPath("pv")] = n(p.pv) + gains.pv;
    if (Object.keys(upd).length) await actor.update(upd);
  }

  // Objet consommé (Magister…)
  let consumed = null;
  if (consume && elig.item) {
    const it = findUsable(actor, elig.item);
    if (it) {
      await it.update({ [propPath("uses")]: n(propsOf(it).uses) - 1 });
      consumed = it.name;
    }
  }
  // Traits par défaut de la nouvelle classe (plusieurs, séparés par des virgules : Canto, Vent arrière…), gratuits et équipés
  const defaults = String(cls.traitDefaut ?? "").split(/[,;]+/).map(x => x.trim()).filter(Boolean);
  const granted = [];
  for (const name of defaults) {
    if (actor.items.some(i => i.name === name)) continue;
    const { catalogItemData } = await import("./setup.js");
    const t = catalogItemData(name);
    if (!t) continue;
    delete t.flags?.[MODULE_ID]?.catalog;
    propsOf(t).equipe = true;
    await actor.createEmbeddedDocuments("Item", [t], { feNoCost: true });
    granted.push(name);
    // Trait par défaut qui en remplace un autre (Canto remplace Canto inférieur) : l'ancien quitte la fiche, sans remboursement
    for (const rep of replacedChain(name)) {
      const old = actor.items.find(i => i.name.trim().toLowerCase() === rep.toLowerCase());
      if (old) await old.delete({ feNoCost: true });
    }
  }

  const title = { initial: "Classe choisie", promotion: "Promotion", equivalence: "Changement de classe" }[finalMode];
  const lines = [esc(describePlan(plan, cls))];
  if (rolls.length) {
    const faces = cls.des.map((d, i) => `${STAT_LABELS[d]} ${rolls[i].dice[0].results.map(x => `<span class="fe-die ${x.result === 10 ? "six" : ""}">${x.result}</span>`).join("")}`).join(" · ");
    const won = STATS.filter(s => gains[s]).map(s => `+${gains[s]} ${STAT_LABELS[s]}`).join(", ");
    lines.push(`Dés de classe rattrapés (${catchUp} niveau${catchUp > 1 ? "x" : ""}) : ${faces}. Gains : <b>${won || "aucun"}</b>.`);
  }
  if (consumed) lines.push(`Objet utilisé : ${esc(consumed)}.`);
  if (cls.armes.length) lines.push(`Armes maniables : ${esc(cls.armes.join(", "))}.`);
  if (granted.length) lines.push(`Trait${granted.length > 1 ? "s" : ""} par défaut : ${esc(granted.join(", "))} (gratuit${granted.length > 1 ? "s" : ""}, équipé${granted.length > 1 ? "s" : ""}).`);
  ChatMessage.create({
    speaker: ChatMessage.getSpeaker({ actor }),
    content: `<div class="fe-chat"><h3>${title} : ${esc(actor.name)}</h3>${lines.map(l => `<p>${l}</p>`).join("")}</div>`, rolls
  });
  return plan;
}

/* ------------------------------------------------------------------ */
/*  Macro « Classe / promotion »                                       */
/* ------------------------------------------------------------------ */

/** Classes disponibles : objets Classe du monde, puis ceux du compendium du système (le monde l'emporte à nom égal). */
async function worldClasses() {
  const seen = new Map();
  const pack = isSystemMode() ? game.packs?.get(`${MODULE_ID}.catalogue`) : null;
  const packed = pack ? (await pack.getDocuments({ type: "classe" }).catch(() => pack.getDocuments())) : [];
  for (const i of [...game.items.contents, ...packed]) {
    if (itemCategory(i) !== "classe" || (i.system?.template === undefined && !isSystemDoc(i)) || i.type.startsWith("_")) continue;
    if (!seen.has(i.name)) seen.set(i.name, i);
  }
  return [...seen.values()].sort((a, b) => readClass(a).palier - readClass(b).palier || a.name.localeCompare(b.name));
}

export async function classMacro({ actor = null } = {}) {
  actor ??= canvas?.tokens?.controlled?.[0]?.actor ?? game.user.character;
  if (!actor || !isUnitSheet(actor)) return ui.notifications.warn("Sélectionne le jeton d'une unité FE (ou définis ton personnage).");
  const props = propsOf(actor) ?? {};
  const slots = classSlots(actor.items, props);
  const has = (name) => !!findUsable(actor, name);
  const candidates = await worldClasses();
  if (!candidates.length) return ui.notifications.warn("Aucun objet Classe dans le monde : relance l'installation du module (catalogue).");

  const modeLabel = { initial: "classe de départ", promotion: "promotion", equivalence: "Magister d'équivalence" };
  const entries = candidates.map(item => {
    const cls = readClass(item);
    const e = classEligibility(cls, slots, props, has);
    const preview = e.mode ? describePlan(planClassChange(props, slots, cls, e.mode), cls) : "";
    return { item, cls, e, preview };
  });
  const groups = [1, 2, 3].map(t => {
    const opts = entries.filter(x => x.cls.palier === t).map((x, i) => {
      const idx = entries.indexOf(x);
      const status = x.e.blocking ? x.e.reasons.join(", ") : `${modeLabel[x.e.mode]}${x.e.reasons.length ? ` · ${x.e.reasons.join(", ")}` : ""}`;
      return `<option value="${idx}" ${x.e.blocking ? "disabled" : ""}>${esc(x.cls.nom)} (${status})</option>`;
    }).join("");
    return opts ? `<optgroup label="${TIERS[t]}">${opts}</optgroup>` : "";
  }).join("");
  const firstOk = entries.findIndex(x => !x.e.blocking && !x.e.reasons.length);
  const slotRows = [1, 2, 3].map(t => `<tr><th>${TIERS[t]}</th><td>${esc(slots[t]?.nom ?? "—")}</td></tr>`).join("");
  const previews = entries.map(x => x.preview + (x.e.note ? ` (condition : ${x.e.note})` : ""));

  const res = await DialogV2().wait({
    window: { title: `Classe et promotion : ${actor.name}` },
    position: { width: 520 },
    content: `
      <p>Niveau ${n(props.niveau, 1)}. Promotion vers une classe avancée dès le niveau ${PROMOTION[2].niveau} (${PROMOTION[2].objet}), vers une classe d'élite dès le niveau ${PROMOTION[3].niveau} (${PROMOTION[3].objet}).</p>
      <table class="fe-class-slots">${slotRows}</table>
      <div class="form-group"><label>Nouvelle classe</label><select name="cls">${groups}</select></div>
      <p class="fe-class-preview hint"></p>
      ${game.user.isGM ? `<div class="form-group"><label><input type="checkbox" name="force"> Ignorer les conditions (MJ)</label></div>
      <div class="form-group"><label><input type="checkbox" name="noconsume"> Ne pas consommer d'objet</label></div>` : ""}`,
    render: (event, dialog) => {
      const root = dialog.element ?? event?.target?.element;
      const sel = root?.querySelector("select[name=cls]");
      const out = root?.querySelector(".fe-class-preview");
      if (!sel || !out) return;
      if (firstOk >= 0) sel.value = String(firstOk);
      const show = () => { out.textContent = previews[Number(sel.value)] ?? ""; };
      sel.addEventListener("change", show);
      show();
    },
    buttons: [{
      action: "ok", label: "Appliquer", default: true,
      callback: (e, b) => ({ idx: Number(b.form.elements.cls.value), force: !!b.form.elements.force?.checked, noconsume: !!b.form.elements.noconsume?.checked })
    }, { action: "cancel", label: "Annuler" }],
    rejectClose: false
  }).catch(() => null);
  if (!res || res === "cancel") return;
  const entry = entries[res.idx];
  if (!entry || entry.e.blocking) return;
  if (entry.e.reasons.length && !res.force) {
    return ui.notifications.warn(`${entry.cls.nom} : ${entry.e.reasons.join(", ")}.${game.user.isGM ? " Coche « Ignorer les conditions » pour passer outre." : " Demande au MJ."}`);
  }
  await applyClassChange(actor, entry.item, { mode: entry.e.mode, consume: !res.noconsume });
  actor.sheet?.render(false);
}

/* ------------------------------------------------------------------ */
/*  Glisser-déposer d'un objet Classe sur une unité                    */
/* ------------------------------------------------------------------ */

export function registerClassHooks() {
  Hooks.on("createItem", async (item, options, userId) => {
    if (userId !== game.user.id || options?.feSkipClass) return;
    const actor = item.parent;
    if (!(actor instanceof Actor) || !isUnitSheet(actor)) return;
    if (itemCategory(item) !== "classe") return;
    const slots = classSlots(actor.items, propsOf(actor), { exclude: item.id });
    const elig = classEligibility(readClass(item), slots, propsOf(actor));
    if (elig.blocking) {
      ui.notifications.warn(`${item.name} : ${elig.reasons.join(", ")}.`);
      return actor.deleteEmbeddedDocuments("Item", [item.id]);
    }
    if (elig.reasons.length) ui.notifications.info(`${item.name} appliquée par glisser-déposer, sans vérifier : ${elig.reasons.join(", ")}. La macro « FE – Classe et promotion » vérifie les conditions.`);
    await applyClassChange(actor, item, { mode: elig.mode, existingItemId: item.id, consume: false });
  });
}
