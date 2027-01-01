/**
 * FE Tactique – montée de niveau (dés de stat, du d10 au d4), fin de phase, nouvelle unité.
 */
import { reducedCost } from "./camp-rules.js";
import { playSound } from "./sounds.js";
import { MODULE_ID, TRAITS, SUPPORT_LINES, STATS, STAT_LABELS, MAX_LEVEL, TEMPLATE_IDS, TERRAINS, WEAPON_TYPES, WEAPON_RANK_COST, TRAIT_RULES, START_RANK, nextWeaponRank, rankBlock, traitSaleFee, masteryReference, CRAN_COST, isUnitActor, LORD_BONUS, propsOf, propPath, isUnitSheet, changedProps, isSystemMode, STATUS, POISON } from "./config.js";
import { readUnit, effectiveStats, readTrait, traitPrice, traitPriceForUnit, hasTrait, bestSupportRank, supportRankIndex } from "./engine.js";
import { STEP_CRANS, DIE_GAIN, nextSize, readPool, poolProps, improvePool, poolText, poolFormula, rollFaces, isHit } from "./dice.js";
import { resolvePath, lineClass } from "./class-line.js";
import { terrainUnderToken } from "./terrain.js";
import { applyOperations } from "./socket.js";
import { advanceBattle } from "./battle-hud.js";
import { phaseTraits } from "./traits.js";
import { isCarried } from "./transport.js";
import { decayAll } from "./degressif.js";
import { levelAnimData, broadcastLevelAnim, frameOf, portraitImg } from "./levelup-anim.js";

const esc = (s) => foundry.utils.escapeHTML ? foundry.utils.escapeHTML(String(s ?? "")) : String(s ?? "");
const DialogV2 = () => foundry.applications.api.DialogV2;

function targetActors() {
  const fromTokens = canvas?.tokens?.controlled?.map(t => t.actor).filter(Boolean) ?? [];
  if (fromTokens.length) return fromTokens;
  return game.user.character ? [game.user.character] : [];
}

/**
 * Pure : calcule une montée de niveau à partir des résultats de dés.
 * dice : { pv: [{ v, s }], for: [...], ... } (v : résultat, s : taille du dé) ; level : niveau avant la montée.
 */
export function computeLevelUp(level, dice) {
  const gains = {};
  let hits = 0;
  for (const s of STATS) {
    const n = (dice[s] ?? []).filter(isHit).length;
    hits += n;
    gains[s] = n * DIE_GAIN;
  }
  const newLevel = level + 1;
  const pm = Math.max(0, masteryReference(level) - hits);
  const milestone = newLevel % 5 === 0 ? 5 : 0;
  return { newLevel, gains, hits, pmMalchance: pm, pmPalier: milestone, pm: pm + milestone };
}

/** Lance toutes les réserves ({ stat: tailles }) : { dice: { stat: [{ v, s }] }, rolls }. */
async function rollPools(pools) {
  const rolls = [], dice = {};
  for (const s of STATS) {
    dice[s] = [];
    if (!pools[s].length) continue;
    const r = await new Roll(poolFormula(pools[s])).evaluate();
    rolls.push(r);
    dice[s] = rollFaces(r, pools[s]);
  }
  return { dice, rolls };
}

