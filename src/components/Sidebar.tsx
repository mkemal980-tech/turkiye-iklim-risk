import { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Building2,
  Check,
  ChevronDown,
  CloudRain,
  GitBranch,
  Globe2,
  Layers,
  Loader2,
  LogOut,
  MapPin,
  Pause,
  Play,
  Radio,
  RefreshCw,
  Search,
  Thermometer,
  Wind,
  X,
} from 'lucide-react';
import { CATEGORY_LABELS, RISK_LAYERS } from '../data/layers';
import { searchProvinces, TURKEY_PROVINCES } from '../data/turkeyProvinces';
import { SECTOR_PROFILES } from '../lib/companyRiskAssessment';
import {
  sampleTimeSeriesAt,
  sampleWeatherAt,
  WeatherGridData,
} from '../lib/liveWeatherGrid';
import { WorkcaseUser } from '../lib/workcaseAuth';
import {
  CompanyProfile,
  LiveFeedsState,
  PlaceOpenMeteoReport,
  ProvinceRecord,
  RiskLayerConfig,
} from '../types/risk';

interface SidebarProps {
  liveFeeds: LiveFeedsState;
  refreshingLive: boolean;
  onRefreshLive: () => void;
  showEarthquakes: boolean;
  onToggleEarthquakes: () => void;
  showFaults: boolean;
  onToggleFaults: () => void;
  activeLayer: RiskLayerConfig | null;
  onSelectLayer: (layer: RiskLayerConfig | null) => void;
  layerOpacity: number;
  onChangeOpacity: (value: number) => void;
  weatherGrid?: WeatherGridData | null;
  weatherLoading?: boolean;
  weatherStepIndex?: number;
  weatherPlaying?: boolean;
  onChangeWeatherStep?: (stepIndex: number) => void;
  onToggleWeatherPlay?: () => void;
  selectedCoordinates?: { lat: number; lon: number } | null;
  onPickProvince: (province: ProvinceRecord) => void;
  onPickCoordinate: (lat: number, lon: number, label?: string) => void;
  onOpenSources: () => void;
  hasSelectedLocation?: boolean;
  placeReport?: PlaceOpenMeteoReport | null;
  selectedLabel?: string | null;
  user?: WorkcaseUser | null;
  companyProfile?: CompanyProfile;
  onOpenCompanyProfile?: () => void;
  onOpenLanding?: () => void;
  onLogout?: () => void;
}

const CATEGORIES: RiskLayerConfig['category'][] = [
  'live',
  'seismic',
  'water',
  'climate',
  'fire',
  'terrain',
];

const QUICK_RISK_IDS = [
  { id: null, label: 'Temiz' },
  { id: 'eshm20_pga', label: 'Deprem' },
  { id: 'mgm_meteouyari', label: 'MGM Uyarı' },
  { id: 'wri_water_stress', label: 'Su Stresi' },
  { id: 'wri_flood_100y', label: 'Taşkın 100y' },
  { id: 'cmip6_warming_2050', label: '2050 Isınma' },
] as const;

const QUICK_WEATHER_IDS = [
  { id: 'live_precipitation', label: 'Yağış', icon: 'rain' },
  { id: 'live_temperature', label: 'Sıcaklık', icon: 'temp' },
  { id: 'live_wind', label: 'Rüzgâr', icon: 'wind' },
] as const;

