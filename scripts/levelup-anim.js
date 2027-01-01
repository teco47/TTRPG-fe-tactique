/**
 * FE Tactique – animation de montée de niveau (maquette B1 validée par Teco le 29/11/2026).
 * Bandeau « Niveau supérieur », portrait en biais, réserves de d6 qui roulent ligne par ligne :
 * chaque 6 s'allume dès qu'il tombe et fait aussitôt gagner sa ligne (+1, +2 en PV).
 * Jouée chez tous les joueurs (socket), cadrage du portrait réglé par acteur (flag levelPortrait).
 * Message de chat avec bouton quand une unité atteint 100 EXP.
 */
import { DIE_GAIN, drawPools } from "./dice.js";
import { MODULE_ID, STATS, STAT_LABELS, isUnitActor, propsOf, propPath, feChannel } from "./config.js";
import { playSound, preloadSounds } from "./sounds.js";

/** Canal de socket, lu à l'usage (module ou système). */
const channel = () => feChannel();
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const DialogV2 = () => foundry.applications.api.DialogV2;

export const DEFAULT_FRAME = { img: "", zoom: 1, x: 0, y: 0, flip: false };
const W = 960, H = 540;

/* ------------------------------------------------------------------ */
/*  Calculs purs (testés hors Foundry)                                 */
/* ------------------------------------------------------------------ */

/** Haut de la jauge : 60 PV / 30 pour les stats, agrandi si la nouvelle valeur s'en approche. */
export function gaugeMax(stat, value) {
  const base = stat === "pv" ? 60 : 30;
  return Math.max(base, Math.ceil((value * 1.25) / 10) * 10);
}

/**
 * Chronologie des dés (secondes depuis le début du lancer) : chaque dé part un peu après le précédent,
 * il atterrit 0,5 s plus tard. Au-delà d'une vingtaine de dés, l'écart se resserre.
 */
export function diceTimeline(rows, { start = 0.1, roll = 0.5 } = {}) {
  const total = rows.reduce((a, r) => a + r.dice.length, 0);
  const step = total > 0 ? Math.min(0.075, 1.8 / total) : 0.075;
  let d = start;
  const out = rows.map(r => r.dice.map(({ v, s }) => { const x = { v, s, hit: v === s, d, land: d + roll }; d += step; return x; }));
  const end = total ? d - step + roll : start;
  return { dice: out, end };
}

/** Données de l'animation à partir du résultat de computeLevelUp. */
export function levelAnimData({ name, className, level, before, res, dice, img, frame }) {
  const rows = STATS.map(s => {
    const o = Number(before?.[s] ?? 0);
    return { key: s, label: STAT_LABELS[s], o, gain: Number(res.gains[s] ?? 0), max: gaugeMax(s, o + Number(res.gains[s] ?? 0)), dice: [...(dice[s] ?? [])] };
  });
  return {
    name, className: className ?? "", from: level, to: res.newLevel, img: img ?? "", frame: { ...DEFAULT_FRAME, ...(frame ?? {}) },
    rows, hits: res.hits, diceCount: rows.reduce((a, r) => a + r.dice.length, 0),
    points: rows.reduce((a, r) => a + r.gain, 0), pm: res.pm, pmMalchance: res.pmMalchance, pmPalier: res.pmPalier
  };
}

/* ------------------------------------------------------------------ */
/*  Rendu                                                              */
/* ------------------------------------------------------------------ */

/** Contour de chaque dé (30 × 30) : losange du d10 et du d8, carré du d6, triangle du d4 ; y : hauteur du chiffre. */
const DIE_SHAPES = {
  10: { d: "M15 1 29 12 15 29 1 12Z", y: 18.5, f: 12 }, 8: { d: "M15 1 29 15 15 29 1 15Z", y: 20, f: 14 },
  6: { d: "M4 2H26a2 2 0 0 1 2 2V26a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Z", y: 21, f: 17 }, 4: { d: "M15 2 29 27H1Z", y: 24, f: 14 }
};
const dieHTML = ({ v, s, hit, d }) => {
  const k = DIE_SHAPES[s] ?? DIE_SHAPES[6];
  return `<i class="fe-lva-die d${s}${hit ? " six" : ""}" style="--d:${d.toFixed(3)}s"><svg viewBox="0 0 30 30"><path d="${k.d}"/><text x="15" y="${k.y}" font-size="${k.f}">${v}</text></svg></i>`;
};
const pct = (x) => `${Math.max(0, Math.min(100, x * 100)).toFixed(2)}%`;

