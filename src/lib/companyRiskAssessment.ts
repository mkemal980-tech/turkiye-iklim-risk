import {
  AdaptiveCapacityLevel,
  BuildingEra,
  ClimateOpportunity,
  ClimateScenarioId,
  CoastalFloodEvaluation,
  CompanyProfile,
  CompanyRiskAssessment,
  CurrencyCode,
  DependencyLevel,
  FinancialHorizonRow,
  FinancialRiskSummary,
  LongTermRiskProfile,
  RiskLevel,
  SectorId,
  SectorWeights,
  SiteSetting,
  TailoredHorizonRow,
  TailoredRecommendation,
} from '../types/risk';

const STORAGE_KEY = 'turkiye_iklim_company_profile_v1';

export interface SectorDefinition {
  id: SectorId;
  label: string;
  shortDesc: string;
  weights: SectorWeights;
  defaults: Pick<
    CompanyProfile,
    'siteSetting' | 'hasBasement' | 'waterDependency' | 'coolingDependency' | 'hasHazmat'
  >;
}

export const SECTOR_PROFILES: Record<SectorId, SectorDefinition> = {
  genel: {
    id: 'genel',
    label: 'Genel Konum (Dengeli)',
    shortDesc: 'Tüm fiziksel tehlikeleri dengeli ağırlıklarla (ham tehlike) değerlendirir.',
    weights: { seismic: 0.25, flood: 0.2, climate: 0.25, water: 0.2, subsidence: 0.1 },
    defaults: {
      siteSetting: 'ic_yuksek',
      hasBasement: false,
      waterDependency: 'orta',
      coolingDependency: 'orta',
      hasHazmat: false,
    },
  },
  turizm_otel: {
    id: 'turizm_otel',
    label: 'Kıyı Oteli / Turizm Tesisi',
    shortDesc: 'Kıyı taşkını, deniz seviyesi yükselmesi, sıcak dalgası ve yaz su/soğutma yükü odaklı.',
    weights: { seismic: 0.22, flood: 0.24, climate: 0.3, water: 0.18, subsidence: 0.06 },
    defaults: {
      siteSetting: 'kiyi_seridi',
      hasBasement: false,
      waterDependency: 'orta',
      coolingDependency: 'yuksek',
      hasHazmat: false,
    },
  },
  tekstil_boyahane: {
    id: 'tekstil_boyahane',
    label: 'Tekstil / Boyahane & Terbiye',
    shortDesc: 'Proses suyu bağımlılığı, havza kısıtı, fabrika taşkını ve NATECH kimyasal riski odaklı.',
    weights: { seismic: 0.18, flood: 0.24, climate: 0.14, water: 0.34, subsidence: 0.1 },
    defaults: {
      siteSetting: 'dere_ova',
      hasBasement: false,
      waterDependency: 'yuksek',
      coolingDependency: 'orta',
      hasHazmat: true,
    },
  },
  sanayi_osb: {
    id: 'sanayi_osb',
    label: 'Sanayi Üretim / OSB Tesisi',
    shortDesc: 'Makine/altyapı sismik dayanımı, OSB taşkını, kimyasal güvenlik ve zemin çökmesi.',
    weights: { seismic: 0.28, flood: 0.24, climate: 0.16, water: 0.18, subsidence: 0.14 },
    defaults: {
      siteSetting: 'dere_ova',
      hasBasement: false,
      waterDependency: 'orta',
      coolingDependency: 'orta',
      hasHazmat: true,
    },
  },
  gida_tarim: {
    id: 'gida_tarim',
    label: 'Tarım, Soğuk Zincir & Gıda',
    shortDesc: 'Kuraklık, sulama/proses suyu stresi ve aşırı sıcaklara bağlı verim/soğutma riski.',
    weights: { seismic: 0.1, flood: 0.18, climate: 0.34, water: 0.32, subsidence: 0.06 },
    defaults: {
      siteSetting: 'dere_ova',
      hasBasement: false,
      waterDependency: 'yuksek',
      coolingDependency: 'yuksek',
      hasHazmat: false,
    },
  },
  lojistik_depo: {
    id: 'lojistik_depo',
    label: 'Lojistik Merkezi / Antrepo',
    shortDesc: 'Zemin seviyesi sel/stok hasarı, sismik raf devrilmesi ve zemin oturması odaklı.',
    weights: { seismic: 0.24, flood: 0.32, climate: 0.2, water: 0.08, subsidence: 0.16 },
    defaults: {
      siteSetting: 'dere_ova',
      hasBasement: false,
      waterDependency: 'dusuk',
      coolingDependency: 'orta',
      hasHazmat: false,
    },
  },
  enerji_altyapi: {
    id: 'enerji_altyapi',
    label: 'Enerji / Veri Merkezi & Altyapı',
    shortDesc: 'Aşırı sıcakta verim/soğutma kaybı, sismik şebeke dayanımı ve su soğutma stresi.',
    weights: { seismic: 0.24, flood: 0.22, climate: 0.26, water: 0.18, subsidence: 0.1 },
    defaults: {
      siteSetting: 'ic_yuksek',
      hasBasement: false,
      waterDependency: 'orta',
      coolingDependency: 'yuksek',
      hasHazmat: false,
    },
  },
  ticari_konut: {
    id: 'ticari_konut',
    label: 'Ticari Bina / Ofis & Konut',
    shortDesc: 'Can güvenliği (deprem), bodrum/otopark su basması ve kentsel ısı adası odaklı.',
    weights: { seismic: 0.32, flood: 0.22, climate: 0.22, water: 0.14, subsidence: 0.1 },
    defaults: {
      siteSetting: 'ic_yuksek',
      hasBasement: true,
      waterDependency: 'dusuk',
      coolingDependency: 'orta',
      hasHazmat: false,
    },
  },
};

export const BUILDING_ERA_LABELS: Record<BuildingEra, string> = {
  '2018_sonrasi': '2018 sonrası (TBDY 2018)',
  '2000_2018': '2000–2018 arası (2007 yönetmeliği)',
  '1999_oncesi': '1999 ve öncesi',
  bilinmiyor: 'Bilinmiyor / Doğrulanmadı',
};

export const SITE_SETTING_LABELS: Record<SiteSetting, string> = {
  kiyi_seridi: 'Kıyı şeridi / Denize < 500 m',
  dere_ova: 'Dere yatağı / Ova / Çukur zemin',
  ic_yuksek: 'İç kesim / Normal veya yüksek kot',
};

