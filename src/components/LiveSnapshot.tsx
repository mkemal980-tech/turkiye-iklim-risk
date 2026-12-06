import { CSSProperties, useEffect, useId, useMemo, useState } from "react";
import {
  LiveEventFeature,
  LiveFeedsState,
  MgmWarningItem,
} from "../types/risk";

/**
 * Tanıtım sayfasının kahraman alanındaki canlı durum paneli (Rigore'nin cam kartı):
 * il sınırları, son yedi günün depremleri ve yürürlükteki MGM uyarıları tek bir hafif SVG
 * haritada. MapLibre kullanmaz; yalnız /data/layers/turkey_provinces.geojson ile canlı akış
 * dosyalarını okur. Lacivert zemin üzerinde çizilir.
 */

const BOUNDS = { west: 25.5, east: 45.0, south: 35.8, north: 42.2 };
// Basit dikdörtgen izdüşüm; 39° enleminde boylamı daraltarak Türkiye'nin oranını gerçeğe
// yakın tutar.
const KX = Math.cos((39 * Math.PI) / 180);
const SCALE = 1000 / ((BOUNDS.east - BOUNDS.west) * KX);
const VIEW_W = 1000;
const VIEW_H = Math.round((BOUNDS.north - BOUNDS.south) * SCALE);

const DAY_MS = 86_400_000;
const STALE_AFTER_MS = 3 * 3_600_000;
const FEED_ROWS = 3;

const LEVEL_RANK: Record<MgmWarningItem["level"], number> = {
  yellow: 1,
  orange: 2,
  red: 3,
};
// MGM uyarı seviyeleri adlarıyla anılır (sarı, turuncu, kırmızı); bu renkler korunur, iller
// çapraz taramayla işaretlenir ki lacivert zeminde seviye net okunsun.
const LEVEL_RGB: Record<MgmWarningItem["level"], string> = {
  yellow: "242, 201, 76",
  orange: "242, 153, 74",
  red: "235, 87, 87",
};
const LEVEL_TEXT: Record<MgmWarningItem["level"], string> = {
  yellow: "#f7df92",
  orange: "#f8c394",
  red: "#f6a8a8",
};
const LEVELS: MgmWarningItem["level"][] = ["yellow", "orange", "red"];
const LEVEL_LABEL: Record<MgmWarningItem["level"], string> = {
  yellow: "Sarı",
  orange: "Turuncu",
  red: "Kırmızı",
};

function hatchBackground(level: MgmWarningItem["level"]): string {
  const rgb = LEVEL_RGB[level];
  return `repeating-linear-gradient(45deg, rgba(${rgb}, 0.85) 0 2px, rgba(${rgb}, 0.16) 2px 5px)`;
}

function chipStyle(level: MgmWarningItem["level"]): CSSProperties {
  const rgb = LEVEL_RGB[level];
  return {
    borderColor: `rgba(${rgb}, 0.42)`,
    backgroundColor: `rgba(${rgb}, 0.1)`,
    color: LEVEL_TEXT[level],
  };
}

interface ProvinceShape {
  plate: number;
  name: string;
  d: string;
}

interface ProvinceGeoJson {
  features: Array<{
    properties: { plate: number; name: string };
    geometry: {
      type: "Polygon" | "MultiPolygon";
      coordinates: number[][][] | number[][][][];
    };
  }>;
}

function project(lon: number, lat: number): [number, number] {
  return [(lon - BOUNDS.west) * KX * SCALE, (BOUNDS.north - lat) * SCALE];
}

function ringToPath(ring: number[][]): string {
  let d = "";
  let lastX = Number.NaN;
  let lastY = Number.NaN;
  ring.forEach(([lon, lat], i) => {
    const [x, y] = project(lon, lat);
    // Ekranda ayırt edilemeyecek kadar yakın noktaları atla (yol boyutunu küçültür)
    if (
      i > 0 &&
      i < ring.length - 1 &&
      Math.abs(x - lastX) < 0.7 &&
      Math.abs(y - lastY) < 0.7
    ) {
      return;
    }
    d += `${i === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`;
    lastX = x;
    lastY = y;
  });
  return `${d}Z`;
}

