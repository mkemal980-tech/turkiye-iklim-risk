import { useEffect, useState } from 'react';
import { Building2, RotateCcw, ShieldCheck, X } from 'lucide-react';
import {
  ADAPTIVE_LABELS,
  BUILDING_ERA_LABELS,
  DEFAULT_COMPANY_PROFILE,
  DEPENDENCY_LABELS,
  SECTOR_PROFILES,
  SITE_SETTING_LABELS,
} from '../lib/companyRiskAssessment';
import {
  AdaptiveCapacityLevel,
  BuildingEra,
  CompanyProfile,
  CurrencyCode,
  DependencyLevel,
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
      draft.sector !== 'genel' ||
      draft.companyName.trim().length > 0 ||
      draft.facilityName.trim().length > 0 ||
      draft.buildingEra !== DEFAULT_COMPANY_PROFILE.buildingEra ||
      draft.siteSetting !== DEFAULT_COMPANY_PROFILE.siteSetting ||
      draft.hasBasement !== DEFAULT_COMPANY_PROFILE.hasBasement ||
      draft.waterDependency !== DEFAULT_COMPANY_PROFILE.waterDependency ||
      draft.coolingDependency !== DEFAULT_COMPANY_PROFILE.coolingDependency ||
      draft.hasHazmat !== DEFAULT_COMPANY_PROFILE.hasHazmat ||
      draft.adaptiveCapacity !== DEFAULT_COMPANY_PROFILE.adaptiveCapacity;

    onSave({
      ...draft,
      companyName: draft.companyName.trim(),
      facilityName: draft.facilityName.trim(),
      isCustomized: hasCustomDetails,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-700/80 bg-slate-950 shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-800 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-sky-500/40 bg-sky-500/15 text-sky-300">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white">
                Şirket & Tesis Risk Profili (ISO 14091 / TSRS S2)
              </h2>
              <p className="mt-0.5 text-[11px] text-slate-400">
                Ham konum tehlikeleri, girdiğiniz tesis kırılganlığı ve uyum kapasitesiyle birlikte
                değerlendirilir.
              </p>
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
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4 text-xs">
          {/* Identity */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-[11px] font-semibold text-slate-300">
                Şirket / Kurum Adı
              </label>
              <input
                type="text"
                value={draft.companyName}
                onChange={(e) => setDraft((p) => ({ ...p, companyName: e.target.value }))}
                placeholder="Ör. Ege Tekstil A.Ş. veya Sahil Resort"
                className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white placeholder-slate-500 outline-none focus:border-sky-500"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-300">
                Tesis / Şube / Parsel Adı
              </label>
              <input
                type="text"
                value={draft.facilityName}
                onChange={(e) => setDraft((p) => ({ ...p, facilityName: e.target.value }))}
                placeholder="Ör. Çorlu Boyahane veya Kemer Ana Otel"
                className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white placeholder-slate-500 outline-none focus:border-sky-500"
              />
            </div>
          </div>

          {/* Sector */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-sky-300">
                1. Sektör / Tesis Tipi (Ağırlıkları ve Varsayılanları Belirler)
              </span>
              <span className="text-[10px] text-slate-400">Alt kriterleri ayrıca özelleştirebilirsiniz</span>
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
                        ? 'border-sky-500 bg-sky-500/15'
                        : 'border-slate-800 bg-slate-900/60 hover:border-slate-700'
                    }`}
                  >
                    <div className="font-semibold text-slate-100">{sec.label}</div>
                    <div className="mt-0.5 text-[10px] leading-snug text-slate-400">
                      {sec.shortDesc}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Physical & Operational Vulnerability */}
          <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/50 p-4">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-300">
              2. Fiziksel Maruziyet ve Kırılganlık Kriterleri
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-[11px] font-medium text-slate-300">
                  Yapı Yönetmeliği / İnşa Dönemi
                </label>
                <select
                  value={draft.buildingEra}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, buildingEra: e.target.value as BuildingEra }))
                  }
                  className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white outline-none focus:border-sky-500"
                >
                  {(Object.keys(BUILDING_ERA_LABELS) as BuildingEra[]).map((k) => (
                    <option key={k} value={k}>
                      {BUILDING_ERA_LABELS[k]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-300">
                  Mikro Konum (Kıyı / Dere / İç Kot)
                </label>
                <select
                  value={draft.siteSetting}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, siteSetting: e.target.value as SiteSetting }))
                  }
                  className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white outline-none focus:border-sky-500"
                >
                  {(Object.keys(SITE_SETTING_LABELS) as SiteSetting[]).map((k) => (
                    <option key={k} value={k}>
                      {SITE_SETTING_LABELS[k]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-300">
                  Proses Suyu Bağımlılığı
                </label>
                <select
                  value={draft.waterDependency}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, waterDependency: e.target.value as DependencyLevel }))
                  }
                  className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white outline-none focus:border-sky-500"
                >
                  {(Object.keys(DEPENDENCY_LABELS) as DependencyLevel[]).map((k) => (
                    <option key={k} value={k}>
                      {DEPENDENCY_LABELS[k]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-300">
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
                  className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white outline-none focus:border-sky-500"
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
              <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-800 bg-slate-950/70 p-2.5">
                <input
                  type="checkbox"
                  checked={draft.hasBasement}
                  onChange={(e) => setDraft((p) => ({ ...p, hasBasement: e.target.checked }))}
                  className="mt-0.5 accent-sky-500"
                />
                <span>
                  <span className="block font-semibold text-slate-200">
                    Bodrum Kat / Zemin Altı Ekipman Var
                  </span>
                  <span className="text-[10px] text-slate-400">
                    Trafo, kazan dairesi, jeneratör veya stok bodrumdaysa sel hasarı artar.
                  </span>
                </span>
              </label>

              <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-800 bg-slate-950/70 p-2.5">
                <input
                  type="checkbox"
                  checked={draft.hasHazmat}
                  onChange={(e) => setDraft((p) => ({ ...p, hasHazmat: e.target.checked }))}
                  className="mt-0.5 accent-rose-500"
                />
                <span>
                  <span className="block font-semibold text-slate-200">
                    Kimyasal / Yakıt / Boya Depolama (NATECH)
                  </span>
                  <span className="text-[10px] text-slate-400">
                    Afet anında ikincil sızıntı veya yangın riskini yükseltir.
                  </span>
                </span>
              </label>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-300">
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
                className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white outline-none focus:border-sky-500"
              >
                {(Object.keys(ADAPTIVE_LABELS) as AdaptiveCapacityLevel[]).map((k) => (
                  <option key={k} value={k}>
                    {ADAPTIVE_LABELS[k]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Financial Exposure (Optional TSRS S2) */}
          <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/50 p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-amber-300">
                3. Finansal Maruziyet Bilgileri (Opsiyonel — EAL / PML Hesabı)
              </span>
              <select
                value={draft.currency}
                onChange={(e) =>
                  setDraft((p) => ({ ...p, currency: e.target.value as CurrencyCode }))
                }
                aria-label="Para Birimi"
                className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-[11px] font-semibold text-white outline-none focus:border-sky-500"
              >
                <option value="TRY">TRY (₺)</option>
                <option value="EUR">EUR (€)</option>
                <option value="USD">USD ($)</option>
              </select>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="block text-[11px] font-medium text-slate-300">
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
                  className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white placeholder-slate-500 outline-none focus:border-sky-500"
                />
                <span className="mt-0.5 block text-[9.5px] text-slate-500">
                  Bina + makine + stok değeri
                </span>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-300">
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
                  className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white placeholder-slate-500 outline-none focus:border-sky-500"
                />
                <span className="mt-0.5 block text-[9.5px] text-slate-500">
                  İş durması (BI) kaybı için
                </span>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-300">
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
                  className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white placeholder-slate-500 outline-none focus:border-sky-500"
                />
                <span className="mt-0.5 block text-[9.5px] text-slate-500">
                  Boşsa sektör ortalaması alınır
                </span>
              </div>
            </div>

            <p className="text-[10px] leading-relaxed text-slate-400">
              Finansal veriler yalnızca kendi tarayıcınızda hesaplama ve PDF raporu için kullanılır;
              sunucuya gönderilmez.
            </p>
          </div>

          <div className="rounded-xl border border-sky-500/30 bg-sky-500/10 p-3 text-[11px] leading-relaxed text-sky-200">
            <strong className="text-white">Şeffaflık Notu:</strong> Kurum profili konumunuzun{' '}
            <em>ham bilimsel tehlike</em> değerlerini (PGA g, +°C, m taşkın) değiştirmez; bu
            tehlikelerin tesisiniz üzerindeki sektörel ağırlığını, kırılganlık çarpanını ve kıyı
            rakım/SLR değerlendirmesini hesaplayarak hem <strong>Ham</strong> hem{' '}
            <strong>Kuruma Özel Risk</strong> skorlarını ayrı ayrı raporlar.
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 bg-slate-950 px-5 py-3.5">
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-300 hover:border-slate-600 hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Genel Konuma Sıfırla</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800"
            >
              İptal
            </button>
            <button
              type="button"
              onClick={handleApply}
              className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-sky-400"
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