/** Style de l'image du portrait selon le cadrage. */
export function portraitStyle(frame) {
  const f = { ...DEFAULT_FRAME, ...(frame ?? {}) };
  return `height:${(Number(f.zoom) * 100).toFixed(1)}%;transform:translate(-50%,-50%) translate(${Number(f.x)}px,${Number(f.y)}px) scaleX(${f.flip ? -1 : 1})`;
}

/** HTML de la scène 960 × 540. final : valeurs déjà augmentées (aperçu fixe). */
export function stageHTML(data, { final = false } = {}) {
  const tl = diceTimeline(data.rows);
  const img = data.img ? `<img class="fe-lva-img" src="${esc(data.img)}" style="${portraitStyle(data.frame)}" draggable="false">` : "";
  const rows = data.rows.map((r, i) => {
    const n = final ? r.o + r.gain : r.o;
    return `<div class="fe-lva-row" data-i="${i}"><i class="fe-lva-flash"></i><span class="fe-lva-lab">${esc(r.label)}</span>
      <span class="fe-lva-dice">${tl.dice[i].map(x => dieHTML(x)).join("")}</span>
      <span class="fe-lva-bar"><i class="b0" style="width:${pct(r.o / r.max)}"></i><i class="b1" style="left:${pct(r.o / r.max)};width:${final ? pct(r.gain / r.max) : 0}"></i></span>
      <span class="fe-lva-num${final && r.gain ? " up" : ""}">${n}</span><span class="fe-lva-gain">${final && r.gain ? `▲ +${r.gain}` : ""}</span></div>`;
  }).join("");
  return `<div class="fe-lva-por">${img}</div><div class="fe-lva-stripe"></div>
  <div class="fe-lva-head"><h3>${esc(data.name)}</h3><p>${esc(data.className)}</p></div>
  <div class="fe-lva-lvl"><span>Niv</span><span class="old">${data.from}</span><span class="arr">▶</span><span class="new">${data.to}</span></div>
  <div class="fe-lva-panel">${rows}</div>
  <div class="fe-lva-note"${final ? "" : " hidden"}>${noteHTML(data)}</div>
  <div class="fe-lva-sweep"><b>Niveau supérieur</b></div>`;
}

function noteHTML(d) {
  const pal = d.pmPalier ? ` + ${d.pmPalier} de palier` : "";
  return `<b>${d.hits}</b> dé${d.hits > 1 ? "s" : ""} réussi${d.hits > 1 ? "s" : ""} sur ${d.diceCount} · maîtrise <b>+${d.pm} PM</b> (${d.pmMalchance} de malchance${pal})`;
}

/* ------------------------------------------------------------------ */
/*  Lecture de l'animation                                             */
/* ------------------------------------------------------------------ */

let current = null;

/** Durée du jingle par défaut (assets/sounds/niveau.ogg), si celle du son n'est pas connue à temps. */
export const JINGLE_DURATION = 2.26;
/** Pure : moment (s depuis le début de l'animation) où les dés commencent à rouler : après le jingle et l'arrivée du panneau. */
export function rollStart(jingle) {
  const d = Number(jingle);
  return Math.max(1.8, (Number.isFinite(d) && d > 0 ? d : 0) + 0.15);
}

/** Joue l'animation sur ce poste, une fois le jingle et le son de point chargés (2,5 s au plus). Renvoie une promesse résolue à la fermeture. */
export async function playLevelAnim(data) {
  if (!globalThis.document) return;
  let on = true;
  try { on = game.settings.get(MODULE_ID, "sounds_on"); } catch (e) { /* hors Foundry */ }
  if (on) await Promise.race([Promise.all([preloadSounds("niveau"), preloadSounds("point")]), new Promise(r => setTimeout(r, 2500))]);
  return startLevelAnim(data);
}

