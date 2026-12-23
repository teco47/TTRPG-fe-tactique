/**
 * FE Tactique – boutique (macro « FE – Boutique ») : onglets, liste des articles, vendeur, acheteur, comparaison, achat.
 * Le MJ choisit ce qui est en vente et en quelle quantité (bouton Préparer), puis ouvre la boutique aux joueurs.
 * L'onglet Forge répare et améliore les armes des unités et du convoi (règles : forge-rules.js).
 * L'onglet Matériaux montre les quantités du convoi ; le MJ les change.
 * L'or vient du convoi. Les armes et objets vont à l'unité choisie, les matériaux au convoi.
 * Le stock est un réglage du monde : un achat est toujours traité par le poste du MJ, un à la fois.
 */
import { MODULE_ID, MODULE_PATH, WEAPONS, TOMES, STAVES, OBJECTS, RANKS, WEAPON_TYPES, propsOf, propPath, unitPortrait } from "./config.js";
import { readUnit, readWeapon, equippedWeapon, weaponRestriction, itemCategory } from "./engine.js";
import { applyOperations } from "./socket.js";
import { armyActors } from "./experience.js";
import { findConvoy } from "./convoi.js";
import { MATERIALS } from "./camp-rules.js";
import { stockItem, stockOps, materialImg } from "./camp.js";
import { FORGE_MATERIALS, FORGE_MAX, BROKEN_HEAL, DESTROYED_STAVES, forgeText, workCost, workProblem } from "./forge-rules.js";
import { catalogItemData } from "./setup.js";
import { classSprite } from "./sprites.js";
import { onPanelRefresh } from "./unit-panel.js";

const esc = (v) => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const gold = (n) => `${String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, " ")} or`;
const minus = (n) => String(n).replace("-", "−");
/** Stock illimité. */
export const UNLIMITED = -1;

export const SHELVES = {
  armes:  { label: "Armurerie", vendeur: "Le forgeron",    sprite: "Brute",  icon: "fa-solid fa-khanda" },
  bazar:  { label: "Bazar",     vendeur: "La colporteuse", sprite: "Scribe", icon: "fa-solid fa-flask" },
  marche: { label: "Marché",    vendeur: "Le maraîcher",   sprite: "Voleur", icon: "fa-solid fa-apple-whole" }
};

/** La forge est un rayon sans articles : on y apporte ses armes. */
export const TABS = { ...SHELVES, forge: { label: "Forge", vendeur: "Le forgeron", sprite: "Brute", icon: "fa-solid fa-hammer" } };
/** Onglet des quantités du convoi : ni vendeur ni prix, toujours visible. */
export const STOCK_TAB = "materiaux";
export const CONVOY = "convoi";

/* ------------------------------------------------------------------ */
/*  Calculs purs                                                       */
/* ------------------------------------------------------------------ */

/** Articles possibles d'un rayon. Les boosters, les gemmes, les balistes (sans prix) et les armes personnelles ne s'achètent pas. */
export function catalogOf(shelf) {
  if (shelf === "armes") return [...WEAPONS, ...TOMES].filter(w => RANKS.includes(w.rang) && w.prix > 0).map(w => ({ nom: w.nom, prix: w.prix, rang: w.rang }));
  if (shelf === "bazar") return [
    ...OBJECTS.filter(o => o.effetCle !== "booster" && !o.nom.startsWith("Gemme")).map(o => ({ nom: o.nom, prix: o.prix, effet: `${o.effet}${o.uses > 1 ? `, ${o.uses} utilisations` : ""}` })),
    ...STAVES.map(s => ({ nom: s.nom, prix: s.prix, effet: `Sceptre ${s.rang}. ${s.effet}`, rang: s.rang }))
  ];
  if (shelf === "marche") return Object.entries(MATERIALS).map(([nom, m]) => ({ nom, ...m }));
  return [];
}
export const shelfOf = (name) => Object.keys(SHELVES).find(s => catalogOf(s).some(a => a.nom === name)) ?? null;

/** Stock proposé la première fois ; le MJ le change ensuite. */
export function defaultStock() {
  const out = { Potion: UNLIMITED, Concoction: 3, Antidote: 2, Torche: 2, "Clé": 2, Soin: UNLIMITED };
  for (const w of [...WEAPONS, ...TOMES]) if (["E", "D"].includes(w.rang)) out[w.nom] = w.base || w.rang === "E" ? UNLIMITED : 1;
  for (const [n, m] of Object.entries(MATERIALS)) out[n] = m.prix === 30 ? UNLIMITED : m.prix === 100 ? 2 : m.effet === "Aliment" ? 5 : 3;
  return out;
}

/** Boutique remise au propre : { ouverte, stock: { nom: quantité ou -1 }, vendeurs: { rayon: { nom, img, phrase, ferme } } }. */
export function cleanShop(raw) {
  const src = raw?.stock ?? defaultStock(), stock = {};
  for (const [n, q] of Object.entries(src)) if (Number.isFinite(Number(q)) && shelfOf(n)) stock[n] = Number(q) < 0 ? UNLIMITED : Math.floor(Number(q));
  const vendeurs = Object.fromEntries(Object.keys(TABS).map(k => { const v = raw?.vendeurs?.[k] ?? {}; return [k, { nom: String(v.nom ?? ""), img: String(v.img ?? ""), phrase: String(v.phrase ?? ""), ferme: v.ferme === true }]; }));
  return { ouverte: raw?.ouverte === true, stock, vendeurs };
}