export const DEPENDENCY_LABELS: Record<DependencyLevel, string> = {
  dusuk: 'Düşük',
  orta: 'Orta',
  yuksek: 'Yüksek',
};

export const ADAPTIVE_LABELS: Record<AdaptiveCapacityLevel, string> = {
  guclu: 'Güçlü (BCP, sigorta, teknik önlem var)',
  kismi: 'Kısmi (Temel önlem / sigorta)',
  yok: 'Yok veya Yetersiz',
};

export const DEFAULT_COMPANY_PROFILE: CompanyProfile = {
  isCustomized: false,
  companyName: '',
  facilityName: '',
  sector: 'genel',
  buildingEra: '2000_2018',
  siteSetting: 'ic_yuksek',
  hasBasement: false,
  waterDependency: 'orta',
  coolingDependency: 'orta',
  hasHazmat: false,
  adaptiveCapacity: 'kismi',
  currency: 'TRY',
  assetValue: null,
  annualRevenue: null,
  annualEnergyWaterOpex: null,
};

export function loadCompanyProfile(): CompanyProfile {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return { ...DEFAULT_COMPANY_PROFILE };
    }
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_COMPANY_PROFILE };
    const parsed = JSON.parse(raw) as Partial<CompanyProfile>;
    if (!parsed || typeof parsed !== 'object' || !SECTOR_PROFILES[parsed.sector as SectorId]) {
      return { ...DEFAULT_COMPANY_PROFILE };
    }
    return { ...DEFAULT_COMPANY_PROFILE, ...parsed };
  } catch {
    return { ...DEFAULT_COMPANY_PROFILE };
  }
}

export function saveCompanyProfile(profile: CompanyProfile): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
    }
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function scoreToLevel(score: number): RiskLevel {
  if (score >= 75) return 'Çok Yüksek';
  if (score >= 50) return 'Yüksek';
  if (score >= 25) return 'Orta';
  return 'Düşük';
}

// IPCC AR6 WGI Mediterranean Regional Sea-Level Rise median projections (meters vs 1995-2014)
const SLR_ANCHORS: Record<ClimateScenarioId, Array<[number, number]>> = {
  ssp245: [
    [2025, 0.08],
    [2030, 0.1],
    [2050, 0.21],
    [2070, 0.34],
    [2080, 0.42],
  ],
  ssp585: [
    [2025, 0.08],
    [2030, 0.11],
    [2050, 0.25],
    [2070, 0.45],
    [2080, 0.58],
  ],
};

function interpolateSlrMeters(targetYear: number, scenario: ClimateScenarioId): number {
  const anchors = SLR_ANCHORS[scenario];
  if (targetYear <= anchors[0][0]) return anchors[0][1];
  if (targetYear >= anchors[anchors.length - 1][0]) {
    const [x0, y0] = anchors[anchors.length - 2];
    const [x1, y1] = anchors[anchors.length - 1];
    return Number((y1 + ((targetYear - x1) / (x1 - x0)) * (y1 - y0)).toFixed(2));
  }
  for (let i = 0; i < anchors.length - 1; i += 1) {
    const [x0, y0] = anchors[i];
    const [x1, y1] = anchors[i + 1];
    if (targetYear >= x0 && targetYear <= x1) {
      return Number((y0 + ((targetYear - x0) / (x1 - x0)) * (y1 - y0)).toFixed(2));
    }
  }
  return anchors[0][1];
}

export function computeCoastalFloodHazard(
  siteSetting: SiteSetting,
  elevationM: number | null,
  targetYear: number,
  scenario: ClimateScenarioId
): CoastalFloodEvaluation {
  if (siteSetting !== 'kiyi_seridi') {
    return {
      applicable: false,
      status: 'not-coastal',
      elevationM,
      slrM: 0,
      score: null,
      label: 'Kıyı şeridi dışı konum',
    };
  }

  const slrM = interpolateSlrMeters(targetYear, scenario);
  if (elevationM === null || Number.isNaN(elevationM)) {
    return {
      applicable: true,
      status: 'unknown-elevation',
      elevationM: null,
      slrM,
      score: null,
      label: 'Rakım bekleniyor — saha kot ölçümü gerekli',
    };
  }

  const elev = Math.max(0, elevationM);
  let score: number;
  let label: string;

  if (elev <= 1.5) {
    score = clamp(Math.round(72 + slrM * 45), 0, 100);
    label = 'Çok Yüksek (Deniz seviyesi / kıyı taşkın kotu ≤1.5 m)';
  } else if (elev <= 3.0) {
    score = clamp(Math.round(52 + slrM * 42), 0, 100);
    label = 'Yüksek (Fırtına kabarması + SLR zonu ≤3 m)';
  } else if (elev <= 6.0) {
    score = clamp(Math.round(28 + slrM * 32), 0, 100);
    label = 'Orta (Ekstrem kıyı fırtınası maruziyeti 3–6 m)';
  } else if (elev <= 10.0) {
    score = clamp(Math.round(12 + slrM * 18), 0, 100);
    label = 'Düşük (6–10 m kıyı kotu)';
  } else {
    score = 5;
    label = 'İhmal Edilebilir (Yüksek kıyı kotu / falez >10 m)';
  }

  return {
    applicable: true,
    status: 'ok',
    elevationM: Number(elev.toFixed(1)),
    slrM,
    score,
    label,
  };
}

function computeMultipliers(profile: CompanyProfile) {
  if (!profile.isCustomized && profile.sector === 'genel') {
    return {
      seismic: 1,
      flood: 1,
      climate: 1,
      water: 1,
      subsidence: 1,
      adaptive: 1,
    };
  }

  const eraSeismicMap: Record<BuildingEra, number> = {
    '2018_sonrasi': 0.85,
    '2000_2018': 1.0,
    '1999_oncesi': 1.32,
    bilinmiyor: 1.12,
  };
  const eraSubsMap: Record<BuildingEra, number> = {
    '2018_sonrasi': 1.0,
    '2000_2018': 1.0,
    '1999_oncesi': 1.18,
    bilinmiyor: 1.08,
  };
  const siteFloodMap: Record<SiteSetting, number> = {
    kiyi_seridi: 1.08,
    dere_ova: 1.15,
    ic_yuksek: 1.0,
  };
  const depClimateMap: Record<DependencyLevel, number> = {
    dusuk: 0.88,
    orta: 1.0,
    yuksek: 1.22,
  };
  const depWaterMap: Record<DependencyLevel, number> = {
    dusuk: 0.82,
    orta: 1.0,
    yuksek: 1.28,
  };
  const adaptMap: Record<AdaptiveCapacityLevel, number> = {
    guclu: 0.84,
    kismi: 1.0,
    yok: 1.14,
  };

  return {
    seismic: Number((eraSeismicMap[profile.buildingEra] + (profile.hasHazmat ? 0.1 : 0)).toFixed(2)),
    flood: Number(
      (
        siteFloodMap[profile.siteSetting] +
        (profile.hasBasement ? 0.15 : 0) +
        (profile.hasHazmat ? 0.1 : 0)
      ).toFixed(2)
    ),
    climate: depClimateMap[profile.coolingDependency],
    water: Number((depWaterMap[profile.waterDependency] + (profile.hasHazmat ? 0.06 : 0)).toFixed(2)),
    subsidence: Number((eraSubsMap[profile.buildingEra] + (profile.hasBasement ? 0.1 : 0)).toFixed(2)),
    adaptive: adaptMap[profile.adaptiveCapacity],
  };
}

