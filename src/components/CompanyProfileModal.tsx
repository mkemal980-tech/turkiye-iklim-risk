import { useEffect, useState } from 'react';
import { Building2, RotateCcw, ShieldCheck, X } from 'lucide-react';
import {
  ADAPTIVE_LABELS,
  BUILDING_ERA_LABELS,
  CARBON_INTENSITY_LABELS,
  DEFAULT_COMPANY_PROFILE,
  DEPENDENCY_LABELS,
  EXPORT_MARKET_LABELS,
  SECTOR_PROFILES,
  SITE_SETTING_LABELS,
} from '../lib/companyRiskAssessment';
import {
  AdaptiveCapacityLevel,
  BuildingEra,
  CompanyProfile,
  CurrencyCode,
  DependencyLevel,
  ExportMarketExposure,
  SectorId,
  SiteSetting,
} from '../types/risk';

interface CompanyProfileModalProps {
  open: boolean;
  profile: CompanyProfile;
  onSave: (next: CompanyProfile) => void;
  onClose: () => void;
}

const SECTOR_LIST = Object.values(SECTOR_PROFILES);

export function CompanyProfileModal({
  open,
  profile,
  onSave,
  onClose,
}: CompanyProfileModalProps) {
  const [draft, setDraft] = useState<CompanyProfile>(profile);

  useEffect(() => {
    if (open) {
      setDraft(profile);
    }
  }, [open, profile]);

  if (!open) return null;

  const handleSectorChange = (sectorId: SectorId) => {
    const def = SECTOR_PROFILES[sectorId];
    setDraft((prev) => ({
      ...prev,
      sector: sectorId,
      siteSetting: def.defaults.siteSetting,
      hasBasement: def.defaults.hasBasement,
      waterDependency: def.defaults.waterDependency,
      coolingDependency: def.defaults.coolingDependency,
      hasHazmat: def.defaults.hasHazmat,
      exportMarket: def.defaults.exportMarket,
      carbonIntensity: def.defaults.carbonIntensity,
    }));
  };

  const handleReset = () => {
    onSave({ ...DEFAULT_COMPANY_PROFILE, isCustomized: false });
    onClose();
  };

  const parseOptionalNumber = (raw: string): number | null => {
    const cleaned = raw.replace(/\s+/g, '').replace(',', '.');
    if (!cleaned) return null;
    const n = Number(cleaned);
    return Number.isFinite(n) && n > 0 ? Math.round(n) : null;
  };

  const handleApply = () => {
    const hasFinancials =
      (draft.assetValue ?? 0) > 0 ||
      (draft.annualRevenue ?? 0) > 0 ||
      (draft.annualEnergyWaterOpex ?? 0) > 0;

    const hasCustomDetails =
      hasFinancials ||
      (draft.annualEmissionsTonCo2 ?? 0) > 0 ||
      draft.renewableSharePct > 0 ||
      draft.sector !== 'genel' ||
      draft.companyName.trim().length > 0 ||
      draft.facilityName.trim().length > 0 ||
      draft.buildingEra !== DEFAULT_COMPANY_PROFILE.buildingEra ||
      draft.siteSetting !== DEFAULT_COMPANY_PROFILE.siteSetting ||
      draft.hasBasement !== DEFAULT_COMPANY_PROFILE.hasBasement ||
      draft.waterDependency !== DEFAULT_COMPANY_PROFILE.waterDependency ||
      draft.coolingDependency !== DEFAULT_COMPANY_PROFILE.coolingDependency ||
      draft.hasHazmat !== DEFAULT_COMPANY_PROFILE.hasHazmat ||
      draft.adaptiveCapacity !== DEFAULT_COMPANY_PROFILE.adaptiveCapacity ||
      draft.exportMarket !== DEFAULT_COMPANY_PROFILE.exportMarket ||
      draft.carbonIntensity !== DEFAULT_COMPANY_PROFILE.carbonIntensity;

    onSave({
      ...draft,
      companyName: draft.companyName.trim(),
      facilityName: draft.facilityName.trim(),
      isCustomized: hasCustomDetails,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#190a2d]/30 p-4 backdrop-blur-sm">
      <div className="map-panel flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#261242]/10 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#190a2d] text-white">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-[#190a2d]">
                Şirket & Tesis Risk Profili (ISO 14091 / TSRS S2)
              </h2>
              <p className="mt-0.5 text-[11px] text-[#5c6b8a]">
                Ham konum tehlikeleri, girdiğiniz tesis kırılganlığı ve uyum kapasitesiyle birlikte
                değerlendirilir.
              </p>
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
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4 text-xs">
          {/* Identity */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-[11px] font-semibold text-[#190a2d]">
                Şirket / Kurum Adı
              </label>
              <input
                type="text"
                value={draft.companyName}
                onChange={(e) => setDraft((p) => ({ ...p, companyName: e.target.value }))}
                placeholder="Ör. Ege Tekstil A.Ş. veya Sahil Resort"
                className="mt-1.5 w-full rounded-xl border border-[#261242]/15 bg-[#fcfbff] px-3 py-2 text-xs text-[#190a2d] placeholder-[#5c6b8a]/65 outline-none focus:border-[#18b495] focus:ring-2 focus:ring-[#18b495]/20"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#190a2d]">
                Tesis / Şube / Parsel Adı
              </label>
              <input
                type="text"
                value={draft.facilityName}
                onChange={(e) => setDraft((p) => ({ ...p, facilityName: e.target.value }))}
                placeholder="Ör. Çorlu Boyahane veya Kemer Ana Otel"
                className="mt-1.5 w-full rounded-xl border border-[#261242]/15 bg-[#fcfbff] px-3 py-2 text-xs text-[#190a2d] placeholder-[#5c6b8a]/65 outline-none focus:border-[#18b495] focus:ring-2 focus:ring-[#18b495]/20"
              />
            </div>
          </div>

          {/* Sector */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#190a2d]">
                1. Sektör / Tesis Tipi (Ağırlıkları ve Varsayılanları Belirler)
              </span>
              <span className="text-[10px] text-[#5c6b8a]">
                Alt kriterleri ayrıca özelleştirebilirsiniz
              </span>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              {SECTOR_LIST.map((sec) => {
                const active = draft.sector === sec.id;
                return (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => handleSectorChange(sec.id)}
                    className={`rounded-xl border p-2.5 text-left transition ${
                      active
                        ? 'border-[#18b495] bg-[#18b495]/10'
                        : 'border-[#261242]/10 bg-[#f8f7fc] hover:border-[#261242]/20'
                    }`}
                  >
                    <div className="font-semibold text-[#190a2d]">{sec.label}</div>
                    <div className="mt-0.5 text-[10px] leading-snug text-[#5c6b8a]">
                      {sec.shortDesc}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Physical & Operational Vulnerability */}
          <div className="space-y-3 rounded-2xl border border-[#261242]/10 bg-[#f8f7fc] p-4">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#12826b]">
              2. Fiziksel Maruziyet ve Kırılganlık Kriterleri
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-[11px] font-medium text-[#190a2d]">
                  Yapı Yönetmeliği / İnşa Dönemi
                </label>
                <select
                  value={draft.buildingEra}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, buildingEra: e.target.value as BuildingEra }))
                  }
                  className="mt-1 w-full rounded-xl border border-[#261242]/15 bg-white px-3 py-2 text-xs text-[#190a2d] outline-none focus:border-[#18b495]"
                >
                  {(Object.keys(BUILDING_ERA_LABELS) as BuildingEra[]).map((k) => (
                    <option key={k} value={k}>
                      {BUILDING_ERA_LABELS[k]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-[#190a2d]">
                  Mikro Konum (Kıyı / Dere / İç Kot)
                </label>
                <select
                  value={draft.siteSetting}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, siteSetting: e.target.value as SiteSetting }))
                  }
                  className="mt-1 w-full rounded-xl border border-[#261242]/15 bg-white px-3 py-2 text-xs text-[#190a2d] outline-none focus:border-[#18b495]"
                >
                  {(Object.keys(SITE_SETTING_LABELS) as SiteSetting[]).map((k) => (
                    <option key={k} value={k}>
                      {SITE_SETTING_LABELS[k]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-[#190a2d]">
                  Proses Suyu Bağımlılığı
                </label>
                <select
                  value={draft.waterDependency}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      waterDependency: e.target.value as DependencyLevel,
                    }))
                  }
                  className="mt-1 w-full rounded-xl border border-[#261242]/15 bg-white px-3 py-2 text-xs text-[#190a2d] outline-none focus:border-[#18b495]"
                >
                  {(Object.keys(DEPENDENCY_LABELS) as DependencyLevel[]).map((k) => (
                    <option key={k} value={k}>
                      {DEPENDENCY_LABELS[k]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-[#190a2d]">
                  Soğutma / Aşırı Sıcak Hassasiyeti
                </label>
                <select
                  value={draft.coolingDependency}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      coolingDependency: e.target.value as DependencyLevel,
                    }))
                  }
                  className="mt-1 w-full rounded-xl border border-[#261242]/15 bg-white px-3 py-2 text-xs text-[#190a2d] outline-none focus:border-[#18b495]"
                >
                  {(Object.keys(DEPENDENCY_LABELS) as DependencyLevel[]).map((k) => (
                    <option key={k} value={k}>
                      {DEPENDENCY_LABELS[k]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid gap-3 pt-1 sm:grid-cols-2">
              <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[#261242]/10 bg-white p-2.5">
                <input
                  type="checkbox"
                  checked={draft.hasBasement}
                  onChange={(e) => setDraft((p) => ({ ...p, hasBasement: e.target.checked }))}
                  className="mt-0.5 accent-[#18b495]"
                />
                <span>
                  <span className="block font-semibold text-[#190a2d]">
                    Bodrum Kat / Zemin Altı Ekipman Var
                  </span>
                  <span className="text-[10px] text-[#5c6b8a]">
                    Trafo, kazan dairesi, jeneratör veya stok bodrumdaysa sel hasarı artar.
                  </span>
                </span>
              </label>

              <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[#261242]/10 bg-white p-2.5">
                <input
                  type="checkbox"
                  checked={draft.hasHazmat}
                  onChange={(e) => setDraft((p) => ({ ...p, hasHazmat: e.target.checked }))}
                  className="mt-0.5 accent-rose-600"
                />
                <span>
                  <span className="block font-semibold text-[#190a2d]">
                    Kimyasal / Yakıt / Boya Depolama (NATECH)
                  </span>
                  <span className="text-[10px] text-[#5c6b8a]">
                    Afet anında ikincil sızıntı veya yangın riskini yükseltir.
                  </span>
                </span>
              </label>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-[#190a2d]">
                Mevcut İş Sürekliliği ve Teknik Uyum Kapasitesi
              </label>
              <select
                value={draft.adaptiveCapacity}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    adaptiveCapacity: e.target.value as AdaptiveCapacityLevel,
                  }))
                }
                className="mt-1 w-full rounded-xl border border-[#261242]/15 bg-white px-3 py-2 text-xs text-[#190a2d] outline-none focus:border-[#18b495]"
              >
                {(Object.keys(ADAPTIVE_LABELS) as AdaptiveCapacityLevel[]).map((k) => (
                  <option key={k} value={k}>
                    {ADAPTIVE_LABELS[k]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* IEA Transition & Carbon Profile */}
          <div className="space-y-3 rounded-2xl border border-[#190a2d]/12 bg-[#f4f2f8]/65 p-4">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#190a2d]">
              3. İklim Geçişi & Karbon Profili (IEA WEO STEPS / APS / NZE Analizi)
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-[11px] font-medium text-[#190a2d]">
                  Pazar & AB SKDM (CBAM) Maruziyeti
                </label>
                <select
                  value={draft.exportMarket}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      exportMarket: e.target.value as ExportMarketExposure,
                    }))
                  }
                  className="mt-1 w-full rounded-xl border border-[#261242]/15 bg-white px-3 py-2 text-xs text-[#190a2d] outline-none focus:border-[#18b495]"
                >
                  {(Object.keys(EXPORT_MARKET_LABELS) as ExportMarketExposure[]).map((k) => (
                    <option key={k} value={k}>
                      {EXPORT_MARKET_LABELS[k]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-[#190a2d]">
                  Enerji & Karbon Yoğunluğu
                </label>
                <select
                  value={draft.carbonIntensity}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      carbonIntensity: e.target.value as DependencyLevel,
                    }))
                  }
                  className="mt-1 w-full rounded-xl border border-[#261242]/15 bg-white px-3 py-2 text-xs text-[#190a2d] outline-none focus:border-[#18b495]"
                >
                  {(Object.keys(CARBON_INTENSITY_LABELS) as DependencyLevel[]).map((k) => (
                    <option key={k} value={k}>
                      {CARBON_INTENSITY_LABELS[k]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-[#190a2d]">
                  Mevcut Yenilenebilir Elektrik / GES Payı (%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step={1}
                  value={draft.renewableSharePct}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setDraft((p) => ({
                      ...p,
                      renewableSharePct: Number.isFinite(val)
                        ? Math.max(0, Math.min(100, Math.round(val)))
                        : 0,
                    }));
                  }}
                  placeholder="0"
                  className="mt-1 w-full rounded-xl border border-[#261242]/15 bg-white px-3 py-2 text-xs text-[#190a2d] outline-none focus:border-[#18b495]"
                />
                <span className="mt-0.5 block text-[9.5px] text-[#5c6b8a]">
                  Öz tüketim GES veya YEK-G Kapsam 2 indirimi
                </span>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-[#190a2d]">
                  Yıllık Kapsam 1+2 Emisyonu (tCO₂e / yıl)
                </label>
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={draft.annualEmissionsTonCo2 ?? ''}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      annualEmissionsTonCo2: parseOptionalNumber(e.target.value),
                    }))
                  }
                  placeholder="Opsiyonel (ISO 14064-1)"
                  className="mt-1 w-full rounded-xl border border-[#261242]/15 bg-white px-3 py-2 text-xs text-[#190a2d] placeholder-[#5c6b8a]/60 outline-none focus:border-[#18b495]"
                />
                <span className="mt-0.5 block text-[9.5px] text-[#5c6b8a]">
                  Boşsa finansal enerji bazından tahmin edilir
                </span>
              </div>
            </div>
          </div>

          {/* Financial Exposure (Optional TSRS S2) */}
          <div className="space-y-3 rounded-2xl border border-amber-200 bg-amber-50/50 p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-amber-900">
                4. Finansal Maruziyet Bilgileri (Opsiyonel — EAL / PML Hesabı)
              </span>
              <select
                value={draft.currency}
                onChange={(e) =>
                  setDraft((p) => ({ ...p, currency: e.target.value as CurrencyCode }))
                }
                aria-label="Para Birimi"
                className="rounded-lg border border-amber-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#190a2d] outline-none focus:border-[#18b495]"
              >
                <option value="TRY">TRY (₺)</option>
                <option value="EUR">EUR (€)</option>
                <option value="USD">USD ($)</option>
              </select>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="block text-[11px] font-medium text-[#190a2d]">
                  Toplam Varlık / TIV
                </label>
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={draft.assetValue ?? ''}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, assetValue: parseOptionalNumber(e.target.value) }))
                  }
                  placeholder="Ör. 100000000"
                  className="mt-1 w-full rounded-xl border border-[#261242]/15 bg-white px-3 py-2 text-xs text-[#190a2d] placeholder-[#5c6b8a]/60 outline-none focus:border-[#18b495]"
                />
                <span className="mt-0.5 block text-[9.5px] text-[#5c6b8a]">
                  Bina + makine + stok değeri
                </span>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-[#190a2d]">
                  Yıllık Ciro / Gelir
                </label>
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={draft.annualRevenue ?? ''}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, annualRevenue: parseOptionalNumber(e.target.value) }))
                  }
                  placeholder="Ör. 80000000"
                  className="mt-1 w-full rounded-xl border border-[#261242]/15 bg-white px-3 py-2 text-xs text-[#190a2d] placeholder-[#5c6b8a]/60 outline-none focus:border-[#18b495]"
                />
                <span className="mt-0.5 block text-[9.5px] text-[#5c6b8a]">
                  İş durması (BI) kaybı için
                </span>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-[#190a2d]">
                  Yıllık Enerji & Su Gideri
                </label>
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={draft.annualEnergyWaterOpex ?? ''}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      annualEnergyWaterOpex: parseOptionalNumber(e.target.value),
                    }))
                  }
                  placeholder="Opsiyonel"
                  className="mt-1 w-full rounded-xl border border-[#261242]/15 bg-white px-3 py-2 text-xs text-[#190a2d] placeholder-[#5c6b8a]/60 outline-none focus:border-[#18b495]"
                />
                <span className="mt-0.5 block text-[9.5px] text-[#5c6b8a]">
                  Boşsa sektör ortalaması alınır
                </span>
              </div>
            </div>

            <p className="text-[10px] leading-relaxed text-[#5c6b8a]">
              Finansal veriler yalnızca kendi tarayıcınızda hesaplama ve PDF raporu için kullanılır;
              sunucuya gönderilmez.
            </p>
          </div>

          <div className="rounded-xl border border-[#18b495]/30 bg-[#18b495]/8 p-3 text-[11px] leading-relaxed text-[#190a2d]">
            <strong>Şeffaflık Notu:</strong> Kurum profili konumunuzun{' '}
            <em>ham bilimsel tehlike</em> değerlerini (PGA g, +°C, m taşkın) değiştirmez; bu
            tehlikelerin tesisiniz üzerindeki sektörel ağırlığını, kırılganlık çarpanını ve kıyı
            rakım/SLR değerlendirmesini hesaplayarak hem <strong>Ham</strong> hem{' '}
            <strong>Kuruma Özel Risk</strong> skorlarını ayrı ayrı raporlar.
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#261242]/10 bg-[#fcfbff] px-5 py-3.5">
          <button
            type="button"
            onClick={handleReset}
            className="map-control inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium text-[#5c6b8a] hover:text-[#190a2d]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Genel Konuma Sıfırla</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[#261242]/15 px-3.5 py-2 text-xs font-medium text-[#5c6b8a] hover:bg-[#f4f2f8] hover:text-[#190a2d]"
            >
              İptal
            </button>
            <button
              type="button"
              onClick={handleApply}
              className="criora-primary-btn inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold"
            >
              <ShieldCheck className="h-4 w-4" />
              <span>Profili Uygula</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