export async function levelUp(actor) {
  actor ??= targetActors()[0];
  if (!isUnitActor(actor)) return ui.notifications.warn("Sélectionne une unité FE.");
  const p = propsOf(actor);
  const level = Number(p.niveau ?? 1);
  if (level >= MAX_LEVEL) return ui.notifications.warn(`${actor.name} est déjà au niveau maximum (${MAX_LEVEL}).`);

  const pools = Object.fromEntries(STATS.map(s => [s, readPool(p, s)]));
  let drawn = await rollPools(pools);
  // Aucun dé réussi : relance unique et discrète. Le premier tirage n'apparaît nulle part (ni animation, ni message, ni dés 3D).
  if (!Object.values(drawn.dice).flat().some(isHit)) drawn = await rollPools(pools);
  const { dice, rolls } = drawn;
  const res = computeLevelUp(level, dice);
  const unit = readUnit(actor);
  const frame = frameOf(actor);
  const anim = levelAnimData({ name: actor.name, className: unit.className, level, before: unit.base, res, dice, img: portraitImg(actor, frame), frame });
  const upd = { niveau: res.newLevel, exp: Math.max(0, Number(p.exp ?? 0) - 100), pm: Number(p.pm ?? 0) + res.pm };
  for (const s of STATS) if (res.gains[s]) upd[`niv_${s}`] = Number(p[`niv_${s}`] ?? 0) + res.gains[s];
  if (res.gains.pv) upd.pv = Number(p.pv ?? 0) + res.gains.pv;
  const data = Object.fromEntries(Object.entries(upd).map(([k, v]) => [propPath(k), v]));
  await applyOperations([{ op: "update", uuid: actor.uuid, data }]);
  // L'animation joue le jingle sur chaque poste ; sans animation, le jingle est diffusé seul.
  if (!broadcastLevelAnim(anim)) playSound("niveau");

  const rows = STATS.map(s => `<tr><th>${STAT_LABELS[s]}</th><td>${facesHTML(dice[s]) || "<i>aucun dé</i>"}</td><td>${res.gains[s] ? `<b>+${res.gains[s]}</b>` : "—"}</td></tr>`).join("");
  const content = `
  <div class="fe-chat fe-levelup">
    <h3>${esc(actor.name)} passe niveau ${res.newLevel} !</h3>
    <table class="fe-log">${rows}</table>
    <p>Dés réussis : ${res.hits} (un dé réussit sur sa plus haute face et donne +1).</p>
    <p>Points de maîtrise : +${res.pmMalchance} (référence ${masteryReference(level)})${res.pmPalier ? ` +${res.pmPalier} (palier du niveau ${res.newLevel})` : ""} = <b>+${res.pm} PM</b>.</p>
    <p class="fe-sub">Emplacements de traits à ce niveau : ${4 + 2 * Math.min(4, Math.floor(res.newLevel / 10))}.</p>
  </div>`;
  return ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor }), content, rolls, flags: { [MODULE_ID]: { levelUp: true } } });
}

/** Résultats de dés pour un message : la taille en petit, les dés réussis en doré. */
export const facesHTML = (faces) => faces.map(d => `<span class="fe-die ${isHit(d) ? "six" : ""}" data-tooltip="d${d.s}">${d.v}<sub>d${d.s}</sub></span>`).join("");

/** Prix en PM pour réduire un dé de cette taille (1, 2 ou 3 crans). */
export function dieStepCost(size) {
  let cran = CRAN_COST;
  try { const v = game.settings.get(MODULE_ID, "cranCost"); if (v !== undefined && v !== null && Number.isFinite(Number(v))) cran = Number(v); } catch (e) { /* réglage absent */ }
  return STEP_CRANS[size] * cran;
}

/** Réduire un dé de stat d'une taille avec des PM : d10→d8 2 PM, d8→d6 4 PM, d6→d4 6 PM. */
export async function buyDie(actor) {
  actor ??= targetActors()[0];
  if (!isUnitActor(actor)) return ui.notifications.warn("Sélectionne une unité FE.");
  const p = propsOf(actor);
  const pm = Number(p.pm ?? 0);
  const options = STATS.flatMap(s => {
    const pool = readPool(p, s);
    return [...new Set(pool)].filter(nextSize).map(size => {
      const cost = dieStepCost(size);
      return `<option value="${s}:${size}" ${cost > pm ? "disabled" : ""}>${STAT_LABELS[s]} (${poolText(pool)}) : d${size} → d${nextSize(size)}, ${cost} PM</option>`;
    });
  }).join("");
  const choice = await DialogV2().wait({
    window: { title: `Améliorer un dé – ${actor.name}` },
    content: `<p>PM disponibles : <b>${pm}</b>. Un dé plus petit réussit plus souvent : 1 chance sur sa taille.</p><select name="die">${options}</select>`,
    buttons: [{ action: "ok", label: "Améliorer", default: true, callback: (e, b) => b.form.elements.die.value }, { action: "cancel", label: "Annuler" }],
    rejectClose: false
  }).catch(() => null);
  if (!choice || choice === "cancel") return;
  const [stat, text] = choice.split(":"), size = Number(text), cost = dieStepCost(size);
  // La fiche est relue : elle a pu changer pendant que la fenêtre était ouverte.
  const now = propsOf(actor), pool = readPool(now, stat);
  if (!pool.includes(size)) return ui.notifications.warn("Ce dé a changé entre-temps : recommence.");
  if (Number(now.pm ?? 0) < cost) return ui.notifications.warn("Pas assez de PM.");
  await actor.update({
    ...Object.fromEntries(Object.entries(poolProps(stat, improvePool(pool, size))).map(([k, v]) => [propPath(k), v])),
    [propPath("pm")]: Number(now.pm) - cost,
    [`flags.${MODULE_ID}.cransBought`]: Number(actor.getFlag(MODULE_ID, "cransBought") ?? 0) + STEP_CRANS[size]
  });
  ui.notifications.info(`${actor.name} : un d${size} de ${STAT_LABELS[stat]} devient un d${nextSize(size)}.`);
}

