import type { CSSProperties } from "react";
import type { CategoryId } from "../endpoints/news_GET.schema";

const PALETTES: Record<CategoryId, [string, string, string]> = {
  top: ["#8f7dff", "#4fb6ff", "#5ef0c8"],
  ai: ["#b49bff", "#7a6cff", "#5ef0c8"],
  tech: ["#4fb6ff", "#6d7bff", "#3ee0ff"],
  sports: ["#5ef0c8", "#3ddc84", "#4fb6ff"],
  economy: ["#5ef0c8", "#2fb9a5", "#8f7dff"],
  markets: ["#4fb6ff", "#5ef0c8", "#ffd166"],
  politics: ["#8f7dff", "#ff6b9a", "#4fb6ff"],
  travel: ["#3ee0ff", "#ffb547", "#8f7dff"],
  food: ["#ffb547", "#ff7a59", "#5ef0c8"],
};

/**
 * Each section's own three-color aura, as CSS variables (--s1, --s2, --s3) for
 * animated story backgrounds, avatars and Explore tiles.
 */
export function sectionTheme(category: CategoryId): CSSProperties {
  const [a, b, c] = PALETTES[category] ?? PALETTES.top;
  return { "--s1": a, "--s2": b, "--s3": c } as CSSProperties;
}