/** Ce qui empêche un achat, ou null. */
export function purchaseProblem(shop, name, or) {
  const shelf = shelfOf(name), art = catalogOf(shelf).find(a => a.nom === name), q = shop.stock[name];
  if (!art || q === undefined || shop.vendeurs[shelf].ferme) return "Cet article n'est pas en vente.";
  if (q === 0) return "Article épuisé.";
  if (or < art.prix) return "Pas assez d'or au convoi.";
  return null;
}

/** Comparaison d'une arme de la boutique avec l'arme équipée : [{ n, a, b, d, bon }]. Sans rien à comparer : []. */
export function compareWeapons(eq, w) {
  if (!eq || !w || w.cat === "sceptre" || eq.cat === "sceptre") return [];
  const row = (n, a, b, low = false) => ({ n, a: minus(a), b: minus(b), d: b - a, bon: low ? b < a : b > a });
  return [row("Puissance", eq.pui, w.pui), row("Précision", eq.prec, w.prec), row("Critique", eq.crit, w.crit), row("Poids", eq.poids, w.poids, true), row("Durabilité", eq.dur, w.dur)];
}

/** Ce que dit le vendeur. */
export function sellerLine({ merci = "", art = null, stock, or = 0, raison = "", unite = "", shelf = "armes", phrase = "" }) {
  if (merci) return `Merci ! ${merci} saura s'en servir.`;
  if (!art) return "Je n'ai rien à vendre pour l'instant.";
  if (stock === 0) return `${art.nom} ? Tout est parti, repasse après la prochaine bataille.`;
  if (or < art.prix) return `${art.nom}, c'est ${gold(art.prix)}. Ta bourse est trop légère.`;
  if (raison) return `${art.nom} ? Belle pièce, mais ${unite} ne peut pas s'en servir.`;
  return phrase || { armes: `${art.nom} ? Bon choix.`, bazar: `${art.nom} : on regrette toujours de ne pas en avoir pris.`, marche: `${art.nom}, arrivage du jour !` }[shelf];
}

/* ------------------------------------------------------------------ */
/*  Lecture et achat                                                   */
/* ------------------------------------------------------------------ */
const getShop = () => { try { return cleanShop(game.settings.get(MODULE_ID, "shop")); } catch (e) { return cleanShop(null); } };
const saveShop = (shop) => game.settings.set(MODULE_ID, "shop", cleanShop(shop));
const convoyGold = () => Number(propsOf(findConvoy())?.or ?? 0);

/** Données d'un article neuf, prêtes à créer. */
function newItem(name) {
  const data = catalogItemData(name);
  if (data?.flags?.[MODULE_ID]) delete data.flags[MODULE_ID].catalog;
  return data;
}

/** Achat (poste du MJ) : tout est revérifié sur l'état à jour, puis l'or, le stock et l'objet changent. */
let queue = Promise.resolve();
export function runPurchase({ name, buyer }) {
  queue = queue.then(async () => {
    const shop = getShop(), convoy = findConvoy(), actor = game.actors.get(buyer), shelf = shelfOf(name);
    const problem = !convoy ? "Aucun convoi dans ce monde." : shelf !== "marche" && !actor ? "Unité introuvable." : purchaseProblem(shop, name, convoyGold());
    if (problem) return void ui.notifications.warn(`Achat refusé (${name}) : ${problem}`);
    const prix = catalogOf(shelf).find(a => a.nom === name).prix;
    const ops = shelf === "marche" ? stockOps(convoy.uuid, { [name]: 1 }, (n) => stockItem(convoy, n)) : [{ op: "createItems", uuid: actor.uuid, data: [newItem(name)] }];
    await convoy.update({ [propPath("or")]: convoyGold() - prix });
    if (shop.stock[name] !== UNLIMITED) { shop.stock[name] -= 1; await saveShop(shop); }
    await applyOperations(ops);
    await ChatMessage.create({ content: `<div class="fe-chat"><p>${esc(shelf === "marche" ? "Le convoi" : actor.name)} reçoit <b>${esc(name)}</b> pour ${gold(prix)}.</p></div>` });
  }).catch(err => console.error(`${MODULE_ID} | achat`, err));
  return queue;
}

