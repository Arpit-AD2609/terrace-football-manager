/**
 * Finds your private images (real crests, player photos, stadium photos) at runtime.
 *
 * How it works:
 * 1. On start-up the game asks the server for /private/manifest.json (made by `npm run assets:manifest`).
 * 2. If the file exists (your machine, dev or preview server), we keep its list of images.
 * 3. If it doesn't (GitHub version, production build), we keep an empty list and every
 *    component falls back to generated art. Nothing breaks either way.
 *
 * Components never call fetch themselves: they call crestUrl / photoUrl / stadiumUrl.
 */
import { slugify } from "../../engine/identity/slug.ts";
import type { Club, Player } from "../../engine/model/types.ts";

/** Shape of manifest.json: each kind maps a key (slug or id) to a path under /private/. */
interface Manifest {
  crests: Record<string, string>;
  players: Record<string, string>;
  stadiums: Record<string, string>;
}

// Starts empty; filled once the manifest loads (if it exists).
let manifest: Manifest = { crests: {}, players: {}, stadiums: {} };
// Listeners to tell React components the manifest has arrived (so images can appear).
const listeners = new Set<() => void>();
// A counter that changes when the manifest loads; React uses it to know when to re-render.
let version = 0;

/** Loads the private manifest once. Safe to call when the file doesn't exist. */
export async function loadPrivateAssets(): Promise<void> {
  try {
    // Ask the local server for the list of private images.
    const res = await fetch("/private/manifest.json", { cache: "no-store" });
    // 404 (no private folder) or any other error: keep the empty manifest.
    if (!res.ok) return;
    // Read the JSON and keep only the three known sections (ignore anything unexpected).
    const data = (await res.json()) as Partial<Manifest>;
    manifest = {
      crests: data.crests ?? {},
      players: data.players ?? {},
      stadiums: data.stadiums ?? {},
    };
    // Tell components to re-render with real images.
    version += 1;
    for (const listener of listeners) listener();
  } catch {
    // Offline or blocked: the game simply uses generated art.
  }
}

/** For React: subscribe to manifest changes (used by the useAssetsVersion hook). */
export function subscribeAssets(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** For React: the current manifest version (changes once the manifest has loaded). */
export function assetsVersion(): number {
  return version;
}

/** Looks a list of possible keys up in one section and builds the full URL of the first match. */
function lookup(section: Record<string, string>, keys: string[]): string | null {
  for (const key of keys) {
    // Manifest paths are relative to /private/.
    const path = section[key];
    if (path) return `/private/${path}`;
  }
  // No private image for this club or player.
  return null;
}

/** URL of a club's real crest, or null to use the generated crest. Tries id, full name, short name. */
export function crestUrl(club: Pick<Club, "id" | "name" | "shortName">): string | null {
  return lookup(manifest.crests, [club.id, slugify(club.name), slugify(club.shortName)]);
}

/** URL of a player's photo, or null to use the generated avatar. Tries id, then full name. */
export function photoUrl(player: Pick<Player, "id" | "name">): string | null {
  return lookup(manifest.players, [player.id, slugify(player.name)]);
}

/** URL of a club's stadium photo, or null to use the generated stadium art. */
export function stadiumUrl(club: Pick<Club, "id" | "name" | "shortName">): string | null {
  return lookup(manifest.stadiums, [club.id, slugify(club.name), slugify(club.shortName)]);
}
