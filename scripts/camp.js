/**
 * FE Tactique – carte d'interlude : lieux du camp, panneau d'action et barre des unités.
 * Chaque morceau est une « Zone FE » posée sur une Tile (voir battle-hud.js), ou affiché dans la fenêtre flottante.
 * Le programme de l'équipe est enregistré sur la scène (flag « camp ») ; le choix en cours est propre à chaque joueur.
 * Les règles et les calculs sont dans camp-rules.js.
 */
import { MODULE_ID, MODULE_PATH, WEAPON_TYPES, propsOf, propPath, unitPortrait } from "./config.js";
import { readUnit, effectiveStats } from "./engine.js";
import { applyOperations } from "./socket.js";
import { armyActors, CAMP_BONUS_FLAG } from "./experience.js";
import { supportGainOps } from "./supports.js";
import { findConvoy } from "./convoi.js";
import { refresh } from "./unit-panel.js";
import { sceneType } from "./scene-type.js";
import * as R from "./camp-rules.js";

const esc = (v) => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const DialogV2 = () => foundry.applications.api.DialogV2;
const signed = (n) => `${n < 0 ? "−" : "+"}${Math.abs(n)}`;
const gold = (n) => `${Number(n) || 0} or`;

/** Zones de camp, proposées dans la configuration d'une Tile. */
export const CAMP_ZONES = {
  ...Object.fromEntries(Object.entries(R.CAMP_ACTIONS).map(([k, a]) => [`camp-${k}`, `Lieu : ${a.label}`])),
  "camp-panneau": "Panneau de l'action",
  "camp-unites": "Barre des unités"
};
/** Zones reprises dans la fenêtre flottante. */
export const CAMP_FLOAT_ZONES = ["camp-panneau", "camp-unites"];
export const isPlaceZone = (zone) => zone?.startsWith("camp-") && !CAMP_FLOAT_ZONES.includes(zone);

/* ------------------------------------------------------------------ */
/*  Lecture                                                            */
/* ------------------------------------------------------------------ */

/** Programme et propositions d'une scène, avec les valeurs par défaut. */
export function campState(scene) {
  const f = scene?.flags?.[MODULE_ID]?.camp ?? {};
  const points = Math.max(1, Math.floor(Number(f.points)) || R.CAMP_POINTS);
  const list = Array.isArray(f.prog) ? f.prog : Object.values(f.prog ?? {});
  return { points, prog: list.filter(p => R.CAMP_ACTIONS[p?.act]), options: R.cleanOptions(f.options) };
}

export const motivationOf = (actor) => Math.max(0, Math.min(R.MOTIVATION_MAX, Number(propsOf(actor)?.motivation ?? R.MOTIVATION_MAX)));
const tastesOf = (actor) => R.tastesFromBio(propsOf(actor) ?? {});

export function stockItem(convoy, name) {
  const n = name.toLowerCase();
  return convoy?.items?.find(i => i.type === "objet" && i.name.trim().toLowerCase() === n) ?? null;
}
const stockOf = (convoy) => (name) => Number(propsOf(stockItem(convoy, name))?.uses ?? 0);

/** Contexte des vérifications (or, motivation, réserves du convoi). */
function checkContext() {
  const convoy = findConvoy();
  return { gold: Number(propsOf(convoy)?.or ?? 0), stock: stockOf(convoy), mot: (id) => { const a = game.actors.get(id); return a ? motivationOf(a) : 0; } };
}

/** Libellé d'un choix. */
export function optionLabel(act, opt, options) {
  const o = R.optionsOf(act, options)[opt];
  if (o === undefined) return "";
  if (act === "entr") return o.types.map(t => WEAPON_TYPES[t].label).join(" et ");
  if (act === "fouille") return R.PLACES[o].label;
  if (act === "repas") return R.DISHES[o].label;
  if (act === "repos") return R.CARE[o].label;
  return "Étude à deux";
}

function optionSub(act, opt, options) {
  const o = R.optionsOf(act, options)[opt];
  if (act === "entr") { const l = R.LEVELS[o.niveau]; return `${l.label} · DD ${l.dd} · ${gold(l.prix)}`; }
  if (act === "fouille") return `${gold(R.PLACES[o].or)} de base`;
  if (act === "repas") return `${R.DISHES[o].aliment}, ${R.DISHES[o].condiment} · ${gold(R.MEAL_PRICE)}`;
  if (act === "repos") return `${R.CARE[o].prix ? gold(R.CARE[o].prix) : "Gratuit"} · jet ${signed(R.CARE[o].bonus)}`;
  return `DD ${R.STUDY.dd} · ${gold(R.STUDY.prix)}`;
}

/** Bonus d'une unité pour une action : { label, bonus }. */
function unitBonus(entry, u, options) {
  const actor = game.actors.get(u.id);
  if (!actor) return { label: "?", bonus: 0 };
  const unit = readUnit(actor), st = effectiveStats(unit);
  if (entry.act === "entr") { const c = R.CHAR_OF_TYPE[u.choix]; return { label: `${WEAPON_TYPES[u.choix]?.label ?? "?"} · ${c}`, bonus: R.charBonus(st, c) }; }
  if (entry.act === "fouille") return { label: u.choix, bonus: R.charBonus(st, u.choix) };
  if (entry.act === "repas") { const s = R.tasteScore(tastesOf(actor), R.DISHES[options.plats[entry.opt]]); return { label: s > 0 ? "Aime" : s < 0 ? "Déteste" : "Neutre", bonus: s }; }
  if (entry.act === "repos") return { label: unit.wounds > 0 ? "Vigueur" : "Sans blessure", bonus: R.charBonus(st, "Vigueur") + (R.CARE[options.soins[entry.opt]]?.bonus ?? 0) };
  return { label: "Sans bonus", bonus: 0 };
}

