/**
 * FE Tactique – fenêtre de création (macros « FE – Générer un ennemi » et « FE – Nouvelle unité »).
 * À gauche les choix, à droite l'unité telle qu'elle sera créée : les stats de l'aperçu sont celles de la fiche.
 */
import { MODULE_ID, STATS, STAT_LABELS, CLASSES, WEAPONS, TOMES, STAVES, OBJECTS, RANKS, RANK_BONUS, MAX_LEVEL, WEAPON_TYPES, FREE_CRANS, FREE_D10, LORD_BONUS, WOUND_LIMIT, FREE_POINTS, CLASS_TIER } from "./config.js";
import { DIFFICULTIES, BEHAVIORS, generateEnemyStats, enemyRanks, defaultWeapon, createEnemy } from "./enemies.js";
import { classSprite, randomGenre, spriteClassOf } from "./sprites.js";
import { CLASSES_BY_TIER, classPaths, resolvePath, lineClass, pathLabel, classMinLevel } from "./class-line.js";
import { STEP_CRANS, nextSize, improvePool, cransOf, poolProps, poolText } from "./dice.js";
import { ownershipFor } from "./army.js";

const esc = (v) => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const signed = (n) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : "");
const TIER_TABS = { 1: "Classes de base", 2: "Avancées (niv. 10+)", 3: "Élites (niv. 20+)" };
const ROLES = { principal: "Principal", secondaire: "Secondaire", neutre: "Neutre" };
const SHORT = { pv: "PV", for: "For", mag: "Mag", def: "Déf", res: "Rés", tech: "Tech", vit: "Vit" };

export const defaultState = (mode = "ennemi") => ({
  mode, palier: 1, classe: "Brute", parcours: "", nom: "", genre: "aleatoire", tirage: randomGenre("Brute"), niveau: 1, difficulte: "normal", boss: false, behavior: "fonce",
  arme: "", arme2: "", objet: "aleatoire", croissance: "moyenne", drop: true, place: true, role: "secondaire", joueur: "", pts: {}, des: {}, d10: {}, gen: null
});

/* ------------------------------------------------------------------ */
/*  Calculs purs                                                       */
/* ------------------------------------------------------------------ */

/** Personnage de niveau 1 : stats, dés, et ce qu'il reste à répartir. 1 point = +1, ou +2 PV. d10 : { stat: d10 libres placés } ; des : { stat: [tailles des dés réduits, dans l'ordre] }. */
export function characterStats({ classe, role = "secondaire", pts = {}, des = {}, d10 = {}, freeCrans = FREE_CRANS, freeD10 = FREE_D10 }) {
  const c = CLASSES[classe], totals = {}, dice = {};
  for (const s of STATS) {
    totals[s] = c[s] + (pts[s] ?? 0) * (s === "pv" ? 2 : 1);
    dice[s] = (des[s] ?? []).reduce(improvePool, Array(1 + c.des.filter(d => d === s).length + (d10[s] ?? 0)).fill(10));
  }
  const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);
  return { level: 1, totals, dice, rank: "D", points: FREE_POINTS - sum(pts), d10: freeD10 - sum(d10), libres: freeCrans + (role === "principal" ? LORD_BONUS.crans : 0) - Object.values(dice).reduce((a, d) => a + cransOf(d), 0) };
}

/** Fiche d'une arme du catalogue : { type, pui, rang }. */
export function weaponInfo(name) {
  const w = WEAPONS.find(x => x.nom === name) ?? TOMES.find(x => x.nom === name);
  if (w) return { type: w.type, pui: w.pui, rang: w.rang };
  const s = STAVES.find(x => x.nom === name);
  return s ? { type: "sceptre", pui: null, rang: s.rang } : null;
}

/** Parcours de classes retenu (un personnage neuf n'a que sa classe de base). */
const pathOf = (S) => resolvePath(S.classe, S.parcours);

