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
    setVectorInspectResult(null);
  }, [activeLayer?.id]);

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
