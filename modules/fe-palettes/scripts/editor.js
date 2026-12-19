/**
 * FE Palettes – éditeur des palettes (Réglages du jeu > FE Palettes > Modifier les palettes).
 * Tableau : une ligne par couleur de la palette de base, une colonne par palette.
 * Aperçu : on choisit un sprite (image ou .webm), l'éditeur montre ses couleurs et le résultat de chaque palette.
 */
import { DISPOSITIONS, MAX_COLORS, countColors, defaultData, detectBlock, normalizeData, normalizeHex, remapPixels, snapPixels } from "./core.js";
import { getData, saveData } from "./main.js";

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export function swatchesHTML(colors) {
  return `<span class="fe-pal-swatches">${colors.map(c => `<i style="background:${esc(c)}" title="${esc(c)}"></i>`).join("")}</span>`;
}

const DISPOSITION_LABELS = { friendly: "Alliés", neutral: "Neutres", hostile: "Hostiles", secret: "Secrets" };
const VIDEO = /\.(webm|mp4|m4v|ogv|ogg)$/i;

/** Lit les pixels d'une image ou de quelques images d'une vidéo (première image + 3 autres pour compter les couleurs). */
async function loadSprite(path) {
  const draw = (el, w, h) => {
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    const ctx = c.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(el, 0, 0, w, h);
    return ctx.getImageData(0, 0, w, h);
  };
  if (VIDEO.test(path.split("?")[0])) {
    const v = document.createElement("video");
    v.muted = true; v.preload = "auto"; v.crossOrigin = "anonymous"; v.src = path;
    await new Promise((res, rej) => { v.onloadeddata = res; v.onerror = () => rej(new Error(`lecture impossible : ${path}`)); });
    const w = v.videoWidth, h = v.videoHeight;
    const seek = t => new Promise(res => { v.onseeked = res; v.currentTime = t; });
    await seek(0);
    const first = draw(v, w, h);
    const frames = [first];
    if (Number.isFinite(v.duration) && v.duration > 0) {
      for (const f of [0.25, 0.5, 0.75]) { await seek(v.duration * f); frames.push(draw(v, w, h)); }
    }
    return { width: w, height: h, first, frames };
  }
  const img = new Image();
  img.crossOrigin = "anonymous";
  img.src = path;
  await img.decode();
  const first = draw(img, img.naturalWidth, img.naturalHeight);
  return { width: img.naturalWidth, height: img.naturalHeight, first, frames: [first] };
}

const { ApplicationV2 } = foundry.applications.api;

export class PaletteEditor extends ApplicationV2 {
  constructor(options = {}) {
    super(options);
    this.work = foundry.utils.deepClone(getData());
    this.sprite = null;      // { path, width, height, first, colors }
  }