function findDominantHazard(scores: {
  seismic: number;
  flood: number;
  climate: number;
  water: number;
  subsidence: number;
}): string {
  const entries: Array<[string, number]> = [
    ['Deprem & Fay', scores.seismic],
    ['Sel & Kıyı Taşkını', scores.flood],
    ['Aşırı Sıcak & İklim', scores.climate],
    ['Su Stresi & Kuraklık', scores.water],
    ['Zemin Çökmesi', scores.subsidence],
  ];
  entries.sort((a, b) => b[1] - a[1]);
  return entries[0][0];
}

function buildTailoredRecommendations(
  locationProfile: LongTermRiskProfile,
  profile: CompanyProfile,
  horizons: TailoredHorizonRow[],
  elevationM: number | null
): TailoredRecommendation[] {
  const recs: TailoredRecommendation[] = [];
  const h20 = horizons.find((h) => h.horizonYears === 20) ?? horizons[horizons.length - 1];
  const h50 = horizons[horizons.length - 1];
  const pga475 = locationProfile.seismic.pga475y ?? 0;
  const faultKm = locationProfile.seismic.nearestFaultKm;
  const maxWs585 = Math.max(
    locationProfile.waterBasin.baselineScore ?? 0,
    h20?.adjustedHazards.water.ssp585 ?? 0
  );
  const coastal20 = h20?.coastal.ssp585;
  const coastal50 = h50?.coastal.ssp585;

  // 1. NATECH Chemical Risk
  if (
    profile.hasHazmat &&
    (pga475 >= 0.25 || (h20 && h20.adjustedHazards.flood >= 45) || (faultKm !== null && faultKm <= 15))
  ) {
    recs.push({
      id: 'natech_containment',
      priority: 'Kritik',
      domain: 'NATECH & Kimyasal Güvenlik',
      impact:
        'Deprem veya taşkın anında kimyasal/boya/yakıt tanklarında sızıntı, ikincil yangın ve çevre mevzuatı ihlali riski bulunmaktadır.',
      action:
        'Tanklar için ikincil sızdırmazlık havuzları (bunding), sismik kesme vanaları ve taşkın üstü kot sabitlemesi uygulayın.',
    });
  }

  // 2. Seismic Structure (Pre-2018 or high PGA / close fault)
  if (
    (profile.buildingEra === '1999_oncesi' || profile.buildingEra === 'bilinmiyor') &&
    (pga475 >= 0.2 || (faultKm !== null && faultKm <= 20))
  ) {
    recs.push({
      id: 'seismic_tbdy2018',
      priority: pga475 >= 0.35 || profile.buildingEra === '1999_oncesi' ? 'Kritik' : 'Yüksek',
      domain: 'Yapısal Deprem Dayanımı',
      impact: `ESHM20 475y yer ivmesi ${pga475.toFixed(2)}g${
        faultKm !== null ? `, en yakın diri fay ${faultKm} km` : ''
      }. 2018 öncesi veya doğrulanmamış yapılarda ağır yapısal hasar ve uzun duruş olasılığı yüksektir.`,
      action:
        'TBDY 2018 kapsamında performans analizi yaptırın; üretim makineleri, raflar ve doğalgaz/elektrik hatlarını sismik ankrajla sabitleyin.',
    });
  } else if (pga475 >= 0.3) {
    recs.push({
      id: 'seismic_nonstructural',
      priority: 'Yüksek',
      domain: 'Ekipman & İş Sürekliliği (Deprem)',
      impact: `Yüksek sismik tehlike bölgesinde (${pga475.toFixed(2)}g) bina ayakta kalsa bile yapısal olmayan ekipman/boru/pano hasarı duruşa yol açabilir.`,
      action:
        'Kritik sunucu, pano, soğutma grubu ve proses hatlarına sismik izolatör/esnek bağlantı ve otomatik gaz kesme sistemi kurun.',
    });
  }

  // 3. Coastal Flood / Sea-Level Rise (Beachfront hotels & coastal sites)
  if (
    coastal50?.applicable &&
    coastal50.status === 'ok' &&
    coastal50.score !== null &&
    coastal50.score >= 45
  ) {
    recs.push({
      id: 'coastal_slr_protection',
      priority: (coastal20?.score ?? 0) >= 65 ? 'Kritik' : 'Yüksek',
      domain: 'Kıyı Taşkını & Deniz Seviyesi Yükselmesi',
      impact: `Kıyı kotu yaklaşık ${coastal50.elevationM} m; IPCC AR6 Akdeniz projeksiyonuna göre 20–50 yılda +${coastal20?.slrM}–${coastal50.slrM} m deniz yükselmesi + fırtına kabarması kıyı alanı, altyapı ve zemin kotunu etkileyebilir.`,
      action:
        'Trafo, jeneratör ve pompa istasyonlarını yüksek kota alın; kıyı tahkimatı, tuzlu su geri tepme klapeleri ve drenaj kapasitesini artırın.',
    });
  } else if (coastal50?.applicable && coastal50.status === 'unknown-elevation') {
    recs.push({
      id: 'coastal_elev_survey',
      priority: 'Orta',
      domain: 'Kıyı Kot Doğrulaması',
      impact:
        'Kıyı şeridi konumu seçildi ancak parsel bazlı kot verisi doğrulanamadı; uydu DEM verisi mikro kıyı detayını kaçırabilir.',
      action:
        'Saha içi LİDAR/harita mühendisliği kot ölçümü ile zemin ve kritik altyapı kotunun deniz seviyesinden +3 m üzerinde olduğunu teyit edin.',
    });
  }

  // 4. Riverine / Pluvial / Basement Flood
  const riverDepthMax = Math.max(
    locationProfile.flood.depth10y,
    locationProfile.flood.depth20y,
    locationProfile.flood.depth50y,
    locationProfile.flood.depth100y
  );
  if (riverDepthMax >= 0.05 || (profile.hasBasement && (profile.siteSetting !== 'ic_yuksek' || h20.adjustedHazards.flood >= 30))) {
    recs.push({
      id: 'fluvial_basement_flood',
      priority: riverDepthMax >= 0.5 || (profile.hasBasement && riverDepthMax >= 0.05) ? 'Kritik' : 'Yüksek',
      domain: 'Taşkın & Zemin Altı Koruma',
      impact:
        riverDepthMax >= 0.05
          ? `EC JRC modeline göre taşkın derinliği ${riverDepthMax.toFixed(2)} m seviyesine ulaşabilir${
              profile.hasBasement ? '; bodrum kattaki tesisat/stok ciddi su hasarı altındadır' : ''
            }.`
          : 'Bodrum kat ve ova/dere konumu nedeniyle ani sağanaklarda (pluvial) iç drenaj taşması ve elektrik odası hasarı oluşabilir.',
      action:
        'Girişlere modüler sel bariyeri, kanalizasyona çekvalf (geri tepme önleyici), yedek dalgıç pompa ve bodrumdaki elektrik panolarının üst kata taşınmasını planlayın.',
    });
  }

  // 5. Water Stress (Textile, Food/Agri, Water-Intensive Industry)
  const rawWs585_20 = h20 ? (locationProfile.horizons.find((h) => h.horizonYears === 20)?.waterStressScore.ssp585 ?? 0) : 0;
  if (
    (profile.waterDependency === 'yuksek' && (locationProfile.waterBasin.baselineScore ?? 0) >= 2.5) ||
    rawWs585_20 >= 3 ||
    maxWs585 >= 55
  ) {
    recs.push({
      id: 'water_recovery_circular',
      priority: profile.waterDependency === 'yuksek' ? 'Kritik' : 'Yüksek',
      domain: 'Su Güvenliği & Kuraklık Yönetimi',
      impact:
        'WRI Aqueduct havza projeksiyonları yüksek/aşırı su stresine işaret etmektedir; kurak dönemlerde OSB/belediye su tahsis kısıtları üretimi veya tesis işletmesini aksatabilir.',
      action:
        profile.sector === 'tekstil_boyahane'
          ? 'Atıksu ileri arıtma + RO (ters osmoz) geri kazanımı ile proses suyunun en az %40–60’ını kapalı çevrime alın; düşük su tüketimli boyama makinelerine geçin.'
          : 'Gri su ve yağmur suyu hasadı, soğutma kulesi çevrim optimizasyonu ve alternatif acil su depolama kapasitesi kurun.',
    });
  }

  // 6. Extreme Heat & Cooling (Hotels, Food, Data/Energy, Outdoor/Factory)
  const warm20_585 = h20 ? (locationProfile.horizons.find((h) => h.horizonYears === 20)?.warmingC.ssp585 ?? 0) : 0;
  if (
    warm20_585 >= 2.0 &&
    (profile.coolingDependency === 'yuksek' || profile.sector === 'turizm_otel' || profile.sector === 'gida_tarim')
  ) {
    recs.push({
      id: 'heat_cooling_resilience',
      priority: warm20_585 >= 3.0 && profile.coolingDependency === 'yuksek' ? 'Yüksek' : 'Orta',
      domain: 'Aşırı Sıcak & Enerji Pik Yükü',
      impact: `20 yıllık projeksiyonda yaz maksimum sıcaklık artışı +${warm20_585.toFixed(1)} °C’ye ulaşmaktadır. Soğutma enerji pik yükü, kondenser verim düşüşü ve iş sağlığı sıcak stresi artacaktır.`,
      action:
        'Yüksek ortam sıcaklığına (≥45 °C) dayanıklı chiller/VRF sistemleri, çatı güneş kırıcı/serin çatı kaplaması ve güneş enerjisi (GES) ile pik soğutma yükünü dengeleyin.',
    });
  }

  // 7. Subsidence
  if ((locationProfile.subsidenceAnnualCm ?? 0) >= 0.5) {
    recs.push({
      id: 'subsidence_monitoring',
      priority: (locationProfile.subsidenceAnnualCm ?? 0) >= 1.5 ? 'Yüksek' : 'Orta',
      domain: 'Zemin Çökmesi & Altyapı Bütünlüğü',
      impact: `Yıllık ~${locationProfile.subsidenceAnnualCm} cm zemin çökmesi 20–50 yılda boru hatları, vinç yolları ve temel oturmalarında diferansiyel gerilme yaratabilir.`,
      action:
        'Bina oturma röperleri ve esnek altyapı boru bağlantıları kurarak yıllık jeodezik izleme başlatın.',
    });
  }

  // 8. Governance / Insurance if adaptive capacity is weak
  if (profile.adaptiveCapacity === 'yok') {
    recs.push({
      id: 'bcp_insurance_upgrade',
      priority: 'Yüksek',
      domain: 'İş Sürekliliği & TSRS S2 Yönetişimi',
      impact:
        'Tanımlı İş Sürekliliği Planı (BCP) veya parametrik/iş durması teminatlı sigorta eksikliği, afet sonrası finansal toparlanma süresini uzatır.',
      action:
        'ISO 22301 uyumlu Acil Durum & İş Sürekliliği Planı hazırlayın, DASK üstü ihtiyari deprem/sel/kâr kaybı teminatlarını güncelleyin ve 48 saatlik yedek jeneratör/su stoku oluşturun.',
    });
  }

  if (recs.length === 0) {
    recs.push({
      id: 'baseline_monitoring',
      priority: 'Orta',
      domain: 'TSRS S2 Periyodik İzleme',
      impact: `Bu koordinatta (rakım: ${elevationM !== null ? `${Math.round(elevationM)} m` : 'bilinmiyor'}) ham tehlike göstergeleri kontrol edilebilir düzeydedir.`,
      action:
        'Yıllık MGM aşırı hava olayları ve havza su durumu verilerini güncel tutarak TSRS S2 / ISO 14091 fiziksel risk envanterinizi yılda bir güncelleyin.',
    });
  }

  const order: Record<TailoredRecommendation['priority'], number> = {
    Kritik: 0,
    Yüksek: 1,
    Orta: 2,
  };
  return recs.sort((a, b) => order[a.priority] - order[b.priority]);
}

