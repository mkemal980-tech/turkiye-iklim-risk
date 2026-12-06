import {
  AdaptiveCapacityLevel,
  BuildingEra,
  ClimateScenarioId,
  CoastalFloodEvaluation,
  CompanyProfile,
  CompanyRiskAssessment,
  DependencyLevel,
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

  return {
    profile,
    sectorLabel: sectorDef.label,
    weights,
    multipliers,
    elevationM,
    horizons,
    recommendations,
  };
}