const pairDD = (entry, options) => entry.act === "entr" ? R.LEVELS[options.entr[entry.opt].niveau].dd : entry.act === "fouille" ? R.LEVELS[entry.niveau].dd : R.STUDY.dd;

/* ------------------------------------------------------------------ */
/*  Choix en cours (propre à chaque joueur)                            */
/* ------------------------------------------------------------------ */
const local = { act: "entr", opt: 0, niveau: "moyen", units: [] };

function defaultChoice(act, opt, id, options) {
  const actor = game.actors.get(id);
  if (!actor) return null;
  const unit = readUnit(actor);
  if (act === "entr") {
    const types = options.entr[opt]?.types ?? [];
    const mine = unit.classList?.flatMap(c => c.armes ?? []) ?? [];
    return types.find(t => mine.includes(t)) ?? types[0] ?? null;
  }
  return act === "fouille" ? R.bestCharacteristic(effectiveStats(unit)) : null;
}

/** Le choix en cours remis d'accord avec les propositions du MJ. */
function currentEntry(camp) {
  const list = R.optionsOf(local.act, camp.options);
  if (list[local.opt] === undefined || R.optionTaken(camp.prog, local.act, local.opt)) {
    const free = list.findIndex((_, i) => !R.optionTaken(camp.prog, local.act, i));
    local.opt = free >= 0 ? free : 0;
  }
  const A = R.CAMP_ACTIONS[local.act];
  const types = camp.options.entr[local.opt]?.types ?? [];
  local.units = local.units.filter(u => game.actors.get(u.id)).slice(0, A.seats).map(u => {
    const ok = local.act === "entr" ? types.includes(u.choix) : local.act === "fouille" ? R.CHARACTERISTICS.includes(u.choix) : true;
    return ok ? u : { ...u, choix: defaultChoice(local.act, local.opt, u.id, camp.options) };
  });
  return { act: local.act, opt: local.opt, niveau: local.niveau, units: local.units };
}

/* ------------------------------------------------------------------ */
/*  Affichage                                                          */
/* ------------------------------------------------------------------ */

/** Lieu posé sur la carte. L'image de la Tile reste visible : seule l'étiquette est dessinée. */
export function placeHTML(act, { on = false, count = 0, done = 0 } = {}) {
  const A = R.CAMP_ACTIONS[act];
  if (!A) return "";
  const left = count - done, nb = (n, mot) => (n ? `${n} ${mot}${n > 1 ? "s" : ""}` : "");
  const sub = [nb(left, "prévue"), nb(done, "faite")].filter(Boolean).join(", ");
  return `<button type="button" class="fe-camp-place${on ? " on" : ""}" data-camp-act="${act}" aria-pressed="${on}" title="${esc(A.text)}">
    <span class="fe-camp-tag"><i class="${A.icon}"></i> <b>${A.label}</b>${sub ? `<small>${sub}</small>` : ""}</span></button>`;
}

/** Lignes du tableau des chances : [{ d, p, t, s }]. */
export function outcomeRows(entry, options, { bonus = 0, levels = [], ranks = [] } = {}) {
  const pct = (x) => `${Math.round(x * 100)} %`;
  if (entry.act === "repas") {
    return ["5 à 6", "3 à 4", "1 à 2", "−1 à 0", "−2 ou moins"].map((p, i) => ({ d: i === 4 ? "Raté" : R.DEGREES[i], p, t: R.MEAL_MOTIVATION[i] ? `+${R.MEAL_MOTIVATION[i]} motivation` : "Rien", s: R.MEAL_SUPPORT[i] }));
  }
  if (entry.act === "repos") return [];
  const ch = R.pairChances(bonus, pairDD(entry, options));
  return ch.map((c, i) => {
    let t = "Rien";
    if (entry.act === "etude" && i < 4) t = `+${R.STUDY.exp[i]} EXP${R.STUDY.pm[i] ? `, +${R.STUDY.pm[i]} PM` : ""}`;
    if (entry.act === "fouille" && i < 4) {
      const g = R.searchGain({ place: options.lieux[entry.opt], difficulty: entry.niveau, degree: i });
      t = [`${gold(g.or)}`, g.tirages ? `${g.tirages} tirages` : "", g.find ? "une trouvaille" : ""].filter(Boolean).join(", ");
    }
    if (entry.act === "entr" && i < 4) {
      const gains = levels.map((level, k) => R.trainingGain({ level, difficulty: options.entr[entry.opt].niveau, degree: i, nextRank: ranks[k] }));
      const each = gains.map(g => [g.exp ? `+${g.exp} EXP` : "", g.pm ? `rang ${g.rank} −${g.pm} PM` : ""].filter(Boolean).join(", ") || "rien");
      t = !each.length ? "" : each.every(x => x === each[0]) ? each[0] : each.join(" / ");
    }
    return { d: R.DEGREES[i], p: pct(c), t, s: R.PAIR_SUPPORT[i] };
  });
}