/** Réparation ou forge (poste du MJ). n : niveau de forge vu par le joueur, pour qu'un double clic ne forge pas deux fois. */
export function runForge({ holder, item: itemId, kind, n }) {
  queue = queue.then(async () => {
    const convoy = findConvoy(), actor = holder === CONVOY ? convoy : armyActors().find(a => a.id === holder), item = actor?.items.get(itemId);
    const w = item ? readWeapon(item) : null, stock = (name) => Number(propsOf(stockItem(convoy, name))?.uses ?? 0);
    if (!convoy || !w || !["reparer", "forger"].includes(kind) || w.forge !== n) return;
    const problem = getShop().vendeurs.forge.ferme ? "La forge est absente de cette étape." : workProblem(w, kind, { or: convoyGold(), stock });
    if (problem) return void ui.notifications.warn(`Travail refusé (${w.label}) : ${problem}`);
    const cost = workCost(w, kind), label = kind === "forger" ? `${w.name} +${w.forge + 1}` : w.label;
    await convoy.update({ [propPath("or")]: convoyGold() - cost.or });
    await applyOperations([
      ...stockOps(convoy.uuid, Object.fromEntries(Object.entries(cost.mats).map(([m, q]) => [m, -q])), (m) => stockItem(convoy, m)),
      { op: "update", uuid: item.uuid, data: kind === "forger" ? { [propPath("forge")]: w.forge + 1 } : { [propPath("dur")]: w.durMax } }
    ]);
    const paid = [...Object.entries(cost.mats).map(([m, q]) => `${q} × ${m}`), gold(cost.or)].join(", ");
    await ChatMessage.create({ content: `<div class="fe-chat"><p>${esc(actor === convoy ? "Convoi" : actor.name)} : <b>${esc(label)}</b> ${kind === "forger" ? "sort de la forge" : "est réparée"} (${esc(paid)}).</p></div>` });
  }).catch(err => console.error(`${MODULE_ID} | forge`, err));
  return queue;
}

/** Quantité d'un matériau fixée par le MJ, dans la même file que les achats. */
export function setMaterial(name, value) {
  const target = Math.max(0, Math.floor(Number(value)) || 0);
  queue = queue.then(async () => {
    const convoy = findConvoy();
    if (!game.user.isGM || !convoy || !(name in MATERIALS)) return;
    const current = Number(propsOf(stockItem(convoy, name))?.uses ?? 0);
    await applyOperations(stockOps(convoy.uuid, { [name]: target - current }, (n) => stockItem(convoy, n)));
  }).catch(err => console.error(`${MODULE_ID} | matériaux`, err));
  return queue;
}

/* ------------------------------------------------------------------ */
/*  Affichage                                                          */
/* ------------------------------------------------------------------ */

/** Icône et arme lue d'un article (gardées en mémoire : le catalogue ne change pas pendant la partie). */
const cache = new Map();
function details(name, shelf) {
  if (!cache.has(name)) {
    const data = shelf === "marche" ? null : catalogItemData(name), w = data ? readWeapon({ ...data, id: name }) : null;
    const generic = !data?.img || data.img.startsWith("icons/svg/");
    const icon = shelf === "marche" ? materialImg(name) : w && generic ? `${MODULE_PATH}/assets/icons/${WEAPON_TYPES[w.type]?.icon}` : data?.img;
    cache.set(name, { w, icon });
  }
  return cache.get(name);
}

const seller = (shop, shelf) => {
  const v = shop.vendeurs[shelf], d = TABS[shelf];
  return { nom: v.nom || d.vendeur, img: v.img || classSprite(d.sprite)?.portrait || "icons/svg/mystery-man.svg", phrase: v.phrase };
};

