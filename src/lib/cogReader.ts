import { fromUrl, GeoTIFFImage } from 'geotiff';
import { CogReadResult, RiskLayerConfig } from '../types/risk';

const imageCache = new Map<string, Promise<GeoTIFFImage>>();

function lonLatToWebMercator(lon: number, lat: number): [number, number] {
  const clampedLat = Math.max(-85.05112878, Math.min(85.05112878, lat));
  const x = (lon * 20037508.34) / 180;
  let y = Math.log(Math.tan(((90 + clampedLat) * Math.PI) / 360)) / (Math.PI / 180);
  y = (y * 20037508.34) / 180;
  return [x, y];
}

async function getCogImage(url: string): Promise<GeoTIFFImage> {
  let cached = imageCache.get(url);
  if (!cached) {
    cached = fromUrl(url).then((tiff) => tiff.getImage());
    imageCache.set(url, cached);
  }
  return cached;
}

export async function sampleCogValueAt(
  cogUrl: string,
  lon: number,
  lat: number
): Promise<number | null> {
  try {
    const image = await getCogImage(cogUrl);
    const bbox = image.getBoundingBox();
    const width = image.getWidth();
    const height = image.getHeight();

    const isMercator = Math.abs(bbox[0]) > 180 || Math.abs(bbox[2]) > 180;
    const [targetX, targetY] = isMercator ? lonLatToWebMercator(lon, lat) : [lon, lat];

    const [minX, minY, maxX, maxY] = bbox;
    if (targetX < minX || targetX > maxX || targetY < minY || targetY > maxY) {
      return null;
    }

    const px = Math.min(
      width - 1,
      Math.max(0, Math.floor(((targetX - minX) / (maxX - minX)) * width))
    );
    const py = Math.min(
      height - 1,
      Math.max(0, Math.floor(((maxY - targetY) / (maxY - minY)) * height))
    );

    const rasters = await image.readRasters({
      window: [px, py, px + 1, py + 1],
    });
    const band = rasters[0] as ArrayLike<number>;
    const raw = band?.[0];
    const nodata = image.getGDALNoData();

    if (
      raw === undefined ||
      Number.isNaN(raw) ||
      (nodata !== null && Math.abs(raw - nodata) < 1e-6) ||
      raw <= -9990
    ) {
      return null;
    }

    return Number(raw.toFixed(3));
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