function headHTML(camp, ctx, tabs) {
  const left = Math.max(0, camp.points - camp.prog.length);
  const pips = Array.from({ length: camp.points }, (_, i) => `<i class="${i < left ? "on" : ""}"></i>`).join("");
  return `<header class="fe-camp-head"><b class="fe-camp-h1">Le camp</b><span class="fe-camp-pips" title="Points d'action">${pips}</span><b>${left}/${camp.points}</b><span class="fe-camp-gold">${gold(ctx.gold)}</span>
      ${game.user.isGM ? `<button type="button" class="fe-camp-btn" data-camp-do="prepare" title="Propositions du MJ, nouvel intermède"><i class="fa-solid fa-gear"></i></button>` : ""}</header>
    ${tabs ? `<nav class="fe-camp-tabs">${Object.entries(R.CAMP_ACTIONS).map(([k, a]) => `<button type="button" class="fe-camp-btn${k === local.act ? " on" : ""}" data-camp-act="${k}"><i class="${a.icon}"></i> ${a.label}</button>`).join("")}</nav>` : ""}`;
}

function seatHTML(entry, i, camp) {
  const u = entry.units[i];
  if (!u) return `<div class="fe-camp-seat vide">Choisis une unité</div>`;
  const actor = game.actors.get(u.id), b = unitBonus(entry, u, camp.options);
  const swap = ["entr", "fouille"].includes(entry.act);
  return `<div class="fe-camp-seat"><button type="button" class="fe-camp-x" data-camp-unit="${esc(u.id)}" aria-label="Retirer ${esc(actor.name)}">✕</button>
    <img src="${esc(unitPortrait(actor))}" alt=""><b>${esc(actor.name)}${entry.act === "etude" ? "" : ` <em>${signed(b.bonus)}</em>`}</b>
    ${swap ? `<button type="button" class="fe-camp-btn" data-camp-swap="${esc(u.id)}" title="Changer">${esc(b.label)} <i class="fa-solid fa-rotate"></i></button>`
      : entry.act === "repas" && actor.isOwner ? `<button type="button" class="fe-camp-btn" data-camp-gouts="${esc(u.id)}">${esc(b.label)} <i class="fa-solid fa-pen"></i></button>` : `<small>${esc(b.label)}</small>`}</div>`;
}

function chancesHTML(entry, camp) {
  const A = R.CAMP_ACTIONS[entry.act];
  if (entry.units.length < A.seats) return "";
  const units = entry.units.map(u => readUnit(game.actors.get(u.id)));
  const bonus = entry.units.reduce((s, u) => s + unitBonus(entry, u, camp.options).bonus, 0);
  if (entry.act === "repos") {
    const dd = R.restDD(units[0].level);
    return `<div class="fe-camp-odds"><b>${units[0].wounds > 0 ? `1d20 ${signed(bonus)} contre DD ${dd} : ${Math.round(100 * R.restChance(bonus, dd))} % de guérir une blessure` : "Aucune blessure à soigner"}</b><span>+2 motivation dans tous les cas</span></div>`;
  }
  const rows = outcomeRows(entry, camp.options, { bonus, levels: units.map(u => u.level), ranks: units.map((u, i) => R.nextRankOf(u.ranks[entry.units[i].choix])) });
  const reached = entry.act === "repas" ? R.mealDegree(bonus) : -1;
  const title = entry.act === "repas" ? `Score du repas : ${signed(bonus)}` : `2d20 ${signed(bonus)} contre DD ${pairDD(entry, camp.options)}`;
  return `<div class="fe-camp-odds"><b>${title}</b><table>${rows.map((r, i) => `<tr class="d${i}${i === reached ? " on" : ""}"><th>${r.d}</th><td>${r.p}</td><td>${r.t}</td><td title="Points de soutien">♥ ${r.s}</td></tr>`).join("")}</table></div>`;
}

function programHTML(camp) {
  if (!camp.prog.length) return "";
  return `<div class="fe-camp-prog"><b class="fe-camp-h2">Programme</b>${camp.prog.map(p => `<div class="${p.done ? "done" : ""}">
      <i class="${R.CAMP_ACTIONS[p.act].icon}"></i><span><b>${esc(optionLabel(p.act, p.opt, camp.options) || R.CAMP_ACTIONS[p.act].label)}</b><small>${esc(p.units.map(u => game.actors.get(u.id)?.name ?? "?").join(", "))}</small></span>
      ${p.done ? `<em>${esc(p.result)}</em>` : `${game.user.isGM ? `<button type="button" class="fe-camp-btn go" data-camp-resolve="${esc(p.id)}">Résoudre</button>` : ""}<button type="button" class="fe-camp-btn" data-camp-del="${esc(p.id)}" aria-label="Retirer du programme">✕</button>`}</div>`).join("")}</div>`;
}

