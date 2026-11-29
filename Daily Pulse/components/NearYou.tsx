import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Navigation } from "lucide-react";
import { Skeleton } from "./Skeleton";
import { getLocalNews } from "../endpoints/localNews_GET.schema";
import { useBriefLinkClick } from "../helpers/BriefContext";
import { timeAgo } from "../helpers/timeAgo";
import styles from "./NearYou.module.css";

const GPS_NAME = "Your location";

/** Local headlines for the weather card's place (live web search of free outlets). A tap opens the Pulse Brief. */
export function NearYou({ place }: { place: { name: string; lat: number; lon: number } }) {
  const byName = place.name !== GPS_NAME;
  const lat = Number(place.lat.toFixed(2));
  const lon = Number(place.lon.toFixed(2));
  const { data, error } = useQuery({
    queryKey: ["localNews", byName ? place.name.toLowerCase() : `${lat},${lon}`],
    queryFn: () => getLocalNews(byName ? { place: place.name } : { lat, lon }),
    staleTime: 15 * 60 * 1000,
    retry: 1,
  });
  const briefClick = useBriefLinkClick();
  const [expanded, setExpanded] = useState(false);
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => setNow(Date.now()), []);

  // No local outlets found or search unavailable: the weather card stands on its own.
  if ((error && !data) || (data && data.results.length === 0)) return null;

  const town = (byName ? place.name : data?.place ?? "you").split(",")[0];
  const shown = data ? data.results.slice(0, expanded ? 6 : 3) : [];

  return (
    <div className={styles.block} aria-label={`Local news near ${town}`}>
      <div className={styles.header}>
        <span className={styles.label}>
          <Navigation size={11} aria-hidden /> Near {town}
        </span>
        <span className={styles.via}>Live web search</span>
      </div>
      {!data ? (
        <div className={styles.loading} aria-busy="true">
          <Skeleton className={styles.skLine} />
          <Skeleton className={styles.skShort} />
          <Skeleton className={styles.skLine} />
        </div>
      ) : (
        <ol className={styles.list}>
          {shown.map((r) => (
            <li key={r.id} className={styles.row}>
              <a
                href={r.url}
                target="_blank"
                rel="noopener noreferrer"
                className={styles.item}
                onClick={briefClick({
                  url: r.url,
                  title: r.title,
                  source: r.publisher,
                  snippet: r.snippet,
                  imageUrl: r.imageUrl,
                  publishedAt: r.publishedAt,
                })}
              >
                <span className={styles.title}>{r.title}</span>
                <span className={styles.meta}>
                  {r.publisher}
                  {r.publishedAt && now != null && <> · {timeAgo(r.publishedAt, now)}</>}
                </span>
              </a>
            </li>
          ))}
        </ol>
      )}
      {data && data.results.length > 3 && (
        <button type="button" className={styles.more} onClick={() => setExpanded((v) => !v)}>
          {expanded ? "Show less" : `${data.results.length - 3} more near ${town}`}
        </button>
      )}
    </div>
  );
}