const BENCHMARK_OPEX_SHARE: Record<SectorId, number> = {
  genel: 0.035,
  turizm_otel: 0.07,
  tekstil_boyahane: 0.06,
  sanayi_osb: 0.05,
  gida_tarim: 0.05,
  lojistik_depo: 0.03,
  enerji_altyapi: 0.06,
  ticari_konut: 0.035,
};

function interpolateCurve(x: number, points: Array<[number, number]>): number {
  if (x <= points[0][0]) return points[0][1];
  if (x >= points[points.length - 1][0]) return points[points.length - 1][1];
  for (let i = 0; i < points.length - 1; i += 1) {
    const [x0, y0] = points[i];
    const [x1, y1] = points[i + 1];
    if (x >= x0 && x <= x1) {
      return y0 + ((x - x0) / (x1 - x0)) * (y1 - y0);
    }
  }
  return points[points.length - 1][1];
}

// EC JRC Huizinga et al. (2017) global flood depth-damage function (commercial/industrial blended)
const HUIZINGA_DEPTH_DAMAGE: Array<[number, number]> = [
  [0, 0],
  [0.5, 0.22],
  [1.0, 0.36],
  [2.0, 0.56],
  [3.0, 0.72],
  [4.0, 0.84],
  [6.0, 0.95],
];

