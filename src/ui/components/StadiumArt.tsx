/**
 * <StadiumArt>: a wide backdrop of a club's ground.
 *
 * Shows your private stadium photo when you have one; otherwise an original illustration:
 * a night sky, floodlight towers with a soft glow, stands tinted in the club's colour and a
 * striped pitch. It is decoration, so screen readers skip it (the stadium name is shown as text
 * elsewhere).
 */
import { useState, useSyncExternalStore } from "react";
import type { Club } from "../../engine/model/types.ts";
import { assetsVersion, stadiumUrl, subscribeAssets } from "../assets/privateAssets.ts";

export function StadiumArt({
  club,
  height = 160,
}: {
  club: Pick<Club, "id" | "name" | "shortName" | "colors">;
  height?: number;
}) {
  // Re-render once the private asset list has loaded.
  useSyncExternalStore(subscribeAssets, assetsVersion);
  // Fall back to the illustration if the photo can't be loaded.
  const [broken, setBroken] = useState(false);
  const url = broken ? null : stadiumUrl(club);

  // Shared box style: full width, fixed height, rounded top corners from the parent card.
  const box = { width: "100%", height, display: "block" } as const;

  // Real photo, darkened slightly so text over it stays readable.
  if (url) {
    return (
      <img
        src={url}
        alt=""
        aria-hidden="true"
        style={{ ...box, objectFit: "cover", filter: "brightness(0.6) saturate(1.1)" }}
        onError={() => setBroken(true)}
      />
    );
  }

  // Ids must be unique per club so two illustrations on one page don't share gradients.
  const id = `stadium-${club.id}`;
  return (
    <svg viewBox="0 0 600 160" preserveAspectRatio="xMidYMax slice" style={box} aria-hidden="true">
      <defs>
        {/* Night sky: deep blue fading to the page colour. */}
        <linearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0B1620" />
          <stop offset="1" stopColor="#1C3346" />
        </linearGradient>
        {/* The glow around each floodlight. */}
        <radialGradient id={`${id}-glow`}>
          <stop offset="0" stopColor="#FFF4D6" stopOpacity="0.55" />
          <stop offset="1" stopColor="#FFF4D6" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="600" height="160" fill={`url(#${id}-sky)`} />
      {/* Two floodlight towers with their glow (the glow gently "breathes", see .flood-glow). */}
      {[70, 530].map((x) => (
        <g key={x}>
          <circle className="flood-glow" cx={x} cy="28" r="60" fill={`url(#${id}-glow)`} />
          <rect x={x - 2} y="28" width="4" height="80" fill="#2A3D52" />
          <rect x={x - 16} y="18" width="32" height="12" rx="2" fill="#F6EBD0" />
        </g>
      ))}
      {/* Back stand, in a darkened club colour. */}
      <path d="M0 108 L60 78 H540 L600 108 Z" fill={club.colors.primary} opacity="0.55" />
      {/* Rows of seats as faint lines. */}
      {[86, 94, 102].map((y) => (
        <path
          key={y}
          d={`M${(108 - y) * 2} ${y} H${600 - (108 - y) * 2}`}
          stroke="#0F1820"
          strokeOpacity="0.35"
          strokeWidth="2"
        />
      ))}
      {/* Roof edge in the secondary colour. */}
      <path d="M60 78 H540" stroke={club.colors.secondary} strokeWidth="3" opacity="0.8" />
      {/* Striped pitch. */}
      {Array.from({ length: 12 }, (_, i) => (
        <rect
          key={i}
          x={i * 50}
          y="108"
          width="50"
          height="52"
          fill={i % 2 === 0 ? "#1F6B43" : "#226F47"}
        />
      ))}
      {/* Touchline. */}
      <path d="M0 112 H600" stroke="#E8F3EA" strokeOpacity="0.6" strokeWidth="2" />
    </svg>
  );
}
