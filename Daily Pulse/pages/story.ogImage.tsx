import type { OgImageProps } from "@floot/prefetch";
import type { OutputType } from "../endpoints/sharedStory_GET.schema";

const ICON = "/_cdn/static/730ae45d-2ba1-4781-a476-62b1ea348914.png";
const GRADIENT = "linear-gradient(115deg, #8f7dff 0%, #4fb6ff 52%, #5ef0c8 100%)";

function clip(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}

function storyOf({ searchParams, getQueryData }: OgImageProps) {
  return getQueryData<OutputType>(["sharedStory", searchParams.k ?? "", searchParams.s ?? ""])?.story ?? null;
}

export const alt = (props: OgImageProps) => {
  const story = storyOf(props);
  return story ? `${story.title} (via ${story.source}) on Daily Pulse` : "Daily Pulse";
};

/** The 1200×630 card a shared story link shows: Daily Pulse brand, section, the headline and its source. */
export default function OgImage(props: OgImageProps) {
  const story = storyOf(props);
  if (!story) return null;
  const title = clip(story.title, 150);
  const size = title.length > 110 ? 50 : title.length > 70 ? 58 : 66;

  return (
    <div style={{ display: "flex", flexDirection: "column", width: "100%", height: "100%", background: "#07080f", color: "#ecebf7", position: "relative" }}>
      <div style={{ display: "flex", position: "absolute", top: -240, right: -170, width: 660, height: 660, borderRadius: 9999, background: "radial-gradient(circle, rgba(143,125,255,0.45) 0%, rgba(143,125,255,0) 70%)" }} />
      <div style={{ display: "flex", position: "absolute", bottom: -280, left: -200, width: 640, height: 640, borderRadius: 9999, background: "radial-gradient(circle, rgba(79,182,255,0.28) 0%, rgba(79,182,255,0) 70%)" }} />
      <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", flex: 1, padding: "60px 72px 52px" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center" }}>
            <img src={ICON} width={64} height={64} style={{ borderRadius: 16 }} />
            <div style={{ display: "flex", marginLeft: 18, fontSize: 34, fontWeight: 700, letterSpacing: -0.5 }}>Daily Pulse</div>
            <div style={{ display: "flex", marginLeft: 14, padding: "4px 12px", borderRadius: 9999, background: GRADIENT, color: "#07080f", fontSize: 20, fontWeight: 700 }}>
              AI
            </div>
          </div>
          <div style={{ display: "flex", padding: "8px 18px", borderRadius: 9999, border: "1px solid rgba(236,235,247,0.24)", fontSize: 22, letterSpacing: 2, textTransform: "uppercase", color: "rgba(236,235,247,0.82)" }}>
            {story.sectionLabel}
          </div>
        </div>
        <div style={{ display: "flex", fontSize: size, fontWeight: 700, lineHeight: 1.12, letterSpacing: -1 }}>{title}</div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: 26 }}>
          <div style={{ display: "flex", color: "rgba(236,235,247,0.66)" }}>{clip(`via ${story.source}`, 44)}</div>
          <div style={{ display: "flex", color: "#5ef0c8", fontWeight: 700 }}>Read the AI Pulse Brief →</div>
        </div>
      </div>
      <div style={{ display: "flex", height: 10, background: GRADIENT }} />
    </div>
  );
}