  static DEFAULT_OPTIONS = {
    id: "fe-palettes-editor",
    classes: ["fe-palettes", "fe-pal-editor"],
    tag: "form",
    window: { title: "FE Palettes – palettes", icon: "fa-solid fa-palette", resizable: true },
    position: { width: 760, height: "auto" },
    form: { handler: PaletteEditor.#onSubmit, closeOnSubmit: true, submitOnChange: false },
    actions: {
      addColor: PaletteEditor.#addColor,
      removeColor: PaletteEditor.#removeColor,
      addPalette: PaletteEditor.#addPalette,
      removePalette: PaletteEditor.#removePalette,
      pickImage: PaletteEditor.#pickImage,
      addFromImage: PaletteEditor.#addFromImage,
      resetDefaults: PaletteEditor.#resetDefaults
    }
  };

  /* -------- Rendu -------- */

  async _renderHTML() {
    const d = this.work;
    const base = d.palettes[0];
    const head = d.palettes.map((p, i) => `
      <th>
        <input type="text" class="fe-pal-pname" data-p="${i}" value="${esc(p.name)}" ${i === 0 ? "title=\"Les couleurs à chercher dans les sprites\"" : ""}>
        ${i === 0 ? `<div class="fe-pal-note">couleurs à remplacer</div>` : `
        <div class="fe-pal-pmeta">
          <label title="Les couleurs hors palette passent en niveaux de gris (unité qui a déjà agi)">
            <input type="checkbox" class="fe-pal-gray" data-p="${i}" ${p.grayRest ? "checked" : ""}> griser le reste
          </label>
          <button type="button" class="fe-pal-icon" data-action="removePalette" data-p="${i}" title="Supprimer cette palette"><i class="fa-solid fa-trash"></i></button>
        </div>`}
      </th>`).join("");
    const rows = base.colors.map((_, j) => `
      <tr>
        <td class="fe-pal-num">${j + 1}</td>
        ${d.palettes.map((p, i) => `
          <td><div class="fe-pal-cell">
            <input type="color" class="fe-pal-color" data-p="${i}" data-c="${j}" value="${esc(p.colors[j])}">
            <input type="text" class="fe-pal-hex" data-p="${i}" data-c="${j}" value="${esc(p.colors[j])}" maxlength="7" spellcheck="false">
          </div></td>`).join("")}
        <td><button type="button" class="fe-pal-icon" data-action="removeColor" data-c="${j}" title="Retirer cette couleur"><i class="fa-solid fa-xmark"></i></button></td>
      </tr>`).join("");
    const empty = base.colors.length ? "" : `<tr><td colspan="${d.palettes.length + 2}" class="fe-pal-empty">Aucune couleur. Ajoute-en une, ou choisis un sprite plus bas et clique sur ses couleurs.</td></tr>`;
    const options = sel => [`<option value="">Aucune (couleurs d'origine)</option>`,
      ...d.palettes.slice(1).map(p => `<option value="${esc(p.id)}" ${p.id === sel ? "selected" : ""}>${esc(p.name)}</option>`)].join("");
    const auto = DISPOSITIONS.map(k => `
      <label>${DISPOSITION_LABELS[k]}<select class="fe-pal-auto" data-k="${k}">${options(d.auto[k])}</select></label>`).join("");

    const s = this.sprite;
    const preview = s ? `
      <div class="fe-pal-previews">
        <figure><canvas data-preview="-1"></canvas><figcaption>Original</figcaption></figure>
        ${d.palettes.slice(1).map((p, i) => `<figure><canvas data-preview="${i + 1}"></canvas><figcaption>${esc(p.name)}</figcaption></figure>`).join("")}
      </div>
      <p class="fe-pal-hint">Couleurs du sprite (clique pour l'ajouter à la palette Base) :</p>
      <div class="fe-pal-found">${s.colors.slice(0, 64).map(c => {
        const inBase = base.colors.includes(c.hex);
        return `<button type="button" class="fe-pal-chip ${inBase ? "is-in" : ""}" data-action="addFromImage" data-hex="${c.hex}" title="${c.hex} · ${c.count} px${inBase ? " · déjà dans la Base" : ""}"><i style="background:${c.hex}"></i>${c.hex}</button>`;
      }).join("")}</div>` : `<p class="fe-pal-hint">Choisis un sprite pour voir ses couleurs et le rendu de chaque palette.</p>`;

    return `
      <div class="fe-pal-body">
        <section class="fe-pal-opts">
          <label>Tolérance <input type="number" class="fe-pal-tol" min="0" max="128" step="1" value="${d.tolerance}">
            <span class="fe-pal-note">écart permis par couleur (0 = exact). 16 absorbe les petits écarts de décodage des .webm.</span></label>
          <label>Taille des pixels du dessin <select class="fe-pal-block">${[0, 1, 2, 4, 8, 16, 32].map(k => `<option value="${k}" ${d.blockSize === k ? "selected" : ""}>${k ? `${k} × ${k}` : "Détection automatique"}</option>`).join("")}</select>
            <span class="fe-pal-note">un sprite 16 px agrandi en 128 px a des pixels de 8 × 8. Chaque pixel est lu en son centre : les bords flous du décodage vidéo sont ignorés.</span></label>
          <label><input type="checkbox" class="fe-pal-pixel" ${d.pixelArt ? "checked" : ""}> Pixel art : afficher les jetons recoloriés sans lissage</label>
        </section>
        <div class="fe-pal-scroll">
          <table class="fe-pal-table">
            <thead><tr><th>#</th>${head}<th></th></tr></thead>
            <tbody>${rows}${empty}</tbody>
          </table>
        </div>
        <div class="fe-pal-buttons">
          <button type="button" data-action="addColor" ${base.colors.length >= MAX_COLORS ? "disabled" : ""}><i class="fa-solid fa-plus"></i> Couleur</button>
          <button type="button" data-action="addPalette"><i class="fa-solid fa-plus"></i> Palette</button>
        </div>
        <fieldset class="fe-pal-autobox">
          <legend>Palette automatique selon la disposition du jeton</legend>
          <div class="fe-pal-autos">${auto}</div>
          <p class="fe-pal-note">Le choix fait avec la macro passe toujours avant.</p>
        </fieldset>
        <fieldset class="fe-pal-preview">
          <legend>Aperçu</legend>
          <div class="fe-pal-buttons">
            <button type="button" data-action="pickImage"><i class="fa-solid fa-image"></i> Choisir un sprite</button>
            <span class="fe-pal-path">${s ? `${esc(s.path)} · ${s.width}×${s.height}, pixels de ${s.block} × ${s.block}` : ""}</span>
          </div>
          ${preview}
        </fieldset>
      </div>
      <footer class="form-footer">
        <button type="button" data-action="resetDefaults"><i class="fa-solid fa-rotate-left"></i> Palettes Fire Emblem</button>
        <button type="submit"><i class="fa-solid fa-floppy-disk"></i> Enregistrer</button>
      </footer>`;
  }

  _replaceHTML(result, content) {
    content.innerHTML = result;
  }

  _onFirstRender(context, options) {
    super._onFirstRender?.(context, options);
    const root = this.element;
    // Sélecteur de couleur et champ texte se suivent ; l'aperçu suit les deux.
    root.addEventListener("input", ev => {
      const el = ev.target;
      if (el.matches(".fe-pal-color")) {
        const twin = root.querySelector(`.fe-pal-hex[data-p="${el.dataset.p}"][data-c="${el.dataset.c}"]`);
        if (twin) twin.value = el.value;
      } else if (el.matches(".fe-pal-hex")) {
        const hex = normalizeHex(el.value);
        el.classList.toggle("is-bad", !hex);
        const twin = root.querySelector(`.fe-pal-color[data-p="${el.dataset.p}"][data-c="${el.dataset.c}"]`);
        if (hex && twin) twin.value = hex;
      }
      this.#collect();
      this.#drawPreviews();
    });
    root.addEventListener("change", () => { this.#collect(); this.#drawPreviews(); });
  }

  _onRender(context, options) {
    super._onRender?.(context, options);
    this.#drawPreviews();
  }

  /** Recopie le formulaire dans this.work (sans re-rendu). */
  #collect() {
    const root = this.element;
    if (!root) return;
    const d = this.work;
    const tol = Number(root.querySelector(".fe-pal-tol")?.value);
    if (Number.isFinite(tol)) d.tolerance = Math.max(0, Math.min(128, tol));
    d.pixelArt = !!root.querySelector(".fe-pal-pixel")?.checked;
    const block = Number(root.querySelector(".fe-pal-block")?.value);
    if (Number.isFinite(block)) d.blockSize = block;
    root.querySelectorAll(".fe-pal-pname").forEach(el => { const p = d.palettes[el.dataset.p]; if (p) p.name = el.value; });
    root.querySelectorAll(".fe-pal-gray").forEach(el => { const p = d.palettes[el.dataset.p]; if (p) p.grayRest = el.checked; });
    root.querySelectorAll(".fe-pal-hex").forEach(el => {
      const hex = normalizeHex(el.value);
      const p = d.palettes[el.dataset.p];
      if (hex && p) p.colors[el.dataset.c] = hex;
    });
    root.querySelectorAll(".fe-pal-auto").forEach(el => { d.auto[el.dataset.k] = el.value; });
  }

  #drawPreviews() {
    const s = this.sprite;
    if (!s || !this.element) return;
    const data = normalizeData(this.work);
    const scale = Math.max(1, Math.floor(128 / Math.max(s.width, s.height)) || 1);
    const shown = Math.min(160, Math.max(64, s.width * scale));
    const off = document.createElement("canvas");
    off.width = s.width; off.height = s.height;
    const offCtx = off.getContext("2d");
    this.element.querySelectorAll("canvas[data-preview]").forEach(cv => {
      const i = Number(cv.dataset.preview);
      const px = new Uint8ClampedArray(s.first.data);
      if (i >= 1 && data.palettes[i]) {
        snapPixels(px, s.width, s.height, data.blockSize || s.block);
        remapPixels(px, data, data.palettes[i]);
      }
      offCtx.putImageData(new ImageData(px, s.width, s.height), 0, 0);
      cv.width = shown; cv.height = Math.round(shown * s.height / s.width);
      const ctx = cv.getContext("2d");
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, cv.width, cv.height);
      ctx.drawImage(off, 0, 0, cv.width, cv.height);
    });
  }