/** Pur : change de classe ; le niveau est relevé au minimum de la classe (10 ou 20) si besoin. */
export function chooseClass(S, classe) {
  Object.assign(S, { classe, palier: CLASS_TIER[classe], parcours: "", pts: {}, des: {}, d10: {}, arme: "", arme2: "", gen: null });
  S.niveau = Math.max(S.niveau, classMinLevel(classe));
  S.tirage = randomGenre(spriteClassOf(pathOf(S)));
}

/** Pur : change de mode ; un personnage neuf commence dans une classe de base, celle du parcours en cours. */
export function chooseMode(S, mode) {
  S.mode = mode;
  if (mode === "personnage" && CLASS_TIER[S.classe] > 1) chooseClass(S, pathOf(S)[0]);
  if (mode === "personnage") S.palier = 1;
}

/** Sprite retenu : le tirage au sort est fait avant, pour que l'aperçu soit l'unité créée. */
const genreOf = (S) => (S.genre === "aleatoire" ? S.tirage : S.genre);

function rollEnemy(S) {
  S.gen = generateEnemyStats({ classe: S.classe, parcours: S.parcours, niveau: S.niveau, difficulte: S.difficulte, boss: S.boss, croissance: S.croissance });
}

/** Unité décrite par les choix en cours. */
export function preview(S, libre = {}) {
  const foe = S.mode === "ennemi", path = pathOf(S), c = lineClass(path);
  if (foe && !S.gen) rollEnemy(S);
  const u = foe ? S.gen : characterStats({ ...S, ...libre });
  const lord = !foe && S.role === "principal" ? LORD_BONUS.pv : 0;
  const totals = { ...u.totals, pv: u.totals.pv + lord };
  const arme = foe ? S.arme || defaultWeapon(S.classe, u.level, u.rank, { parcours: path, stats: totals }) : c.depart, info = weaponInfo(arme);
  const rang = c.armes.includes(info?.type) ? enemyRanks(c.armes, u.rank, info.type)[info.type] : "D"; // la classe ne donne un rang que dans ses propres armes
  return { ...u, totals, foe, arme, info, rang, attaque: info?.pui == null ? null : info.pui + RANK_BONUS[rang].atq + totals[WEAPON_TYPES[info.type]?.magic ? "mag" : "for"] };
}

/* ------------------------------------------------------------------ */
/*  Affichage                                                          */
/* ------------------------------------------------------------------ */
const opts = (list, cur) => list.map(([v, l]) => `<option value="${esc(v)}"${v === cur ? " selected" : ""}>${esc(l)}</option>`).join("");
const btns = (name, dict, cur) => Object.entries(dict).map(([k, l]) => `<button type="button" class="fe-win-btn${k === cur ? " on" : ""}" data-set="${name}" data-val="${k}" aria-pressed="${k === cur}">${esc(l)}</button>`).join("");
const field = (label, input) => `<label class="fe-gen-f"><span>${label}</span>${input}</label>`;
const check = (name, label, on) => `<label class="fe-gen-c"><input type="checkbox" name="${name}"${on ? " checked" : ""}> ${label}</label>`;

function weaponOptions(classe, cur) {
  const all = [...WEAPONS, ...TOMES.filter(t => RANKS.includes(t.rang)), ...STAVES.map(s => ({ ...s, type: "sceptre" }))];
  const line = (w) => [w.nom, `${w.nom} (${w.rang})`], mine = (w) => lineClass(resolvePath(classe)).armes.includes(w.type);
  return `<optgroup label="Maniées par la classe">${opts(all.filter(mine).map(line), cur)}</optgroup><optgroup label="Autres">${opts(all.filter(w => !mine(w)).map(line), cur)}</optgroup>`;
}

/** Dé d'une stat à la création : un clic le réduit d'une taille. */
function dieButton(s, size, left) {
  const next = nextSize(size), cost = STEP_CRANS[size];
  const label = next ? `${STAT_LABELS[s]} : d${size} vers d${next}, ${cost} cran${cost > 1 ? "s" : ""}` : `${STAT_LABELS[s]} : d4, le meilleur dé`;
  return `<button type="button" class="fe-win-btn die" data-de="${s}" data-size="${size}"${next && cost <= left ? "" : " disabled"} aria-label="${label}" title="${label}">d${size}</button>`;
}

