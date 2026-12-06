#!/usr/bin/env node
/**
 * Çoklu Ufuk (1, 5, 10, 20, 50 yıl) Fiziksel Risk Katmanları Veri Hattı
 * Gerçek açık bilimsel veri setlerini Türkiye sınırına (25.5°D–45.0°D, 35.8°K–42.2°K)
 * kırparak public/data/horizons/*.tif ve güncel WRI Aqueduct gelecek özelliklerini üretir.
 *
 * Kullanım:
 *   node pipeline/fetch_horizon_layers.mjs [--force]
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const LAYERS_DIR = path.resolve(ROOT_DIR, 'public/data/layers');
const OUT_DIR = path.resolve(ROOT_DIR, 'public/data/horizons');
const RAW_DIR = path.resolve(ROOT_DIR, '.tmp_layers_raw');

const BBOX = { minLon: 25.5, minLat: 35.8, maxLon: 45.0, maxLat: 42.2 };
const FORCE = process.argv.includes('--force');

const FUTURE_WS_FIELDS = [
  'bau30_ws_x_s',
  'bau30_ws_x_l',
  'bau50_ws_x_s',
  'bau50_ws_x_l',
  'bau80_ws_x_s',
  'bau80_ws_x_l',
  'pes30_ws_x_s',
  'pes30_ws_x_l',
  'pes50_ws_x_s',
  'pes50_ws_x_l',
  'pes80_ws_x_s',
  'pes80_ws_x_l',
];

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
        signal: AbortSignal.timeout(opts.timeoutMs ?? 120000),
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

async function downloadFileIfMissing(url, destPath, label) {
  if (!FORCE && (await fileExists(destPath))) {
    console.log(`  [Önbellek] ${label}`);
    return;
  }
  console.log(`  [İndiriliyor] ${label}...`);
  const res = await fetchWithRetry(url, { timeoutMs: 240000 });
  const buf = Buffer.from(await res.arrayBuffer());
  await fs.writeFile(destPath, buf);
  console.log(`  [Tamam] ${path.basename(destPath)} (${(buf.length / 1e6).toFixed(2)} MB)`);
}

// ============================================================================
// 1. WRI Aqueduct 4.0 Future Annual Water Stress (2030 / 2050 / 2080)
// ============================================================================
async function enrichAqueductFuture() {
  console.log('\n[1/4] WRI Aqueduct 4.0 Future Annual (2030/2050/2080) havzaları birleştiriliyor...');
  const aqPath = path.join(LAYERS_DIR, 'aqueduct_water_stress_tr.geojson');
  const aqGeo = JSON.parse(await fs.readFile(aqPath, 'utf8'));

  const itemRes = await fetchWithRetry(
    'https://www.arcgis.com/sharing/rest/content/items/c784f4ebddaf43c8b816612fb62e7e5b?f=json'
  );
  const item = await itemRes.json();
  const baseUrl = item.url;
  if (!baseUrl) throw new Error('Aqueduct FeatureServer URL bulunamadı');

  const byPfaf = new Map();
  let offset = 0;
  const pageSize = 500;

  while (true) {
    const params = new URLSearchParams({
      where: '1=1',
      geometry: `${BBOX.minLon},${BBOX.minLat},${BBOX.maxLon},${BBOX.maxLat}`,
      geometryType: 'esriGeometryEnvelope',
      inSR: '4326',
      spatialRel: 'esriSpatialRelIntersects',
      returnGeometry: 'false',
      outFields: `pfaf_id,${FUTURE_WS_FIELDS.join(',')}`,
      resultOffset: String(offset),
      resultRecordCount: String(pageSize),
      f: 'json',
    });
    const res = await fetchWithRetry(`${baseUrl}/0/query?${params.toString()}`);
    const page = await res.json();
    const batch = page.features || [];
    for (const feat of batch) {
      const attrs = feat.attributes;
      if (attrs && attrs.pfaf_id !== undefined && attrs.pfaf_id !== null) {
        byPfaf.set(Number(attrs.pfaf_id), attrs);
      }
    }
    if (!page.exceededTransferLimit || batch.length === 0) break;
    offset += batch.length;
  }

  let matched = 0;
  for (const feature of aqGeo.features) {
    const pfaf = Number(feature.properties?.pfaf_id);
    const future = byPfaf.get(pfaf);
    if (future) {
      matched += 1;
      for (const k of FUTURE_WS_FIELDS) {
        feature.properties[k] = future[k] ?? null;
      }
    }
  }

  const ratio = aqGeo.features.length ? matched / aqGeo.features.length : 0;
  console.log(`  WRI Future eşleşme: ${matched}/${aqGeo.features.length} (%${(ratio * 100).toFixed(1)})`);
  if (ratio < 0.8) {
    throw new Error(`WRI Aqueduct Future eşleşme oranı beklenenden düşük: %${(ratio * 100).toFixed(1)}`);
  }

  await fs.writeFile(aqPath, JSON.stringify(aqGeo));
  return { basinsTotal: aqGeo.features.length, basinsMatched: matched };
}

// ============================================================================
// 2. EFEHR / ETH Zurich ESHM20 50-Year Return Period PGA (PoE = 0.02 / year)
// ============================================================================
async function buildEshm20_50y() {
  console.log('\n[2/4] EFEHR ESHM20 50 yıllık dönüş periyodu PGA indiriliyor...');
  const rawJsonPath = path.join(RAW_DIR, 'efehr_50y_tr.json');
  if (FORCE || !(await fileExists(rawJsonPath))) {
    const url =
      `https://efehr-services.ethz.ch/hazard/api/v1/maps/area` +
      `?lon_min=${BBOX.minLon}&lat_min=${BBOX.minLat}&lon_max=${BBOX.maxLon}&lat_max=${BBOX.maxLat}` +
      `&modelid=81&imt=PGA&poe=0.02&timespan=1`;
    const res = await fetchWithRetry(url, { timeoutMs: 90000 });
    await fs.writeFile(rawJsonPath, await res.text());
  } else {
    console.log('  [Önbellek] efehr_50y_tr.json');
  }

  const raw = JSON.parse(await fs.readFile(rawJsonPath, 'utf8'));
  const med = (raw.points || []).filter(
    (p) => p.aggregation_type === 'ordinal' && p.aggregation_level === 0.5
  );
  if (med.length < 100) throw new Error(`Beklenmeyen EFEHR 50y nokta sayısı: ${med.length}`);

  const lons = [...new Set(med.map((p) => Number(p.lon.toFixed(7))))].sort((a, b) => a - b);
  const lats = [...new Set(med.map((p) => Number(p.lat.toFixed(7))))].sort((a, b) => a - b);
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

  const ascPath = path.join(RAW_DIR, 'eshm20_pga_50y.asc');
  const prjPath = path.join(RAW_DIR, 'eshm20_pga_50y.prj');
  const header = [
    `ncols ${ncols}`,
    `nrows ${nrows}`,
    `xllcenter ${minLon}`,
    `yllcenter ${minLat}`,
    `cellsize ${dx}`,
    `NODATA_value -9999`,
  ].join('\n');
  await fs.writeFile(ascPath, `${header}\n${grid.map((r) => r.join(' ')).join('\n')}\n`);
  await fs.writeFile(
    prjPath,
    'GEOGCS["WGS 84",DATUM["WGS_1984",SPHEROID["WGS 84",6378137,298.257223563]],PRIMEM["Greenwich",0],UNIT["degree",0.0174532925199433]]'
  );

  const cogOut = path.join(OUT_DIR, 'eshm20_pga_50y_tr.tif');
  runCmd('gdalwarp', [
    '-q',
    '-overwrite',
    '-s_srs', 'EPSG:4326',
    '-t_srs', 'EPSG:3857',
    '-te', String(BBOX.minLon), String(BBOX.minLat), String(BBOX.maxLon), String(BBOX.maxLat),
    '-te_srs', 'EPSG:4326',
    '-ts', '400', '169',
    '-r', 'bilinear',
    '-dstnodata', '-9999',
    '-of', 'COG',
    '-co', 'COMPRESS=DEFLATE',
    ascPath,
    cogOut,
  ]);
  console.log(`  Üretildi: ${cogOut}`);
}

// ============================================================================
// 3. EC JRC Global Flood Hazard (10y / 20y / 50y)
// ============================================================================
async function buildFloodReturnPeriods() {
  console.log('\n[3/4] EC JRC 10, 20 ve 50 yıllık taşkın katmanları indiriliyor...');
  for (const rp of [10, 20, 50]) {
    const zipName = `floodMapGL_rp${rp}y.zip`;
    const zipPath = path.join(RAW_DIR, zipName);
    await downloadFileIfMissing(
      `https://jeodpp.jrc.ec.europa.eu/ftp/jrc-opendata/FLOODS/GlobalMaps/${zipName}`,
      zipPath,
      `EC JRC Flood RP${rp}Y`
    );

    const vsiInput = `/vsizip/${zipPath}/floodMapGL_rp${rp}y.tif`;
    const cogOut = path.join(OUT_DIR, `flood_${rp}y_tr.tif`);
    runCmd('gdalwarp', [
      '-q',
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
    console.log(`  Üretildi: ${cogOut}`);
  }
}

// ============================================================================
// 4. WorldClim v2.1 CMIP6 (EC-Earth3-Veg ssp245 & ssp585 — 2030/2050/2070)
// ============================================================================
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

function isValidGridVal(val, nodata) {
  return Number.isFinite(val) && val !== nodata && val > -100;
}

async function readHistoricSum(histZipPath, prefix, bands) {
  const grids = [];
  for (const b of bands) {
    const mm = String(b).padStart(2, '0');
    const ascPath = path.join(RAW_DIR, `wc_hist_${prefix}_${mm}.asc`);
    if (FORCE || !(await fileExists(ascPath))) {
      runCmd('gdal_translate', [
        '-q',
        '-projwin', '25.0', '42.7', '45.5', '35.3',
        '-of', 'AAIGrid',
        `/vsizip/${histZipPath}/wc2.1_10m_${prefix}_${mm}.tif`,
        ascPath,
      ]);
    }
    grids.push(parseAsciiGrid(await fs.readFile(ascPath, 'utf8')));
  }
  return grids;
}

async function computeClimateAnomalyCog({
  futPath,
  histGrids,
  bands,
  mode, // 'tmax_delta' | 'prec_pct'
  outTifPath,
  tag,
}) {
  const futGrids = [];
  for (const b of bands) {
    const ascPath = path.join(RAW_DIR, `wc_fut_${tag}_${mode}_b${b}.asc`);
    runCmd('gdal_translate', [
      '-q',
      '-b', String(b),
      '-projwin', '25.0', '42.7', '45.5', '35.3',
      '-of', 'AAIGrid',
      futPath,
      ascPath,
    ]);
    futGrids.push(parseAsciiGrid(await fs.readFile(ascPath, 'utf8')));
  }

  const nrows = futGrids[0].rows.length;
  const ncols = futGrids[0].rows[0].length;
  if (nrows !== histGrids[0].rows.length || ncols !== histGrids[0].rows[0].length) {
    throw new Error(`Izgara boyutu uyuşmuyor (${tag} ${mode}): ${nrows}x${ncols} vs ${histGrids[0].rows.length}x${histGrids[0].rows[0].length}`);
  }

  const outRows = [];
  for (let r = 0; r < nrows; r++) {
    const rowOut = new Array(ncols);
    for (let c = 0; c < ncols; c++) {
      let valid = true;
      let futSum = 0;
      let histSum = 0;
      for (let k = 0; k < bands.length; k++) {
        const fv = futGrids[k].rows[r][c];
        const hv = histGrids[k].rows[r][c];
        if (!isValidGridVal(fv, futGrids[k].nodata) || !isValidGridVal(hv, histGrids[k].nodata)) {
          valid = false;
          break;
        }
        futSum += fv;
        histSum += hv;
      }
      if (!valid || (mode === 'prec_pct' && histSum <= 1)) {
        rowOut[c] = -9999;
      } else if (mode === 'tmax_delta') {
        rowOut[c] = Number(((futSum - histSum) / bands.length).toFixed(3));
      } else {
        const pct = ((futSum - histSum) / histSum) * 100;
        rowOut[c] = Number(Math.max(-80, Math.min(120, pct)).toFixed(2));
      }
    }
    outRows.push(rowOut.join(' '));
  }

  const headerOut = futGrids[0].headerLines
    .map((l) => (l.toLowerCase().startsWith('nodata_value') ? 'NODATA_value -9999' : l))
    .join('\n');
  const ascOut = path.join(RAW_DIR, `anom_${tag}_${mode}.asc`);
  const prjOut = path.join(RAW_DIR, `anom_${tag}_${mode}.prj`);
  await fs.writeFile(ascOut, `${headerOut}\n${outRows.join('\n')}\n`);
  await fs.writeFile(
    prjOut,
    'GEOGCS["WGS 84",DATUM["WGS_1984",SPHEROID["WGS 84",6378137,298.257223563]],PRIMEM["Greenwich",0],UNIT["degree",0.0174532925199433]]'
  );

  runCmd('gdalwarp', [
    '-q',
    '-overwrite',
    '-s_srs', 'EPSG:4326',
    '-t_srs', 'EPSG:3857',
    '-te', String(BBOX.minLon), String(BBOX.minLat), String(BBOX.maxLon), String(BBOX.maxLat),
    '-te_srs', 'EPSG:4326',
    '-ts', '240', '102',
    '-r', 'bilinear',
    '-dstnodata', '-9999',
    '-of', 'COG',
    '-co', 'COMPRESS=DEFLATE',
    ascOut,
    outTifPath,
  ]);
}

async function buildCmip6Horizons() {
  console.log('\n[4/4] WorldClim v2.1 CMIP6 (SSP2-4.5 & SSP5-8.5, 2030/2050/2070) işleniyor...');
  const histTmaxZip = path.join(RAW_DIR, 'wc2.1_10m_tmax.zip');
  const histPrecZip = path.join(RAW_DIR, 'wc2.1_10m_prec.zip');

  await downloadFileIfMissing(
    'https://geodata.ucdavis.edu/climate/worldclim/2_1/base/wc2.1_10m_tmax.zip',
    histTmaxZip,
    'WorldClim Baz Tmax (1970-2000)'
  );
  await downloadFileIfMissing(
    'https://geodata.ucdavis.edu/climate/worldclim/2_1/base/wc2.1_10m_prec.zip',
    histPrecZip,
    'WorldClim Baz Yağış (1970-2000)'
  );

  const summerBands = [6, 7, 8];
  const allBands = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
  const histTmaxGrids = await readHistoricSum(histTmaxZip, 'tmax', summerBands);
  const histPrecGrids = await readHistoricSum(histPrecZip, 'prec', allBands);

  const periods = [
    { period: '2021-2040', tag: '2030' },
    { period: '2041-2060', tag: '2050' },
    { period: '2061-2080', tag: '2070' },
  ];
  const scenarios = ['ssp245', 'ssp585'];

  for (const ssp of scenarios) {
    for (const { period, tag } of periods) {
      const tmaxName = `wc2.1_10m_tmax_EC-Earth3-Veg_${ssp}_${period}.tif`;
      const precName = `wc2.1_10m_prec_EC-Earth3-Veg_${ssp}_${period}.tif`;
      const tmaxRaw = path.join(RAW_DIR, tmaxName);
      const precRaw = path.join(RAW_DIR, precName);

      await downloadFileIfMissing(
        `https://geodata.ucdavis.edu/cmip6/10m/EC-Earth3-Veg/${ssp}/${tmaxName}`,
        tmaxRaw,
        `CMIP6 Tmax ${ssp} ${period}`
      );
      await downloadFileIfMissing(
        `https://geodata.ucdavis.edu/cmip6/10m/EC-Earth3-Veg/${ssp}/${precName}`,
        precRaw,
        `CMIP6 Prec ${ssp} ${period}`
      );

      const tmaxOut = path.join(OUT_DIR, `cmip6_tmax_${ssp}_${tag}.tif`);
      const precOut = path.join(OUT_DIR, `cmip6_prec_${ssp}_${tag}.tif`);

      await computeClimateAnomalyCog({
        futPath: tmaxRaw,
        histGrids: histTmaxGrids,
        bands: summerBands,
        mode: 'tmax_delta',
        outTifPath: tmaxOut,
        tag: `${ssp}_${tag}`,
      });
      await computeClimateAnomalyCog({
        futPath: precRaw,
        histGrids: histPrecGrids,
        bands: allBands,
        mode: 'prec_pct',
        outTifPath: precOut,
        tag: `${ssp}_${tag}`,
      });
      console.log(`  Üretildi: cmip6_tmax_${ssp}_${tag}.tif ve cmip6_prec_${ssp}_${tag}.tif`);
    }
  }
}

async function main() {
  await fs.mkdir(OUT_DIR, { recursive: true });
  await fs.mkdir(RAW_DIR, { recursive: true });

  const aqueductSummary = await enrichAqueductFuture();
  await buildEshm20_50y();
  await buildFloodReturnPeriods();
  await buildCmip6Horizons();

  const files = (await fs.readdir(OUT_DIR)).filter((f) => f.endsWith('.tif')).sort();
  let totalBytes = 0;
  const sizes = {};
  for (const f of files) {
    const st = await fs.stat(path.join(OUT_DIR, f));
    sizes[f] = st.size;
    totalBytes += st.size;
  }

  const meta = {
    generatedAt: new Date().toISOString(),
    bbox: BBOX,
    aqueductSummary,
    totalTifBytes: totalBytes,
    files: sizes,
    sources: [
      'EFEHR / ETH Zurich ESHM20 (50y & 475y PGA)',
      'EC JRC Global River Flood Hazard (RP10, RP20, RP50, RP100)',
      'WorldClim v2.1 CMIP6 EC-Earth3-Veg (SSP2-4.5 & SSP5-8.5, 2021-2080)',
      'WRI Aqueduct 4.0 Baseline & Future Annual (BAU & PES 2030/2050/2080)',
      'Hasan et al. 2023 Land Subsidence Rate (HydroShare)',
    ],
  };
  await fs.writeFile(path.join(OUT_DIR, 'horizons-meta.json'), JSON.stringify(meta, null, 2));
  console.log(`\nTamamlandı! ${files.length} COG dosyası, toplam ${(totalBytes / 1e6).toFixed(2)} MB.`);
}

main().catch((err) => {
  console.error('\nHATA:', err);
  process.exit(1);
});
