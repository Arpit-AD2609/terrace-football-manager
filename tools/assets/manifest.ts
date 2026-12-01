/**
 * Builds private-assets/manifest.json: a list of your private images (crests, player photos,
 * stadium photos) so the game knows which files exist without scanning folders in the browser.
 *
 *   npm run assets:manifest
 *
 * File naming (any of these keys work, case and accents don't matter):
 *   private-assets/crests/<club name or club id>.png|jpg|jpeg|webp|svg
 *   private-assets/players/<player name or player id>.png|jpg|jpeg|webp
 *   private-assets/stadiums/<club name or club id>.png|jpg|jpeg|webp
 *
 * The folder is gitignored and is never copied into a production build (see vite.config.ts).
 */
import { existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { extname, basename } from "node:path";
import { slugify } from "../../src/engine/identity/slug.ts";

// The private folder sits at the project root, next to package.json.
const ROOT = new URL("../../private-assets/", import.meta.url);
// The three kinds of asset the game understands, one sub-folder each.
const KINDS = ["crests", "players", "stadiums"] as const;
// Image formats browsers can show. SVG is allowed for crests only (logos are often SVG).
const IMAGE_EXT = new Set([".png", ".jpg", ".jpeg", ".webp"]);

// Create the folder structure on first run so you can see where files go.
for (const kind of KINDS) mkdirSync(new URL(`${kind}/`, ROOT), { recursive: true });

// The manifest maps each kind to { key: "kind/filename" }.
const manifest: Record<(typeof KINDS)[number], Record<string, string>> = {
  crests: {},
  players: {},
  stadiums: {},
};

for (const kind of KINDS) {
  // List the files in this kind's folder.
  const dir = new URL(`${kind}/`, ROOT);
  if (!existsSync(dir)) continue;
  for (const file of readdirSync(dir)) {
    // Lower-case extension, e.g. ".PNG" → ".png".
    const ext = extname(file).toLowerCase();
    // Skip anything that isn't an image we can show (and SVGs outside crests).
    const allowed = IMAGE_EXT.has(ext) || (kind === "crests" && ext === ".svg");
    if (!allowed) continue;
    // The key is the file name without extension, normalised: "Arsenal FC.png" → "arsenal-fc".
    const key = slugify(basename(file, extname(file)));
    // Player and club ids (e.g. "tm-433177") survive slugify unchanged, so both naming styles work.
    manifest[kind][key] = `${kind}/${encodeURIComponent(file)}`;
  }
}

// Write the manifest next to the images.
writeFileSync(new URL("manifest.json", ROOT), JSON.stringify({ version: 1, ...manifest }, null, 2));
// Report what was found so you can check your file names.
console.log(
  `private-assets/manifest.json: ${Object.keys(manifest.crests).length} crests, ` +
    `${Object.keys(manifest.players).length} player photos, ${Object.keys(manifest.stadiums).length} stadium photos`,
);