/** Aperçu de droite. */
export function previewHTML(S, libre) {
  const u = preview(S, libre), path = pathOf(S), c = lineClass(path), name = S.nom || `${S.classe}${u.foe && S.boss ? " (boss)" : ""}`;
  const tags = u.foe ? [DIFFICULTIES[S.difficulte].label, S.boss && "Boss", BEHAVIORS[S.behavior].label] : [ROLES[S.role]];
  const notes = [...(path.length > 1 ? [["Parcours", pathLabel(path)]] : []), ["Mouvement", c.mvt], [c.traits.length > 1 ? "Traits de départ" : "Trait de départ", c.traits.join(", ") || "Aucun"], u.foe ? ["Objet", S.objet === "aleatoire" ? "1 chance sur 3" : S.objet || "Aucun"] : ["Points de maîtrise", 5]];
  return `<div class="fe-gen-id"><img src="${esc(classSprite(spriteClassOf(path), genreOf(S))?.portrait ?? "icons/svg/mystery-man.svg")}" alt=""><div><h2>${esc(name)}</h2>${esc(S.classe)} niveau ${u.level}<p>${tags.filter(Boolean).map(t => `<span class="fe-gen-tag">${esc(t)}</span>`).join("")}</p></div></div>
    <div class="fe-gen-box">${STATS.map(s => `<div class="fe-gen-stat${c.desClasse.includes(s) ? " cls" : ""}"><span>${STAT_LABELS[s]}</span><b>${u.totals[s]}</b><em class="${u.totals[s] < c[s] ? "neg" : ""}">${signed(u.totals[s] - c[s])}</em><i><u style="width:${Math.min(100, Math.round(100 * u.totals[s] / (s === "pv" ? 80 : 40)))}%"></u></i><small>${poolText(u.dice[s])}</small></div>`).join("")}<small>En vert : l'écart avec ${path.length > 1 ? "ses classes" : "la classe"}. En jaune : les stats de classe.</small></div>
    <div class="fe-gen-box fe-gen-arme"><span><b>${esc(u.arme ?? "Aucune arme")}</b><small>${u.info ? `${WEAPON_TYPES[u.info.type]?.label ?? ""} · rang ${u.rang}` : ""}</small></span>${u.attaque === null ? "" : `<span><b>${u.attaque}</b><small>Attaque</small></span>`}</div>
    <div class="fe-gen-box">${notes.map(([k, v]) => `<div class="fe-gen-note"><span>${k}</span><b>${esc(v)}</b></div>`).join("")}</div>
    ${u.foe && S.croissance === "des" ? `<button type="button" class="fe-win-btn" data-do="relancer">Relancer les dés de croissance</button>` : ""}`;
}

