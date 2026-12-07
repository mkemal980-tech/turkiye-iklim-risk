import { useCallback, useEffect, useRef, useState } from 'react';
import 'maplibre-gl/dist/maplibre-gl.css';
import { CompanyProfileModal } from './CompanyProfileModal';
import { LocationRiskPanel } from './LocationRiskPanel';
import { MapView } from './MapView';
import { Sidebar } from './Sidebar';
import { SourcesModal } from './SourcesModal';
import { findNearestProvince } from '../data/turkeyProvinces';
import { readCogPixelAt } from '../lib/cogReader';
import { loadCompanyProfile, saveCompanyProfile } from '../lib/companyRiskAssessment';
import { refreshEarthquakesLiveFromBrowser } from '../lib/liveEvents';
import {
  fetchLiveWeatherGrid,
  sampleWeatherAt,
  WeatherGridData,
} from '../lib/liveWeatherGrid';
import { computeLongTermRiskProfile } from '../lib/longTermRisk';
import { fetchOpenMeteoPlaceReport } from '../lib/openMeteo';
import { WorkcaseUser } from '../lib/workcaseAuth';
import {
  CogReadResult,
  CompanyProfile,
  LiveFeedsState,
  LongTermRiskProfile,
  PlaceOpenMeteoReport,
  ProvinceRecord,
  RiskLayerConfig,
  SelectedLocation,
} from '../types/risk';

interface MapWorkspaceProps {
  user: WorkcaseUser;
  liveFeeds: LiveFeedsState;
  onLiveFeedsChange: (updater: (prev: LiveFeedsState) => LiveFeedsState) => void;
  onOpenLanding: () => void;
  onLogout: () => void;
}

/**
 * Giriş yapan kullanıcının gördüğü harita çalışma alanı.
 * MapLibre, GeoTIFF ve PDF kütüphanelerini yalnız bu görünüm açıldığında yüklemek için
 * App içinde React.lazy ile ayrı parça olarak yüklenir; tanıtım sayfası bunları indirmez.
 */
