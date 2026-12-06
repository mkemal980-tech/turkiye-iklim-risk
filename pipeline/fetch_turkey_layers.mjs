#!/usr/bin/env node
/**
 * Türkiye'ye Özgü Sabit Vektör Katmanları Üreticisi
 * 1) GEM / MTA Türkiye Diri Fay Hatları -> public/data/layers/turkey_active_faults.geojson
 * 2) 81 İl İdari Sınırları -> public/data/layers/turkey_provinces.geojson
 *
 * Kullanım: node pipeline/fetch_turkey_layers.mjs
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const OUT_DIR = path.resolve(ROOT_DIR, 'public/data/layers');

const TR_BBOX = { minLon: 25.4, minLat: 35.6, maxLon: 45.2, maxLat: 42.4 };

const PROVINCE_LIST = [
  [1, 'Adana', 'Akdeniz'], [2, 'Adıyaman', 'Güneydoğu Anadolu'], [3, 'Afyonkarahisar', 'Ege'],
  [4, 'Ağrı', 'Doğu Anadolu'], [5, 'Amasya', 'Karadeniz'], [6, 'Ankara', 'İç Anadolu'],
  [7, 'Antalya', 'Akdeniz'], [8, 'Artvin', 'Karadeniz'], [9, 'Aydın', 'Ege'],
  [10, 'Balıkesir', 'Marmara'], [11, 'Bilecik', 'Marmara'], [12, 'Bingöl', 'Doğu Anadolu'],
  [13, 'Bitlis', 'Doğu Anadolu'], [14, 'Bolu', 'Karadeniz'], [15, 'Burdur', 'Akdeniz'],
  [16, 'Bursa', 'Marmara'], [17, 'Çanakkale', 'Marmara'], [18, 'Çankırı', 'İç Anadolu'],
  [19, 'Çorum', 'Karadeniz'], [20, 'Denizli', 'Ege'], [21, 'Diyarbakır', 'Güneydoğu Anadolu'],
  [22, 'Edirne', 'Marmara'], [23, 'Elazığ', 'Doğu Anadolu'], [24, 'Erzincan', 'Doğu Anadolu'],
  [25, 'Erzurum', 'Doğu Anadolu'], [26, 'Eskişehir', 'İç Anadolu'], [27, 'Gaziantep', 'Güneydoğu Anadolu'],
  [28, 'Giresun', 'Karadeniz'], [29, 'Gümüşhane', 'Karadeniz'], [30, 'Hakkâri', 'Doğu Anadolu'],
  [31, 'Hatay', 'Akdeniz'], [32, 'Isparta', 'Akdeniz'], [33, 'Mersin', 'Akdeniz'],
  [34, 'İstanbul', 'Marmara'], [35, 'İzmir', 'Ege'], [36, 'Kars', 'Doğu Anadolu'],
  [37, 'Kastamonu', 'Karadeniz'], [38, 'Kayseri', 'İç Anadolu'], [39, 'Kırklareli', 'Marmara'],
  [40, 'Kırşehir', 'İç Anadolu'], [41, 'Kocaeli', 'Marmara'], [42, 'Konya', 'İç Anadolu'],
  [43, 'Kütahya', 'Ege'], [44, 'Malatya', 'Doğu Anadolu'], [45, 'Manisa', 'Ege'],
  [46, 'Kahramanmaraş', 'Akdeniz'], [47, 'Mardin', 'Güneydoğu Anadolu'], [48, 'Muğla', 'Ege'],
  [49, 'Muş', 'Doğu Anadolu'], [50, 'Nevşehir', 'İç Anadolu'], [51, 'Niğde', 'İç Anadolu'],
  [52, 'Ordu', 'Karadeniz'], [53, 'Rize', 'Karadeniz'], [54, 'Sakarya', 'Marmara'],
  [55, 'Samsun', 'Karadeniz'], [56, 'Siirt', 'Güneydoğu Anadolu'], [57, 'Sinop', 'Karadeniz'],
  [58, 'Sivas', 'İç Anadolu'], [59, 'Tekirdağ', 'Marmara'], [60, 'Tokat', 'Karadeniz'],
  [61, 'Trabzon', 'Karadeniz'], [62, 'Tunceli', 'Doğu Anadolu'], [63, 'Şanlıurfa', 'Güneydoğu Anadolu'],
  [64, 'Uşak', 'Ege'], [65, 'Van', 'Doğu Anadolu'], [66, 'Yozgat', 'İç Anadolu'],
  [67, 'Zonguldak', 'Karadeniz'], [68, 'Aksaray', 'İç Anadolu'], [69, 'Bayburt', 'Karadeniz'],
  [70, 'Karaman', 'İç Anadolu'], [71, 'Kırıkkale', 'İç Anadolu'], [72, 'Batman', 'Güneydoğu Anadolu'],
  [73, 'Şırnak', 'Güneydoğu Anadolu'], [74, 'Bartın', 'Karadeniz'], [75, 'Ardahan', 'Doğu Anadolu'],
  [76, 'Iğdır', 'Doğu Anadolu'], [77, 'Yalova', 'Marmara'], [78, 'Karabük', 'Karadeniz'],
  [79, 'Kilis', 'Güneydoğu Anadolu'], [80, 'Osmaniye', 'Akdeniz'], [81, 'Düzce', 'Karadeniz'],
];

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
    .replace(/[^a-z0-9]/g, '');
}

const NAME_ALIASES = {
  afyon: 'afyonkarahisar',
  icel: 'mersin',
  kmaras: 'kahramanmaras',
  kahramanmaras: 'kahramanmaras',
  zonguldak: 'zonguldak',
  urfa: 'sanliurfa',
  antep: 'gaziantep',
  maras: 'kahramanmaras',
};

function roundCoords(coords, decimals = 4) {
  if (!Array.isArray(coords)) return coords;
  if (typeof coords[0] === 'number') {
    const f = 10 ** decimals;
    return [Math.round(coords[0] * f) / f, Math.round(coords[1] * f) / f];
  }
  return coords.map((c) => roundCoords(c, decimals));
}

function geometryHitsBbox(geom) {
  if (!geom?.coordinates) return false;
  let hit = false;
  const scan = (c) => {
    if (hit) return;
    if (typeof c[0] === 'number') {
      const [lon, lat] = c;
      if (lon >= TR_BBOX.minLon && lon <= TR_BBOX.maxLon && lat >= TR_BBOX.minLat && lat <= TR_BBOX.maxLat) {
        hit = true;
      }
      return;
    }
    for (const child of c) scan(child);
  };
  scan(geom.coordinates);
  return hit;
}

function parseSlipRateNum(raw) {
  if (!raw) return null;
  const matches = String(raw).match(/[\d.]+/g);
  if (!matches) return null;
  const nums = matches.map(Number).filter(Number.isFinite);
  if (!nums.length) return null;
  return nums.length >= 2 ? (nums[0] + nums[1]) / 2 : nums[0];
}

async function buildActiveFaults() {
  console.log('[1/2] GEM / MTA Türkiye Diri Fay Hatları indiriliyor...');
  const url =
    'https://raw.githubusercontent.com/GEMScienceTools/gem-global-active-faults/master/geojson/gem_active_faults.geojson';
  const res = await fetch(url, { signal: AbortSignal.timeout(45000) });
  if (!res.ok) throw new Error(`HTTP ${res.status} (${url})`);
  const data = await res.json();

  const features = [];
  for (const f of data.features || []) {
    if (!geometryHitsBbox(f.geometry)) continue;
    const p = f.properties || {};
    features.push({
      type: 'Feature',
      geometry: {
        type: f.geometry.type,
        coordinates: roundCoords(f.geometry.coordinates, 4),
      },
      properties: {
        name: p.name || p.fault_name || 'İsimsiz Diri Fay Segmenti',
        slip_type: p.slip_type || 'Bilinmiyor',
        net_slip_rate: p.net_slip_rate || null,
        slip_rate_mm: parseSlipRateNum(p.net_slip_rate),
        average_dip: p.average_dip || null,
        catalog_name: p.catalog_name || 'GEM / EMME / MTA',
      },
    });
  }

  const outPath = path.join(OUT_DIR, 'turkey_active_faults.geojson');
  const json = JSON.stringify({ type: 'FeatureCollection', features });
  await fs.writeFile(outPath, json);
  console.log(`  Kaydedildi: ${outPath} (${features.length} fay segmenti, ${(json.length / 1024).toFixed(1)} KB)`);
}

async function buildProvinces() {
  console.log('[2/2] Türkiye 81 İl Sınırı GeoJSON indiriliyor...');
  const url = 'https://raw.githubusercontent.com/cihadturhan/tr-geojson/master/geo/tr-cities-utf8.json';
  const res = await fetch(url, { signal: AbortSignal.timeout(30000) });
  if (!res.ok) throw new Error(`HTTP ${res.status} (${url})`);
  const data = await res.json();

  const lookup = new Map();
  for (const [plate, name, region] of PROVINCE_LIST) {
    lookup.set(normTr(name), { plate, name, region });
  }

  const features = [];
  for (const f of data.features || []) {
    const rawName = f.properties?.name || f.properties?.NAME_1 || '';
    const key = NAME_ALIASES[normTr(rawName)] ?? normTr(rawName);
    const rec = lookup.get(key);
    if (!rec) {
      console.warn(`  [WARN] İl eşleşmedi: ${rawName}`);
      continue;
    }
    features.push({
      type: 'Feature',
      geometry: {
        type: f.geometry.type,
        coordinates: roundCoords(f.geometry.coordinates, 4),
      },
      properties: {
        plate: rec.plate,
        name: rec.name,
        region: rec.region,
      },
    });
  }

  features.sort((a, b) => a.properties.plate - b.properties.plate);
  const outPath = path.join(OUT_DIR, 'turkey_provinces.geojson');
  const json = JSON.stringify({ type: 'FeatureCollection', features });
  await fs.writeFile(outPath, json);
  console.log(`  Kaydedildi: ${outPath} (${features.length} il, ${(json.length / 1024).toFixed(1)} KB)`);
}

async function main() {
  await fs.mkdir(OUT_DIR, { recursive: true });
  await buildActiveFaults();
  await buildProvinces();
  console.log('Türkiye vektör katmanları tamamlandı.');
}

main().catch((err) => {
  console.error('HATA:', err);
  process.exit(1);
});