  /* -------- Actions -------- */

  static #addColor() {
    this.#collect();
    const d = this.work;
    if (d.palettes[0].colors.length >= MAX_COLORS) return;
    const last = d.palettes[0].colors.at(-1) ?? "#ff00ff";
    d.palettes.forEach(p => p.colors.push(p.colors.at(-1) ?? last));
    this.render();
  }

  static #removeColor(event, target) {
    this.#collect();
    const j = Number(target.dataset.c);
    this.work.palettes.forEach(p => p.colors.splice(j, 1));
    this.render();
  }

  static #addPalette() {
    this.#collect();
    const d = this.work;
    d.palettes.push({ id: `palette-${Date.now().toString(36)}`, name: `Palette ${d.palettes.length}`, colors: [...d.palettes[0].colors], grayRest: false });
    this.render();
  }

  static async #removePalette(event, target) {
    this.#collect();
    const i = Number(target.dataset.p);
    if (i <= 0) return;
    const p = this.work.palettes[i];
    const ok = await foundry.applications.api.DialogV2.confirm({
      window: { title: "Supprimer la palette" },
      content: `<p>Supprimer la palette « ${esc(p.name)} » ? Les jetons qui l'utilisent reprendront leurs couleurs d'origine (ou celles de leur disposition).</p>`,
      rejectClose: false
    });
    if (!ok) return;
    this.work.palettes.splice(i, 1);
    this.render();
  }

  static #pickImage() {
    this.#collect();
    const FP = foundry.applications?.apps?.FilePicker?.implementation ?? globalThis.FilePicker;
    new FP({
      type: "imagevideo",
      current: this.sprite?.path ?? "",
      callback: async path => {
        try {
          const sp = await loadSprite(path);
          const block = (this.work.blockSize || detectBlock(sp.first.data, sp.width, sp.height)) ?? 1;
          // Couleurs lues au centre de chaque pixel du dessin, comme sur les jetons (sans les bords flous du décodage).
          const counts = new Map();
          for (const f of sp.frames) {
            const px = snapPixels(new Uint8ClampedArray(f.data), sp.width, sp.height, block);
            for (const c of countColors(px)) counts.set(c.hex, (counts.get(c.hex) ?? 0) + c.count);
          }
          const colors = [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([hex, count]) => ({ hex, count }));
          this.sprite = { path, width: sp.width, height: sp.height, first: sp.first, colors, block };
          if (colors.length > 64) ui.notifications.warn(`FE Palettes : ce sprite a ${colors.length} couleurs. Un sprite lissé ou compressé se recolore mal ; seules les 64 plus fréquentes sont listées.`);
          this.render();
        } catch (err) {
          console.error("FE Palettes |", err);
          ui.notifications.error(`FE Palettes : impossible de lire ${path}.`);
        }
      }
    }).render(true);
  }

  static #addFromImage(event, target) {
    this.#collect();
    const hex = normalizeHex(target.dataset.hex);
    const d = this.work;
    if (!hex || d.palettes[0].colors.includes(hex)) return;
    if (d.palettes[0].colors.length >= MAX_COLORS) return ui.notifications.warn(`FE Palettes : ${MAX_COLORS} couleurs au plus.`);
    d.palettes.forEach(p => p.colors.push(hex));
    this.render();
  }

  static async #resetDefaults() {
    const ok = await foundry.applications.api.DialogV2.confirm({
      window: { title: "Palettes Fire Emblem" },
      content: "<p>Remplacer toutes les palettes par les 4 palettes d'unité de Fire Emblem GBA (Base = Ally, Ennemie, Neutre, Grisé), 15 couleurs chacune ? Rien n'est enregistré tant que tu ne cliques pas sur Enregistrer.</p>",
      rejectClose: false
    });
    if (!ok) return;
    this.work = defaultData();
    this.render();
  }

  static async #onSubmit() {
    this.#collect();
    const names = this.work.palettes.map(p => p.name.trim().toLowerCase());
    if (new Set(names).size !== names.length) ui.notifications.warn("FE Palettes : deux palettes portent le même nom ; la macro prendra la première.");
    await saveData(this.work);
    ui.notifications.info("FE Palettes : palettes enregistrées.");
  }
}