/** Prochain rang et prix, réductions d'entraînement (interlude) et des Disciplines comprises ; block : pourquoi il ne s'achète pas. */
function rankPrice(actor, unit, type) {
  const { next, cost } = nextWeaponRank(unit.ranks[type]);
  const trained = reducedCost(cost, next, actor.getFlag?.(MODULE_ID, "reducRangs")?.[type]);
  const block = rankBlock(type, next, { tier: Math.max(1, ...unit.classList.map(c => c.palier)), ranks: unit.ranks, bought: actor.getFlag?.(MODULE_ID, "rangsChapitre") ?? [] });
  return { next, cost: disciplineCost(trained, next, type, (n) => hasTrait(unit, n)), block };
}

/** Pur : Discipline martiale (armes physiques) et Discipline magique (tomes, sceptre) : −2 PM, jamais sous 1 ni pour le rang S. */
export function disciplineCost(cost, next, type, has) {
  if (cost === null || cost === undefined || next === "S") return cost;
  const magic = type === "sceptre" || !!WEAPON_TYPES[type]?.magic;
  return has(magic ? "Discipline magique" : "Discipline martiale") ? Math.max(1, cost - TRAIT_RULES.discipline.reduction) : cost;
}

/**
 * Acheter un rang d'arme avec des PM (0.20.0) : C 4 PM, B 6 PM, A 8 PM, S 10 PM, dans les types d'arme des classes de l'unité et dans l'ordre.
 * Conditions : palier de classe, un rang par chapitre et par arme, une seule arme au rang S. Le MJ peut passer outre.
 */
export async function buyWeaponRank(actor) {
  actor ??= targetActors()[0];
  if (!isUnitActor(actor)) return ui.notifications.warn("Sélectionne une unité FE.");
  const p = propsOf(actor);
  const unit = readUnit(actor);
  const types = [...new Set(unit.classList.flatMap(c => c.armes ?? []))].filter(t => WEAPON_TYPES[t]);
  if (!types.length) return ui.notifications.warn(`${actor.name} n'a pas de type d'arme de classe.`);
  const pm = Number(p.pm ?? 0);
  const gm = !!game.user.isGM;
  const options = types.map(t => {
    const { next, cost, block } = rankPrice(actor, unit, t);
    const ok = next && cost !== null && (!block || gm);
    return `<option value="${t}" ${ok ? "" : "disabled"}>${WEAPON_TYPES[t].label} : ${unit.ranks[t]}${next ? ` → ${next} (${cost} PM)` : ""}${block ? ` – ${block}` : ""}</option>`;
  }).join("");
  const C = WEAPON_RANK_COST;
  const type = await DialogV2().wait({
    window: { title: `Acheter un rang d'arme – ${actor.name}` },
    content: `<p>PM disponibles : ${pm}. Rang C : ${C.C} PM (classe de base), B : ${C.B} PM et A : ${C.A} PM (classe avancée), S : ${C.S} PM (classe d'élite, une seule arme). Un rang par chapitre et par arme. Les réductions sont comptées, sauf pour le rang S.${gm ? " Le MJ peut passer outre les conditions." : ""}</p><select name="type">${options}</select>`,
    buttons: [{ action: "ok", label: "Acheter", default: true, callback: (e, b) => b.form.elements.type.value }, { action: "cancel", label: "Annuler" }],
    rejectClose: false
  }).catch(() => null);
  if (!type || type === "cancel") return;
  const { next, cost, block } = rankPrice(actor, unit, type);
  if (!next || cost === null || (block && !gm)) return;
  if (pm < cost) return ui.notifications.warn(`Pas assez de PM (${cost} PM pour le rang ${next}).`);
  const bought = new Set(actor.getFlag?.(MODULE_ID, "rangsChapitre") ?? []);
  await actor.update({ [propPath(`rang_${type}`)]: next, [propPath("pm")]: pm - cost, [`flags.${MODULE_ID}.rangsChapitre`]: [...bought.add(type)] });
  ui.notifications.info(`${actor.name} : rang ${next} en ${WEAPON_TYPES[type].label} (−${cost} PM).`);
}

