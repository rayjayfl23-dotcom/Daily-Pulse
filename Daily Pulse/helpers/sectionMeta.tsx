import {
  Globe2,
  Sparkles,
  Cpu,
  Trophy,
  TrendingUp,
  ChartCandlestick,
  Landmark,
  Plane,
  UtensilsCrossed,
  type LucideIcon,
} from "lucide-react";
import type { CategoryId } from "../endpoints/news_GET.schema";

/** Short labels and icons for each section, used by story circles, swipe cards and chips. */
export const sectionMeta: Record<CategoryId, { short: string; Icon: LucideIcon }> = {
  top: { short: "Top", Icon: Globe2 },
  ai: { short: "AI", Icon: Sparkles },
  tech: { short: "Tech", Icon: Cpu },
  sports: { short: "Sports", Icon: Trophy },
  economy: { short: "Money", Icon: TrendingUp },
  markets: { short: "Markets", Icon: ChartCandlestick },
  politics: { short: "Politics", Icon: Landmark },
  travel: { short: "Travel", Icon: Plane },
  food: { short: "Food", Icon: UtensilsCrossed },
};