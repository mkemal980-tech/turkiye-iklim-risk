import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { getPortalsForProvince } from '../data/turkeyIrapProfiles';
import { describeWeatherCode } from './openMeteo';
import { WorkcaseUser } from './workcaseAuth';
import {
  ClimateScenarioId,
  CogReadResult,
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

function drawSectionHeading(doc: jsPDF, title: string, y: number): number {
  const safeY = ensureSpace(doc, y, 18);
  doc.setFont('Roboto', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text(title, 14, safeY);
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.3);
  doc.line(14, safeY + 2, 196, safeY + 2);
  return safeY + 6;
}

export async function exportLocationRiskPdf({
  location,
  liveFeeds,
  report,
  cogResult,
  longTermProfile,
  scenario = 'ssp245',
  user,
}: LocationPdfParams): Promise<void> {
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

  // 1. Header Banner
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 210, 32, 'F');
  doc.setFillColor(14, 165, 233);
  doc.rect(0, 32, 210, 1.4, 'F');

  doc.setFont('Roboto', 'bold');
  doc.setFontSize(15);
  doc.setTextColor(255, 255, 255);
  doc.text('TÜRKİYE İKLİM VE AFET RİSK RAPORU', 14, 13);

  doc.setFont('Roboto', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(148, 163, 184);
  doc.text('WorkCase Lab • iklim.workcaselab.com.tr • Açık Veri Konum Analizi', 14, 20);
  doc.text(`Konum: ${location.label}`, 14, 26);

  doc.setFontSize(8.5);
  doc.setTextColor(226, 232, 240);
  doc.text(`Tarih: ${timestampStr}`, 196, 13, { align: 'right' });
  if (user?.email) {
    doc.text(`Kullanıcı: ${user.fullName || user.email}`, 196, 19, { align: 'right' });
  }
  doc.text(
    `Koordinat: ${location.lat.toFixed(4)}°K, ${location.lon.toFixed(4)}°D`,
    196,
    25,
    { align: 'right' }
  );

  let y = 41;

  // 2. Konum & Anlık Özet
  y = drawSectionHeading(doc, '1. Konum Özeti ve Aktif Katman Bilgisi', y);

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
    margin: { left: 14, right: 14 },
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

  y = drawSectionHeading(doc, '2. Resmî MGM Uyarıları ve İl Baraj Doluluğu', y);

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
    margin: { left: 14, right: 14 },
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

  // 4. Uzun Dönem Fiziksel Risk Analizi (1, 5, 10, 20, 50 Yıl)
  if (longTermProfile) {
    y = drawSectionHeading(
      doc,
      `3. Uzun Dönem Fiziksel Risk Projeksiyonu (1, 5, 10, 20 ve 50 Yıl • Seçili: ${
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
        : '10–100 yıllık taşkın zonunun dışında (< 0.05 m)';

    autoTable(doc, {
      startY: y,
      margin: { left: 14, right: 14 },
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
      body: [
        [
          'ESHM20 Tasarım Yer İvmesi',
          `50y PGA: ${longTermProfile.seismic.pga50y ?? '-'} g  |  475y PGA: ${longTermProfile.seismic.pga475y ?? '-'} g`,
        ],
        ['En Yakın Diri Fay Segmenti', faultInfo],
        ['EC JRC Taşkın Derinlikleri', floodSummary],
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
      ],
    });

    y = lastTableY(doc, y + 32) + 5;
    y = ensureSpace(doc, y, 48);

    autoTable(doc, {
      startY: y,
      margin: { left: 14, right: 14 },
      theme: 'striped',
      styles: {
        font: 'Roboto',
        fontSize: 7.4,
        cellPadding: 2.0,
        textColor: [30, 41, 59],
      },
      headStyles: {
        font: 'Roboto',
        fontStyle: 'bold',
        fillColor: [15, 23, 42],
        textColor: [255, 255, 255],
      },
      head: [
        [
          'Ufuk',
          'Deprem Olas.\n(50y / 475y)',
          'Taşkın Olas.\n& Derinlik',
          'Yaz Isınması\n(SSP245 / 585)',
          'Yağış Değ.\n(SSP245 / 585)',
          'Su Stresi\n(0–5)',
          'Zemin\nÇökmesi',
          'Genel Risk',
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
        const compLevel = h.compositeLevel[scenario];
        const compScore = h.compositeScore[scenario];
        return [
          `${h.horizonYears} Yıl\n(${h.targetYear})`,
          `%${h.seismicModerateProbPct} /\n%${h.seismicDesignProbPct}`,
          h.floodProbPct > 0 ? `%${h.floodProbPct}\n(${h.floodDepthM} m)` : '%0\n(<0.05 m)',
          `${w245}°C /\n${w585}°C`,
          `${p245} /\n${p585}`,
          `${ws245} /\n${ws585}`,
          h.subsidenceCumulativeCm !== null ? `${h.subsidenceCumulativeCm} cm` : '-',
          `${compLevel}\n(${compScore}/100)`,
        ];
      }),
      didParseCell: (hookData) => {
        if (hookData.section === 'body' && hookData.column.index === 7) {
          const firstLine = String(hookData.cell.raw ?? '').split('\n')[0];
          hookData.cell.styles.textColor = levelColor(firstLine);
          hookData.cell.styles.fontStyle = 'bold';
        }
      },
    });

    y = lastTableY(doc, y + 48) + 3;
    y = ensureSpace(doc, y, 12);
    doc.setFont('Roboto', 'normal');
    doc.setFontSize(7.4);
    doc.setTextColor(100, 116, 139);
    doc.text(
      'Metodoloji: Deprem ve taşkın oranları Poisson dönüş periyodu aşılma olasılıklarıdır. İklim (1970–2000 referansına göre WorldClim CMIP6 EC-Earth3-Veg)',
      14,
      y + 3
    );
    doc.text(
      've Su Stresi (WRI Aqueduct 4.0 BAU/PES) değerleri 10–50 yıl ufuklarında TCFD / IFRS S2 (TSRS S2) senaryo projeksiyonlarını yansıtır.',
      14,
      y + 7
    );
    y += 13;
  }

  // 5. 7 Günlük Risk Özeti
  if (report?.riskBadges?.length) {
    y = drawSectionHeading(doc, '4. Kısa Dönem 7 Günlük Çoklu Tehlike Risk Özeti', y);
    autoTable(doc, {
      startY: y,
      margin: { left: 14, right: 14 },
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
        fillColor: [15, 23, 42],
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
    y = drawSectionHeading(doc, '5. Hava Kalitesi (Copernicus CAMS) ve Taşkın (GloFAS)', y);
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
      margin: { left: 14, right: 14 },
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
    y = drawSectionHeading(doc, '6. 7 Günlük Meteorolojik Tahmin (ECMWF / ICON)', y);
    autoTable(doc, {
      startY: y,
      margin: { left: 14, right: 14 },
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
        fillColor: [15, 23, 42],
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

  y = drawSectionHeading(doc, '7. Yakın Çevre Son Depremler (150 km Yarıçap)', y);

  if (nearbyQuakes.length > 0) {
    autoTable(doc, {
      startY: y,
      margin: { left: 14, right: 14 },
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
        fillColor: [15, 23, 42],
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
    y = drawSectionHeading(doc, '8. İlgili Resmî Kurum ve İRAP Kaynakları', y);
    autoTable(doc, {
      startY: y,
      margin: { left: 14, right: 14 },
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

  // Page Footers on every page
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i += 1) {
    doc.setPage(i);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.3);
    doc.line(14, 281, 196, 281);

    doc.setFont('Roboto', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(
      'Bu rapor açık veri kaynakları (AFAD, Kandilli, MGM, ÇŞİDB SİM, Copernicus, Open-Meteo, WRI, EFEHR, WorldClim) ile bilgilendirme amaçlı üretilmiştir.',
      14,
      286
    );
    doc.text(
      'Resmî afet, acil durum ve tahliye kararları için AFAD ve MGM duyurularını esas alınız.',
      14,
      290
    );
    doc.text(`Sayfa ${i} / ${pageCount}`, 196, 290, { align: 'right' });
  }

  const slug = toAsciiSlug(location.province?.name || location.label) || 'konum';
  const dateTag = now.toISOString().slice(0, 10);
  doc.save(`turkiye-risk-raporu-${slug}-${dateTag}.pdf`);
}
