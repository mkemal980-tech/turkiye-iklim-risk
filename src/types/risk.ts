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

export type WeatherFieldKind = 'precipitation' | 'temperature' | 'wind';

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
  /** Dynamic live regional atmospheric field + timeline (Criora style) */
  weatherField?: WeatherFieldKind;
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
  hazardScores: {
    seismic: number;
    flood: number;
    climate: Record<ClimateScenarioId, number>;
    water: Record<ClimateScenarioId, number>;
    subsidence: number;
  };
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

export type SectorId =
  | 'genel'
  | 'turizm_otel'
  | 'tekstil_boyahane'
  | 'sanayi_osb'
  | 'gida_tarim'
  | 'lojistik_depo'
  | 'enerji_altyapi'
  | 'ticari_konut';

export type BuildingEra = '2018_sonrasi' | '2000_2018' | '1999_oncesi' | 'bilinmiyor';
export type SiteSetting = 'kiyi_seridi' | 'dere_ova' | 'ic_yuksek';
export type DependencyLevel = 'dusuk' | 'orta' | 'yuksek';
export type AdaptiveCapacityLevel = 'guclu' | 'kismi' | 'yok';
export type CurrencyCode = 'TRY' | 'EUR' | 'USD';
export type ExportMarketExposure = 'ic_pazar' | 'kuresel_karma' | 'ab_agirlikli';
export type IeaScenarioId = 'steps' | 'aps' | 'nze';

export interface CompanyProfile {
  isCustomized: boolean;
  companyName: string;
  facilityName: string;
  sector: SectorId;
  buildingEra: BuildingEra;
  siteSetting: SiteSetting;
  hasBasement: boolean;
  waterDependency: DependencyLevel;
  coolingDependency: DependencyLevel;
  hasHazmat: boolean;
  adaptiveCapacity: AdaptiveCapacityLevel;
  exportMarket: ExportMarketExposure;
  carbonIntensity: DependencyLevel;
  renewableSharePct: number;
  annualEmissionsTonCo2: number | null;
  currency: CurrencyCode;
  assetValue: number | null;
  annualRevenue: number | null;
  annualEnergyWaterOpex: number | null;
}

export interface DetailedClimateBreakdown {
  warmingC: number;
  precipChangePct: number;
  extraHotDays35C: number;
  coolingDemandIncreasePct: number;
  laborProductivityLossPct: number;
  extremePrecipIntensityIncreasePct: number;
  droughtScore: number;
  droughtLevel: RiskLevel;
  waterStressScore5: number;
  waterStressLabel: string;
  waterAllocationRiskScore: number;
  waterAllocationLevel: RiskLevel;
  fireWeatherScore: number;
  fireWeatherLevel: RiskLevel;
}

export interface IeaMilestoneRow {
  year: 2030 | 2040 | 2050;
  euCbamPriceUsd: number;
  trDomesticPriceUsd: number;
  effectiveCarbonPriceUsd: number;
  gridCleanSharePct: number;
  residualEmissionsTonCo2: number | null;
  annualCarbonCostUsd: number | null;
  annualTransitionOpexInCurrency: number | null;
  energyOpexPressurePct: number;
  transitionRiskScore: number;
  transitionRiskLevel: RiskLevel;
  impliedPhysicalScore2050: number;
}

export interface IeaScenarioProfile {
  id: IeaScenarioId;
  code: 'STEPS' | 'APS' | 'NZE';
  name: string;
  warming2100C: string;
  ipccCounterpart: string;
  policySummary: string;
  strategicTradeoff: string;
  milestones: IeaMilestoneRow[];
  transitionScore2030: number;
  transitionLevel2030: RiskLevel;
  transitionScore2050: number;
  transitionLevel2050: RiskLevel;
  physicalRiskScore2050: number;
  physicalRiskLevel2050: RiskLevel;
}