/** Panneau de l'action choisie, puis programme de l'équipe. tabs : montre les cinq actions (pas de Tile de lieu). */
export function panelCampHTML(scene, { tabs = false } = {}) {
  const camp = campState(scene), entry = currentEntry(camp), ctx = checkContext(), A = R.CAMP_ACTIONS[entry.act];
  const list = R.optionsOf(entry.act, camp.options);
  const problem = R.entryProblem(camp, entry, ctx);
  const cost = R.goldCost(entry, camp.options);
  return `<div class="fe-camp-panel">${headHTML(camp, ctx, tabs)}
    <section><b class="fe-camp-h1">${A.label}</b><p>${A.text}</p>
    ${list.length ? `<div class="fe-camp-opts">${list.map((_, i) => { const off = R.optionTaken(camp.prog, entry.act, i); return `<button type="button" class="fe-camp-btn${i === entry.opt ? " on" : ""}" data-camp-opt="${i}"${off ? " disabled" : ""}><b>${esc(optionLabel(entry.act, i, camp.options))}</b><small>${off ? "Déjà pris" : esc(optionSub(entry.act, i, camp.options))}</small></button>`; }).join("")}</div>`
      : `<p class="fe-bh-empty">${game.user.isGM ? "Rien n'est proposé : ouvre la préparation (roue dentée)." : "Le MJ n'a encore rien proposé ici."}</p>`}
    ${entry.act === "fouille" && list.length ? `<div class="fe-camp-lvls">${Object.entries(R.LEVELS).map(([k, l]) => `<button type="button" class="fe-camp-btn${k === entry.niveau ? " on" : ""}" data-camp-niv="${k}">${l.label}<small>DD ${l.dd} · ${l.tirages} tirages</small></button>`).join("")}</div>` : ""}
    ${list.length ? `<div class="fe-camp-seats">${Array.from({ length: A.seats }, (_, i) => seatHTML(entry, i, camp)).join("")}</div>${chancesHTML(entry, camp)}
      <button type="button" class="fe-camp-btn go big" data-camp-do="add"${problem ? " disabled" : ""}>Ajouter au programme (${cost ? gold(cost) : "gratuit"}, 1 action)</button>
      ${problem ? `<small class="fe-camp-why">${esc(problem)}</small>` : ""}` : ""}</section>
    ${programHTML(camp)}</div>`;
}

/** Barre des unités : portrait, nom, motivation restante. */
export function unitBarHTML(scene) {
  const camp = campState(scene), actors = armyActors().sort((a, b) => Number(propsOf(b).role === "principal") - Number(propsOf(a).role === "principal") || a.name.localeCompare(b.name, "fr"));
  if (!actors.length) return `<div class="fe-bh-empty">Aucune unité dans l'armée</div>`;
  const work = R.CAMP_ACTIONS[local.act].mot < 0;
  return `<div class="fe-camp-units">${actors.map(a => {
    const m = R.plannedMotivation(motivationOf(a), a.id, camp.prog), on = local.units.some(u => u.id === a.id), wounds = Number(propsOf(a).blessures) || 0;
    return `<button type="button" class="${on ? "on" : ""}" data-camp-unit="${esc(a.id)}"${work && m < 1 && !on ? " disabled" : ""} aria-pressed="${on}" title="${esc(a.name)} : motivation ${m} sur 3${wounds ? `, blessures ${wounds}` : ""}">
      <img src="${esc(unitPortrait(a))}" alt=""><b>${esc(a.name)}</b><span>${[0, 1, 2].map(i => `<i class="${i < m ? "on" : ""}"></i>`).join("")}</span></button>`;
  }).join("")}</div>`;
}

/** Contenu d'une zone de camp. */
export function campZoneHTML(zone, scene, { tabs = false } = {}) {
  if (zone === "camp-panneau") return panelCampHTML(scene, { tabs });
  if (zone === "camp-unites") return unitBarHTML(scene);
  const act = zone.slice(5), prog = campState(scene).prog.filter(p => p.act === act);
  return placeHTML(act, { on: local.act === act, count: prog.length, done: prog.filter(p => p.done).length });
}

/** Taille du texte d'une zone, tirée de la taille de sa Tile : l'interface suit quand on redimensionne la Tile. */
export function campFont(zone, { w, h }) {
  if (zone === "camp-panneau") return Math.max(6, Math.round(Math.min(w / 27, h / 34)));
  if (zone === "camp-unites") return Math.max(6, Math.round(h / 7));
  return Math.max(6, Math.round(Math.min(w / 10, h / 2.6)));
}

/* ------------------------------------------------------------------ */
/*  Clics                                                              */
/* ------------------------------------------------------------------ */

/** Clic dans une zone de camp (Tile ou fenêtre). Renvoie true s'il est traité. */
export function handleCampClick(ev) {
  const el = ev.target.closest?.("[data-camp-act],[data-camp-opt],[data-camp-niv],[data-camp-unit],[data-camp-swap],[data-camp-gouts],[data-camp-del],[data-camp-resolve],[data-camp-do]");
  if (!el) return false;
  if (el.disabled) return true;
  const d = el.dataset, scene = canvas?.scene, camp = campState(scene);
  if (d.campAct) { local.act = d.campAct; local.opt = 0; local.units = local.units.slice(0, R.CAMP_ACTIONS[local.act].seats); }
  else if (d.campOpt) local.opt = Number(d.campOpt);
  else if (d.campNiv) local.niveau = d.campNiv;
  else if (d.campUnit) {
    const seats = R.CAMP_ACTIONS[local.act].seats;
    if (local.units.some(u => u.id === d.campUnit)) local.units = local.units.filter(u => u.id !== d.campUnit);
    else local.units = [...local.units.slice(0, seats - 1), { id: d.campUnit, choix: defaultChoice(local.act, local.opt, d.campUnit, camp.options) }];
  } else if (d.campSwap) {
    const list = local.act === "entr" ? camp.options.entr[local.opt]?.types ?? [] : R.CHARACTERISTICS;
    local.units = local.units.map(u => u.id === d.campSwap ? { ...u, choix: list[(list.indexOf(u.choix) + 1) % list.length] } : u);
  } else if (d.campGouts) tastesDialog(game.actors.get(d.campGouts));
  else if (d.campDel) applyOperations([{ op: "camp", uuid: scene.uuid, del: d.campDel }]);
  else if (d.campResolve) resolveEntry(scene, d.campResolve);
  else if (d.campDo === "prepare") prepareCamp();
  else if (d.campDo === "add") {
    const entry = structuredClone(currentEntry(camp));
    local.units = [];
    applyOperations([{ op: "camp", uuid: scene.uuid, add: { id: foundry.utils.randomID(), ...entry } }]);
  }
  refresh();
  return true;
}

