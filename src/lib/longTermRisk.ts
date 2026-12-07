import { sampleCogValueAt } from './cogReader';
import {
  ClimateScenarioId,
  HorizonYears,
  LongTermHorizonRow,
  LongTermRiskProfile,
  RiskLevel,
} from '../types/risk';

interface AqueductProps {
  pfaf_id?: number;
  name_1?: string | null;
  bws_score?: number | null;
  bws_label?: string | null;
  bau30_ws_x_s?: number | null;
  bau50_ws_x_s?: number | null;
  bau80_ws_x_s?: number | null;
  pes30_ws_x_s?: number | null;
  pes50_ws_x_s?: number | null;
  pes80_ws_x_s?: number | null;
}

interface PolygonRings {
  bbox: [number, number, number, number];
  rings: number[][][];
}

interface CachedBasin {
  props: AqueductProps;
  polygons: PolygonRings[];
  centerLon: number;
  centerLat: number;
}

interface FaultProps {
  name?: string | null;
  slip_rate_mm?: number | null;
}

interface CachedFault {
  props: FaultProps;
  bbox: [number, number, number, number];
  lines: number[][][];
}

const HORIZONS: HorizonYears[] = [1, 5, 10, 20, 50];

let basinsCache: Promise<CachedBasin[]> | null = null;
let faultsCache: Promise<CachedFault[]> | null = null;

function computeRingBbox(rings: number[][][]): [number, number, number, number] {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const ring of rings) {
    for (const [x, y] of ring) {
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
  }
  return [minX, minY, maxX, maxY];
}

function pointInRing(lon: number, lat: number, ring: number[][]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0];
    const yi = ring[i][1];
    const xj = ring[j][0];
    const yj = ring[j][1];
    const intersect = yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function pointInPolygonWithHoles(lon: number, lat: number, poly: PolygonRings): boolean {
  const [minX, minY, maxX, maxY] = poly.bbox;
  if (lon < minX || lon > maxX || lat < minY || lat > maxY) return false;
  if (!poly.rings.length || !pointInRing(lon, lat, poly.rings[0])) return false;
  for (let i = 1; i < poly.rings.length; i += 1) {
    if (pointInRing(lon, lat, poly.rings[i])) return false;
  }
  return true;
}

async function getBasins(): Promise<CachedBasin[]> {
  if (!basinsCache) {
    basinsCache = fetch('/data/layers/aqueduct_water_stress_tr.geojson')
      .then((res) => {
        if (!res.ok) throw new Error('Aqueduct verisi yüklenemedi');
        return res.json();
      })
      .then((fc: GeoJSON.FeatureCollection<GeoJSON.Polygon | GeoJSON.MultiPolygon, AqueductProps>) =>
        (fc.features || []).map((f) => {
          const rawPolys =
            f.geometry?.type === 'Polygon'
              ? [f.geometry.coordinates]
              : f.geometry?.type === 'MultiPolygon'
                ? f.geometry.coordinates
                : [];
          const polygons: PolygonRings[] = rawPolys.map((rings) => ({
            bbox: computeRingBbox(rings),
            rings,
          }));
          let minX = Infinity;
          let minY = Infinity;
          let maxX = -Infinity;
          let maxY = -Infinity;
          for (const p of polygons) {
            minX = Math.min(minX, p.bbox[0]);
            minY = Math.min(minY, p.bbox[1]);
            maxX = Math.max(maxX, p.bbox[2]);
            maxY = Math.max(maxY, p.bbox[3]);
          }
          return {
            props: f.properties ?? {},
            polygons,
            centerLon: (minX + maxX) / 2,
            centerLat: (minY + maxY) / 2,
          };
        })
      )
      .catch(() => []);
  }
  return basinsCache;
}

async function getFaults(): Promise<CachedFault[]> {
  if (!faultsCache) {
    faultsCache = fetch('/data/layers/turkey_active_faults.geojson')
      .then((res) => {
        if (!res.ok) throw new Error('Diri fay verisi yüklenemedi');
        return res.json();
      })
      .then((fc: GeoJSON.FeatureCollection<GeoJSON.LineString | GeoJSON.MultiLineString, FaultProps>) =>
        (fc.features || []).map((f) => {
          const lines =
            f.geometry?.type === 'LineString'
              ? [f.geometry.coordinates]
              : f.geometry?.type === 'MultiLineString'
                ? f.geometry.coordinates
                : [];
          return {
            props: f.properties ?? {},
            bbox: computeRingBbox(lines),
            lines,
          };
        })
      )
      .catch(() => []);
  }
  return faultsCache;
}

function approxKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const meanLatRad = (((lat1 + lat2) / 2) * Math.PI) / 180;
  const dLatKm = (lat2 - lat1) * 111.32;
  const dLonKm = (lon2 - lon1) * 111.32 * Math.cos(meanLatRad);
  return Math.hypot(dLatKm, dLonKm);
}

function pointToSegmentKm(
  lat: number,
  lon: number,
  aLon: number,
  aLat: number,
  bLon: number,
  bLat: number
): number {
  const cosLat = Math.cos((lat * Math.PI) / 180);
  const kx = 111.32 * cosLat;
  const ky = 111.32;
  const ax = (aLon - lon) * kx;
  const ay = (aLat - lat) * ky;
  const bx = (bLon - lon) * kx;
  const by = (bLat - lat) * ky;
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq <= 1e-9) return Math.hypot(ax, ay);
  const t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / lenSq));
  return Math.hypot(ax + t * dx, ay + t * dy);
}

function findNearestFault(
  lat: number,
  lon: number,
  faults: CachedFault[]
): { name: string | null; km: number | null; slipMm: number | null } {
  let bestKm = Infinity;
  let bestProps: FaultProps | null = null;

  for (const f of faults) {
    const [minX, minY, maxX, maxY] = f.bbox;
    // Quick bbox lower-bound distance skip if we already have a closer candidate
    const clampedLon = Math.max(minX, Math.min(maxX, lon));
    const clampedLat = Math.max(minY, Math.min(maxY, lat));
    if (approxKm(lat, lon, clampedLat, clampedLon) > bestKm) continue;

    for (const line of f.lines) {
      for (let i = 0; i < line.length - 1; i += 1) {
        const d = pointToSegmentKm(lat, lon, line[i][0], line[i][1], line[i + 1][0], line[i + 1][1]);
        if (d < bestKm) {
          bestKm = d;
          bestProps = f.props;
        }
      }
    }
  }

  if (!bestProps || !Number.isFinite(bestKm)) {
    return { name: null, km: null, slipMm: null };
  }

  return {
    name: bestProps.name ?? 'İsimsiz Diri Fay Segmenti',
    km: Number(bestKm.toFixed(1)),
    slipMm:
      bestProps.slip_rate_mm !== null && bestProps.slip_rate_mm !== undefined
        ? Number(Number(bestProps.slip_rate_mm).toFixed(2))
        : null,
  };
}

function findBasin(lat: number, lon: number, basins: CachedBasin[]): AqueductProps | null {
  for (const b of basins) {
    for (const poly of b.polygons) {
      if (pointInPolygonWithHoles(lon, lat, poly)) {
        return b.props;
      }
    }
  }

  // Coastal / boundary fallback within 15 km
  let bestDist = 15;
  let best: AqueductProps | null = null;
  for (const b of basins) {
    const d = approxKm(lat, lon, b.centerLat, b.centerLon);
    if (d < bestDist) {
      bestDist = d;
      best = b.props;
    }
  }
  return best;
}

function interpolateAnchors(
  targetYear: number,
  anchors: Array<[number, number | null]>,
  clampRange?: [number, number]
): number | null {
  const valid = anchors.filter((a): a is [number, number] => a[1] !== null && Number.isFinite(a[1]));
  if (!valid.length) return null;

  let val: number;
  if (valid.length === 1) {
    val = valid[0][1];
  } else if (targetYear <= valid[0][0]) {
    const [x0, y0] = valid[0];
    const [x1, y1] = valid[1];
    val = y0 + ((targetYear - x0) / (x1 - x0)) * (y1 - y0);
  } else if (targetYear >= valid[valid.length - 1][0]) {
    const [x0, y0] = valid[valid.length - 2];
    const [x1, y1] = valid[valid.length - 1];
    val = y1 + ((targetYear - x1) / (x1 - x0)) * (y1 - y0);
  } else {
    val = valid[0][1];
    for (let i = 0; i < valid.length - 1; i += 1) {
      const [x0, y0] = valid[i];
      const [x1, y1] = valid[i + 1];
      if (targetYear >= x0 && targetYear <= x1) {
        val = y0 + ((targetYear - x0) / (x1 - x0)) * (y1 - y0);
        break;
      }
    }
  }

  if (clampRange) {
    val = Math.max(clampRange[0], Math.min(clampRange[1], val));
  }
  return Number(val.toFixed(2));
}

