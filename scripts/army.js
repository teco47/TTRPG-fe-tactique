/**
 * FE Tactique – gestion de l'armée (macro « FE – Gestion de l'armée ») : tableau de toutes les unités des joueurs
 * dans une fenêtre flottante. On y choisit qui part au combat et quel joueur contrôle chaque unité, puis le MJ
 * pose les unités choisies sur la carte.
 */
import { MODULE_ID, propsOf, unitPortrait, WOUND_LIMIT } from "./config.js";
import { readUnit, effectiveStats } from "./engine.js";
import { armyActors } from "./experience.js";
import { motivationOf } from "./camp.js";
import { onPanelRefresh, refresh } from "./unit-panel.js";
import { regionContains } from "./terrain.js";

const esc = (v) => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
export const ARMY_CAP = 8;
const OWNER = 3, OBSERVER = 2;
const STAT_COLS = { for: "For", mag: "Mag", def: "Déf", res: "Rés", tech: "Tech", vit: "Vit" };
const COLS = { nom: "Unité", niv: "Niv.", pv: "PV", ...STAT_COLS, mot: "Motiv." };

/* ------------------------------------------------------------------ */
/*  Calculs purs                                                       */
/* ------------------------------------------------------------------ */

/** Ce qui mérite un coup d'œil avant de partir. u : ligne du tableau. */
export function armyAlerts(u) {
  return [
    u.blessures > 0 && { t: `Blessure ${u.blessures}/${u.blessuresMax}`, c: "bad" },
    !u.arme && { t: "Aucune arme utilisable", c: "bad" },
    u.pv <= u.pvm / 2 && { t: "PV bas", c: "warn" },
    u.exp >= 100 && { t: "Niveau à monter", c: "info" }
  ].filter(Boolean);
}

/** Lignes filtrées et triées. filtre : "tous", "verifier" ou l'identifiant d'un joueur. */
export function armyRows(rows, { filtre = "tous", tri = "niv", sens = -1 } = {}) {
  const keep = (u) => filtre === "tous" || (filtre === "verifier" ? armyAlerts(u).length > 0 : u.joueurs.includes(filtre));
  const cmp = (a, b) => (typeof a[tri] === "string" ? a[tri].localeCompare(b[tri], "fr") : a[tri] - b[tri]) * sens;
  return rows.filter(keep).sort((a, b) => cmp(a, b) || a.nom.localeCompare(b.nom, "fr"));
}

/** Les unités les mieux préparées : personnages principaux d'abord, puis sans alerte, puis par niveau. */
export function bestPrepared(rows, cap = ARMY_CAP) {
  const lord = (u) => Number(u.role === "principal");
  return [...rows].sort((a, b) => lord(b) - lord(a) || armyAlerts(a).length - armyAlerts(b).length || b.niv - a.niv).slice(0, cap).map(u => u.id);
}

/**
 * Droits d'un acteur quand on le confie à un joueur ("" : au MJ). Les anciens propriétaires gardent le droit de regarder.
 * players : identifiants des joueurs (sans les MJ).
 */
export function ownershipFor(current = {}, userId = "", players = []) {
  const out = { ...current, default: Math.min(OBSERVER, Number(current.default ?? 0)) };
  for (const id of players) if (Number(out[id]) >= OWNER) out[id] = OBSERVER;
  if (userId) out[userId] = OWNER;
  return out;
}

/** Joueurs propriétaires d'une unité. */
export function ownersOf(ownership = {}, players = []) {
  return players.filter(id => Number(ownership[id] ?? ownership.default ?? 0) >= OWNER);
}

/** Cases dans l'ordre d'éloignement d'un point. cells : [{ x, y }]. */
export const nearestFirst = (cells, p) => [...cells].sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y));

/* ------------------------------------------------------------------ */
/*  Lecture et actions                                                 */
/* ------------------------------------------------------------------ */
const players = () => [...(game.users ?? [])].filter(u => !u.isGM);
const isDeployed = (actor) => actor.getFlag(MODULE_ID, "deploye") === true;
const cap = () => { try { return Math.max(1, Number(game.settings.get(MODULE_ID, "armyCap")) || ARMY_CAP); } catch (e) { return ARMY_CAP; } };

function rowOf(actor) {
  const unit = readUnit(actor), st = effectiveStats(unit), ids = players().map(u => u.id);
  return {
    id: actor.id, nom: actor.name, classe: unit.className, role: unit.role, img: unitPortrait(actor), niv: unit.level, exp: Number(propsOf(actor).exp) || 0,
    pv: unit.hp, pvm: st.pvMax, ...Object.fromEntries(Object.keys(STAT_COLS).map(k => [k, st[k]])), mot: motivationOf(actor),
    blessures: unit.wounds, blessuresMax: WOUND_LIMIT[unit.role] ?? WOUND_LIMIT.secondaire, arme: unit.weapons.some(w => w.dur > 0),
    joueurs: ownersOf(actor.ownership, ids), deploye: isDeployed(actor), modifiable: actor.isOwner
  };
}

