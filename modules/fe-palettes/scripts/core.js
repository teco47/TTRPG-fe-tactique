/**
 * FE Palettes – fonctions pures (sans Foundry), partagées par le shader, l'éditeur et les tests.
 *
 * Données (réglage monde "data") :
 * {
 *   tolerance: 16,          // écart toléré par couleur, en unités 0-255 (décodage vidéo, gestion des couleurs)
 *   blockSize: 0,           // taille d'un pixel du dessin dans l'image (8 pour un sprite 16 px agrandi en 128) ; 0 = détection
 *   pixelArt: true,         // affichage sans lissage des jetons recoloriés
 *   palettes: [             // palettes[0] = palette de base : les couleurs à chercher dans les sprites
 *     { id: "base", name: "Base", colors: ["#17edf7", …], grayRest: false },
 *     { id: "ennemie", name: "Ennemie", colors: ["#ff9c8c", …], grayRest: false }, …
 *   ],
 *   auto: { friendly: "", neutral: "", hostile: "", secret: "" } // palette selon la disposition ("" = aucune)
 * }
 * Toutes les palettes ont autant de couleurs que la base : la couleur n°i de la base devient la couleur n°i de la palette.
 */

export const MAX_COLORS = 32;
export const BASE_ID = "base";
export const DISPOSITIONS = ["friendly", "neutral", "hostile", "secret"];

/**
 * Palettes proposées au premier lancement : les 4 palettes d'unité de Fire Emblem GBA (Ally, Enemy, Neutral, Gray),
 * couleur par couleur. La Base reprend les valeurs exactes lues dans les sprites FE Tactique (palette Ally décodée
 * depuis les .webm, à 4 au plus des valeurs GBA) ; les remplaçantes sont les valeurs GBA de référence.
 */
export const FE_PALETTES = [
  //  contour   violet    acier     acier clair brun     cuir      peau      bleu 4    bleu 3    bleu 2    bleu 1    rouge     jaune     sol       blanc
  ["#403637", "#584678", "#8eb6e6", "#d7e7f0", "#705f60", "#ae8e57", "#f7f7ce", "#383690", "#374fe0", "#269ef5", "#17edf7", "#e70f16", "#f7f73f", "#7e866f", "#f8f8f8"],
  ["#403838", "#684860", "#c0a8b8", "#e0e0e0", "#706060", "#b09058", "#f8f8d0", "#602820", "#a83028", "#e01010", "#f85048", "#38d030", "#f8f840", "#808870", "#f8f8f8"],
  ["#384038", "#385038", "#98c880", "#d8f8b8", "#585850", "#a08840", "#f8f8c0", "#205010", "#089000", "#18d010", "#50f838", "#0078c8", "#e0f828", "#808870", "#f8f8f8"],
  ["#403838", "#404040", "#787878", "#b8b8b8", "#505050", "#808080", "#c8c8c8", "#484848", "#585858", "#989898", "#b8b8b8", "#707070", "#c8c8c8", "#808870", "#d0d0d0"]
];

export function defaultData() {
  const [ally, enemy, neutral, gray] = FE_PALETTES;
  return {
    tolerance: 16,
    blockSize: 0,
    pixelArt: true,
    palettes: [
      { id: BASE_ID, name: "Base", colors: [...ally], grayRest: false },
      { id: "ennemie", name: "Ennemie", colors: [...enemy], grayRest: false },
      { id: "neutre", name: "Neutre", colors: [...neutral], grayRest: false },
      { id: "grise", name: "Grisé", colors: [...gray], grayRest: false }
    ],
    auto: { friendly: "", neutral: "", hostile: "", secret: "" }
  };
}

