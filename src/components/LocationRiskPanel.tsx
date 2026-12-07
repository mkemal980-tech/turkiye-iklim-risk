import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CalendarClock,
  CloudRain,
  Coins,
  Droplets,
  ExternalLink,
  Factory,
  FileDown,
  Flame,
  Loader2,
  MapPin,
  Mountain,
  SlidersHorizontal,
  ThermometerSun,
  TrendingUp,
  Waves,
  Wind,
  X,
} from 'lucide-react';
import { getPortalsForProvince } from '../data/turkeyIrapProfiles';
import {
  assessCompanyRisk,
  EXPORT_MARKET_LABELS,
  formatMoney,
  SECTOR_PROFILES,
  SITE_SETTING_LABELS,
} from '../lib/companyRiskAssessment';
import { describeWeatherCode } from '../lib/openMeteo';
import { WorkcaseUser } from '../lib/workcaseAuth';
import {
  ClimateScenarioId,
  CogReadResult,
  CompanyProfile,
  HorizonYears,
  IeaScenarioId,
  LiveFeedsState,
  LongTermRiskProfile,
  PlaceOpenMeteoReport,
  SelectedLocation,
} from '../types/risk';

interface LocationRiskPanelProps {
  location: SelectedLocation;
  liveFeeds: LiveFeedsState;
  report: PlaceOpenMeteoReport | null;
  loading: boolean;
  error: string | null;
  longTermProfile: LongTermRiskProfile | null;
  longTermLoading: boolean;
  companyProfile: CompanyProfile;
  onOpenCompanyProfile: () => void;
  cogResult: CogReadResult | null;
  user?: WorkcaseUser | null;
  onClose: () => void;
}

function badgeClass(level: string): string {
  switch (level) {
    case 'Çok Yüksek':
      return 'border-red-200 bg-red-50 text-red-700';
    case 'Yüksek':
      return 'border-orange-200 bg-orange-50 text-orange-700';
    case 'Orta':
      return 'border-amber-200 bg-amber-50 text-amber-800';
    default:
      return 'border-[#18b495]/30 bg-[#18b495]/10 text-[#12826b]';
  }
}

function formatUsdCompact(amount: number): string {
  const abs = Math.abs(amount);
  if (abs >= 1_000_000) {
    return `$${(amount / 1_000_000).toLocaleString('tr-TR', { maximumFractionDigits: 2 })} Mn`;
  }
  if (abs >= 10_000) {
    return `$${Math.round(amount / 1_000).toLocaleString('tr-TR')} Bin`;
  }
  return `$${Math.round(amount).toLocaleString('tr-TR')}`;
}

