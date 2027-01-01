// Sprites des classes : chemins, choix selon le genre et la classe, images remplaçables.
import fs from "node:fs";
import assert from "node:assert/strict";

const S = await import("../scripts/sprites.js");
const C = await import("../scripts/config.js");
const { FIELDS, defaultsOf } = await import("../scripts/system/schema.js");

// Chaque classe a un sprite, et chaque fichier référencé existe (webm animé + png du portrait).
for (const nom of [...Object.keys(C.CLASSES), ...Object.keys(C.ADVANCED_CLASSES), ...Object.keys(C.ELITE_CLASSES)]) {
  assert.ok(S.CLASS_SPRITES[nom], `sprite manquant : ${nom}`);
}
for (const nom of Object.keys(S.CLASS_SPRITES)) assert.ok(C.CLASSES[nom] || C.PROMOTED_CLASSES[nom], `classe inconnue : ${nom}`);
for (const [nom, e] of Object.entries(S.CLASS_SPRITES)) {
  for (const file of Object.values(e)) for (const ext of ["webm", "png"]) {
    const f = `${S.SPRITE_DIR}/${file}.${ext}`;
    assert.ok(fs.existsSync(f), `${nom} : ${f} absent`);
  }
}

// Par défaut : Nom > (M) > (F). Avec un genre : sa version, sinon celle par défaut.
const P = "systems/fe-tactique/assets/sprites/";
assert.equal(S.classSprite("Shaman").token, `${P}shaman.webm`);
assert.equal(S.classSprite("Shaman", "m").token, `${P}shaman-m.webm`);
assert.equal(S.classSprite("Shaman", "f").portrait, `${P}shaman-f.png`);
assert.equal(S.classSprite("Voleur").token, `${P}voleur-m.webm`);
assert.equal(S.classSprite("Voleur", "f").token, `${P}voleur-f.webm`);
assert.equal(S.classSprite("Brute", "f").token, `${P}brute.webm`);
assert.equal(S.classSprite("Soldat", "m").token, `${P}soldat.webm`);
assert.equal(S.classSprite("Général").token, `${P}general.webm`);
assert.equal(S.classSprite("Maître d'arme").token, `${P}maitre-d-arme-m.webm`);
assert.equal(S.classSprite("Classe inventée"), null);

// Invocations : Spectre, drapeau et chaque Élémentaire ont leur sprite.
for (const kind of ["", "drapeau", ...Object.keys(C.ELEMENTAIRES)]) assert.ok(S.summonSprite(kind), `invocation sans sprite : ${kind}`);
assert.equal(S.summonSprite(undefined).token, `${P}spectre.webm`);
assert.equal(S.summonSprite("gnome").portrait, `${P}esprit-gnome.png`);

// Tirage au hasard parmi les sprites de la classe.
assert.deepEqual(S.spriteGenres("Shaman"), ["defaut", "m", "f"]);
assert.deepEqual(S.spriteGenres("Voleur"), ["m", "f"]);
assert.deepEqual(S.spriteGenres("Brute"), ["defaut"]);
assert.equal(S.randomGenre("Shaman", () => 0), "defaut");
assert.equal(S.randomGenre("Shaman", () => 0.5), "m");
assert.equal(S.randomGenre("Shaman", () => 0.99), "f");
assert.equal(S.randomGenre("Brute", () => 0.99), "defaut");

// Classe donnant le sprite : plus haut palier qui en a un (une promotion sans sprite garde la classe de base).
assert.equal(S.spriteClass([{ nom: "Soldat", palier: 1 }, { nom: "Cavalier", palier: 2 }]), "Cavalier");
assert.equal(S.spriteClass([{ nom: "Soldat", palier: 1 }, { nom: "Classe sans sprite", palier: 3 }]), "Soldat");
assert.equal(S.spriteClass([{ nom: "Mercenaire", palier: 1 }, { nom: "Héros", palier: 2 }, { nom: "Maître d'arme", palier: 3 }]), "Maître d'arme");
assert.equal(S.spriteClass([{ nom: "Soldat", palier: 1 }, { nom: "Chevalier", palier: 2 }, { nom: "Général", palier: 3 }]), "Général");
assert.equal(S.classSprite("Berserker", "f").token, `${P}berserker.webm`);
assert.equal(S.classSprite("Berserker", "m").token, `${P}berserker-m.webm`);
assert.equal(S.spriteClass([]), null);

// Images remplaçables : vide, silhouette, autre sprite. Une image choisie à la main reste.
assert.ok(S.isDefaultImage("icons/svg/mystery-man.svg"));
assert.ok(S.isDefaultImage(""));
assert.ok(S.isDefaultImage("systems/fe-tactique/assets/sprites/brute.png"));
assert.ok(!S.isDefaultImage("worlds/test/portraits/vanyl.png"));