/**
 * Change le programme (poste du MJ, une demande à la fois) : la demande est revérifiée sur l'état à jour,
 * donc deux joueurs qui ajoutent une action en même temps ne s'effacent pas.
 */
let queue = Promise.resolve();
export function runCampOperation(o) {
  queue = queue.then(async () => {
    const scene = await fromUuid(o.uuid);
    if (!scene) return;
    const camp = campState(scene);
    if (o.add) {
      const problem = R.entryProblem(camp, o.add, checkContext());
      if (problem) return void ui.notifications.warn(`Action refusée : ${problem}`);
      await scene.setFlag(MODULE_ID, "camp", { ...camp, prog: [...camp.prog, o.add] });
    } else if (o.del) await scene.setFlag(MODULE_ID, "camp", { ...camp, prog: camp.prog.filter(p => p.id !== o.del || p.done) });
    else if (o.done) await scene.setFlag(MODULE_ID, "camp", { ...camp, prog: camp.prog.map(p => p.id === o.done ? { ...p, done: true, result: o.result } : p) });
  }).catch(err => console.error(`${MODULE_ID} | programme du camp`, err));
  return queue;
}

/** Goûts d'une unité : 2 goûts et 2 aliments préférés, 1 goût et 1 aliment détestés. */
export async function tastesDialog(actor) {
  if (!actor?.isOwner) return;
  const t = tastesOf(actor), pick = (list, src) => src.filter(x => list.includes(x));
  const gouts = Object.keys(R.TASTES);
  const sel = (name, list, cur) => `<select name="${name}"><option value="">—</option>${list.map(x => `<option value="${esc(x)}" ${x === cur ? "selected" : ""}>${esc(x)}</option>`).join("")}</select>`;
  const row = (label, ...f) => `<div class="form-group"><label>${label}</label><div class="form-fields">${f.join("")}</div></div>`;
  const ag = pick(gouts, t.aime), aa = pick(R.FOODS, t.aime);
  const res = await DialogV2().wait({
    window: { title: `Goûts de ${actor.name}`, icon: "fa-solid fa-utensils" },
    content: row("Goûts préférés", sel("g1", gouts, ag[0]), sel("g2", gouts, ag[1])) + row("Aliments préférés", sel("a1", R.FOODS, aa[0]), sel("a2", R.FOODS, aa[1]))
      + row("Goût détesté", sel("g3", gouts, pick(gouts, t.deteste)[0])) + row("Aliment détesté", sel("a3", R.FOODS, pick(R.FOODS, t.deteste)[0])),
    buttons: [{ action: "ok", label: "Enregistrer", default: true, callback: (e, b) => Object.fromEntries(["g1", "g2", "g3", "a1", "a2", "a3"].map(k => [k, b.form.elements[k].value])) }, { action: "cancel", label: "Annuler" }],
    rejectClose: false
  }).catch(() => null);
  if (!res || typeof res !== "object") return;
  const bio = R.tastesToBio({ aime: [res.g1, res.g2, res.a1, res.a2], deteste: [res.g3, res.a3] });
  await actor.update(Object.fromEntries(Object.entries(bio).map(([k, v]) => [propPath(k), v])));
}

/* ------------------------------------------------------------------ */
/*  Résolution (MJ)                                                    */
/* ------------------------------------------------------------------ */

const FILES = { "Pierre d'affûtage": "pierre-affutage", "Herbes amères": "herbes" };
const slug = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
export const materialImg = (name) => `${MODULE_PATH}/assets/materiaux/${FILES[name] ?? slug(name)}.png`;

/** Pur : opérations qui ajoutent ou retirent des matériaux au convoi. changes : { nom: ±quantité } ; find(nom) → objet ou null. */
export function stockOps(convoyUuid, changes, find) {
  const ops = [], create = [];
  for (const [name, n] of Object.entries(changes)) {
    if (!n) continue;
    const item = find(name);
    if (item) {
      const left = Number(propsOf(item)?.uses ?? 0) + n;
      if (left <= 0) ops.push({ op: "delete", uuid: item.uuid });
      else ops.push({ op: "update", uuid: item.uuid, data: { [propPath("uses")]: left, [propPath("uses_max")]: Math.max(left, Number(propsOf(item)?.uses_max ?? 0)) } });
    } else if (n > 0) create.push({ name, type: "objet", img: materialImg(name), system: { effet_objet: "autre", uses: n, uses_max: n, prix: R.MATERIALS[name]?.prix ?? 20, effet: R.MATERIALS[name]?.effet ?? "Matériau de camp" } });
  }
  if (create.length) ops.push({ op: "createItems", uuid: convoyUuid, data: create });
  return ops;
}

const busy = new Set();

