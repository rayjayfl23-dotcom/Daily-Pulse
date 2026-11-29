import { useEffect, useState } from "react";
import { MapPin, LocateFixed, RotateCcw, Search } from "lucide-react";
import { Button } from "./Button";
import { Input } from "./Input";
import { Skeleton } from "./Skeleton";
import { useWeather } from "../helpers/useWeather";
import { useGeocode } from "../helpers/useGeocode";
import { weatherCodeInfo } from "../helpers/weatherCodeInfo";
import { onExternalLinkClick } from "../helpers/openExternal";
import { NearYou } from "./NearYou";
import styles from "./WeatherCard.module.css";

type Place = { name: string; lat: number; lon: number };

const DEFAULT_PLACE: Place = { name: "Delray Beach, FL", lat: 26.46, lon: -80.07 };
const PLACE_KEY = "dailypulse.place";

function loadPlace(): Place {
  try {
    const raw = window.localStorage.getItem(PLACE_KEY);
    if (raw) {
      const p = JSON.parse(raw) as Place;
      if (typeof p.lat === "number" && typeof p.lon === "number" && typeof p.name === "string") return p;
    }
  } catch {
    // storage unavailable: fall back to the default
  }
  return DEFAULT_PLACE;
}

function savePlace(place: Place) {
  try {
    window.localStorage.setItem(PLACE_KEY, JSON.stringify(place));
  } catch {
    // storage unavailable: keep it for this visit only
  }
}

function dayLabel(date: string, index: number): string {
  if (index === 0) return "Today";
  return new Date(`${date}T12:00:00`).toLocaleDateString(undefined, { weekday: "short" });
}

/**
 * Local weather (Apple WeatherKit) with city search (Apple Maps) and "use my location"; the chosen place is saved on
 * the device. Shows Apple's required Weather mark and legal link. The Open-Meteo credit branch stays only for answers
 * cached before the switch.
 */
