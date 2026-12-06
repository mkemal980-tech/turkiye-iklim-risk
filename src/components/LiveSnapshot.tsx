import { useEffect, useId, useMemo, useState } from 'react';
import { LiveEventFeature, LiveFeedsState, MgmWarningItem } from '../types/risk';

/**
 * Tanıtım sayfasındaki "Şu an Türkiye'de" özeti: il sınırları, son yedi günün depremleri ve
 * yürürlükteki MGM uyarıları tek bir hafif SVG haritada. MapLibre kullanmaz; yalnız
 * /data/layers/turkey_provinces.geojson ile canlı akış dosyalarını okur.
 */

const BOUNDS = { west: 25.5, east: 45.0, south: 35.8, north: 42.2 };
// Eşit alanlı olmayan basit dikdörtgen izdüşüm; 39° enleminde boylamı daraltarak
// Türkiye'nin oranını gerçeğe yakın tutar.
const KX = Math.cos((39 * Math.PI) / 180);
const SCALE = 1000 / ((BOUNDS.east - BOUNDS.west) * KX);
const VIEW_W = 1000;
const VIEW_H = Math.round((BOUNDS.north - BOUNDS.south) * SCALE);

const DAY_MS = 86_400_000;
const STALE_AFTER_MS = 3 * 3_600_000;

const LEVEL_RANK: Record<MgmWarningItem['level'], number> = { yellow: 1, orange: 2, red: 3 };
// Uyarılı iller çapraz taramayla gösterilir: koyu zeminde düz yarı saydam sarı
// zeytin rengine döner, tarama ise seviyenin rengini net tutar.
const LEVEL_RGB: Record<MgmWarningItem['level'], string> = {
  yellow: '250, 204, 21',
  orange: '251, 146, 60',
  red: '239, 68, 68',
};
const LEVELS: MgmWarningItem['level'][] = ['yellow', 'orange', 'red'];

function hatchBackground(level: MgmWarningItem['level']): string {
  const rgb = LEVEL_RGB[level];
  return `repeating-linear-gradient(45deg, rgba(${rgb}, 0.85) 0 2px, rgba(${rgb}, 0.18) 2px 5px)`;
}
const LEVEL_LABEL: Record<MgmWarningItem['level'], string> = {
  yellow: 'Sarı',
  orange: 'Turuncu',
  red: 'Kırmızı',
};
const LEVEL_CHIP: Record<MgmWarningItem['level'], string> = {
  yellow: 'border-yellow-400/40 bg-yellow-400/10 text-yellow-200',
  orange: 'border-orange-400/40 bg-orange-400/10 text-orange-200',
  red: 'border-red-400/50 bg-red-500/15 text-red-200',
};

interface ProvinceShape {
  plate: number;
  name: string;
  d: string;
}

interface ProvinceGeoJson {
  features: Array<{
    properties: { plate: number; name: string };
    geometry: { type: 'Polygon' | 'MultiPolygon'; coordinates: number[][][] | number[][][][] };
  }>;
}

function project(lon: number, lat: number): [number, number] {
  return [(lon - BOUNDS.west) * KX * SCALE, (BOUNDS.north - lat) * SCALE];
}

function ringToPath(ring: number[][]): string {
  let d = '';
  let lastX = Number.NaN;
  let lastY = Number.NaN;
  ring.forEach(([lon, lat], i) => {
    const [x, y] = project(lon, lat);
    // Ekranda ayırt edilemeyecek kadar yakın noktaları atla (yol boyutunu küçültür)
    if (i > 0 && i < ring.length - 1 && Math.abs(x - lastX) < 0.7 && Math.abs(y - lastY) < 0.7) {
      return;
    }
    d += `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`;
    lastX = x;
    lastY = y;
  });
  return `${d}Z`;
}

function toShapes(geo: ProvinceGeoJson): ProvinceShape[] {
  return geo.features.map((f) => {
    const polygons =
      f.geometry.type === 'Polygon'
        ? [f.geometry.coordinates as number[][][]]
        : (f.geometry.coordinates as number[][][][]);
    const d = polygons.map((poly) => poly.map(ringToPath).join('')).join('');
    return { plate: f.properties.plate, name: f.properties.name, d };
  });
}