function computeSeismicMdr(pga: number, era: BuildingEra): number {
  if (pga < 0.05) return 0;
  const eraFactor: Record<BuildingEra, number> = {
    '2018_sonrasi': 0.6,
    '2000_2018': 0.9,
    '1999_oncesi': 1.45,
    bilinmiyor: 1.05,
  };
  return Math.min(0.7, 0.45 * Math.pow((pga - 0.04) / 0.5, 1.65) * eraFactor[era]);
}

function computeFinancialImpact(
  locationProfile: LongTermRiskProfile,
  profile: CompanyProfile,
  tailoredHorizons: TailoredHorizonRow[],
  adaptiveMult: number
): FinancialRiskSummary | null {
  const tiv = Math.max(0, profile.assetValue ?? 0);
  const rev = Math.max(0, profile.annualRevenue ?? 0);
  if (tiv <= 0 && rev <= 0) return null;

  const currency: CurrencyCode = profile.currency ?? 'TRY';
  const sectorShare = BENCHMARK_OPEX_SHARE[profile.sector] ?? 0.035;
  const userOpex = profile.annualEnergyWaterOpex ?? 0;
  const opexSource: 'user' | 'sector-benchmark' = userOpex > 0 ? 'user' : 'sector-benchmark';
  const effectiveOpexBase =
    userOpex > 0 ? userOpex : rev > 0 ? Math.round(rev * sectorShare) : Math.round(tiv * 0.025);

  // 1. Seismic EAL & 475y PML
  const pga50 = locationProfile.seismic.pga50y ?? 0;
  const pga475 = locationProfile.seismic.pga475y ?? 0;
  const hazmatFactor = profile.hasHazmat ? 1.12 : 1.0;

  const seismicEventLoss = (pga: number) => {
    const mdr = computeSeismicMdr(pga, profile.buildingEra);
    if (mdr <= 0) return 0;
    const direct = tiv * mdr * hazmatFactor;
    const downtimeDays = Math.min(180, Math.round(120 * mdr));
    const bi = (rev / 365) * downtimeDays;
    return (direct + bi) * adaptiveMult;
  };

  const loss50y = seismicEventLoss(pga50);
  const loss475y = seismicEventLoss(pga475);
  const seismicEal = Math.round(0.0179 * loss50y + 0.002103 * loss475y);
  const seismicPml475 = Math.round(loss475y);

  // 2. Riverine Flood EAL & 100y PML
  const floodSusceptibility =
    (profile.hasBasement ? 1.25 : 1.0) *
    (profile.hasHazmat ? 1.12 : 1.0) *
    (profile.sector === 'tekstil_boyahane' ||
    profile.sector === 'lojistik_depo' ||
    profile.sector === 'sanayi_osb'
      ? 1.1
      : 1.0);

  const floodEventLoss = (depth: number) => {
    if (depth < 0.05) return 0;
    const baseRatio = interpolateCurve(depth, HUIZINGA_DEPTH_DAMAGE);
    const dr = Math.min(0.95, baseRatio * floodSusceptibility);
    const direct = tiv * dr;
    const biDays = Math.min(90, Math.round(45 * dr));
    const bi = (rev / 365) * biDays;
    return (direct + bi) * adaptiveMult;
  };

  const f10 = floodEventLoss(locationProfile.flood.depth10y);
  const f20 = floodEventLoss(locationProfile.flood.depth20y);
  const f50 = floodEventLoss(locationProfile.flood.depth50y);
  const f100 = floodEventLoss(locationProfile.flood.depth100y);
  const fluvialFloodEal = Math.round(
    0.05 * ((f10 + f20) / 2) +
      0.03 * ((f20 + f50) / 2) +
      0.01 * ((f50 + f100) / 2) +
      0.01 * f100
  );

  // Coastal Storm-Surge + SLR EAL by horizon
  const coastalEalAt = (tRow: TailoredHorizonRow, ssp: ClimateScenarioId): number => {
    const cEval = tRow.coastal[ssp];
    if (!cEval.applicable || cEval.status !== 'ok' || cEval.score === null || cEval.score < 25) {
      return 0;
    }
    const elev = cEval.elevationM ?? 10;
    let equivDepth = 0;
    let annualSurgeProb = 0;
    if (elev <= 1.5) {
      equivDepth = 0.85 + cEval.slrM;
      annualSurgeProb = Math.min(0.18, 0.04 + cEval.slrM * 0.22);
    } else if (elev <= 3.0) {
      equivDepth = 0.5 + cEval.slrM;
      annualSurgeProb = Math.min(0.1, 0.02 + cEval.slrM * 0.14);
    } else if (elev <= 6.0) {
      equivDepth = 0.25 + cEval.slrM * 0.8;
      annualSurgeProb = Math.min(0.05, 0.008 + cEval.slrM * 0.06);
    }
    if (equivDepth <= 0 || annualSurgeProb <= 0) return 0;
    return Math.round(annualSurgeProb * floodEventLoss(equivDepth));
  };

  const h50CoastalRow = tailoredHorizons[tailoredHorizons.length - 1];
  const coastal50EquivDepth =
    h50CoastalRow?.coastal.ssp585.applicable &&
    h50CoastalRow.coastal.ssp585.status === 'ok' &&
    (h50CoastalRow.coastal.ssp585.score ?? 0) >= 25
      ? (h50CoastalRow.coastal.ssp585.elevationM ?? 10) <= 1.5
        ? 0.85 + h50CoastalRow.coastal.ssp585.slrM
        : (h50CoastalRow.coastal.ssp585.elevationM ?? 10) <= 3.0
          ? 0.5 + h50CoastalRow.coastal.ssp585.slrM
          : 0.25 + h50CoastalRow.coastal.ssp585.slrM * 0.8
      : 0;
  const floodPml100 = Math.round(Math.max(f100, floodEventLoss(coastal50EquivDepth)));

  // 3. Chronic Climate (Heat Cooling OPEX) + Water Stress OPEX/Curtailment
  const coolElast: Record<DependencyLevel, number> = {
    dusuk: 0.02,
    orta: 0.045,
    yuksek: 0.08,
  };
  const wsShare: Record<DependencyLevel, number> = {
    dusuk: 0.15,
    orta: 0.3,
    yuksek: 0.55,
  };

  const chronicEalAt = (horizonIdx: number, ssp: ClimateScenarioId): number => {
    const locRow = locationProfile.horizons[horizonIdx];
    const warm = locRow?.warmingC[ssp] ?? 0;
    const ws = locRow?.waterStressScore[ssp] ?? 0;
    const coolingCost =
      effectiveOpexBase * 0.45 * coolElast[profile.coolingDependency] * Math.max(0, warm - 1.0);
    const wsExcess = Math.max(0, ws - 2.5) / 2.5;
    const waterOpexCost = effectiveOpexBase * wsShare[profile.waterDependency] * 0.28 * wsExcess;
    const waterCurtailment =
      profile.waterDependency === 'yuksek' ? rev * 0.012 * wsExcess : 0;
    return Math.round((coolingCost + waterOpexCost + waterCurtailment) * adaptiveMult);
  };

  // Build cumulative multi-horizon cashflow/loss matrix using trapezoidal integration over horizons [1, 5, 10, 20, 50]
  const financialHorizons: FinancialHorizonRow[] = [];
  let prevYear = 0;
  let prevEal245 = 0;
  let prevEal585 = 0;
  let cumMid245 = 0;
  let cumMid585 = 0;

  for (let i = 0; i < tailoredHorizons.length; i += 1) {
    const tRow = tailoredHorizons[i];
    const T = tRow.horizonYears;
    const ann245 =
      seismicEal +
      fluvialFloodEal +
      coastalEalAt(tRow, 'ssp245') +
      chronicEalAt(i, 'ssp245');
    const ann585 =
      seismicEal +
      fluvialFloodEal +
      coastalEalAt(tRow, 'ssp585') +
      chronicEalAt(i, 'ssp585');

    if (prevYear === 0) {
      cumMid245 += ann245 * T;
      cumMid585 += ann585 * T;
    } else {
      const dt = T - prevYear;
      cumMid245 += ((prevEal245 + ann245) / 2) * dt;
      cumMid585 += ((prevEal585 + ann585) / 2) * dt;
    }
    prevYear = T;
    prevEal245 = ann245;
    prevEal585 = ann585;

    const mid245 = Math.round(cumMid245);
    const mid585 = Math.round(cumMid585);
    financialHorizons.push({
      horizonYears: T,
      targetYear: tRow.targetYear,
      annualEalMid: { ssp245: ann245, ssp585: ann585 },
      cumulativeLow: {
        ssp245: Math.round(mid245 * 0.65),
        ssp585: Math.round(mid585 * 0.65),
      },
      cumulativeMid: { ssp245: mid245, ssp585: mid585 },
      cumulativeHigh: {
        ssp245: Math.round(mid245 * 1.35),
        ssp585: Math.round(mid585 * 1.35),
      },
    });
  }

  const h1Coastal245 = coastalEalAt(tailoredHorizons[0], 'ssp245');
  const h1Coastal585 = coastalEalAt(tailoredHorizons[0], 'ssp585');
  const h50Coastal245 = h50CoastalRow ? coastalEalAt(h50CoastalRow, 'ssp245') : 0;
  const h50Coastal585 = h50CoastalRow ? coastalEalAt(h50CoastalRow, 'ssp585') : 0;
  const h1Chronic245 = chronicEalAt(0, 'ssp245');
  const h1Chronic585 = chronicEalAt(0, 'ssp585');

  const totalCurrent245 = seismicEal + fluvialFloodEal + h1Coastal245 + h1Chronic245;
  const totalCurrent585 = seismicEal + fluvialFloodEal + h1Coastal585 + h1Chronic585;

  // Conservative annual adaptation / efficiency savings potential
  const hasHighWater =
    (locationProfile.waterBasin.baselineScore ?? 0) >= 2.5 || profile.waterDependency === 'yuksek';
  const waterSaveMin = hasHighWater
    ? effectiveOpexBase * (profile.waterDependency === 'yuksek' ? 0.14 : 0.06)
    : 0;
  const waterSaveMax = hasHighWater
    ? effectiveOpexBase * (profile.waterDependency === 'yuksek' ? 0.24 : 0.12)
    : 0;
  const solarSaveMin = effectiveOpexBase * 0.08;
  const solarSaveMax = effectiveOpexBase * 0.16;
  const riskAvoidMin = totalCurrent585 * (profile.adaptiveCapacity === 'yok' ? 0.12 : 0.06);
  const riskAvoidMax = totalCurrent585 * (profile.adaptiveCapacity === 'yok' ? 0.22 : 0.12);

  return {
    currency,
    assetValue: tiv,
    annualRevenue: rev,
    effectiveOpexBase,
    opexSource,
    seismicEal,
    fluvialFloodEal,
    coastalEal50y: { ssp245: h50Coastal245, ssp585: h50Coastal585 },
    chronicClimateWaterEal: { ssp245: h1Chronic245, ssp585: h1Chronic585 },
    totalAnnualEalCurrent: { ssp245: totalCurrent245, ssp585: totalCurrent585 },
    seismicPml475,
    floodPml100,
    estimatedAnnualOpportunitySavings: {
      min: Math.round(waterSaveMin + solarSaveMin + riskAvoidMin),
      max: Math.round(waterSaveMax + solarSaveMax + riskAvoidMax),
    },
    horizons: financialHorizons,
  };
}