function toShapes(geo: ProvinceGeoJson): ProvinceShape[] {
  return geo.features.map((f) => {
    const polygons =
      f.geometry.type === "Polygon"
        ? [f.geometry.coordinates as number[][][]]
        : (f.geometry.coordinates as number[][][][]);
    const d = polygons.map((poly) => poly.map(ringToPath).join("")).join("");
    return { plate: f.properties.plate, name: f.properties.name, d };
  });
}

function quakeRadius(mag: number): number {
  return Math.min(14, Math.max(2.6, 2 + (mag - 1.5) * 2.3));
}

function inBounds([lon, lat]: [number, number]): boolean {
  return (
    lon >= BOUNDS.west &&
    lon <= BOUNDS.east &&
    lat >= BOUNDS.south &&
    lat <= BOUNDS.north
  );
}

/** Kandilli ve EMSC büyük harfli yer adlarını okunur hale getirir. */
function prettyLocation(location: string | undefined, source: string): string {
  if (!location) return "Konum belirtilmemiş";
  if (location !== location.toLocaleUpperCase("en")) return location;
  const locale = source.includes("Kandilli") ? "tr" : "en";
  return location
    .toLocaleLowerCase(locale)
    .replace(
      /(^|[\s(\-/])(\S)/g,
      (_, sep: string, ch: string) => sep + ch.toLocaleUpperCase(locale),
    );
}

/** "Kandilli Rasathanesi (KOERİ)" gibi uzun kaynak adlarını kısa etikete indirir. */
function shortSource(source: string): string {
  if (source.includes("Kandilli")) return "Kandilli";
  if (source.includes("AFAD")) return "AFAD";
  if (source.includes("EMSC")) return "EMSC";
  if (source.includes("USGS")) return "USGS";
  return source;
}

const relativeFormat = new Intl.RelativeTimeFormat("tr", { numeric: "auto" });
function relativeTime(timeMs: number, nowMs: number): string {
  const diffSec = (timeMs - nowMs) / 1000;
  const abs = Math.abs(diffSec);
  if (abs < 60) return "az önce";
  if (abs < 3600)
    return relativeFormat.format(Math.round(diffSec / 60), "minute");
  if (abs < 86400)
    return relativeFormat.format(Math.round(diffSec / 3600), "hour");
  return relativeFormat.format(Math.round(diffSec / 86400), "day");
}

const dayTimeFormat = new Intl.DateTimeFormat("tr-TR", {
  day: "numeric",
  month: "long",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Europe/Istanbul",
});

function magnitudeOf(f: LiveEventFeature): number {
  return Number.isFinite(f.properties.magnitude)
    ? (f.properties.magnitude as number)
    : 0;
}

const TILE = "min-w-0 rounded-[14px] border border-white/12 px-4 py-3.5";
const TILE_LABEL = "text-[13px] leading-snug text-rg-muted";
const TILE_VALUE =
  "mt-1 text-[30px] font-medium leading-none tracking-[-0.02em] tabular-nums";

interface LiveSnapshotProps {
  liveFeeds: LiveFeedsState;
  liveLoaded: boolean;
}

export function LiveSnapshot({ liveFeeds, liveLoaded }: LiveSnapshotProps) {
  const [shapes, setShapes] = useState<ProvinceShape[] | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const patternPrefix = `mgm${useId().replace(/[^a-zA-Z0-9]/g, "")}`;

  useEffect(() => {
    const controller = new AbortController();
    fetch("/data/layers/turkey_provinces.geojson", {
      signal: controller.signal,
    })
      .then((res) =>
        res.ok ? (res.json() as Promise<ProvinceGeoJson>) : Promise.reject(),
      )
      .then((geo) => setShapes(toShapes(geo)))
      .catch(() => {
        if (!controller.signal.aborted) setShapes([]);
      });
    return () => controller.abort();
  }, []);

  // Göreli zamanlar ("12 dakika önce") dakikada bir tazelenir
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  const refTime = Date.parse(liveFeeds.meta.generatedAt) || now;

  const quakes = useMemo(() => {
    return liveFeeds.earthquakes.features
      .filter((f) => inBounds(f.geometry.coordinates))
      .map((f) => ({ feature: f, time: Date.parse(f.properties.time) }))
      .filter((q) => Number.isFinite(q.time) && refTime - q.time <= 7 * DAY_MS);
  }, [liveFeeds.earthquakes, refTime]);

  const byTimeDesc = useMemo(
    () => [...quakes].sort((a, b) => b.time - a.time),
    [quakes],
  );
  const last24h = quakes.filter((q) => refTime - q.time <= DAY_MS);
  const strongest = quakes.reduce<(typeof quakes)[number] | null>(
    (best, q) =>
      !best || magnitudeOf(q.feature) > magnitudeOf(best.feature) ? q : best,
    null,
  );
  const latest = byTimeDesc[0];

  const levelByPlate = useMemo(() => {
    const map = new Map<number, MgmWarningItem["level"]>();
    for (const w of liveFeeds.mgmWarnings.warnings) {
      const current = map.get(w.plate);
      if (!current || LEVEL_RANK[w.level] > LEVEL_RANK[current])
        map.set(w.plate, w.level);
    }
    return map;
  }, [liveFeeds.mgmWarnings]);

  const warnedProvinces = useMemo(() => {
    const seen = new Map<
      number,
      { province: string; level: MgmWarningItem["level"] }
    >();
    for (const w of liveFeeds.mgmWarnings.warnings) {
      const level = levelByPlate.get(w.plate) ?? w.level;
      if (!seen.has(w.plate))
        seen.set(w.plate, { province: w.province, level });
    }
    return [...seen.values()].sort(
      (a, b) =>
        LEVEL_RANK[b.level] - LEVEL_RANK[a.level] ||
        a.province.localeCompare(b.province, "tr"),
    );
  }, [liveFeeds.mgmWarnings, levelByPlate]);

  // Küçükler altta, büyükler üstte çizilsin
  const drawOrder = useMemo(
    () =>
      [...quakes].sort(
        (a, b) => magnitudeOf(a.feature) - magnitudeOf(b.feature),
      ),
    [quakes],
  );

  const feedFailed =
    liveLoaded &&
    Boolean(liveFeeds.meta.isSeedData) &&
    liveFeeds.earthquakes.features.length === 0 &&
    liveFeeds.mgmWarnings.warnings.length === 0;
  const isStale = liveLoaded && !feedFailed && now - refTime > STALE_AFTER_MS;

  const mapLabel = liveLoaded
    ? `Türkiye haritası: son yedi günde ${quakes.length} deprem, ${warnedProvinces.length} ilde MGM hava uyarısı.`
    : "Türkiye haritası yükleniyor.";

  return (
    <div className="rg-glass flex min-w-0 flex-col gap-5 rounded-[20px] p-5 sm:p-6">
      {/* Başlık satırı */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="canli-baslik" className="text-base font-medium text-white">
          Canlı durum · Türkiye
        </h2>
        {liveLoaded && !feedFailed && (
          <span
            className={`rounded-full px-3 py-1 text-[13px] ${
              isStale
                ? "bg-rg-sand/15 text-rg-sand"
                : "bg-white/8 text-rg-muted"
            }`}
          >
            <time dateTime={liveFeeds.meta.generatedAt}>
              {relativeTime(refTime, now)}
            </time>{" "}
            güncellendi
          </span>
        )}
      </div>

      {/* Sayılar */}
      {!liveLoaded ? (
        <div className="grid grid-cols-3 gap-3" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="h-[86px] animate-pulse rounded-[14px] bg-white/6 motion-reduce:animate-none"
            />
          ))}
        </div>
      ) : feedFailed ? (
        <p
          role="status"
          className="rounded-[14px] bg-rg-sand/12 p-4 text-sm text-rg-sand"
        >
          Canlı deprem ve uyarı verileri şu an alınamadı. Birkaç dakika sonra
          sayfayı yenileyin; uzun vadeli risk katmanları bundan etkilenmez.
        </p>
      ) : (
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <div className={TILE}>
            <dt className={TILE_LABEL}>Son 24 saatte deprem</dt>
            <dd className={`${TILE_VALUE} text-white`}>{last24h.length}</dd>
          </div>
          <div className={TILE}>
            <dt className={TILE_LABEL}>MGM uyarısı olan il</dt>
            <dd className={`${TILE_VALUE} text-rg-pale`}>
              {warnedProvinces.length}
            </dd>
          </div>
          {strongest && (
            <div className={`${TILE} col-span-2 sm:col-span-1`}>
              <dt className={TILE_LABEL}>Haftanın en büyüğü</dt>
              <dd className={`${TILE_VALUE} text-white`}>
                M{magnitudeOf(strongest.feature).toFixed(1)}
                <span className="mt-1.5 block truncate text-[13px] font-normal tracking-normal text-rg-muted">
                  {prettyLocation(
                    strongest.feature.properties.location,
                    strongest.feature.properties.source,
                  )}
                </span>
                <time
                  dateTime={strongest.feature.properties.time}
                  className="block text-[13px] font-normal tracking-normal text-rg-muted"
                >
                  {dayTimeFormat.format(strongest.time)}
                </time>
              </dd>
            </div>
          )}
        </dl>
      )}

      {/* Harita */}
      <figure className="m-0">
        <div className="overflow-hidden rounded-[14px] border border-white/10 bg-rg-night/55">
          <svg
            viewBox={`-14 -14 ${VIEW_W + 28} ${VIEW_H + 28}`}
            role="img"
            aria-label={mapLabel}
            className="block h-auto w-full"
          >
            <defs>
              {LEVELS.map((level) => (
                <pattern
                  key={level}
                  id={`${patternPrefix}-${level}`}
                  patternUnits="userSpaceOnUse"
                  width="10"
                  height="10"
                  patternTransform="rotate(45)"
                >
                  <rect
                    width="10"
                    height="10"
                    fill={`rgba(${LEVEL_RGB[level]}, 0.14)`}
                  />
                  <rect
                    width="3.4"
                    height="10"
                    fill={`rgba(${LEVEL_RGB[level]}, 0.68)`}
                  />
                </pattern>
              ))}
            </defs>

            <g>
              {shapes?.map((s) => {
                const level = levelByPlate.get(s.plate);
                return (
                  <path
                    key={s.plate}
                    d={s.d}
                    fill={
                      level
                        ? `url(#${patternPrefix}-${level})`
                        : "rgba(192, 209, 246, 0.07)"
                    }
                    stroke={
                      level
                        ? `rgba(${LEVEL_RGB[level]}, 0.8)`
                        : "rgba(192, 209, 246, 0.24)"
                    }
                    strokeWidth={level ? 1.1 : 0.7}
                    strokeLinejoin="round"
                    vectorEffect="non-scaling-stroke"
                  />
                );
              })}
            </g>

            <g>
              {drawOrder.map(({ feature, time }) => {
                const [x, y] = project(...feature.geometry.coordinates);
                const recent = refTime - time <= DAY_MS;
                return (
                  <circle
                    key={feature.properties.id}
                    cx={x}
                    cy={y}
                    r={quakeRadius(magnitudeOf(feature))}
                    fill={recent ? "#c0d1f6" : "rgba(142, 166, 230, 0.3)"}
                    stroke={recent ? "#ffffff" : "rgba(192, 209, 246, 0.55)"}
                    strokeWidth={recent ? 1 : 0.6}
                    strokeOpacity={recent ? 0.85 : 1}
                    vectorEffect="non-scaling-stroke"
                  />
                );
              })}
            </g>

            {latest &&
              (() => {
                const [x, y] = project(...latest.feature.geometry.coordinates);
                return (
                  <circle
                    aria-hidden="true"
                    className="quake-ping"
                    cx={x}
                    cy={y}
                    r={quakeRadius(magnitudeOf(latest.feature))}
                    fill="none"
                    stroke="#ffffff"
                    strokeWidth={1.4}
                    vectorEffect="non-scaling-stroke"
                  />
                );
              })()}
          </svg>
        </div>

        <figcaption className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-rg-muted">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full border border-white/80 bg-rg-pale" />
            Son 24 saat
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full border border-rg-pale/55 bg-rg-light/30" />
            Önceki 6 gün
          </span>
          <span className="inline-flex items-center gap-1.5">
            {LEVELS.map((level) => (
              <span
                key={level}
                className="h-2.5 w-3.5 rounded-[3px]"
                style={{ backgroundImage: hatchBackground(level) }}
              />
            ))}
            MGM sarı, turuncu, kırmızı uyarı
          </span>
          <span>Daire boyu depremin büyüklüğü</span>
        </figcaption>
      </figure>

      {liveLoaded && !feedFailed && (
        <>
          {/* En son depremler */}
          <div className="border-t border-white/12 pt-3">
            <h3 className="flex items-center gap-2 text-[13px] text-rg-muted">
              <span
                className="h-2 w-2 rounded-full bg-rg-light shadow-[0_0_0_4px_rgba(142,166,230,0.18)]"
                aria-hidden="true"
              />
              En son depremler
            </h3>
            {byTimeDesc.length === 0 ? (
              <p className="mt-2 text-sm text-rg-muted">
                Son yedi günde kayıtlı deprem yok.
              </p>
            ) : (
              <ol className="mt-1">
                {byTimeDesc.slice(0, FEED_ROWS).map(({ feature, time }, i) => {
                  const p = feature.properties;
                  const mag = magnitudeOf(feature);
                  const body = (
                    <>
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium text-white">
                          {prettyLocation(p.location, p.source)}
                        </span>
                        <span className="block text-[13px] text-rg-muted">
                          {shortSource(p.source)} ·{" "}
                          <time
                            dateTime={p.time}
                            title={dayTimeFormat.format(time)}
                          >
                            {relativeTime(time, now)}
                          </time>
                        </span>
                      </span>
                      <span
                        className={`shrink-0 rounded-full px-3 py-1 font-mono text-[13px] font-medium ${
                          mag >= 4
                            ? "bg-rg-sand/15 text-rg-sand"
                            : "bg-rg-pale/16 text-rg-pale"
                        }`}
                      >
                        M{mag.toFixed(1)}
                      </span>
                    </>
                  );
                  const rowClass = `flex items-center justify-between gap-3 py-2.5 ${
                    i > 0 ? "border-t border-white/12" : ""
                  }`;
                  return (
                    <li key={p.id}>
                      {p.url ? (
                        <a
                          href={p.url}
                          target="_blank"
                          rel="noreferrer"
                          className={`${rowClass} -mx-2 rounded-[10px] px-2 transition-colors hover:bg-white/6 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rg-pale`}
                        >
                          {body}
                          <span className="sr-only">
                            , {p.source} kaydını yeni sekmede aç
                          </span>
                        </a>
                      ) : (
                        <div className={rowClass}>{body}</div>
                      )}
                    </li>
                  );
                })}
              </ol>
            )}
          </div>

          {/* MGM uyarıları */}
          <div className="border-t border-white/12 pt-3">
            <h3 className="text-[13px] text-rg-muted">
              MGM hava uyarısı olan iller
            </h3>
            {warnedProvinces.length === 0 ? (
              <p className="mt-2 text-sm text-rg-muted">
                Şu an yürürlükte il uyarısı yok.
              </p>
            ) : (
              <ul className="mt-2 flex flex-wrap gap-1.5">
                {warnedProvinces.map((w) => (
                  <li
                    key={w.province}
                    className="rounded-full border px-2.5 py-0.5 text-[13px]"
                    style={chipStyle(w.level)}
                  >
                    {w.province}
                    <span className="sr-only">
                      : {LEVEL_LABEL[w.level]} uyarı
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <p className="text-xs leading-relaxed text-rg-muted">
            {isStale && (
              <span className="text-rg-sand">
                Canlı akış gecikmiş olabilir.{" "}
              </span>
            )}
            AFAD, Kandilli (KOERİ), EMSC ve MGM verisi; sunucu 15 dakikada bir
            yeniler. Resmî uyarı sistemi değildir, AFAD ve MGM duyurularını esas
            alın.
          </p>
        </>
      )}
    </div>
  );
}
