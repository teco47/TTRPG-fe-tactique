/**
 * FE Tactique (système) – compendiums livrés avec le système (déclarés dans system.json).
 * Construits par tools/build-packs.mjs à partir des données du jeu.
 */
export const PACKS = [
  { name: "catalogue", label: "FE – Catalogue", path: "packs/catalogue", type: "Item" },
  { name: "macros", label: "FE – Macros", path: "packs/macros", type: "Macro" },
  { name: "regles", label: "FE – Règles", path: "packs/regles", type: "JournalEntry" }
];

/** Identifiant Foundry d'un compendium du système : « fe-tactique.catalogue »… */
export const packId = (name) => `fe-tactique.${name}`;

/** Compendium du système (null hors du système ou s'il manque). */
export const systemPack = (name) => globalThis.game?.packs?.get?.(packId(name)) ?? null;