/** Résout une action du programme : prix, dés, gains, message dans le chat. */
export async function resolveEntry(scene, id) {
  if (!game.user.isGM || busy.has(id)) return;
  const camp = campState(scene), entry = camp.prog.find(p => p.id === id && !p.done);
  if (!entry) return;
  const convoy = findConvoy(), actors = entry.units.map(u => game.actors.get(u.id));
  if (!convoy) return ui.notifications.warn("Il faut un convoi pour l'or et les matériaux : macro « FE – Convoi ».");
  if (actors.some(a => !a)) return ui.notifications.warn("Une unité de cette action n'existe plus : retire l'action du programme.");
  // Même vérification qu'à l'ajout, sans cette action : l'or ou la motivation ont pu changer depuis.
  const problem = R.entryProblem({ ...camp, prog: camp.prog.filter(p => p.done && p.id !== id) }, entry, checkContext());
  if (problem) return ui.notifications.warn(problem);
  busy.add(id);
  try {
    const rolls = [], lines = [], changes = {}, upd = new Map(actors.map(a => [a, {}])), A = R.CAMP_ACTIONS[entry.act];
    const roll = async (f) => { const r = await new Roll(f).evaluate(); rolls.push(r); return r.total; };
    const add = (a, key, n) => { const u = upd.get(a), k = propPath(key); u[k] = (u[k] ?? Number(propsOf(a)[key] ?? 0)) + n; };
    const motivate = (a, n) => { upd.get(a)[propPath("motivation")] = Math.max(0, Math.min(R.MOTIVATION_MAX, motivationOf(a) + n)); };
    let money = -R.goldCost(entry, camp.options), support = 0, result = "";
    const bonuses = entry.units.map(u => unitBonus(entry, u, camp.options));

    if (entry.act === "repos") {
      motivate(actors[0], A.mot);
      lines.push(`${esc(actors[0].name)} : +2 motivation`);
      result = "Reposé";
      if (Number(propsOf(actors[0]).blessures) > 0) {
        const dd = R.restDD(propsOf(actors[0]).niveau), d = await roll("1d20"), ok = d + bonuses[0].bonus >= dd;
        lines.push(`Soin : ${d} ${signed(bonuses[0].bonus)} contre DD ${dd}, ${ok ? "<b>une blessure guérie</b>" : "la blessure reste"}`);
        if (ok) add(actors[0], "blessures", -1);
        result = ok ? "Guéri" : "Pas guéri";
      }
    } else {
      let degree;
      if (entry.act === "repas") {
        const score = bonuses.reduce((s, b) => s + b.bonus, 0), dish = R.DISHES[camp.options.plats[entry.opt]];
        degree = R.mealDegree(score);
        support = R.MEAL_SUPPORT[degree];
        changes[dish.aliment] = -1; changes[dish.condiment] = -1;
        if (R.MEAL_MOTIVATION[degree]) actors.forEach(a => motivate(a, R.MEAL_MOTIVATION[degree]));
        lines.push(`Score ${signed(score)} (${actors.map((a, i) => `${esc(a.name)} ${signed(bonuses[i].bonus)}`).join(", ")})`, R.MEAL_MOTIVATION[degree] ? `Chaque convive : +${R.MEAL_MOTIVATION[degree]} motivation` : "Pas de motivation gagnée");
        result = degree === 4 ? "Raté" : R.DEGREES[degree];
      } else {
        const dice = [await roll("1d20"), await roll("1d20")], dd = pairDD(entry, camp.options), total = dice[0] + dice[1] + bonuses[0].bonus + bonuses[1].bonus;
        degree = R.degreeOf(total - dd);
        result = R.DEGREES[degree];
        support = R.PAIR_SUPPORT[degree];
        actors.forEach(a => motivate(a, A.mot));
        lines.push(`${actors.map((a, i) => `${esc(a.name)} ${dice[i]}${bonuses[i].bonus ? ` ${signed(bonuses[i].bonus)}` : ""}`).join(", ")} = <b>${total}</b> contre DD ${dd}`);
        if (entry.act === "etude") {
          actors.forEach(a => { add(a, "exp", R.STUDY.exp[degree]); add(a, "pm", R.STUDY.pm[degree]); });
          if (degree < 4) lines.push(`Chaque unité : +${R.STUDY.exp[degree]} EXP${R.STUDY.pm[degree] ? `, +${R.STUDY.pm[degree]} PM` : ""}`);
        } else if (entry.act === "entr") {
          actors.forEach((a, i) => {
            const unit = readUnit(a), type = entry.units[i].choix;
            const g = R.trainingGain({ level: unit.level, difficulty: camp.options.entr[entry.opt].niveau, degree, nextRank: R.nextRankOf(unit.ranks[type]) });
            if (g.exp) add(a, "exp", g.exp);
            if (g.pm) upd.get(a)[`flags.${MODULE_ID}.reducRangs.${type}`] = R.addReduction(a.getFlag(MODULE_ID, "reducRangs")?.[type], g);
            lines.push(`${esc(a.name)} (${WEAPON_TYPES[type].label}) : ${[g.exp ? `+${g.exp} EXP` : "", g.pm ? `rang ${g.rank} −${g.pm} PM` : ""].filter(Boolean).join(", ") || "rien"}`);
          });
        } else {
          const place = camp.options.lieux[entry.opt], g = R.searchGain({ place, difficulty: entry.niveau, degree });
          let found = g.or;
          for (let i = 0; i < g.tirages; i++) {
            const name = R.lootOf(place, await roll("1d10"));
            if (name === "+100 or") found += 100; else if (name) changes[name] = (changes[name] ?? 0) + 1;
          }
          money += found;
          const mats = Object.entries(changes).map(([n, q]) => `${q} × ${esc(n)}`);
          lines.push(found || mats.length ? `Au convoi : ${[found ? `<b>${gold(found)}</b>` : "", ...mats].filter(Boolean).join(", ")}` : "Rien trouvé");
          if (g.find) lines.push("<b>Une trouvaille</b> : rumeur, objet ou piste de recrue, au choix du MJ");
        }
      }
    }
    const pairs = support ? actors.flatMap((a, i) => actors.slice(i + 1).map(b => [a.id, b.id, support])) : [];
    const sup = supportGainOps(pairs);
    if (sup.applied.length) lines.push(`Soutien : ${sup.applied.map(x => `${esc(x.a.name)} et ${esc(x.b.name)} +${x.gain}`).join(", ")}`);
    const ops = [...upd].filter(([, data]) => Object.keys(data).length).map(([a, data]) => ({ op: "update", uuid: a.uuid, data }));
    ops.push(...sup.ops);
    if (money) ops.push({ op: "update", uuid: convoy.uuid, data: { [propPath("or")]: Math.max(0, Number(propsOf(convoy).or ?? 0) + money) } });
    ops.push(...stockOps(convoy.uuid, changes, (n) => stockItem(convoy, n)));
    // L'action est marquée faite avant les gains : une erreur ne peut pas la faire payer deux fois.
    await runCampOperation({ uuid: scene.uuid, done: id, result });
    await applyOperations(ops);
    for (const a of actors) if (Number(propsOf(a).exp) >= 100) lines.push(`<b>${esc(a.name)} peut monter de niveau</b>`);
    const paid = R.goldCost(entry, camp.options);
    await ChatMessage.create({ rolls, content: `<div class="fe-chat"><h3>${A.label} : ${esc(result)}</h3><p>${esc(optionLabel(entry.act, entry.opt, camp.options))}${entry.act === "fouille" ? `, ${R.LEVELS[entry.niveau].label}` : ""}${paid ? ` · ${gold(paid)}` : ""}</p><ul>${lines.map(l => `<li>${l}</li>`).join("")}</ul></div>` });
  } finally { busy.delete(id); refresh(); }
}