/* ------------------------------------------------------------------ */
/*  Vente d'un trait (0.20.0)                                          */
/* ------------------------------------------------------------------ */

/**
 * Pur : ce que rend la vente d'un trait : { value, fee, refund }, ou null pour un trait gratuit.
 * trait : { nom, prix, remplace } (prix pour cette unité) ; paid : PM réellement payés ; free : trait par défaut d'une de ses classes.
 * La valeur compte les traits remplacés (Enlèvement vaut 8 PM, Serres compris), et jamais moins que ce qui a été payé.
 */
export function traitSale(trait, { paid = 0, free = false, lookup = () => null } = {}) {
  if (!paid && (free || !Number(trait.prix))) return null;
  let value = Number(trait.prix) || 0;
  const seen = new Set();
  for (let t = lookup(trait.remplace); t && !seen.has(t.nom); t = lookup(t.remplace)) { seen.add(t.nom); value += Number(t.prix) || 0; }
  value = Math.max(value, Number(paid) || 0);
  const fee = traitSaleFee(value);
  return { value, fee, refund: value - fee };
}

/** Vendre un trait pendant un interlude (joueur), ou à tout moment (MJ). Le trait se rachète à son prix normal. */
export async function sellTrait(item) {
  const actor = item?.parent;
  if (!actor || !isUnitSheet(actor)) return;
  const { sceneType } = await import("./scene-type.js");
  if (!game.user.isGM && sceneType(game.scenes?.active ?? canvas?.scene) !== "interlude") return ui.notifications.warn("Un trait se vend pendant un interlude.");
  const unit = readUnit(actor);
  const t = readTrait(item);
  const free = unit.classList.some(c => String(c.traitDefaut ?? "").split(/[,;]+/).some(n => n.trim().toLowerCase() === item.name.trim().toLowerCase()));
  const sale = traitSale({ nom: item.name, prix: traitPriceForUnit(t, unit), remplace: t.remplace }, { paid: Number(item.getFlag?.(MODULE_ID, "paid") ?? 0), free, lookup: (n) => (n ? traitLookup(actor)(n) : null) });
  if (!sale) return ui.notifications.warn(`${item.name} est un trait gratuit : il ne se vend pas.`);
  const ok = await DialogV2().confirm({
    window: { title: `Vendre ${item.name}` },
    content: `<p><b>${esc(item.name)}</b> vaut ${sale.value} PM. La vente coûte ${sale.fee} PM : ${esc(actor.name)} récupère <b>${sale.refund} PM</b>. Le racheter coûtera son prix normal.</p>`,
    rejectClose: false
  }).catch(() => false);
  if (!ok) return;
  await item.delete({ feNoCost: true });
  await actor.update({ [propPath("pm")]: Number(propsOf(actor)?.pm ?? 0) + sale.refund });
  ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor }), content: `<div class="fe-chat"><p>${esc(actor.name)} vend le trait ${esc(item.name)} : +${sale.refund} PM (valeur ${sale.value}, coût ${sale.fee}).</p></div>` });
}

/* ------------------------------------------------------------------ */
/*  Changement de phase                                                */
/* ------------------------------------------------------------------ */

function tokenCamp(t) {
  const d = t.document.disposition;
  return d === CONST.TOKEN_DISPOSITIONS.FRIENDLY ? "joueurs" : (d === CONST.TOKEN_DISPOSITIONS.HOSTILE ? "ennemis" : "neutres");
}