function startLevelAnim(data) {
  current?.close();
  const root = document.createElement("div");
  root.className = "fe-lva-overlay";
  root.innerHTML = `<div class="fe-lva-box"><div class="fe-lva-stage">${stageHTML(data)}</div></div><div class="fe-lva-hint">Clic pour fermer</div>`;
  document.body.appendChild(root);
  const box = root.querySelector(".fe-lva-box"), stage = root.querySelector(".fe-lva-stage");
  const fit = () => {
    const k = Math.min(window.innerWidth * 0.86 / W, window.innerHeight * 0.86 / H);
    box.style.width = `${W * k}px`; box.style.height = `${H * k}px`; stage.style.setProperty("--k", k);
  };
  fit();
  window.addEventListener("resize", fit);
  const timers = [];
  const later = (s, f) => timers.push(setTimeout(f, Math.max(0, s) * 1000));
  const t0 = performance.now();
  const sound = (kind) => { try { return playSound(kind, { local: true }); } catch (e) { return undefined; } };
  let resolve;
  const done = new Promise(r => { resolve = r; });
  const close = () => {
    if (!root.isConnected) return;
    timers.forEach(clearTimeout);
    window.removeEventListener("resize", fit);
    root.classList.add("out");
    setTimeout(() => root.remove(), 350);
    if (current?.root === root) current = null;
    resolve();
  };
  root.addEventListener("click", close);
  current = { root, close };
  void stage.offsetWidth;
  stage.classList.add("on");

  // Jingle dès le début ; les dés roulent une fois le jingle terminé.
  const jingle = sound("niveau");
  const known = jingle ? Promise.race([
    Promise.resolve(jingle).then(s => (Number.isFinite(s?.duration) && s.duration > 0 ? s.duration : JINGLE_DURATION)).catch(() => JINGLE_DURATION),
    new Promise(r => setTimeout(() => r(JINGLE_DURATION), 1200))
  ]) : Promise.resolve(0);
  known.then(d => {
    if (!root.isConnected) return;
    const at = rollStart(d) - (performance.now() - t0) / 1000;
    later(at, () => roll(stage, data, later, sound, close));
  });
  return done;
}

/** Lance les dés et les gains (temps relatifs au début du lancer). */
function roll(stage, data, later, sound, close) {
  stage.classList.add("roll");
  const tl = diceTimeline(data.rows);
  const rowEls = [...stage.querySelectorAll(".fe-lva-row")];
  data.rows.forEach((r, i) => {
    let cum = 0;
    const el = rowEls[i];
    tl.dice[i].forEach(x => {
      if (!x.hit) return;
      later(x.land, () => {
        cum += DIE_GAIN;
        const num = el.querySelector(".fe-lva-num"), gain = el.querySelector(".fe-lva-gain");
        const bump = (n, c) => { n.classList.remove(c); void n.offsetWidth; n.classList.add(c); };
        bump(el, "hit");
        sound("point");
        num.textContent = r.o + cum; num.classList.add("up"); bump(num, "tick");
        gain.textContent = `▲ +${cum}`; bump(gain, "tick");
        el.querySelector(".b1").style.width = pct(cum / r.max);
      });
    });
  });
  later(tl.end + 0.4, () => { const n = stage.querySelector(".fe-lva-note"); n.hidden = false; n.classList.add("in"); });
  let hold = 4;
  try { hold = Number(game.settings.get(MODULE_ID, "levelAnimHold") ?? 4); } catch (e) { /* hors Foundry */ }
  if (hold > 0) later(tl.end + 0.4 + hold, close);
}

/** Joue l'animation chez tous les joueurs connectés. */
export function broadcastLevelAnim(data) {
  try { if (!game.settings.get(MODULE_ID, "levelAnim")) return; } catch (e) { /* réglage absent */ }
  game.socket.emit(channel(), { type: "levelAnim", data });
  return playLevelAnim(data);
}

export function handleLevelAnimMessage(msg) {
  if (msg?.type !== "levelAnim") return false;
  playLevelAnim(msg.data);
  return true;
}

/* ------------------------------------------------------------------ */
/*  Cadrage du portrait                                                */
/* ------------------------------------------------------------------ */

export function frameOf(actor) {
  return { ...DEFAULT_FRAME, ...(actor?.getFlag?.(MODULE_ID, "levelPortrait") ?? actor?.flags?.[MODULE_ID]?.levelPortrait ?? {}) };
}

export function portraitImg(actor, frame = frameOf(actor)) {
  return frame.img || actor?.img || actor?.prototypeToken?.texture?.src || "";
}