/* ------------------------------------------------------------------ */
/*  Préparation (MJ) : tiles, propositions, nouvel intermède           */
/* ------------------------------------------------------------------ */

/**
 * Pur : place des Tiles du camp, en rectangles { zone: { x, y, w, h } } (coin haut gauche).
 * Le panneau et la barre vont dans la marge de la carte si elle est assez large, sinon sur le bord de l'image.
 */
export function campLayout({ x, y, w, h }, { right = 0, bottom = 0 } = {}) {
  const outR = right >= w * 0.24, outB = bottom >= h * 0.13;
  const pw = Math.round(outR ? Math.min(right, w * 0.36) : w * 0.3), bh = Math.round(outB ? Math.min(bottom, h * 0.18) : h * 0.16);
  const free = { w: outR ? w : w - pw, h: outB ? h : h - bh };
  const out = {
    "camp-panneau": { x: outR ? x + w : x + w - pw, y, w: pw, h: free.h },
    "camp-unites": { x, y: outB ? y + h : y + h - bh, w: outR ? w + pw : w, h: bh }
  };
  const lw = Math.round(free.w * 0.2), lh = Math.round(free.h * 0.14);
  for (const [act, cx, cy] of [["entr", 0.16, 0.18], ["fouille", 0.82, 0.18], ["repas", 0.5, 0.46], ["etude", 0.16, 0.76], ["repos", 0.82, 0.76]]) {
    out[`camp-${act}`] = { x: Math.round(x + free.w * cx - lw / 2), y: Math.round(y + free.h * cy - lh / 2), w: lw, h: lh };
  }
  return out;
}

/** Pose les Tiles du camp qui manquent sur la scène affichée. */
export async function placeCampTiles(scene = canvas?.scene) {
  if (!scene || !game.user.isGM) return 0;
  const have = new Set(scene.tiles.map(t => t.getFlag(MODULE_ID, "zone")));
  const D = canvas.dimensions, s = D.sceneRect;
  const layout = campLayout({ x: s.x, y: s.y, w: s.width, h: s.height }, { right: D.width - (s.x + s.width), bottom: D.height - (s.y + s.height) });
  const data = Object.entries(layout).filter(([zone]) => !have.has(zone)).map(([zone, r]) => ({
    // Foundry v14 place x/y au centre de la Tile (voir tileRect)
    x: Math.round(r.x + r.w / 2), y: Math.round(r.y + r.h / 2), width: r.w, height: r.h,
    texture: { src: `${MODULE_PATH}/assets/ui/zone-vide.svg` }, flags: { [MODULE_ID]: { zone } }
  }));
  if (data.length) await scene.createEmbeddedDocuments("Tile", data);
  return data.length;
}

