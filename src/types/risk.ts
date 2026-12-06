export type LayerCategory =
  | 'live'
  | 'seismic'
  | 'water'
  | 'climate'
  | 'fire'
  | 'terrain';

export type LayerStatus = 'live' | 'external-tile' | 'pipeline-ready';

export interface LegendStop {
  color: string;
  label: string;
}

export interface RiskLayerConfig {
  id: string;
  name: string;
  category: LayerCategory;
  description: string;
  sourceName: string;
  sourceUrl: string;
  license: string;
  attribution: string;
  unit: string;
  status: LayerStatus;
  /** External WMTS / XYZ template (e.g. NASA GIBS) */
  tileUrl?: string;
  tileSize?: number;
  maxZoom?: number;
  /** Optional PMTiles URL (relative or R2 URL) */
  pmtilesUrl?: string;
  /** Optional COG URL for geotiff.js click-to-inspect */
  cogUrl?: string;
  /** Optional static EPSG:3857 PNG overlay URL + WGS84 corner coordinates */
  imageUrl?: string;
  imageBounds?: [[number, number], [number, number], [number, number], [number, number]];
  /** Optional GeoJSON URL for vector polygon/line/point overlays */
  geojsonUrl?: string;
  /** Rendering style hint for geojsonUrl layers */
  geojsonStyle?: 'water-stress' | 'active-faults' | 'mgm-warnings' | 'air-stations' | 'dams';
  /** Optional raster-dem tile template & encoding (terrarium / mapbox) */
  demTileUrl?: string;
  demEncoding?: 'terrarium' | 'mapbox';
  /** Pipeline hint shown in UI when status === 'pipeline-ready' */
  pipelineHint?: string;
  legend: LegendStop[];
}

export interface ProvinceRecord {
  plate: number;
  name: string;
  region: string;
  lat: number;
  lon: number;
}

export interface SelectedLocation {
  lat: number;
  lon: number;
  label: string;
  province?: ProvinceRecord;
}

export interface LiveEventFeature {
  type: 'Feature';
  geometry: {
    type: 'Point';
    coordinates: [number, number]; // [lon, lat]
  };
  properties: {
    id: string;
    kind: 'earthquake';
    title: string;
    source: string;
    time: string;
    magnitude?: number;
    depthKm?: number;
    location?: string;
    url?: string;
  };
}

export interface MgmWarningItem {
  id: string;
  plate: number;
  province: string;
  level: 'yellow' | 'orange' | 'red';
  events: string[];
  event: string;
  description: string;
  onset: string | null;
  expires: string | null;
}

export interface MgmWarningsFeed {
  generatedAt: string;
  source: string;
  count: number;
  warnings: MgmWarningItem[];
}

export interface DamFeature {
  type: 'Feature';
  geometry: {
    type: 'Point';
    coordinates: [number, number];
  };
  properties: {
    id: string;
    name: string;
    province: string;
    plate: number;
    region?: string | null;
    occupancyPct: number;
    delta7d?: number | null;
    reservoirCount?: number | null;
    status?: string | null;
    freshness?: string | null;
    date?: string | null;
    source: string;
    url?: string;
  };
}

export interface AirStationFeature {
  type: 'Feature';
  geometry: {
    type: 'Point';
    coordinates: [number, number];
  };
  properties: {
    id: string;
    name: string;
    province?: string | null;
    town?: string | null;
    stationType?: string | null;
    aqi: number | null;
    aqiStatus?: number | null;
    dominant?: string | null;
    pm10?: number | null;
    pm25?: number | null;
    no2?: number | null;
    so2?: number | null;
    o3?: number | null;
    updatedAt?: string | null;
    source: string;
  };
}

export interface LiveFeedMeta {
  generatedAt: string;
  isSeedData?: boolean;
  counts: {
    earthquakes: number;
    mgmWarnings?: number;
    dams?: number;
    airStations?: number;
  };
  sources: string[];
}

export interface LiveGeoJsonCollection<F = LiveEventFeature> {
  type: 'FeatureCollection';
  features: F[];
}

export interface LiveFeedsState {
  earthquakes: LiveGeoJsonCollection<LiveEventFeature>;
  mgmWarnings: MgmWarningsFeed;
  dams: LiveGeoJsonCollection<DamFeature>;
  airStations: LiveGeoJsonCollection<AirStationFeature>;
  meta: LiveFeedMeta;
}

export interface DailyForecastPoint {
  date: string;
  weatherCode: number;
  tempMax: number;
  tempMin: number;
  precipSum: number;
  windGustMax: number;
  uvMax: number;
}

export interface RiskBadgeSummary {
  key: 'heat' | 'rain' | 'wind' | 'air' | 'flood';
  label: string;
  score: number; // 0-100
  level: 'Düşük' | 'Orta' | 'Yüksek' | 'Çok Yüksek';
  detail: string;
}

export interface PlaceOpenMeteoReport {
  lat: number;
  lon: number;
  elevation: number | null;
  fetchedAt: string;
  current: {
    temperature: number;
    humidity: number;
    windSpeed: number;
    weatherCode: number;
  } | null;
  daily: DailyForecastPoint[];
  airQuality: {
    europeanAqi: number | null;
    pm25: number | null;
    pm10: number | null;
    no2: number | null;
    ozone: number | null;
  } | null;
  flood: {
    maxDischarge7d: number | null;
    meanDischarge: number | null;
    medianDischarge: number | null;
    ratioToMedian: number | null;
  } | null;
  riskBadges: RiskBadgeSummary[];
}

export interface CogReadResult {
  layerId: string;
  layerName: string;
  value: number | null;
  unit: string;
  status: 'ok' | 'nodata' | 'unavailable' | 'error';
  message?: string;
  detail?: string;
}

export type ClimateScenarioId = 'ssp245' | 'ssp585';
export type HorizonYears = 1 | 5 | 10 | 20 | 50;
export type RiskLevel = 'Düşük' | 'Orta' | 'Yüksek' | 'Çok Yüksek';

export interface LongTermHorizonRow {
  horizonYears: HorizonYears;
  targetYear: number;
  seismicDesignProbPct: number;
  seismicModerateProbPct: number;
  seismicLevel: RiskLevel;
  floodProbPct: number;
  floodDepthM: number;
  floodLevel: RiskLevel;
  warmingC: Record<ClimateScenarioId, number | null>;
  precipChangePct: Record<ClimateScenarioId, number | null>;
  climateLevel: Record<ClimateScenarioId, RiskLevel>;
  waterStressScore: Record<ClimateScenarioId, number | null>;
  waterStressLabel: Record<ClimateScenarioId, string>;
  waterLevel: Record<ClimateScenarioId, RiskLevel>;
  subsidenceCumulativeCm: number | null;
  subsidenceLevel: RiskLevel;
  compositeScore: Record<ClimateScenarioId, number>;
  compositeLevel: Record<ClimateScenarioId, RiskLevel>;
}

export interface LongTermRiskProfile {
  lat: number;
  lon: number;
  computedAt: string;
  seismic: {
    pga50y: number | null;
    pga475y: number | null;
    nearestFaultName: string | null;
    nearestFaultKm: number | null;
    nearestFaultSlipMm: number | null;
  };
  flood: {
    depth10y: number;
    depth20y: number;
    depth50y: number;
    depth100y: number;
    triggerReturnPeriod: 10 | 20 | 50 | 100 | null;
  };
  waterBasin: {
    pfafId: number | null;
    provinceName: string | null;
    baselineScore: number | null;
    baselineLabel: string;
  };
  subsidenceAnnualCm: number | null;
  horizons: LongTermHorizonRow[];
}
