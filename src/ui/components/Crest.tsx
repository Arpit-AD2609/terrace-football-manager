/**
 * <Crest>: a club badge.
 *
 * Shows your private crest image when one exists (see ui/assets/privateAssets.ts); otherwise
 * draws an original badge from the club's colours. The generated design is chosen from the
 * club id, so every club always gets the same badge: one of three shield shapes, one of four
 * patterns, and the club's initials.
 */
import { useState, useSyncExternalStore } from "react";
import type { Club } from "../../engine/model/types.ts";
import { assetsVersion, crestUrl, subscribeAssets } from "../assets/privateAssets.ts";
import { clubTheme } from "../theme/clubTheme.ts";

/** The parts of a club this component needs (so it also works with pack data). */
type CrestClub = Pick<Club, "id" | "name" | "shortName" | "colors">;

/** A small stable number from a string (same text → same number), used to pick a design. */
function hash(text: string): number {
  let h = 0;
  // Classic "multiply by 31 and add" string hash, kept to 32 bits.
  for (let i = 0; i < text.length; i++) h = (Math.imul(h, 31) + text.charCodeAt(i)) | 0;
  return Math.abs(h);
}

/** Club initials for the badge, e.g. "Westcote Borough" → "WB", "Arsenal" → "A". */
function initials(name: string): string {
  // Words that don't belong in a monogram.
  const skip = new Set(["fc", "afc", "the", "and", "&", "of"]);
  // First letter of each remaining word, at most three.
  const letters = name
    .split(/\s+/)
    .filter((w) => w && !skip.has(w.toLowerCase()))
    .map((w) => w[0]!.toUpperCase());
  return letters.slice(0, 3).join("") || name.slice(0, 2).toUpperCase();
}

/** Three badge outlines in a 44×52 drawing area. */
const SHAPES = [
  // Classic shield with a flat top.
  "M22 2 L41 8 V24 C41 37 32 45 22 50 C12 45 3 37 3 24 V8 Z",
  // Square-shouldered shield.
  "M4 4 H40 V26 C40 38 31 46 22 50 C13 46 4 38 4 26 Z",
  // Round badge.
  "M22 3 A21 21 0 1 1 21.99 3 Z",
];

export function Crest({
  club,
  size = 48,
  title,
}: {
  club: CrestClub;
  size?: number;
  title?: string;
}) {
  // Re-render when the private asset list finishes loading (it loads once, at start-up).
  useSyncExternalStore(subscribeAssets, assetsVersion);
  // If the private image fails to load (renamed or deleted), fall back to the generated badge.
  const [broken, setBroken] = useState(false);
  // Accessible name, e.g. "Westcote Borough crest".
  const label = title ?? `${club.name} crest`;
  // Look for a private crest image for this club.
  const url = broken ? null : crestUrl(club);

  // Real crest from your private folder.
  if (url) {
    return (
      <img
        src={url}
        alt={label}
        width={size}
        height={size}
        style={{ objectFit: "contain" }}
        onError={() => setBroken(true)}
      />
    );
  }

  // Generated crest: pick a shape and a pattern from the club id.
  const h = hash(club.id);
  const shape = SHAPES[h % SHAPES.length]!;
  const pattern = (h >> 3) % 4;
  // Safe colours for text on the badge and its trim (see clubTheme.ts).
  const theme = clubTheme(club.colors);
  // The trim uses the secondary kit colour.
  const trim = club.colors.secondary;
  // A unique id so the clip path of one badge never affects another on the same page.
  const clipId = `crest-${club.id}-${size}`;

  return (
    <svg width={size} height={(size * 52) / 44} viewBox="0 0 44 52" role="img" aria-label={label}>
      <defs>
        {/* Clip the pattern to the badge outline. */}
        <clipPath id={clipId}>
          <path d={shape} />
        </clipPath>
      </defs>
      {/* Badge background in the primary kit colour. */}
      <path d={shape} fill={club.colors.primary} />
      {/* One of four patterns in the secondary colour, clipped to the badge. */}
      <g clipPath={`url(#${clipId})`} fill={trim} opacity={0.9}>
        {pattern === 0 && <path d="M0 18 L22 30 L44 18 V24 L22 36 L0 24 Z" />}
        {pattern === 1 && (
          <>
            <rect x="9" y="0" width="5" height="52" />
            <rect x="20" y="0" width="5" height="52" />
            <rect x="31" y="0" width="5" height="52" />
          </>
        )}
        {pattern === 2 && <rect x="0" y="0" width="22" height="52" />}
        {pattern === 3 && <rect x="0" y="15" width="44" height="7" />}
      </g>
      {/* Outline in the trim colour. */}
      <path d={shape} fill="none" stroke={trim} strokeWidth="2.5" />
      {/* Initials on a small plate so they're readable over any pattern. */}
      <rect x="10" y="30" width="24" height="13" rx="3" fill={theme.club} opacity={0.92} />
      <text
        x="22"
        y="40.5"
        textAnchor="middle"
        fontFamily="Barlow Condensed, sans-serif"
        fontWeight="700"
        fontSize="10"
        fill={theme.clubInk}
      >
        {initials(club.name)}
      </text>
    </svg>
  );
}