/**
 * Fin de la phase d'un camp : fait expirer les effets temporaires de ce camp,
 * puis début de la phase de l'autre camp : soin des forts et trônes (10 % des PV max).
 */
export async function endPhase(endingCamp) {
  if (!game.user.isGM) return ui.notifications.warn("Seul le MJ change de phase.");
  if (!endingCamp) {
    endingCamp = await DialogV2().wait({
      window: { title: "Fin de phase" },
      content: "<p>Quel camp termine sa phase ?</p>",
      buttons: [{ action: "joueurs", label: "Joueurs", default: true }, { action: "ennemis", label: "Ennemis" }],
      rejectClose: false
    }).catch(() => null);
  }
  if (!["joueurs", "ennemis"].includes(endingCamp)) return;
  const starting = endingCamp === "joueurs" ? "ennemis" : "joueurs";
  const lines = [];
  const seen = new Set();
  for (const t of canvas.tokens.placeables) {
    const actor = t.actor;
    if (!isUnitActor(actor) || seen.has(actor.uuid)) continue;
    seen.add(actor.uuid);
    // Effets temporaires
    for (const e of actor.effects) {
      const fl = e.flags?.[MODULE_ID];
      if (!fl?.expireCamp || fl.expireCamp !== endingCamp) continue;
      const left = Number(fl.phasesLeft ?? 1) - 1;
      if (left <= 0) { await e.delete(); lines.push(`${esc(actor.name)} : ${esc(e.name)} prend fin.`); }
      else await e.setFlag(MODULE_ID, "phasesLeft", left);
    }
    // Bonus et malus dégressifs (0.20.0) : un cran vers 0 au début de chaque phase de l'unité
    if ((tokenCamp(t) === "ennemis" ? "ennemis" : "joueurs") === starting) await decayAll(actor);
    // Poison (0.7.0) : −POISON.degats PV au début de chaque phase de l'unité empoisonnée, jamais sous 1 PV
    const phaseOf = tokenCamp(t) === "ennemis" ? "ennemis" : "joueurs";
    if (phaseOf === starting && actor.effects.some(e => !e.disabled && e.statuses?.has?.(STATUS.poison.id))) {
      const unit = readUnit(actor);
      const loss = Math.min(POISON.degats, unit.hp - 1);
      if (unit.hp > 0 && loss > 0) {
        await actor.update({ [propPath("pv")]: unit.hp - loss });
        lines.push(`${esc(actor.name)} perd ${loss} PV (poison).`);
      }
    }
    // Soin des forts au début de la phase du camp
    if (tokenCamp(t) === starting && !isCarried(t) && game.settings.get(MODULE_ID, "fortHeal")) {
      const terrain = TERRAINS[terrainUnderToken(t)];
      if (terrain?.soin) {
        const unit = readUnit(actor);
        const max = effectiveStats(unit).pvMax;
        if (unit.hp > 0 && unit.hp < max && !unit.noHeal) {
          const heal = Math.max(1, Math.floor(max * terrain.soin));
          const hp = Math.min(max, unit.hp + heal);
          await actor.update({ [propPath("pv")]: hp });
          lines.push(`${esc(actor.name)} récupère ${hp - unit.hp} PV (${terrain.label}).`);
        }
      }
    }
  }
  // Traits de fin et de début de phase (révision du 18/12/2026)
  await phaseTraits(endingCamp, lines);
  await advanceBattle(endingCamp);
  ChatMessage.create({
    content: `<div class="fe-chat"><h3>Phase des ${starting}</h3>${lines.length ? `<ul>${lines.map(l => `<li>${l}</li>`).join("")}</ul>` : "<p>Rien à signaler.</p>"}</div>`
  });
}

/* ------------------------------------------------------------------ */
/*  Stats d'une nouvelle unité (fenêtre : gen-window.js)               */
/* ------------------------------------------------------------------ */