export function LocationRiskPanel({
  location,
  liveFeeds,
  report,
  loading,
  error,
  longTermProfile,
  longTermLoading,
  companyProfile,
  onOpenCompanyProfile,
  cogResult,
  user,
  onClose,
}: LocationRiskPanelProps) {
  const [pdfExporting, setPdfExporting] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [scenario, setScenario] = useState<ClimateScenarioId>('ssp245');
  const [ieaScenario, setIeaScenario] = useState<IeaScenarioId>('aps');
  const [selectedHorizon, setSelectedHorizon] = useState<HorizonYears>(20);

  const isCorporateMode = companyProfile.isCustomized;

  const companyAssessment = useMemo(() => {
    if (!longTermProfile) return null;
    return assessCompanyRisk(longTermProfile, companyProfile, report?.elevation ?? null);
  }, [longTermProfile, companyProfile, report?.elevation]);

  const handleDownloadPdf = async () => {
    setPdfExporting(true);
    setPdfError(null);
    try {
      const { exportLocationRiskPdf } = await import('../lib/pdfReport');
      await exportLocationRiskPdf({
        location,
        liveFeeds,
        report,
        cogResult,
        longTermProfile,
        companyProfile,
        companyAssessment,
        scenario,
        ieaScenario,
        user,
      });
    } catch (err) {
      setPdfError(err instanceof Error ? err.message : 'PDF raporu oluşturulamadı.');
    } finally {
      setPdfExporting(false);
    }
  };

  const provincePlate = location.province?.plate;
  const mgmAlerts = provincePlate
    ? liveFeeds.mgmWarnings.warnings.filter((w) => w.plate === provincePlate)
    : [];
  const damInfo = provincePlate
    ? liveFeeds.dams.features.find((d) => d.properties.plate === provincePlate)
    : undefined;
  const portals = getPortalsForProvince(provincePlate);

  return (
    <aside className="map-panel fixed bottom-4 left-4 top-[64px] z-20 flex w-[395px] max-w-[calc(100vw-32px)] flex-col overflow-hidden">
      {/* Header */}
      <div className="flex items-start justify-between border-b border-[#261242]/10 px-4 py-3.5">
        <div className="min-w-0 pr-2">
          <div className="flex items-center gap-1.5 text-[#12826b]">
            <MapPin className="h-4 w-4 shrink-0" />
            <h2 className="truncate text-sm font-bold text-[#190a2d]">{location.label}</h2>
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#5c6b8a]">
            <span className="tabular-nums">
              {location.lat.toFixed(4)}°K, {location.lon.toFixed(4)}°D
            </span>
            {location.province && (
              <span>
                En yakın il: <strong className="text-[#190a2d]">{location.province.name}</strong>
              </span>
            )}
            {report?.elevation !== null && report?.elevation !== undefined && (
              <span className="tabular-nums flex items-center gap-1">
                <Mountain className="h-3 w-3" />
                {Math.round(report.elevation)} m
              </span>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1.5 text-[#5c6b8a] hover:bg-[#f4f2f8] hover:text-[#190a2d]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Body */}
      <div className="flex-1 space-y-3.5 overflow-y-auto px-4 py-3.5">
        {/* Company Profile Card */}
        <div
          className={`rounded-2xl border p-3 text-xs ${
            isCorporateMode
              ? 'border-[#18b495]/35 bg-[#18b495]/8'
              : 'border-[#261242]/10 bg-[#f8f7fc]'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <Building2
                className={`h-4 w-4 shrink-0 ${
                  isCorporateMode ? 'text-[#12826b]' : 'text-[#190a2d]'
                }`}
              />
              <div className="min-w-0">
                <div className="truncate font-semibold text-[#190a2d]">
                  {isCorporateMode
                    ? companyProfile.companyName || SECTOR_PROFILES[companyProfile.sector].label
                    : 'Genel Konum Profili'}
                </div>
                <div className="truncate text-[10px] text-[#5c6b8a]">
                  {isCorporateMode
                    ? `${SECTOR_PROFILES[companyProfile.sector].label} • ${
                        SITE_SETTING_LABELS[companyProfile.siteSetting].split('/')[0]
                      }`
                    : 'Sektör, karbon ve finansal veri ekleyin'}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenCompanyProfile}
              className="map-control inline-flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1 text-[10.5px] font-semibold text-[#190a2d]"
            >
              <SlidersHorizontal className="h-3 w-3 text-[#12826b]" />
              <span>{isCorporateMode ? 'Düzenle' : 'Şirket Profili'}</span>
            </button>
          </div>

          {isCorporateMode && (
            <div className="mt-2 flex items-center justify-between rounded-xl border border-[#18b495]/25 bg-white/85 px-2.5 py-1.5 text-[10px]">
              <span className="font-semibold text-[#12826b]">
                TSRS S2 & IEA Stratejik İklim Modu
              </span>
              <span className="text-[#5c6b8a]">Kısa vadeli tahminler gizlendi</span>
            </div>
          )}
        </div>

        {/* Primary PDF Action */}
        <div>
          <button
            type="button"
            onClick={handleDownloadPdf}
            disabled={(isCorporateMode ? false : loading) || longTermLoading || pdfExporting}
            className="criora-primary-btn flex w-full items-center justify-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-60"
          >
            {pdfExporting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <FileDown className="h-4 w-4" />
            )}
            <span>
              {pdfExporting
                ? 'PDF Raporu Hazırlanıyor...'
                : isCorporateMode
                  ? 'Kurumsal İklim & IEA Senaryo Raporu (PDF)'
                  : 'PDF Risk & Fırsat Raporu İndir'}
            </span>
          </button>
          {pdfError && <p className="mt-1.5 text-[11px] text-red-600">{pdfError}</p>}
        </div>

        {cogResult && cogResult.status === 'ok' && (
          <div className="rounded-2xl border border-[#18b495]/30 bg-[#18b495]/8 p-3">
            <div className="text-[11px] font-semibold text-[#12826b]">
              Aktif Katman Değeri ({cogResult.layerName})
            </div>
            {cogResult.value !== null && (
              <div className="tabular-nums mt-1 text-lg font-bold text-[#190a2d]">
                {cogResult.value}{' '}
                <span className="text-xs font-normal text-[#5c6b8a]">{cogResult.unit}</span>
              </div>
            )}
            {cogResult.detail && (
              <div className="mt-0.5 text-[11px] font-medium text-[#190a2d]">
                {cogResult.detail}
              </div>
            )}
          </div>
        )}

        {/* Short-Term Weather, Live MGM Alerts, Daily Dam & 7-Day Forecast — ONLY shown in General Mode */}
        {!isCorporateMode && (
          <>
            {mgmAlerts.map((alert) => {
              const levelStyle =
                alert.level === 'red'
                  ? 'border-red-200 bg-red-50 text-red-900'
                  : alert.level === 'orange'
                    ? 'border-orange-200 bg-orange-50 text-orange-900'
                    : 'border-amber-200 bg-amber-50 text-amber-900';
              const levelTitle =
                alert.level === 'red'
                  ? 'Kırmızı Uyarı'
                  : alert.level === 'orange'
                    ? 'Turuncu Uyarı'
                    : 'Sarı Uyarı';
              return (
                <div key={alert.id} className={`rounded-2xl border p-3 text-xs ${levelStyle}`}>
                  <div className="flex items-center justify-between gap-2 font-semibold">
                    <span className="flex items-center gap-1.5">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                      MGM MeteoUYARI • {alert.province}
                    </span>
                    <span className="rounded-full bg-white/80 px-2 py-0.5 text-[10px] font-bold">
                      {levelTitle}
                    </span>
                  </div>
                  <div className="mt-1 text-[11px] font-semibold">{alert.event}</div>
                  {alert.description && (
                    <p className="mt-1 text-[10px] leading-relaxed opacity-85">
                      {alert.description}
                    </p>
                  )}
                </div>
              );
            })}

            {damInfo && (
              <div className="flex items-center justify-between rounded-2xl border border-blue-200 bg-blue-50/70 px-3 py-2.5 text-xs">
                <div>
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-blue-800">
                    <Waves className="h-3.5 w-3.5" />
                    {damInfo.properties.province} Baraj Doluluğu
                  </div>
                  <div className="mt-0.5 text-[10px] text-[#5c6b8a]">
                    {damInfo.properties.status || 'Normal'}
                    {damInfo.properties.reservoirCount
                      ? ` • ${damInfo.properties.reservoirCount} baraj`
                      : ''}
                    {damInfo.properties.delta7d !== null && damInfo.properties.delta7d !== undefined
                      ? ` • 7g: ${damInfo.properties.delta7d >= 0 ? '+' : ''}${damInfo.properties.delta7d}%`
                      : ''}
                  </div>
                </div>
                <div className="text-right">
                  <div className="tabular-nums text-base font-bold text-[#190a2d]">
                    %{damInfo.properties.occupancyPct}
                  </div>
                </div>
              </div>
            )}

            {loading && (
              <div className="space-y-2.5">
                <div className="h-16 animate-pulse rounded-2xl bg-[#f4f2f8]" />
                <div className="h-28 animate-pulse rounded-2xl bg-[#f4f2f8]" />
                <div className="h-32 animate-pulse rounded-2xl bg-[#f4f2f8]" />
              </div>
            )}

            {error && (
              <div className="rounded-2xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                Open-Meteo verisi alınamadı: {error}
              </div>
            )}

            {!loading && report && (
              <>
                {/* Current Conditions */}
                {report.current && (
                  <div className="grid grid-cols-3 gap-2 rounded-2xl border border-[#261242]/10 bg-[#f8f7fc] p-3">
                    <div>
                      <div className="text-[10px] font-medium text-[#5c6b8a]">Anlık Sıcaklık</div>
                      <div className="tabular-nums mt-0.5 text-base font-bold text-[#190a2d]">
                        {report.current.temperature.toFixed(1)} °C
                      </div>
                      <div className="text-[10px] font-medium text-[#12826b]">
                        {describeWeatherCode(report.current.weatherCode)}
                      </div>
                    </div>
                    <div>
                      <div className="flex items-center gap-1 text-[10px] font-medium text-[#5c6b8a]">
                        <Droplets className="h-3 w-3" /> Nem
                      </div>
                      <div className="tabular-nums mt-0.5 text-base font-bold text-[#190a2d]">
                        %{Math.round(report.current.humidity)}
                      </div>
                    </div>
                    <div>
                      <div className="flex items-center gap-1 text-[10px] font-medium text-[#5c6b8a]">
                        <Wind className="h-3 w-3" /> Rüzgâr
                      </div>
                      <div className="tabular-nums mt-0.5 text-base font-bold text-[#190a2d]">
                        {Math.round(report.current.windSpeed)} km/sa
                      </div>
                    </div>
                  </div>
                )}

                {/* Weekly Risk Badges */}
                <div>
                  <h3 className="mb-2 text-[10.5px] font-bold uppercase tracking-wider text-[#5c6b8a]">
                    7 Günlük Risk Özeti
                  </h3>
                  <div className="space-y-1.5">
                    {report.riskBadges.map((b) => (
                      <div
                        key={b.key}
                        className="flex items-center justify-between rounded-xl border border-[#261242]/10 bg-white px-3 py-2"
                      >
                        <div className="min-w-0 pr-2">
                          <div className="text-xs font-semibold text-[#190a2d]">{b.label}</div>
                          <div className="truncate text-[10px] text-[#5c6b8a]">{b.detail}</div>
                        </div>
                        <span
                          className={`tabular-nums shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${badgeClass(
                            b.level
                          )}`}
                        >
                          {b.level} ({b.score})
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Copernicus CAMS Air Quality */}
                {report.airQuality && (
                  <div className="rounded-2xl border border-[#261242]/10 bg-[#f8f7fc] p-3">
                    <div className="mb-2 flex items-center justify-between">
                      <h3 className="text-[10.5px] font-bold uppercase tracking-wider text-[#5c6b8a]">
                        Hava Kalitesi (Copernicus CAMS)
                      </h3>
                      <span className="tabular-nums text-xs font-bold text-[#12826b]">
                        EU AQI: {report.airQuality.europeanAqi ?? '-'}
                      </span>
                    </div>
                    <div className="grid grid-cols-4 gap-2 text-center text-[11px]">
                      <div className="rounded-xl border border-[#261242]/8 bg-white p-1.5">
                        <div className="text-[10px] text-[#5c6b8a]">PM2.5</div>
                        <div className="tabular-nums font-bold text-[#190a2d]">
                          {report.airQuality.pm25?.toFixed(1) ?? '-'}
                        </div>
                      </div>
                      <div className="rounded-xl border border-[#261242]/8 bg-white p-1.5">
                        <div className="text-[10px] text-[#5c6b8a]">PM10</div>
                        <div className="tabular-nums font-bold text-[#190a2d]">
                          {report.airQuality.pm10?.toFixed(1) ?? '-'}
                        </div>
                      </div>
                      <div className="rounded-xl border border-[#261242]/8 bg-white p-1.5">
                        <div className="text-[10px] text-[#5c6b8a]">NO₂</div>
                        <div className="tabular-nums font-bold text-[#190a2d]">
                          {report.airQuality.no2?.toFixed(1) ?? '-'}
                        </div>
                      </div>
                      <div className="rounded-xl border border-[#261242]/8 bg-white p-1.5">
                        <div className="text-[10px] text-[#5c6b8a]">O₃</div>
                        <div className="tabular-nums font-bold text-[#190a2d]">
                          {report.airQuality.ozone?.toFixed(0) ?? '-'}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* 7-Day Daily Forecast */}
                <div>
                  <h3 className="mb-2 text-[10.5px] font-bold uppercase tracking-wider text-[#5c6b8a]">
                    7 Günlük Tahmin (ECMWF / ICON)
                  </h3>
                  <div className="space-y-1">
                    {report.daily.map((d) => (
                      <div
                        key={d.date}
                        className="grid grid-cols-[88px_1fr_72px_58px] items-center gap-2 rounded-xl border border-[#261242]/8 bg-white px-2.5 py-1.5 text-[11px]"
                      >
                        <span className="font-medium text-[#190a2d]">
                          {new Date(d.date).toLocaleDateString('tr-TR', {
                            weekday: 'short',
                            day: 'numeric',
                            month: 'short',
                          })}
                        </span>
                        <span className="truncate text-[#5c6b8a]">
                          {describeWeatherCode(d.weatherCode)}
                        </span>
                        <span className="tabular-nums flex items-center justify-end gap-1 font-medium text-[#3b6fe0]">
                          <CloudRain className="h-3 w-3" />
                          {d.precipSum.toFixed(1)} mm
                        </span>
                        <span className="tabular-nums text-right font-semibold text-[#190a2d]">
                          {Math.round(d.tempMin)}°/{Math.round(d.tempMax)}°
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-2xl border border-[#261242]/10 bg-[#f8f7fc] p-3">
                  <h3 className="mb-2 text-[10.5px] font-bold uppercase tracking-wider text-[#5c6b8a]">
                    Yerel Kurum & Açık Veri Kaynakları
                  </h3>
                  <div className="space-y-1.5">
                    {portals.municipal.map((p) => (
                      <a
                        key={p.url}
                        href={p.url}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center justify-between rounded-xl border border-[#18b495]/30 bg-[#18b495]/10 px-2.5 py-1.5 text-[11px] text-[#12826b] hover:bg-[#18b495]/15"
                      >
                        <span className="truncate pr-2">
                          <strong>{p.institution}</strong> • {p.label}
                        </span>
                        <ExternalLink className="h-3 w-3 shrink-0" />
                      </a>
                    ))}
                    {portals.national.map((p) => (
                      <a
                        key={p.url}
                        href={p.url}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center justify-between rounded-xl border border-[#261242]/8 bg-white px-2.5 py-1.5 text-[11px] text-[#5c6b8a] hover:text-[#190a2d]"
                      >
                        <span className="truncate pr-2">
                          <strong className="text-[#190a2d]">{p.institution}</strong> • {p.label}
                        </span>
                        <ExternalLink className="h-3 w-3 shrink-0" />
                      </a>
                    ))}
                  </div>
                </div>
              </>
            )}
          </>
        )}

        {/* Multi-Horizon Long Term Physical Risk Projection (1, 5, 10, 20, 50 Years) */}
        <div className="rounded-2xl border border-[#261242]/12 bg-[#f8f7fc] p-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <CalendarClock className="h-3.5 w-3.5 text-[#12826b]" />
              <h3 className="text-[10.5px] font-bold uppercase tracking-wider text-[#190a2d]">
                {isCorporateMode ? 'Fiziksel İklim & Afet (1–50 Yıl)' : 'Uzun Dönem Riski (1–50 Yıl)'}
              </h3>
            </div>
            <div className="segments inline-flex text-[10px]">
              <button
                type="button"
                onClick={() => setScenario('ssp245')}
                className={`px-2 py-0.5 font-semibold transition ${
                  scenario === 'ssp245' ? 'segment-active' : 'text-[#5c6b8a] hover:text-[#190a2d]'
                }`}
              >
                SSP2-4.5
              </button>
              <button
                type="button"
                onClick={() => setScenario('ssp585')}
                className={`px-2 py-0.5 font-semibold transition ${
                  scenario === 'ssp585'
                    ? 'rounded-[7px] bg-rose-600 text-white shadow-sm'
                    : 'text-[#5c6b8a] hover:text-[#190a2d]'
                }`}
              >
                SSP5-8.5
              </button>
            </div>
          </div>

          {longTermLoading ? (
            <div className="mt-2.5 space-y-1.5">
              <div className="h-7 animate-pulse rounded-lg bg-white" />
              <div className="h-24 animate-pulse rounded-lg bg-white" />
            </div>
          ) : longTermProfile ? (
            <div className="mt-2.5 space-y-2.5">
              <div className="space-y-1">
                {longTermProfile.horizons.map((row) => {
                  const active = selectedHorizon === row.horizonYears;
                  const warm = row.warmingC[scenario];
                  const prec = row.precipChangePct[scenario];
                  const ws = row.waterStressScore[scenario];
                  const tailored = companyAssessment?.horizons.find(
                    (h) => h.horizonYears === row.horizonYears
                  );
                  const displayScore =
                    isCorporateMode && tailored
                      ? tailored.adjustedCompositeScore[scenario]
                      : row.compositeScore[scenario];
                  const displayLevel =
                    isCorporateMode && tailored
                      ? tailored.adjustedCompositeLevel[scenario]
                      : row.compositeLevel[scenario];
                  return (
                    <button
                      key={row.horizonYears}
                      type="button"
                      onClick={() => setSelectedHorizon(row.horizonYears)}
                      className={`flex w-full items-center justify-between gap-2 rounded-xl border px-2.5 py-1.5 text-left text-[11px] transition ${
                        active
                          ? 'border-[#18b495]/50 bg-white shadow-sm'
                          : 'border-[#261242]/8 bg-white/70 hover:bg-white'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-[#190a2d]">
                          {row.horizonYears} Yıl{' '}
                          <span className="tabular-nums text-[10px] font-normal text-[#5c6b8a]">
                            ({row.targetYear})
                          </span>
                        </div>
                        <div className="tabular-nums truncate text-[10px] text-[#5c6b8a]">
                          {warm !== null ? `+${warm.toFixed(1)}°C` : '-'}
                          {prec !== null ? ` • Yağış ${prec >= 0 ? '+' : ''}${prec.toFixed(0)}%` : ''}
                          {ws !== null ? ` • Su ${ws.toFixed(1)}/5` : ''}
                          {isCorporateMode && tailored
                            ? ` • Ham: ${tailored.rawCompositeScore[scenario]}`
                            : ''}
                        </div>
                      </div>
                      <span
                        className={`tabular-nums shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${badgeClass(
                          displayLevel
                        )}`}
                      >
                        {displayLevel} ({displayScore})
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Selected horizon Detailed Physical Climate + Seismic/Flood Breakdown */}
              {(() => {
                const row =
                  longTermProfile.horizons.find((h) => h.horizonYears === selectedHorizon) ??
                  longTermProfile.horizons[3];
                const tailored = companyAssessment?.horizons.find(
                  (h) => h.horizonYears === (row?.horizonYears ?? 20)
                );
                if (!row) return null;
                const coastal = tailored?.coastal[scenario];
                const cd = tailored?.climateDetails[scenario];
                return (
                  <div className="space-y-2">
                    {cd && (
                      <div className="rounded-xl border border-[#261242]/10 bg-white p-2.5 text-[10px]">
                        <div className="mb-1.5 flex items-center justify-between">
                          <span className="flex items-center gap-1 font-bold uppercase tracking-wider text-[#190a2d]">
                            <ThermometerSun className="h-3.5 w-3.5 text-orange-600" />
                            Akut & Kronik İklim Kırılımı ({row.targetYear})
                          </span>
                          <span className="font-semibold text-[#5c6b8a]">
                            {scenario === 'ssp585' ? 'SSP5-8.5 Stres' : 'SSP2-4.5 Referans'}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-1.5">
                          <div className="rounded-lg bg-[#f8f7fc] p-2">
                            <div className="text-[9.5px] text-[#5c6b8a]">Termal Stres & Soğutma</div>
                            <div className="tabular-nums mt-0.5 font-bold text-[#190a2d]">
                              +{cd.warmingC.toFixed(1)}°C • +{cd.extraHotDays35C} sıcak gün
                            </div>
                            <div className="tabular-nums text-[9px] text-[#5c6b8a]">
                              Soğutma yükü +%{cd.coolingDemandIncreasePct} • İşgücü -%{cd.laborProductivityLossPct}
                            </div>
                          </div>

                          <div className="rounded-lg bg-[#f8f7fc] p-2">
                            <div className="text-[9.5px] text-[#5c6b8a]">Kuraklık & Buharlaşma</div>
                            <div className="mt-0.5 flex items-center justify-between gap-1">
                              <span className="tabular-nums font-bold text-[#190a2d]">
                                {cd.droughtLevel} ({cd.droughtScore})
                              </span>
                            </div>
                            <div className="tabular-nums text-[9px] text-[#5c6b8a]">
                              Yağış rejimi: {cd.precipChangePct >= 0 ? '+' : ''}
                              {cd.precipChangePct}%
                            </div>
                          </div>

                          <div className="rounded-lg bg-[#f8f7fc] p-2">
                            <div className="text-[9.5px] text-[#5c6b8a]">Havza Su Tahsis Riski</div>
                            <div className="tabular-nums mt-0.5 font-bold text-[#190a2d]">
                              {cd.waterStressScore5.toFixed(1)}/5 ({cd.waterAllocationLevel})
                            </div>
                            <div className="truncate text-[9px] text-[#5c6b8a]">
                              {cd.waterStressLabel}
                            </div>
                          </div>

                          <div className="rounded-lg bg-[#f8f7fc] p-2">
                            <div className="flex items-center gap-1 text-[9.5px] text-[#5c6b8a]">
                              <Flame className="h-3 w-3 text-orange-500" />
                              <span>Ekstrem Sağanak & Yangın</span>
                            </div>
                            <div className="tabular-nums mt-0.5 font-bold text-[#190a2d]">
                              Sağanak +%{cd.extremePrecipIntensityIncreasePct}
                            </div>
                            <div className="tabular-nums text-[9px] text-[#5c6b8a]">
                              Yangın FWI: {cd.fireWeatherLevel} ({cd.fireWeatherScore}/100)
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-[#261242]/10 bg-white p-2.5 text-[10px]">
                      <div>
                        <div className="text-[#5c6b8a]">Uzun Dönem Sismik ({row.horizonYears}y)</div>
                        <div className="tabular-nums font-semibold text-[#190a2d]">
                          50y: %{row.seismicModerateProbPct} • 475y: %{row.seismicDesignProbPct}
                        </div>
                        <div className="tabular-nums text-[9px] text-[#5c6b8a]">
                          PGA: {longTermProfile.seismic.pga475y ?? '-'}g
                          {longTermProfile.seismic.nearestFaultKm !== null
                            ? ` • Fay: ${longTermProfile.seismic.nearestFaultKm} km`
                            : ''}
                        </div>
                      </div>
                      <div>
                        <div className="text-[#5c6b8a]">Nehir Taşkını & Zemin ({row.horizonYears}y)</div>
                        <div className="tabular-nums font-semibold text-[#190a2d]">
                          Taşkın: %{row.floodProbPct}
                          {row.floodDepthM > 0 ? ` (${row.floodDepthM} m)` : ' (İhmal)'}
                        </div>
                        <div className="tabular-nums text-[9px] text-[#5c6b8a]">
                          Çökme:{' '}
                          {row.subsidenceCumulativeCm !== null
                            ? `${row.subsidenceCumulativeCm} cm toplam`
                            : 'Veri yok'}
                        </div>
                      </div>
                    </div>

                    {coastal?.applicable && (
                      <div className="rounded-xl border border-cyan-200 bg-cyan-50 px-2.5 py-2 text-[10px] text-cyan-950">
                        <div className="font-semibold">
                          Kıyı Taşkını & Deniz Yükselmesi (IPCC AR6 +{coastal.slrM} m)
                        </div>
                        <div className="mt-0.5 text-[9.5px] text-cyan-800">
                          {coastal.elevationM !== null ? `Kot: ${coastal.elevationM} m • ` : ''}
                          {coastal.label}
                          {coastal.score !== null ? ` • Skor: ${coastal.score}/100` : ''}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
          ) : (
            <p className="mt-2 text-[11px] text-[#5c6b8a]">
              Uzun dönem katmanları bu koordinat için hesaplanamadı.
            </p>
          )}
        </div>

        {/* IEA World Energy Outlook (WEO-2024) Transition Risk & Carbon Pricing Card */}
        {companyAssessment && (
          <div className="rounded-2xl border border-[#190a2d]/15 bg-[#f4f2f8]/80 p-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Factory className="h-3.5 w-3.5 text-[#190a2d]" />
                <h3 className="text-[10.5px] font-bold uppercase tracking-wider text-[#190a2d]">
                  IEA Senaryoları & Geçiş Riski
                </h3>
              </div>
              <div className="segments inline-flex text-[9.5px]">
                {(['steps', 'aps', 'nze'] as IeaScenarioId[]).map((id) => {
                  const label = id === 'steps' ? 'STEPS 2.4°' : id === 'aps' ? 'APS 1.7°' : 'NZE 1.5°';
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setIeaScenario(id)}
                      className={`px-2 py-0.5 font-semibold transition ${
                        ieaScenario === id
                          ? 'segment-active'
                          : 'text-[#5c6b8a] hover:text-[#190a2d]'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            {(() => {
              const iea = companyAssessment.ieaTransition;
              const activeScen = iea.scenarios[ieaScenario];
              return (
                <div className="mt-2.5 space-y-2 text-[10px]">
                  <div className="rounded-xl border border-[#261242]/10 bg-white p-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[#190a2d]">
                        IEA {activeScen.code} ({activeScen.warming2100C})
                      </span>
                      <span className="rounded-full bg-[#18b495]/12 px-2 py-0.5 text-[9.5px] font-semibold text-[#12826b]">
                        {activeScen.ipccCounterpart}
                      </span>
                    </div>
                    <p className="mt-1 text-[9.5px] leading-relaxed text-[#5c6b8a]">
                      {activeScen.policySummary}
                    </p>

                    {/* 2030 / 2040 / 2050 Carbon & Transition Trajectory */}
                    <div className="mt-2 grid grid-cols-3 gap-1.5 text-center">
                      {activeScen.milestones.map((m) => (
                        <div
                          key={m.year}
                          className="rounded-lg border border-[#261242]/8 bg-[#f8f7fc] p-1.5"
                        >
                          <div className="text-[9.5px] font-bold text-[#5c6b8a]">{m.year}</div>
                          <div className="tabular-nums mt-0.5 text-xs font-bold text-[#190a2d]">
                            ${m.effectiveCarbonPriceUsd}
                            <span className="text-[8.5px] font-normal text-[#5c6b8a]">/tCO₂</span>
                          </div>
                          <div className="tabular-nums text-[9px] font-medium text-amber-800">
                            OPEX +%{m.energyOpexPressurePct}
                          </div>
                          {m.annualCarbonCostUsd !== null ? (
                            <div className="tabular-nums text-[9px] text-[#5c6b8a]">
                              {formatUsdCompact(m.annualCarbonCostUsd)}/yıl
                            </div>
                          ) : (
                            <div className="tabular-nums text-[9px] text-[#12826b]">
                              Şebeke %{m.gridCleanSharePct} temiz
                            </div>
                          )}
                        </div>
                      ))}
                    </div>

                    {/* Physical vs Transition Tradeoff Bar */}
                    <div className="mt-2 grid grid-cols-2 gap-1.5 rounded-lg bg-[#fcfbff] p-2">
                      <div>
                        <div className="text-[9px] text-[#5c6b8a]">2030 → 2050 Geçiş Riski</div>
                        <div className="tabular-nums mt-0.5 font-bold text-[#190a2d]">
                          {activeScen.transitionLevel2030} ({activeScen.transitionScore2030}) →{' '}
                          {activeScen.transitionScore2050}
                        </div>
                      </div>
                      <div>
                        <div className="text-[9px] text-[#5c6b8a]">2050 Fiziksel İklim Karşılığı</div>
                        <div className="tabular-nums mt-0.5 font-bold text-[#12826b]">
                          {activeScen.physicalRiskLevel2050} ({activeScen.physicalRiskScore2050}/100)
                        </div>
                      </div>
                    </div>

                    <div className="mt-1.5 text-[9px] text-[#5c6b8a]">
                      Pazar: <strong className="text-[#190a2d]">{EXPORT_MARKET_LABELS[companyProfile.exportMarket]}</strong>
                      {iea.emissionsTonCo2 !== null && (
                        <>
                          {' '}
                          • Baz Emisyon:{' '}
                          <strong className="tabular-nums text-[#190a2d]">
                            {iea.emissionsTonCo2.toLocaleString('tr-TR')} tCO₂e/yıl
                          </strong>{' '}
                          ({iea.emissionsSource === 'user' ? 'Beyan' : 'Tahmin'})
                        </>
                      )}
                    </div>
                  </div>

                  {/* 4 TSRS S2 Transition Risk Channels */}
                  <div className="rounded-xl border border-[#261242]/10 bg-white p-2.5">
                    <div className="mb-1.5 text-[9.5px] font-bold uppercase tracking-wider text-[#5c6b8a]">
                      TSRS S2 Geçiş Riski Kanalları (IEA APS Bazlı)
                    </div>
                    <div className="space-y-1.5">
                      {iea.channels.map((ch) => (
                        <div
                          key={ch.id}
                          className="flex items-center justify-between gap-2 text-[10px]"
                        >
                          <span className="truncate font-medium text-[#190a2d]">{ch.channel}</span>
                          <span
                            className={`tabular-nums shrink-0 rounded-full border px-2 py-0.5 text-[9.5px] font-semibold ${badgeClass(
                              ch.level
                            )}`}
                          >
                            {ch.level} ({ch.score})
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>
        )}

        {/* Financial Impact Summary (EAL / PML / Uncertainty Band + IEA Transition OPEX) */}
        {companyAssessment && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50/75 p-3">
            <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-amber-800">
              <Coins className="h-3.5 w-3.5" />
              <span>TSRS S2 Finansal Etki (Fiziksel EAL & IEA Geçiş)</span>
            </div>
            {companyAssessment.financialImpact ? (
              (() => {
                const fin = companyAssessment.financialImpact;
                const hRow =
                  fin.horizons.find((h) => h.horizonYears === selectedHorizon) ?? fin.horizons[3];
                const c = fin.currency;
                const ieaM2030 =
                  companyAssessment.ieaTransition.scenarios[ieaScenario].milestones[0];
                return (
                  <div className="mt-2 space-y-1.5 text-[10px]">
                    <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-amber-200/70 bg-white p-2">
                      <div>
                        <div className="text-[9px] text-[#5c6b8a]">
                          Yıllık Fiziksel Kayıp (EAL)
                        </div>
                        <div className="tabular-nums font-bold text-[#190a2d]">
                          {formatMoney(fin.totalAnnualEalCurrent[scenario], c, true)} / yıl
                        </div>
                      </div>
                      <div>
                        <div className="text-[9px] text-[#5c6b8a]">
                          2030 IEA {ieaScenario.toUpperCase()} Geçiş Baskısı
                        </div>
                        <div className="tabular-nums font-bold text-amber-900">
                          {ieaM2030.annualTransitionOpexInCurrency !== null
                            ? `${formatMoney(ieaM2030.annualTransitionOpexInCurrency, c, true)} / yıl`
                            : `+${ieaM2030.energyOpexPressurePct}% OPEX`}
                        </div>
                      </div>
                    </div>
                    <div className="tabular-nums flex flex-wrap justify-between gap-1 text-[9.5px] text-[#5c6b8a]">
                      <span>
                        {hRow.horizonYears}y Kümülatif Fiziksel:{' '}
                        <strong className="text-[#190a2d]">
                          {formatMoney(hRow.cumulativeLow[scenario], c, true)} –{' '}
                          {formatMoney(hRow.cumulativeHigh[scenario], c, true)}
                        </strong>
                      </span>
                    </div>
                    <div className="tabular-nums flex flex-wrap justify-between gap-1 text-[9.5px] text-[#5c6b8a]">
                      <span>
                        475y Deprem PML:{' '}
                        <strong className="text-[#190a2d]">
                          {formatMoney(fin.seismicPml475, c, true)}
                        </strong>
                      </span>
                      <span>
                        100y Taşkın PML:{' '}
                        <strong className="text-[#190a2d]">
                          {formatMoney(fin.floodPml100, c, true)}
                        </strong>
                      </span>
                    </div>
                    {fin.estimatedAnnualOpportunitySavings && (
                      <div className="tabular-nums text-[9.5px] font-medium text-[#12826b]">
                        Fırsat / Uyum Tasarruf Potansiyeli:{' '}
                        <strong>
                          {formatMoney(fin.estimatedAnnualOpportunitySavings.min, c, true)} –{' '}
                          {formatMoney(fin.estimatedAnnualOpportunitySavings.max, c, true)} / yıl
                        </strong>
                      </div>
                    )}
                  </div>
                );
              })()
            ) : (
              <div className="mt-1.5 flex items-center justify-between gap-2 text-[10px] text-[#5c6b8a]">
                <span>
                  Parasal kayıp (EAL / PML) ve karbon maliyet hesabı için Varlık ve Ciro girin.
                </span>
                <button
                  type="button"
                  onClick={onOpenCompanyProfile}
                  className="shrink-0 rounded-lg border border-amber-300 bg-white px-2 py-1 text-[9.5px] font-semibold text-amber-900 hover:bg-amber-100"
                >
                  Finansal Veri Gir
                </button>
              </div>
            )}
          </div>
        )}

        {/* Corporate Adaptation & Mitigation Actions */}
        {isCorporateMode && companyAssessment && companyAssessment.recommendations.length > 0 && (
          <div className="rounded-2xl border border-[#18b495]/30 bg-[#18b495]/8 p-3">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#12826b]">
              Uyum & Karbonsuzlaşma Yol Haritası ({companyAssessment.recommendations.length})
            </div>
            <ul className="mt-1.5 space-y-1.5 text-[10px] text-[#190a2d]">
              {companyAssessment.recommendations.slice(0, 4).map((rec) => (
                <li key={rec.id} className="leading-snug">
                  <strong>
                    [{rec.priority}] {rec.domain}:
                  </strong>{' '}
                  <span className="text-[#5c6b8a]">{rec.action}</span>
                </li>
              ))}
            </ul>
            <div className="mt-1.5 text-[9px] font-medium text-[#12826b]">
              Tüm mühendislik uyum ve IEA geçiş aksiyonları PDF raporuna dahil edilir.
            </div>
          </div>
        )}

        {/* Climate Opportunities (TSRS S2 / TCFD) */}
        {companyAssessment && companyAssessment.opportunities.length > 0 && (
          <div className="rounded-2xl border border-[#261242]/12 bg-white p-3">
            <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#190a2d]">
              <TrendingUp className="h-3.5 w-3.5 text-[#18b495]" />
              <span>TSRS S2 İklim Fırsatları ({companyAssessment.opportunities.length} Eksen)</span>
            </div>
            <ul className="mt-1.5 space-y-1.5 text-[10px] text-[#190a2d]">
              {companyAssessment.opportunities.slice(0, 3).map((opp) => (
                <li key={opp.id} className="leading-snug">
                  <strong>
                    [{opp.category}] {opp.title}:
                  </strong>{' '}
                  <span className="text-[#5c6b8a]">{opp.financialValueDriver}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <p className="px-1 text-[9.5px] leading-relaxed text-[#5c6b8a]">
          Fiziksel projeksiyonlar WorldClim CMIP6 (EC-Earth3-Veg), WRI Aqueduct 4.0, EC JRC, IPCC
          AR6 ve EFEHR ESHM20; geçiş senaryoları IEA World Energy Outlook (STEPS, APS, NZE)
          referanslarına dayanır.
        </p>
      </div>
    </aside>
  );
}
