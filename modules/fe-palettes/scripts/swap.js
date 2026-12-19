/**
 * FE Palettes – rendu d'un sprite recolorié dans une texture (PIXI v7, sans Foundry).
 *
 * Le sprite d'origine est redessiné à sa taille réelle dans une RenderTexture : chaque pixel est lu au centre de son
 * carré k×k (le « vrai » pixel du dessin), puis sa couleur est remplacée. Le jeton affiche cette texture à la place
 * de l'originale. Comme la lecture se fait dans l'image d'origine, pixel pour pixel, ni le lissage à l'affichage,
 * ni le zoom, ni l'anneau dynamique ne peuvent mélanger deux couleurs avant le remplacement.
 * Pour une vidéo, la texture est redessinée à chaque nouvelle image décodée.
 */
import { FRAGMENT_SHADER, MAX_COLORS, VERTEX_SHADER } from "./core.js";

export class PaletteSwap {
  /**
   * @param {PIXI.Texture} source  texture d'origine du jeton
   * @param {object} [options]
   * @param {boolean} [options.nearest=true]  afficher la texture recoloriée sans lissage
   */
  constructor(source, { nearest = true } = {}) {
    this.source = source;
    const base = source.baseTexture;
    const res = base.resolution || 1;
    const w = source.width, h = source.height;
    this.texture = PIXI.RenderTexture.create({
      width: w, height: h, resolution: res,
      scaleMode: nearest ? PIXI.SCALE_MODES.NEAREST : PIXI.SCALE_MODES.LINEAR
    });
    const uv = source._uvs;
    const geometry = new PIXI.Geometry()
      .addAttribute("aVertexPosition", [0, 0, w, 0, w, h, 0, h], 2)
      .addAttribute("aUvs", [uv.x0, uv.y0, uv.x1, uv.y1, uv.x2, uv.y2, uv.x3, uv.y3], 2)
      .addIndex([0, 1, 2, 0, 2, 3]);
    const f = source.frame;
    this.uniforms = {
      uSampler: source,
      uTexSize: new Float32Array([base.realWidth, base.realHeight]),
      uFrame: new Float32Array([f.x * res, f.y * res, f.width * res, f.height * res]),
      uBlock: 1,
      uFrom: new Float32Array(MAX_COLORS * 3),
      uTo: new Float32Array(MAX_COLORS * 3),
      uCount: 0,
      uTol: 0,
      uGray: 0
    };
    this.mesh = new PIXI.Mesh(geometry, PIXI.Shader.from(VERTEX_SHADER, FRAGMENT_SHADER, this.uniforms));
    this.renderedId = null;
  }

  /** Palette (valeurs de buildUniforms) et taille des pixels du dessin. */
  configure(u, block = 1) {
    const uni = this.mesh.shader.uniforms;
    uni.uFrom.set(u.uFrom);
    uni.uTo.set(u.uTo);
    uni.uCount = u.uCount;
    uni.uTol = u.uTol;
    uni.uGray = u.uGray;
    uni.uBlock = Math.max(1, block || 1);
    this.renderedId = null;
  }

  /** Redessine si l'image d'origine a changé (nouvelle image de la vidéo) ou si la palette a changé. */
  render(renderer, force = false) {
    const base = this.source.baseTexture;
    if (!base?.valid || this.texture.destroyed) return false;
    if (!force && this.renderedId === base.dirtyId) return false;
    renderer.render(this.mesh, { renderTexture: this.texture, clear: true });
    this.renderedId = base.dirtyId;
    return true;
  }

  destroy() {
    this.mesh.geometry?.destroy();
    this.mesh.destroy();
    this.texture.destroy(true);
  }
}