/** Exemple de données pour l'aperçu : stats actuelles, un lancer tiré au hasard. */
function sampleData(actor, frame, unit, computeLevelUp) {
  const pools = {};
  for (const s of STATS) pools[s] = unit?.dice?.[s] ?? [10];
  const dice = drawPools(pools);
  const level = Number(unit?.level ?? 1);
  const res = computeLevelUp(level, dice);
  return levelAnimData({ name: actor.name, className: unit?.className, level, before: unit?.base, res, dice, img: portraitImg(actor, frame), frame });
}

/** Fenêtre de cadrage : image, zoom, position (curseurs ou glisser), miroir, aperçu. Enregistré dans le flag levelPortrait. */
export async function portraitDialog(actor, { readUnit, computeLevelUp }) {
  actor ??= canvas?.tokens?.controlled?.[0]?.actor ?? game.user.character;
  if (!isUnitActor(actor)) return ui.notifications.warn("Sélectionne une unité FE.");
  if (!actor.isOwner) return ui.notifications.warn("Tu ne peux cadrer que le portrait de tes unités.");
  const unit = readUnit(actor);
  let frame = frameOf(actor);
  const preview = () => { const d = sampleData(actor, frame, unit, computeLevelUp); return stageHTML(d, { final: true }); };
  const content = `<div class="fe-lva-cfg">
    <div class="fe-lva-mini"><div class="fe-lva-stage fe-lva-static">${preview()}</div></div>
    <p class="hint">Glisse le portrait dans l'aperçu pour le déplacer, molette pour zoomer.</p>
    <div class="form-group"><label>Image</label><div class="form-fields"><input type="text" name="img" value="${esc(frame.img)}" placeholder="${esc(actor.img)}"><button type="button" data-fe="pick" title="Choisir un fichier"><i class="fas fa-file-image"></i></button></div></div>
    <div class="form-group"><label>Zoom</label><div class="form-fields"><input type="range" name="zoom" min="0.3" max="3" step="0.05" value="${frame.zoom}"><output name="zoomOut">${Math.round(frame.zoom * 100)} %</output></div></div>
    <div class="form-group"><label>Horizontal</label><div class="form-fields"><input type="range" name="x" min="-500" max="500" step="1" value="${frame.x}"></div></div>
    <div class="form-group"><label>Vertical</label><div class="form-fields"><input type="range" name="y" min="-500" max="500" step="1" value="${frame.y}"></div></div>
    <div class="form-group"><label>Miroir</label><div class="form-fields"><input type="checkbox" name="flip" ${frame.flip ? "checked" : ""}></div></div>
    <div class="fe-lva-cfg-btns"><button type="button" data-fe="reset"><i class="fas fa-rotate-left"></i> Réinitialiser</button><button type="button" data-fe="play"><i class="fas fa-play"></i> Voir l'animation</button></div>
  </div>`;

  const result = await DialogV2().wait({
    window: { title: `Portrait de montée de niveau – ${actor.name}` },
    position: { width: 560 },
    content,
    buttons: [
      { action: "save", label: "Enregistrer", icon: "fas fa-check", default: true, callback: () => "save" },
      { action: "cancel", label: "Annuler" }
    ],
    render: (event, dialog) => {
      const el = dialog.element ?? dialog;
      const form = el.querySelector(".fe-lva-cfg");
      const mini = el.querySelector(".fe-lva-mini"), st = mini.querySelector(".fe-lva-stage");
      const k = () => mini.clientWidth / W;
      const sync = () => {
        st.style.setProperty("--k", k());
        const img = st.querySelector(".fe-lva-img");
        const src = portraitImg(actor, frame);
        if (img && img.getAttribute("src") !== src) img.setAttribute("src", src);
        if (img) img.setAttribute("style", portraitStyle(frame));
        form.querySelector("[name=zoomOut]").textContent = `${Math.round(frame.zoom * 100)} %`;
      };
      const read = () => {
        const q = (n) => form.querySelector(`[name=${n}]`);
        frame = { img: q("img").value.trim(), zoom: Number(q("zoom").value), x: Number(q("x").value), y: Number(q("y").value), flip: q("flip").checked };
        sync();
      };
      const write = () => {
        const q = (n) => form.querySelector(`[name=${n}]`);
        q("img").value = frame.img; q("zoom").value = frame.zoom; q("x").value = frame.x; q("y").value = frame.y; q("flip").checked = frame.flip;
        sync();
      };
      form.addEventListener("input", read);
      form.addEventListener("change", read);
      requestAnimationFrame(sync);
      // Glisser et molette sur l'aperçu
      let drag = null;
      mini.addEventListener("pointerdown", (ev) => { drag = { x: ev.clientX, y: ev.clientY, fx: frame.x, fy: frame.y }; mini.setPointerCapture(ev.pointerId); });
      mini.addEventListener("pointermove", (ev) => {
        if (!drag) return;
        frame.x = Math.round(drag.fx + (ev.clientX - drag.x) / k());
        frame.y = Math.round(drag.fy + (ev.clientY - drag.y) / k());
        write();
      });
      mini.addEventListener("pointerup", () => { drag = null; });
      mini.addEventListener("wheel", (ev) => {
        ev.preventDefault();
        frame.zoom = Math.max(0.3, Math.min(3, Math.round((frame.zoom - Math.sign(ev.deltaY) * 0.05) * 100) / 100));
        write();
      }, { passive: false });
      form.querySelector("[data-fe=reset]").addEventListener("click", () => { frame = { ...DEFAULT_FRAME }; write(); });
      form.querySelector("[data-fe=play]").addEventListener("click", () => playLevelAnim(sampleData(actor, frame, unit, computeLevelUp)));
      form.querySelector("[data-fe=pick]").addEventListener("click", () => {
        const FP = foundry.applications?.apps?.FilePicker?.implementation ?? globalThis.FilePicker;
        new FP({ type: "image", current: frame.img || actor.img, callback: (path) => { form.querySelector("[name=img]").value = path; read(); } }).render(true);
      });
    },
    rejectClose: false
  }).catch(() => null);
  if (result !== "save") return;
  await actor.update({ [`flags.${MODULE_ID}.levelPortrait`]: frame });
  ui.notifications.info(`${actor.name} : portrait de montée de niveau enregistré.`);
}