/** Contenu de la fenêtre. joueurs : [{ id, name }]. */
export function genHTML(S, { joueurs = [], isGM = true, libre = {} } = {}) {
  const foe = S.mode === "ennemi", u = preview(S, libre), tier = foe ? Number(S.palier) || 1 : 1;
  const portrait = (k) => classSprite(spriteClassOf(k === S.classe ? pathOf(S) : resolvePath(k)), k === S.classe ? genreOf(S) : "defaut")?.portrait ?? "icons/svg/mystery-man.svg";
  const common = field("Nom", `<input type="text" name="nom" value="${esc(S.nom)}" placeholder="${esc(S.classe)}">`)
    + field("Apparence", `<select name="genre">${opts([["aleatoire", "Au hasard"], ["defaut", "Par défaut"], ["m", "Masculin"], ["f", "Féminin"]], S.genre)}</select>`);
  // Les classes d'avant comptent dans les stats, les dés et les traits : le MJ choisit par où l'ennemi est passé
  const paths = classPaths(S.classe).map(pathLabel);
  const route = paths.length > 1 ? field("Parcours", `<select name="parcours">${opts(paths.map(p => [p, p]), pathLabel(pathOf(S)))}</select>`) : "";
  const enemy = () => `${route}<div class="fe-gen-3">${common}${field("Niveau", `<span class="fe-gen-niv"><button type="button" class="fe-win-btn" data-niv="-1" aria-label="Niveau moins 1">−</button><input type="number" name="niveau" min="${classMinLevel(S.classe)}" max="${MAX_LEVEL}" value="${S.niveau}"><button type="button" class="fe-win-btn" data-niv="1" aria-label="Niveau plus 1">+</button></span>`)}</div>
    <h3>Difficulté</h3><div class="fe-gen-btns">${btns("difficulte", Object.fromEntries(Object.entries(DIFFICULTIES).map(([k, d]) => [k, d.label])), S.difficulte)}<button type="button" class="fe-win-btn boss${S.boss ? " on" : ""}" data-do="boss" aria-pressed="${S.boss}">Boss</button></div>
    <h3>Comportement</h3><div class="fe-gen-btns">${btns("behavior", Object.fromEntries(Object.entries(BEHAVIORS).map(([k, b]) => [k, b.label])), S.behavior)}</div><small>${esc(BEHAVIORS[S.behavior].tip)}.</small>
    <div class="fe-gen-2">${field("Arme", `<select name="arme"><option value="">Selon la classe et le niveau</option>${weaponOptions(S.classe, S.arme)}</select>`)}${field("Arme en plus", `<select name="arme2"><option value="">Aucune</option>${weaponOptions(S.classe, S.arme2)}</select>`)}
      ${field("Objet porté", `<select name="objet">${opts([["aleatoire", "Au hasard (1 chance sur 3)"], ["", "Aucun"], ...OBJECTS.map(o => [o.nom, o.nom])], S.objet)}</select>`)}${field("Croissance", `<select name="croissance">${opts([["moyenne", "Moyenne"], ["des", "Lancée aux dés"]], S.croissance)}</select>`)}</div>
    <div>${check("drop", "Lâche l'objet à sa mort", S.drop)}${check("place", "Poser le jeton sur la carte", S.place)}</div>`;
  const char = () => `<div class="fe-gen-3">${common}${isGM ? field("Joueur", `<select name="joueur">${opts([["", "MJ"], ...joueurs.map(j => [j.id, j.name])], S.joueur)}</select>`) : ""}</div>
    <h3>Type</h3><div class="fe-gen-btns">${btns("role", ROLES, S.role)}</div><small>${S.role === "principal" ? `${LORD_BONUS.crans} crans de dés et ${LORD_BONUS.pv} PV de plus, ${WOUND_LIMIT.principal} blessures avant la mort.` : S.role === "neutre" ? "Contrôlé par le MJ, dans le camp neutre." : `${libre.freeD10 ?? FREE_D10}d10 libre et ${libre.freeCrans ?? FREE_CRANS} crans de dés, ${WOUND_LIMIT.secondaire} blessures avant la mort.`}</small>
    <div class="fe-gen-box"><div class="fe-gen-note"><h3>À répartir</h3><span>Points de stats : <b>${u.points}</b>, d10 libre : <b>${u.d10}</b>, crans de dés : <b>${u.libres}</b></span></div>
      <div class="fe-gen-7">${STATS.map(s => `<div><b>${SHORT[s]}</b><button type="button" class="fe-win-btn" data-pt="${s}"${u.points > 0 ? "" : " disabled"} aria-label="Ajouter un point : ${STAT_LABELS[s]}">+${s === "pv" ? 2 : 1}</button><button type="button" class="fe-win-btn" data-d10="${s}"${u.d10 > 0 ? "" : " disabled"} aria-label="Ajouter un d10 : ${STAT_LABELS[s]}">+ d10</button>${u.dice[s].map(size => dieButton(s, size, u.libres)).join("")}</div>`).join("")}</div>
      <button type="button" class="fe-win-btn" data-do="vider">Tout remettre à zéro</button> <small>Place d'abord ton d10 libre, dans n'importe quelle stat. Un clic sur un dé le réduit : d10 → d8 (1 cran), d8 → d6 (2), d6 → d4 (3). Plus il est petit, plus il réussit souvent. Ce qui reste peut aussi se placer plus tard, sur la fiche.</small></div>`;
  return `<div class="fe-gen ${foe ? "foe" : "pj"}"><main>
      ${isGM ? `<div class="fe-gen-btns fe-gen-mode">${btns("mode", { ennemi: "Ennemi", personnage: "Personnage" }, S.mode)}</div>` : ""}
      ${foe ? `<div class="fe-gen-btns">${btns("palier", TIER_TABS, String(tier))}</div>` : ""}
      <div class="fe-gen-classes">${CLASSES_BY_TIER[tier].map(k => `<button type="button" class="${k === S.classe ? "on" : ""}" data-set="classe" data-val="${esc(k)}" aria-pressed="${k === S.classe}"><img src="${esc(portrait(k))}" alt=""><b>${esc(k)}</b></button>`).join("")}</div>
      ${foe ? enemy() : char()}
      <button type="button" class="fe-win-btn gold big" data-do="creer">${foe ? (S.place ? "Créer et poser sur la carte" : "Créer l'ennemi") : "Créer le personnage"}</button></main>
    <aside>${previewHTML(S, libre)}</aside></div>`;
}

