// Sprites des classes : chemins, choix selon le genre et la classe, images remplaçables.
import fs from "node:fs";
import assert from "node:assert/strict";

const S = await import("../scripts/sprites.js");
const C = await import("../scripts/config.js");
const { FIELDS, defaultsOf } = await import("../scripts/system/schema.js");

// Chaque classe de base a un sprite, et chaque fichier référencé existe (webm animé + png du portrait).
for (const nom of Object.keys(C.CLASSES)) assert.ok(S.CLASS_SPRITES[nom], `sprite manquant : ${nom}`);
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
assert.equal(S.classSprite("Cavalier"), null);

// Tirage au hasard parmi les sprites de la classe.
assert.deepEqual(S.spriteGenres("Shaman"), ["defaut", "m", "f"]);
assert.deepEqual(S.spriteGenres("Voleur"), ["m", "f"]);
assert.deepEqual(S.spriteGenres("Brute"), ["defaut"]);
assert.equal(S.randomGenre("Shaman", () => 0), "defaut");
assert.equal(S.randomGenre("Shaman", () => 0.5), "m");
assert.equal(S.randomGenre("Shaman", () => 0.99), "f");
assert.equal(S.randomGenre("Brute", () => 0.99), "defaut");

// Classe donnant le sprite : plus haut palier qui en a un (une promotion sans sprite garde la classe de base).
assert.equal(S.spriteClass([{ nom: "Soldat", palier: 1 }, { nom: "Cavalier", palier: 2 }]), "Soldat");
assert.equal(S.spriteClass([{ nom: "Soldat", palier: 1 }, { nom: "Lancier", palier: 2 }]), "Soldat");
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