/** Confie une unité à un joueur ("" : au MJ). */
export async function assignPlayer(actor, userId) {
  if (!game.user.isGM || !actor) return;
  await actor.update({ ownership: ownershipFor(actor.ownership, userId, players().map(u => u.id)) });
}

async function setDeployed(ids) {
  const updates = armyActors().filter(a => isDeployed(a) !== ids.includes(a.id)).map(a => ({ _id: a.id, [`flags.${MODULE_ID}.deploye`]: ids.includes(a.id) }));
  if (updates.length) await Actor.updateDocuments(updates);
}

/** Pose sur la carte les unités choisies qui n'y sont pas : Région « déploiement » si elle existe, sinon autour du centre de la vue. */
export async function placeArmy() {
  const scene = canvas?.scene;
  if (!game.user.isGM || !scene) return;
  const chosen = armyActors().filter(isDeployed);
  if (!chosen.length) return ui.notifications.warn("Choisis d'abord des unités dans la colonne Combat.");
  const present = new Set(scene.tokens.map(t => t.actorId));
  const todo = chosen.filter(a => !present.has(a.id));
  if (!todo.length) return ui.notifications.info("Les unités choisies sont déjà sur la carte.");
  const zones = scene.regions.filter(r => /d[ée]ploi/i.test(r.name));
  const g = canvas.grid, s = canvas.dimensions.sceneRect, w = g.sizeX ?? g.size, h = g.sizeY ?? g.size;
  const taken = new Set(scene.tokens.map(t => `${Math.round(t.x / w)}:${Math.round(t.y / h)}`));
  const cells = [];
  for (let y = Math.ceil(s.y / h) * h; y + h <= s.y + s.height + 1; y += h) for (let x = Math.ceil(s.x / w) * w; x + w <= s.x + s.width + 1; x += w) {
    if (taken.has(`${Math.round(x / w)}:${Math.round(y / h)}`)) continue;
    if (!zones.length || zones.some(r => regionContains(r, { x: x + w / 2, y: y + h / 2 }))) cells.push({ x, y });
  }
  const spots = zones.length ? cells : nearestFirst(cells, { x: canvas.stage.pivot.x - w / 2, y: canvas.stage.pivot.y - h / 2 });
  const data = [];
  for (const [i, actor] of todo.slice(0, spots.length).entries()) data.push((await actor.getTokenDocument({ x: spots[i].x, y: spots[i].y })).toObject());
  if (data.length) await scene.createEmbeddedDocuments("Token", data);
  const missed = todo.length - data.length;
  ui.notifications.info(`${data.length} unité(s) posée(s) ${zones.length ? "dans la zone de déploiement" : "au centre de la vue"}${missed ? `, ${missed} sans place` : ""}.`);
}

/* ------------------------------------------------------------------ */
/*  Fenêtre                                                            */
/* ------------------------------------------------------------------ */

/** Pur : contenu de la fenêtre. joueurs : [{ id, name }]. */
export function armyHTML(rows, { filtre = "tous", tri = "niv", sens = -1, max = ARMY_CAP, joueurs = [], isGM = false } = {}) {
  const nb = rows.filter(u => u.deploye).length, list = armyRows(rows, { filtre, tri, sens });
  const top = Object.fromEntries(Object.keys(STAT_COLS).map(k => [k, Math.max(...rows.map(u => u[k]))]));
  const filters = [["tous", "Tous"], ...joueurs.map(j => [j.id, j.name]), ["verifier", "À vérifier"]];
  const th = ([k, l]) => `<th scope="col" class="${k === "nom" ? "" : "num"}" aria-sort="${tri === k ? (sens > 0 ? "ascending" : "descending") : "none"}"><button type="button" data-tri="${k}">${l}${tri === k ? (sens > 0 ? " ▲" : " ▼") : ""}</button></th>`;
  const player = (u) => {
    const label = u.joueurs.map(id => joueurs.find(j => j.id === id)?.name).filter(Boolean).join(", ") || "MJ";
    if (!isGM) return esc(label);
    return `<select data-joueur="${esc(u.id)}" aria-label="Joueur de ${esc(u.nom)}">${u.joueurs.length > 1 ? `<option value="*" selected disabled>${esc(label)}</option>` : ""}<option value="">MJ</option>${joueurs.map(j => `<option value="${esc(j.id)}"${u.joueurs.length === 1 && u.joueurs[0] === j.id ? " selected" : ""}>${esc(j.name)}</option>`).join("")}</select>`;
  };
  return `<header class="fe-win-head"><div class="fe-win-group" role="group" aria-label="Filtrer">${filters.map(([k, l]) => `<button type="button" class="fe-win-btn${k === filtre ? " on" : ""}" data-filtre="${esc(k)}" aria-pressed="${k === filtre}">${esc(l)}</button>`).join("")}</div>
      <b class="fe-win-count">${nb} / ${isGM ? `<input type="number" data-max min="1" max="30" value="${max}" aria-label="Unités déployées au maximum">` : max} déployées</b>
      ${isGM ? `<button type="button" class="fe-win-btn" data-do="auto">Choisir les mieux préparées</button><button type="button" class="fe-win-btn gold" data-do="poser">Poser sur la carte</button>` : ""}</header>
    <div class="fe-army-scroll"><table class="fe-army"><thead><tr><th scope="col">Combat</th><th scope="col">Joueur</th>${Object.entries(COLS).map(th).join("")}<th scope="col">À vérifier</th></tr></thead>
    <tbody>${list.map(u => {
      const alerts = armyAlerts(u);
      return `<tr class="${u.deploye ? "on" : ""}"><td><button type="button" class="fe-switch" role="switch" data-combat="${esc(u.id)}" aria-checked="${u.deploye}" aria-label="${esc(u.nom)} au combat"${!u.modifiable || (!u.deploye && nb >= max) ? " disabled" : ""}><i></i></button></td>
        <td>${player(u)}</td>
        <th scope="row"><a data-fiche="${esc(u.id)}" title="Ouvrir la fiche"><img src="${esc(u.img)}" alt=""><span>${esc(u.nom)}<small>${esc(u.classe)}</small></span></a></th>
        <td class="num">${u.niv}</td><td class="num${u.pv <= u.pvm / 2 ? " warn" : ""}">${u.pv}/${u.pvm}</td>
        ${Object.keys(STAT_COLS).map(k => `<td class="num${u[k] === top[k] ? " top" : ""}">${u[k]}</td>`).join("")}<td class="num">${u.mot}/3</td>
        <td class="chk">${alerts.length ? alerts.map(a => `<span class="${a.c}">${esc(a.t)}</span>`).join("") : `<span class="ok">Prêt</span>`}</td></tr>`;
    }).join("")}</tbody></table>${list.length ? "" : `<p class="fe-win-empty">Aucune unité ici. L'armée regroupe les unités principales et secondaires.</p>`}</div>`;
}