export function Sidebar({
  liveFeeds,
  refreshingLive,
  onRefreshLive,
  showEarthquakes,
  onToggleEarthquakes,
  showFaults,
  onToggleFaults,
  activeLayer,
  onSelectLayer,
  layerOpacity,
  onChangeOpacity,
  weatherGrid = null,
  weatherLoading = false,
  weatherStepIndex = 0,
  weatherPlaying = false,
  onChangeWeatherStep,
  onToggleWeatherPlay,
  selectedCoordinates = null,
  onPickProvince,
  onPickCoordinate,
  onOpenSources,
  hasSelectedLocation = false,
  placeReport = null,
  selectedLabel = null,
  user,
  companyProfile,
  onOpenCompanyProfile,
  onOpenLanding,
  onLogout,
}: SidebarProps) {
  const [query, setQuery] = useState('');
  const [drawerMode, setDrawerMode] = useState<'layers' | 'events' | null>(null);

  const provinceMatches = useMemo(() => searchProvinces(query), [query]);

  const parsedCoord = useMemo(() => {
    const match = query.trim().match(/^(-?\d{1,2}(?:\.\d+)?)\s*[,;\s]\s*(-?\d{1,3}(?:\.\d+)?)$/);
    if (!match) return null;
    const lat = Number(match[1]);
    const lon = Number(match[2]);
    if (lat >= 34 && lat <= 43 && lon >= 24 && lon <= 46) return { lat, lon };
    return null;
  }, [query]);

  const recentSignificantQuakes = useMemo(() => {
    return [...liveFeeds.earthquakes.features]
      .sort((a, b) => (b.properties.magnitude ?? 0) - (a.properties.magnitude ?? 0))
      .slice(0, 10);
  }, [liveFeeds.earthquakes]);

  // Top-bar scrolling ticker items (earthquakes + active MGM warnings)
  const tickerItems = useMemo(() => {
    const items: Array<{
      id: string;
      dotColor: string;
      title: string;
      meta: string;
      onClick: () => void;
    }> = [];

    for (const w of liveFeeds.mgmWarnings.warnings.slice(0, 5)) {
      const prov = TURKEY_PROVINCES.find((p) => p.plate === w.plate);
      items.push({
        id: `mgm-${w.id}`,
        dotColor:
          w.level === 'red' ? '#ef4444' : w.level === 'orange' ? '#f97316' : '#f59e0b',
        title: `MGM ${w.event}`,
        meta: w.province,
        onClick: () => {
          if (prov) onPickProvince(prov);
        },
      });
    }

    for (const q of recentSignificantQuakes.slice(0, 6)) {
      const [lon, lat] = q.geometry.coordinates;
      const mag = q.properties.magnitude ?? 0;
      items.push({
        id: `eq-${q.properties.id}`,
        dotColor: mag >= 4.5 ? '#ef4444' : mag >= 3.5 ? '#f97316' : '#f59e0b',
        title: `Deprem M${mag.toFixed(1)}`,
        meta: q.properties.location || q.properties.title,
        onClick: () => onPickCoordinate(lat, lon, q.properties.location || q.properties.title),
      });
    }

    if (items.length === 0) {
      items.push({
        id: 'calm',
        dotColor: '#18b495',
        title: 'Canlı Türkiye İzleme',
        meta: 'AFAD • Kandilli • MGM aktif',
        onClick: () => setDrawerMode('events'),
      });
    }
    return items;
  }, [liveFeeds.mgmWarnings.warnings, recentSignificantQuakes, onPickProvince, onPickCoordinate]);

  const pulseScore = useMemo(() => {
    const strongQuakes = liveFeeds.earthquakes.features.filter(
      (f) => (f.properties.magnitude ?? 0) >= 4.0
    ).length;
    return Math.min(99, liveFeeds.mgmWarnings.count * 6 + strongQuakes * 5);
  }, [liveFeeds.earthquakes.features, liveFeeds.mgmWarnings.count]);

  const defaultLegendStops = [
    { color: '#ef4444', label: 'Kritik' },
    { color: '#f97316', label: 'Yüksek' },
    { color: '#f59e0b', label: 'Orta' },
    { color: '#10b981', label: 'Düşük' },
  ];

  const legendStops = activeLayer?.legend?.length ? activeLayer.legend : defaultLegendStops;

  return (
    <>
      {/* 1. Top Global Frosted Bar (Criora header.glass-bar) */}
      <header className="glass-bar fixed left-0 right-0 top-0 z-30 flex h-[50px] items-center justify-between gap-3 px-4">
        {/* Left: Brand & Text Navigation */}
        <div className="flex shrink-0 items-center gap-4">
          <button
            type="button"
            onClick={() => onSelectLayer(null)}
            className="flex items-center gap-2 text-left"
          >
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#190a2d] text-white shadow-sm">
              <Globe2 className="h-3.5 w-3.5" />
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-[13px] font-bold tracking-tight text-[#190a2d]">
                WORKCASE
              </span>
              <span className="hidden text-[10px] font-semibold tracking-[0.1em] text-[#5c6b8a] sm:inline">
                İKLİM RİSKİ
              </span>
            </div>
          </button>

          <nav className="hidden items-center gap-1 md:flex">
            <span className="rounded-lg bg-[#190a2d]/6 px-2.5 py-1 text-[13px] font-semibold text-[#190a2d]">
              Harita
            </span>
            {onOpenLanding && (
              <button
                type="button"
                onClick={onOpenLanding}
                className="rounded-lg px-2.5 py-1 text-[13px] font-medium text-[#5c6b8a] transition hover:text-[#190a2d]"
              >
                Tanıtım
              </button>
            )}
            <button
              type="button"
              onClick={onOpenSources}
              className="rounded-lg px-2.5 py-1 text-[13px] font-medium text-[#5c6b8a] transition hover:text-[#190a2d]"
            >
              Kaynaklar
            </button>
          </nav>
        </div>

        {/* Center: Live Event Ticker with soft Criora edge fade */}
        <div
          className="hidden min-w-0 flex-1 overflow-hidden lg:block"
          style={{
            maskImage:
              'linear-gradient(to right, transparent, black 24px, black calc(100% - 28px), transparent)',
            WebkitMaskImage:
              'linear-gradient(to right, transparent, black 24px, black calc(100% - 28px), transparent)',
          }}
        >
          <div className="ticker-track items-center gap-6">
            {[...tickerItems, ...tickerItems].map((item, idx) => (
              <button
                key={`${item.id}-${idx}`}
                type="button"
                onClick={item.onClick}
                className="inline-flex shrink-0 items-center gap-2 rounded-full px-2 py-1 text-xs transition hover:bg-[#190a2d]/5"
              >
                <span
                  className="inline-block h-2 w-2 rounded-full"
                  style={{
                    backgroundColor: item.dotColor,
                    boxShadow: `0 0 0 3px ${item.dotColor}25`,
                  }}
                />
                <span className="font-semibold text-[#190a2d]">{item.title}</span>
                <span className="max-w-[160px] truncate text-[#5c6b8a]">{item.meta}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Right: Company Profile + User + Logout */}
        <div className="flex shrink-0 items-center gap-2">
          {companyProfile && onOpenCompanyProfile && (
            <button
              type="button"
              onClick={onOpenCompanyProfile}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                companyProfile.isCustomized
                  ? 'border-[#18b495]/40 bg-[#18b495]/12 text-[#12826b] hover:bg-[#18b495]/20'
                  : 'border-[#261242]/12 bg-white/80 text-[#190a2d] hover:bg-white'
              }`}
            >
              <Building2 className="h-3.5 w-3.5" />
              <span className="max-w-[140px] truncate">
                {companyProfile.isCustomized
                  ? companyProfile.companyName || SECTOR_PROFILES[companyProfile.sector].label
                  : 'Tesis Profili'}
              </span>
            </button>
          )}

          {user && (
            <span className="hidden max-w-[150px] truncate text-[11px] font-medium text-[#5c6b8a] xl:inline">
              {user.email}
            </span>
          )}

          {onLogout && (
            <button
              type="button"
              onClick={onLogout}
              title="Çıkış Yap"
              className="criora-primary-btn inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Çıkış</span>
            </button>
          )}
        </div>
      </header>

      {/* 2. Top-Left Pulse Card & Vertical Legend (shown when LocationRiskPanel is closed) */}
      {!hasSelectedLocation && (
        <div className="fixed left-4 top-[64px] z-20 flex flex-col items-start gap-2.5">
          {/* Pulse Ring Gauge Card */}
          <button
            type="button"
            onClick={() => setDrawerMode((m) => (m === 'events' ? null : 'events'))}
            title="Türkiye Canlı Afet İndeksi — Detayları Aç"
            className="map-control flex h-[56px] w-[56px] items-center justify-center p-1"
          >
            <div className="relative flex h-11 w-11 items-center justify-center rounded-full border-2 border-[#261242]/15">
              <div
                className="absolute inset-0 rounded-full border-2 border-transparent"
                style={{
                  borderTopColor: pulseScore >= 40 ? '#ef4444' : pulseScore >= 15 ? '#f59e0b' : '#18b495',
                  borderRightColor: pulseScore >= 20 ? '#f59e0b' : 'transparent',
                }}
              />
              <span className="tabular-nums text-xs font-bold text-[#190a2d]">{pulseScore}</span>
            </div>
          </button>

          {/* Compact Vertical Legend Pill */}
          <div className="map-control max-w-[140px] px-2.5 py-2">
            {activeLayer && (
              <div className="mb-1.5 truncate text-[10px] font-semibold text-[#190a2d]">
                {activeLayer.unit}
              </div>
            )}
            <div className="space-y-1">
              {legendStops.slice(0, 4).map((stop) => (
                <div key={stop.label} className="flex items-center gap-1.5 text-[10px] text-[#190a2d]">
                  <span
                    className="inline-block h-2.5 w-1.5 shrink-0 rounded-full"
                    style={{ backgroundColor: stop.color }}
                  />
                  <span className="truncate font-medium">{stop.label}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 3. Top-Right Unified Search + Mode Toggles + Morphing Drawer */}
      <div className="fixed right-4 top-[64px] z-20 flex w-[410px] max-w-[calc(100vw-32px)] flex-col items-end">
        {/* Control Row */}
        <div className="flex w-full items-center gap-2">
          <div className="search-surface flex h-[42px] min-w-0 flex-1 items-center gap-2 px-3">
            <Search className="h-4 w-4 shrink-0 text-[#5c6b8a]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="81 il ara veya enlem, boylam"
              className="w-full min-w-0 bg-transparent text-xs font-medium text-[#190a2d] placeholder-[#5c6b8a]/75 outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="rounded p-0.5 text-[#5c6b8a] hover:text-[#190a2d]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setDrawerMode((m) => (m === 'events' ? null : 'events'))}
            title="Canlı Afet Akışları"
            className={`flex h-[42px] shrink-0 items-center gap-1.5 rounded-[10px] px-3 text-xs font-semibold transition ${
              drawerMode === 'events'
                ? 'bg-[#190a2d] text-white shadow-md'
                : 'map-control text-[#190a2d]'
            }`}
          >
            <Radio
              className={`h-3.5 w-3.5 ${
                drawerMode === 'events' ? 'text-[#1ee2c4]' : 'text-[#12826b]'
              }`}
            />
            <span className="tabular-nums">{liveFeeds.earthquakes.features.length}</span>
          </button>

          <button
            type="button"
            onClick={() => setDrawerMode((m) => (m === 'layers' ? null : 'layers'))}
            title="İklim ve Risk Katmanları"
            className={`relative flex h-[42px] shrink-0 items-center gap-1.5 rounded-[10px] px-3 text-xs font-semibold transition ${
              drawerMode === 'layers'
                ? 'bg-[#190a2d] text-white shadow-md'
                : 'map-control text-[#190a2d]'
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Katmanlar</span>
            {activeLayer && (
              <span className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#18b495] px-1 text-[10px] font-bold text-white">
                1
              </span>
            )}
          </button>
        </div>

        {/* Search Autocomplete Panel */}
        {(provinceMatches.length > 0 || parsedCoord) && (
          <div className="map-panel mt-2 max-h-64 w-full overflow-y-auto p-2">
            {parsedCoord && (
              <button
                type="button"
                onClick={() => {
                  onPickCoordinate(parsedCoord.lat, parsedCoord.lon);
                  setQuery('');
                }}
                className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-medium text-[#12826b] hover:bg-[#f4f2f8]"
              >
                <span className="flex items-center gap-2">
                  <MapPin className="h-3.5 w-3.5" />
                  Koordinata git: {parsedCoord.lat.toFixed(4)}, {parsedCoord.lon.toFixed(4)}
                </span>
              </button>
            )}
            {provinceMatches.map((p) => (
              <button
                key={p.plate}
                type="button"
                onClick={() => {
                  onPickProvince(p);
                  setQuery('');
                }}
                className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs transition hover:bg-[#f4f2f8]"
              >
                <span className="font-semibold text-[#190a2d]">
                  {String(p.plate).padStart(2, '0')} • {p.name}
                </span>
                <span className="text-[11px] text-[#5c6b8a]">{p.region}</span>
              </button>
            ))}
          </div>
        )}

        {/* Expanded Floating Morphing Drawer (Layers / Events) */}
        {drawerMode && (
          <div className="map-panel mt-2 flex max-h-[calc(100vh-235px)] w-full flex-col overflow-hidden">
            {/* Drawer Header Tabs */}
            <div className="flex items-center justify-between gap-2 border-b border-[#261242]/10 px-4 py-3">
              <div className="segments grid flex-1 grid-cols-2 text-xs">
                <button
                  type="button"
                  onClick={() => setDrawerMode('layers')}
                  className={`py-1.5 font-semibold transition ${
                    drawerMode === 'layers'
                      ? 'segment-active'
                      : 'text-[#5c6b8a] hover:text-[#190a2d]'
                  }`}
                >
                  Risk Katmanları ({RISK_LAYERS.length})
                </button>
                <button
                  type="button"
                  onClick={() => setDrawerMode('events')}
                  className={`py-1.5 font-semibold transition ${
                    drawerMode === 'events'
                      ? 'segment-active'
                      : 'text-[#5c6b8a] hover:text-[#190a2d]'
                  }`}
                >
                  Canlı Olaylar
                </button>
              </div>
              <button
                type="button"
                onClick={() => setDrawerMode(null)}
                className="rounded-lg p-1.5 text-[#5c6b8a] hover:bg-[#f4f2f8] hover:text-[#190a2d]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Drawer Body */}
            <div className="flex-1 overflow-y-auto px-4 py-3">
              {drawerMode === 'layers' ? (
                <div className="space-y-4">
                  {/* Persistent Quick Toggles */}
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={onToggleEarthquakes}
                      className={`flex items-center justify-between rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                        showEarthquakes
                          ? 'border-[#18b495]/40 bg-[#18b495]/10 text-[#12826b]'
                          : 'border-[#261242]/10 bg-[#f8f7fc] text-[#5c6b8a]'
                      }`}
                    >
                      <span className="flex items-center gap-1.5">
                        <Activity className="h-3.5 w-3.5" />
                        Depremler
                      </span>
                      <span className="tabular-nums">{liveFeeds.earthquakes.features.length}</span>
                    </button>

                    <button
                      type="button"
                      onClick={onToggleFaults}
                      className={`flex items-center justify-between rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                        showFaults
                          ? 'border-rose-300 bg-rose-50 text-rose-700'
                          : 'border-[#261242]/10 bg-[#f8f7fc] text-[#5c6b8a]'
                      }`}
                    >
                      <span className="flex items-center gap-1.5">
                        <GitBranch className="h-3.5 w-3.5" />
                        Diri Fay
                      </span>
                      <span className="tabular-nums">908</span>
                    </button>
                  </div>

                  {/* Active Layer Inspector */}
                  {activeLayer && (
                    <div className="rounded-2xl border border-[#261242]/12 bg-[#f8f7fc] p-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#190a2d]">{activeLayer.name}</span>
                        <button
                          type="button"
                          onClick={() => onSelectLayer(null)}
                          className="text-[11px] font-medium text-[#5c6b8a] hover:text-[#190a2d]"
                        >
                          Temizle
                        </button>
                      </div>
                      <p className="mt-1 text-[11px] leading-relaxed text-[#5c6b8a]">
                        {activeLayer.description}
                      </p>

                      <div className="mt-2.5 flex items-center gap-2 text-[11px] text-[#5c6b8a]">
                        <span>Opaklık</span>
                        <input
                          type="range"
                          min={0.15}
                          max={1}
                          step={0.05}
                          value={layerOpacity}
                          onChange={(e) => onChangeOpacity(Number(e.target.value))}
                          className="h-1.5 flex-1 accent-[#18b495]"
                        />
                        <span className="tabular-nums w-8 text-right font-semibold text-[#190a2d]">
                          {Math.round(layerOpacity * 100)}%
                        </span>
                      </div>

                      <div className="mt-2.5 flex flex-wrap gap-2">
                        {activeLayer.legend.map((stop) => (
                          <div
                            key={stop.label}
                            className="flex items-center gap-1.5 text-[10px] font-medium text-[#190a2d]"
                          >
                            <span
                              className="inline-block h-2.5 w-2.5 rounded-sm border border-black/10"
                              style={{ backgroundColor: stop.color }}
                            />
                            <span>{stop.label}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Categorized Layer List */}
                  {CATEGORIES.map((cat) => {
                    const items = RISK_LAYERS.filter((l) => l.category === cat);
                    if (!items.length) return null;
                    return (
                      <div key={cat}>
                        <h3 className="mb-1.5 text-[10.5px] font-bold uppercase tracking-wider text-[#5c6b8a]">
                          {CATEGORY_LABELS[cat]}
                        </h3>
                        <div className="space-y-1.5">
                          {items.map((layer) => {
                            const selected = activeLayer?.id === layer.id;
                            return (
                              <button
                                key={layer.id}
                                type="button"
                                onClick={() => onSelectLayer(selected ? null : layer)}
                                className={`flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition ${
                                  selected
                                    ? 'border-[#18b495]/50 bg-[#18b495]/10'
                                    : 'border-[#261242]/10 bg-white hover:border-[#261242]/20 hover:bg-[#f8f7fc]'
                                }`}
                              >
                                <div className="min-w-0">
                                  <div className="truncate text-xs font-semibold text-[#190a2d]">
                                    {layer.name}
                                  </div>
                                  <div className="mt-0.5 truncate text-[10px] text-[#5c6b8a]">
                                    {layer.sourceName}
                                  </div>
                                </div>
                                {selected && (
                                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#18b495] text-white">
                                    <Check className="h-3 w-3" />
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                /* Events Mode (Criora Bento KPI Grid + Live Quakes) */
                <div className="space-y-4">
                  <div className="flex items-center justify-between text-[11px] text-[#5c6b8a]">
                    <span>
                      Durum:{' '}
                      <strong
                        className={
                          liveFeeds.meta.isSeedData ? 'text-amber-600' : 'text-[#12826b]'
                        }
                      >
                        {liveFeeds.meta.isSeedData ? 'Önbellek' : 'Canlı Güncel'}
                      </strong>
                    </span>
                    <button
                      type="button"
                      onClick={onRefreshLive}
                      disabled={refreshingLive}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#261242]/12 bg-[#f8f7fc] px-2.5 py-1 text-[11px] font-semibold text-[#190a2d] hover:bg-[#ede9fe]/50 disabled:opacity-50"
                    >
                      <RefreshCw
                        className={`h-3 w-3 ${refreshingLive ? 'animate-spin' : ''}`}
                      />
                      <span>Canlı Yenile</span>
                    </button>
                  </div>

                  {/* 2-Column Criora Bento Hazard KPI Cards */}
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={onToggleEarthquakes}
                      className={`rounded-2xl border p-3 text-left transition ${
                        showEarthquakes
                          ? 'border-[#190a2d]/25 bg-[#f8f7fc]'
                          : 'border-[#261242]/10 bg-white'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 text-xs font-medium text-[#5c6b8a]">
                        <span className="h-2 w-2 rounded-full bg-amber-500 shadow-[0_0_0_3px_rgba(245,158,11,0.2)]" />
                        <span>Depremler</span>
                      </div>
                      <div className="tabular-nums mt-1.5 text-2xl font-bold text-[#190a2d]">
                        {liveFeeds.earthquakes.features.length}
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        const mgm = RISK_LAYERS.find((l) => l.id === 'mgm_meteouyari') ?? null;
                        onSelectLayer(activeLayer?.id === 'mgm_meteouyari' ? null : mgm);
                      }}
                      className={`rounded-2xl border p-3 text-left transition ${
                        activeLayer?.id === 'mgm_meteouyari'
                          ? 'border-amber-400 bg-amber-50'
                          : 'border-[#261242]/10 bg-white hover:bg-[#f8f7fc]'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 text-xs font-medium text-[#5c6b8a]">
                        <span className="h-2 w-2 rounded-full bg-orange-500 shadow-[0_0_0_3px_rgba(249,115,22,0.2)]" />
                        <span>MGM Uyarı</span>
                      </div>
                      <div className="tabular-nums mt-1.5 text-2xl font-bold text-[#190a2d]">
                        {liveFeeds.mgmWarnings.count}
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        const air = RISK_LAYERS.find((l) => l.id === 'tr_air_stations') ?? null;
                        onSelectLayer(activeLayer?.id === 'tr_air_stations' ? null : air);
                      }}
                      className={`rounded-2xl border p-3 text-left transition ${
                        activeLayer?.id === 'tr_air_stations'
                          ? 'border-[#18b495] bg-[#18b495]/10'
                          : 'border-[#261242]/10 bg-white hover:bg-[#f8f7fc]'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 text-xs font-medium text-[#5c6b8a]">
                        <Wind className="h-3 w-3 text-[#18b495]" />
                        <span>Hava İst.</span>
                      </div>
                      <div className="tabular-nums mt-1.5 text-2xl font-bold text-[#190a2d]">
                        {liveFeeds.airStations.features.length}
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        const dams = RISK_LAYERS.find((l) => l.id === 'tr_dams') ?? null;
                        onSelectLayer(activeLayer?.id === 'tr_dams' ? null : dams);
                      }}
                      className={`rounded-2xl border p-3 text-left transition ${
                        activeLayer?.id === 'tr_dams'
                          ? 'border-blue-400 bg-blue-50'
                          : 'border-[#261242]/10 bg-white hover:bg-[#f8f7fc]'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 text-xs font-medium text-[#5c6b8a]">
                        <AlertTriangle className="h-3 w-3 text-blue-600" />
                        <span>İl Barajları</span>
                      </div>
                      <div className="tabular-nums mt-1.5 text-2xl font-bold text-[#190a2d]">
                        {liveFeeds.dams.features.length}
                      </div>
                    </button>
                  </div>

                  {/* Significant Quakes */}
                  <div>
                    <h3 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-[#5c6b8a]">
                      Önemli Son Depremler
                    </h3>
                    <div className="space-y-1.5">
                      {recentSignificantQuakes.length === 0 ? (
                        <p className="text-xs text-[#5c6b8a]">Kayıt bulunamadı.</p>
                      ) : (
                        recentSignificantQuakes.map((q) => {
                          const [lon, lat] = q.geometry.coordinates;
                          const mag = q.properties.magnitude ?? 0;
                          return (
                            <button
                              key={q.properties.id}
                              type="button"
                              onClick={() =>
                                onPickCoordinate(
                                  lat,
                                  lon,
                                  q.properties.location || q.properties.title
                                )
                              }
                              className="flex w-full items-center justify-between rounded-xl border border-[#261242]/10 bg-white px-3 py-2 text-left transition hover:bg-[#f8f7fc]"
                            >
                              <div className="min-w-0 pr-2">
                                <div className="truncate text-xs font-semibold text-[#190a2d]">
                                  {q.properties.location || q.properties.title}
                                </div>
                                <div className="mt-0.5 text-[10px] text-[#5c6b8a]">
                                  {q.properties.source} •{' '}
                                  {new Date(q.properties.time).toLocaleString('tr-TR')}
                                </div>
                              </div>
                              <span
                                className={`tabular-nums shrink-0 rounded-lg px-2 py-0.5 text-xs font-bold ${
                                  mag >= 4.5
                                    ? 'bg-red-100 text-red-700'
                                    : mag >= 3.5
                                      ? 'bg-amber-100 text-amber-800'
                                      : 'bg-[#f4f2f8] text-[#190a2d]'
                                }`}
                              >
                                M{mag.toFixed(1)}
                              </span>
                            </button>
                          );
                        })
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Bottom Drag / Collapse Handle Pill (Criora signature) */}
            <button
              type="button"
              onClick={() => setDrawerMode(null)}
              title="Paneli Kapat"
              className="flex w-full items-center justify-center border-t border-[#261242]/8 py-2 hover:bg-[#f8f7fc]"
            >
              <span className="flex items-center gap-1 rounded-full bg-[#261242]/12 px-5 py-1 text-[10px] font-medium text-[#5c6b8a]">
                <ChevronDown className="h-3 w-3" />
              </span>
            </button>
          </div>
        )}
      </div>

      {/* 4. Bottom-Center Floating Quick-Layer & Criora Live Weather Timeline Dock */}
      {!(drawerMode && hasSelectedLocation) && (
        <div
          className={`fixed bottom-4 z-20 max-w-[calc(100vw-24px)] md:max-w-[calc(100vw-430px)] ${
            hasSelectedLocation
              ? 'hidden left-[calc(50%+200px)] -translate-x-1/2 md:block'
              : 'left-1/2 -translate-x-1/2'
          }`}
        >
          <div className="map-panel px-3 py-2.5">
            {/* Quick Risk + Live Weather Segmented Control (Criora signature) */}
            <div className="segments flex items-center gap-0.5 overflow-x-auto text-[11px]">
              {QUICK_RISK_IDS.map((item) => {
                const isSelected =
                  item.id === null ? activeLayer === null : activeLayer?.id === item.id;
                return (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => {
                      if (item.id === null) {
                        onSelectLayer(null);
                      } else {
                        const target = RISK_LAYERS.find((l) => l.id === item.id) ?? null;
                        onSelectLayer(activeLayer?.id === item.id ? null : target);
                      }
                    }}
                    className={`whitespace-nowrap px-2.5 py-1.5 font-medium transition ${
                      isSelected
                        ? 'segment-active font-semibold'
                        : 'text-[#5c6b8a] hover:text-[#190a2d]'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}

              <span className="mx-1 h-4 w-px shrink-0 bg-[#261242]/12" aria-hidden="true" />

              {QUICK_WEATHER_IDS.map((item) => {
                const isSelected = activeLayer?.id === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      const target = RISK_LAYERS.find((l) => l.id === item.id) ?? null;
                      onSelectLayer(isSelected ? null : target);
                    }}
                    className={`inline-flex items-center gap-1 whitespace-nowrap px-2.5 py-1.5 font-medium transition ${
                      isSelected
                        ? 'segment-active font-semibold text-[#190a2d]'
                        : 'text-[#5c6b8a] hover:text-[#190a2d]'
                    }`}
                  >
                    {item.icon === 'rain' && (
                      <CloudRain
                        className={`h-3 w-3 ${isSelected ? 'text-[#4a78e4]' : 'text-[#5c6b8a]'}`}
                      />
                    )}
                    {item.icon === 'temp' && (
                      <Thermometer
                        className={`h-3 w-3 ${isSelected ? 'text-orange-500' : 'text-[#5c6b8a]'}`}
                      />
                    )}
                    {item.icon === 'wind' && (
                      <Wind
                        className={`h-3 w-3 ${isSelected ? 'text-[#12826b]' : 'text-[#5c6b8a]'}`}
                      />
                    )}
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Bottom Content: Criora Interactive Play/Timeline when Weather Field Active */}
            {activeLayer?.weatherField ? (
              weatherGrid ? (
                (() => {
                  const kind = activeLayer.weatherField;
                  const focusLat = selectedCoordinates?.lat ?? 41.0082;
                  const focusLon = selectedCoordinates?.lon ?? 28.9784;
                  const focusName = selectedLabel
                    ? selectedLabel.split(' (')[0]
                    : 'İstanbul';

                  const safeIdx = Math.max(
                    0,
                    Math.min(weatherGrid.times.length - 1, weatherStepIndex)
                  );
                  const pt = sampleWeatherAt(weatherGrid, safeIdx, focusLon, focusLat);
                  const series = sampleTimeSeriesAt(weatherGrid, kind, focusLon, focusLat);
                  const isoTime = weatherGrid.times[safeIdx];
                  const dt = isoTime ? new Date(isoTime) : new Date();
                  const isNowStep = safeIdx === weatherGrid.nowIndex;
                  const timeStr = dt.toLocaleString('tr-TR', {
                    weekday: 'short',
                    hour: '2-digit',
                    minute: '2-digit',
                  });

                  const valueStr =
                    kind === 'wind'
                      ? `${pt.windSpeedKmh.toFixed(0)} km/sa ${pt.windCompassTr}`
                      : kind === 'precipitation'
                        ? `${pt.precipMmPerHour.toFixed(1)} mm/sa`
                        : `${pt.tempC.toFixed(1)} °C`;

                  const scaleGradient =
                    kind === 'precipitation'
                      ? 'linear-gradient(90deg, #7aa6f5 0%, #4a78e4 30%, #6247d4 58%, #c43e76 82%, #f5b335 100%)'
                      : kind === 'temperature'
                        ? 'linear-gradient(90deg, #312e81 0%, #06b6d4 28%, #10b981 48%, #eab308 68%, #f97316 84%, #dc2626 100%)'
                        : 'linear-gradient(90deg, #7dd3fc 0%, #18b495 32%, #0e84c6 58%, #6d3ed6 80%, #db2777 100%)';

                  const scaleRangeText =
                    kind === 'precipitation'
                      ? '0.1–20+ mm/sa'
                      : kind === 'temperature'
                        ? '-8..+34 °C'
                        : '0–75+ km/sa';

                  // Compute bar heights (0..1)
                  let minV = 0;
                  let maxV = 1;
                  if (kind === 'temperature') {
                    minV = Math.min(...series) - 3;
                    maxV = Math.max(minV + 8, Math.max(...series) + 2);
                  } else if (kind === 'precipitation') {
                    minV = 0;
                    maxV = Math.max(2.5, ...series);
                  } else {
                    minV = 0;
                    maxV = Math.max(40, ...series);
                  }

                  // Day boundary ticks
                  const dayLabels: Array<{ idx: number; label: string }> = [];
                  let prevDayKey = '';
                  weatherGrid.times.forEach((tStr, i) => {
                    const dayKey = tStr.slice(0, 10);
                    if (dayKey !== prevDayKey) {
                      prevDayKey = dayKey;
                      dayLabels.push({
                        idx: i,
                        label: new Date(tStr).toLocaleDateString('tr-TR', { weekday: 'short' }),
                      });
                    }
                  });

                  const scrubFromClientX = (clientX: number, el: HTMLDivElement) => {
                    const rect = el.getBoundingClientRect();
                    if (rect.width <= 0) return;
                    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
                    const nextIdx = Math.round(ratio * (weatherGrid.times.length - 1));
                    onChangeWeatherStep?.(nextIdx);
                  };

                  const cursorPct =
                    weatherGrid.times.length > 1
                      ? (safeIdx / (weatherGrid.times.length - 1)) * 100
                      : 0;

                  return (
                    <div className="mt-2 px-1">
                      {/* Header line: Location • Time • Value + Gradient Legend */}
                      <div className="mb-1.5 flex items-center justify-between gap-3 text-[11px]">
                        <div className="truncate text-[#5c6b8a]">
                          <strong className="font-semibold text-[#190a2d]">{focusName}</strong>
                          <span className="mx-1.5">{timeStr}</span>•{' '}
                          <span className="tabular-nums font-semibold text-[#190a2d]">
                            {valueStr}
                          </span>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <span
                            className="h-1.5 w-16 rounded-full"
                            style={{ background: scaleGradient }}
                          />
                          <span className="tabular-nums text-[10px] text-[#5c6b8a]">
                            {scaleRangeText}
                          </span>
                        </div>
                      </div>

                      {/* Play Button + Interactive 7-Day Sparkline Scrubber */}
                      <div className="flex items-center gap-2.5">
                        <button
                          type="button"
                          onClick={onToggleWeatherPlay}
                          title={weatherPlaying ? 'Duraklat' : '7 Günlük Tahmini Oynat'}
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#261242]/12 bg-[#f4f2f8] text-[#190a2d] transition hover:bg-[#ebe7f3]"
                        >
                          {weatherPlaying ? (
                            <Pause className="h-3.5 w-3.5 fill-current" />
                          ) : (
                            <Play className="ml-0.5 h-3.5 w-3.5 fill-current" />
                          )}
                        </button>

                        <div className="min-w-0 flex-1">
                          <div
                            role="slider"
                            tabIndex={0}
                            aria-label="7 günlük atmosfer zaman çizelgesi"
                            aria-valuemin={0}
                            aria-valuemax={weatherGrid.times.length - 1}
                            aria-valuenow={safeIdx}
                            onClick={(e) => scrubFromClientX(e.clientX, e.currentTarget)}
                            onMouseMove={(e) => {
                              if (e.buttons === 1) {
                                scrubFromClientX(e.clientX, e.currentTarget);
                              }
                            }}
                            className="relative flex h-7 cursor-pointer select-none items-end gap-[2px] border-b border-[#261242]/14 pb-0.5 pt-2"
                          >
                            {series.map((val, i) => {
                              const norm = Math.max(
                                0.08,
                                Math.min(1, (val - minV) / Math.max(0.001, maxV - minV))
                              );
                              const showBar =
                                kind === 'precipitation' ? val >= 0.04 : true;
                              const barColor =
                                kind === 'precipitation'
                                  ? val >= 2.5
                                    ? 'bg-[#6247d4]'
                                    : 'bg-[#4a78e4]'
                                  : kind === 'temperature'
                                    ? val >= 26
                                      ? 'bg-orange-500'
                                      : val <= 4
                                        ? 'bg-sky-500'
                                        : 'bg-amber-400'
                                    : val >= 35
                                      ? 'bg-[#6d3ed6]'
                                      : 'bg-[#18b495]';

                              return (
                                <div key={i} className="flex h-full flex-1 items-end">
                                  {showBar && (
                                    <div
                                      className={`w-full rounded-t-[2px] transition-opacity ${barColor} ${
                                        i === safeIdx ? 'opacity-100' : 'opacity-65'
                                      }`}
                                      style={{ height: `${Math.round(norm * 100)}%` }}
                                    />
                                  )}
                                </div>
                              );
                            })}

                            {/* Criora vertical cursor needle */}
                            <div
                              className="pointer-events-none absolute bottom-0 top-0 w-[2px] -translate-x-1/2 bg-[#190a2d]"
                              style={{ left: `${cursorPct}%` }}
                            >
                              <span className="absolute -top-1 left-1.5 whitespace-nowrap text-[9px] font-semibold text-[#5c6b8a]">
                                {isNowStep ? 'Şimdi' : ''}
                              </span>
                            </div>
                          </div>

                          {/* Day labels aligned under 7-day track */}
                          <div className="mt-1 grid grid-cols-7 text-center text-[10px] font-medium text-[#5c6b8a]">
                            {dayLabels.slice(0, 7).map((d) => (
                              <span key={d.idx}>{d.label}</span>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })()
              ) : (
                <div className="mt-2 flex items-center justify-center gap-2 py-1.5 text-[11px] text-[#5c6b8a]">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#18b495]" />
                  <span>
                    {weatherLoading
                      ? 'Canlı atmosfer ve rüzgâr ızgarası yükleniyor…'
                      : 'Atmosfer verisi hazırlanıyor…'}
                  </span>
                </div>
              )
            ) : !companyProfile?.isCustomized && placeReport?.daily?.length ? (
              <div className="mt-2 px-1">
                <div className="mb-1 flex items-center justify-between text-[11px]">
                  <span className="truncate font-semibold text-[#190a2d]">
                    {selectedLabel || 'Seçili Konum'}{' '}
                    <span className="font-normal text-[#5c6b8a]">• 7 Günlük Özet</span>
                  </span>
                  <div className="flex items-center gap-1">
                    <span className="h-2 w-2 rounded-full bg-emerald-500" />
                    <span className="h-2 w-2 rounded-full bg-amber-500" />
                    <span className="h-2 w-2 rounded-full bg-orange-500" />
                    <span className="h-2 w-2 rounded-full bg-red-500" />
                  </div>
                </div>
                <div className="grid grid-cols-7 gap-1">
                  {placeReport.daily.slice(0, 7).map((d) => {
                    const isRainy = d.precipSum >= 10;
                    const isHotOrStorm = d.tempMax >= 34 || d.windGustMax >= 55;
                    const barColor = isRainy
                      ? 'bg-[#3b6fe0]'
                      : isHotOrStorm
                        ? 'bg-amber-500'
                        : 'bg-[#18b495]';
                    return (
                      <div key={d.date} className="text-center text-[10px]">
                        <div className={`h-1.5 w-full rounded-full ${barColor}`} />
                        <div className="mt-1 font-semibold text-[#190a2d]">
                          {new Date(d.date).toLocaleDateString('tr-TR', { weekday: 'short' })}
                        </div>
                        <div className="tabular-nums text-[9.5px] text-[#5c6b8a]">
                          {Math.round(d.tempMax)}°
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="mt-1.5 px-1 text-center text-[11px] text-[#5c6b8a]">
                Konuma tıklayın: <strong className="text-[#190a2d]">1–50 yıl risk & fırsat</strong>,
                finansal EAL/PML ve PDF raporu açılır.
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
