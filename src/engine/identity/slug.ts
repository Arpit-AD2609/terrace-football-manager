/**
 * Turns a name into a simple file-name key, e.g. "Brighton & Hove Albion" → "brighton-hove-albion"
 * and "Kamil Jurić" → "kamil-juric".
 *
 * Why: private asset files (crests, photos) are named by people, so the game matches them to
 * clubs and players by this normalised key. Shared by the manifest tool (Node) and the browser.
 */
export function slugify(name: string): string {
  return (
    name
      // Split accented letters into letter + accent mark ("ć" → "c" + "́")…
      .normalize("NFKD")
      // …then drop the accent marks.
      .replace(/[̀-ͯ]/g, "")
      // Lower case so "Arsenal.png" and "arsenal.png" match.
      .toLowerCase()
      // Anything that isn't a letter or digit becomes a hyphen.
      .replace(/[^a-z0-9]+/g, "-")
      // No hyphens at the start or end.
      .replace(/^-+|-+$/g, "")
  );
}