/** Contenu de la fenêtre. S : { tab, sel, buyer, choix, edit, merci, arme, travail }. */
export function shopHTML(S, { shop, units, or, isGM = false, convoyCount = () => 0, convoy = null }) {
  const shelves = Object.keys(TABS).filter(k => S.edit || !shop.vendeurs[k].ferme);
  const materials = S.tab === STOCK_TAB;
  if (!materials && !shelves.includes(S.tab)) S.tab = shelves[0] ?? "armes";
  const gm = isGM ? `<button type="button" class="fe-win-btn${S.edit ? " on" : ""}" data-do="edit" aria-pressed="${!!S.edit}">Préparer</button><button type="button" class="fe-win-btn${shop.ouverte ? " on" : ""}" data-do="ouvrir" aria-pressed="${shop.ouverte}">${shop.ouverte ? "Ouverte aux joueurs" : "Ouvrir aux joueurs"}</button>` : "";
  const nav = `<nav class="fe-shop-tabs">${shelves.map(k => `<button type="button" class="${k === S.tab ? "on" : ""}" data-rayon="${k}" aria-pressed="${k === S.tab}"><i class="${TABS[k].icon}"></i> ${TABS[k].label}</button>`).join("")}<button type="button" class="${materials ? "on" : ""}" data-rayon="${STOCK_TAB}" aria-pressed="${materials}"><i class="fa-solid fa-boxes-stacked"></i> Matériaux</button><span class="fe-shop-gm">${gm}<b>${gold(or)}</b></span></nav>`;
  if (materials) return `<div class="fe-shop">${nav}${materialsHTML({ count: convoyCount, isGM, convoy })}</div>`;
  const shelf = S.tab, arms = shelf === "armes", all = shelves.length ? catalogOf(shelf) : [], list = S.edit ? all : all.filter(a => shop.stock[a.nom] !== undefined);
  const art = list.find(a => a.nom === S.sel) ?? list[0] ?? null;
  S.sel = art?.nom ?? "";
  const forge = shelf === "forge", fromConvoy = forge && !!convoy && (S.buyer === CONVOY || !units.length);
  const actor = fromConvoy ? null : units.find(a => a.id === S.buyer) ?? units[0] ?? null, unit = actor ? readUnit(actor) : null;
  S.buyer = fromConvoy ? CONVOY : actor?.id ?? "";
  const F = forge && !S.edit ? forgeParts(S, { holder: actor ?? (fromConvoy ? convoy : null), or, stock: convoyCount, phrase: shop.vendeurs.forge.phrase, ferme: !shelves.length }) : null;
  const cannot = (a) => { const { w } = details(a.nom, shelf); return w && unit ? weaponRestriction(unit, w) : null; };
  const raison = art ? cannot(art) : null, problem = !art ? "Rien à acheter." : shelf !== "marche" && !actor ? "Aucune unité dans l'armée." : purchaseProblem(shop, art.nom, or);
  const v = seller(shop, shelf), cur = shop.vendeurs[shelf];
  const heads = S.edit ? "" : arms ? ["Rang", "Pui", "Préc", "Crit", "Poids", "Dur"].map(h => `<span class="n">${h}</span>`).join("") : `<span>Effet</span>`;
  const row = (a) => {
    const { w, icon } = details(a.nom, shelf), q = shop.stock[a.nom], off = !S.edit && (q === 0 || cannot(a));
    const vals = S.edit ? "" : arms ? [a.rang, w.pui, w.prec, minus(w.crit), w.poids, w.dur].map(x => `<span class="n">${x}</span>`).join("") : `<span>${esc(a.effet)}</span>`;
    if (S.edit) return `<div class="fe-shop-row"><img src="${esc(icon)}" alt=""><label><input type="checkbox" data-vente="${esc(a.nom)}"${q === undefined ? "" : " checked"}> <b>${esc(a.nom)}</b>${a.rang ? ` (${a.rang})` : ""}</label>
      <label>Stock <input type="number" min="0" data-stock="${esc(a.nom)}" value="${q === undefined || q === UNLIMITED ? "" : q}" placeholder="illimité"></label><b class="p">${gold(a.prix)}</b></div>`;
    return `<button type="button" class="fe-shop-row${a === art ? " on" : ""}${off ? " off" : ""}" data-article="${esc(a.nom)}" aria-pressed="${a === art}"><img src="${esc(icon)}" alt=""><b>${esc(a.nom)}</b>${vals}<span class="n">${q === UNLIMITED ? "∞" : q === 0 ? "épuisé" : `× ${q}`}</span><b class="p">${gold(a.prix)}</b></button>`;
  };
  const talk = S.edit
    ? `<div class="fe-shop-edit"><label>Vendeur <input type="text" data-vendeur="nom" value="${esc(cur.nom)}" placeholder="${esc(TABS[shelf].vendeur)}"></label><label>Portrait <span><input type="text" data-vendeur="img" value="${esc(cur.img)}" placeholder="Sprite de classe"><button type="button" class="fe-win-btn" data-do="image" aria-label="Choisir une image"><i class="fa-solid fa-folder-open"></i></button></span></label>
        <label class="w">Phrase <input type="text" data-vendeur="phrase" value="${esc(cur.phrase)}" placeholder="Phrases automatiques"></label><label class="w"><input type="checkbox" data-vendeur="ferme"${cur.ferme ? " checked" : ""}> Ce rayon est absent de cette étape</label></div>`
    : `<h2>${esc(v.nom)}</h2><p role="status">« ${esc(F ? F.dit : sellerLine({ merci: S.merci, art, stock: shop.stock[art?.nom], or, raison, unite: actor?.name, shelf, phrase: v.phrase }))} »</p>`;
  return `<div class="fe-shop">${nav}
    ${F ? F.centre : forge ? `<section class="fe-forge"><p class="fe-win-empty">La forge n'a pas de stock à régler. Tu peux changer le forgeron ci-dessous, ou retirer la forge de cette étape.</p></section>` : `<section class="fe-shop-list ${S.edit ? "edit" : shelf}"><div class="fe-shop-row head"><span></span><span>Article</span>${heads}<span class="n">Stock</span><span class="p">Prix</span></div><div class="fe-shop-scroll">${list.map(row).join("") || `<p class="fe-win-empty">Rien à vendre ici.</p>`}</div></section>`}
    <div class="fe-shop-face"><img src="${esc(v.img)}" alt="${esc(v.nom)}"></div><section class="fe-shop-talk">${talk}</section>
    <aside>${actor ? `<button type="button" class="fe-shop-buyer" data-do="choix" aria-expanded="${!!S.choix}" title="Changer de personnage"><img src="${esc(unitPortrait(actor))}" alt=""><span><b>${esc(actor.name)}</b><small>${esc(unit.className)} niveau ${unit.level}</small></span><i class="fa-solid fa-chevron-${S.choix ? "up" : "down"}"></i></button>` : fromConvoy ? `<button type="button" class="fe-shop-buyer" data-do="choix" aria-expanded="${!!S.choix}" title="Changer de personnage"><img src="${esc(CONVOY_IMG)}" alt=""><span><b>Convoi</b><small>Armes en réserve</small></span><i class="fa-solid fa-chevron-${S.choix ? "up" : "down"}"></i></button>` : `<div class="fe-shop-buyer">Aucune unité</div>`}
      ${S.choix ? `<div class="fe-shop-units">${units.map(a => `<button type="button" class="${a === actor ? "on" : ""}" data-acheteur="${esc(a.id)}" aria-pressed="${a === actor}"><img src="${esc(unitPortrait(a))}" alt=""><b>${esc(a.name)}</b></button>`).join("")}${forge && convoy ? `<button type="button" class="${fromConvoy ? "on" : ""}" data-acheteur="${CONVOY}" aria-pressed="${fromConvoy}"><img src="${esc(CONVOY_IMG)}" alt=""><b>Convoi</b></button>` : ""}</div>` : F ? F.cote : forge ? "<div></div><div></div>" : `${inventoryHTML(actor)}${detailHTML({ art, shelf, unit, raison, actor, convoyCount })}`}
      <div class="fe-shop-pay">${F ? F.bouton : forge ? "" : `<button type="button" class="fe-win-btn gold" data-do="acheter"${problem || S.edit ? " disabled" : ""} title="${esc(problem ?? "")}">${art ? `Acheter pour ${gold(art.prix)}` : "Acheter"}</button>`}</div></aside></div>`;
}

/* ------------------------------------------------------------------ */
/*  Onglet Forge                                                       */
/* ------------------------------------------------------------------ */
const CONVOY_IMG = "icons/svg/chest.svg";
const weaponIcon = (img, type) => (!img || img.startsWith("icons/svg/") ? `${MODULE_PATH}/assets/icons/${WEAPON_TYPES[type]?.icon}` : img);

/** L'arme telle qu'elle serait avec d'autres valeurs (forge, dur) : mêmes calculs qu'en combat. */
const variant = (item, changes) => readWeapon({ id: item.id, uuid: item.uuid, name: item.name, type: item.type, flags: item.flags, system: { ...(item.system?.toObject?.() ?? propsOf(item)), ...changes } });

function forgeStats(w) {
  if (w.cat !== "sceptre") return { Puissance: w.pui, "Précision": w.prec, Critique: w.crit, Poids: w.poids, "Portée max": w.porMax };
  return { ...(w.soin ? { "PV soignés": w.broken && BROKEN_HEAL.includes(w.effetCle) ? Math.floor(w.soin / 2) : w.soin } : {}), Protection: w.bonusDef };
}

/** Pur : ce que change un travail, [{ n, a, b }]. */
export function workChanges(item, kind) {
  const w = variant(item, {}), after = variant(item, kind === "forger" ? { forge: w.forge + 1 } : { dur: w.durMax });
  const a = { ...(kind === "reparer" ? { "Durabilité": w.dur } : {}), ...forgeStats(w) }, b = { "Durabilité": after.dur, ...forgeStats(after) };
  return Object.keys(a).filter(k => a[k] !== b[k]).map(k => ({ n: k, a: minus(a[k]), b: minus(b[k]) }));
}

function smithLine({ merci, w, kind, problem, phrase }) {
  if (merci) return merci;
  if (!w) return "Montre-moi une arme, je verrai ce que je peux faire.";
  if (problem) return w.broken && DESTROYED_STAVES.includes(w.effetCle) && w.cat === "sceptre" ? "Il n'en reste que des copeaux. Je ne peux rien en faire." : problem;
  if (phrase) return phrase;
  if (kind === "forger") return w.broken ? "Brisée, le bonus de forge ne servira qu'une fois réparée." : `Je peux la passer en +${w.forge + 1}. Marché conclu ?`;
  return w.broken ? "Brisée ? J'ai vu pire. Donne-moi une heure." : "Un coup de meule et on n'en parle plus.";
}

/** Morceaux de la fenêtre pour la forge : { centre, cote, bouton, dit }. */
function forgeParts(S, { holder, or, stock, phrase, ferme }) {
  const items = ferme ? [] : [...(holder?.items ?? [])].filter(i => ["arme", "tome", "sceptre"].includes(itemCategory(i)));
  const arms = items.map(i => ({ i, w: readWeapon(i) })).sort((a, b) => b.w.equipped - a.w.equipped);
  const cur = arms.find(a => a.i.id === S.arme) ?? arms[0] ?? null, w = cur?.w ?? null;
  S.arme = cur?.i.id ?? "";
  const work = (kind) => ({ kind, problem: workProblem(w, kind, { or, stock }), cost: workCost(w, kind), done: kind === "forger" ? w.forge >= FORGE_MAX : w.dur >= w.durMax });
  const works = w ? [work("reparer"), work("forger")] : [];
  // Une arme abîmée propose d'abord la réparation si elle est brisée, sinon la forge.
  if (!["reparer", "forger"].includes(S.travail)) S.travail = w?.broken || w?.forge >= FORGE_MAX ? "reparer" : "forger";
  const op = works.find(o => o.kind === S.travail) ?? null, need = op && !op.done ? op.cost.mats : {};
  const title = (o) => (o.kind === "reparer" ? "Réparer" : o.done ? "Forge au maximum" : `Forger en +${w.forge + 1}`);
  const card = (o) => `<button type="button" class="fe-forge-op${o === op ? " on" : ""}" data-travail="${o.kind}" aria-pressed="${o === op}"><span class="t"><b>${title(o)}</b>${o.done ? "" : `<b class="p">${gold(o.cost.or)}</b>`}</span>
      <small>${o.done ? (o.kind === "forger" ? "Quatre forges, c'est le maximum." : "Déjà en parfait état.") : o.kind === "reparer" ? "Remet la durabilité au maximum." : w.broken ? "Bonus suspendu tant qu'elle est brisée." : "Améliore l'arme pour de bon."}</small>
      ${o.done ? "" : workChanges(cur.i, o.kind).map(l => `<span class="l"><span>${l.n}</span><span>${l.a}</span> → <b>${l.b}</b></span>`).join("")}
      <span class="m">${o.done ? "" : Object.entries(o.cost.mats).map(([n, q]) => `<span class="${stock(n) < q ? "ko" : "ok"}"><img src="${esc(materialImg(n))}" alt=""> ${esc(n)} × ${q}</span>`).join("")}</span></button>`;
  const e = w?.cat === "arme" ? "e" : ""; // une arme, un tome, un sceptre
  const pct = w ? Math.round(Math.min(1, w.dur / Math.max(1, w.durMax)) * 100) : 0, low = pct <= 25;
  const centre = !w ? `<section class="fe-forge"><p class="fe-win-empty">${ferme ? "Aucun marchand à cette étape." : "Aucune arme à travailler ici."}</p></section>` : `<section class="fe-forge">
    <header><img src="${esc(weaponIcon(cur.i.img, w.type))}" alt=""><span class="g"><b>${esc(w.label)}</b><small>${esc(WEAPON_TYPES[w.type]?.label)}, rang ${esc(w.rang)} · ${w.broken ? `brisé${e}` : w.forge ? `forgé${e} ${w.forge} fois` : `jamais forgé${e}`}</small></span>
      <span class="d"><span>Durabilité <b>${w.dur} / ${w.durMax}</b></span><i class="${low ? "low" : ""}"><i style="width:${pct}%"></i></i></span></header>
    <ol aria-label="Forge ${w.forge} sur ${FORGE_MAX}">${[1, 2, 3, 4].map(n => `<li class="${n <= w.forge ? "ok" : n === w.forge + 1 ? "next" : ""}"><b>+${n}</b><span>${forgeText(w.type, n)}</span></li>`).join("")}</ol>
    <div class="fe-forge-ops">${works.map(card).join("")}</div></section>`;
  const cote = `<section class="fe-shop-inv"><h3>Inventaire</h3><div class="fe-shop-scroll">${arms.map(a => `<button type="button" class="${a === cur ? "on" : ""}" data-arme="${esc(a.i.id)}" aria-pressed="${a === cur}"><img src="${esc(weaponIcon(a.i.img, a.w.type))}" alt=""><b>${esc(a.w.label)}</b><span class="${a.w.dur / Math.max(1, a.w.durMax) <= 0.25 ? "low" : ""}">${a.w.broken ? (a.w.cat === "arme" ? "Brisée" : "Brisé") : `${a.w.dur}/${a.w.durMax}`}</span></button>`).join("") || `<p class="fe-win-empty">Aucune arme</p>`}</div></section>
    <section class="fe-forge-mats"><h3>Matériaux de forge <small>au convoi</small></h3>${Object.entries(FORGE_MATERIALS).map(([n, use]) => { const q = need[n], h = stock(n); return `<div class="${q ? (h < q ? "need ko" : "need ok") : ""}"><img src="${esc(materialImg(n))}" alt=""><span><b>${esc(n)}</b><small>${esc(use)}</small></span><b class="q">${q ? `${h} / ${q}` : h}</b></div>`; }).join("")}</section>`;
  return { centre, cote, dit: smithLine({ merci: S.merci, w, kind: S.travail, problem: op?.problem, phrase }),
    bouton: `<button type="button" class="fe-win-btn gold" data-do="travailler"${!op || op.problem ? " disabled" : ""} title="${esc(op?.problem ?? "")}">${!op || op.done ? "Rien à faire" : `${title(op)} pour ${gold(op.cost.or)}`}</button>` };
}


/** Quantité de chaque matériau au convoi : champs pour le MJ, lecture pour les joueurs. */
function materialsHTML({ count, isGM, convoy }) {
  if (!convoy) return `<section class="fe-shop-stock"><p class="fe-win-empty">Aucun convoi dans ce monde : le MJ le crée avec la macro « FE – Convoi ».</p></section>`;
  return `<section class="fe-shop-stock">${Object.entries(MATERIALS).map(([n, m]) => `<label><img src="${esc(materialImg(n))}" alt=""><span><b>${esc(n)}</b><small>${esc(m.effet)}</small></span>${isGM
    ? `<input type="number" min="0" step="1" data-materiau="${esc(n)}" value="${count(n)}" aria-label="Quantité : ${esc(n)}">` : `<b class="q">${count(n)}</b>`}</label>`).join("")}</section>`;
}

function inventoryHTML(actor) {
  const items = [...(actor?.items ?? [])].filter(i => ["arme", "tome", "sceptre", "objet"].includes(itemCategory(i)));
  const eq = (i) => propsOf(i).equipee === true || propsOf(i).equipee === "true";
  return `<section class="fe-shop-inv"><h3>Inventaire</h3><div class="fe-shop-scroll">${items.sort((a, b) => eq(b) - eq(a)).map(i => {
    const p = propsOf(i), w = readWeapon(i), n = w ? `${w.dur}/${w.durMax}` : p.uses_max ? `${p.uses}/${p.uses_max}` : "";
    const icon = w && (!i.img || i.img.startsWith("icons/svg/")) ? `${MODULE_PATH}/assets/icons/${WEAPON_TYPES[w.type]?.icon}` : i.img;
    return `<div><img src="${esc(icon)}" alt=""><b>${esc(i.name)}</b>${eq(i) ? `<em>Équipée</em>` : ""}<span>${n}</span></div>`;
  }).join("") || `<p class="fe-win-empty">Vide</p>`}</div></section>`;
}

function detailHTML({ art, shelf, unit, raison, actor, convoyCount }) {
  if (!art) return `<section class="fe-shop-info"></section>`;
  const { w, icon } = details(art.nom, shelf), eq = unit ? equippedWeapon(unit) : null, rows = compareWeapons(eq, w);
  const data = w ? propsOf(catalogItemData(art.nom)) : null, kind = w ? `${WEAPON_TYPES[w.type]?.label}, rang ${w.rang}` : shelf === "marche" ? "Matériau" : "Objet";
  const own = shelf === "marche" ? convoyCount(art.nom) : [...(actor?.items ?? [])].filter(i => i.name === art.nom).length;
  const note = raison ? `${actor.name} : ${raison}.` : shelf === "marche" ? `Va au convoi, qui en a déjà ${own}.` : own ? `${actor.name} en a déjà ${own}.` : "";
  return `<section class="fe-shop-info"><header><img src="${esc(icon)}" alt=""><span><b>${esc(art.nom)}</b><small>${esc(kind)}</small></span></header>
    ${rows.length ? `<table><thead><tr><th></th><th>Équipée</th><th>Boutique</th><th>Écart</th></tr></thead><tbody>${rows.map(r => `<tr><th scope="row">${r.n}</th><td>${r.a}</td><td><b>${r.b}</b></td><td class="${r.d ? (r.bon ? "up" : "down") : ""}">${r.d ? `${r.d > 0 ? "+" : "−"}${Math.abs(r.d)}` : "="}</td></tr>`).join("")}<tr><th scope="row">Portée</th><td>${reach(eq)}</td><td><b>${reach(w)}</b></td><td></td></tr></tbody></table>`
      : w && w.cat !== "sceptre" ? `<p>Puissance ${w.pui}, précision ${w.prec}, critique ${minus(w.crit)}, poids ${w.poids}, portée ${reach(w)}.</p>` : ""}
    ${art.effet || data?.effet ? `<p>${esc(art.effet ?? data.effet)}</p>` : ""}${note ? `<p class="note">${esc(note)}</p>` : ""}</section>`;
}
const reach = (w) => (w.porMin === w.porMax ? `${w.porMin}` : `${w.porMin}-${w.porMax}`);

/* ------------------------------------------------------------------ */
/*  Fenêtre                                                            */
/* ------------------------------------------------------------------ */
let App = null, app = null;

function makeShopApp() {
  const AppV2 = globalThis.foundry?.applications?.api?.ApplicationV2;
  if (!AppV2) return null;
  return class FeShop extends AppV2 {
    static DEFAULT_OPTIONS = { id: "fe-shop", classes: ["fe-win"], window: { title: "Boutique", icon: "fa-solid fa-store", resizable: true }, position: { width: 1120, height: 740 } };
    state = { tab: "armes", sel: "", buyer: game.user.character?.id ?? "", choix: false, edit: false, merci: "", arme: "", travail: "" };
    async _renderHTML() {
      const convoy = findConvoy();
      const units = armyActors().sort((a, b) => Number(b.isOwner) - Number(a.isOwner) || a.name.localeCompare(b.name, "fr"));
      return shopHTML(this.state, { shop: getShop(), units, or: convoyGold(), isGM: game.user.isGM, convoy, convoyCount: (n) => Number(propsOf(stockItem(convoy, n))?.uses ?? 0) });
    }
    _replaceHTML(result, content) {
      const key = `${this.state.tab}:${this.state.edit}`, top = this.scrollKey === key ? content.querySelector(".fe-shop-list .fe-shop-scroll")?.scrollTop ?? 0 : 0;
      this.scrollKey = key;
      content.innerHTML = result;
      const list = content.querySelector(".fe-shop-list .fe-shop-scroll");
      if (list) list.scrollTop = top;
    }
    async _onFirstRender(context, options) {
      await super._onFirstRender?.(context, options);
      this.element.addEventListener("click", (ev) => this.#click(ev));
      this.element.addEventListener("change", (ev) => this.#change(ev));
    }
    async #click(ev) {
      const b = ev.target.closest?.("button"), d = b?.dataset, S = this.state;
      if (!d || b.disabled) return;
      if (d.rayon) Object.assign(S, { tab: d.rayon, sel: "", merci: "", choix: false });
      else if (d.arme) Object.assign(S, { arme: d.arme, travail: "", merci: "" });
      else if (d.travail) Object.assign(S, { travail: d.travail, merci: "" });
      else if (d.article) Object.assign(S, { sel: d.article, merci: "" });
      else if (d.acheteur) Object.assign(S, { buyer: d.acheteur, choix: false, merci: "", arme: "", travail: "" });
      else if (d.do === "choix") S.choix = !S.choix;
      else if (d.do === "edit") S.edit = !S.edit;
      else if (d.do === "ouvrir") { const shop = getShop(); await saveShop({ ...shop, ouverte: !shop.ouverte }); }
      else if (d.do === "image") return this.#pickImage();
      else if (d.do === "acheter") {
        const convoy = findConvoy();
        if (!convoy) return ui.notifications.warn("Aucun convoi dans ce monde : le MJ le crée avec la macro « FE – Convoi ».");
        S.merci = S.tab === "marche" ? "Le convoi" : game.actors.get(S.buyer)?.name ?? "";
        b.disabled = true; // un double clic n'achète pas deux fois
        await applyOperations([{ op: "shop", uuid: convoy.uuid, name: S.sel, buyer: S.buyer }]);
      } else if (d.do === "travailler") {
        const convoy = findConvoy(), item = (S.buyer === CONVOY ? convoy : game.actors.get(S.buyer))?.items.get(S.arme), w = item ? readWeapon(item) : null;
        if (!convoy || !w) return;
        b.disabled = true;
        await applyOperations([{ op: "forge", uuid: convoy.uuid, holder: S.buyer, item: S.arme, kind: S.travail, n: w.forge }]);
        S.merci = S.travail === "forger" ? `Et voilà : ${w.name} +${w.forge + 1}. Ne la perds pas !` : `${w.label}, comme neuve.`;
      } else return;
      this.render();
    }
    async #change(ev) {
      const t = ev.target, d = t.dataset ?? {}, shop = getShop();
      if (d.materiau) {
        t.value = Math.max(0, Math.floor(Number(t.value)) || 0);
        return setMaterial(d.materiau, t.value);
      }
      if (d.vente) { if (t.checked) shop.stock[d.vente] = UNLIMITED; else delete shop.stock[d.vente]; }
      else if (d.stock) {
        shop.stock[d.stock] = t.value === "" ? UNLIMITED : Math.max(0, Math.floor(Number(t.value)) || 0);
        t.closest(".fe-shop-row").querySelector("[data-vente]").checked = true;
      } else if (d.vendeur) shop.vendeurs[this.state.tab][d.vendeur] = t.type === "checkbox" ? t.checked : t.value.trim();
      else return;
      await saveShop(shop);
    }
    #pickImage() {
      const FP = foundry.applications.apps?.FilePicker?.implementation ?? globalThis.FilePicker;
      new FP({ type: "image", callback: async (path) => { const shop = getShop(); shop.vendeurs[this.state.tab].img = path; await saveShop(shop); this.render(); } }).render(true);
    }
  };
}

/** Macro « FE – Boutique » : ouvre ou ferme la fenêtre. Un joueur ne l'ouvre que si le MJ a ouvert la boutique. */
export function shopWindow() {
  App ??= makeShopApp();
  if (!App) return;
  if (app?.rendered) return app.close();
  if (!game.user.isGM && !getShop().ouverte) return ui.notifications.warn("La boutique est fermée pour l'instant.");
  app = new App();
  return app.render({ force: true });
}

function onShopChange(raw) {
  const open = cleanShop(raw).ouverte;
  if (!game.user.isGM) {
    // Le MJ ouvre ou ferme la boutique : la fenêtre des joueurs suit.
    if (open && !wasOpen && !app?.rendered) shopWindow();
    else if (!open && app?.rendered) app.close();
  }
  wasOpen = open;
  // Pendant la préparation, les champs gardent déjà la saisie : les redessiner ferait perdre un clic.
  if (app?.rendered && !app.state.edit) app.render();
}
let wasOpen = false;

export function registerShop() {
  game.settings.register(MODULE_ID, "shop", { scope: "world", config: false, type: Object, default: {}, onChange: onShopChange });
  Hooks.once("ready", () => { wasOpen = getShop().ouverte; });
  // Une quantité en cours de saisie ne doit pas être remplacée sous les doigts.
  onPanelRefresh(() => { if (app?.rendered && !app.state.edit && !app.element.querySelector("[data-materiau]:focus")) app.render(); });
}
