import { GState, jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { getPortalsForProvince } from '../data/turkeyIrapProfiles';
import {
  ADAPTIVE_LABELS,
  BUILDING_ERA_LABELS,
  DEPENDENCY_LABELS,
  formatMoney,
  SITE_SETTING_LABELS,
} from './companyRiskAssessment';
import { describeWeatherCode } from './openMeteo';
import { WorkcaseUser } from './workcaseAuth';
import {
  ClimateScenarioId,
  CogReadResult,
  CompanyProfile,
  CompanyRiskAssessment,
  LiveFeedsState,
  LongTermRiskProfile,
  PlaceOpenMeteoReport,
  SelectedLocation,
} from '../types/risk';

export interface LocationPdfParams {
  location: SelectedLocation;
  liveFeeds: LiveFeedsState;
  report: PlaceOpenMeteoReport | null;
  cogResult: CogReadResult | null;
  longTermProfile?: LongTermRiskProfile | null;
  companyProfile?: CompanyProfile;
  companyAssessment?: CompanyRiskAssessment | null;
  scenario?: ClimateScenarioId;
  user?: WorkcaseUser | null;
}

interface FontCache {
  regular: string;
  bold: string;
}

let cachedFonts: FontCache | null = null;

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

async function loadRobotoFonts(): Promise<FontCache> {
  if (cachedFonts) return cachedFonts;

  const [regRes, boldRes] = await Promise.all([
    fetch('/fonts/Roboto-Regular.ttf'),
    fetch('/fonts/Roboto-Bold.ttf'),
  ]);

  if (!regRes.ok || !boldRes.ok) {
    throw new Error('Türkçe PDF yazı tipleri (/fonts/Roboto-*.ttf) yüklenemedi.');
  }

  const [regBuf, boldBuf] = await Promise.all([regRes.arrayBuffer(), boldRes.arrayBuffer()]);
  cachedFonts = {
    regular: arrayBufferToBase64(regBuf),
    bold: arrayBufferToBase64(boldBuf),
  };
  return cachedFonts;
}

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const r = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return 2 * r * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function toAsciiSlug(text: string): string {
  const trMap: Record<string, string> = {
    ç: 'c',
    Ç: 'c',
    ğ: 'g',
    Ğ: 'g',
    ı: 'i',
    İ: 'i',
    ö: 'o',
    Ö: 'o',
    ş: 's',
    Ş: 's',
    ü: 'u',
    Ü: 'u',
  };
  return text
    .split('')
    .map((ch) => trMap[ch] ?? ch)
    .join('')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}

function levelColor(level: string): [number, number, number] {
  switch (level) {
    case 'Çok Yüksek':
      return [185, 28, 28];
    case 'Yüksek':
      return [194, 65, 12];
    case 'Orta':
      return [180, 83, 9];
    default:
      return [4, 120, 87];
  }
}

function mgmLevelLabel(level: string): string {
  if (level === 'red') return 'Kırmızı Uyarı';
  if (level === 'orange') return 'Turuncu Uyarı';
  return 'Sarı Uyarı';
}

function lastTableY(doc: jsPDF, fallback: number): number {
  const typed = doc as jsPDF & { lastAutoTable?: { finalY: number } };
  return typed.lastAutoTable?.finalY ?? fallback;
}

function ensureSpace(doc: jsPDF, currentY: number, neededHeight: number): number {
  if (currentY + neededHeight > 272) {
    doc.addPage();
    return 18;
  }
  return currentY;
}

// Rigore marka renkleri
const BRAND_NAVY: [number, number, number] = [11, 18, 34]; // #0B1222
const BRAND_BLUE: [number, number, number] = [24, 48, 121]; // #183079
const BRAND_SKY: [number, number, number] = [192, 209, 246]; // #C0D1F6
const INK_MUTED: [number, number, number] = [100, 116, 139];
const REPORT_TITLE = 'İklim ve Afet Risk & Fırsat Raporu';
const PAGE_W = 210;
const PAGE_H = 297;

function drawSectionHeading(doc: jsPDF, title: string, y: number): number {
  const safeY = ensureSpace(doc, y, 18);
  doc.setFillColor(...BRAND_BLUE);
  doc.rect(14, safeY - 3.6, 1.2, 4.6, 'F');
  doc.setFont('Roboto', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(...BRAND_NAVY);
  doc.text(title, 17.5, safeY);
  doc.setDrawColor(...BRAND_SKY);
  doc.setLineWidth(0.35);
  doc.line(14, safeY + 2.2, 196, safeY + 2.2);
  return safeY + 6.5;
}

function fitText(doc: jsPDF, text: string, maxWidth: number): string {
  if (doc.getTextWidth(text) <= maxWidth) return text;
  let out = text;
  while (out.length > 1 && doc.getTextWidth(`${out}…`) > maxWidth) out = out.slice(0, -1);
  return `${out.trimEnd()}…`;
}

/** Sayfanın ortasına çapraz, kabartma (emboss) görünümlü "WORKCASE LAB" filigranı. */
function drawEmbossedWatermark(doc: jsPDF): void {
  const text = 'WORKCASE LAB';
  const angle = 36;
  const rad = (angle * Math.PI) / 180;
  doc.setFont('Roboto', 'bold');
  doc.setFontSize(78);
  const w = doc.getTextWidth(text);
  const capH = (78 * 0.3528) * 0.7; // yazı yüksekliği (mm), yaklaşık
  const cx = PAGE_W / 2;
  const cy = PAGE_H / 2 + 6;
  // Metni merkeze al: taban çizgisi yönü (cos, -sin), dik yön (sin, cos)
  const x0 = cx - (w / 2) * Math.cos(rad) + (capH / 2) * Math.sin(rad);
  const y0 = cy + (w / 2) * Math.sin(rad) + (capH / 2) * Math.cos(rad);

  const layer = (dx: number, dy: number, color: [number, number, number], opacity: number) => {
    doc.setGState(new GState({ opacity }));
    doc.setTextColor(...color);
    doc.text(text, x0 + dx, y0 + dy, { angle });
  };

  doc.saveGraphicsState();
  // Filigran içeriğin üstüne yarı saydam basılır; beyaz "ışık" katmanı kullanılmaz,
  // aksi halde altındaki tablo metnini soldurur. Kabartma hissini koyu gölge kenarı verir.
  layer(0.7, 0.7, BRAND_NAVY, 0.07); // gölge (sağ-alt)
  layer(0.3, 0.3, BRAND_BLUE, 0.05); // yumuşak geçiş
  layer(0, 0, BRAND_SKY, 0.2); // yüzey
  doc.restoreGraphicsState();
  doc.setGState(new GState({ opacity: 1 }));
}

export async function exportLocationRiskPdf({
  location,
  liveFeeds,
  report,
  cogResult,
  longTermProfile,
  companyProfile,
  companyAssessment,
  scenario = 'ssp245',
  user,
}: LocationPdfParams): Promise<void> {
  const isCustomProfile = Boolean(companyProfile?.isCustomized && companyAssessment);
  let sectionNo = 1;
  const fonts = await loadRobotoFonts();
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  doc.addFileToVFS('Roboto-Regular.ttf', fonts.regular);
  doc.addFileToVFS('Roboto-Bold.ttf', fonts.bold);
  doc.addFont('Roboto-Regular.ttf', 'Roboto', 'normal');
  doc.addFont('Roboto-Bold.ttf', 'Roboto', 'bold');
  doc.setFont('Roboto', 'normal');

  const now = new Date();
  const timestampStr = now.toLocaleString('tr-TR', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  // 1. Kapak başlığı (Rigore)
  const reportNo = `IR-${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(
    now.getDate()
  ).padStart(2, '0')}-${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(
    2,
    '0'
  )}${location.province ? `-${String(location.province.plate).padStart(2, '0')}` : ''}`;

  doc.setFillColor(...BRAND_NAVY);
  doc.rect(0, 0, PAGE_W, 40, 'F');
  // sağ tarafta marka mavisi vurgu bloğu
  doc.setFillColor(...BRAND_BLUE);
  doc.rect(150, 0, 60, 40, 'F');
  doc.setFillColor(...BRAND_SKY);
  doc.rect(0, 40, PAGE_W, 0.9, 'F');

  doc.setFont('Roboto', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(...BRAND_SKY);
  doc.text('İKLİM RİSKİ  ·  WORKCASE LAB', 14, 11, { charSpace: 0.6 });

  doc.setFontSize(18);
  doc.setTextColor(255, 255, 255);
  doc.text(REPORT_TITLE, 14, 22);

  doc.setFont('Roboto', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(...BRAND_SKY);
  doc.text('ISO 14091 · TSRS S2 Fiziksel Risk Değerlendirmesi · Türkiye', 14, 29);
  doc.setFontSize(7.5);
  doc.setTextColor(148, 163, 184);
  doc.text('iklim.workcaselab.com.tr', 14, 35);

  const metaRight = (label: string, value: string, yy: number) => {
    doc.setFont('Roboto', 'normal');
    doc.setFontSize(6.5);
    doc.setTextColor(...BRAND_SKY);
    doc.text(label, 196, yy, { align: 'right', charSpace: 0.4 });
    doc.setFont('Roboto', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(255, 255, 255);
    doc.text(value, 196, yy + 4.4, { align: 'right' });
  };
  metaRight('RAPOR NO', reportNo, 11);
  metaRight('RAPOR TARİHİ', timestampStr, 24);

  // Künye kutusu
  const infoTop = 46;
  const infoH = 17;
  doc.setFillColor(243, 246, 252);
  doc.setDrawColor(...BRAND_SKY);
  doc.setLineWidth(0.3);
  doc.roundedRect(14, infoTop, 182, infoH, 2, 2, 'FD');

  const infoCells: Array<[string, string]> = [
    [isCustomProfile ? 'TESİS' : 'KONUM', isCustomProfile
      ? `${companyProfile?.companyName || companyAssessment?.sectorLabel || ''}${
          companyProfile?.facilityName ? ` — ${companyProfile.facilityName}` : ''
        }`
      : location.label],
    ['KOORDİNAT', `${location.lat.toFixed(4)}° K, ${location.lon.toFixed(4)}° D`],
    [
      'İL / BÖLGE',
      location.province ? `${location.province.name} · ${location.province.region}` : 'Belirtilmedi',
    ],
    ['HAZIRLAYAN', user ? user.fullName || user.email || '—' : 'Misafir kullanıcı'],
  ];
  const colW = [58, 40, 42, 42];
  let cx = 14;
  infoCells.forEach(([label, value], idx) => {
    if (idx > 0) {
      doc.setDrawColor(...BRAND_SKY);
      doc.line(cx, infoTop + 3, cx, infoTop + infoH - 3);
    }
    doc.setFont('Roboto', 'normal');
    doc.setFontSize(6.3);
    doc.setTextColor(...INK_MUTED);
    doc.text(label, cx + 4, infoTop + 6, { charSpace: 0.4 });
    doc.setFont('Roboto', 'bold');
    doc.setFontSize(8.6);
    doc.setTextColor(...BRAND_NAVY);
    doc.text(fitText(doc, value, colW[idx] - 7), cx + 4, infoTop + 12);
    cx += colW[idx];
  });

  let y = 72;

  // 2. Konum & Anlık Özet
  y = drawSectionHeading(doc, `${sectionNo++}. Konum Özeti ve Aktif Katman Bilgisi`, y);

  const summaryRows: Array<[string, string]> = [
    ['Seçilen Nokta', location.label],
    ['Koordinatlar', `${location.lat.toFixed(4)}° Kuzey, ${location.lon.toFixed(4)}° Doğu`],
    [
      'En Yakın İl / Bölge',
      location.province
        ? `${String(location.province.plate).padStart(2, '0')} - ${location.province.name} (${location.province.region})`
        : 'Belirtilmedi',
    ],
    [
      'Rakım (Yükseklik)',
      report?.elevation !== null && report?.elevation !== undefined
        ? `${Math.round(report.elevation)} m`
        : 'Veri yok',
    ],
  ];

  if (cogResult && cogResult.status === 'ok') {
    const valStr =
      cogResult.value !== null ? `${cogResult.value} ${cogResult.unit}` : cogResult.unit;
    summaryRows.push([
      `Aktif Katman (${cogResult.layerName})`,
      cogResult.detail ? `${valStr} — ${cogResult.detail}` : valStr,
    ]);
  }

  if (report?.current) {
    summaryRows.push([
      'Anlık Hava Durumu',
      `${report.current.temperature.toFixed(1)} °C • ${describeWeatherCode(report.current.weatherCode)} • Nem %${Math.round(report.current.humidity)} • Rüzgâr ${Math.round(report.current.windSpeed)} km/sa`,
    ]);
  }

  autoTable(doc, {
    startY: y,
    margin: { left: 14, right: 14, top: 16, bottom: 22 },
    theme: 'grid',
    styles: {
      font: 'Roboto',
      fontSize: 8.5,
      cellPadding: 2.6,
      textColor: [30, 41, 59],
      lineColor: [226, 232, 240],
    },
    columnStyles: {
      0: { fontStyle: 'bold', fillColor: [248, 250, 252], cellWidth: 58 },
      1: { cellWidth: 124 },
    },
    body: summaryRows,
  });

  y = lastTableY(doc, y + 30) + 8;

  // 3. MGM MeteoUYARI & Baraj Doluluğu
  const plate = location.province?.plate;
  const mgmAlerts = plate
    ? liveFeeds.mgmWarnings.warnings.filter((w) => w.plate === plate)
    : [];
  const damInfo = plate
    ? liveFeeds.dams.features.find((d) => d.properties.plate === plate)
    : undefined;

  y = drawSectionHeading(doc, `${sectionNo++}. Resmî MGM Uyarıları ve İl Baraj Doluluğu`, y);

  const localStatusRows: Array<[string, string]> = [];
  if (mgmAlerts.length > 0) {
    for (const alert of mgmAlerts) {
      localStatusRows.push([
        `MGM MeteoUYARI (${mgmLevelLabel(alert.level)})`,
        `${alert.province} — ${alert.event}${alert.description ? `: ${alert.description}` : ''}`,
      ]);
    }
  } else {
    localStatusRows.push([
      'MGM MeteoUYARI Durumu',
      `${location.province?.name ?? 'Seçili il'} için aktif sarı/turuncu/kırmızı meteorolojik uyarı bulunmamaktadır.`,
    ]);
  }

  if (damInfo) {
    const delta =
      damInfo.properties.delta7d !== null && damInfo.properties.delta7d !== undefined
        ? ` | 7g değişim: ${damInfo.properties.delta7d >= 0 ? '+' : ''}${damInfo.properties.delta7d}%`
        : '';
    const countStr = damInfo.properties.reservoirCount
      ? ` (${damInfo.properties.reservoirCount} baraj)`
      : '';
    localStatusRows.push([
      `${damInfo.properties.province} Baraj Doluluğu`,
      `%${damInfo.properties.occupancyPct} • Durum: ${damInfo.properties.status || 'Normal'}${countStr}${delta}`,
    ]);
  }

  autoTable(doc, {
    startY: y,
    margin: { left: 14, right: 14, top: 16, bottom: 22 },
    theme: 'grid',
    styles: {
      font: 'Roboto',
      fontSize: 8.5,
      cellPadding: 2.6,
      textColor: [30, 41, 59],
      lineColor: [226, 232, 240],
    },
    columnStyles: {
      0: { fontStyle: 'bold', fillColor: [248, 250, 252], cellWidth: 58 },
      1: { cellWidth: 124 },
    },
    body: localStatusRows,
  });

  y = lastTableY(doc, y + 20) + 8;

  // Kurum & Tesis Kırılganlık Profili (ISO 14091 / TSRS S2)
  if (isCustomProfile && companyProfile && companyAssessment) {
    y = drawSectionHeading(
      doc,
      `${sectionNo++}. Kurum & Tesis Kırılganlık Profili (ISO 14091 / TSRS S2)`,
      y
    );

    const w = companyAssessment.weights;
    const m = companyAssessment.multipliers;
    const profileRows: Array<[string, string]> = [
      [
        'Kurum & Tesis',
        `${companyProfile.companyName || 'Belirtilmedi'}${
          companyProfile.facilityName ? ` — ${companyProfile.facilityName}` : ''
        }`,
      ],
      ['Sektör / Tesis Tipi', companyAssessment.sectorLabel],
      [
        'Sektörel Ağırlıklar',
        `Deprem %${Math.round(w.seismic * 100)} • Taşkın %${Math.round(w.flood * 100)} • İklim %${Math.round(
          w.climate * 100
        )} • Su Stresi %${Math.round(w.water * 100)} • Zemin %${Math.round(w.subsidence * 100)}`,
      ],
      ['Yapı Dönemi & Konum', `${BUILDING_ERA_LABELS[companyProfile.buildingEra]} | ${SITE_SETTING_LABELS[companyProfile.siteSetting]}`],
      [
        'Operasyonel Hassasiyet',
        `Su Bağımlılığı: ${DEPENDENCY_LABELS[companyProfile.waterDependency]} | Soğutma: ${
          DEPENDENCY_LABELS[companyProfile.coolingDependency]
        } | Bodrum: ${companyProfile.hasBasement ? 'Var' : 'Yok'} | Kimyasal/NATECH: ${
          companyProfile.hasHazmat ? 'Var' : 'Yok'
        }`,
      ],
      [
        'Uyum Kapasitesi & Çarpanlar',
        `${ADAPTIVE_LABELS[companyProfile.adaptiveCapacity]} | Çarpanlar -> Deprem:${m.seismic}x, Taşkın:${m.flood}x, İklim:${m.climate}x, Su:${m.water}x, Uyum:${m.adaptive}x`,
      ],
    ];

    autoTable(doc, {
      startY: y,
      margin: { left: 14, right: 14, top: 16, bottom: 22 },
      theme: 'grid',
      styles: {
        font: 'Roboto',
        fontSize: 8.1,
        cellPadding: 2.3,
        textColor: [30, 41, 59],
        lineColor: [226, 232, 240],
      },
      columnStyles: {
        0: { fontStyle: 'bold', fillColor: [248, 250, 252], cellWidth: 54 },
        1: { cellWidth: 128 },
      },
      body: profileRows,
    });

    y = lastTableY(doc, y + 36) + 8;
  }

  // Uzun Dönem Fiziksel Risk Analizi (1, 5, 10, 20, 50 Yıl)
  if (longTermProfile) {
    y = drawSectionHeading(
      doc,
      `${sectionNo++}. Uzun Dönem Fiziksel Risk Projeksiyonu (1, 5, 10, 20 ve 50 Yıl • Seçili: ${
        scenario === 'ssp585' ? 'SSP5-8.5 Yüksek' : 'SSP2-4.5 Orta'
      })`,
      y
    );

    const faultInfo =
      longTermProfile.seismic.nearestFaultName && longTermProfile.seismic.nearestFaultKm !== null
        ? `${longTermProfile.seismic.nearestFaultName} • ${longTermProfile.seismic.nearestFaultKm} km${
            longTermProfile.seismic.nearestFaultSlipMm !== null
              ? ` (${longTermProfile.seismic.nearestFaultSlipMm} mm/yıl)`
              : ''
          }`
        : 'Yakın segment verisi yok';

    const floodSummary =
      longTermProfile.flood.triggerReturnPeriod !== null
        ? `10y: ${longTermProfile.flood.depth10y}m | 20y: ${longTermProfile.flood.depth20y}m | 50y: ${longTermProfile.flood.depth50y}m | 100y: ${longTermProfile.flood.depth100y}m`
        : '10–100 yıllık nehir taşkın zonunun dışında (< 0.05 m)';

    const h50Coastal = companyAssessment?.horizons[companyAssessment.horizons.length - 1]?.coastal[scenario];

    const siteParamRows: Array<[string, string]> = [
      [
        'ESHM20 Tasarım Yer İvmesi',
        `50y PGA: ${longTermProfile.seismic.pga50y ?? '-'} g  |  475y PGA: ${longTermProfile.seismic.pga475y ?? '-'} g`,
      ],
      ['En Yakın Diri Fay Segmenti', faultInfo],
      ['EC JRC Nehir Taşkın Derinlikleri', floodSummary],
      [
        'WRI Aqueduct Havzası',
        `Havza #${longTermProfile.waterBasin.pfafId ?? '-'} • Baz Su Stresi: ${
          longTermProfile.waterBasin.baselineScore ?? '-'
        }/5 (${longTermProfile.waterBasin.baselineLabel})`,
      ],
      [
        'Yıllık Zemin Çökmesi Hızı',
        longTermProfile.subsidenceAnnualCm !== null
          ? `${longTermProfile.subsidenceAnnualCm} cm/yıl`
          : 'Veri yok',
      ],
    ];

    if (h50Coastal?.applicable) {
      siteParamRows.push([
        'Kıyı Taşkını & SLR (IPCC AR6)',
        `Kot: ${h50Coastal.elevationM !== null ? `${h50Coastal.elevationM} m` : 'Doğrulanmadı'} • 50y SLR (${scenario.toUpperCase()}): +${h50Coastal.slrM} m • ${h50Coastal.label}`,
      ]);
    }

    autoTable(doc, {
      startY: y,
      margin: { left: 14, right: 14, top: 16, bottom: 22 },
      theme: 'grid',
      styles: {
        font: 'Roboto',
        fontSize: 8.2,
        cellPadding: 2.3,
        textColor: [30, 41, 59],
        lineColor: [226, 232, 240],
      },
      columnStyles: {
        0: { fontStyle: 'bold', fillColor: [248, 250, 252], cellWidth: 58 },
        1: { cellWidth: 124 },
      },
      body: siteParamRows,
    });

    y = lastTableY(doc, y + 32) + 5;
    y = ensureSpace(doc, y, 52);

    autoTable(doc, {
      startY: y,
      margin: { left: 14, right: 14, top: 16, bottom: 22 },
      theme: 'striped',
      styles: {
        font: 'Roboto',
        fontSize: 7.2,
        cellPadding: 2.0,
        textColor: [30, 41, 59],
      },
      headStyles: {
        font: 'Roboto',
        fontStyle: 'bold',
        fillColor: BRAND_BLUE,
        textColor: [255, 255, 255],
      },
      head: [
        [
          'Ufuk',
          'Deprem Olas.\n(50y / 475y)',
          isCustomProfile ? 'Nehir & Kıyı\nTaşkın Durumu' : 'Taşkın Olas.\n& Derinlik',
          'Yaz Isınması\n(SSP245 / 585)',
          'Yağış Değ.\n(SSP245 / 585)',
          'Su Stresi\n(0–5)',
          'Zemin\nÇökmesi',
          isCustomProfile ? 'Kurumsal Risk\n(Ham Skor)' : 'Genel Risk',
        ],
      ],
      body: longTermProfile.horizons.map((h) => {
        const w245 = h.warmingC.ssp245 !== null ? `+${h.warmingC.ssp245.toFixed(1)}` : '-';
        const w585 = h.warmingC.ssp585 !== null ? `+${h.warmingC.ssp585.toFixed(1)}` : '-';
        const p245 =
          h.precipChangePct.ssp245 !== null
            ? `${h.precipChangePct.ssp245 >= 0 ? '+' : ''}${h.precipChangePct.ssp245.toFixed(0)}%`
            : '-';
        const p585 =
          h.precipChangePct.ssp585 !== null
            ? `${h.precipChangePct.ssp585 >= 0 ? '+' : ''}${h.precipChangePct.ssp585.toFixed(0)}%`
            : '-';
        const ws245 = h.waterStressScore.ssp245 !== null ? h.waterStressScore.ssp245.toFixed(1) : '-';
        const ws585 = h.waterStressScore.ssp585 !== null ? h.waterStressScore.ssp585.toFixed(1) : '-';
        const tailored = companyAssessment?.horizons.find((t) => t.horizonYears === h.horizonYears);
        const cEval = tailored?.coastal[scenario];
        const floodCol =
          cEval?.applicable && cEval.score !== null
            ? `Nehir:%${h.floodProbPct}\nKıyı:${cEval.score}/100`
            : h.floodProbPct > 0
              ? `%${h.floodProbPct}\n(${h.floodDepthM} m)`
              : '%0\n(<0.05 m)';
        const riskCell =
          isCustomProfile && tailored
            ? `${tailored.adjustedCompositeLevel[scenario]} (${tailored.adjustedCompositeScore[scenario]})\n[Ham: ${tailored.rawCompositeScore[scenario]}]`
            : `${h.compositeLevel[scenario]}\n(${h.compositeScore[scenario]}/100)`;

        return [
          `${h.horizonYears} Yıl\n(${h.targetYear})`,
          `%${h.seismicModerateProbPct} /\n%${h.seismicDesignProbPct}`,
          floodCol,
          `${w245}°C /\n${w585}°C`,
          `${p245} /\n${p585}`,
          `${ws245} /\n${ws585}`,
          h.subsidenceCumulativeCm !== null ? `${h.subsidenceCumulativeCm} cm` : '-',
          riskCell,
        ];
      }),
      didParseCell: (hookData) => {
        if (hookData.section === 'body' && hookData.column.index === 7) {
          const firstToken = String(hookData.cell.raw ?? '')
            .split('\n')[0]
            .split(' (')[0];
          hookData.cell.styles.textColor = levelColor(firstToken);
          hookData.cell.styles.fontStyle = 'bold';
        }
      },
    });

    y = lastTableY(doc, y + 48) + 3;
    y = ensureSpace(doc, y, 16);
    doc.setFont('Roboto', 'normal');
    doc.setFontSize(7.3);
    doc.setTextColor(100, 116, 139);
    doc.text(
      'Metodoloji & Sınırlar: ESHM20 (~0.1°), EC JRC Nehir Taşkını (~1 km), WorldClim CMIP6 (~18 km), WRI Aqueduct 4.0 (havza), Copernicus DEM (~90 m).',
      14,
      y + 3
    );
    doc.text(
      'Bu analiz bölgesel tarama ve TSRS S2 / ISO 14091 ön değerlendirmesi sunar; inşaat ruhsatı veya parsel mühendislik tasarımı yerine geçmez.',
      14,
      y + 7
    );
    y += 14;
  }

  // Kuruma Özel Operasyonel Etki ve Öncelikli Uyum Aksiyonları
  if (isCustomProfile && companyAssessment && companyAssessment.recommendations.length > 0) {
    y = drawSectionHeading(
      doc,
      `${sectionNo++}. Tesisinize Özel Operasyonel Etki ve Uyum (Adaptation) Aksiyonları`,
      y
    );

    autoTable(doc, {
      startY: y,
      margin: { left: 14, right: 14, top: 16, bottom: 22 },
      theme: 'striped',
      styles: {
        font: 'Roboto',
        fontSize: 7.8,
        cellPadding: 2.3,
        textColor: [30, 41, 59],
      },
      headStyles: {
        font: 'Roboto',
        fontStyle: 'bold',
        fillColor: BRAND_BLUE,
        textColor: [255, 255, 255],
      },
      columnStyles: {
        0: { cellWidth: 16, fontStyle: 'bold' },
        1: { cellWidth: 36, fontStyle: 'bold' },
        2: { cellWidth: 65 },
        3: { cellWidth: 65 },
      },
      head: [['Öncelik', 'Risk Alanı', 'Operasyonel Etki', 'Önerilen Mühendislik / Yönetim Aksiyonu']],
      body: companyAssessment.recommendations.map((r) => [r.priority, r.domain, r.impact, r.action]),
      didParseCell: (hookData) => {
        if (hookData.section === 'body' && hookData.column.index === 0) {
          const val = String(hookData.cell.raw ?? '');
          hookData.cell.styles.textColor =
            val === 'Kritik' ? [185, 28, 28] : val === 'Yüksek' ? [194, 65, 12] : [4, 120, 87];
        }
      },
    });
    y = lastTableY(doc, y + 36) + 8;
  }

  // TSRS S2 Finansal Etki Analizi (Beklenen Kayıp — EAL & PML)
  if (companyAssessment?.financialImpact) {
    const fin = companyAssessment.financialImpact;
    const c = fin.currency;
    y = drawSectionHeading(
      doc,
      `${sectionNo++}. TSRS S2 Finansal Etki Analizi (Beklenen Kayıp — EAL & PML)`,
      y
    );

    const finSummaryRows: Array<[string, string]> = [
      [
        'Girilen Finansal Maruziyet',
        `Varlık (TIV): ${formatMoney(fin.assetValue, c)}  |  Yıllık Ciro: ${formatMoney(
          fin.annualRevenue,
          c
        )}`,
      ],
      [
        'Enerji & Su OPEX Bazı',
        `${formatMoney(fin.effectiveOpexBase, c)} / yıl (${
          fin.opexSource === 'user' ? 'Kullanıcı beyanı' : 'Sektörel referans tahmini'
        })`,
      ],
      [
        'Deprem Beklenen Yıllık Kayıp',
        `${formatMoney(fin.seismicEal, c)} / yıl  |  475y Deprem Şoku (PML): ${formatMoney(
          fin.seismicPml475,
          c
        )}`,
      ],
      [
        'Nehir & Kıyı Taşkını EAL',
        `Nehir EAL: ${formatMoney(fin.fluvialFloodEal, c)}/yıl  |  50y Kıyı EAL: ${formatMoney(
          fin.coastalEal50y[scenario],
          c
        )}/yıl  |  100y PML: ${formatMoney(fin.floodPml100, c)}`,
      ],
      [
        'Kronik İklim & Su OPEX Artışı (1y)',
        `${formatMoney(fin.chronicClimateWaterEal.ssp245, c)} (SSP2-4.5)  /  ${formatMoney(
          fin.chronicClimateWaterEal.ssp585,
          c
        )} (SSP5-8.5)`,
      ],
      [
        'Toplam Yıllık Beklenen Kayıp (EAL)',
        `${formatMoney(fin.totalAnnualEalCurrent.ssp245, c)}/yıl (SSP2-4.5)  |  ${formatMoney(
          fin.totalAnnualEalCurrent.ssp585,
          c
        )}/yıl (SSP5-8.5)`,
      ],
    ];

    if (fin.estimatedAnnualOpportunitySavings) {
      finSummaryRows.push([
        'Yıllık Fırsat / Uyum Tasarruf Bandı',
        `${formatMoney(fin.estimatedAnnualOpportunitySavings.min, c)} – ${formatMoney(
          fin.estimatedAnnualOpportunitySavings.max,
          c
        )} / yıl`,
      ]);
    }

    autoTable(doc, {
      startY: y,
      margin: { left: 14, right: 14, top: 16, bottom: 22 },
      theme: 'grid',
      styles: {
        font: 'Roboto',
        fontSize: 8.0,
        cellPadding: 2.3,
        textColor: [30, 41, 59],
        lineColor: [226, 232, 240],
      },
      columnStyles: {
        0: { fontStyle: 'bold', fillColor: [248, 250, 252], cellWidth: 62 },
        1: { cellWidth: 120 },
      },
      body: finSummaryRows,
    });

    y = lastTableY(doc, y + 36) + 5;
    y = ensureSpace(doc, y, 48);

    autoTable(doc, {
      startY: y,
      margin: { left: 14, right: 14, top: 16, bottom: 22 },
      theme: 'striped',
      styles: {
        font: 'Roboto',
        fontSize: 7.5,
        cellPadding: 2.1,
        textColor: [30, 41, 59],
      },
      headStyles: {
        font: 'Roboto',
        fontStyle: 'bold',
        fillColor: BRAND_BLUE,
        textColor: [255, 255, 255],
      },
      head: [
        [
          'Ufuk',
          'Yıllık EAL\n(SSP2-4.5)',
          'Kümülatif Orta\n(SSP2-4.5)',
          'Belirsizlik Bandı\n(SSP2-4.5 ±%35)',
          'Yıllık EAL\n(SSP5-8.5)',
          'Kümülatif Orta\n(SSP5-8.5)',
          'Belirsizlik Bandı\n(SSP5-8.5 ±%35)',
        ],
      ],
      body: fin.horizons.map((h) => [
        `${h.horizonYears} Yıl\n(${h.targetYear})`,
        formatMoney(h.annualEalMid.ssp245, c, true),
        formatMoney(h.cumulativeMid.ssp245, c, true),
        `${formatMoney(h.cumulativeLow.ssp245, c, true)} – ${formatMoney(h.cumulativeHigh.ssp245, c, true)}`,
        formatMoney(h.annualEalMid.ssp585, c, true),
        formatMoney(h.cumulativeMid.ssp585, c, true),
        `${formatMoney(h.cumulativeLow.ssp585, c, true)} – ${formatMoney(h.cumulativeHigh.ssp585, c, true)}`,
      ]),
    });

    y = lastTableY(doc, y + 40) + 3;
    y = ensureSpace(doc, y, 14);
    doc.setFont('Roboto', 'normal');
    doc.setFontSize(7.3);
    doc.setTextColor(100, 116, 139);
    doc.text(
      'Finansal Metodoloji: Taşkın hasarı EC JRC Huizinga (2017) derinlik-hasar eğrilerine, deprem ESHM20 50y/475y hasar oranlarına dayanır; kümülatif tutarlar indirgenmemiş',
      14,
      y + 3
    );
    doc.text(
      '(undiscounted) TSRS S2 ön tarama projeksiyonudur. Kesin aktüerya/sigorta fiyatlaması için parsel bazlı mühendislik ekspertizi gereklidir.',
      14,
      y + 7
    );
    y += 14;
  }

  // Konum ve Sektöre Özel İklim Fırsatları (TSRS S2 / TCFD)
  if (companyAssessment && companyAssessment.opportunities.length > 0) {
    y = drawSectionHeading(
      doc,
      `${sectionNo++}. Konum ve Sektöre Özel İklim Fırsatları (TSRS S2 / TCFD)`,
      y
    );

    autoTable(doc, {
      startY: y,
      margin: { left: 14, right: 14, top: 16, bottom: 22 },
      theme: 'striped',
      styles: {
        font: 'Roboto',
        fontSize: 7.7,
        cellPadding: 2.3,
        textColor: [30, 41, 59],
      },
      headStyles: {
        font: 'Roboto',
        fontStyle: 'bold',
        fillColor: BRAND_BLUE,
        textColor: [255, 255, 255],
      },
      columnStyles: {
        0: { cellWidth: 28, fontStyle: 'bold' },
        1: { cellWidth: 16, fontStyle: 'bold' },
        2: { cellWidth: 40, fontStyle: 'bold' },
        3: { cellWidth: 98 },
      },
      head: [['Kategori', 'Potansiyel', 'Fırsat Başlığı', 'Veri Gerekçesi & Finansal Katkı']],
      body: companyAssessment.opportunities.map((o) => [
        o.category,
        o.potential,
        o.title,
        `${o.rationale} ${o.financialValueDriver}`,
      ]),
      didParseCell: (hookData) => {
        if (hookData.section === 'body' && hookData.column.index === 1) {
          const val = String(hookData.cell.raw ?? '');
          hookData.cell.styles.textColor = val === 'Yüksek' ? [4, 120, 87] : [14, 116, 144];
        }
      },
    });
    y = lastTableY(doc, y + 36) + 8;
  }

  // Kısa Dönem 7 Günlük Risk Özeti
  if (report?.riskBadges?.length) {
    y = drawSectionHeading(doc, `${sectionNo++}. Kısa Dönem 7 Günlük Çoklu Tehlike Risk Özeti`, y);
    autoTable(doc, {
      startY: y,
      margin: { left: 14, right: 14, top: 16, bottom: 22 },
      theme: 'striped',
      styles: {
        font: 'Roboto',
        fontSize: 8.5,
        cellPadding: 2.5,
        textColor: [30, 41, 59],
      },
      headStyles: {
        font: 'Roboto',
        fontStyle: 'bold',
        fillColor: BRAND_BLUE,
        textColor: [255, 255, 255],
      },
      columnStyles: {
        0: { cellWidth: 44, fontStyle: 'bold' },
        1: { cellWidth: 26 },
        2: { cellWidth: 20, halign: 'center' },
        3: { cellWidth: 92 },
      },
      head: [['Risk Kategorisi', 'Seviye', 'Skor', 'Teknik Değerlendirme']],
      body: report.riskBadges.map((b) => [b.label, b.level, `${b.score}/100`, b.detail]),
      didParseCell: (hookData) => {
        if (hookData.section === 'body' && hookData.column.index === 1) {
          const raw = String(hookData.cell.raw ?? '');
          hookData.cell.styles.textColor = levelColor(raw);
          hookData.cell.styles.fontStyle = 'bold';
        }
      },
    });
    y = lastTableY(doc, y + 36) + 8;
  }

  // 5. Hava Kalitesi (CAMS) & Nehir Taşkın Debisi (GloFAS)
  if (report?.airQuality || report?.flood) {
    y = drawSectionHeading(doc, `${sectionNo++}. Hava Kalitesi (Copernicus CAMS) ve Taşkın (GloFAS)`, y);
    const aq = report.airQuality;
    const fl = report.flood;

    const envRows: Array<[string, string]> = [];
    if (aq) {
      envRows.push([
        'Copernicus CAMS Hava Kalitesi',
        `EU AQI: ${aq.europeanAqi ?? '-'} | PM2.5: ${aq.pm25?.toFixed(1) ?? '-'} µg/m³ | PM10: ${aq.pm10?.toFixed(1) ?? '-'} µg/m³ | NO₂: ${aq.no2?.toFixed(1) ?? '-'} µg/m³ | O₃: ${aq.ozone?.toFixed(0) ?? '-'} µg/m³`,
      ]);
    }
    if (fl) {
      envRows.push([
        'Copernicus GloFAS Nehir Debisi',
        `7g Maks. Debi: ${fl.maxDischarge7d?.toFixed(1) ?? '-'} m³/s | Ortalama: ${fl.meanDischarge?.toFixed(1) ?? '-'} m³/s | Medyan Oranı: ${fl.ratioToMedian?.toFixed(2) ?? '-'}x`,
      ]);
    }

    autoTable(doc, {
      startY: y,
      margin: { left: 14, right: 14, top: 16, bottom: 22 },
      theme: 'grid',
      styles: {
        font: 'Roboto',
        fontSize: 8.5,
        cellPadding: 2.6,
        textColor: [30, 41, 59],
        lineColor: [226, 232, 240],
      },
      columnStyles: {
        0: { fontStyle: 'bold', fillColor: [248, 250, 252], cellWidth: 58 },
        1: { cellWidth: 124 },
      },
      body: envRows,
    });

    y = lastTableY(doc, y + 20) + 8;
  }

  // 6. 7 Günlük Hava Tahmini
  if (report?.daily?.length) {
    y = drawSectionHeading(doc, `${sectionNo++}. 7 Günlük Meteorolojik Tahmin (ECMWF / ICON)`, y);
    autoTable(doc, {
      startY: y,
      margin: { left: 14, right: 14, top: 16, bottom: 22 },
      theme: 'striped',
      styles: {
        font: 'Roboto',
        fontSize: 8.2,
        cellPadding: 2.3,
        textColor: [30, 41, 59],
      },
      headStyles: {
        font: 'Roboto',
        fontStyle: 'bold',
        fillColor: BRAND_BLUE,
        textColor: [255, 255, 255],
      },
      head: [['Tarih', 'Hava Durumu', 'Min (°C)', 'Maks (°C)', 'Yağış (mm)', 'Rüzgâr Hamlesi']],
      body: report.daily.map((d) => [
        new Date(d.date).toLocaleDateString('tr-TR', {
          weekday: 'short',
          day: 'numeric',
          month: 'short',
        }),
        describeWeatherCode(d.weatherCode),
        `${Math.round(d.tempMin)}°`,
        `${Math.round(d.tempMax)}°`,
        `${d.precipSum.toFixed(1)}`,
        `${Math.round(d.windGustMax)} km/sa`,
      ]),
    });

    y = lastTableY(doc, y + 40) + 8;
  }

  // 7. Yakın Son Depremler (150 km Çevresi)
  const nearbyQuakes = liveFeeds.earthquakes.features
    .map((q) => {
      const [qLon, qLat] = q.geometry.coordinates;
      const distKm = haversineKm(location.lat, location.lon, qLat, qLon);
      return { q, distKm };
    })
    .filter((item) => item.distKm <= 150)
    .sort((a, b) => (b.q.properties.magnitude ?? 0) - (a.q.properties.magnitude ?? 0))
    .slice(0, 6);

  y = drawSectionHeading(doc, `${sectionNo++}. Yakın Çevre Son Depremler (150 km Yarıçap)`, y);

  if (nearbyQuakes.length > 0) {
    autoTable(doc, {
      startY: y,
      margin: { left: 14, right: 14, top: 16, bottom: 22 },
      theme: 'striped',
      styles: {
        font: 'Roboto',
        fontSize: 8,
        cellPadding: 2.2,
        textColor: [30, 41, 59],
      },
      headStyles: {
        font: 'Roboto',
        fontStyle: 'bold',
        fillColor: BRAND_BLUE,
        textColor: [255, 255, 255],
      },
      head: [['Tarih / Saat', 'Büyüklük', 'Derinlik', 'Uzaklık', 'Konum', 'Kaynak']],
      body: nearbyQuakes.map(({ q, distKm }) => [
        new Date(q.properties.time).toLocaleString('tr-TR', {
          day: '2-digit',
          month: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
        }),
        `M${(q.properties.magnitude ?? 0).toFixed(1)}`,
        q.properties.depthKm !== undefined ? `${q.properties.depthKm.toFixed(1)} km` : '-',
        `${Math.round(distKm)} km`,
        q.properties.location || q.properties.title,
        q.properties.source,
      ]),
    });
    y = lastTableY(doc, y + 32) + 8;
  } else {
    doc.setFont('Roboto', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    doc.text(
      'Canlı akış penceresinde seçili noktanın 150 km çevresinde kaydedilmiş deprem bulunmamaktadır.',
      14,
      y + 3
    );
    y += 11;
  }

  // 8. Resmî Yerel Kurum Referansları
  const portals = getPortalsForProvince(plate);
  const allPortals = [...portals.municipal, ...portals.national.slice(0, 3)];
  if (allPortals.length > 0) {
    y = drawSectionHeading(doc, `${sectionNo++}. İlgili Resmî Kurum ve İRAP Kaynakları`, y);
    autoTable(doc, {
      startY: y,
      margin: { left: 14, right: 14, top: 16, bottom: 22 },
      theme: 'grid',
      styles: {
        font: 'Roboto',
        fontSize: 8,
        cellPadding: 2.2,
        textColor: [30, 41, 59],
        lineColor: [226, 232, 240],
      },
      columnStyles: {
        0: { fontStyle: 'bold', cellWidth: 42 },
        1: { cellWidth: 68 },
        2: { cellWidth: 72 },
      },
      body: allPortals.map((p) => [p.institution, p.label, p.url]),
    });
  }

  // Her sayfada: kabartma filigran, devam sayfası başlığı ve altbilgi
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i += 1) {
    doc.setPage(i);
    drawEmbossedWatermark(doc);

    if (i > 1) {
      doc.setFillColor(...BRAND_NAVY);
      doc.rect(0, 0, PAGE_W, 2.2, 'F');
      doc.setFont('Roboto', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(...BRAND_NAVY);
      doc.text(REPORT_TITLE, 14, 8);
      doc.setFont('Roboto', 'normal');
      doc.setTextColor(...INK_MUTED);
      doc.text(fitText(doc, `${location.label} · ${reportNo}`, 100), 196, 8, { align: 'right' });
      doc.setDrawColor(...BRAND_SKY);
      doc.setLineWidth(0.3);
      doc.line(14, 10.5, 196, 10.5);
    }

    doc.setDrawColor(...BRAND_SKY);
    doc.setLineWidth(0.35);
    doc.line(14, 280, 196, 280);

    doc.setFont('Roboto', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(...BRAND_BLUE);
    doc.text('WorkCase Lab', 14, 284.5);
    doc.setFont('Roboto', 'normal');
    doc.setTextColor(...INK_MUTED);
    doc.text('· iklim.workcaselab.com.tr', 14 + doc.getTextWidth('WorkCase Lab') + 1, 284.5);
    doc.text(`Rapor No: ${reportNo}`, 196, 284.5, { align: 'right' });

    doc.setFontSize(6.6);
    doc.text(
      'Açık veri (AFAD, Kandilli, MGM, ÇŞİDB SİM, Copernicus, Open-Meteo, WRI, EFEHR, WorldClim) ile bilgilendirme amaçlı üretilmiştir.',
      14,
      288.5
    );
    doc.text('Resmî afet, acil durum ve tahliye kararları için AFAD ve MGM duyurularını esas alınız.', 14, 291.8);
    doc.setFont('Roboto', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(...BRAND_NAVY);
    doc.text(`${i} / ${pageCount}`, 196, 291.8, { align: 'right' });
  }

  const slug = toAsciiSlug(location.province?.name || location.label) || 'konum';
  const dateTag = now.toISOString().slice(0, 10);
  doc.save(`turkiye-risk-raporu-${slug}-${dateTag}.pdf`);
}
