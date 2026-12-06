import { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Building2,
  ChevronLeft,
  ChevronRight,
  GitBranch,
  Home,
  Info,
  Layers,
  LogOut,
  MapPin,
  RefreshCw,
  Search,
  Wind,
} from 'lucide-react';
import { CATEGORY_LABELS, RISK_LAYERS } from '../data/layers';
import { searchProvinces } from '../data/turkeyProvinces';
import { SECTOR_PROFILES } from '../lib/companyRiskAssessment';
import { WorkcaseUser } from '../lib/workcaseAuth';
import { CompanyProfile, LiveFeedsState, ProvinceRecord, RiskLayerConfig } from '../types/risk';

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
  onPickProvince: (province: ProvinceRecord) => void;
  onPickCoordinate: (lat: number, lon: number, label?: string) => void;
  onOpenSources: () => void;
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
  onPickProvince,
  onPickCoordinate,
  onOpenSources,
  user,
  companyProfile,
  onOpenCompanyProfile,
  onOpenLanding,
  onLogout,
}: SidebarProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState<'layers' | 'events'>('layers');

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

  if (collapsed) {
    return (
      <div className="absolute left-3 top-3 z-20 flex items-center gap-2">
        <button
          type="button"
          onClick={() => setCollapsed(false)}
          className="flex items-center gap-2 rounded-xl border border-slate-700/80 bg-slate-950/90 px-3 py-2 text-xs font-medium text-slate-100 shadow-lg backdrop-blur-md hover:border-sky-500/60"
        >
          <ChevronRight className="h-4 w-4 text-sky-400" />
          <span>Paneli Aç</span>
        </button>
      </div>
    );
  }

  return (
    <aside className="absolute bottom-3 left-3 top-3 z-20 flex w-[345px] max-w-[calc(100vw-24px)] flex-col overflow-hidden rounded-2xl border border-slate-800/90 bg-slate-950/92 shadow-2xl backdrop-blur-xl">
      {/* Header */}
      <div className="flex items-start justify-between border-b border-slate-800/80 px-4 py-3.5">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
            <h1 className="text-sm font-bold tracking-tight text-slate-100">
              Türkiye İklim & Afet Riski
            </h1>
          </div>
          <p className="mt-0.5 text-[11px] text-slate-400">
            Açık veri tabanlı • Ticari olmayan platform
          </p>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onOpenSources}
            title="Veri Kaynakları ve Lisanslar"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-sky-300"
          >
            <Info className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setCollapsed(true)}
            title="Paneli Daralt"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Province / Coordinate Search */}
      <div className="relative border-b border-slate-800/80 px-4 py-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="81 il ara (ör. Konya, İzmir) veya enlem, boylam"
            className="w-full rounded-xl border border-slate-700/80 bg-slate-900/90 py-2 pl-9 pr-3 text-xs text-slate-100 placeholder-slate-500 outline-none focus:border-sky-500"
          />
        </div>

        {(provinceMatches.length > 0 || parsedCoord) && (
          <div className="absolute left-4 right-4 top-[52px] z-30 max-h-60 overflow-y-auto rounded-xl border border-slate-700 bg-slate-900 shadow-2xl">
            {parsedCoord && (
              <button
                type="button"
                onClick={() => {
                  onPickCoordinate(parsedCoord.lat, parsedCoord.lon);
                  setQuery('');
                }}
                className="flex w-full items-center justify-between px-3 py-2 text-left text-xs text-sky-300 hover:bg-slate-800"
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
                className="flex w-full items-center justify-between border-t border-slate-800/70 px-3 py-2 text-left text-xs hover:bg-slate-800 first:border-t-0"
              >
                <span className="font-medium text-slate-100">
                  {String(p.plate).padStart(2, '0')} • {p.name}
                </span>
                <span className="text-[11px] text-slate-400">{p.region}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Company / Facility Profile Bar */}
      {companyProfile && onOpenCompanyProfile && (
        <div className="flex items-center justify-between gap-2 border-b border-slate-800/80 bg-slate-900/50 px-4 py-2">
          <div className="flex min-w-0 items-center gap-2">
            <Building2
              className={`h-3.5 w-3.5 shrink-0 ${
                companyProfile.isCustomized ? 'text-emerald-400' : 'text-slate-400'
              }`}
            />
            <div className="min-w-0">
              <div className="truncate text-[11px] font-semibold text-slate-200">
                {companyProfile.isCustomized
                  ? companyProfile.companyName || SECTOR_PROFILES[companyProfile.sector].label
                  : 'Genel Konum Profili'}
              </div>
              <div className="truncate text-[9.5px] text-slate-400">
                {companyProfile.isCustomized
                  ? `${SECTOR_PROFILES[companyProfile.sector].label}${
                      companyProfile.facilityName ? ` • ${companyProfile.facilityName}` : ''
                    }`
                  : 'Sektör & kırılganlık bilgisi ekleyin'}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenCompanyProfile}
            className={`shrink-0 rounded-lg border px-2.5 py-1 text-[10px] font-semibold transition ${
              companyProfile.isCustomized
                ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                : 'border-sky-500/40 bg-sky-500/15 text-sky-300 hover:bg-sky-500/25'
            }`}
          >
            {companyProfile.isCustomized ? 'Düzenle' : 'Tesis Seç'}
          </button>
        </div>
      )}

      {/* Live Feeds Strip */}
      <div className="border-b border-slate-800/80 px-4 py-2.5">
        <div className="mb-2 flex items-center justify-between text-[11px] text-slate-400">
          <span>
            Canlı Akışlar{' '}
            {liveFeeds.meta.isSeedData ? (
              <span className="text-amber-400">(Örnek / Önbellek)</span>
            ) : (
              <span className="text-emerald-400">(Güncel)</span>
            )}
          </span>
          <button
            type="button"
            onClick={onRefreshLive}
            disabled={refreshingLive}
            className="flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] text-sky-400 hover:bg-slate-800 disabled:opacity-50"
          >
            <RefreshCw className={`h-3 w-3 ${refreshingLive ? 'animate-spin' : ''}`} />
            <span>Canlı Yenile</span>
          </button>
        </div>

        <div className="grid grid-cols-4 gap-1.5">
          <button
            type="button"
            onClick={onToggleEarthquakes}
            className={`flex flex-col items-start rounded-xl border px-2 py-1.5 text-left transition ${
              showEarthquakes
                ? 'border-sky-500/60 bg-sky-500/10 text-sky-200'
                : 'border-slate-800 bg-slate-900/50 text-slate-500'
            }`}
          >
            <div className="flex w-full items-center justify-between">
              <Activity className="h-3.5 w-3.5" />
              <span className="text-[11px] font-bold">{liveFeeds.earthquakes.features.length}</span>
            </div>
            <span className="mt-1 text-[10px]">Deprem</span>
          </button>

          <button
            type="button"
            onClick={onToggleFaults}
            className={`flex flex-col items-start rounded-xl border px-2 py-1.5 text-left transition ${
              showFaults
                ? 'border-rose-500/60 bg-rose-500/10 text-rose-200'
                : 'border-slate-800 bg-slate-900/50 text-slate-500'
            }`}
          >
            <div className="flex w-full items-center justify-between">
              <GitBranch className="h-3.5 w-3.5" />
              <span className="text-[11px] font-bold">908</span>
            </div>
            <span className="mt-1 text-[10px]">Diri Fay</span>
          </button>

          <button
            type="button"
            onClick={() => {
              const mgmLayer = RISK_LAYERS.find((l) => l.id === 'mgm_meteouyari') ?? null;
              onSelectLayer(activeLayer?.id === 'mgm_meteouyari' ? null : mgmLayer);
              setTab('layers');
            }}
            className={`flex flex-col items-start rounded-xl border px-2 py-1.5 text-left transition ${
              activeLayer?.id === 'mgm_meteouyari'
                ? 'border-amber-400 bg-amber-500/20 text-amber-100'
                : liveFeeds.mgmWarnings.count > 0
                  ? 'border-amber-500/50 bg-amber-500/10 text-amber-200 hover:bg-amber-500/15'
                  : 'border-slate-800 bg-slate-900/50 text-slate-400 hover:border-slate-700'
            }`}
          >
            <div className="flex w-full items-center justify-between">
              <AlertTriangle className="h-3.5 w-3.5" />
              <span className="text-[11px] font-bold">{liveFeeds.mgmWarnings.count}</span>
            </div>
            <span className="mt-1 text-[10px]">MGM Uyarı</span>
          </button>

          <button
            type="button"
            onClick={() => {
              const airLayer = RISK_LAYERS.find((l) => l.id === 'tr_air_stations') ?? null;
              onSelectLayer(activeLayer?.id === 'tr_air_stations' ? null : airLayer);
              setTab('layers');
            }}
            className={`flex flex-col items-start rounded-xl border px-2 py-1.5 text-left transition ${
              activeLayer?.id === 'tr_air_stations'
                ? 'border-emerald-400 bg-emerald-500/20 text-emerald-100'
                : 'border-slate-800 bg-slate-900/50 text-slate-300 hover:border-slate-700'
            }`}
          >
            <div className="flex w-full items-center justify-between">
              <Wind className="h-3.5 w-3.5 text-emerald-400" />
              <span className="text-[11px] font-bold">{liveFeeds.airStations.features.length}</span>
            </div>
            <span className="mt-1 text-[10px]">Hava İst.</span>
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="grid grid-cols-2 border-b border-slate-800/80 bg-slate-900/40 p-1 text-xs">
        <button
          type="button"
          onClick={() => setTab('layers')}
          className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 font-medium transition ${
            tab === 'layers' ? 'bg-slate-800 text-sky-300' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Layers className="h-3.5 w-3.5" />
          <span>Risk Katmanları</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('events')}
          className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 font-medium transition ${
            tab === 'events' ? 'bg-slate-800 text-sky-300' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Activity className="h-3.5 w-3.5" />
          <span>Son Depremler</span>
        </button>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto px-4 py-3">
        {tab === 'layers' ? (
          <div className="space-y-4">
            {activeLayer && (
              <div className="rounded-xl border border-sky-500/40 bg-slate-900/90 p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-sky-300">{activeLayer.name}</span>
                  <button
                    type="button"
                    onClick={() => onSelectLayer(null)}
                    className="text-[11px] text-slate-400 hover:text-white"
                  >
                    Kapat
                  </button>
                </div>
                <p className="mt-1 text-[11px] leading-relaxed text-slate-300">
                  {activeLayer.description}
                </p>

                {activeLayer.status === 'pipeline-ready' ? (
                  <div className="mt-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-2 text-[11px] text-amber-200">
                    <div className="font-semibold">R2 / GDAL Pipeline Katmanı</div>
                    <div className="mt-0.5 text-amber-100/80">
                      Bu katmanı haritada görüntülemek için ham açık veriyi Türkiye sınırına kırpıp{' '}
                      <code className="text-amber-300">VITE_R2_BASE_URL</code> içine yükleyin:
                    </div>
                    {activeLayer.pipelineHint && (
                      <pre className="mt-1.5 overflow-x-auto rounded bg-slate-950/90 p-1.5 text-[10px] text-slate-300">
                        {activeLayer.pipelineHint}
                      </pre>
                    )}
                  </div>
                ) : (
                  <div className="mt-2.5 flex items-center gap-2 text-[11px] text-slate-300">
                    <span>Opaklık</span>
                    <input
                      type="range"
                      min={0.15}
                      max={1}
                      step={0.05}
                      value={layerOpacity}
                      onChange={(e) => onChangeOpacity(Number(e.target.value))}
                      className="h-1.5 flex-1 accent-sky-400"
                    />
                    <span className="w-8 text-right">{Math.round(layerOpacity * 100)}%</span>
                  </div>
                )}

                <div className="mt-2.5 flex flex-wrap gap-2">
                  {activeLayer.legend.map((stop) => (
                    <div key={stop.label} className="flex items-center gap-1.5 text-[10px] text-slate-300">
                      <span
                        className="inline-block h-2.5 w-2.5 rounded-sm border border-white/20"
                        style={{ backgroundColor: stop.color }}
                      />
                      <span>{stop.label}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {CATEGORIES.map((cat) => {
              const items = RISK_LAYERS.filter((l) => l.category === cat);
              if (!items.length) return null;
              return (
                <div key={cat}>
                  <h3 className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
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
                          className={`w-full rounded-xl border px-3 py-2 text-left transition ${
                            selected
                              ? 'border-sky-500 bg-sky-500/15'
                              : 'border-slate-800/80 bg-slate-900/50 hover:border-slate-700 hover:bg-slate-900'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-medium text-slate-100">{layer.name}</span>
                            <span
                              className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium ${
                                layer.status === 'pipeline-ready'
                                  ? 'bg-slate-800 text-slate-400'
                                  : 'bg-emerald-500/15 text-emerald-300'
                              }`}
                            >
                              {layer.status === 'pipeline-ready' ? 'Pipeline' : 'Aktif'}
                            </span>
                          </div>
                          <div className="mt-0.5 text-[10px] text-slate-400">
                            {layer.sourceName} • {layer.license}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="space-y-2">
            {recentSignificantQuakes.length === 0 ? (
              <p className="text-xs text-slate-400">Gösterilecek deprem kaydı bulunamadı.</p>
            ) : (
              recentSignificantQuakes.map((q) => {
                const [lon, lat] = q.geometry.coordinates;
                const mag = q.properties.magnitude ?? 0;
                return (
                  <button
                    key={q.properties.id}
                    type="button"
                    onClick={() => onPickCoordinate(lat, lon, q.properties.location || q.properties.title)}
                    className="flex w-full items-center justify-between rounded-xl border border-slate-800/80 bg-slate-900/60 px-3 py-2 text-left hover:border-sky-500/50 hover:bg-slate-900"
                  >
                    <div className="min-w-0 pr-2">
                      <div className="truncate text-xs font-medium text-slate-100">
                        {q.properties.location || q.properties.title}
                      </div>
                      <div className="mt-0.5 text-[10px] text-slate-400">
                        {q.properties.source} • {new Date(q.properties.time).toLocaleString('tr-TR')}
                      </div>
                    </div>
                    <span
                      className={`shrink-0 rounded-lg px-2 py-1 text-xs font-bold ${
                        mag >= 4.5
                          ? 'bg-red-500/20 text-red-300'
                          : mag >= 3.5
                            ? 'bg-amber-500/20 text-amber-300'
                            : 'bg-sky-500/20 text-sky-300'
                      }`}
                    >
                      M{mag.toFixed(1)}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="border-t border-slate-800/80 bg-slate-950 px-4 py-2.5 text-[11px] text-slate-400">
        {user && (
          <div className="mb-2 flex items-center justify-between gap-2 border-b border-slate-800/70 pb-2">
            <span className="truncate font-medium text-slate-300">{user.email}</span>
            <div className="flex shrink-0 items-center gap-1.5">
              {onOpenLanding && (
                <button
                  type="button"
                  onClick={onOpenLanding}
                  title="Ana Sayfa / Tanıtım"
                  className="inline-flex items-center gap-1 rounded-md border border-slate-800 bg-slate-900 px-2 py-1 text-[10px] text-slate-300 hover:border-slate-700 hover:text-white"
                >
                  <Home className="h-3 w-3" />
                  <span>Tanıtım</span>
                </button>
              )}
              {onLogout && (
                <button
                  type="button"
                  onClick={onLogout}
                  title="Çıkış Yap"
                  className="inline-flex items-center gap-1 rounded-md border border-slate-800 bg-slate-900 px-2 py-1 text-[10px] text-rose-300 hover:border-rose-500/40 hover:bg-rose-500/10"
                >
                  <LogOut className="h-3 w-3" />
                  <span>Çıkış</span>
                </button>
              )}
            </div>
          </div>
        )}
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={onOpenSources}
            className="text-sky-400 hover:underline"
          >
            Veri Kaynakları & Lisanslar
          </button>
          <span>WorkCase Lab</span>
        </div>
      </div>
    </aside>
  );
}
