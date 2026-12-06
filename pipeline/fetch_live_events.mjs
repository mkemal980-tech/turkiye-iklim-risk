#!/usr/bin/env node
/**
 * Türkiye Açık Afet & Çevre Verisi Toplayıcı (Zero-dependency Node 24 ESM)
 * Kaynaklar: AFAD Deprem API, Kandilli (KOERİ), EMSC SeismicPortal, MGM MeteoUYARI, ÇŞİDB SİM, Baraj Dolulukları
 */
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.resolve(__dirname, '../public/data/live');

const TR_BBOX = { minLat: 35.5, maxLat: 42.5, minLon: 25.5, maxLon: 45.5 };

export function haversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

const SOURCE_PRIORITY = {
  AFAD: 3,
  'Kandilli (KOERİ)': 2,
  'EMSC SeismicPortal': 1,
};

const TR_PROVINCE_COORDS = new Map([
  [1, { name: 'Adana', lat: 37.0, lon: 35.3213 }],
  [2, { name: 'Adıyaman', lat: 37.7648, lon: 38.2786 }],
  [3, { name: 'Afyonkarahisar', lat: 38.7507, lon: 30.5567 }],
  [4, { name: 'Ağrı', lat: 39.7191, lon: 43.0503 }],
  [5, { name: 'Amasya', lat: 40.6499, lon: 35.8353 }],
  [6, { name: 'Ankara', lat: 39.9334, lon: 32.8597 }],
  [7, { name: 'Antalya', lat: 36.8969, lon: 30.7133 }],
  [8, { name: 'Artvin', lat: 41.1828, lon: 41.8183 }],
  [9, { name: 'Aydın', lat: 37.856, lon: 27.8416 }],
  [10, { name: 'Balıkesir', lat: 39.6484, lon: 27.8826 }],
  [11, { name: 'Bilecik', lat: 40.1451, lon: 29.9799 }],
  [12, { name: 'Bingöl', lat: 38.8855, lon: 40.4966 }],
  [13, { name: 'Bitlis', lat: 38.4006, lon: 42.1095 }],
  [14, { name: 'Bolu', lat: 40.7392, lon: 31.6089 }],
  [15, { name: 'Burdur', lat: 37.7203, lon: 30.2908 }],
  [16, { name: 'Bursa', lat: 40.1885, lon: 29.061 }],
  [17, { name: 'Çanakkale', lat: 40.1553, lon: 26.4142 }],
  [18, { name: 'Çankırı', lat: 40.6013, lon: 33.6134 }],
  [19, { name: 'Çorum', lat: 40.5506, lon: 34.9556 }],
  [20, { name: 'Denizli', lat: 37.7765, lon: 29.0864 }],
  [21, { name: 'Diyarbakır', lat: 37.9144, lon: 40.2306 }],
  [22, { name: 'Edirne', lat: 41.6771, lon: 26.5557 }],
  [23, { name: 'Elazığ', lat: 38.681, lon: 39.2264 }],
  [24, { name: 'Erzincan', lat: 39.75, lon: 39.5 }],
  [25, { name: 'Erzurum', lat: 39.9, lon: 41.27 }],
  [26, { name: 'Eskişehir', lat: 39.7767, lon: 30.5206 }],
  [27, { name: 'Gaziantep', lat: 37.0662, lon: 37.3833 }],
  [28, { name: 'Giresun', lat: 40.9128, lon: 38.3895 }],
  [29, { name: 'Gümüşhane', lat: 40.4603, lon: 39.4814 }],
  [30, { name: 'Hakkâri', lat: 37.5744, lon: 43.7408 }],
  [31, { name: 'Hatay', lat: 36.2023, lon: 36.1613 }],
  [32, { name: 'Isparta', lat: 37.7648, lon: 30.5566 }],
  [33, { name: 'Mersin', lat: 36.8, lon: 34.6333 }],
  [34, { name: 'İstanbul', lat: 41.0082, lon: 28.9784 }],
  [35, { name: 'İzmir', lat: 38.4237, lon: 27.1428 }],
  [36, { name: 'Kars', lat: 40.6013, lon: 43.0975 }],
  [37, { name: 'Kastamonu', lat: 41.3887, lon: 33.7827 }],
  [38, { name: 'Kayseri', lat: 38.7312, lon: 35.4787 }],
  [39, { name: 'Kırklareli', lat: 41.7333, lon: 27.2167 }],
  [40, { name: 'Kırşehir', lat: 39.1425, lon: 34.1709 }],
  [41, { name: 'Kocaeli', lat: 40.8533, lon: 29.8815 }],
  [42, { name: 'Konya', lat: 37.8746, lon: 32.4932 }],
  [43, { name: 'Kütahya', lat: 39.4167, lon: 29.9833 }],
  [44, { name: 'Malatya', lat: 38.3552, lon: 38.3095 }],
  [45, { name: 'Manisa', lat: 38.6191, lon: 27.4289 }],
  [46, { name: 'Kahramanmaraş', lat: 37.5858, lon: 36.9371 }],
  [47, { name: 'Mardin', lat: 37.3212, lon: 40.7245 }],
  [48, { name: 'Muğla', lat: 37.2153, lon: 28.3636 }],
  [49, { name: 'Muş', lat: 38.7433, lon: 41.5065 }],
  [50, { name: 'Nevşehir', lat: 38.6244, lon: 34.7239 }],
  [51, { name: 'Niğde', lat: 37.9667, lon: 34.6833 }],
  [52, { name: 'Ordu', lat: 40.9839, lon: 37.8764 }],
  [53, { name: 'Rize', lat: 41.0201, lon: 40.5234 }],
  [54, { name: 'Sakarya', lat: 40.7569, lon: 30.3783 }],
  [55, { name: 'Samsun', lat: 41.2867, lon: 36.33 }],
  [56, { name: 'Siirt', lat: 37.9333, lon: 41.95 }],
  [57, { name: 'Sinop', lat: 42.0231, lon: 35.1531 }],
  [58, { name: 'Sivas', lat: 39.7477, lon: 37.0179 }],
  [59, { name: 'Tekirdağ', lat: 40.9833, lon: 27.5167 }],
  [60, { name: 'Tokat', lat: 40.3167, lon: 36.55 }],
  [61, { name: 'Trabzon', lat: 41.0015, lon: 39.7178 }],
  [62, { name: 'Tunceli', lat: 39.1079, lon: 39.5401 }],
  [63, { name: 'Şanlıurfa', lat: 37.1674, lon: 38.7955 }],
  [64, { name: 'Uşak', lat: 38.6823, lon: 29.4082 }],
  [65, { name: 'Van', lat: 38.4942, lon: 43.38 }],
  [66, { name: 'Yozgat', lat: 39.8181, lon: 34.8147 }],
  [67, { name: 'Zonguldak', lat: 41.4564, lon: 31.7987 }],
  [68, { name: 'Aksaray', lat: 38.3687, lon: 34.037 }],
  [69, { name: 'Bayburt', lat: 40.2552, lon: 40.2249 }],
  [70, { name: 'Karaman', lat: 37.1759, lon: 33.2287 }],
  [71, { name: 'Kırıkkale', lat: 39.8468, lon: 33.5153 }],
  [72, { name: 'Batman', lat: 37.8812, lon: 41.1351 }],
  [73, { name: 'Şırnak', lat: 37.5164, lon: 42.4611 }],
  [74, { name: 'Bartın', lat: 41.6344, lon: 32.3375 }],
  [75, { name: 'Ardahan', lat: 41.1105, lon: 42.7022 }],
  [76, { name: 'Iğdır', lat: 39.9201, lon: 44.045 }],
  [77, { name: 'Yalova', lat: 40.65, lon: 29.2667 }],
  [78, { name: 'Karabük', lat: 41.2061, lon: 32.6204 }],
  [79, { name: 'Kilis', lat: 36.7184, lon: 37.1212 }],
  [80, { name: 'Osmaniye', lat: 37.0742, lon: 36.2478 }],
  [81, { name: 'Düzce', lat: 40.8438, lon: 31.1565 }],
]);