const voleur = [{ nom: "Voleur", palier: 1 }];
assert.deepEqual(S.spritePlan({ classes: voleur, genre: "f", img: "icons/svg/mystery-man.svg", tokenSrc: "icons/svg/mystery-man.svg" }),
  { img: "systems/fe-tactique/assets/sprites/voleur-f.png", token: "systems/fe-tactique/assets/sprites/voleur-f.webm" });
// Changement de genre : le sprite M est remplacé par le F.
assert.deepEqual(S.spritePlan({ classes: voleur, genre: "f", img: S.classSprite("Voleur").portrait, tokenSrc: S.classSprite("Voleur").token }),
  { img: S.classSprite("Voleur", "f").portrait, token: S.classSprite("Voleur", "f").token });
// Portrait personnalisé gardé, jeton par défaut remplacé.
assert.deepEqual(S.spritePlan({ classes: voleur, genre: "m", img: "worlds/x/vanyl.png", tokenSrc: "icons/svg/mystery-man.svg" }),
  { token: S.classSprite("Voleur").token });
// Déjà à jour, ou pas de classe : rien.
assert.deepEqual(S.spritePlan({ classes: voleur, genre: "m", img: S.classSprite("Voleur").portrait, tokenSrc: S.classSprite("Voleur").token }), {});
assert.deepEqual(S.spritePlan({ classes: [], genre: "m", img: "", tokenSrc: "" }), {});

// Champ Genre de la fiche : « Par défaut » au départ.
assert.ok(FIELDS.unite.some(f => f[0] === "genre"));
assert.equal(defaultsOf("unite").genre, "defaut");

console.log("sprites : ok");

// Anneau dynamique : suit le réglage (activé par défaut, hors Foundry), forçable.
const { tokenLook } = await import("../scripts/setup.js");
assert.equal(tokenLook("ennemi").ring.enabled, true);
assert.equal(tokenLook("ennemi").ring.colors.ring, "#ff0000");
assert.equal(tokenLook("ennemi", { ring: false }).ring.enabled, false);
globalThis.game = { settings: { get: (m, k) => (k === "tokenRing" ? false : undefined) } };
assert.equal(tokenLook("principal").ring.enabled, false);
delete globalThis.game;
console.log("anneau : ok");

// Grands sprites : rapport lu dans l'en-tête WebM (PixelWidth 0xB0, PixelHeight 0xBA), portrait carré.
// Lecture EBML minimale : Segment > Tracks > TrackEntry > Video > PixelWidth / PixelHeight.
const webmSize = (file) => {
  const b = fs.readFileSync(file);
  const vint = (i, keepMarker) => {
    const len = Math.clz32(b[i]) - 23; // 1 à 8 octets selon le premier bit à 1
    let v = keepMarker ? b[i] : b[i] & (0xff >> len);
    for (let k = 1; k < len; k++) v = v * 256 + b[i + k];
    return { v, len };
  };
  const MASTERS = new Set([0x18538067, 0x1654ae6b, 0xae, 0xe0]);
  const out = {};
  const walk = (start, end) => {
    for (let i = start; i < end && i < b.length;) {
      const id = vint(i, true); const size = vint(i + id.len, false);
      const body = i + id.len + size.len;
      const unknown = size.v === Math.pow(2, 7 * size.len) - 1;
      if (MASTERS.has(id.v)) walk(body, unknown ? b.length : body + size.v);
      else if (id.v === 0xb0) out.w = b.readUIntBE(body, size.v);
      else if (id.v === 0xba) out.h = b.readUIntBE(body, size.v);
      if (unknown) return;
      i = body + size.v;
    }
  };
  walk(0, b.length);
  return out;
};
const pngSize = (file) => { const b = fs.readFileSync(file); return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) }; };
for (const file of new Set([...Object.values(S.CLASS_SPRITES).flatMap(e => Object.values(e)), ...Object.values(S.SUMMON_SPRITES)])) {
  const { w, h } = webmSize(`${S.SPRITE_DIR}/${file}.webm`);
  assert.equal(S.spriteRatio(`${P}${file}.webm`), h / w, `${file} : rapport ${h}/${w}`);
  const p = pngSize(`${S.SPRITE_DIR}/${file}.png`);
  assert.equal(p.w, p.h, `${file} : portrait carré`);
}

