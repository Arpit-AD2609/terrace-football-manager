/**
 * <Avatar>: a player picture.
 *
 * Shows a private photo when you have one; otherwise a neutral silhouette wearing the club's
 * shirt with the player's squad number. The silhouette deliberately has no face or skin tone:
 * we never guess what a real person looks like.
 */
import { useState, useSyncExternalStore } from "react";
import type { Club, Player } from "../../engine/model/types.ts";
import { assetsVersion, photoUrl, subscribeAssets } from "../assets/privateAssets.ts";
import { clubTheme } from "../theme/clubTheme.ts";

export function Avatar({
  player,
  club,
  size = 40,
}: {
  player: Pick<Player, "id" | "name" | "squadNumber">;
  club: Pick<Club, "colors">;
  size?: number;
}) {
  // Re-render once the private asset list has loaded.
  useSyncExternalStore(subscribeAssets, assetsVersion);
  // Fall back to the silhouette if the photo file can't be loaded.
  const [broken, setBroken] = useState(false);
  // Private photo for this player, if any.
  const url = broken ? null : photoUrl(player);

  // Real photo: cropped into a circle.
  if (url) {
    return (
      <img
        src={url}
        alt={player.name}
        width={size}
        height={size}
        style={{ borderRadius: "50%", objectFit: "cover", background: "var(--terrace)" }}
        onError={() => setBroken(true)}
      />
    );
  }

  // Safe text colour for the number on the shirt.
  const theme = clubTheme(club.colors);
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" role="img" aria-label={player.name}>
      {/* Round background. */}
      <circle cx="20" cy="20" r="20" fill="var(--terrace)" />
      {/* Head. */}
      <circle cx="20" cy="15" r="7" fill="#7F8F9D" />
      {/* Shirt in the club's primary colour, with the trim as a collar. */}
      <path d="M5 38c2-9 8-12 15-12s13 3 15 12" fill={theme.club} />
      <path
        d="M16 26.4 L20 30 L24 26.4"
        fill="none"
        stroke={club.colors.secondary}
        strokeWidth="1.6"
      />
      {/* Squad number. */}
      <text
        x="20"
        y="37"
        textAnchor="middle"
        fontFamily="Barlow Condensed, sans-serif"
        fontWeight="700"
        fontSize="8.5"
        fill={theme.clubInk}
      >
        {player.squadNumber}
      </text>
    </svg>
  );
}