let App = null, app = null;

function makeArmyApp() {
  const AppV2 = globalThis.foundry?.applications?.api?.ApplicationV2;
  if (!AppV2) return null;
  return class FeArmy extends AppV2 {
    static DEFAULT_OPTIONS = { id: "fe-army", classes: ["fe-win"], window: { title: "Gestion de l'armée", icon: "fa-solid fa-people-group", resizable: true }, position: { width: 1080, height: 640 } };
    view = { filtre: "tous", tri: "niv", sens: -1 };
    async _renderHTML() {
      const joueurs = players().map(u => ({ id: u.id, name: u.name }));
      if (!["tous", "verifier"].includes(this.view.filtre) && !joueurs.some(j => j.id === this.view.filtre)) this.view.filtre = "tous";
      return armyHTML(armyActors().map(rowOf), { ...this.view, max: cap(), joueurs, isGM: game.user.isGM });
    }
    _replaceHTML(result, content) {
      const top = content.querySelector(".fe-army-scroll")?.scrollTop ?? 0;
      content.innerHTML = result;
      content.querySelector(".fe-army-scroll").scrollTop = top;
    }
    async _onFirstRender(context, options) {
      await super._onFirstRender?.(context, options);
      this.element.addEventListener("click", (ev) => this.#click(ev));
      this.element.addEventListener("change", (ev) => this.#change(ev));
    }
    async #click(ev) {
      const d = ev.target.closest?.("[data-filtre],[data-tri],[data-combat],[data-fiche],[data-do]")?.dataset;
      if (!d) return;
      if (d.filtre) this.view.filtre = d.filtre;
      else if (d.tri) this.view = { ...this.view, tri: d.tri, sens: this.view.tri === d.tri ? -this.view.sens : d.tri === "nom" ? 1 : -1 };
      else if (d.fiche) return void game.actors.get(d.fiche)?.sheet?.render(true);
      else if (d.combat) { const a = game.actors.get(d.combat); await a?.setFlag(MODULE_ID, "deploye", !isDeployed(a)); }
      else if (d.do === "auto") await setDeployed(bestPrepared(armyActors().map(rowOf), cap()));
      else if (d.do === "poser") return placeArmy();
      this.render();
    }
    async #change(ev) {
      const t = ev.target;
      if (t.dataset?.joueur) await assignPlayer(game.actors.get(t.dataset.joueur), t.value);
      else if (t.hasAttribute?.("data-max")) await game.settings.set(MODULE_ID, "armyCap", Math.max(1, Math.min(30, Math.floor(Number(t.value)) || ARMY_CAP)));
      else return;
      this.render();
    }
  };
}

/** Macro « FE – Gestion de l'armée » : ouvre ou ferme la fenêtre. */
export function armyWindow() {
  App ??= makeArmyApp();
  if (!App) return;
  if (app?.rendered) return app.close();
  app = new App();
  return app.render({ force: true });
}

export function registerArmy() {
  game.settings.register(MODULE_ID, "armyCap", { scope: "world", config: false, type: Number, default: ARMY_CAP, onChange: () => refresh() });
  for (const h of ["createActor", "deleteActor", "updateUser"]) Hooks.on(h, () => refresh());
  // Un menu déroulant ouvert ou un nombre en cours de saisie ne doit pas être remplacé sous les doigts
  onPanelRefresh(() => { if (app?.rendered && !app.element.querySelector("select:focus, input:focus")) app.render(); });
}