/* ------------------------------------------------------------------ */
/*  100 EXP : message avec bouton                                       */
/* ------------------------------------------------------------------ */

/** Pure : faut-il annoncer une montée de niveau ? (passage à 100 EXP, ou encore ≥ 100 après une montée) */
export function levelUpReady(oldExp, newExp, levelChanged = false) {
  return Number(newExp) >= 100 && (Number(oldExp) < 100 || levelChanged);
}

async function announce(actor) {
  const exp = Number(propsOf(actor)?.exp ?? 0);
  const content = `<div class="fe-chat fe-exp fe-levelup-ready">
    <h3>${esc(actor.name)} peut monter de niveau !</h3>
    <p>EXP : <b>${exp}</b> / 100.</p>
    <button type="button" class="fe-levelup-btn" data-actor="${esc(actor.uuid)}"><i class="fas fa-angles-up"></i> Monter de niveau</button>
  </div>`;
  return ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor }), content, flags: { [MODULE_ID]: { levelReady: actor.uuid } } });
}

const running = new Set();

export function registerLevelHooks(levelUp) {
  Hooks.on("preUpdateActor", (actor, changes, options) => {
    if (!isUnitActor(actor)) return;
    options.feOldExp = Number(propsOf(actor)?.exp ?? 0);
  });
  Hooks.on("updateActor", (actor, changes, options, userId) => {
    if (userId !== game.user.id || !isUnitActor(actor)) return;
    const exp = foundry.utils.getProperty(changes, propPath("exp"));
    if (exp === undefined || options.feOldExp === undefined) return;
    const lvlChanged = foundry.utils.getProperty(changes, propPath("niveau")) !== undefined;
    if (levelUpReady(options.feOldExp, exp, lvlChanged)) announce(actor);
  });
  globalThis.document?.addEventListener("click", async (ev) => {
    const btn = ev.target?.closest?.(".fe-levelup-btn");
    if (!btn) return;
    ev.preventDefault();
    const actor = await fromUuid(btn.dataset.actor);
    if (!actor) return ui.notifications.warn("Unité introuvable.");
    if (!actor.isOwner && !game.user.isGM) return ui.notifications.warn(`Seul le joueur de ${actor.name} ou le MJ peut lancer la montée de niveau.`);
    if (Number(propsOf(actor)?.exp ?? 0) < 100) return ui.notifications.info(`${actor.name} n'a plus 100 EXP : la montée de niveau a déjà été faite.`);
    if (running.has(actor.uuid)) return;
    running.add(actor.uuid);
    try { await levelUp(actor); } finally { running.delete(actor.uuid); }
  });
}