export interface TransitionRiskChannel {
  id: 'policy_cbam' | 'tech_stranded' | 'market_csrd' | 'finance_reputation';
  channel: string;
  level: RiskLevel;
  score: number;
  mechanism: string;
  mitigationAction: string;
}

export interface IeaTransitionAssessment {
  emissionsTonCo2: number | null;
  emissionsSource: 'user' | 'sector-benchmark' | 'none';
  scope1SharePct: number;
  cbamExposureWeightPct: number;
  scenarios: Record<IeaScenarioId, IeaScenarioProfile>;
  channels: TransitionRiskChannel[];
}

export interface SectorWeights {
  seismic: number;
  flood: number;
  climate: number;
  water: number;
  subsidence: number;
}

export interface CoastalFloodEvaluation {
  applicable: boolean;
  status: 'ok' | 'unknown-elevation' | 'not-coastal';
  elevationM: number | null;
  slrM: number;
  score: number | null;
  label: string;
}

export interface TailoredHorizonRow {
  horizonYears: HorizonYears;
  targetYear: number;
  rawCompositeScore: Record<ClimateScenarioId, number>;
  rawCompositeLevel: Record<ClimateScenarioId, RiskLevel>;
  adjustedCompositeScore: Record<ClimateScenarioId, number>;
  adjustedCompositeLevel: Record<ClimateScenarioId, RiskLevel>;
  adjustedHazards: {
    seismic: number;
    flood: number;
    climate: Record<ClimateScenarioId, number>;
    water: Record<ClimateScenarioId, number>;
    subsidence: number;
  };
  coastal: Record<ClimateScenarioId, CoastalFloodEvaluation>;
  climateDetails: Record<ClimateScenarioId, DetailedClimateBreakdown>;
  dominantHazard: Record<ClimateScenarioId, string>;
}

export interface TailoredRecommendation {
  id: string;
  priority: 'Kritik' | 'Yüksek' | 'Orta';
  domain: string;
  impact: string;
  action: string;
}

export type OpportunityCategory =
  | 'Enerji Kaynağı'
  | 'Kaynak Verimliliği'
  | 'Ürün & Hizmetler'
  | 'Yeşil Finansman & Sigorta'
  | 'Konum Dayanıklılığı';

export interface ClimateOpportunity {
  id: string;
  category: OpportunityCategory;
  potential: 'Yüksek' | 'Orta';
  title: string;
  rationale: string;
  financialValueDriver: string;
}

export interface FinancialHorizonRow {
  horizonYears: HorizonYears;
  targetYear: number;
  annualEalMid: Record<ClimateScenarioId, number>;
  cumulativeLow: Record<ClimateScenarioId, number>;
  cumulativeMid: Record<ClimateScenarioId, number>;
  cumulativeHigh: Record<ClimateScenarioId, number>;
}

export interface FinancialRiskSummary {
  currency: CurrencyCode;
  assetValue: number;
  annualRevenue: number;
  effectiveOpexBase: number;
  opexSource: 'user' | 'sector-benchmark';
  seismicEal: number;
  fluvialFloodEal: number;
  coastalEal50y: Record<ClimateScenarioId, number>;
  chronicClimateWaterEal: Record<ClimateScenarioId, number>;
  totalAnnualEalCurrent: Record<ClimateScenarioId, number>;
  seismicPml475: number;
  floodPml100: number;
  estimatedAnnualOpportunitySavings: { min: number; max: number } | null;
  horizons: FinancialHorizonRow[];
}

export interface CompanyRiskAssessment {
  profile: CompanyProfile;
  sectorLabel: string;
  weights: SectorWeights;
  multipliers: {
    seismic: number;
    flood: number;
    climate: number;
    water: number;
    subsidence: number;
    adaptive: number;
  };
  elevationM: number | null;
  horizons: TailoredHorizonRow[];
  ieaTransition: IeaTransitionAssessment;
  recommendations: TailoredRecommendation[];
  opportunities: ClimateOpportunity[];
  financialImpact: FinancialRiskSummary | null;
}
