#!/usr/bin/env node
/**
 * Génère les compendiums du système autonome à partir des données du jeu (config.js, setup.js, rules.js) :
 *   packs/_source/<pack>/*.json   sources lisibles (versionnées)
 *   packs/<pack>/                 base LevelDB lue par Foundry (compilée avec @foundryvtt/foundryvtt-cli)
 *
 * Usage : node tools/build-packs.mjs            (sources + compilation ; demande la CLI Foundry)
 *         node tools/build-packs.mjs --sources  (sources seulement, sans dépendance)
 * FE_PACKS_SOURCE=<dossier> écrit les sources ailleurs (utilisé par les tests pour vérifier qu'elles sont à jour).
 * La CLI se cherche dans node_modules, ou dans le dossier indiqué par FVTT_CLI (ex. /tmp/fvtt/node_modules/@foundryvtt/foundryvtt-cli).
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

/* Foundry simulé : juste ce qu'il faut pour que setup.js construise les données au format du système. */
globalThis.Hooks ??= { once() {}, on() {}, off() {}, call() { return true; }, callAll() {} };
globalThis.CONST ??= { TOKEN_DISPOSITIONS: { FRIENDLY: 1, HOSTILE: -1, NEUTRAL: 0 }, TOKEN_DISPLAY_MODES: { NONE: 0, HOVER: 30 }, DOCUMENT_OWNERSHIP_LEVELS: { NONE: 0, LIMITED: 1, OBSERVER: 2, OWNER: 3 } };
globalThis.foundry ??= { utils: { deepClone: x => structuredClone(x), escapeHTML: s => s } };
globalThis.game ??= { system: { id: "fe-tactique" }, settings: { get() {} } };

const { PACKS } = await import(pathToFileURL(path.join(ROOT, "scripts/system/packs.js")));
const S = await import(pathToFileURL(path.join(ROOT, "scripts/setup.js")));
const { rulesJournalData } = await import(pathToFileURL(path.join(ROOT, "scripts/rules.js")));

/** Identifiant Foundry stable (16 caractères alphanumériques) tiré d'une clé. */
export function stableId(key) {
  const abc = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  const h = crypto.createHash("sha256").update(key).digest();
  return Array.from(h.subarray(0, 16), b => abc[b % abc.length]).join("");
}

const slug = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLowerCase();

/** Documents du compendium Catalogue : dossiers et objets. */
function catalogueDocs() {
  const docs = [];
  const folders = new Map();
  const childCount = new Map();
  const folderFor = (p) => {
    const key = p.join("/");
    if (folders.has(key)) return folders.get(key);
    const parent = p.length > 1 ? folderFor(p.slice(0, -1)) : null;
    const id = stableId(`folder:${key}`);
    // Sous-dossiers : dans l'ordre où ils apparaissent sous leur parent (armes par type, traits Communs/Base/Partagés puis classes)
    const sub = (childCount.get(parent) ?? 0) + 1;
    if (p.length > 1) childCount.set(parent, sub);
    const topIdx = ["Armes", "Objets", "Traits", "Classes", "Mots-clés"].indexOf(p[0]);
    docs.push({
      _key: `!folders!${id}`, _id: id, name: p.at(-1), type: "Item", folder: parent, sorting: "m",
      sort: p.length > 1 ? sub * 100 : (topIdx + 1) * 100, color: "#7a1f1f", description: "", flags: {}
    });
    folders.set(key, id);
    return id;
  };
  for (const [p, list] of S.catalogGroups()) {
    const folder = folderFor(p);
    list.forEach((d, i) => {
      const id = stableId(`item:${d.type}:${d.name}`);
      docs.push({
        _key: `!items!${id}`, _id: id, name: d.name, type: d.type, img: d.img, system: d.system,
        folder, sort: (i + 1) * 100, effects: [], ownership: { default: 0 }, flags: d.flags ?? {}
      });
    });
  }
  return docs;
}

/** Documents du compendium Macros : un dossier par thème (0.7.1), puis les macros. */
function macroDocs() {
  const labels = [...S.MACRO_FOLDERS.map(([l]) => l), "Divers"];
  const folderId = (label) => stableId(`macro-folder:${label}`);
  const macros = S.macroData().map(m => {
    const id = stableId(`macro:${m.name}`);
    return { _key: `!macros!${id}`, _id: id, scope: "global", ownership: { default: 0 }, ...m, folder: folderId(S.macroFolder(m.name)) };
  });
  const used = new Set(macros.map(m => m.folder));
  const folders = labels.filter(l => used.has(folderId(l))).map((label, i) => ({
    _key: `!folders!${folderId(label)}`, _id: folderId(label), name: label, type: "Macro", folder: null, sorting: "m",
    sort: (i + 1) * 100, color: "#7a1f1f", description: "", flags: {}
  }));
  return [...folders, ...macros];
}

/** Documents du compendium Règles : le journal et ses pages. */
function rulesDocs() {
  const data = rulesJournalData({ moduleId: "fe-tactique", version: "", observer: 2 });
  const id = stableId("journal:rules");
  return [{
    _key: `!journal!${id}`, _id: id, folder: null, sort: 0, ...data,
    pages: data.pages.map(p => { const pid = stableId(`page:${p.name}`); return { _key: `!journal.pages!${id}.${pid}`, _id: pid, ...p }; })
  }];
}

const BUILDERS = { catalogue: catalogueDocs, macros: macroDocs, regles: rulesDocs };

/** Écrit les sources JSON d'un compendium (le dossier est vidé avant). */
function writeSources(name, docs) {
  const dir = path.join(process.env.FE_PACKS_SOURCE ?? path.join(ROOT, "packs/_source"), name);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  for (const d of docs) {
    const kind = d._key.split("!")[1];
    fs.writeFileSync(path.join(dir, `${kind}_${slug(d.name)}_${d._id}.json`), JSON.stringify(d, null, 2) + "\n");
  }
  return dir;
}

async function loadCli() {
  const candidates = [process.env.FVTT_CLI, path.join(ROOT, "node_modules/@foundryvtt/foundryvtt-cli")].filter(Boolean);
  for (const c of candidates) {
    const pkg = path.join(c, "package.json");
    if (!fs.existsSync(pkg)) continue;
    const main = JSON.parse(fs.readFileSync(pkg, "utf8")).exports?.["."] ?? "index.mjs";
    const entry = typeof main === "string" ? main : (main.import ?? main.default);
    return import(pathToFileURL(path.join(c, entry)));
  }
  throw new Error("CLI Foundry introuvable : npm i @foundryvtt/foundryvtt-cli, ou FVTT_CLI=<dossier du paquet>.");
}

const onlySources = process.argv.includes("--sources");
const cli = onlySources ? null : await loadCli();
for (const pack of PACKS) {
  const docs = BUILDERS[pack.name]();
  const src = writeSources(pack.name, docs);
  if (cli) {
    const dest = path.join(ROOT, pack.path);
    fs.rmSync(dest, { recursive: true, force: true });
    await cli.compilePack(src, dest);
  }
  console.log(`${pack.name} : ${docs.length} documents`);
}