function normTr(s) {
  return String(s || '')
    .toLocaleLowerCase('tr-TR')
    .replace(/ç/g, 'c')
    .replace(/ğ/g, 'g')
    .replace(/ı/g, 'i')
    .replace(/ö/g, 'o')
    .replace(/ş/g, 's')
    .replace(/ü/g, 'u')
    .replace(/â/g, 'a')
    .replace(/î/g, 'i')
    .replace(/û/g, 'u')
    .trim();
}

const PROVINCE_BY_NORM = new Map(
  [...TR_PROVINCE_COORDS.entries()].map(([plate, rec]) => [normTr(rec.name), { plate, ...rec }])
);

/**
 * Aynı depremi (zaman ±15 sn ve mesafe < 35 km) tekilleştirir.
 * Öncelik sırası: AFAD > EMSC > USGS.
 */
export function deduplicateEarthquakes(events) {
  const sorted = [...events].sort(
    (a, b) =>
      (SOURCE_PRIORITY[b.properties.source] ?? 0) -
      (SOURCE_PRIORITY[a.properties.source] ?? 0)
  );
  const kept = [];

  for (const cand of sorted) {
    const [lon1, lat1] = cand.geometry.coordinates;
    const t1 = Date.parse(cand.properties.time);

    const dup = kept.some((existing) => {
      const [lon2, lat2] = existing.geometry.coordinates;
      const t2 = Date.parse(existing.properties.time);
      if (Number.isNaN(t1) || Number.isNaN(t2)) return false;
      const dtSec = Math.abs(t1 - t2) / 1000;
      if (dtSec > 15) return false;
      return haversineKm(lat1, lon1, lat2, lon2) < 35;
    });

    if (!dup) kept.push(cand);
  }

  return kept.sort(
    (a, b) => Date.parse(b.properties.time) - Date.parse(a.properties.time)
  );
}

