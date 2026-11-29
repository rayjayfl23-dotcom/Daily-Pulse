/**
 * A short, stable id for a story, computed the same way in the browser and on the server
 * (two 32-bit FNV-1a hashes of the normalized link, base36). Used for reactions.
 */
export function storyKey(link: string): string {
  const normalized = link.trim().replace(/[?#].*$/, "").replace(/\/+$/, "").toLowerCase();
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193 ^ 0x5bd1e995;
  for (let i = 0; i < normalized.length; i++) {
    const c = normalized.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ c, 0x01000193 + 0x9e37) >>> 0;
  }
  return h1.toString(36).padStart(7, "0") + h2.toString(36).padStart(7, "0");
}