function scoreToLevel(score: number): RiskLevel {
  if (score >= 75) return 'Çok Yüksek';
  if (score >= 50) return 'Yüksek';
  if (score >= 25) return 'Orta';
  return 'Düşük';
}

function waterStressLabelTr(score: number | null): string {
  if (score === null) return 'Veri Yok';
  if (score >= 4) return 'Aşırı Yüksek (>%80)';
  if (score >= 3) return 'Yüksek (%40–80)';
  if (score >= 2) return 'Orta-Yüksek (%20–40)';
  if (score >= 1) return 'Düşük-Orta (%10–20)';
  return 'Düşük (<%10)';
}

function baselineWaterLabelTr(rawLabel?: string | null, score?: number | null): string {
  if (score !== null && score !== undefined) return waterStressLabelTr(score);
  return rawLabel || 'Veri Yok';
}

export async function computeLongTermRiskProfile(
  lat: number,
  lon: number
): Promise<LongTermRiskProfile> {
  const baseYear = new Date().getFullYear();

  const [
    basins,
    faults,
    pga50y,
    pga475y,
    d10,
    d20,
    d50,
    d100,
    subsRaw,
    t245_30,
    t245_50,
    t245_70,
    t585_30,
    t585_50,
    t585_70,
    p245_30,
    p245_50,
    p245_70,
    p585_30,
    p585_50,
    p585_70,
  ] = await Promise.all([
    getBasins(),
    getFaults(),
    sampleCogValueAt('/data/horizons/eshm20_pga_50y_tr.tif', lon, lat, true),
    sampleCogValueAt('/data/layers/eshm20_pga_tr.tif', lon, lat, true),
    sampleCogValueAt('/data/horizons/flood_10y_tr.tif', lon, lat, false),
    sampleCogValueAt('/data/horizons/flood_20y_tr.tif', lon, lat, false),
    sampleCogValueAt('/data/horizons/flood_50y_tr.tif', lon, lat, false),
    sampleCogValueAt('/data/layers/flood_100y_tr.tif', lon, lat, false),
    sampleCogValueAt('/data/layers/subsidence_tr.tif', lon, lat, false),
    sampleCogValueAt('/data/horizons/cmip6_tmax_ssp245_2030.tif', lon, lat, true),
    sampleCogValueAt('/data/horizons/cmip6_tmax_ssp245_2050.tif', lon, lat, true),
    sampleCogValueAt('/data/horizons/cmip6_tmax_ssp245_2070.tif', lon, lat, true),
    sampleCogValueAt('/data/horizons/cmip6_tmax_ssp585_2030.tif', lon, lat, true),
    sampleCogValueAt('/data/horizons/cmip6_tmax_ssp585_2050.tif', lon, lat, true),
    sampleCogValueAt('/data/horizons/cmip6_tmax_ssp585_2070.tif', lon, lat, true),
    sampleCogValueAt('/data/horizons/cmip6_prec_ssp245_2030.tif', lon, lat, true),
    sampleCogValueAt('/data/horizons/cmip6_prec_ssp245_2050.tif', lon, lat, true),
    sampleCogValueAt('/data/horizons/cmip6_prec_ssp245_2070.tif', lon, lat, true),
    sampleCogValueAt('/data/horizons/cmip6_prec_ssp585_2030.tif', lon, lat, true),
    sampleCogValueAt('/data/horizons/cmip6_prec_ssp585_2050.tif', lon, lat, true),
    sampleCogValueAt('/data/horizons/cmip6_prec_ssp585_2070.tif', lon, lat, true),
  ]);

  const nearestFault = findNearestFault(lat, lon, faults);
  const basin = findBasin(lat, lon, basins);

  const depth10y = d10 !== null && d10 > 0 ? Number(d10.toFixed(2)) : 0;
  const depth20y = d20 !== null && d20 > 0 ? Number(d20.toFixed(2)) : 0;
  const depth50y = d50 !== null && d50 > 0 ? Number(d50.toFixed(2)) : 0;
  const depth100y = d100 !== null && d100 > 0 ? Number(d100.toFixed(2)) : 0;

  let triggerReturnPeriod: 10 | 20 | 50 | 100 | null = null;
  if (depth10y >= 0.05) triggerReturnPeriod = 10;
  else if (depth20y >= 0.05) triggerReturnPeriod = 20;
  else if (depth50y >= 0.05) triggerReturnPeriod = 50;
  else if (depth100y >= 0.05) triggerReturnPeriod = 100;

  const annualSubsidence =
    subsRaw !== null ? Number(Math.max(0, subsRaw).toFixed(2)) : null;

  const baseWs =
    basin?.bws_score !== null && basin?.bws_score !== undefined
      ? Number(Number(basin.bws_score).toFixed(2))
      : null;

  const horizons: LongTermHorizonRow[] = HORIZONS.map((T) => {
    const targetYear = baseYear + T;

    // 1. Seismic Poisson exceedance probability & score
    const seismicDesignProbPct = Number(((1 - Math.exp(-T / 475)) * 100).toFixed(1));
    const seismicModerateProbPct = Number(((1 - Math.exp(-T / 50)) * 100).toFixed(1));
    const pgaFactor = pga475y !== null ? Math.min(1, pga475y / 0.55) : 0.3;
    const faultBonus =
      nearestFault.km !== null && nearestFault.km <= 15
        ? ((15 - nearestFault.km) / 15) * 18
        : 0;
    const horizonSeismicScale = 0.45 + 0.55 * Math.min(1, seismicModerateProbPct / 63.2);
    const seismicScore = Math.min(
      100,
      Math.round(pgaFactor * 82 * horizonSeismicScale + faultBonus)
    );
    const seismicLevel = scoreToLevel(seismicScore);

    // 2. Flood probability & expected depth at horizon
    let floodProbPct = 0;
    let floodDepthM = 0;
    if (triggerReturnPeriod !== null) {
      floodProbPct = Number(
        ((1 - Math.pow(1 - 1 / triggerReturnPeriod, T)) * 100).toFixed(1)
      );
      if (T >= 50) {
        floodDepthM = Math.max(depth10y, depth20y, depth50y);
      } else if (T >= 20) {
        floodDepthM = Math.max(depth10y, depth20y, depth50y > 0 ? depth50y * 0.65 : 0);
      } else if (T >= 10) {
        floodDepthM = Math.max(depth10y, depth20y > 0 ? depth20y * 0.7 : 0);
      } else {
        floodDepthM = depth10y || depth20y || depth50y || depth100y;
      }
      if (floodDepthM <= 0) {
        floodDepthM = depth100y || depth50y || depth20y || depth10y;
      }
      floodDepthM = Number(floodDepthM.toFixed(2));
    }
    const depthFactor = Math.min(1, floodDepthM / 1.5);
    const floodScore =
      triggerReturnPeriod === null
        ? 5
        : Math.min(100, Math.round(floodProbPct * 0.65 + depthFactor * 35));
    const floodLevel = scoreToLevel(floodScore);

    // 3. Climate (SSP2-4.5 & SSP5-8.5 interpolation anchored from 1985 = 0)
    const warm245 = interpolateAnchors(
      targetYear,
      [
        [1985, 0],
        [2030, t245_30],
        [2050, t245_50],
        [2070, t245_70],
      ],
      [0, 10]
    );
    const warm585 = interpolateAnchors(
      targetYear,
      [
        [1985, 0],
        [2030, t585_30],
        [2050, t585_50],
        [2070, t585_70],
      ],
      [0, 10]
    );
    const prec245 = interpolateAnchors(
      targetYear,
      [
        [1985, 0],
        [2030, p245_30],
        [2050, p245_50],
        [2070, p245_70],
      ],
      [-80, 120]
    );
    const prec585 = interpolateAnchors(
      targetYear,
      [
        [1985, 0],
        [2030, p585_30],
        [2050, p585_50],
        [2070, p585_70],
      ],
      [-80, 120]
    );

    const calcClimateScore = (warm: number | null, prec: number | null) => {
      const wScore = warm !== null ? Math.min(75, (warm / 5.5) * 75) : 20;
      const dScore = prec !== null && prec < 0 ? Math.min(25, (Math.abs(prec) / 30) * 25) : 0;
      return Math.min(100, Math.round(wScore + dScore));
    };
    const climateScore245 = calcClimateScore(warm245, prec245);
    const climateScore585 = calcClimateScore(warm585, prec585);

    // 4. Water stress (WRI BAU ~ SSP2-4.5, PES ~ SSP5-8.5)
    const ws245 = interpolateAnchors(
      targetYear,
      [
        [2025, baseWs],
        [2030, basin?.bau30_ws_x_s ?? null],
        [2050, basin?.bau50_ws_x_s ?? null],
        [2080, basin?.bau80_ws_x_s ?? null],
      ],
      [0, 5]
    );
    const ws585 = interpolateAnchors(
      targetYear,
      [
        [2025, baseWs],
        [2030, basin?.pes30_ws_x_s ?? null],
        [2050, basin?.pes50_ws_x_s ?? null],
        [2080, basin?.pes80_ws_x_s ?? null],
      ],
      [0, 5]
    );
    const wsScore245 = ws245 !== null ? Math.round((ws245 / 5) * 100) : 25;
    const wsScore585 = ws585 !== null ? Math.round((ws585 / 5) * 100) : 25;

    // 5. Cumulative subsidence (cm)
    const subsidenceCumulativeCm =
      annualSubsidence !== null ? Number((annualSubsidence * T).toFixed(1)) : null;
    const subScore =
      subsidenceCumulativeCm !== null
        ? Math.min(100, Math.round((subsidenceCumulativeCm / 25) * 100))
        : 5;
    const subsidenceLevel = scoreToLevel(subScore);

    // 6. Composite physical risk score per scenario
    const composite245 = Math.round(
      seismicScore * 0.25 +
        climateScore245 * 0.25 +
        wsScore245 * 0.2 +
        floodScore * 0.2 +
        subScore * 0.1
    );
    const composite585 = Math.round(
      seismicScore * 0.25 +
        climateScore585 * 0.25 +
        wsScore585 * 0.2 +
        floodScore * 0.2 +
        subScore * 0.1
    );

    const warmingC: Record<ClimateScenarioId, number | null> = {
      ssp245: warm245,
      ssp585: warm585,
    };
    const precipChangePct: Record<ClimateScenarioId, number | null> = {
      ssp245: prec245,
      ssp585: prec585,
    };
    const waterStressScore: Record<ClimateScenarioId, number | null> = {
      ssp245: ws245,
      ssp585: ws585,
    };

    return {
      horizonYears: T,
      targetYear,
      seismicDesignProbPct,
      seismicModerateProbPct,
      seismicLevel,
      floodProbPct,
      floodDepthM,
      floodLevel,
      warmingC,
      precipChangePct,
      climateLevel: {
        ssp245: scoreToLevel(climateScore245),
        ssp585: scoreToLevel(climateScore585),
      },
      waterStressScore,
      waterStressLabel: {
        ssp245: waterStressLabelTr(ws245),
        ssp585: waterStressLabelTr(ws585),
      },
      waterLevel: {
        ssp245: scoreToLevel(wsScore245),
        ssp585: scoreToLevel(wsScore585),
      },
      subsidenceCumulativeCm,
      subsidenceLevel,
      hazardScores: {
        seismic: seismicScore,
        flood: floodScore,
        climate: {
          ssp245: climateScore245,
          ssp585: climateScore585,
        },
        water: {
          ssp245: wsScore245,
          ssp585: wsScore585,
        },
        subsidence: subScore,
      },
      compositeScore: {
        ssp245: composite245,
        ssp585: composite585,
      },
      compositeLevel: {
        ssp245: scoreToLevel(composite245),
        ssp585: scoreToLevel(composite585),
      },
    };
  });

  return {
    lat,
    lon,
    computedAt: new Date().toISOString(),
    seismic: {
      pga50y: pga50y !== null ? Number(pga50y.toFixed(3)) : null,
      pga475y: pga475y !== null ? Number(pga475y.toFixed(3)) : null,
      nearestFaultName: nearestFault.name,
      nearestFaultKm: nearestFault.km,
      nearestFaultSlipMm: nearestFault.slipMm,
    },
    flood: {
      depth10y,
      depth20y,
      depth50y,
      depth100y,
      triggerReturnPeriod,
    },
    waterBasin: {
      pfafId: basin?.pfaf_id ?? null,
      provinceName: basin?.name_1 ?? null,
      baselineScore: baseWs,
      baselineLabel: baselineWaterLabelTr(basin?.bws_label, baseWs),
    },
    subsidenceAnnualCm: annualSubsidence,
    horizons,
  };
}