/** Macro « FE – Préparer l'interlude » : type de carte, Tiles, propositions du MJ, nouvel intermède. */
export async function prepareCamp() {
  if (!game.user.isGM) return ui.notifications.warn("Seul le MJ prépare l'interlude.");
  const scene = canvas?.scene;
  if (!scene) return ui.notifications.warn("Affiche d'abord la carte d'interlude.");
  const camp = campState(scene), first = !scene.getFlag(MODULE_ID, "camp");
  let options = first ? R.randomOptions() : camp.options;
  const missing = Object.keys(CAMP_ZONES).filter(z => !scene.tiles.some(t => t.getFlag(MODULE_ID, "zone") === z)).length;
  const started = camp.prog.length > 0;
  const convoy = findConvoy();
  const bonus = Math.max(0, Number(convoy?.getFlag(MODULE_ID, CAMP_BONUS_FLAG)) || 0);
  for (;;) {
    const res = await DialogV2().wait({
      window: { title: "Préparer l'interlude", icon: "fa-solid fa-campground" }, position: { width: 640 }, classes: ["fe-camp-prep"],
      content: prepareForm(options, { points: camp.points, missing, started, first, bonus, isCamp: sceneType(scene) === "interlude" }),
      buttons: [
        { action: "ok", label: "Enregistrer", icon: "fa-solid fa-check", default: true, callback: (e, b) => readForm(b.form) },
        { action: "alea", label: "Tirer au hasard", icon: "fa-solid fa-dice" },
        { action: "cancel", label: "Annuler" }
      ], rejectClose: false
    }).catch(() => null);
    if (res === "alea") { options = R.randomOptions(); continue; }
    if (!res || typeof res !== "object") return;
    // Le programme en cours renvoie aux propositions par leur numéro : les changer demande un nouvel intermède.
    const reset = res.nouveau || first;
    if (!reset && started && JSON.stringify(R.cleanOptions(res.options)) !== JSON.stringify(camp.options)) {
      ui.notifications.warn("Des actions sont déjà au programme : retire-les, ou coche « Commencer un nouvel intermède » pour changer les propositions.");
      options = R.cleanOptions(res.options);
      continue;
    }
    if (sceneType(scene) !== "interlude") await scene.setFlag(MODULE_ID, "sceneType", "interlude");
    const points = res.nouveau ? Math.min(12, res.points + bonus) : res.points;
    await scene.setFlag(MODULE_ID, "camp", { points, prog: reset ? [] : camp.prog, options: R.cleanOptions(res.options) });
    if (res.nouveau) {
      if (bonus) await convoy.unsetFlag(MODULE_ID, CAMP_BONUS_FLAG);
      const updates = armyActors().map(a => ({ _id: a.id, [propPath("motivation")]: Math.min(R.MOTIVATION_MAX, motivationOf(a) + 1) }));
      if (updates.length) await Actor.updateDocuments(updates);
      await ChatMessage.create({ content: `<div class="fe-chat"><h3>Nouvel intermède</h3><p>${points} points d'action pour l'équipe${bonus ? ` (dont +${bonus} pour l'objectif secondaire)` : ""}, +1 motivation par unité.</p></div>` });
    }
    if (res.tiles) await placeCampTiles(scene);
    return refresh();
  }
}

function prepareForm(o, { points, missing, started, first, bonus = 0, isCamp }) {
  const types = (n, cur) => `<select name="${n}"><option value="">—</option>${Object.keys(R.CHAR_OF_TYPE).map(t => `<option value="${t}" ${t === cur ? "selected" : ""}>${WEAPON_TYPES[t].label}</option>`).join("")}</select>`;
  const checks = (n, dict, cur) => `<div class="fe-camp-checks">${Object.entries(dict).map(([k, x]) => `<label><input type="checkbox" name="${n}" value="${k}" ${cur.includes(k) ? "checked" : ""}> ${esc(x.label)}</label>`).join("")}</div>`;
  return `${isCamp ? "" : `<p class="notification info">Cette carte deviendra une carte d'interlude.</p>`}
    <div class="form-group"><label>Points d'action de l'équipe</label><input type="number" name="points" min="1" max="12" value="${points}"></div>
    ${bonus ? `<p class="hint">Objectif secondaire rempli : +${bonus} point d'action, ajouté à ce total en commençant le nouvel intermède.</p>` : ""}
    <label><input type="checkbox" name="nouveau" ${first ? "checked" : ""}> Commencer un nouvel intermède (+1 motivation par unité${started ? ", programme remis à zéro" : ""})</label>
    ${missing ? `<label><input type="checkbox" name="tiles" checked> Poser les ${missing} Tiles qui manquent</label>` : ""}
    <h4>Entraînements proposés</h4>${Array.from({ length: 6 }, (_, i) => `<div class="fe-camp-row">${types(`t${i}a`, o.entr[i]?.types[0])}${types(`t${i}b`, o.entr[i]?.types[1])}<select name="t${i}n">${Object.entries(R.LEVELS).map(([k, l]) => `<option value="${k}" ${k === (o.entr[i]?.niveau ?? "moyen") ? "selected" : ""}>${l.label}</option>`).join("")}</select></div>`).join("")}
    <h4>Lieux de fouille</h4>${checks("lieux", R.PLACES, o.lieux)}
    <h4>Plats du jour</h4>${checks("plats", R.DISHES, o.plats)}
    <h4>Lieux de soins</h4>${checks("soins", Object.fromEntries(Object.entries(R.CARE).filter(([k]) => k !== "aucun")), o.soins)}`;
}

function readForm(form) {
  const v = (n) => form.elements[n]?.value ?? "", all = (n) => [...form.querySelectorAll(`[name='${n}']:checked`)].map(x => x.value);
  return {
    points: Math.max(1, Math.min(12, Math.floor(Number(v("points"))) || R.CAMP_POINTS)), nouveau: !!form.elements.nouveau?.checked, tiles: !!form.elements.tiles?.checked,
    options: { entr: Array.from({ length: 6 }, (_, i) => ({ types: [v(`t${i}a`), v(`t${i}b`)].filter(Boolean), niveau: v(`t${i}n`) })).filter(o => new Set(o.types).size === 2), lieux: all("lieux"), plats: all("plats"), soins: ["aucun", ...all("soins")] }
  };
}