function buildClimateOpportunities(
  locationProfile: LongTermRiskProfile,
  profile: CompanyProfile,
  tailoredHorizons: TailoredHorizonRow[]
): ClimateOpportunity[] {
  const opps: ClimateOpportunity[] = [];
  const h20 = tailoredHorizons.find((h) => h.horizonYears === 20) ?? tailoredHorizons[tailoredHorizons.length - 1];
  const loc20 =
    locationProfile.horizons.find((h) => h.horizonYears === 20) ??
    locationProfile.horizons[locationProfile.horizons.length - 1];
  const warm20 = loc20?.warmingC.ssp585 ?? 0;
  const wsBase = locationProfile.waterBasin.baselineScore ?? 0;
  const ws20 = loc20?.waterStressScore.ssp585 ?? 0;

  // 1. Enerji Kaynağı (Güneş / GES & Pik Soğutma)
  if (warm20 >= 1.5 || profile.coolingDependency !== 'dusuk') {
    opps.push({
      id: 'opp_solar_cooling',
      category: 'Enerji Kaynağı',
      potential: warm20 >= 2.5 || profile.coolingDependency === 'yuksek' ? 'Yüksek' : 'Orta',
      title: 'Çatı GES ve Pik Soğutma Yükü Optimizasyonu',
      rationale: `20 yıllık dönemde yaz sıcaklığı +${warm20.toFixed(1)} °C artarken soğutma ihtiyacı doğrudan güneş ışınımı saatleriyle örtüşmektedir.`,
      financialValueDriver:
        'Öz tüketim çatı GES + yüksek verimli chiller dönüşümü ile pik yaz elektrik giderlerinde %15–30 tasarruf ve Kapsam 2 emisyon azaltımı.',
    });
  }

  // 2. Kaynak Verimliliği (Su Geri Kazanımı)
  if (wsBase >= 2.0 || ws20 >= 2.5 || profile.waterDependency === 'yuksek') {
    opps.push({
      id: 'opp_water_circularity',
      category: 'Kaynak Verimliliği',
      potential: profile.waterDependency === 'yuksek' || ws20 >= 3.5 ? 'Yüksek' : 'Orta',
      title:
        profile.sector === 'tekstil_boyahane'
          ? 'Kapalı Devre Proses Suyu (RO) Geri Kazanımı'
          : 'Gri Su / Yağmur Suyu Hasadı ve Su Verimliliği',
      rationale: `Havza su stresi mevcut ${wsBase.toFixed(1)}/5 seviyesinden 20 yılda ${ws20.toFixed(1)}/5 düzeyine yükselmektedir.`,
      financialValueDriver:
        'OSB/belediye su tarife artışlarına karşı maliyet koruması, kuraklık döneminde kesintisiz üretim ve yeşil tesis sertifikası avantajı.',
    });
  }

  // 3. Ürün & Hizmetler / Pazar (Sektöre Özel)
  if (profile.sector === 'turizm_otel') {
    opps.push({
      id: 'opp_tourism_shoulder_season',
      category: 'Ürün & Hizmetler',
      potential: 'Yüksek',
      title: 'Omuz Sezon (İlkbahar–Sonbahar) Turizm Gelirini Genişletme',
      rationale: `Akdeniz/Ege sıcaklık projeksiyonları (+${warm20.toFixed(1)} °C) Nisan–Mayıs ve Ekim–Kasım aylarında konforlu turizm penceresini uzatmaktadır.`,
      financialValueDriver:
        'Düşük sezon doluluk oranlarında artış, yıl geneline yayılan gelir ve yaz pik sıcak dönem gelir riskinin çeşitlendirilmesi.',
    });
  } else if (
    profile.sector === 'tekstil_boyahane' ||
    profile.sector === 'sanayi_osb' ||
    profile.sector === 'gida_tarim'
  ) {
    opps.push({
      id: 'opp_green_export_cbam',
      category: 'Ürün & Hizmetler',
      potential: 'Yüksek',
      title: 'AB Yeşil Tedarik (CSRD / CBAM) ve Düşük Su-Karbon Ayak İzi Pazar Payı',
      rationale:
        'Avrupa ve küresel markalar tedarikçilerinden fiziksel iklim riski + su/karbon verimliliği kanıtı talep etmektedir.',
      financialValueDriver:
        'Düşük kaynak ayak izli üretimle ihracat ihalelerinde öncelikli tedarikçi statüsü ve fiyat primi.',
    });
  } else {
    opps.push({
      id: 'opp_resilient_service_continuity',
      category: 'Ürün & Hizmetler',
      potential: 'Orta',
      title: 'İklim Dayanıklı Hizmet ve Tedarik Sürekliliği Farklılaşması',
      rationale:
        'Sektörel rakiplerin aşırı hava olaylarından etkilendiği dönemlerde kesintisiz operasyon kapasitesi pazar payı kazandırır.',
      financialValueDriver:
        'Kritik müşteri sözleşmelerinde SLA/tedarik güvenliği primi ve müşteri elde tutma oranında artış.',
    });
  }

  // 4. Yeşil Finansman & Sigorta
  opps.push({
    id: 'opp_green_finance_insurance',
    category: 'Yeşil Finansman & Sigorta',
    potential: profile.adaptiveCapacity === 'guclu' ? 'Yüksek' : 'Orta',
    title: 'TSRS S2 Uyumlu Yeşil Kredi ve Prim Optimizasyonu',
    rationale:
      'ISO 14091 ve TSRS S2 formatında belgelenmiş konum tehlikesi ve uyum planı bankalar ve reasürans kuruluşlarınca risk azaltıcı kanıt sayılır.',
    financialValueDriver:
      'Sürdürülebilirlik bağlantılı kredilerde (SLL) faiz marjı indirimi ve mühendislik iyileştirmeleri sonrası sigorta muafiyet/prim avantajı.',
  });

  // 5. Konum Dayanıklılığı (Resilience)
  const floodLow = locationProfile.flood.triggerReturnPeriod === null;
  const lowCoastal =
    !h20?.coastal.ssp585.applicable ||
    (h20.coastal.ssp585.score !== null && h20.coastal.ssp585.score < 25);
  const subsLow = (locationProfile.subsidenceAnnualCm ?? 0) < 0.3;

  if (floodLow && lowCoastal && subsLow) {
    opps.push({
      id: 'opp_location_resilience_hub',
      category: 'Konum Dayanıklılığı',
      potential: 'Yüksek',
      title: 'Taşkın & Çökme Açısından Güvenli Bölgesel Yatırım Avantajı',
      rationale:
        'Seçilen koordinat 10–100 yıllık EC JRC taşkın zonu ve yüksek zemin çökmesi alanlarının dışında kalmaktadır.',
      financialValueDriver:
        'Bölgesel genişleme, veri merkezi/yedek stok veya kritik ekipman konumlandırma için düşük fiziksel CAPEX riski.',
    });
  } else {
    opps.push({
      id: 'opp_adaptation_capex_roi',
      category: 'Konum Dayanıklılığı',
      potential: 'Orta',
      title: 'Hedefli Uyum Yatırımıyla Yüksek Varlık Koruma Kaldıracı',
      rationale:
        'Konumdaki baskın tehlike net olarak ayrıştırıldığı için bütçe yalnızca en kritik (sel/kıyı/sismik) zafiyetlere odaklanabilir.',
      financialValueDriver:
        'Tekil afet kaynaklı beklenmedik duruş (BI) kayıplarının erken teknik yatırımla anlamlı biçimde düşürülmesi.',
    });
  }

  return opps;
}