/** parcours : classes précédentes d'une classe avancée ou d'élite (« Soldat › Chevalier ») ; sans lui, le parcours conseillé. */
export function unitPropsFromClass(className, overrides = {}, parcours = "") {
  const c = lineClass(resolvePath(className, parcours));
  const props = {
    classe: className, niveau: 1, exp: 0, pm: 5, role: "secondaire", palier: String(c.palier), tags: "",
    base_pv: 20, base_for: 5, base_mag: 5, base_def: 5, base_res: 5, base_tech: 5, base_vit: 5, base_mvt: c.mvt,
    pv: c.pv, blessures: 0, jet_bouclier: 0, jet_aile: 0, jet_esprit: 0, jet_fureur: 0,
    bon_prec: 0, bon_esq: 0, bon_crit: 0, bon_atq: 0, bon_def: 0
  };
  for (const s of STATS) props[`niv_${s}`] = 0;
  for (const s of STATS) Object.assign(props, poolProps(s, [10]));
  for (const d of c.des) props[`des_${d}`] += 1;
  for (const t of Object.keys(WEAPON_TYPES)) props[`rang_${t}`] = START_RANK;
  // totals : stats totales voulues. L'écart avec la classe va dans les points libres (niveau 1) ou les gains de niveau.
  const { totals, ...rest } = overrides;
  const out = { ...props, ...rest };
  if (totals) {
    const lvl = Number(out.niveau ?? 1);
    for (const st of STATS) {
      if (totals[st] === undefined) continue;
      const diff = totals[st] - c[st];
      if (lvl <= 1) out[`base_${st}`] = (st === "pv" ? 20 : 5) + diff;
      else out[`niv_${st}`] = diff;
    }
    if (totals.pv !== undefined && rest.pv === undefined) out.pv = totals.pv;
  }
  // Personnage principal : PV de départ en plus (ajoutés au maximum par le moteur)
  if (out.role === "principal" && rest.pv === undefined) out.pv = Number(out.pv) + LORD_BONUS.pv;
  return out;
}

/** Recherche d'un trait par nom pour le calcul des surcoûts : catalogue du système, objets du monde, puis fiche. */
function traitLookup(actor) {
  return (name) => {
    const n = String(name ?? "").trim().toLowerCase();
    const c = TRAITS.find(x => x.nom.toLowerCase() === n);
    if (c) return { nom: c.nom, prix: c.prix, requis: c.requis ?? "", remplace: c.remplace ?? "" };
    const it = [...(game.items ?? []), ...(actor?.items ?? [])].find(i => i.name.trim().toLowerCase() === n && propsOf(i)?.type_trait !== undefined);
    return it ? { nom: it.name, ...readTrait(it) } : null;
  };
}