async function fetchJsonWithTimeout(url, timeoutMs = 12000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': 'turkiye-iklim-risk/0.1 (non-commercial open data)' },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status} (${url})`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function fetchTextWithTimeout(url, timeoutMs = 12000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status} (${url})`);
    return await res.text();
  } finally {
    clearTimeout(timer);
  }
}

async function fetchAfad(startIso, endIso) {
  const url =
    `https://deprem.afad.gov.tr/apiv2/event/filter?` +
    `start=${encodeURIComponent(startIso)}&end=${encodeURIComponent(endIso)}` +
    `&minlat=${TR_BBOX.minLat}&maxlat=${TR_BBOX.maxLat}` +
    `&minlon=${TR_BBOX.minLon}&maxlon=${TR_BBOX.maxLon}&minmag=2.0&format=json`;
  const rows = await fetchJsonWithTimeout(url);
  if (!Array.isArray(rows)) return [];
  return rows.map((r) => ({
    type: 'Feature',
    geometry: {
      type: 'Point',
      coordinates: [Number(r.longitude), Number(r.latitude)],
    },
    properties: {
      id: `afad-${r.eventID}`,
      kind: 'earthquake',
      title: `M${Number(r.magnitude).toFixed(1)} — ${r.location}`,
      source: 'AFAD',
      time: new Date(`${r.date}Z`).toISOString(),
      magnitude: Number(r.magnitude),
      depthKm: Number(r.depth ?? 10),
      location: r.location,
      url: `https://deprem.afad.gov.tr/event-detail/${r.eventID}`,
    },
  }));
}

async function fetchEmsc(startIso) {
  const url =
    `https://www.seismicportal.eu/fdsnws/event/1/query?format=json&limit=200` +
    `&minlat=${TR_BBOX.minLat}&maxlat=${TR_BBOX.maxLat}` +
    `&minlon=${TR_BBOX.minLon}&maxlon=${TR_BBOX.maxLon}&minmag=2.0&start=${startIso}`;
  const data = await fetchJsonWithTimeout(url);
  const features = Array.isArray(data?.features) ? data.features : [];
  return features.map((f) => {
    const [lon, lat, depth] = f.geometry.coordinates;
    const p = f.properties || {};
    const mag = Number(p.mag ?? 0);
    return {
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [Number(lon), Number(lat)] },
      properties: {
        id: `emsc-${f.id || p.unid}`,
        kind: 'earthquake',
        title: `M${mag.toFixed(1)} — ${p.flynn_region || 'Türkiye'}`,
        source: 'EMSC SeismicPortal',
        time: p.time,
        magnitude: mag,
        depthKm: Number(depth ?? p.depth ?? 10),
        location: p.flynn_region || 'Türkiye',
        url: p.unid ? `https://www.seismicportal.eu/eventdetails.html?unid=${p.unid}` : undefined,
      },
    };
  });
}

