/**
 * Safety check run after every production build: fails if any private asset made it into dist/.
 * Private crests and photos must only ever be served from your disk (see privateAssetsPlugin.ts).
 */
import { existsSync, readdirSync } from "node:fs";

// Where Vite writes the production build.
const dist = new URL("../../dist/", import.meta.url);
// A "private" folder in the build would mean private files are about to be published.
if (existsSync(new URL("private/", dist))) {
  console.error("dist/private exists: private assets must never be part of a build.");
  process.exit(1);
}
// Also refuse a leaked manifest anywhere at the top level of the build.
if (existsSync(dist) && readdirSync(dist).includes("manifest.json")) {
  console.error("dist/manifest.json exists: the private manifest must never be part of a build.");
  process.exit(1);
}
console.log("dist/ check: no private assets in the build.");
