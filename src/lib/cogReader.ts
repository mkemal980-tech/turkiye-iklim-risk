import { fromArrayBuffer, fromUrl, GeoTIFFImage } from 'geotiff';
import { CogReadResult, RiskLayerConfig } from '../types/risk';

const imageCache = new Map<string, Promise<GeoTIFFImage>>();

function lonLatToWebMercator(lon: number, lat: number): [number, number] {
  const clampedLat = Math.max(-85.05112878, Math.min(85.05112878, lat));
  const x = (lon * 20037508.34) / 180;
  let y = Math.log(Math.tan(((90 + clampedLat) * Math.PI) / 360)) / (Math.PI / 180);
  y = (y * 20037508.34) / 180;
  return [x, y];
}

async function loadCogWithFallback(url: string): Promise<GeoTIFFImage> {
  try {
    const tiff = await fromUrl(url);
    return await tiff.getImage();
  } catch {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`COG yüklenemedi: ${res.status}`);
    const buf = await res.arrayBuffer();
    const tiff = await fromArrayBuffer(buf);
    return await tiff.getImage();
  }
}

async function getCogImage(url: string): Promise<GeoTIFFImage> {
  let cached = imageCache.get(url);
  if (!cached) {
    cached = loadCogWithFallback(url).catch((err) => {
      imageCache.delete(url);
      throw err;
    });
    imageCache.set(url, cached);
  }
  return cached;
}

function isValidRasterValue(raw: number | undefined, nodata: number | null): raw is number {
  return (
    raw !== undefined &&
    !Number.isNaN(raw) &&
    (nodata === null || Math.abs(raw - nodata) >= 1e-6) &&
    raw > -9990
  );
}

export async function sampleCogValueAt(
  cogUrl: string,
  lon: number,
  lat: number,
  coastalNeighborFallback = false
): Promise<number | null> {
  try {
    let image: GeoTIFFImage;
    let rasters: Awaited<ReturnType<GeoTIFFImage['readRasters']>>;
    let px = 0;
    let py = 0;
    let width = 0;
    let height = 0;

    const readCenter = async () => {
      image = await getCogImage(cogUrl);
      const bbox = image.getBoundingBox();
      width = image.getWidth();
      height = image.getHeight();

      const isMercator = Math.abs(bbox[0]) > 180 || Math.abs(bbox[2]) > 180;
      const [targetX, targetY] = isMercator ? lonLatToWebMercator(lon, lat) : [lon, lat];

      const [minX, minY, maxX, maxY] = bbox;
      if (targetX < minX || targetX > maxX || targetY < minY || targetY > maxY) {
        return null;
      }

      px = Math.min(
        width - 1,
        Math.max(0, Math.floor(((targetX - minX) / (maxX - minX)) * width))
      );
      py = Math.min(
        height - 1,
        Math.max(0, Math.floor(((maxY - targetY) / (maxY - minY)) * height))
      );

      rasters = await image.readRasters({
        window: [px, py, px + 1, py + 1],
      });
      return image;
    };

    let img: GeoTIFFImage | null = null;
    try {
      img = await readCenter();
    } catch {
      // Server may not support HTTP 206 Range during readRasters; fall back to full ArrayBuffer once
      imageCache.delete(cogUrl);
      const fallbackPromise = fetch(cogUrl)
        .then((r) => {
          if (!r.ok) throw new Error(`HTTP ${r.status}`);
          return r.arrayBuffer();
        })
        .then((buf) => fromArrayBuffer(buf))
        .then((t) => t.getImage());
      imageCache.set(cogUrl, fallbackPromise);
      img = await readCenter();
    }

    if (!img) return null;

    const band = rasters![0] as ArrayLike<number>;
    const raw = band?.[0];
    const nodata = img.getGDALNoData();

    if (isValidRasterValue(raw, nodata)) {
      return Number(raw.toFixed(3));
    }

    // Coastal pixel fallback (3x3 window) for coarse regional climate/seismic rasters (~10-18 km)
    if (coastalNeighborFallback) {
      const x0 = Math.max(0, px - 1);
      const y0 = Math.max(0, py - 1);
      const x1 = Math.min(width, px + 2);
      const y1 = Math.min(height, py + 2);
      const winRasters = await img.readRasters({ window: [x0, y0, x1, y1] });
      const winBand = winRasters[0] as ArrayLike<number>;
      let sum = 0;
      let count = 0;
      for (let i = 0; i < winBand.length; i += 1) {
        const v = winBand[i];
        if (isValidRasterValue(v, nodata)) {
          sum += v;
          count += 1;
        }
      }
      if (count > 0) {
        return Number((sum / count).toFixed(3));
      }
    }

    return null;
  } catch {
    return null;
  }
}

export async function readCogPixelAt(
  layer: RiskLayerConfig,
  lon: number,
  lat: number
): Promise<CogReadResult> {
  if (!layer.cogUrl) {
    return {
      layerId: layer.id,
      layerName: layer.name,
      value: null,
      unit: layer.unit,
      status: 'unavailable',
      message: 'Bu katman için COG dosyası henüz yapılandırılmadı.',
    };
  }

  try {
    const val = await sampleCogValueAt(layer.cogUrl, lon, lat);
    if (val === null) {
      return {
        layerId: layer.id,
        layerName: layer.name,
        value: null,
        unit: layer.unit,
        status: 'nodata',
        message: 'Bu pikselde ölçüm verisi yok (deniz veya boş alan).',
      };
    }

    return {
      layerId: layer.id,
      layerName: layer.name,
      value: val,
      unit: layer.unit,
      status: 'ok',
    };
  } catch (err) {
    return {
      layerId: layer.id,
      layerName: layer.name,
      value: null,
      unit: layer.unit,
      status: 'error',
      message: err instanceof Error ? err.message : 'COG piksel okuma hatası',
    };
  }
}