// Jeton : largeur d'une case, échelle 1, grand sprite (24 × 32) ancré pour déborder vers le haut.
const grand = { src: `${P}ecuyer-m.webm`, fit: "width", anchorX: 0.5, anchorY: 0.625, scaleX: 1, scaleY: 1 };
const carre = { src: `${P}brute.webm`, fit: "width", anchorX: 0.5, anchorY: 0.5, scaleX: 1, scaleY: 1 };
assert.deepEqual(S.tokenTexture(grand.src), grand);
assert.deepEqual(S.tokenTexture(carre.src), carre);
assert.ok(!S.textureNeedsFix(grand));
assert.ok(!S.textureNeedsFix({ ...carre, scaleX: -1 }));
assert.ok(S.textureNeedsFix({ ...carre, scaleX: 0.75, scaleY: 0.75 }));
assert.ok(S.textureNeedsFix({ ...grand, anchorY: 0.75 }));
assert.ok(S.textureNeedsFix({ ...grand, fit: "contain" }));
assert.ok(!S.textureNeedsFix({ src: "worlds/x/perso.webm", fit: "contain" }));

// Profondeur : plus bas = devant ; sélectionné ou ciblé devant tout le monde.
const D = await import("../scripts/depth.js");
assert.ok(D.depthSort(300, 100) > D.depthSort(200, 100));
assert.ok(D.depthSort(0, 100, { raised: true }) > D.depthSort(100000, 100));
assert.equal(D.depthSort(250, 100), 2.5);
console.log("débordement et profondeur : ok");

// Mise à jour 0.21.0 : un jeton posé avec l'ancienne taille (0,75, ancre 0,75) prend la nouvelle ; un jeton retourné le reste.
const ancien = { src: `${P}ecuyer-m.webm`, fit: "width", anchorX: 0.5, anchorY: 0.75, scaleX: 0.75, scaleY: 0.75 };
const ecrit = { actor: null, tokens: null };
const unite = {
  id: "a1", type: "unite", isOwner: true, isToken: false, img: `${P}ecuyer-m.png`, system: { genre: "m" },
  items: [{ type: "classe", name: "Écuyer", system: { cl_palier: 1 } }, { type: "classe", name: "Paladin", system: { cl_palier: 3 } }],
  prototypeToken: { texture: ancien }, update: async (c) => { ecrit.actor = c; }
};
const pose = { id: "t1", actorLink: true, actorId: "a1", texture: { ...ancien, scaleX: -0.75 } };
const perso = { id: "t2", actorLink: true, actorId: "a1", texture: { src: "worlds/x/perso.webm", fit: "contain", scaleX: 2, scaleY: 2 } };
globalThis.game = { user: {}, scenes: [{ canUserModify: () => true, tokens: [pose, perso], updateEmbeddedDocuments: async (_, u) => { ecrit.tokens = u; } }] };
await S.applyClassSprite(unite);
delete globalThis.game;
assert.equal(ecrit.actor.img, `${P}paladin-m.png`);
assert.equal(ecrit.actor["prototypeToken.texture.src"], `${P}paladin-m.webm`);
assert.equal(ecrit.actor["prototypeToken.texture.scaleX"], 1);
assert.deepEqual(ecrit.tokens, [{ _id: "t1", "texture.src": `${P}paladin-m.webm`, "texture.fit": "width", "texture.anchorX": 0.5, "texture.anchorY": 0.625, "texture.scaleX": -1, "texture.scaleY": 1 }]);
console.log("mise à jour des jetons : ok");

// Mise à jour 0.24.2 : un Spectre déjà invoqué perd sa teinte et prend son sprite ; les autres unités ne changent pas.
const { migrateSummonSprites } = await import("../scripts/spectre.js");
const vus = [];
const invoc = (id, spectre) => ({ id, flags: { "fe-tactique": spectre ? { spectre } : {} }, prototypeToken: { texture: {} }, update: async (c) => { vus.push([id, c]); } });
const jetons = [];
globalThis.game = {
  actors: [invoc("s", { shaman: "x" }), invoc("d", { shaman: "x", kind: "dryade" }), invoc("u", null)],
  scenes: [{ tokens: [{ id: "js", actorId: "s", texture: { scaleX: -1 } }, { id: "ju", actorId: "u", texture: {} }], updateEmbeddedDocuments: async (_, u) => { jetons.push(...u); } }]
};
await migrateSummonSprites();
delete globalThis.game;
assert.deepEqual(vus.map(([id, c]) => [id, c.img]), [["s", `${P}spectre.png`], ["d", `${P}esprit-dryade.png`]]);
assert.deepEqual(jetons, [{ _id: "js", "texture.src": `${P}spectre.webm`, "texture.fit": "width", "texture.anchorX": 0.5, "texture.anchorY": 0.625, "texture.scaleX": -1, "texture.scaleY": 1, "texture.tint": null, alpha: 1 }]);
console.log("invocations : ok");