export function assessCompanyRisk(
  locationProfile: LongTermRiskProfile,
  profile: CompanyProfile,
  elevationM: number | null
): CompanyRiskAssessment {
  const sectorDef = SECTOR_PROFILES[profile.sector] ?? SECTOR_PROFILES.genel;
  const weights = sectorDef.weights;
  const multipliers = computeMultipliers(profile);

  const horizons: TailoredHorizonRow[] = locationProfile.horizons.map((row) => {
    const coastal245 = computeCoastalFloodHazard(
      profile.siteSetting,
      elevationM,
      row.targetYear,
      'ssp245'
    );
    const coastal585 = computeCoastalFloodHazard(
      profile.siteSetting,
      elevationM,
      row.targetYear,
      'ssp585'
    );

    const combinedRawFlood245 = Math.max(row.hazardScores.flood, coastal245.score ?? 0);
    const combinedRawFlood585 = Math.max(row.hazardScores.flood, coastal585.score ?? 0);

    const adjSeismic = clamp(
      Math.round(row.hazardScores.seismic * multipliers.seismic * multipliers.adaptive),
      0,
      100
    );
    const adjFlood245 = clamp(
      Math.round(combinedRawFlood245 * multipliers.flood * multipliers.adaptive),
      0,
      100
    );
    const adjFlood585 = clamp(
      Math.round(combinedRawFlood585 * multipliers.flood * multipliers.adaptive),
      0,
      100
    );
    const adjClim245 = clamp(
      Math.round(row.hazardScores.climate.ssp245 * multipliers.climate * multipliers.adaptive),
      0,
      100
    );
    const adjClim585 = clamp(
      Math.round(row.hazardScores.climate.ssp585 * multipliers.climate * multipliers.adaptive),
      0,
      100
    );
    const adjWater245 = clamp(
      Math.round(row.hazardScores.water.ssp245 * multipliers.water * multipliers.adaptive),
      0,
      100
    );
    const adjWater585 = clamp(
      Math.round(row.hazardScores.water.ssp585 * multipliers.water * multipliers.adaptive),
      0,
      100
    );
    const adjSubs = clamp(
      Math.round(row.hazardScores.subsidence * multipliers.subsidence * multipliers.adaptive),
      0,
      100
    );

    const isNeutralBaseline = !profile.isCustomized && profile.sector === 'genel';
    const adjComp245 = isNeutralBaseline
      ? row.compositeScore.ssp245
      : clamp(
          Math.round(
            weights.seismic * adjSeismic +
              weights.flood * adjFlood245 +
              weights.climate * adjClim245 +
              weights.water * adjWater245 +
              weights.subsidence * adjSubs
          ),
          0,
          100
        );
    const adjComp585 = isNeutralBaseline
      ? row.compositeScore.ssp585
      : clamp(
          Math.round(
            weights.seismic * adjSeismic +
              weights.flood * adjFlood585 +
              weights.climate * adjClim585 +
              weights.water * adjWater585 +
              weights.subsidence * adjSubs
          ),
          0,
          100
        );

    const adjFloodDisplay = Math.max(adjFlood245, adjFlood585);

    return {
      horizonYears: row.horizonYears,
      targetYear: row.targetYear,
      rawCompositeScore: row.compositeScore,
      rawCompositeLevel: row.compositeLevel,
      adjustedCompositeScore: {
        ssp245: adjComp245,
        ssp585: adjComp585,
      },
      adjustedCompositeLevel: {
        ssp245: scoreToLevel(adjComp245),
        ssp585: scoreToLevel(adjComp585),
      },
      adjustedHazards: {
        seismic: adjSeismic,
        flood: adjFloodDisplay,
        climate: { ssp245: adjClim245, ssp585: adjClim585 },
        water: { ssp245: adjWater245, ssp585: adjWater585 },
        subsidence: adjSubs,
      },
      coastal: {
        ssp245: coastal245,
        ssp585: coastal585,
      },
      dominantHazard: {
        ssp245: findDominantHazard({
          seismic: adjSeismic,
          flood: adjFlood245,
          climate: adjClim245,
          water: adjWater245,
          subsidence: adjSubs,
        }),
        ssp585: findDominantHazard({
          seismic: adjSeismic,
          flood: adjFlood585,
          climate: adjClim585,
          water: adjWater585,
          subsidence: adjSubs,
        }),
      },
    };
  });

  const recommendations = buildTailoredRecommendations(
    locationProfile,
    profile,
    horizons,
    elevationM
  );
  const opportunities = buildClimateOpportunities(locationProfile, profile, horizons);
  const financialImpact = computeFinancialImpact(
    locationProfile,
    profile,
    horizons,
    multipliers.adaptive
  );

  return {
    profile,
    sectorLabel: sectorDef.label,
    weights,
    multipliers,
    elevationM,
    horizons,
    recommendations,
    opportunities,
    financialImpact,
  };
}

const CURRENCY_SYMBOLS: Record<CurrencyCode, string> = {
  TRY: '₺',
  EUR: '€',
  USD: '$',
};

export function formatMoney(amount: number, currency: CurrencyCode, compact = false): string {
  const sym = CURRENCY_SYMBOLS[currency] ?? '₺';
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (compact) {
    if (abs >= 1_000_000_000) {
      return `${sign}${sym}${(abs / 1_000_000_000).toLocaleString('tr-TR', { maximumFractionDigits: 2 })} Mr`;
    }
    if (abs >= 1_000_000) {
      return `${sign}${sym}${(abs / 1_000_000).toLocaleString('tr-TR', { maximumFractionDigits: 2 })} Mn`;
    }
    if (abs >= 10_000) {
      return `${sign}${sym}${Math.round(abs / 1_000).toLocaleString('tr-TR')} Bin`;
    }
  }
  return `${sign}${sym}${Math.round(abs).toLocaleString('tr-TR')}`;
}
