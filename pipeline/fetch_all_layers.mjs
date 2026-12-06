#!/usr/bin/env node
/**
 * Türkiye İklim & Afet Risk Katmanları Veri Hattı
 * Gerçek açık bilimsel veri kaynaklarından Türkiye (25.5°D–45.0°D, 35.8°K–42.2°K)
 * için COG (.tif), şeffaf PNG bindirmeleri (.png) ve GeoJSON üretir.
 *
 * Kullanım:
 *   node pipeline/fetch_all_layers.mjs [--step=fetch|process|all]
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const OUT_DIR = path.resolve(ROOT_DIR, 'public/data/layers');
const RAW_DIR = path.resolve(ROOT_DIR, '.tmp_layers_raw');
const PALETTES_DIR = path.resolve(__dirname, 'palettes');

const BBOX = { minLon: 25.5, minLat: 35.8, maxLon: 45.0, maxLat: 42.2 };

const stepArg = process.argv.find((a) => a.startsWith('--step='))?.split('=')[1] ?? 'all';
const FORCE = process.argv.includes('--force');
const DO_FETCH = stepArg === 'all' || stepArg === 'fetch';
const DO_PROCESS = stepArg === 'all' || stepArg === 'process';

function runCmd(cmd, args) {
  execFileSync(cmd, args, { stdio: 'inherit' });
}

async function fileExists(p) {
  try {
    await fs.access(p);
    return true;
  } catch {
    return false;
  }
}

async function fetchWithRetry(url, opts = {}, retries = 5) {
  let lastErr;
  for (let i = 0; i < retries; i++) {
    try {
      const res = await fetch(url, {
        ...opts,
        signal: AbortSignal.timeout(opts.timeoutMs ?? 60000),
      });
      if (res.status === 429) {
        const waitMs = 62000;
        console.log(`  HTTP 429 limitine ulaşıldı, ${waitMs / 1000} sn bekleniyor...`);
        await new Promise((r) => setTimeout(r, waitMs));
        continue;
      }
      if (!res.ok) {
        const body = await res.text().catch(() => '');
        throw new Error(`HTTP ${res.status} (${url}): ${body.slice(0, 200)}`);
      }
      return res;
    } catch (err) {
      lastErr = err;
      if (i < retries - 1) {
        await new Promise((r) => setTimeout(r, 2000 * (i + 1)));
      }
    }
  }
  throw lastErr;
}

// ============================================================================
// 1. WRI Aqueduct 4.0 Water Stress (ArcGIS FeatureServer -> GeoJSON)
// ============================================================================
async function fetchAqueduct() {
  const outRaw = path.join(RAW_DIR, 'aqueduct_water_stress_tr.geojson');
  if (!FORCE && (await fileExists(outRaw))) {
    console.log('\n[Fetch 1/5] WRI Aqueduct 4.0 zaten mevcut, atlanıyor.');
    return;
  }
  console.log('\n[Fetch 1/5] WRI Aqueduct 4.0 (Baseline Annual)...');
  const itemRes = await fetchWithRetry(
    'https://www.arcgis.com/sharing/rest/content/items/c784f4ebddaf43c8b816612fb62e7e5b?f=json'
  );
  const item = await itemRes.json();
  const baseUrl = item.url;
  if (!baseUrl) throw new Error('Aqueduct FeatureServer URL bulunamadı');

  const features = [];
  let offset = 0;
  const pageSize = 500;

  while (true) {
    const params = new URLSearchParams({
      where: '1=1',
      geometry: `${BBOX.minLon},${BBOX.minLat},${BBOX.maxLon},${BBOX.maxLat}`,
      geometryType: 'esriGeometryEnvelope',
      inSR: '4326',
      spatialRel: 'esriSpatialRelIntersects',
      outSR: '4326',
      outFields: 'OBJECTID,pfaf_id,gid_0,name_0,name_1,bws_raw,bws_score,bws_cat,bws_label,area_km2',
      geometryPrecision: '3',
      maxAllowableOffset: '0.008',
      resultOffset: String(offset),
      resultRecordCount: String(pageSize),
      f: 'geojson',
    });
    const res = await fetchWithRetry(`${baseUrl}/1/query?${params.toString()}`);
    const page = await res.json();
    const batch = page.features || [];
    features.push(...batch);
    console.log(`  Aqueduct sayfa offset=${offset}: ${batch.length} havza`);
    if (!page.properties?.exceededTransferLimit || batch.length === 0) break;
    offset += batch.length;
  }

  const collection = { type: 'FeatureCollection', features };
  await fs.writeFile(
    path.join(RAW_DIR, 'aqueduct_water_stress_tr.geojson'),
    JSON.stringify(collection)
  );
  console.log(`  Toplam ${features.length} havza kaydedildi.`);
}

function processAqueduct() {
  console.log('\n[Process 1/5] WRI Aqueduct 4.0 GeoJSON (Türkiye havzaları)...');
  return (async () => {
    const rawPath = path.join(RAW_DIR, 'aqueduct_water_stress_tr.geojson');
    const raw = JSON.parse(await fs.readFile(rawPath, 'utf8'));
    const trOnly = {
      type: 'FeatureCollection',
      features: raw.features.filter((f) => {
        const gid = f.properties?.gid_0;
        const name0 = (f.properties?.name_0 || '').toLowerCase();
        return gid === 'TUR' || name0.includes('turkey') || name0.includes('türkiye');
      }),
    };
    const outPath = path.join(OUT_DIR, 'aqueduct_water_stress_tr.geojson');
    await fs.writeFile(outPath, JSON.stringify(trOnly));
    await fs.writeFile(path.join(RAW_DIR, 'turkey_mask.geojson'), JSON.stringify(trOnly));
    console.log(`  Kaydedildi: ${outPath} (${trOnly.features.length} Türkiye havzası)`);
  })();
}

// ============================================================================
// 2. EFEHR / ETH Zurich ESHM20 PGA (475y)
// ============================================================================
async function fetchEshm20() {
  const outRaw = path.join(RAW_DIR, 'efehr_tr.json');
  if (!FORCE && (await fileExists(outRaw))) {
    console.log('\n[Fetch 2/5] EFEHR ESHM20 zaten mevcut, atlanıyor.');
    return;
  }
  console.log('\n[Fetch 2/5] EFEHR ESHM20 PGA (475 yıllık dönüş periyodu)...');
  const url =
    `https://efehr-services.ethz.ch/hazard/api/v1/maps/area` +
    `?lon_min=${BBOX.minLon}&lat_min=${BBOX.minLat}&lon_max=${BBOX.maxLon}&lat_max=${BBOX.maxLat}` +
    `&modelid=81&imt=PGA&poe=0.002103&timespan=1`;
  const res = await fetchWithRetry(url, { timeoutMs: 60000 });
  const text = await res.text();
  await fs.writeFile(path.join(RAW_DIR, 'efehr_tr.json'), text);
  console.log(`  EFEHR JSON kaydedildi (${(text.length / 1e6).toFixed(2)} MB).`);
}

async function processEshm20() {
  console.log('\n[Process 2/5] EFEHR ESHM20 COG + PNG üretiliyor...');
  const raw = JSON.parse(await fs.readFile(path.join(RAW_DIR, 'efehr_tr.json'), 'utf8'));
  const med = (raw.points || []).filter(
    (p) => p.aggregation_type === 'ordinal' && p.aggregation_level === 0.5
  );
  if (med.length < 100) throw new Error(`Beklenmeyen EFEHR nokta sayısı: ${med.length}`);

  const lons = [...new Set(med.map((p) => Number(p.lon.toFixed(7))))].sort((a, b) => a - b);
  const lats = [...new Set(med.map((p) => Number(p.lat.toFixed(7))))].sort((a, b) => a - b);

  // Build exact regular grid (step ~0.1°)
  const dx = Number((lons[1] - lons[0]).toFixed(6));
  const dy = Number((lats[1] - lats[0]).toFixed(6));
  const minLon = lons[0];
  const minLat = lats[0];
  const ncols = Math.round((lons[lons.length - 1] - minLon) / dx) + 1;
  const nrows = Math.round((lats[lats.length - 1] - minLat) / dy) + 1;

  const grid = Array.from({ length: nrows }, () => new Array(ncols).fill(-9999));
  for (const p of med) {
    const col = Math.round((p.lon - minLon) / dx);
    const rowFromBottom = Math.round((p.lat - minLat) / dy);
    const row = nrows - 1 - rowFromBottom;
    if (row >= 0 && row < nrows && col >= 0 && col < ncols) {
      grid[row][col] = Number(p.value.toFixed(5));
    }
  }

  const ascPath = path.join(RAW_DIR, 'eshm20_pga.asc');
  const prjPath = path.join(RAW_DIR, 'eshm20_pga.prj');
  const header = [
    `ncols ${ncols}`,
    `nrows ${nrows}`,
    `xllcenter ${minLon}`,
    `yllcenter ${minLat}`,
    `cellsize ${dx}`,
    `NODATA_value -9999`,
  ].join('\n');
  const body = grid.map((r) => r.join(' ')).join('\n');
  await fs.writeFile(ascPath, `${header}\n${body}\n`);
  await fs.writeFile(
    prjPath,
    'GEOGCS["WGS 84",DATUM["WGS_1984",SPHEROID["WGS 84",6378137,298.257223563]],PRIMEM["Greenwich",0],UNIT["degree",0.0174532925199433]]'
  );

  const cogOut = path.join(OUT_DIR, 'eshm20_pga_tr.tif');
  const tmpColor = path.join(RAW_DIR, 'eshm20_pga_color.tif');
  const pngOut = path.join(OUT_DIR, 'eshm20_pga_tr.png');

  runCmd('gdalwarp', [
    '-overwrite',
    '-s_srs', 'EPSG:4326',
    '-t_srs', 'EPSG:3857',
    '-te', String(BBOX.minLon), String(BBOX.minLat), String(BBOX.maxLon), String(BBOX.maxLat),
    '-te_srs', 'EPSG:4326',
    '-ts', '1600', '676',
    '-r', 'bilinear',
    '-dstnodata', '-9999',
    '-of', 'COG',
    '-co', 'COMPRESS=DEFLATE',
    ascPath,
    cogOut,
  ]);

  runCmd('gdaldem', [
    'color-relief',
    cogOut,
    path.join(PALETTES_DIR, 'seismic_pga.txt'),
    tmpColor,
    '-alpha',
  ]);
  runCmd('gdal_translate', ['-of', 'PNG', tmpColor, pngOut]);
  console.log(`  Üretildi: ${cogOut} ve ${pngOut}`);
}

// ============================================================================
// 3. Hasan et al. 2023 Zemin Çökmesi (HydroShare Prediction_results.zip)
// ============================================================================
async function extractRemoteZipEntry(url, targetName, outPath) {
  const r0 = await fetchWithRetry(url, { headers: { Range: 'bytes=0-1' } });
  const len = Number(r0.headers.get('content-range').split('/')[1]);
  const tailSize = Math.min(65558, len);
  const tailBuf = Buffer.from(
    await (
      await fetchWithRetry(url, { headers: { Range: `bytes=${len - tailSize}-${len - 1}` } })
    ).arrayBuffer()
  );
  let eocd = -1;
  for (let i = tailBuf.length - 22; i >= 0; i--) {
    if (tailBuf.readUInt32LE(i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error('ZIP EOCD bulunamadı');
  const cdSize = tailBuf.readUInt32LE(eocd + 12);
  const cdOffset = tailBuf.readUInt32LE(eocd + 16);
  const cd = Buffer.from(
    await (
      await fetchWithRetry(url, { headers: { Range: `bytes=${cdOffset}-${cdOffset + cdSize - 1}` } })
    ).arrayBuffer()
  );
  let pos = 0;
  while (pos + 46 <= cd.length) {
    if (cd.readUInt32LE(pos) !== 0x02014b50) break;
    const method = cd.readUInt16LE(pos + 10);
    const compSize = cd.readUInt32LE(pos + 20);
    const fnLen = cd.readUInt16LE(pos + 28);
    const exLen = cd.readUInt16LE(pos + 30);
    const cmLen = cd.readUInt16LE(pos + 32);
    const localOff = cd.readUInt32LE(pos + 42);
    const name = cd.subarray(pos + 46, pos + 46 + fnLen).toString('utf8');
    if (name === targetName) {
      const hdrRes = await fetchWithRetry(url, {
        headers: { Range: `bytes=${localOff}-${localOff + 29}` },
      });
      const hdr = Buffer.from(await hdrRes.arrayBuffer());
      const lFnLen = hdr.readUInt16LE(26);
      const lExLen = hdr.readUInt16LE(28);
      const dataStart = localOff + 30 + lFnLen + lExLen;
      const dataRes = await fetchWithRetry(url, {
        headers: { Range: `bytes=${dataStart}-${dataStart + compSize - 1}` },
        timeoutMs: 120000,
      });
      const comp = Buffer.from(await dataRes.arrayBuffer());
      const raw = method === 0 ? comp : zlib.inflateRawSync(comp);
      await fs.writeFile(outPath, raw);
      console.log(`  ${name} indirildi (${(comp.length / 1e6).toFixed(2)} MB -> ${(raw.length / 1e6).toFixed(2)} MB)`);
      return;
    }
    pos += 46 + fnLen + exLen + cmLen;
  }
  throw new Error(`ZIP içinde bulunamadı: ${targetName}`);
}

async function fetchSubsidence() {
  const outRaw = path.join(RAW_DIR, 'Final_subsidence_prediction.tif');
  if (!FORCE && (await fileExists(outRaw))) {
    console.log('\n[Fetch 3/5] Zemin Çökmesi zaten mevcut, atlanıyor.');
    return;
  }
  console.log('\n[Fetch 3/5] Hasan et al. 2023 Zemin Çökmesi (HydroShare)...');
  await extractRemoteZipEntry(
    'https://www.hydroshare.org/resource/dc7c5bfb3a86479b889d3b30ab0e4ef7/data/contents/Prediction_results.zip/',
    'Final_subsidence_prediction.tif',
    path.join(RAW_DIR, 'Final_subsidence_prediction.tif')
  );
}

function processSubsidence() {
  console.log('\n[Process 3/5] Zemin Çökmesi COG + PNG üretiliyor...');
  const rawTif = path.join(RAW_DIR, 'Final_subsidence_prediction.tif');
  const cogOut = path.join(OUT_DIR, 'subsidence_tr.tif');
  const tmpColor = path.join(RAW_DIR, 'subsidence_color.tif');
  const pngOut = path.join(OUT_DIR, 'subsidence_tr.png');

  runCmd('gdalwarp', [
    '-overwrite',
    '-te', String(BBOX.minLon), String(BBOX.minLat), String(BBOX.maxLon), String(BBOX.maxLat),
    '-te_srs', 'EPSG:4326',
    '-t_srs', 'EPSG:3857',
    '-dstnodata', '-9999',
    '-of', 'COG',
    '-co', 'COMPRESS=DEFLATE',
    rawTif,
    cogOut,
  ]);
  runCmd('gdaldem', [
    'color-relief',
    cogOut,
    path.join(PALETTES_DIR, 'subsidence_tr.txt'),
    tmpColor,
    '-alpha',
  ]);
  runCmd('gdal_translate', ['-of', 'PNG', tmpColor, pngOut]);
  console.log(`  Üretildi: ${cogOut} ve ${pngOut}`);
}

// ============================================================================
// 4. JRC / Copernicus Global 100-Year Flood Hazard (floodMapGL_rp100y.zip)
// ============================================================================
async function fetchFlood100y() {
  const zipPath = path.join(RAW_DIR, 'floodMapGL_rp100y.zip');
  if (!FORCE && (await fileExists(zipPath))) {
    console.log('\n[Fetch 4/5] Taşkın 100y ZIP zaten mevcut, atlanıyor.');
    return;
  }
  console.log('\n[Fetch 4/5] JRC / Copernicus 100 Yıllık Taşkın Derinliği...');
  const url = 'https://jeodpp.jrc.ec.europa.eu/ftp/jrc-opendata/FLOODS/GlobalMaps/floodMapGL_rp100y.zip';
  const res = await fetchWithRetry(url, { timeoutMs: 180000 });
  const buf = Buffer.from(await res.arrayBuffer());
  await fs.writeFile(zipPath, buf);
  console.log(`  floodMapGL_rp100y.zip indirildi (${(buf.length / 1e6).toFixed(2)} MB).`);
}

function processFlood100y() {
  console.log('\n[Process 4/5] 100 Yıllık Taşkın COG + PNG üretiliyor...');
  const zipPath = path.join(RAW_DIR, 'floodMapGL_rp100y.zip');
  const vsiInput = `/vsizip/${zipPath}/floodMapGL_rp100y.tif`;
  const cogOut = path.join(OUT_DIR, 'flood_100y_tr.tif');
  const tmpColor = path.join(RAW_DIR, 'flood_100y_color.tif');
  const pngOut = path.join(OUT_DIR, 'flood_100y_tr.png');

  runCmd('gdalwarp', [
    '-overwrite',
    '-te', String(BBOX.minLon), String(BBOX.minLat), String(BBOX.maxLon), String(BBOX.maxLat),
    '-te_srs', 'EPSG:4326',
    '-t_srs', 'EPSG:3857',
    '-r', 'max',
    '-dstnodata', '-9999',
    '-of', 'COG',
    '-co', 'COMPRESS=DEFLATE',
    vsiInput,
    cogOut,
  ]);
  runCmd('gdaldem', [
    'color-relief',
    cogOut,
    path.join(PALETTES_DIR, 'flood_depth.txt'),
    tmpColor,
    '-alpha',
  ]);
  runCmd('gdal_translate', ['-of', 'PNG', tmpColor, pngOut]);
  console.log(`  Üretildi: ${cogOut} ve ${pngOut}`);
}

// ============================================================================
// 5. WorldClim v2.1 / CMIP6 SSP5-8.5 (EC-Earth3-Veg 2041–2060 vs 1970–2000)
// ============================================================================
async function fetchCmip6() {
  const futPath = path.join(RAW_DIR, 'wc2.1_10m_tmax_EC-Earth3-Veg_ssp585_2041-2060.tif');
  const histZipPath = path.join(RAW_DIR, 'wc2.1_10m_tmax.zip');

  if (!FORCE && (await fileExists(futPath)) && (await fileExists(histZipPath))) {
    console.log('\n[Fetch 5/5] WorldClim CMIP6 dosyaları zaten mevcut, atlanıyor.');
    return;
  }

  console.log('\n[Fetch 5/5] WorldClim v2.1 CMIP6 SSP5-8.5 (EC-Earth3-Veg 2041–2060 & 1970–2000)...');
  if (FORCE || !(await fileExists(futPath))) {
    const futUrl =
      'https://geodata.ucdavis.edu/cmip6/10m/EC-Earth3-Veg/ssp585/wc2.1_10m_tmax_EC-Earth3-Veg_ssp585_2041-2060.tif';
    const res = await fetchWithRetry(futUrl, { timeoutMs: 180000 });
    const buf = Buffer.from(await res.arrayBuffer());
    await fs.writeFile(futPath, buf);
    console.log(`  Gelecek SSP5-8.5 indirildi (${(buf.length / 1e6).toFixed(2)} MB).`);
  }

  if (FORCE || !(await fileExists(histZipPath))) {
    const histUrl = 'https://geodata.ucdavis.edu/climate/worldclim/2_1/base/wc2.1_10m_tmax.zip';
    const res = await fetchWithRetry(histUrl, { timeoutMs: 240000 });
    const buf = Buffer.from(await res.arrayBuffer());
    await fs.writeFile(histZipPath, buf);
    console.log(`  Tarihsel baz (1970–2000) indirildi (${(buf.length / 1e6).toFixed(2)} MB).`);
  }
}

function parseAsciiGrid(text) {
  const lines = text.trim().split(/\r?\n/);
  const headerLines = [];
  const rows = [];
  let nodata = -9999;
  const headerRe = /^(ncols|nrows|xllcorner|xllcenter|yllcorner|yllcenter|cellsize|dx|dy|nodata_value)\b/i;
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    if (headerRe.test(trimmed)) {
      headerLines.push(trimmed);
      if (trimmed.toLowerCase().startsWith('nodata_value')) {
        nodata = Number(trimmed.split(/\s+/)[1]);
      }
    } else {
      rows.push(trimmed.split(/\s+/).map(Number));
    }
  }
  return { headerLines, rows, nodata };
}

async function processCmip6() {
  console.log('\n[Process 5/5] WorldClim CMIP6 SSP5-8.5 2050 Sıcaklık Artışı COG + PNG üretiliyor...');
  const futPath = path.join(RAW_DIR, 'wc2.1_10m_tmax_EC-Earth3-Veg_ssp585_2041-2060.tif');
  const histZipPath = path.join(RAW_DIR, 'wc2.1_10m_tmax.zip');

  const summerBands = [6, 7, 8];
  const futGrids = [];
  const histGrids = [];

  for (const b of summerBands) {
    const fAsc = path.join(RAW_DIR, `wc_fut_${b}.asc`);
    runCmd('gdal_translate', [
      '-q',
      '-b', String(b),
      '-projwin', '25.0', '42.7', '45.5', '35.3',
      '-of', 'AAIGrid',
      futPath,
      fAsc,
    ]);
    futGrids.push(parseAsciiGrid(await fs.readFile(fAsc, 'utf8')));

    const mm = String(b).padStart(2, '0');
    const hAsc = path.join(RAW_DIR, `wc_hist_${mm}.asc`);
    runCmd('gdal_translate', [
      '-q',
      '-projwin', '25.0', '42.7', '45.5', '35.3',
      '-of', 'AAIGrid',
      `/vsizip/${histZipPath}/wc2.1_10m_tmax_${mm}.tif`,
      hAsc,
    ]);
    histGrids.push(parseAsciiGrid(await fs.readFile(hAsc, 'utf8')));
  }

  const nrows = futGrids[0].rows.length;
  const ncols = futGrids[0].rows[0].length;
  const deltaRows = [];
  let minD = Infinity;
  let maxD = -Infinity;

  for (let r = 0; r < nrows; r++) {
    const rowOut = new Array(ncols);
    for (let c = 0; c < ncols; c++) {
      let valid = true;
      let futSum = 0;
      let histSum = 0;
      for (let k = 0; k < 3; k++) {
        const fv = futGrids[k].rows[r][c];
        const hv = histGrids[k].rows[r][c];
        if (
          !Number.isFinite(fv) ||
          !Number.isFinite(hv) ||
          fv === futGrids[k].nodata ||
          hv === histGrids[k].nodata ||
          fv < -100 ||
          hv < -100
        ) {
          valid = false;
          break;
        }
        futSum += fv;
        histSum += hv;
      }
      if (!valid) {
        rowOut[c] = -9999;
      } else {
        const d = Number(((futSum - histSum) / 3).toFixed(3));
        rowOut[c] = d;
        if (d < minD) minD = d;
        if (d > maxD) maxD = d;
      }
    }
    deltaRows.push(rowOut.join(' '));
  }

  console.log(`  Yaz (Haz–Ağu) sıcaklık farkı aralığı: ${minD.toFixed(2)} °C .. ${maxD.toFixed(2)} °C`);

  const headerOut = futGrids[0].headerLines
    .map((l) => (l.toLowerCase().startsWith('nodata_value') ? 'NODATA_value -9999' : l))
    .join('\n');
  const ascPath = path.join(RAW_DIR, 'cmip6_warming.asc');
  const prjPath = path.join(RAW_DIR, 'cmip6_warming.prj');
  await fs.writeFile(ascPath, `${headerOut}\n${deltaRows.join('\n')}\n`);
  await fs.writeFile(
    prjPath,
    'GEOGCS["WGS 84",DATUM["WGS_1984",SPHEROID["WGS 84",6378137,298.257223563]],PRIMEM["Greenwich",0],UNIT["degree",0.0174532925199433]]'
  );

  const cogOut = path.join(OUT_DIR, 'cmip6_warming_2050_tr.tif');
  const tmpColor = path.join(RAW_DIR, 'cmip6_color.tif');
  const pngOut = path.join(OUT_DIR, 'cmip6_warming_2050_tr.png');

  const warpArgs = [
    '-overwrite',
    '-s_srs', 'EPSG:4326',
    '-t_srs', 'EPSG:3857',
    '-te', String(BBOX.minLon), String(BBOX.minLat), String(BBOX.maxLon), String(BBOX.maxLat),
    '-te_srs', 'EPSG:4326',
    '-ts', '1200', '507',
    '-r', 'bilinear',
    '-dstnodata', '-9999',
    '-of', 'COG',
    '-co', 'COMPRESS=DEFLATE',
    ascPath,
    cogOut,
  ];
  runCmd('gdalwarp', warpArgs);
  runCmd('gdaldem', [
    'color-relief',
    cogOut,
    path.join(PALETTES_DIR, 'warming_delta.txt'),
    tmpColor,
    '-alpha',
  ]);
  runCmd('gdal_translate', ['-of', 'PNG', tmpColor, pngOut]);
  console.log(`  Üretildi: ${cogOut} ve ${pngOut}`);
}

// ============================================================================
// Bounds & Metadata Summary
// ============================================================================
async function writeMeta() {
  const files = ['eshm20_pga_tr.tif', 'subsidence_tr.tif', 'flood_100y_tr.tif', 'cmip6_warming_2050_tr.tif'];
  const bounds = {};
  for (const f of files) {
    const p = path.join(OUT_DIR, f);
    if (!(await fileExists(p))) continue;
    const info = JSON.parse(execFileSync('gdalinfo', ['-json', p], { encoding: 'utf8' }));
    const c = info.cornerCoordinates;
    // MapLibre image source expects [topLeft, topRight, bottomRight, bottomLeft] in [lon, lat]
    const wgs = info.wgs84Extent?.coordinates?.[0];
    // Note: transform EPSG:3857 corners accurately via wgs84Extent or gdaltransform
    const projCorners = [c.upperLeft, c.upperRight, c.lowerRight, c.lowerLeft].map(([x, y]) => {
      const lon = (x / 20037508.34) * 180;
      const lat = (Math.atan(Math.exp((y / 20037508.34) * Math.PI)) * 360) / Math.PI - 90;
      return [Number(lon.toFixed(6)), Number(lat.toFixed(6))];
    });
    bounds[f.replace(/\.tif$/, '.png')] = projCorners;
    void wgs;
  }
  await fs.writeFile(
    path.join(OUT_DIR, 'layers-meta.json'),
    JSON.stringify({ generatedAt: new Date().toISOString(), bounds }, null, 2)
  );
  console.log('\nMetadata kaydedildi:', path.join(OUT_DIR, 'layers-meta.json'));
}

async function main() {
  await fs.mkdir(OUT_DIR, { recursive: true });
  await fs.mkdir(RAW_DIR, { recursive: true });

  if (DO_FETCH) {
    await fetchAqueduct();
    await fetchEshm20();
    await fetchSubsidence();
    await fetchFlood100y();
    await fetchCmip6();
  }

  if (DO_PROCESS) {
    await processAqueduct();
    await processEshm20();
    processSubsidence();
    processFlood100y();
    await processCmip6();
    await writeMeta();
  }

  console.log('\nTüm katman işlemleri tamamlandı.');
}

main().catch((err) => {
  console.error('\nHATA:', err);
  process.exit(1);
});
