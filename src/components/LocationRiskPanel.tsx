import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CalendarClock,
  CloudRain,
  Coins,
  Droplets,
  ExternalLink,
  FileDown,
  Loader2,
  MapPin,
  Mountain,
  SlidersHorizontal,
  TrendingUp,
  Waves,
  Wind,
  X,
} from 'lucide-react';
import { getPortalsForProvince } from '../data/turkeyIrapProfiles';
import {
  assessCompanyRisk,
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
      return 'border-red-500/40 bg-red-500/15 text-red-300';
    case 'Yüksek':
      return 'border-orange-500/40 bg-orange-500/15 text-orange-300';
    case 'Orta':
      return 'border-amber-500/40 bg-amber-500/15 text-amber-300';
    default:
      return 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300';
  }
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
  const [selectedHorizon, setSelectedHorizon] = useState<HorizonYears>(20);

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
    <aside className="absolute bottom-3 right-3 top-3 z-20 flex w-[360px] max-w-[calc(100vw-24px)] flex-col overflow-hidden rounded-2xl border border-slate-800/90 bg-slate-950/92 shadow-2xl backdrop-blur-xl">
      {/* Header */}
      <div className="flex items-start justify-between border-b border-slate-800/80 px-4 py-3.5">
        <div className="min-w-0 pr-2">
          <div className="flex items-center gap-1.5 text-sky-400">
            <MapPin className="h-4 w-4 shrink-0" />
            <h2 className="truncate text-sm font-bold text-slate-100">{location.label}</h2>
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-400">
            <span>
              {location.lat.toFixed(4)}°K, {location.lon.toFixed(4)}°D
            </span>
            {location.province && (
              <span>
                En yakın il: <strong className="text-slate-200">{location.province.name}</strong>
              </span>
            )}
            {report?.elevation !== null && report?.elevation !== undefined && (
              <span className="flex items-center gap-1">
                <Mountain className="h-3 w-3" />
                {Math.round(report.elevation)} m
              </span>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Body */}
      <div className="flex-1 space-y-4 overflow-y-auto px-4 py-3.5">
        {/* Company Profile Card */}
        <div
          className={`rounded-xl border p-2.5 text-xs ${
            companyProfile.isCustomized
              ? 'border-emerald-500/40 bg-emerald-500/10'
              : 'border-slate-800 bg-slate-900/70'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <Building2
                className={`h-4 w-4 shrink-0 ${
                  companyProfile.isCustomized ? 'text-emerald-300' : 'text-sky-400'
                }`}
              />
              <div className="min-w-0">
                <div className="truncate font-semibold text-slate-100">
                  {companyProfile.isCustomized
                    ? companyProfile.companyName || SECTOR_PROFILES[companyProfile.sector].label
                    : 'Genel Konum Değerlendirmesi'}
                </div>
                <div className="truncate text-[10px] text-slate-400">
                  {companyProfile.isCustomized
                    ? `${SECTOR_PROFILES[companyProfile.sector].label} • ${
                        SITE_SETTING_LABELS[companyProfile.siteSetting].split('/')[0]
                      }`
                    : 'Tesisinize özel risk ve öneriler için profil tanımlayın'}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenCompanyProfile}
              className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-[10px] font-semibold text-sky-300 hover:border-sky-500/60"
            >
              <SlidersHorizontal className="h-3 w-3" />
              <span>{companyProfile.isCustomized ? 'Düzenle' : 'Şirket Profili'}</span>
            </button>
          </div>
        </div>

        <div>
          <button
            type="button"
            onClick={handleDownloadPdf}
            disabled={loading || longTermLoading || pdfExporting}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sky-500 to-emerald-500 px-3.5 py-2.5 text-xs font-bold text-slate-950 shadow-lg shadow-sky-500/15 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {pdfExporting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <FileDown className="h-4 w-4" />
            )}
            <span>{pdfExporting ? 'PDF Raporu Hazırlanıyor...' : 'PDF Risk Raporu İndir'}</span>
          </button>
          {pdfError && (
            <p className="mt-1.5 text-[11px] text-red-300">{pdfError}</p>
          )}
        </div>

        {cogResult && cogResult.status === 'ok' && (
          <div className="rounded-xl border border-sky-500/40 bg-sky-500/10 p-3">
            <div className="text-[11px] font-medium text-sky-300">
              Aktif Katman Değeri ({cogResult.layerName})
            </div>
            {cogResult.value !== null && (
              <div className="mt-1 text-lg font-bold text-white">
                {cogResult.value}{' '}
                <span className="text-xs font-normal text-slate-300">{cogResult.unit}</span>
              </div>
            )}
            {cogResult.detail && (
              <div className="mt-0.5 text-[11px] font-medium text-sky-200/95">
                {cogResult.detail}
              </div>
            )}
          </div>
        )}

        {mgmAlerts.map((alert) => {
          const levelStyle =
            alert.level === 'red'
              ? 'border-red-500/50 bg-red-500/15 text-red-200'
              : alert.level === 'orange'
                ? 'border-orange-500/50 bg-orange-500/15 text-orange-200'
                : 'border-amber-500/50 bg-amber-500/12 text-amber-100';
          const levelTitle =
            alert.level === 'red'
              ? 'Kırmızı Uyarı'
              : alert.level === 'orange'
                ? 'Turuncu Uyarı'
                : 'Sarı Uyarı';
          return (
            <div key={alert.id} className={`rounded-xl border p-3 text-xs ${levelStyle}`}>
              <div className="flex items-center justify-between gap-2 font-semibold">
                <span className="flex items-center gap-1.5">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                  MGM MeteoUYARI • {alert.province}
                </span>
                <span className="rounded-full bg-black/25 px-2 py-0.5 text-[10px]">{levelTitle}</span>
              </div>
              <div className="mt-1 text-[11px] font-medium">{alert.event}</div>
              {alert.description && (
                <p className="mt-1 text-[10px] leading-relaxed opacity-90">{alert.description}</p>
              )}
            </div>
          );
        })}

        {damInfo && (
          <div className="flex items-center justify-between rounded-xl border border-cyan-500/30 bg-cyan-500/10 px-3 py-2.5 text-xs">
            <div>
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-cyan-300">
                <Waves className="h-3.5 w-3.5" />
                {damInfo.properties.province} Baraj Doluluğu
              </div>
              <div className="mt-0.5 text-[10px] text-slate-300">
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
              <div className="text-base font-bold text-white">
                %{damInfo.properties.occupancyPct}
              </div>
            </div>
          </div>
        )}

        {loading && (
          <div className="space-y-2.5">
            <div className="h-16 animate-pulse rounded-xl bg-slate-900" />
            <div className="h-28 animate-pulse rounded-xl bg-slate-900" />
            <div className="h-32 animate-pulse rounded-xl bg-slate-900" />
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-200">
            Open-Meteo verisi alınamadı: {error}
          </div>
        )}

        {!loading && report && (
          <>
            {/* Current Conditions */}
            {report.current && (
              <div className="grid grid-cols-3 gap-2 rounded-xl border border-slate-800 bg-slate-900/70 p-3">
                <div>
                  <div className="text-[10px] text-slate-400">Anlık Sıcaklık</div>
                  <div className="mt-0.5 text-base font-bold text-slate-100">
                    {report.current.temperature.toFixed(1)} °C
                  </div>
                  <div className="text-[10px] text-sky-300">
                    {describeWeatherCode(report.current.weatherCode)}
                  </div>
                </div>
                <div>
                  <div className="flex items-center gap-1 text-[10px] text-slate-400">
                    <Droplets className="h-3 w-3" /> Nem
                  </div>
                  <div className="mt-0.5 text-base font-bold text-slate-100">
                    %{Math.round(report.current.humidity)}
                  </div>
                </div>
                <div>
                  <div className="flex items-center gap-1 text-[10px] text-slate-400">
                    <Wind className="h-3 w-3" /> Rüzgâr
                  </div>
                  <div className="mt-0.5 text-base font-bold text-slate-100">
                    {Math.round(report.current.windSpeed)} km/sa
                  </div>
                </div>
              </div>
            )}

            {/* Weekly Risk Badges */}
            <div>
              <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                7 Günlük Risk Özeti
              </h3>
              <div className="space-y-1.5">
                {report.riskBadges.map((b) => (
                  <div
                    key={b.key}
                    className="flex items-center justify-between rounded-xl border border-slate-800/80 bg-slate-900/50 px-3 py-2"
                  >
                    <div className="min-w-0 pr-2">
                      <div className="text-xs font-medium text-slate-100">{b.label}</div>
                      <div className="truncate text-[10px] text-slate-400">{b.detail}</div>
                    </div>
                    <span
                      className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${badgeClass(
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
              <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3">
                <div className="mb-2 flex items-center justify-between">
                  <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Hava Kalitesi (Copernicus CAMS)
                  </h3>
                  <span className="text-xs font-bold text-sky-300">
                    EU AQI: {report.airQuality.europeanAqi ?? '-'}
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-2 text-center text-[11px]">
                  <div className="rounded-lg bg-slate-950/70 p-1.5">
                    <div className="text-[10px] text-slate-400">PM2.5</div>
                    <div className="font-semibold text-slate-100">
                      {report.airQuality.pm25?.toFixed(1) ?? '-'}
                    </div>
                  </div>
                  <div className="rounded-lg bg-slate-950/70 p-1.5">
                    <div className="text-[10px] text-slate-400">PM10</div>
                    <div className="font-semibold text-slate-100">
                      {report.airQuality.pm10?.toFixed(1) ?? '-'}
                    </div>
                  </div>
                  <div className="rounded-lg bg-slate-950/70 p-1.5">
                    <div className="text-[10px] text-slate-400">NO₂</div>
                    <div className="font-semibold text-slate-100">
                      {report.airQuality.no2?.toFixed(1) ?? '-'}
                    </div>
                  </div>
                  <div className="rounded-lg bg-slate-950/70 p-1.5">
                    <div className="text-[10px] text-slate-400">O₃</div>
                    <div className="font-semibold text-slate-100">
                      {report.airQuality.ozone?.toFixed(0) ?? '-'}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* 7-Day Daily Forecast */}
            <div>
              <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                7 Günlük Tahmin (ECMWF / ICON)
              </h3>
              <div className="space-y-1">
                {report.daily.map((d) => (
                  <div
                    key={d.date}
                    className="grid grid-cols-[88px_1fr_72px_58px] items-center gap-2 rounded-lg bg-slate-900/50 px-2.5 py-1.5 text-[11px]"
                  >
                    <span className="text-slate-300">
                      {new Date(d.date).toLocaleDateString('tr-TR', {
                        weekday: 'short',
                        day: 'numeric',
                        month: 'short',
                      })}
                    </span>
                    <span className="truncate text-slate-400">
                      {describeWeatherCode(d.weatherCode)}
                    </span>
                    <span className="flex items-center justify-end gap-1 text-sky-300">
                      <CloudRain className="h-3 w-3" />
                      {d.precipSum.toFixed(1)} mm
                    </span>
                    <span className="text-right font-medium text-slate-100">
                      {Math.round(d.tempMin)}°/{Math.round(d.tempMax)}°
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-3">
              <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Yerel Kurum & Açık Veri Kaynakları
              </h3>
              <div className="space-y-1.5">
                {portals.municipal.map((p) => (
                  <a
                    key={p.url}
                    href={p.url}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center justify-between rounded-lg border border-sky-500/30 bg-sky-500/10 px-2.5 py-1.5 text-[11px] text-sky-200 hover:bg-sky-500/20"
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
                    className="flex items-center justify-between rounded-lg bg-slate-950/70 px-2.5 py-1.5 text-[11px] text-slate-300 hover:bg-slate-800"
                  >
                    <span className="truncate pr-2">
                      <strong className="text-slate-200">{p.institution}</strong> • {p.label}
                    </span>
                    <ExternalLink className="h-3 w-3 shrink-0 text-slate-400" />
                  </a>
                ))}
              </div>
            </div>

            <p className="text-[10px] leading-relaxed text-slate-500">
              Veriler Open-Meteo (ECMWF/ICON), Copernicus CAMS ve Copernicus GloFAS açık API’leri
              üzerinden ticari olmayan amaçla çekilmektedir.
            </p>
          </>
        )}

        {/* Multi-Horizon Long Term Projection (1, 5, 10, 20, 50 Years) */}
        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <CalendarClock className="h-3.5 w-3.5 text-sky-400" />
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-200">
                Uzun Dönem Riski (1–50 Yıl)
              </h3>
            </div>
            <div className="inline-flex rounded-lg border border-slate-700/80 bg-slate-950 p-0.5 text-[10px]">
              <button
                type="button"
                onClick={() => setScenario('ssp245')}
                className={`rounded-md px-2 py-0.5 font-semibold transition ${
                  scenario === 'ssp245'
                    ? 'bg-sky-500 text-slate-950'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                SSP2-4.5
              </button>
              <button
                type="button"
                onClick={() => setScenario('ssp585')}
                className={`rounded-md px-2 py-0.5 font-semibold transition ${
                  scenario === 'ssp585'
                    ? 'bg-rose-500 text-slate-950'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                SSP5-8.5
              </button>
            </div>
          </div>

          {longTermLoading ? (
            <div className="mt-2.5 space-y-1.5">
              <div className="h-7 animate-pulse rounded-lg bg-slate-800/80" />
              <div className="h-24 animate-pulse rounded-lg bg-slate-800/80" />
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
                    companyProfile.isCustomized && tailored
                      ? tailored.adjustedCompositeScore[scenario]
                      : row.compositeScore[scenario];
                  const displayLevel =
                    companyProfile.isCustomized && tailored
                      ? tailored.adjustedCompositeLevel[scenario]
                      : row.compositeLevel[scenario];
                  return (
                    <button
                      key={row.horizonYears}
                      type="button"
                      onClick={() => setSelectedHorizon(row.horizonYears)}
                      className={`flex w-full items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-left text-[11px] transition ${
                        active
                          ? 'border-sky-500/60 bg-sky-500/10'
                          : 'border-slate-800/80 bg-slate-950/60 hover:border-slate-700'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-100">
                          {row.horizonYears} Yıl{' '}
                          <span className="text-[10px] font-normal text-slate-400">
                            ({row.targetYear})
                          </span>
                        </div>
                        <div className="truncate text-[10px] text-slate-400">
                          {warm !== null ? `+${warm.toFixed(1)}°C` : '-'}
                          {prec !== null ? ` • Yağış ${prec >= 0 ? '+' : ''}${prec.toFixed(0)}%` : ''}
                          {ws !== null ? ` • Su ${ws.toFixed(1)}/5` : ''}
                          {companyProfile.isCustomized && tailored
                            ? ` • Ham: ${tailored.rawCompositeScore[scenario]}`
                            : ''}
                        </div>
                      </div>
                      <span
                        className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${badgeClass(
                          displayLevel
                        )}`}
                      >
                        {displayLevel} ({displayScore})
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Selected horizon technical details */}
              {(() => {
                const row =
                  longTermProfile.horizons.find((h) => h.horizonYears === selectedHorizon) ??
                  longTermProfile.horizons[3];
                const tailored = companyAssessment?.horizons.find(
                  (h) => h.horizonYears === (row?.horizonYears ?? 20)
                );
                if (!row) return null;
                const coastal = tailored?.coastal[scenario];
                return (
                  <div className="space-y-1.5">
                    <div className="grid grid-cols-2 gap-1.5 rounded-lg border border-slate-800/80 bg-slate-950/75 p-2 text-[10px]">
                      <div>
                        <div className="text-slate-400">Deprem Aşılma ({row.horizonYears}y)</div>
                        <div className="font-semibold text-slate-100">
                          50y: %{row.seismicModerateProbPct} • 475y: %{row.seismicDesignProbPct}
                        </div>
                        <div className="text-[9px] text-slate-400">
                          PGA: {longTermProfile.seismic.pga475y ?? '-'}g
                          {longTermProfile.seismic.nearestFaultKm !== null
                            ? ` • Fay: ${longTermProfile.seismic.nearestFaultKm} km`
                            : ''}
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-400">Taşkın & Zemin ({row.horizonYears}y)</div>
                        <div className="font-semibold text-slate-100">
                          Taşkın: %{row.floodProbPct}
                          {row.floodDepthM > 0 ? ` (${row.floodDepthM} m)` : ' (İhmal)'}
                        </div>
                        <div className="text-[9px] text-slate-400">
                          Çökme:{' '}
                          {row.subsidenceCumulativeCm !== null
                            ? `${row.subsidenceCumulativeCm} cm toplam`
                            : 'Veri yok'}
                        </div>
                      </div>
                    </div>

                    {coastal?.applicable && (
                      <div className="rounded-lg border border-cyan-500/35 bg-cyan-500/10 px-2.5 py-2 text-[10px] text-cyan-100">
                        <div className="font-semibold">
                          Kıyı Taşkını & Deniz Yükselmesi (IPCC AR6 +{coastal.slrM} m)
                        </div>
                        <div className="mt-0.5 text-[9.5px] text-cyan-200/90">
                          {coastal.elevationM !== null ? `Kot: ${coastal.elevationM} m • ` : ''}
                          {coastal.label}
                          {coastal.score !== null ? ` • Skor: ${coastal.score}/100` : ''}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}

              {companyProfile.isCustomized && companyAssessment && companyAssessment.recommendations.length > 0 && (
                <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-2.5">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                    Tesisinize Özel Öncelikli Aksiyonlar ({companyAssessment.recommendations.length})
                  </div>
                  <ul className="mt-1.5 space-y-1.5 text-[10px] text-slate-200">
                    {companyAssessment.recommendations.slice(0, 3).map((rec) => (
                      <li key={rec.id} className="leading-snug">
                        <strong className="text-white">
                          [{rec.priority}] {rec.domain}:
                        </strong>{' '}
                        <span className="text-slate-300">{rec.action}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-1.5 text-[9px] text-emerald-200/80">
                    Tam kırılganlık analizi ve tüm öneriler PDF raporuna dahil edilir.
                  </div>
                </div>
              )}

              {/* Financial Impact Summary (EAL / PML / Uncertainty Band) */}
              {companyAssessment && (
                <div className="rounded-lg border border-amber-500/35 bg-amber-500/10 p-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-amber-300">
                      <Coins className="h-3.5 w-3.5" />
                      <span>TSRS S2 Finansal Etki (EAL / PML)</span>
                    </div>
                  </div>
                  {companyAssessment.financialImpact ? (
                    (() => {
                      const fin = companyAssessment.financialImpact;
                      const hRow =
                        fin.horizons.find((h) => h.horizonYears === selectedHorizon) ??
                        fin.horizons[3];
                      const c = fin.currency;
                      return (
                        <div className="mt-2 space-y-1.5 text-[10px]">
                          <div className="grid grid-cols-2 gap-1.5 rounded-lg bg-slate-950/70 p-2">
                            <div>
                              <div className="text-[9px] text-slate-400">
                                Yıllık Beklenen Kayıp (EAL)
                              </div>
                              <div className="font-bold text-white">
                                {formatMoney(fin.totalAnnualEalCurrent[scenario], c, true)} / yıl
                              </div>
                            </div>
                            <div>
                              <div className="text-[9px] text-slate-400">
                                {hRow.horizonYears}y Kümülatif (±%35)
                              </div>
                              <div className="font-bold text-amber-200">
                                {formatMoney(hRow.cumulativeLow[scenario], c, true)} –{' '}
                                {formatMoney(hRow.cumulativeHigh[scenario], c, true)}
                              </div>
                            </div>
                          </div>
                          <div className="flex flex-wrap justify-between gap-1 text-[9.5px] text-slate-300">
                            <span>
                              475y Deprem Şoku:{' '}
                              <strong className="text-white">
                                {formatMoney(fin.seismicPml475, c, true)}
                              </strong>
                            </span>
                            <span>
                              100y Taşkın Şoku:{' '}
                              <strong className="text-white">
                                {formatMoney(fin.floodPml100, c, true)}
                              </strong>
                            </span>
                          </div>
                          {fin.estimatedAnnualOpportunitySavings && (
                            <div className="text-[9.5px] text-emerald-300">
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
                    <div className="mt-1.5 flex items-center justify-between gap-2 text-[10px] text-slate-300">
                      <span>
                        Finansal Risk & Kayıp Hesabı (EAL / PML) için Varlık ve Ciro girin.
                      </span>
                      <button
                        type="button"
                        onClick={onOpenCompanyProfile}
                        className="shrink-0 rounded-md border border-amber-400/50 bg-amber-500/20 px-2 py-1 text-[9.5px] font-semibold text-amber-200 hover:bg-amber-500/30"
                      >
                        Finansal Veri Gir
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Climate Opportunities (TSRS S2 / TCFD) */}
              {companyAssessment && companyAssessment.opportunities.length > 0 && (
                <div className="rounded-lg border border-sky-500/30 bg-sky-500/10 p-2.5">
                  <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-sky-300">
                    <TrendingUp className="h-3.5 w-3.5" />
                    <span>İklim Fırsatları ({companyAssessment.opportunities.length} Eksen)</span>
                  </div>
                  <ul className="mt-1.5 space-y-1.5 text-[10px] text-slate-200">
                    {companyAssessment.opportunities.slice(0, 3).map((opp) => (
                      <li key={opp.id} className="leading-snug">
                        <strong className="text-white">
                          [{opp.category}] {opp.title}:
                        </strong>{' '}
                        <span className="text-slate-300">{opp.financialValueDriver}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-1.5 text-[9px] text-sky-200/80">
                    Tüm TSRS S2 fırsat analizi detayları PDF raporuna eklenir.
                  </div>
                </div>
              )}

              <p className="text-[9.5px] leading-relaxed text-slate-500">
                1–5 yıl olasılıksal tehlike + baz stres; 10–50 yıl WorldClim CMIP6 (EC-Earth3-Veg)
                ve WRI Aqueduct 4.0 senaryo projeksiyonlarını gösterir. Detay matrisi PDF rapora
                eklenir.
              </p>
            </div>
          ) : (
            <p className="mt-2 text-[11px] text-slate-400">
              Uzun dönem katmanları bu koordinat için hesaplanamadı.
            </p>
          )}
        </div>
      </div>
    </aside>
  );
}