export function registerDefaultHooks() {
  // Changement de type d'unité sur la fiche : camp et couleur d'anneau suivent.
  Hooks.on("updateActor", async (actor, change, options, userId) => {
    if (userId !== game.user.id || options?.feLook) return;
    const role = changedProps(change)?.role;
    if (!role || !isUnitSheet(actor)) return;
    const { applyTokenLook } = await import("./setup.js");
    await applyTokenLook(actor);
    await syncLordHp(actor);
  });
  // Un trait ne se débloque qu'une fois.
  Hooks.on("preCreateItem", (item, data, options, userId) => {
    const actor = item.parent;
    if (!actor || !isUnitSheet(actor)) return;
    const p = propsOf(item) ?? {};
    if (p.type_trait === undefined) return;
    if (actor.items.some(i => i.name === item.name && propsOf(i)?.type_trait !== undefined)) {
      if (userId === game.user.id) ui.notifications.warn(`${actor.name} a déjà le trait ${item.name}.`);
      return false;
    }
    // Soutien requis (ex. Amitié : un soutien de rang A) : bloqué pour un joueur, simple avertissement pour le MJ.
    const need = String(p.requis_soutien ?? "");
    if (["C", "B", "A", "S"].includes(need) && !options?.feSkipClass) {
      const best = bestSupportRank(readUnit(actor));
      if (supportRankIndex(best) < supportRankIndex(need)) {
        if (userId === game.user.id) ui.notifications.warn(`${item.name} demande un soutien de rang ${need} ou plus (${actor.name} : ${best || "aucun"}).`);
        if (!game.users.get(userId)?.isGM) return false;
      }
    }
  });
  // Profil de soutien verrouillé : seul le MJ le modifie.
  Hooks.on("preUpdateActor", (actor, change, options, userId) => {
    if (!isUnitSheet(actor) || game.users.get(userId)?.isGM || !actor.getFlag?.(MODULE_ID, "supportProfileLocked")) return;
    const ch = changedProps(change) ?? {};
    if (Object.keys(SUPPORT_LINES).some(k => `sout_${k}` in ch)) {
      if (userId === game.user.id) ui.notifications.warn("Profil de soutien validé : seul le MJ peut le modifier.");
      return false;
    }
  });
  // Trait ajouté à une unité : son prix en PM est déduit (réglage « traitCost »).
  Hooks.on("createItem", async (item, options, userId) => {
    if (userId !== game.user.id || options?.feSkipClass || options?.feNoCost) return;
    const actor = item.parent;
    if (!(actor instanceof Actor) || !isUnitSheet(actor)) return;
    const { itemCategory } = await import("./engine.js");
    if (itemCategory(item) !== "trait") return;
    const t = readTrait(item);
    // Prix de la classe de l'unité s'il diffère (Vision nocturne : 2 PM pour le Voleur, Canto : défaut pour les classes montées)
    const { traitPriceForUnit } = await import("./engine.js");
    t.prix = traitPriceForUnit(t, readUnit(actor));
    const owned = actor.items.filter(i => i.id !== item.id && itemCategory(i) === "trait").map(i => i.name);
    const { total: price, detail } = traitPrice(t, owned, traitLookup(actor));
    // « Remplace » : le trait remplacé quitte la fiche, sans remboursement ; le nouveau reprend son emplacement.
    const replaced = t.remplace ? actor.items.find(i => i.id !== item.id && itemCategory(i) === "trait" && i.name.trim().toLowerCase() === t.remplace.toLowerCase()) : null;
    if (replaced) {
      const wasEquipped = readTrait(replaced).equipped;
      await replaced.delete({ feNoCost: true });
      if (wasEquipped && !t.equipped) await item.update({ [propPath("equipe")]: true });
    }
    if (!game.settings.get(MODULE_ID, "traitCost") || !price) return;
    await item.setFlag(MODULE_ID, "paid", price);
    const pm = Number(propsOf(actor)?.pm ?? 0);
    await actor.update({ [propPath("pm")]: pm - price });
    const why = detail.length ? ` (${detail.join(", ")})` : "";
    if (pm < price) ui.notifications.warn(`${actor.name} : ${item.name} coûte ${price} PM${why}, il n'en avait que ${pm}. PM négatifs : retire le trait ou corrige les PM.`);
    else ui.notifications.info(`${actor.name} débloque ${item.name} : −${price} PM${why} (reste ${pm - price}).${replaced ? ` ${replaced.name} est remplacé.` : ""}`);
  });
  // Un joueur ne supprime pas un trait payé (remboursement complet réservé au MJ) : il le vend pendant un interlude.
  Hooks.on("preDeleteItem", (item, options, userId) => {
    if (options?.feNoCost || !(item.parent instanceof Actor) || !isUnitSheet(item.parent) || propsOf(item)?.type_trait === undefined) return;
    if (game.users.get(userId)?.isGM || !Number(item.getFlag?.(MODULE_ID, "paid") ?? 0)) return;
    if (userId === game.user.id) ui.notifications.warn(`${item.name} a été acheté : vends-le pendant un interlude (bouton de la fiche), ou demande au MJ de le retirer.`);
    return false;
  });
  Hooks.on("deleteItem", async (item, options, userId) => {
    if (userId !== game.user.id || options?.feNoCost) return;
    const actor = item.parent;
    if (!(actor instanceof Actor) || !isUnitSheet(actor) || !game.settings.get(MODULE_ID, "traitCost")) return;
    const { itemCategory } = await import("./engine.js");
    if (itemCategory(item) !== "trait") return;
    // Rembourse ce qui a été payé (surcoûts compris), sinon le prix du trait.
    const price = Number(item.getFlag?.(MODULE_ID, "paid") ?? propsOf(item)?.prix_pm ?? 0);
    if (!price) return;
    await actor.update({ [propPath("pm")]: Number(propsOf(actor)?.pm ?? 0) + price });
    ui.notifications.info(`${actor.name} : ${item.name} retiré, +${price} PM remboursés.`);
  });
  // Jeton d'une unité posé sans réglage de barre (fiche créée à la main) : barre de PV au survol pour tous.
  Hooks.on("preCreateToken", (doc, data, options, userId) => {
    if (userId !== game.user.id || !isUnitSheet(doc.actor)) return;
    const M = CONST.TOKEN_DISPLAY_MODES;
    if (doc.displayBars !== M.NONE) return;
    const upd = { displayBars: M.HOVER };
    if (!doc.bar1?.attribute) upd["bar1.attribute"] = isSystemMode() ? "barre_pv" : "attributeBar.pv";
    doc.updateSource(upd);
  });
  Hooks.on("createActor", async (actor, options, userId) => {
    if (userId !== game.user.id || !isUnitActor(actor)) return;
    if (!actor.getFlag(MODULE_ID, "statModel")) await actor.setFlag(MODULE_ID, "statModel", 2);
    if (!options?.feNoDefaults) ensureDefaults(actor); // createUnit : ses objets Classe arrivent après
  });
  for (const h of ["renderActorSheet", "renderActorSheetV2"]) Hooks.on(h, (app) => {
    const actor = app.actor ?? app.document;
    if (actor?.isOwner) ensureDefaults(actor);
  });
}