export function parseKoeriHtml(html, cutoffMs = 0) {
  const preMatch = html.match(/<pre>([\s\S]*?)<\/pre>/i);
  const block = preMatch ? preMatch[1] : html;
  const lines = block.split(/\r?\n/);
  const events = [];

  for (const rawLine of lines) {
    const line = rawLine.trim();
    const m = line.match(
      /^(\d{4})\.(\d{2})\.(\d{2})\s+(\d{2}):(\d{2}):(\d{2})\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)\s+(\S+)\s+(\S+)\s+(\S+)\s+(.+)$/
    );
    if (!m) continue;

    const [, y, mo, d, hh, mm, ss, latStr, lonStr, depthStr, mdStr, mlStr, mwStr, rest] = m;
    const lat = Number(latStr);
    const lon = Number(lonStr);
    const depthKm = Number(depthStr);
    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lon) ||
      lat < TR_BBOX.minLat ||
      lat > TR_BBOX.maxLat ||
      lon < TR_BBOX.minLon ||
      lon > TR_BBOX.maxLon
    ) {
      continue;
    }

    const parseMag = (s) => {
      const n = Number(s);
      return Number.isFinite(n) && n > 0 ? n : null;
    };
    const mag = parseMag(mwStr) ?? parseMag(mlStr) ?? parseMag(mdStr);
    if (mag === null || mag < 2.0) continue;

    const isoTime = new Date(`${y}-${mo}-${d}T${hh}:${mm}:${ss}+03:00`).toISOString();
    const tMs = Date.parse(isoTime);
    if (cutoffMs && tMs < cutoffMs) continue;

    const location = rest
      .replace(/\s+(?:İlksel|REVIZE\d*(?:\s*\([^)]+\))?)\s*$/i, '')
      .replace(/\s{2,}/g, ' ')
      .trim();

    events.push({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [lon, lat] },
      properties: {
        id: `koeri-${y}${mo}${d}-${hh}${mm}${ss}-${lat.toFixed(2)}`,
        kind: 'earthquake',
        title: `M${mag.toFixed(1)} — ${location}`,
        source: 'Kandilli (KOERİ)',
        time: isoTime,
        magnitude: mag,
        depthKm: Number.isFinite(depthKm) ? depthKm : 10,
        location,
        url: 'http://www.koeri.boun.edu.tr/scripts/lst0.asp',
      },
    });
  }
  return events;
}