function quakeRadius(mag: number): number {
  return Math.min(13, Math.max(2.2, 1.8 + (mag - 1.5) * 2.1));
}

function inBounds([lon, lat]: [number, number]): boolean {
  return lon >= BOUNDS.west && lon <= BOUNDS.east && lat >= BOUNDS.south && lat <= BOUNDS.north;
}

/** Kandilli ve EMSC büyük harfli yer adlarını okunur hale getirir. */
function prettyLocation(location: string | undefined, source: string): string {
  if (!location) return 'Konum belirtilmemiş';
  if (location !== location.toLocaleUpperCase('en')) return location;
  const locale = source.includes('Kandilli') ? 'tr' : 'en';
  return location
    .toLocaleLowerCase(locale)
    .replace(
      /(^|[\s(\-/])(\S)/g,
      (_, sep: string, ch: string) => sep + ch.toLocaleUpperCase(locale),
    );
}

const relativeFormat = new Intl.RelativeTimeFormat('tr', { numeric: 'auto' });
function relativeTime(timeMs: number, nowMs: number): string {
  const diffSec = (timeMs - nowMs) / 1000;
  const abs = Math.abs(diffSec);
  if (abs < 60) return 'az önce';
  if (abs < 3600) return relativeFormat.format(Math.round(diffSec / 60), 'minute');
  if (abs < 86400) return relativeFormat.format(Math.round(diffSec / 3600), 'hour');
  return relativeFormat.format(Math.round(diffSec / 86400), 'day');
}

const dayTimeFormat = new Intl.DateTimeFormat('tr-TR', {
  day: 'numeric',
  month: 'long',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Europe/Istanbul',
});

function magnitudeOf(f: LiveEventFeature): number {
  return Number.isFinite(f.properties.magnitude) ? (f.properties.magnitude as number) : 0;
}

interface LiveSnapshotProps {
  liveFeeds: LiveFeedsState;
  liveLoaded: boolean;
}

export function LiveSnapshot({ liveFeeds, liveLoaded }: LiveSnapshotProps) {
  const [shapes, setShapes] = useState<ProvinceShape[] | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const patternPrefix = `mgm${useId().replace(/[^a-zA-Z0-9]/g, '')}`;

  useEffect(() => {
    const controller = new AbortController();
    fetch('/data/layers/turkey_provinces.geojson', { signal: controller.signal })
      .then((res) => (res.ok ? (res.json() as Promise<ProvinceGeoJson>) : Promise.reject()))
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

  const byTimeDesc = useMemo(() => [...quakes].sort((a, b) => b.time - a.time), [quakes]);
  const last24h = quakes.filter((q) => refTime - q.time <= DAY_MS);
  const strongest = quakes.reduce<(typeof quakes)[number] | null>(
    (best, q) => (!best || magnitudeOf(q.feature) > magnitudeOf(best.feature) ? q : best),
    null,
  );
  const latest = byTimeDesc[0];

  const levelByPlate = useMemo(() => {
    const map = new Map<number, MgmWarningItem['level']>();
    for (const w of liveFeeds.mgmWarnings.warnings) {
      const current = map.get(w.plate);
      if (!current || LEVEL_RANK[w.level] > LEVEL_RANK[current]) map.set(w.plate, w.level);
    }
    return map;
  }, [liveFeeds.mgmWarnings]);

  const warnedProvinces = useMemo(() => {
    const seen = new Map<number, { province: string; level: MgmWarningItem['level'] }>();
    for (const w of liveFeeds.mgmWarnings.warnings) {
      const level = levelByPlate.get(w.plate) ?? w.level;
      if (!seen.has(w.plate)) seen.set(w.plate, { province: w.province, level });
    }
    return [...seen.values()].sort(
      (a, b) =>
        LEVEL_RANK[b.level] - LEVEL_RANK[a.level] || a.province.localeCompare(b.province, 'tr'),
    );
  }, [liveFeeds.mgmWarnings, levelByPlate]);

  // Küçükler altta, büyükler üstte çizilsin
  const drawOrder = useMemo(
    () => [...quakes].sort((a, b) => magnitudeOf(a.feature) - magnitudeOf(b.feature)),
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
    : 'Türkiye haritası yükleniyor.';

  return (
    <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)] lg:gap-8">
      {/* Harita */}
      <figure className="m-0">
        <div className="overflow-hidden rounded-2xl border border-slate-800 bg-[#050d1c]">
          <svg
            viewBox={`-12 -12 ${VIEW_W + 24} ${VIEW_H + 24}`}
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
                  <rect width="10" height="10" fill={`rgba(${LEVEL_RGB[level]}, 0.16)`} />
                  <rect width="3.5" height="10" fill={`rgba(${LEVEL_RGB[level]}, 0.7)`} />
                </pattern>
              ))}
            </defs>

            <g>
              {shapes === null
                ? null
                : shapes.map((s) => {
                    const level = levelByPlate.get(s.plate);
                    return (
                      <path
                        key={s.plate}
                        d={s.d}
                        fill={level ? `url(#${patternPrefix}-${level})` : '#0e1a2e'}
                        stroke={level ? `rgba(${LEVEL_RGB[level]}, 0.75)` : '#1f3250'}
                        strokeWidth={level ? 1.1 : 0.8}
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
                    fill={recent ? '#fb7185' : 'rgba(251, 113, 133, 0.28)'}
                    stroke={recent ? '#fecdd3' : 'rgba(253, 164, 175, 0.45)'}
                    strokeWidth={recent ? 1 : 0.6}
                    vectorEffect="non-scaling-stroke"
                  />
                );
              })}
            </g>

            {latest && (
              <g aria-hidden="true">
                {(() => {
                  const [x, y] = project(...latest.feature.geometry.coordinates);
                  const r = quakeRadius(magnitudeOf(latest.feature));
                  return (
                    <circle
                      className="quake-ping"
                      cx={x}
                      cy={y}
                      r={r}
                      fill="none"
                      stroke="#fda4af"
                      strokeWidth={1.5}
                      vectorEffect="non-scaling-stroke"
                    />
                  );
                })()}
              </g>
            )}
          </svg>
        </div>

        <figcaption className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-400">
          <span className="inline-flex items-center gap-2">
            <svg width="34" height="14" viewBox="0 0 34 14" aria-hidden="true">
              <circle cx="4" cy="7" r="2.4" fill="#fb7185" />
              <circle cx="13" cy="7" r="4" fill="#fb7185" />
              <circle cx="26" cy="7" r="6.5" fill="#fb7185" />
            </svg>
            Daire büyüklüğü depremin büyüklüğünü (M) gösterir
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-400" aria-hidden="true" />
            Son 24 saat
          </span>
          <span className="inline-flex items-center gap-2">
            <span
              className="h-2.5 w-2.5 rounded-full border border-rose-300/50 bg-rose-400/30"
              aria-hidden="true"
            />
            Önceki 6 gün
          </span>
          <span className="inline-flex items-center gap-2">
            {LEVELS.map((level) => (
              <span
                key={level}
                className="h-3 w-4 rounded-sm"
                style={{ backgroundImage: hatchBackground(level) }}
                aria-hidden="true"
              />
            ))}
            MGM sarı, turuncu ve kırmızı uyarı
          </span>
        </figcaption>
      </figure>

      {/* Özet ve listeler */}
      <div className="flex flex-col gap-6">
        {!liveLoaded ? (
          <div className="space-y-3" aria-hidden="true">
            <div className="h-16 animate-pulse rounded-xl bg-slate-900 motion-reduce:animate-none" />
            <div className="h-40 animate-pulse rounded-xl bg-slate-900 motion-reduce:animate-none" />
          </div>
        ) : feedFailed ? (
          <p
            role="status"
            className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-100"
          >
            Canlı deprem ve uyarı verileri şu an alınamadı. Birkaç dakika sonra sayfayı yenileyin;
            uzun vadeli risk katmanları bundan etkilenmez.
          </p>
        ) : (
          <>
            <dl className="grid grid-cols-2 gap-x-6 gap-y-4 tabular-nums">
              <div>
                <dt className="text-sm text-slate-400">Son 24 saatte</dt>
                <dd className="mt-1 text-2xl font-semibold text-white">
                  {last24h.length}{' '}
                  <span className="text-base font-normal text-slate-300">deprem</span>
                </dd>
              </div>
              <div>
                <dt className="text-sm text-slate-400">MGM uyarısı olan il</dt>
                <dd className="mt-1 text-2xl font-semibold text-white">{warnedProvinces.length}</dd>
              </div>
              {strongest && (
                <div className="col-span-2">
                  <dt className="text-sm text-slate-400">Son yedi günün en büyüğü</dt>
                  <dd className="mt-1 text-[15px] text-slate-200">
                    <span className="font-semibold text-white">
                      M{magnitudeOf(strongest.feature).toFixed(1)}
                    </span>{' '}
                    {prettyLocation(
                      strongest.feature.properties.location,
                      strongest.feature.properties.source,
                    )}
                    ,{' '}
                    <time dateTime={strongest.feature.properties.time}>
                      {dayTimeFormat.format(strongest.time)}
                    </time>
                  </dd>
                </div>
              )}
            </dl>

            <div>
              <h3 className="text-sm font-semibold text-slate-200">En son depremler</h3>
              {byTimeDesc.length === 0 ? (
                <p className="mt-2 text-sm text-slate-400">Son yedi günde kayıtlı deprem yok.</p>
              ) : (
                <ol className="mt-2 divide-y divide-slate-800/80 border-y border-slate-800/80">
                  {byTimeDesc.slice(0, 5).map(({ feature, time }) => {
                    const p = feature.properties;
                    const place = prettyLocation(p.location, p.source);
                    const body = (
                      <>
                        <span className="w-12 shrink-0 font-semibold tabular-nums text-rose-200">
                          M{magnitudeOf(feature).toFixed(1)}
                        </span>
                        <span className="min-w-0 flex-1 truncate text-slate-200">{place}</span>
                        <span className="shrink-0 text-xs text-slate-400">
                          <time dateTime={p.time} title={dayTimeFormat.format(time)}>
                            {relativeTime(time, now)}
                          </time>
                        </span>
                      </>
                    );
                    return (
                      <li key={p.id}>
                        {p.url ? (
                          <a
                            href={p.url}
                            target="_blank"
                            rel="noreferrer"
                            className="flex items-center gap-3 py-2.5 text-sm hover:bg-slate-900/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300"
                          >
                            {body}
                            <span className="sr-only">, {p.source} kaydını yeni sekmede aç</span>
                          </a>
                        ) : (
                          <div className="flex items-center gap-3 py-2.5 text-sm">{body}</div>
                        )}
                      </li>
                    );
                  })}
                </ol>
              )}
            </div>

            <div>
              <h3 className="text-sm font-semibold text-slate-200">MGM hava uyarıları</h3>
              {warnedProvinces.length === 0 ? (
                <p className="mt-2 text-sm text-slate-400">Şu an yürürlükte il uyarısı yok.</p>
              ) : (
                <ul className="mt-2 flex flex-wrap gap-1.5">
                  {warnedProvinces.map((w) => (
                    <li
                      key={w.province}
                      className={`rounded-full border px-2.5 py-0.5 text-xs ${LEVEL_CHIP[w.level]}`}
                    >
                      {w.province}
                      <span className="sr-only">: {LEVEL_LABEL[w.level]} uyarı</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <p
              className={`text-xs leading-relaxed ${isStale ? 'text-amber-200' : 'text-slate-400'}`}
            >
              {isStale ? 'Veriler en son ' : 'Veriler '}
              <time dateTime={liveFeeds.meta.generatedAt}>{relativeTime(refTime, now)}</time>{' '}
              {isStale
                ? 'güncellendi; canlı akış gecikmiş olabilir.'
                : 'güncellendi. Kaynaklar AFAD, Kandilli (KOERİ), EMSC ve MGM; sunucu 15 dakikada bir yeniler.'}{' '}
              Resmî uyarı sistemi değildir; AFAD ve MGM duyurularını esas alın.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