/* ------------------------------------------------------------------ */
/*  Fenêtre et création                                                */
/* ------------------------------------------------------------------ */
const setting = (key, base) => { try { const v = game.settings.get(MODULE_ID, key), n = Number(v ?? base); return Number.isFinite(n) ? n : base; } catch (e) { return base; } };
/** Ce que le joueur place librement à la création (réglages du MJ). */
const libreSettings = () => ({ freeCrans: setting("freeCrans", FREE_CRANS), freeD10: setting("freeD10", FREE_D10) });

/** Crée l'unité décrite par les choix. */
export async function createFromState(S) {
  const u = preview(S, libreSettings()), genre = genreOf(S);
  if (u.foe) return createEnemy({ classe: S.classe, parcours: S.parcours, niveau: S.niveau, nom: S.nom.trim(), difficulte: S.difficulte, croissance: S.croissance, genre, boss: S.boss, behavior: S.behavior, arme: S.arme, arme2: S.arme2, objet: S.objet, drop: S.drop, place: S.place, gen: S.gen });
  const { createUnit } = await import("./setup.js");
  // Le moteur ajoute lui-même les PV du personnage principal : on passe les stats sans ce bonus.
  const base = characterStats({ ...S, ...libreSettings() });
  const actor = await createUnit({ name: S.nom.trim() || S.classe, classe: S.classe, props: { role: S.role, genre, totals: base.totals, ...Object.assign({}, ...STATS.map(s => poolProps(s, base.dice[s]))) } });
  if (actor && S.joueur && game.user.isGM) await actor.update({ ownership: ownershipFor(actor.ownership, S.joueur) });
  return actor;
}

let App = null, app = null;

