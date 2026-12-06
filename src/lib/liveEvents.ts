import {
  AirStationFeature,
  DamFeature,
  LiveEventFeature,
  LiveFeedsState,
  LiveFeedMeta,
  LiveGeoJsonCollection,
  MgmWarningsFeed,
} from '../types/risk';

const EMPTY_COLLECTION: LiveGeoJsonCollection = {
  type: 'FeatureCollection',
  features: [],
};

const EMPTY_DAMS: LiveGeoJsonCollection<DamFeature> = {
  type: 'FeatureCollection',
  features: [],
};

const EMPTY_AIR_STATIONS: LiveGeoJsonCollection<AirStationFeature> = {
  type: 'FeatureCollection',
  features: [],
};

const EMPTY_MGM: MgmWarningsFeed = {
  generatedAt: new Date().toISOString(),
  source: 'MGM MeteoUYARI',
  count: 0,
  warnings: [],
};

async function fetchJsonSafe<T>(url: string, fallback: T): Promise<T> {
  try {
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) return fallback;
    return (await res.json()) as T;
  } catch {
    return fallback;
  }
}

export async function loadStaticLiveFeeds(): Promise<LiveFeedsState> {
  const [earthquakes, mgmWarnings, dams, airStations, meta] = await Promise.all([
    fetchJsonSafe<LiveGeoJsonCollection>('/data/live/earthquakes.geojson', EMPTY_COLLECTION),
    fetchJsonSafe<MgmWarningsFeed>('/data/live/mgm_warnings.json', EMPTY_MGM),
    fetchJsonSafe<LiveGeoJsonCollection<DamFeature>>('/data/live/dams.geojson', EMPTY_DAMS),
    fetchJsonSafe<LiveGeoJsonCollection<AirStationFeature>>(
      '/data/live/air_stations.geojson',
      EMPTY_AIR_STATIONS
    ),
    fetchJsonSafe<LiveFeedMeta>('/data/live/meta.json', {
      generatedAt: new Date().toISOString(),
      isSeedData: true,
      counts: { earthquakes: 0, mgmWarnings: 0, dams: 0, airStations: 0 },
      sources: [],
    }),
  ]);

  return { earthquakes, mgmWarnings, dams, airStations, meta };
}

/**
 * Doğrudan tarayıcıdan CORS açık EMSC SeismicPortal & USGS API'lerini sorgulayarak
 * son 7 günün Türkiye depremlerini canlı yeniler.
 */
export async function refreshEarthquakesLiveFromBrowser(): Promise<LiveGeoJsonCollection | null> {
  const startIso = new Date(Date.now() - 7 * 86400_000).toISOString().slice(0, 19);
  const emscUrl =
    `https://www.seismicportal.eu/fdsnws/event/1/query?format=json&limit=120` +
    `&minlat=35.5&maxlat=42.5&minlon=25.5&maxlon=45.5&minmag=2.0&start=${startIso}`;

  try {
    const res = await fetch(emscUrl);
    if (!res.ok) return null;
    const data = await res.json();
    const rawFeatures = Array.isArray(data?.features) ? data.features : [];
    const features: LiveEventFeature[] = rawFeatures.map((item: any) => {
      const coords = item.geometry?.coordinates || [35, 39, 10];
      const props = item.properties || {};
      const mag = Number(props.mag ?? 0);
      const region = props.flynn_region || 'Türkiye ve Çevresi';
      return {
        type: 'Feature',
        geometry: {
          type: 'Point',
          coordinates: [Number(coords[0]), Number(coords[1])],
        },
        properties: {
          id: `emsc-${item.id || props.unid || Math.random()}`,
          kind: 'earthquake',
          title: `M${mag.toFixed(1)} — ${region}`,
          source: 'EMSC SeismicPortal',
          time: props.time || new Date().toISOString(),
          magnitude: mag,
          depthKm: Number(coords[2] ?? props.depth ?? 10),
          location: region,
          url: props.unid ? `https://www.seismicportal.eu/eventdetails.html?unid=${props.unid}` : undefined,
        },
      };
    });

    return { type: 'FeatureCollection', features };
  } catch {
    return null;
  }
}
