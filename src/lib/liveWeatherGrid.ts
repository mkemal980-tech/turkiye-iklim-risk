import { WeatherFieldKind } from '../types/risk';

// Regional regular lat/lon grid covering Türkiye, Aegean, Black Sea, Eastern Med & neighbors
export const WEATHER_GRID_ROWS = 11;
export const WEATHER_GRID_COLS = 17;
export const WEATHER_LAT_MIN = 33.0;
export const WEATHER_LAT_STEP = 1.15; // 33.0 .. 44.5
export const WEATHER_LAT_MAX = WEATHER_LAT_MIN + (WEATHER_GRID_ROWS - 1) * WEATHER_LAT_STEP;
export const WEATHER_LON_MIN = 22.0;
export const WEATHER_LON_STEP = 1.65; // 22.0 .. 48.4
export const WEATHER_LON_MAX = WEATHER_LON_MIN + (WEATHER_GRID_COLS - 1) * WEATHER_LON_STEP;

export const WEATHER_IMAGE_BOUNDS: [
  [number, number],
  [number, number],
  [number, number],
  [number, number],
] = [
  [WEATHER_LON_MIN, WEATHER_LAT_MAX],
  [WEATHER_LON_MAX, WEATHER_LAT_MAX],
  [WEATHER_LON_MAX, WEATHER_LAT_MIN],
  [WEATHER_LON_MIN, WEATHER_LAT_MIN],
];

export interface WeatherGridData {
  rows: number;
  cols: number;
  latMin: number;
  latMax: number;
  latStep: number;
  lonMin: number;
  lonMax: number;
  lonStep: number;
  times: string[];
  nowIndex: number;
  fetchedAt: number;
  /** Per time step Float32Array of length rows * cols (row 0 = latMin, col 0 = lonMin) */
  tempC: Float32Array[];
  /** Hourly precipitation intensity (mm/h) averaged over the 3h step */
  precipMmPerHour: Float32Array[];
  /** Wind speed at 10m (km/h) */
  windSpeedKmh: Float32Array[];
  /** Meteorological wind vector components (km/h): u = eastward, v = northward (direction wind blows TOWARD) */
  windU: Float32Array[];
  windV: Float32Array[];
}

export interface SampledWeatherPoint {
  tempC: number;
  precipMmPerHour: number;
  windSpeedKmh: number;
  windU: number;
  windV: number;
  /** Direction wind blows FROM in meteorological degrees (0=N, 90=E, 180=S, 270=W) */
  windFromDeg: number;
  windCompassTr: string;
}

interface OpenMeteoGridCellResponse {
  hourly?: {
    time?: string[];
    temperature_2m?: Array<number | null>;
    precipitation?: Array<number | null>;
    wind_speed_10m?: Array<number | null>;
    wind_direction_10m?: Array<number | null>;
  };
}

const CACHE_TTL_MS = 15 * 60 * 1000;
let cachedGridPromise: Promise<WeatherGridData> | null = null;
let cachedGridFetchedAt = 0;

function buildGridCoordinateParams(): { lats: string; lons: string } {
  const latParts: string[] = [];
  const lonParts: string[] = [];
  for (let r = 0; r < WEATHER_GRID_ROWS; r += 1) {
    const lat = (WEATHER_LAT_MIN + r * WEATHER_LAT_STEP).toFixed(2);
    for (let c = 0; c < WEATHER_GRID_COLS; c += 1) {
      const lon = (WEATHER_LON_MIN + c * WEATHER_LON_STEP).toFixed(2);
      latParts.push(lat);
      lonParts.push(lon);
    }
  }
  return { lats: latParts.join(','), lons: lonParts.join(',') };
}

function findClosestTimeIndex(times: string[]): number {
  if (!times.length) return 0;
  const nowMs = Date.now();
  let bestIdx = 0;
  let bestDiff = Infinity;
  for (let i = 0; i < times.length; i += 1) {
    // Parse ISO local Istanbul timestamp
    const parsed = Date.parse(times[i]);
    if (Number.isFinite(parsed)) {
      const diff = Math.abs(parsed - nowMs);
      if (diff < bestDiff) {
        bestDiff = diff;
        bestIdx = i;
      }
    }
  }
  return bestIdx;
}