function makeGenApp() {
  const AppV2 = globalThis.foundry?.applications?.api?.ApplicationV2;
  if (!AppV2) return null;
  return class FeGenerator extends AppV2 {
    static DEFAULT_OPTIONS = { id: "fe-generator", classes: ["fe-win"], window: { title: "Créer une unité", icon: "fa-solid fa-user-plus", resizable: true }, position: { width: 1040, height: 780 } };
    state = defaultState();
    busy = false;
    get context() { return { joueurs: [...game.users].filter(u => !u.isGM).map(u => ({ id: u.id, name: u.name })), isGM: game.user.isGM, libre: libreSettings() }; }
    async _renderHTML() { return genHTML(this.state, this.context); }
    _replaceHTML(result, content) {
      const top = content.querySelector(".fe-gen main")?.scrollTop ?? 0;
      content.innerHTML = result;
      content.querySelector(".fe-gen main").scrollTop = top;
    }
    async _onFirstRender(context, options) {
      await super._onFirstRender?.(context, options);
      this.element.addEventListener("click", (ev) => this.#click(ev));
      this.element.addEventListener("input", (ev) => this.#input(ev));
      this.element.addEventListener("change", (ev) => { if (ev.target.matches("select, [type=checkbox], [name=niveau]")) this.render(); });
    }
    #input(ev) {
      const { name, type, checked, value } = ev.target, S = this.state;
      if (!name || !(name in S)) return;
      S[name] = type === "checkbox" ? checked : name === "niveau" ? Math.max(classMinLevel(S.classe), Math.min(MAX_LEVEL, Math.floor(Number(value)) || 1)) : value;
      if (name === "parcours") { S.tirage = randomGenre(spriteClassOf(pathOf(S))); S.arme = ""; }
      if (name === "genre") S.tirage = randomGenre(spriteClassOf(pathOf(S)));
      if (["niveau", "croissance", "parcours"].includes(name)) S.gen = null;
      // Pendant la frappe, seul l'aperçu est redessiné : le champ garde le curseur.
      if (["nom", "niveau"].includes(name)) this.element.querySelector(".fe-gen aside").innerHTML = previewHTML(S, libreSettings());
    }
    async #click(ev) {
      const b = ev.target.closest?.("button"), d = b?.dataset, S = this.state;
      if (!d || b.disabled) return;
      if (d.set) {
        if (d.set === "classe") chooseClass(S, d.val);
        else if (d.set === "mode") chooseMode(S, d.val);
        else S[d.set] = d.val;
        if (d.set === "role") S.des = {};
        if (d.set === "difficulte") S.gen = null;
      } else if (d.niv) { S.niveau = Math.max(classMinLevel(S.classe), Math.min(MAX_LEVEL, S.niveau + Number(d.niv))); S.gen = null; }
      else if (d.pt) S.pts = { ...S.pts, [d.pt]: (S.pts[d.pt] ?? 0) + 1 };
      else if (d.d10) S.d10 = { ...S.d10, [d.d10]: (S.d10[d.d10] ?? 0) + 1 };
      else if (d.de) S.des = { ...S.des, [d.de]: [...(S.des[d.de] ?? []), Number(d.size)] };
      else if (d.do === "boss") { S.boss = !S.boss; S.gen = null; }
      else if (d.do === "vider") Object.assign(S, { pts: {}, des: {}, d10: {} });
      else if (d.do === "relancer") S.gen = null;
      else if (d.do === "creer") return this.#create();
      else return;
      this.render();
    }
    async #create() {
      if (this.busy) return;
      this.busy = true;
      try {
        const S = this.state, actor = await createFromState(S);
        if (!actor) return;
        if (S.mode === "personnage") { await this.close(); return void actor.sheet?.render(true); }
        // Les ennemis se créent souvent par groupes : la fenêtre reste ouverte, avec un nouveau tirage.
        Object.assign(S, { gen: null, tirage: randomGenre(spriteClassOf(pathOf(S))) });
        this.render();
      } finally { this.busy = false; }
    }
  };
}

/** Ouvre la fenêtre. mode : "ennemi" ou "personnage". */
export function openGenerator(mode = "ennemi") {
  App ??= makeGenApp();
  if (!App) return;
  if (!app?.rendered) app = new App();
  app.state = { ...app.state };
  chooseMode(app.state, game.user.isGM ? mode : "personnage");
  return app.render({ force: true });
}

/** Macro « FE – Générer un ennemi ». */
export function enemyMacro() {
  if (!game.user.isGM) return ui.notifications.warn("Le générateur d'ennemis est réservé au MJ.");
  return openGenerator("ennemi");
}

/** Macro « FE – Nouvelle unité ». */
export const newUnitWindow = () => openGenerator("personnage");