async function fetchKoeri(cutoffMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const res = await fetch('http://www.koeri.boun.edu.tr/scripts/lst0.asp', {
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status} (KOERİ)`);
    const buf = await res.arrayBuffer();
    const html = new TextDecoder('windows-1254').decode(buf);
    return parseKoeriHtml(html, cutoffMs);
  } finally {
    clearTimeout(timer);
  }
}

const MGM_EVENT_LABELS = {
  rain: 'Kuvvetli Yağış',
  snow: 'Kuvvetli Kar',
  wind: 'Fırtına / Kuvvetli Rüzgar',
  thunderstorm: 'Gökgürültülü Sağanak',
  fog: 'Sis',
  frost: 'Zirai Don',
  avalanche: 'Çığ Tehlikesi',
  heat: 'Yüksek Sıcaklık',
  cold: 'Soğuk Hava',
  coastal: 'Kıyı / Fırtına',
};

async function fetchMgmWarnings() {
  const url = 'https://servis.mgm.gov.tr/web/meteoalarm/today';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  let rows = [];
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        Origin: 'https://mgm.gov.tr',
        Referer: 'https://mgm.gov.tr/',
        'User-Agent': 'Mozilla/5.0 (compatible; turkiye-iklim-risk/0.1)',
      },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status} (MGM MeteoUYARI)`);
    rows = await res.json();
  } finally {
    clearTimeout(timer);
  }

  const warnings = [];
  for (const row of Array.isArray(rows) ? rows : []) {
    for (const level of ['red', 'orange', 'yellow']) {
      const townIds = row?.towns?.[level];
      if (!Array.isArray(townIds) || townIds.length === 0) continue;

      const plates = new Set();
      for (const tid of townIds) {
        const plate = Math.floor((Number(tid) - 90000) / 100);
        if (plate >= 1 && plate <= 81) plates.add(plate);
      }

      const rawEvents = Array.isArray(row?.weather?.[level]) ? row.weather[level] : [];
      const eventsTr = rawEvents.map((e) => MGM_EVENT_LABELS[e] || e);
      const eventStr = eventsTr.join(', ') || 'Meteorolojik Uyarı';
      const desc = row?.text?.[level] || '';

      for (const plate of plates) {
        const prov = TR_PROVINCE_COORDS.get(plate);
        if (!prov) continue;
        warnings.push({
          id: `${row._id || row.alertNo}-${plate}-${level}`,
          plate,
          province: prov.name,
          level,
          events: eventsTr,
          event: eventStr,
          description: desc,
          onset: row.begin || null,
          expires: row.end || null,
        });
      }
    }
  }

  return {
    generatedAt: new Date().toISOString(),
    source: 'MGM MeteoUYARI (servis.mgm.gov.tr)',
    count: warnings.length,
    warnings,
  };
}

async function fetchDams() {
  const data = await fetchJsonWithTimeout('https://www.dolulukorani.com/api/v1/provinces', 20000);
  const features = [];
  for (const item of Array.isArray(data?.data) ? data.data : []) {
    if (typeof item.fill_rate !== 'number' || !Number.isFinite(item.fill_rate)) continue;
    const prov = PROVINCE_BY_NORM.get(normTr(item.name));
    if (!prov) continue;
    features.push({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [prov.lon, prov.lat] },
      properties: {
        id: `dam-${item.slug}`,
        name: `${prov.name} Barajları`,
        province: prov.name,
        plate: prov.plate,
        region: item.region || null,
        occupancyPct: Number(item.fill_rate.toFixed(1)),
        delta7d: typeof item.delta_7d === 'number' ? Number(item.delta_7d.toFixed(1)) : null,
        reservoirCount: item.reservoir_count ?? null,
        status: item.status || null,
        freshness: item.freshness || null,
        date: item.measured_at || null,
        source: 'Belediye Su İdareleri & DSİ (dolulukorani.com)',
        url: item.url || 'https://www.dolulukorani.com/',
      },
    });
  }
  return { type: 'FeatureCollection', features };
}