/** "#AbC" / "abcdef" / "#abcdef" → "#abcdef" ; null si invalide. */
export function normalizeHex(value) {
  let s = String(value ?? "").trim().replace(/^#/, "").toLowerCase();
  if (/^[0-9a-f]{3}$/.test(s)) s = s.split("").map(c => c + c).join("");
  return /^[0-9a-f]{6}$/.test(s) ? `#${s}` : null;
}

export function hexToRgb(hex) {
  const h = normalizeHex(hex) ?? "#000000";
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function rgbToHex(r, g, b) {
  return "#" + [r, g, b].map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
}

export function slugify(name) {
  return String(name ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "palette";
}

/** Remet des données lues (ou abîmées) d'aplomb : base en tête, même nombre de couleurs partout, ids uniques. */
export function normalizeData(raw) {
  const def = defaultData();
  const src = raw && typeof raw === "object" ? raw : def;
  const tol = Number(src.tolerance);
  const out = {
    tolerance: Number.isFinite(tol) ? Math.max(0, Math.min(128, tol)) : def.tolerance,
    blockSize: [0, 1, 2, 4, 8, 16, 32].includes(Number(src.blockSize)) ? Number(src.blockSize) : 0,
    pixelArt: src.pixelArt !== false,
    palettes: [],
    auto: {}
  };
  const list = Array.isArray(src.palettes) && src.palettes.length ? src.palettes : def.palettes;
  const baseColors = (Array.isArray(list[0]?.colors) ? list[0].colors : [])
    .map(normalizeHex).filter(Boolean).slice(0, MAX_COLORS);
  const used = new Set();
  list.forEach((p, i) => {
    const name = String(p?.name ?? "").trim() || (i === 0 ? "Base" : `Palette ${i}`);
    let id = i === 0 ? BASE_ID : slugify(p?.id || name);
    if (i > 0 && id === BASE_ID) id = "base-2";
    let unique = id, k = 2;
    while (used.has(unique)) unique = `${id}-${k++}`;
    used.add(unique);
    const colors = baseColors.map((c, j) => (i === 0 ? c : normalizeHex(p?.colors?.[j]) ?? c));
    out.palettes.push({ id: unique, name, colors, grayRest: i > 0 && !!p?.grayRest });
  });
  for (const d of DISPOSITIONS) {
    const v = String(src.auto?.[d] ?? "");
    out.auto[d] = out.palettes.some(p => p.id === v && p.id !== BASE_ID) ? v : "";
  }
  return out;
}

/** Retrouve une palette par id ou par nom (sans tenir compte de la casse ni des accents). */
export function findPalette(data, key) {
  if (key == null || key === "") return null;
  const k = slugify(key);
  return data.palettes.find(p => p.id === key) ?? data.palettes.find(p => p.id === k || slugify(p.name) === k) ?? null;
}

/** Palette à afficher pour un jeton : choix posé par la macro, sinon celle de sa disposition. null = couleurs d'origine. */
export function resolvePaletteId(data, flagValue, disposition) {
  if (flagValue === BASE_ID) return null; // « couleurs d'origine » forcé
  const chosen = findPalette(data, flagValue);
  if (chosen) return chosen.id === BASE_ID ? null : chosen.id;
  const key = { 1: "friendly", 0: "neutral", [-1]: "hostile", [-2]: "secret" }[disposition];
  return (key && data.auto[key]) || null;
}

/** Une palette ne change rien si elle ne grise pas et si toutes ses couleurs sont celles de la base. */
export function isIdentity(data, palette) {
  if (!palette || palette.id === BASE_ID) return true;
  if (palette.grayRest) return false;
  return palette.colors.every((c, i) => c === data.palettes[0].colors[i]);
}

/** Valeurs des uniformes du shader (couleurs en 0-1). */
export function buildUniforms(data, palette) {
  const base = data.palettes[0].colors;
  const count = Math.min(base.length, MAX_COLORS);
  const from = new Float32Array(MAX_COLORS * 3);
  const to = new Float32Array(MAX_COLORS * 3);
  for (let i = 0; i < count; i++) {
    hexToRgb(base[i]).forEach((v, c) => { from[i * 3 + c] = v / 255; });
    hexToRgb(palette.colors[i]).forEach((v, c) => { to[i * 3 + c] = v / 255; });
  }
  return { uFrom: from, uTo: to, uCount: count, uTol: data.tolerance / 255, uGray: palette.grayRest ? 1 : 0 };
}

/**
 * Même calcul que le shader, sur des pixels RGBA non prémultipliés (aperçu de l'éditeur, tests).
 * Chaque pixel prend la couleur de la palette dont la couleur de base est la plus proche, si l'écart est dans la tolérance.
 */
export function remapPixels(pixels, data, palette) {
  const u = buildUniforms(data, palette);
  const tol = data.tolerance;
  const from = [], to = [];
  for (let i = 0; i < u.uCount; i++) {
    from.push(hexToRgb(data.palettes[0].colors[i]));
    to.push(hexToRgb(palette.colors[i]));
  }
  for (let p = 0; p < pixels.length; p += 4) {
    if (pixels[p + 3] === 0) continue;
    const r = pixels[p], g = pixels[p + 1], b = pixels[p + 2];
    let best = tol, hit = -1;
    for (let i = 0; i < from.length; i++) {
      const d = Math.hypot(r - from[i][0], g - from[i][1], b - from[i][2]);
      if (d <= best) { best = d; hit = i; }
    }
    if (hit >= 0) [pixels[p], pixels[p + 1], pixels[p + 2]] = to[hit];
    else if (palette.grayRest) {
      const l = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
      pixels[p] = pixels[p + 1] = pixels[p + 2] = l;
    }
  }
  return pixels;
}

/** Couleurs d'une image (pixels assez opaques), de la plus fréquente à la plus rare. */
export function countColors(pixels, minAlpha = 128) {
  const counts = new Map();
  for (let p = 0; p < pixels.length; p += 4) {
    if (pixels[p + 3] < minAlpha) continue;
    const hex = rgbToHex(pixels[p], pixels[p + 1], pixels[p + 2]);
    counts.set(hex, (counts.get(hex) ?? 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([hex, count]) => ({ hex, count }));
}

export const BLOCK_SIZES = [32, 16, 8, 4, 2];

/**
 * Taille d'un pixel du dessin dans l'image : le plus grand k (32…2) tel que l'image soit faite de carrés k×k
 * unis, alignés sur le coin haut gauche. On compare la luminance et l'opacité : le navigateur décode les .webm
 * (YUV 4:2:0) avec une chrominance lissée, mais la luminance reste exacte pixel par pixel.
 * Renvoie 1 si l'image n'est pas agrandie, null si elle est vide (vidéo pas encore décodée).
 */
export function detectBlock(pixels, width, height, { lumaTol = 12, maxOff = 0.03 } = {}) {
  let opaque = 0;
  for (let p = 3; p < pixels.length; p += 4) if (pixels[p] >= 128) opaque++;
  if (!opaque) return null;
  const luma = p => 0.299 * pixels[p] + 0.587 * pixels[p + 1] + 0.114 * pixels[p + 2];
  for (const k of BLOCK_SIZES) {
    if (width % k || height % k || width / k < 2 || height / k < 2) continue;
    // Pixels qui s'écartent du centre de leur carré ; quelques-uns sont tolérés (couleurs saturées écrêtées au décodage).
    const limit = Math.max(1, Math.floor(opaque * maxOff));
    let off = 0;
    for (let by = 0; off <= limit && by < height; by += k) {
      for (let bx = 0; off <= limit && bx < width; bx += k) {
        const c = ((by + (k >> 1)) * width + bx + (k >> 1)) * 4;
        const on = pixels[c + 3] >= 128, y0 = luma(c);
        for (let y = by; y < by + k; y++) {
          for (let x = bx; x < bx + k; x++) {
            const p = (y * width + x) * 4;
            if ((pixels[p + 3] >= 128) !== on || (on && Math.abs(luma(p) - y0) > lumaTol)) off++;
          }
        }
      }
    }
    if (off <= limit) return k;
  }
  return 1;
}

/** Donne à chaque carré k×k la couleur de son centre (même lecture que le shader), alpha compris. */
export function snapPixels(pixels, width, height, k) {
  if (!(k > 1)) return pixels;
  const src = pixels.slice();
  for (let y = 0; y < height; y++) {
    const cy = Math.min(height - 1, Math.floor(y / k) * k + (k >> 1));
    for (let x = 0; x < width; x++) {
      const cx = Math.min(width - 1, Math.floor(x / k) * k + (k >> 1));
      const p = (y * width + x) * 4, c = (cy * width + cx) * 4;
      pixels[p] = src[c]; pixels[p + 1] = src[c + 1]; pixels[p + 2] = src[c + 2]; pixels[p + 3] = src[c + 3];
    }
  }
  return pixels;
}

/**
 * Shaders du rendu hors écran : le sprite d'origine est redessiné à sa taille réelle dans une texture,
 * en lisant chaque pixel au centre de son carré k×k (couleur exacte, jamais un mélange de deux voisins),
 * puis en remplaçant sa couleur. Le jeton affiche ensuite cette texture. GLSL ES 1.0 (PIXI v7).
 */
export const VERTEX_SHADER = `
attribute vec2 aVertexPosition;
attribute vec2 aUvs;
uniform mat3 translationMatrix;
uniform mat3 projectionMatrix;
varying vec2 vUvs;
void main() {
  vUvs = aUvs;
  gl_Position = vec4((projectionMatrix * translationMatrix * vec3(aVertexPosition, 1.0)).xy, 0.0, 1.0);
}
`;

export const FRAGMENT_SHADER = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 vUvs;
uniform sampler2D uSampler;
uniform vec2 uTexSize;
uniform vec4 uFrame;
uniform float uBlock;
uniform vec3 uFrom[${MAX_COLORS}];
uniform vec3 uTo[${MAX_COLORS}];
uniform float uCount;
uniform float uTol;
uniform float uGray;
void main() {
  vec2 texel = vUvs * uTexSize - uFrame.xy;
  vec2 snapped = floor(texel / uBlock) * uBlock + uBlock * 0.5;
  snapped = clamp(snapped, vec2(0.5), uFrame.zw - 0.5);
  vec4 c = texture2D(uSampler, (snapped + uFrame.xy) / uTexSize);
  if (c.a <= 0.0) { gl_FragColor = vec4(0.0); return; }
  vec3 rgb = c.rgb / c.a;
  float best = uTol + 0.0001;
  vec3 res = rgb;
  bool hit = false;
  for (int i = 0; i < ${MAX_COLORS}; i++) {
    if (float(i) >= uCount) break;
    float d = distance(rgb, uFrom[i]);
    if (d <= best) { best = d; res = uTo[i]; hit = true; }
  }
  if (!hit && uGray > 0.5) res = vec3(dot(rgb, vec3(0.299, 0.587, 0.114)));
  gl_FragColor = vec4(res * c.a, c.a);
}
`;