export function WeatherCard() {
  const [place, setPlace] = useState<Place>(DEFAULT_PLACE);
  const { data, isFetching, error, refetch } = useWeather(place.lat, place.lon);
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [cityQuery, setCityQuery] = useState("");
  const [submittedCity, setSubmittedCity] = useState("");
  const cityLookup = useGeocode(submittedCity);

  useEffect(() => {
    setPlace(loadPlace());
  }, []);

  const choosePlace = (p: Place) => {
    setPlace(p);
    savePlace(p);
    setEditing(false);
    setCityQuery("");
    setSubmittedCity("");
  };

  const useMyLocation = () => {
    if (!("geolocation" in navigator)) {
      setGeoError("Location isn't available on this device.");
      return;
    }
    setLocating(true);
    setGeoError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        choosePlace({ name: "Your location", lat: pos.coords.latitude, lon: pos.coords.longitude });
      },
      (err) => {
        setLocating(false);
        setGeoError(
          err.code === err.PERMISSION_DENIED
            ? "Location permission was denied. Showing your saved city."
            : "Couldn't get your location. Showing your saved city.",
        );
      },
      { timeout: 10000, maximumAge: 10 * 60 * 1000 },
    );
  };

  const isDefault = place.name === DEFAULT_PLACE.name;

  return (
    <section className={styles.card} aria-label="Weather">
      <div className={styles.header}>
        <span className={styles.place}>
          <MapPin size={13} aria-hidden /> {place.name}
        </span>
        <Button variant="ghost" size="sm" onClick={() => setEditing((v) => !v)} className={styles.textButton}>
          {editing ? "Done" : "Change"}
        </Button>
      </div>

      {editing && (
        <div className={styles.cityPanel}>
          <form
            className={styles.cityForm}
            onSubmit={(e) => {
              e.preventDefault();
              setSubmittedCity(cityQuery.trim());
            }}
          >
            <Input
              value={cityQuery}
              onChange={(e) => setCityQuery(e.target.value)}
              placeholder="City name, e.g. Miami"
              aria-label="City name"
              maxLength={80}
              enterKeyHint="search"
            />
            <Button type="submit" variant="outline" disabled={cityQuery.trim().length < 2} aria-label="Find city">
              <Search size={15} />
            </Button>
          </form>
          {cityLookup.isFetching && <p className={styles.hint}>Searching…</p>}
          {cityLookup.error && !cityLookup.isFetching && <p className={styles.hint}>City search is unavailable right now.</p>}
          {cityLookup.data && !cityLookup.isFetching && cityLookup.data.places.length === 0 && (
            <p className={styles.hint}>No cities found. Check the spelling.</p>
          )}
          {cityLookup.data && cityLookup.data.places.length > 0 && (
            <div className={styles.results}>
              {cityLookup.data.places.map((p) => (
                <Button
                  key={p.id}
                  variant="ghost"
                  size="sm"
                  className={styles.option}
                  onClick={() => choosePlace({ name: p.label, lat: p.lat, lon: p.lon })}
                >
                  <MapPin size={13} /> {p.label}
                </Button>
              ))}
            </div>
          )}
          <div className={styles.cityActions}>
            <Button variant="secondary" size="sm" shape="pill" onClick={useMyLocation} disabled={locating}>
              <LocateFixed size={14} /> {locating ? "Locating…" : "Use my location"}
            </Button>
            {!isDefault && (
              <Button variant="ghost" size="sm" shape="pill" onClick={() => choosePlace(DEFAULT_PLACE)}>
                <RotateCcw size={14} /> {DEFAULT_PLACE.name}
              </Button>
            )}
          </div>
        </div>
      )}

      {geoError && <p className={styles.geoError}>{geoError}</p>}

      {!data && isFetching ? (
        <div className={styles.body}>
          <Skeleton className={styles.skNow} />
          <Skeleton className={styles.skDays} />
        </div>
      ) : error && !data ? (
        <div className={styles.inlineError}>
          Weather is unavailable right now.
          <Button variant="link" size="sm" onClick={() => refetch()}>
            Retry
          </Button>
        </div>
      ) : data ? (
        (() => {
          const now = weatherCodeInfo(data.current.weatherCode, data.current.isDay);
          return (
            <div className={styles.body}>
              <div className={styles.nowRow}>
                <now.Icon className={styles.nowIcon} aria-hidden />
                <span className={styles.temp}>{data.current.temperature}°</span>
                <div className={styles.nowText}>
                  <span className={styles.condition}>{now.label}</span>
                  <span className={styles.stats}>
                    Feels {data.current.feelsLike}° · {data.current.humidity}% · {data.current.windSpeed} mph
                  </span>
                </div>
              </div>
              <ol className={styles.days}>
                {data.daily.map((d, i) => {
                  const info = weatherCodeInfo(d.weatherCode);
                  return (
                    <li key={d.date} className={styles.day}>
                      <span className={styles.dayName}>{dayLabel(d.date, i)}</span>
                      <info.Icon size={17} aria-label={info.label} className={styles.dayIcon} />
                      <span className={styles.dayTemps}>
                        {d.high}° <span className={styles.low}>{d.low}°</span>
                      </span>
                      <span className={styles.precip}>
                        {d.precipChance != null && d.precipChance >= 20 ? `${d.precipChance}%` : " "}
                      </span>
                    </li>
                  );
                })}
              </ol>
              {data.attribution ? (
                <div className={styles.credit}>
                  <img
                    src={data.attribution.logoLight}
                    alt={data.attribution.serviceName}
                    className={`${styles.creditLogo} ${styles.logoLight}`}
                  />
                  <img
                    src={data.attribution.logoDark}
                    alt={data.attribution.serviceName}
                    className={`${styles.creditLogo} ${styles.logoDark}`}
                  />
                  <a
                    href={data.attribution.legalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={onExternalLinkClick}
                    className={styles.creditLink}
                  >
                    Other data sources
                  </a>
                </div>
              ) : data.source === "open-meteo" ? (
                <div className={styles.credit}>
                  <a
                    href="https://open-meteo.com/"
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={onExternalLinkClick}
                    className={styles.creditLink}
                  >
                    Weather data by Open-Meteo.com
                  </a>
                </div>
              ) : null}
            </div>
          );
        })()
      ) : null}

      <NearYou place={place} />
    </section>
  );
}