async function fetchAirStations() {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  let json;
  try {
    const r0 = await fetch('https://sim.csb.gov.tr/Services/AirQuality', {
      signal: controller.signal,
    });
    const cookies = (r0.headers.getSetCookie?.() || []).map((c) => c.split(';')[0]).join('; ');
    const r1 = await fetch('https://sim.csb.gov.tr/Services/GetAirQualityStations?type=0', {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'X-Requested-With': 'XMLHttpRequest',
        Referer: 'https://sim.csb.gov.tr/Services/AirQuality',
        Origin: 'https://sim.csb.gov.tr',
        ...(cookies ? { Cookie: cookies } : {}),
      },
    });
    if (!r1.ok) throw new Error(`HTTP ${r1.status} (ÇŞİDB SİM)`);
    json = await r1.json();
  } finally {
    clearTimeout(timer);
  }

  const features = [];
  for (const st of Array.isArray(json?.objects) ? json.objects : []) {
    const m = String(st.Location || '').match(/POINT\s*\(\s*([\d.-]+)\s+([\d.-]+)\s*\)/i);
    if (!m) continue;
    const lon = Number(m[1]);
    const lat = Number(m[2]);
    if (
      !Number.isFinite(lon) ||
      !Number.isFinite(lat) ||
      lon < TR_BBOX.minLon ||
      lon > TR_BBOX.maxLon ||
      lat < TR_BBOX.minLat ||
      lat > TR_BBOX.maxLat
    ) {
      continue;
    }

    const v = st.Values || {};
    const aqi = typeof v.AQIIndex === 'number' ? Number(v.AQIIndex.toFixed(1)) : null;
    const pm10 = typeof v.PM10 === 'number' ? Number(v.PM10.toFixed(1)) : null;
    const pm25 = typeof v.PM25 === 'number' ? Number(v.PM25.toFixed(1)) : null;
    const no2 = typeof v.NO2 === 'number' ? Number(v.NO2.toFixed(1)) : null;
    const so2 = typeof v.SO2 === 'number' ? Number(v.SO2.toFixed(1)) : null;
    const o3 = typeof v.O3 === 'number' ? Number(v.O3.toFixed(1)) : null;
    if (aqi === null && pm10 === null && pm25 === null) continue;

    features.push({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [Number(lon.toFixed(5)), Number(lat.toFixed(5))] },
      properties: {
        id: st.id || st.Code,
        name: st.Name || 'İstasyon',
        province: st.City_Title || null,
        town: st.Town_Title || null,
        stationType: st.SubType_Title || null,
        aqi,
        aqiStatus: v.AQIStatus ?? null,
        dominant: v.ContaminantParameter || null,
        pm10,
        pm25,
        no2,
        so2,
        o3,
        updatedAt: v.Date || st.LastDataDate || null,
        source: 'ÇŞİDB SİM / Hava İzleme Ağı',
      },
    });
  }

  return { type: 'FeatureCollection', features };
}

function runSmokeTest() {
  const sample = [
    {
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [28.97, 41.01] },
      properties: {
        id: 'emsc-1',
        kind: 'earthquake',
        title: 'M4.2',
        source: 'EMSC SeismicPortal',
        time: '2026-12-06T03:00:00Z',
        magnitude: 4.2,
      },
    },
    {
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [28.99, 41.02] },
      properties: {
        id: 'afad-1',
        kind: 'earthquake',
        title: 'M4.3',
        source: 'AFAD',
        time: '2026-12-06T03:00:05Z',
        magnitude: 4.3,
      },
    },
    {
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [38.30, 38.35] },
      properties: {
        id: 'emsc-2',
        kind: 'earthquake',
        title: 'M3.6',
        source: 'EMSC SeismicPortal',
        time: '2026-12-06T02:00:00Z',
        magnitude: 3.6,
      },
    },
  ];

  const deduped = deduplicateEarthquakes(sample);
  assert.equal(deduped.length, 2, 'Yakın zamanlı aynı deprem tekilleştirilmeli');
  assert.equal(deduped[0].properties.source, 'AFAD', 'Tekilleştirmede AFAD öncelikli olmalı');
  assert.ok(haversineKm(41.01, 28.97, 41.02, 28.99) < 5, 'Haversine mesafesi doğru hesaplanmalı');

  const sampleHtml = `<pre>
Tarih      Saat      Enlem(N)  Boylam(E) Derinlik(km)  MD   ML   Mw    Yer
---------- --------  --------  -------   ----------   ---  ---  ---   ----------------
2026.12.05 10:24:25  40.8715   31.7825        5.5      -.-  2.6  -.-   MERKESLER-(BOLU)                                  İlksel
2026.12.05 09:00:00  38.1000   37.2000        7.0      -.-  1.4  -.-   KUCUK-DEPREM                                      İlksel
</pre>`;
  const koeriParsed = parseKoeriHtml(sampleHtml);
  assert.equal(koeriParsed.length, 1, 'KOERİ 2.0 altı depremleri filtrelemeli ve satırı çözmeli');
  assert.equal(koeriParsed[0].properties.source, 'Kandilli (KOERİ)');
  assert.equal(koeriParsed[0].properties.location, 'MERKESLER-(BOLU)');

  console.log('Smoke test PASSED: deduplicateEarthquakes, parseKoeriHtml & haversineKm OK');
}