export default function MapWorkspace({
  user,
  liveFeeds,
  onLiveFeedsChange,
  onOpenLanding,
  onLogout,
}: MapWorkspaceProps) {
  const [refreshingLive, setRefreshingLive] = useState(false);

  const [showEarthquakes, setShowEarthquakes] = useState(true);
  const [showFaults, setShowFaults] = useState(false);

  const [activeLayer, setActiveLayer] = useState<RiskLayerConfig | null>(null);
  const [layerOpacity, setLayerOpacity] = useState(0.75);
  const [weatherGrid, setWeatherGrid] = useState<WeatherGridData | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [weatherStepIndex, setWeatherStepIndex] = useState(0);
  const [weatherPlaying, setWeatherPlaying] = useState(false);

  const [selectedLocation, setSelectedLocation] = useState<SelectedLocation | null>(null);
  const [flyToTarget, setFlyToTarget] = useState<{
    lon: number;
    lat: number;
    zoom?: number;
    seq: number;
  } | null>(null);

  const [placeReport, setPlaceReport] = useState<PlaceOpenMeteoReport | null>(null);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportError, setReportError] = useState<string | null>(null);
  const [longTermProfile, setLongTermProfile] = useState<LongTermRiskProfile | null>(null);
  const [longTermLoading, setLongTermLoading] = useState(false);
  const [cogResult, setCogResult] = useState<CogReadResult | null>(null);
  const [vectorInspectResult, setVectorInspectResult] = useState<CogReadResult | null>(null);
  const [sourcesOpen, setSourcesOpen] = useState(false);
  const [companyProfile, setCompanyProfile] = useState<CompanyProfile>(() => loadCompanyProfile());
  const [profileModalOpen, setProfileModalOpen] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const longTermSeqRef = useRef(0);

  useEffect(() => () => abortRef.current?.abort(), []);

  // Quietly prefetch regional weather grid shortly after map mount so switching to Wind/Precip/Temp is instant
  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(() => {
      setWeatherLoading(true);
      fetchLiveWeatherGrid()
        .then((grid) => {
          if (cancelled) return;
          setWeatherGrid(grid);
          setWeatherStepIndex(grid.nowIndex);
          setWeatherLoading(false);
        })
        .catch(() => {
          if (!cancelled) setWeatherLoading(false);
        });
    }, 600);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, []);

  // Ensure grid loads immediately if user clicks a weatherField layer before prefetch finishes
  useEffect(() => {
    if (!activeLayer?.weatherField) {
      setWeatherPlaying(false);
      return;
    }
    if (weatherGrid || weatherLoading) return;
    let cancelled = false;
    setWeatherLoading(true);
    fetchLiveWeatherGrid()
      .then((grid) => {
        if (cancelled) return;
        setWeatherGrid(grid);
        setWeatherStepIndex(grid.nowIndex);
        setWeatherLoading(false);
      })
      .catch(() => {
        if (!cancelled) setWeatherLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeLayer?.weatherField, weatherGrid, weatherLoading]);

  // Advance timeline step when Play is active on a live weather layer
  useEffect(() => {
    if (!weatherPlaying || !activeLayer?.weatherField || !weatherGrid) return;
    const id = window.setInterval(() => {
      setWeatherStepIndex((prev) => (prev + 1) % weatherGrid.times.length);
    }, 420);
    return () => window.clearInterval(id);
  }, [weatherPlaying, activeLayer?.weatherField, weatherGrid]);

  const handleRefreshLive = useCallback(async () => {
    setRefreshingLive(true);
    const liveEq = await refreshEarthquakesLiveFromBrowser();
    if (liveEq) {
      onLiveFeedsChange((prev) => ({
        ...prev,
        earthquakes: liveEq,
        meta: {
          ...prev.meta,
          isSeedData: false,
          generatedAt: new Date().toISOString(),
          counts: { ...prev.meta.counts, earthquakes: liveEq.features.length },
        },
      }));
    }
    setRefreshingLive(false);
  }, [onLiveFeedsChange]);

  const inspectLocation = useCallback(
    (lat: number, lon: number, label?: string, province?: ProvinceRecord, zoom?: number) => {
      const nearest = province ?? findNearestProvince(lat, lon);
      const resolvedLabel = label ?? `${nearest.name} Çevresi`;
      setSelectedLocation({ lat, lon, label: resolvedLabel, province: nearest });

      if (zoom !== undefined) {
        setFlyToTarget((prev) => ({ lon, lat, zoom, seq: (prev?.seq ?? 0) + 1 }));
      }

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setReportLoading(true);
      setReportError(null);
      fetchOpenMeteoPlaceReport(lat, lon, controller.signal)
        .then((res) => {
          setPlaceReport(res);
          setReportLoading(false);
        })
        .catch((err) => {
          if (err?.name === 'AbortError') return;
          setReportError(err instanceof Error ? err.message : 'Bilinmeyen hata');
          setReportLoading(false);
        });

      const ltSeq = ++longTermSeqRef.current;
      setLongTermLoading(true);
      computeLongTermRiskProfile(lat, lon)
        .then((profile) => {
          if (longTermSeqRef.current === ltSeq) {
            setLongTermProfile(profile);
            setLongTermLoading(false);
          }
        })
        .catch(() => {
          if (longTermSeqRef.current === ltSeq) {
            setLongTermProfile(null);
            setLongTermLoading(false);
          }
        });

      if (zoom !== undefined || !activeLayer?.geojsonUrl) {
        setVectorInspectResult(null);
      }

      if (activeLayer?.cogUrl) {
        readCogPixelAt(activeLayer, lon, lat).then(setCogResult);
      } else {
        setCogResult(null);
      }
    },
    [activeLayer]
  );

  useEffect(() => {
    if (!activeLayer?.weatherField) {
      setVectorInspectResult(null);
    }
  }, [activeLayer?.id, activeLayer?.weatherField]);

  // Live readout of Wind / Precipitation / Temperature at selectedLocation when weather layer or time step changes
  useEffect(() => {
    if (!selectedLocation || !activeLayer?.weatherField || !weatherGrid) return;
    const pt = sampleWeatherAt(
      weatherGrid,
      weatherStepIndex,
      selectedLocation.lon,
      selectedLocation.lat
    );
    const iso = weatherGrid.times[weatherStepIndex];
    const timeLabel = iso
      ? new Date(iso).toLocaleString('tr-TR', {
          weekday: 'short',
          hour: '2-digit',
          minute: '2-digit',
        })
      : '';

    if (activeLayer.weatherField === 'wind') {
      setVectorInspectResult({
        layerId: activeLayer.id,
        layerName: activeLayer.name,
        value: pt.windSpeedKmh,
        unit: 'km/sa',
        status: 'ok',
        detail: `Yön: ${pt.windCompassTr} (${pt.windFromDeg}°) • ${timeLabel}`,
      });
    } else if (activeLayer.weatherField === 'precipitation') {
      setVectorInspectResult({
        layerId: activeLayer.id,
        layerName: activeLayer.name,
        value: pt.precipMmPerHour,
        unit: 'mm/sa',
        status: 'ok',
        detail: `${
          pt.precipMmPerHour >= 2.5
            ? 'Kuvvetli Yağış'
            : pt.precipMmPerHour >= 0.4
              ? 'Yağışlı'
              : pt.precipMmPerHour >= 0.05
                ? 'Hafif Çisenti'
                : 'Yağış Yok'
        } • ${timeLabel}`,
      });
    } else {
      setVectorInspectResult({
        layerId: activeLayer.id,
        layerName: activeLayer.name,
        value: pt.tempC,
        unit: '°C',
        status: 'ok',
        detail: `2m Yüzey Hava Sıcaklığı • ${timeLabel}`,
      });
    }
  }, [selectedLocation, activeLayer, weatherGrid, weatherStepIndex]);

  useEffect(() => {
    if (!selectedLocation || !activeLayer?.cogUrl) {
      setCogResult(null);
      return;
    }
    readCogPixelAt(activeLayer, selectedLocation.lon, selectedLocation.lat).then(setCogResult);
  }, [activeLayer, selectedLocation]);

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#eceae6] text-[#190a2d]">
      <MapView
        liveFeeds={liveFeeds}
        showEarthquakes={showEarthquakes}
        showFaults={showFaults}
        activeLayer={activeLayer}
        layerOpacity={layerOpacity}
        weatherGrid={weatherGrid}
        weatherStepIndex={weatherStepIndex}
        selectedLocation={selectedLocation}
        flyToTarget={flyToTarget}
        onSelectCoordinates={(lat, lon) => inspectLocation(lat, lon)}
        onInspectOverlayFeature={setVectorInspectResult}
      />

      <Sidebar
        liveFeeds={liveFeeds}
        refreshingLive={refreshingLive}
        onRefreshLive={handleRefreshLive}
        showEarthquakes={showEarthquakes}
        onToggleEarthquakes={() => setShowEarthquakes((v) => !v)}
        showFaults={showFaults}
        onToggleFaults={() => setShowFaults((v) => !v)}
        activeLayer={activeLayer}
        onSelectLayer={setActiveLayer}
        layerOpacity={layerOpacity}
        onChangeOpacity={setLayerOpacity}
        weatherGrid={weatherGrid}
        weatherLoading={weatherLoading}
        weatherStepIndex={weatherStepIndex}
        weatherPlaying={weatherPlaying}
        onChangeWeatherStep={(idx) => {
          setWeatherPlaying(false);
          setWeatherStepIndex(idx);
        }}
        onToggleWeatherPlay={() => setWeatherPlaying((p) => !p)}
        selectedCoordinates={
          selectedLocation ? { lat: selectedLocation.lat, lon: selectedLocation.lon } : null
        }
        onPickProvince={(p) => inspectLocation(p.lat, p.lon, `${p.name} (${p.region})`, p, 8.8)}
        onPickCoordinate={(lat, lon, label) => inspectLocation(lat, lon, label, undefined, 9.2)}
        onOpenSources={() => setSourcesOpen(true)}
        hasSelectedLocation={Boolean(selectedLocation)}
        placeReport={placeReport}
        selectedLabel={selectedLocation?.label ?? null}
        user={user}
        companyProfile={companyProfile}
        onOpenCompanyProfile={() => setProfileModalOpen(true)}
        onOpenLanding={onOpenLanding}
        onLogout={onLogout}
      />

      {selectedLocation && (
        <LocationRiskPanel
          location={selectedLocation}
          liveFeeds={liveFeeds}
          report={placeReport}
          loading={reportLoading}
          error={reportError}
          longTermProfile={longTermProfile}
          longTermLoading={longTermLoading}
          companyProfile={companyProfile}
          onOpenCompanyProfile={() => setProfileModalOpen(true)}
          cogResult={cogResult ?? vectorInspectResult}
          user={user}
          onClose={() => {
            setSelectedLocation(null);
            setVectorInspectResult(null);
            setLongTermProfile(null);
          }}
        />
      )}

      <CompanyProfileModal
        open={profileModalOpen}
        profile={companyProfile}
        onSave={(next) => {
          setCompanyProfile(next);
          saveCompanyProfile(next);
        }}
        onClose={() => setProfileModalOpen(false)}
      />

      <SourcesModal open={sourcesOpen} onClose={() => setSourcesOpen(false)} />
    </div>
  );
}