export async function fetchLiveWeatherGrid(forceRefresh = false): Promise<WeatherGridData> {
  const now = Date.now();
  if (!forceRefresh && cachedGridPromise && now - cachedGridFetchedAt < CACHE_TTL_MS) {
    return cachedGridPromise;
  }

  cachedGridFetchedAt = now;
  cachedGridPromise = (async () => {
    const { lats, lons } = buildGridCoordinateParams();
    const url =
      `https://api.open-meteo.com/v1/forecast?latitude=${lats}&longitude=${lons}` +
      `&hourly=temperature_2m,precipitation,wind_speed_10m,wind_direction_10m` +
      `&temporal_resolution=hourly_3&forecast_days=7&timezone=Europe%2FIstanbul`;

    const res = await fetch(url);
    if (!res.ok) {
      throw new Error(`Canlı atmosfer verisi alınamadı (HTTP ${res.status})`);
    }
    const raw = (await res.json()) as OpenMeteoGridCellResponse[];
    const cellCount = WEATHER_GRID_ROWS * WEATHER_GRID_COLS;
    if (!Array.isArray(raw) || raw.length < cellCount) {
      throw new Error('Canlı atmosfer ızgara verisi eksik döndü.');
    }

    const times = raw[0]?.hourly?.time ?? [];
    const stepCount = times.length;
    if (stepCount === 0) {
      throw new Error('Zaman serisi bulunamadı.');
    }

    const tempC: Float32Array[] = Array.from({ length: stepCount }, () => new Float32Array(cellCount));
    const precipMmPerHour: Float32Array[] = Array.from(
      { length: stepCount },
      () => new Float32Array(cellCount)
    );
    const windSpeedKmh: Float32Array[] = Array.from(
      { length: stepCount },
      () => new Float32Array(cellCount)
    );
    const windU: Float32Array[] = Array.from({ length: stepCount }, () => new Float32Array(cellCount));
    const windV: Float32Array[] = Array.from({ length: stepCount }, () => new Float32Array(cellCount));

    const degToRad = Math.PI / 180;

    for (let idx = 0; idx < cellCount; idx += 1) {
      const h = raw[idx]?.hourly;
      const tArr = h?.temperature_2m ?? [];
      const pArr = h?.precipitation ?? [];
      const wsArr = h?.wind_speed_10m ?? [];
      const wdArr = h?.wind_direction_10m ?? [];

      for (let t = 0; t < stepCount; t += 1) {
        const temp = Number(tArr[t] ?? 15);
        // Open-Meteo 3-hourly precipitation is 3h sum in mm; convert to mm/h rate like Criora
        const p3h = Math.max(0, Number(pArr[t] ?? 0));
        const pRate = p3h / 3;
        const speed = Math.max(0, Number(wsArr[t] ?? 0));
        const fromDeg = Number(wdArr[t] ?? 0);
        const rad = fromDeg * degToRad;

        tempC[t][idx] = Number.isFinite(temp) ? temp : 15;
        precipMmPerHour[t][idx] = Number.isFinite(pRate) ? pRate : 0;
        windSpeedKmh[t][idx] = Number.isFinite(speed) ? speed : 0;
        // Meteorological FROM direction -> flow vector (u east, v north)
        windU[t][idx] = Number.isFinite(speed) ? -speed * Math.sin(rad) : 0;
        windV[t][idx] = Number.isFinite(speed) ? -speed * Math.cos(rad) : 0;
      }
    }

    return {
      rows: WEATHER_GRID_ROWS,
      cols: WEATHER_GRID_COLS,
      latMin: WEATHER_LAT_MIN,
      latMax: WEATHER_LAT_MAX,
      latStep: WEATHER_LAT_STEP,
      lonMin: WEATHER_LON_MIN,
      lonMax: WEATHER_LON_MAX,
      lonStep: WEATHER_LON_STEP,
      times,
      nowIndex: findClosestTimeIndex(times),
      fetchedAt: Date.now(),
      tempC,
      precipMmPerHour,
      windSpeedKmh,
      windU,
      windV,
    };
  })().catch((err) => {
    cachedGridPromise = null;
    throw err;
  });

  return cachedGridPromise;
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function clampInt(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

/** Fast bilinear interpolation for real-time 60 FPS particle advection & point queries */
export function sampleBilinearScalar(
  field: Float32Array,
  grid: WeatherGridData,
  lon: number,
  lat: number
): number {
  const gx = clamp((lon - grid.lonMin) / grid.lonStep, 0, grid.cols - 1.0001);
  const gy = clamp((lat - grid.latMin) / grid.latStep, 0, grid.rows - 1.0001);
  const c0 = Math.floor(gx);
  const r0 = Math.floor(gy);
  const c1 = Math.min(grid.cols - 1, c0 + 1);
  const r1 = Math.min(grid.rows - 1, r0 + 1);
  const tx = gx - c0;
  const ty = gy - r0;

  const cols = grid.cols;
  const v00 = field[r0 * cols + c0];
  const v10 = field[r0 * cols + c1];
  const v01 = field[r1 * cols + c0];
  const v11 = field[r1 * cols + c1];

  const top = v00 + (v10 - v00) * tx;
  const bot = v01 + (v11 - v01) * tx;
  return top + (bot - top) * ty;
}

/** Catmull-Rom 1D cubic kernel for organic, rounded meteorological contours (zero boxy cells) */
function cubicHermite(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const a = -0.5 * p0 + 1.5 * p1 - 1.5 * p2 + 0.5 * p3;
  const b = p0 - 2.5 * p1 + 2.0 * p2 - 0.5 * p3;
  const c = -0.5 * p0 + 0.5 * p2;
  const d = p1;
  return ((a * t + b) * t + c) * t + d;
}

export function sampleBicubicScalar(
  field: Float32Array,
  grid: WeatherGridData,
  lon: number,
  lat: number
): number {
  const gx = clamp((lon - grid.lonMin) / grid.lonStep, 0, grid.cols - 1.0001);
  const gy = clamp((lat - grid.latMin) / grid.latStep, 0, grid.rows - 1.0001);
  const c1 = Math.floor(gx);
  const r1 = Math.floor(gy);
  const tx = gx - c1;
  const ty = gy - r1;

  const cols = grid.cols;
  const rows = grid.rows;

  const r0 = clampInt(r1 - 1, 0, rows - 1);
  const r2 = clampInt(r1 + 1, 0, rows - 1);
  const r3 = clampInt(r1 + 2, 0, rows - 1);

  const c0 = clampInt(c1 - 1, 0, cols - 1);
  const c2 = clampInt(c1 + 1, 0, cols - 1);
  const c3 = clampInt(c1 + 2, 0, cols - 1);

  const rowVal = (r: number) => {
    const base = r * cols;
    return cubicHermite(field[base + c0], field[base + c1], field[base + c2], field[base + c3], tx);
  };

  return cubicHermite(rowVal(r0), rowVal(r1), rowVal(r2), rowVal(r3), ty);
}

export function compassDirectionTr(fromDeg: number): string {
  const norm = ((fromDeg % 360) + 360) % 360;
  const dirs = ['K', 'KD', 'D', 'GD', 'G', 'GB', 'B', 'KB'];
  return dirs[Math.round(norm / 45) % 8];
}

export function sampleWeatherAt(
  grid: WeatherGridData,
  stepIndex: number,
  lon: number,
  lat: number
): SampledWeatherPoint {
  const idx = clampInt(stepIndex, 0, grid.times.length - 1);
  const tempC = sampleBicubicScalar(grid.tempC[idx], grid, lon, lat);
  const precipMmPerHour = Math.max(
    0,
    sampleBicubicScalar(grid.precipMmPerHour[idx], grid, lon, lat)
  );
  const u = sampleBilinearScalar(grid.windU[idx], grid, lon, lat);
  const v = sampleBilinearScalar(grid.windV[idx], grid, lon, lat);
  const vecSpeed = Math.hypot(u, v);
  const scalarSpeed = Math.max(0, sampleBilinearScalar(grid.windSpeedKmh[idx], grid, lon, lat));
  const windSpeedKmh = Math.max(vecSpeed, scalarSpeed * 0.92);

  // Convert (u, v) flow vector back to meteorological FROM angle
  const fromRad = Math.atan2(-u, -v);
  const windFromDeg = (((fromRad * 180) / Math.PI) + 360) % 360;

  return {
    tempC: Number(tempC.toFixed(1)),
    precipMmPerHour: Number(precipMmPerHour.toFixed(2)),
    windSpeedKmh: Number(windSpeedKmh.toFixed(1)),
    windU: u,
    windV: v,
    windFromDeg: Math.round(windFromDeg),
    windCompassTr: compassDirectionTr(windFromDeg),
  };
}

export function sampleTimeSeriesAt(
  grid: WeatherGridData,
  kind: WeatherFieldKind,
  lon: number,
  lat: number
): number[] {
  const out: number[] = new Array(grid.times.length);
  for (let t = 0; t < grid.times.length; t += 1) {
    if (kind === 'precipitation') {
      out[t] = Math.max(0, Number(sampleBilinearScalar(grid.precipMmPerHour[t], grid, lon, lat).toFixed(2)));
    } else if (kind === 'temperature') {
      out[t] = Number(sampleBilinearScalar(grid.tempC[t], grid, lon, lat).toFixed(1));
    } else {
      out[t] = Math.max(0, Number(sampleBilinearScalar(grid.windSpeedKmh[t], grid, lon, lat).toFixed(1)));
    }
  }
  return out;
}

// Color ramps matching Criora's light editorial Positron cartography
type ColorStop = [number, number, number, number, number]; // [val, r, g, b, alpha(0..255)]

const PRECIP_STOPS: ColorStop[] = [
  [0.04, 130, 175, 248, 0],
  [0.12, 118, 165, 246, 125],
  [0.9, 74, 120, 228, 182],
  [2.5, 98, 71, 212, 210],
  [8.0, 196, 62, 118, 228],
  [20.0, 245, 179, 53, 242],
];

const TEMP_STOPS: ColorStop[] = [
  [-15, 49, 46, 129, 178],
  [-5, 37, 99, 235, 172],
  [2, 6, 182, 212, 165],
  [10, 16, 185, 129, 162],
  [18, 234, 179, 8, 168],
  [26, 249, 115, 22, 182],
  [34, 220, 38, 38, 198],
  [42, 127, 29, 29, 214],
];

const WIND_STOPS: ColorStop[] = [
  [0, 148, 197, 235, 22],
  [10, 56, 189, 178, 78],
  [22, 24, 180, 149, 122],
  [36, 14, 132, 198, 158],
  [52, 109, 62, 214, 188],
  [75, 219, 39, 119, 215],
];

function evalColorStops(val: number, stops: ColorStop[]): [number, number, number, number] {
  if (val <= stops[0][0]) {
    return [stops[0][1], stops[0][2], stops[0][3], stops[0][4]];
  }
  const last = stops[stops.length - 1];
  if (val >= last[0]) {
    return [last[1], last[2], last[3], last[4]];
  }
  for (let i = 0; i < stops.length - 1; i += 1) {
    const a = stops[i];
    const b = stops[i + 1];
    if (val >= a[0] && val <= b[0]) {
      const t = (val - a[0]) / (b[0] - a[0]);
      return [
        Math.round(a[1] + (b[1] - a[1]) * t),
        Math.round(a[2] + (b[2] - a[2]) * t),
        Math.round(a[3] + (b[3] - a[3]) * t),
        Math.round(a[4] + (b[4] - a[4]) * t),
      ];
    }
  }
  return [last[1], last[2], last[3], last[4]];
}

function latToMercatorY(lat: number): number {
  const rad = (lat * Math.PI) / 180;
  return Math.log(Math.tan(Math.PI / 4 + rad / 2));
}

function mercatorYToLat(mercY: number): number {
  return ((2 * Math.atan(Math.exp(mercY)) - Math.PI / 2) * 180) / Math.PI;
}

/**
 * Renders a smooth Web-Mercator-projected PNG data URL for MapLibre ImageSource.
 * Uses Catmull-Rom bicubic interpolation so weather fronts & rain clouds look silky smooth.
 */
export function renderWeatherFieldDataUrl(
  grid: WeatherGridData,
  kind: WeatherFieldKind,
  stepIndex: number,
  width = 408,
  height = 240
): string {
  const idx = clampInt(stepIndex, 0, grid.times.length - 1);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const imgData = ctx.createImageData(width, height);
  const data = imgData.data;

  const yMax = latToMercatorY(grid.latMax);
  const yMin = latToMercatorY(grid.latMin);

  const field =
    kind === 'precipitation'
      ? grid.precipMmPerHour[idx]
      : kind === 'temperature'
        ? grid.tempC[idx]
        : grid.windSpeedKmh[idx];

  const stops =
    kind === 'precipitation'
      ? PRECIP_STOPS
      : kind === 'temperature'
        ? TEMP_STOPS
        : WIND_STOPS;

  // Precompute lat for each row in EPSG:3857 so image aligns 1:1 with MapLibre's projection
  const rowLats = new Float64Array(height);
  for (let y = 0; y < height; y += 1) {
    const mercY = yMax - ((y + 0.5) / height) * (yMax - yMin);
    rowLats[y] = mercatorYToLat(mercY);
  }

  const colLons = new Float64Array(width);
  for (let x = 0; x < width; x += 1) {
    colLons[x] = grid.lonMin + ((x + 0.5) / width) * (grid.lonMax - grid.lonMin);
  }

  let ptr = 0;
  for (let y = 0; y < height; y += 1) {
    const lat = rowLats[y];
    for (let x = 0; x < width; x += 1) {
      const lon = colLons[x];
      let val = sampleBicubicScalar(field, grid, lon, lat);
      if (kind !== 'temperature' && val < 0) val = 0;

      if (kind === 'precipitation' && val < 0.045) {
        data[ptr] = 0;
        data[ptr + 1] = 0;
        data[ptr + 2] = 0;
        data[ptr + 3] = 0;
      } else {
        const [r, g, b, a] = evalColorStops(val, stops);
        data[ptr] = r;
        data[ptr + 1] = g;
        data[ptr + 2] = b;
        data[ptr + 3] = a;
      }
      ptr += 4;
    }
  }

  ctx.putImageData(imgData, 0, 0);
  return canvas.toDataURL('image/png');
}