async function main() {
  if (process.argv.includes('--help')) {
    console.log('Kullanım: node pipeline/fetch_live_events.mjs [--smoke-test]');
    return;
  }
  if (process.argv.includes('--smoke-test')) {
    runSmokeTest();
    return;
  }

  const end = new Date();
  const start = new Date(end.getTime() - 7 * 86400_000);
  const startIso = start.toISOString().slice(0, 19);
  const endIso = end.toISOString().slice(0, 19);

  const [afadRes, koeriRes, emscRes, mgmRes, damsRes, airRes] = await Promise.allSettled([
    fetchAfad(startIso, endIso),
    fetchKoeri(start.getTime()),
    fetchEmsc(startIso),
    fetchMgmWarnings(),
    fetchDams(),
    fetchAirStations(),
  ]);

  const sourcesUsed = [];
  const rawQuakes = [];
  for (const [name, res] of [
    ['AFAD', afadRes],
    ['Kandilli (KOERİ)', koeriRes],
    ['EMSC SeismicPortal', emscRes],
  ]) {
    if (res.status === 'fulfilled') {
      rawQuakes.push(...res.value);
      sourcesUsed.push(name);
    } else {
      console.warn(`[WARN] ${name} alınamadı:`, res.reason?.message || res.reason);
    }
  }

  const earthquakes = deduplicateEarthquakes(rawQuakes);

  const mgmWarnings =
    mgmRes.status === 'fulfilled'
      ? mgmRes.value
      : {
          generatedAt: new Date().toISOString(),
          source: 'MGM MeteoUYARI',
          count: 0,
          warnings: [],
        };
  if (mgmRes.status === 'fulfilled') sourcesUsed.push('MGM MeteoUYARI');
  else console.warn('[WARN] MGM MeteoUYARI alınamadı:', mgmRes.reason?.message || mgmRes.reason);

  const dams = damsRes.status === 'fulfilled' ? damsRes.value : { type: 'FeatureCollection', features: [] };
  if (damsRes.status === 'fulfilled') sourcesUsed.push('Baraj Doluluk (Belediye/DSİ)');
  else console.warn('[WARN] Baraj verisi alınamadı:', damsRes.reason?.message || damsRes.reason);

  const airStations =
    airRes.status === 'fulfilled' ? airRes.value : { type: 'FeatureCollection', features: [] };
  if (airRes.status === 'fulfilled') sourcesUsed.push('ÇŞİDB Hava İzleme (SİM)');
  else console.warn('[WARN] ÇŞİDB Hava İzleme alınamadı:', airRes.reason?.message || airRes.reason);

  await fs.mkdir(OUT_DIR, { recursive: true });
  await Promise.all([
    fs.writeFile(
      path.join(OUT_DIR, 'earthquakes.geojson'),
      JSON.stringify({ type: 'FeatureCollection', features: earthquakes }, null, 2)
    ),
    fs.writeFile(path.join(OUT_DIR, 'mgm_warnings.json'), JSON.stringify(mgmWarnings, null, 2)),
    fs.writeFile(path.join(OUT_DIR, 'dams.geojson'), JSON.stringify(dams)),
    fs.writeFile(path.join(OUT_DIR, 'air_stations.geojson'), JSON.stringify(airStations)),
    fs.writeFile(
      path.join(OUT_DIR, 'meta.json'),
      JSON.stringify(
        {
          generatedAt: new Date().toISOString(),
          isSeedData: false,
          counts: {
            earthquakes: earthquakes.length,
            mgmWarnings: mgmWarnings.count,
            dams: dams.features.length,
            airStations: airStations.features.length,
          },
          sources: sourcesUsed,
        },
        null,
        2
      )
    ),
  ]);

  console.log(
    `Tamamlandı -> Deprem: ${earthquakes.length}, MGM Uyarı: ${mgmWarnings.count}, Baraj İl: ${dams.features.length}, Hava İst.: ${airStations.features.length}`
  );
}

const isCli = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isCli) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