/* ------------------------------------------------------------------ */
/*  Valeurs par défaut manquantes                                      */
/* ------------------------------------------------------------------ */
export const UNIT_DEFAULTS = {
  niveau: 1, exp: 0, pm: 5, pv: 20, blessures: 0, role: "secondaire", palier: "1",
  jet_bouclier: 0, jet_aile: 0, jet_esprit: 0, jet_fureur: 0,
  bon_prec: 0, bon_esq: 0, bon_crit: 0, bon_atq: 0, bon_def: 0,
  base_pv: 20, base_for: 5, base_mag: 5, base_def: 5, base_res: 5, base_tech: 5, base_vit: 5, base_mvt: 4,
  niv_pv: 0, niv_for: 0, niv_mag: 0, niv_def: 0, niv_res: 0, niv_tech: 0, niv_vit: 0,
  ...Object.assign({}, ...STATS.map(s => poolProps(s, [10]))),
  ...Object.fromEntries(Object.keys(WEAPON_TYPES).map(t => [`rang_${t}`, START_RANK]))
};

/** Champs manquants ou vides d'une unité (null, "" ou absent). */
export function missingDefaults(props = {}) {
  const out = {};
  for (const [k, v] of Object.entries(UNIT_DEFAULTS)) {
    const cur = props?.[k];
    if (cur === undefined || cur === null || cur === "" || (typeof cur === "number" && Number.isNaN(cur))) out[k] = v;
  }
  return out;
}

const pending = new Set();
export async function ensureDefaults(actor) {
  if (!actor || !isUnitSheet(actor)) return;
  if (pending.has(actor.uuid)) return;
  const miss = missingDefaults(propsOf(actor));
  // PV actuels au-dessus du maximum (après un changement de classe ou une correction de stats)
  try {
    const max = effectiveStats(readUnit(actor)).pvMax;
    const pv = Number(propsOf(actor)?.pv);
    if (Number.isFinite(pv) && pv > max) miss.pv = max;
  } catch (e) { /* ignore */ }
  if (!Object.keys(miss).length) return;
  pending.add(actor.uuid);
  try {
    await actor.update(Object.fromEntries(Object.entries(miss).map(([k, v]) => [propPath(k), v])));
  } finally {
    pending.delete(actor.uuid);
  }
}

/**
 * PV du personnage principal : le maximum gagne LORD_BONUS.pv (moteur) ; les PV actuels suivent une seule fois
 * (drapeau lordHp). Une unité qui perd ce statut redescend au nouveau maximum (ensureDefaults).
 */
export async function syncLordHp(actor) {
  if (!actor || !isUnitSheet(actor)) return;
  const lord = propsOf(actor)?.role === "principal";
  const has = !!actor.getFlag(MODULE_ID, "lordHp");
  if (lord && !has) {
    await actor.update({ [propPath("pv")]: Number(propsOf(actor)?.pv ?? 0) + LORD_BONUS.pv, [`flags.${MODULE_ID}.lordHp`]: true });
  } else if (!lord && has) {
    await actor.unsetFlag(MODULE_ID, "lordHp");
    await ensureDefaults(actor);
  }
}
