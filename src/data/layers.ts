import { RiskLayerConfig } from '../types/risk';

function getRecentUtcDate(daysAgo = 2): string {
  const d = new Date(Date.now() - daysAgo * 86400_000);
  return d.toISOString().slice(0, 10);
}

const r2Base = (import.meta.env.VITE_R2_BASE_URL || '').replace(/\/+$/, '');
const gibsDate = getRecentUtcDate(2);

const TR_IMAGE_BOUNDS: [[number, number], [number, number], [number, number], [number, number]] = [
  [25.5, 42.2],
  [45.0, 42.2],
  [45.0, 35.8],
  [25.5, 35.8],
];

function r2LayerUrl(path: string): string | undefined {
  return r2Base ? `${r2Base}/${path}` : undefined;
}

export const CATEGORY_LABELS: Record<RiskLayerConfig['category'], string> = {
  live: 'Canlı Gözlem & Uydu',
  seismic: 'Deprem & Zemin',
  water: 'Su Stresi & Taşkın',
  climate: 'İklim & Sıcaklık',
  fire: 'Orman Yangını',
  terrain: 'Arazi & Topoğrafya',
};

export const RISK_LAYERS: RiskLayerConfig[] = [
  {
    id: 'live_wind',
    name: 'Canlı Rüzgâr Akışı & Hızı (10m)',
    category: 'live',
    description:
      'Türkiye ve çevre denizler üzerinde gerçek zamanlı ve 7 günlük (3 saatlik) 10m rüzgâr hızı alanı ile canlı akan rüzgâr akım çizgileri (streamlines).',
    sourceName: 'Open-Meteo / ECMWF IFS & DWD ICON',
    sourceUrl: 'https://open-meteo.com/en/docs',
    license: 'CC BY 4.0',
    attribution: '© Open-Meteo (ECMWF IFS / ICON, CC BY 4.0)',
    unit: 'km/sa',
    status: 'live',
    weatherField: 'wind',
    legend: [
      { color: '#db2777', label: '75+ km/sa (Fırtına)' },
      { color: '#6d3ed6', label: '50 km/sa (Fırtınamsı)' },
      { color: '#0e84c6', label: '35 km/sa (Kuvvetli)' },
      { color: '#18b495', label: '20 km/sa (Orta)' },
      { color: '#7dd3fc', label: '< 10 km/sa (Hafif)' },
    ],
  },
  {
    id: 'live_precipitation',
    name: 'Canlı Yağış Yoğunluğu (7 Günlük)',
    category: 'live',
    description:
      'ECMWF / ICON çoklu model bölgesel ızgarası üzerinden saatlik yağış şiddeti (mm/sa) dağılımı ve 7 günlük hareketli cephe takibi.',
    sourceName: 'Open-Meteo / ECMWF IFS & DWD ICON',
    sourceUrl: 'https://open-meteo.com/en/docs',
    license: 'CC BY 4.0',
    attribution: '© Open-Meteo (ECMWF IFS / ICON, CC BY 4.0)',
    unit: 'mm/sa',
    status: 'live',
    weatherField: 'precipitation',
    legend: [
      { color: '#f5b335', label: '20+ mm/sa' },
      { color: '#c43e76', label: '8.0 mm/sa' },
      { color: '#6247d4', label: '2.5 mm/sa' },
      { color: '#4a78e4', label: '0.9 mm/sa' },
      { color: '#7aa6f5', label: '0.1 mm/sa' },
    ],
  },
  {
    id: 'live_temperature',
    name: 'Canlı Hava Sıcaklığı (2m)',
    category: 'live',
    description:
      'Türkiye ve çevresi için 2 metre yüzey hava sıcaklığı (°C) termal dağılımı ve 7 günlük 3 saatlik sıcaklık geçişleri.',
    sourceName: 'Open-Meteo / ECMWF IFS & DWD ICON',
    sourceUrl: 'https://open-meteo.com/en/docs',
    license: 'CC BY 4.0',
    attribution: '© Open-Meteo (ECMWF IFS / ICON, CC BY 4.0)',
    unit: '°C',
    status: 'live',
    weatherField: 'temperature',
    legend: [
      { color: '#dc2626', label: '34+ °C' },
      { color: '#f97316', label: '26 °C' },
      { color: '#eab308', label: '18 °C' },
      { color: '#10b981', label: '10 °C' },
      { color: '#06b6d4', label: '2 °C' },
      { color: '#312e81', label: '-8 °C' },
    ],
  },
  {
    id: 'mgm_meteouyari',
    name: 'MGM MeteoUYARI (81 İl Uyarıları)',
    category: 'live',
    description:
      'Meteoroloji Genel Müdürlüğü (MGM) resmî sarı, turuncu ve kırmızı il bazlı hava olayı uyarıları.',
    sourceName: 'MGM MeteoUYARI (servis.mgm.gov.tr)',
    sourceUrl: 'https://www.mgm.gov.tr/tahmin/uyari-goster.aspx',
    license: 'Kamu Açık Verisi (MGM)',
    attribution: '© Meteoroloji Genel Müdürlüğü (MGM)',
    unit: 'Uyarı Seviyesi',
    status: 'live',
    geojsonUrl: '/data/layers/turkey_provinces.geojson',
    geojsonStyle: 'mgm-warnings',
    legend: [
      { color: '#334155', label: 'Aktif Uyarı Yok' },
      { color: '#facc15', label: 'Sarı Uyarı' },
      { color: '#f97316', label: 'Turuncu Uyarı' },
      { color: '#ef4444', label: 'Kırmızı Uyarı' },
    ],
  },
  {
    id: 'tr_air_stations',
    name: 'Ulusal Hava Kalitesi İstasyonları (TR)',
    category: 'live',
    description:
      'Çevre, Şehircilik ve İklim Değişikliği Bakanlığı Sürekli İzleme Merkezi (SİM) 300+ istasyonundan saatlik HKİ ve partikül ölçümleri.',
    sourceName: 'ÇŞİDB Ulusal Hava Kalitesi İzleme Ağı',
    sourceUrl: 'https://havaizleme.gov.tr/',
    license: 'Kamu Açık Verisi (ÇŞİDB)',
    attribution: '© T.C. ÇŞİDB / SİM Hava İzleme',
    unit: 'HKİ (AQI)',
    status: 'live',
    geojsonUrl: '/data/live/air_stations.geojson',
    geojsonStyle: 'air-stations',
    legend: [
      { color: '#10b981', label: '0–50 (İyi)' },
      { color: '#facc15', label: '51–100 (Orta)' },
      { color: '#f97316', label: '101–150 (Hassas)' },
      { color: '#ef4444', label: '151+ (Sağlıksız)' },
    ],
  },
  {
    id: 'gibs_modis_truecolor',
    name: 'Uydu Görüntüsü (MODIS Terra)',
    category: 'live',
    description:
      'NASA GIBS üzerinden son bulut/yüzey gözlemini sağlayan günlük MODIS Terra gerçek renkli uydu mozaik katmanı.',
    sourceName: 'NASA GIBS / EOSDIS',
    sourceUrl: 'https://earthdata.nasa.gov/eosdis/science-system-description/eosdis-components/gibs',
    license: 'Public Domain (NASA Açık Veri)',
    attribution: 'NASA GIBS / MODIS Terra',
    unit: 'Görsel',
    status: 'external-tile',
    tileUrl: `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/MODIS_Terra_CorrectedReflectance_TrueColor/default/${gibsDate}/GoogleMapsCompatible_Level9/{z}/{y}/{x}.jpg`,
    tileSize: 256,
    maxZoom: 9,
    legend: [
      { color: '#1e3a8a', label: 'Deniz / Su' },
      { color: '#15803d', label: 'Bitki Örtüsü' },
      { color: '#d6d3d1', label: 'Bulut / Kar' },
    ],
  },
  {
    id: 'effis_fwi',
    name: 'Yangın Tehlike İndeksi (Copernicus EFFIS FWI)',
    category: 'fire',
    description:
      'Avrupa Orman Yangını Bilgi Sistemi (EFFIS) günlük ECMWF Yangın Hava İndeksi (Fire Weather Index) tahmin katmanı.',
    sourceName: 'Copernicus EFFIS / EC JRC',
    sourceUrl: 'https://effis.jrc.ec.europa.eu/',
    license: 'Copernicus Açık Lisans',
    attribution: '© Copernicus EFFIS / EC JRC',
    unit: 'FWI Sınıfı',
    status: 'external-tile',
    tileUrl:
      'https://maps.effis.emergency.copernicus.eu/effis?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=mf010.fwi&STYLES=&FORMAT=image/png&TRANSPARENT=TRUE&CRS=EPSG:3857&WIDTH=256&HEIGHT=256&BBOX={bbox-epsg-3857}',
    tileSize: 256,
    maxZoom: 10,
    legend: [
      { color: '#22c55e', label: 'Düşük' },
      { color: '#facc15', label: 'Orta' },
      { color: '#f97316', label: 'Yüksek' },
      { color: '#dc2626', label: 'Çok Yüksek / Aşırı' },
    ],
  },
  {
    id: 'gibs_viirs_fires',
    name: 'Termal Anomaliler (VIIRS Uydu)',
    category: 'fire',
    description:
      'NASA GIBS VIIRS NOAA-20 günlük termal anomali ve aktif ısı noktaları raster katmanı.',
    sourceName: 'NASA FIRMS / GIBS',
    sourceUrl: 'https://firms.modaps.eosdis.nasa.gov/',
    license: 'CC0 1.0 (Kamu Malı)',
    attribution: 'NASA FIRMS / GIBS VIIRS',
    unit: 'Isı Anomalisi',
    status: 'external-tile',
    tileUrl: `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/VIIRS_NOAA20_Thermal_Anomalies_375m_All/default/${gibsDate}/GoogleMapsCompatible_Level9/{z}/{y}/{x}.png`,
    tileSize: 256,
    maxZoom: 9,
    legend: [
      { color: '#facc15', label: 'Düşük Güven' },
      { color: '#f97316', label: 'Orta Anomali' },
      { color: '#ef4444', label: 'Yüksek Termal Anomali' },
    ],
  },
  {
    id: 'turkey_active_faults',
    name: 'Diri Fay Hatları (MTA / GEM)',
    category: 'seismic',
    description:
      'Türkiye ve yakın çevresindeki aktif fay segmentleri (KAF, DAF, Batı Anadolu grabenleri) — kayma türü ve yıllık kayma hızı.',
    sourceName: 'GEM Active Faults / MTA Diri Fay Derlemesi',
    sourceUrl: 'https://yerbilimleri.mta.gov.tr/',
    license: 'CC BY-SA 4.0',
    attribution: '© GEM / MTA Türkiye Diri Fayları',
    unit: 'mm/yıl',
    status: 'live',
    geojsonUrl: '/data/layers/turkey_active_faults.geojson',
    geojsonStyle: 'active-faults',
    legend: [
      { color: '#ef4444', label: 'Yüksek Kayma (≥10 mm/yıl)' },
      { color: '#f97316', label: 'Orta Kayma (2–10 mm/yıl)' },
      { color: '#facc15', label: 'Düşük / Diğer Diri Fay' },
    ],
  },
  {
    id: 'eshm20_pga',
    name: 'Deprem Tehlikesi (ESHM20 PGA)',
    category: 'seismic',
    description:
      'Avrupa Sismik Tehlike Modeli (ESHM20): 475 yıllık dönüş periyodunda (50 yılda %10 aşılma) en büyük yer ivmesi (g).',
    sourceName: 'EFEHR / ETH Zurich (ESHM20)',
    sourceUrl: 'https://www.efehr.org/en/Documentation/specific-hazard-models/europe/eshm20/',
    license: 'CC BY 4.0',
    attribution: '© EFEHR / ESHM20 (CC BY 4.0)',
    unit: 'g (PGA)',
    status: 'live',
    pmtilesUrl: r2LayerUrl('layers/eshm20_pga_tr.pmtiles'),
    imageUrl: r2Base ? undefined : '/data/layers/eshm20_pga_tr.png',
    imageBounds: r2Base ? undefined : TR_IMAGE_BOUNDS,
    cogUrl: r2LayerUrl('cog/eshm20_pga_tr.tif') ?? '/data/layers/eshm20_pga_tr.tif',
    legend: [
      { color: '#10b981', label: '< 0.10 g (Düşük)' },
      { color: '#facc15', label: '0.20 g (Orta)' },
      { color: '#f97316', label: '0.35 g (Yüksek)' },
      { color: '#dc2626', label: '0.50+ g (Çok Yüksek)' },
    ],
  },
  {
    id: 'subsidence_tr',
    name: 'Zemin Çökmesi (Subsidence)',
    category: 'seismic',
    description:
      'InSAR/GNSS tabanlı küresel zemin çökmesi haritası (Konya Ovası, Gediz ve delta ovaları için kritik).',
    sourceName: 'University of Arizona / HydroShare (Hasan et al. 2023)',
    sourceUrl: 'https://www.hydroshare.org/resource/dc7c5bfb3a86479b889d3b30ab0e4ef7/',
    license: 'CC BY 4.0',
    attribution: '© Hasan et al. 2023 (CC BY 4.0)',
    unit: 'cm/yıl',
    status: 'live',
    pmtilesUrl: r2LayerUrl('layers/subsidence_tr.pmtiles'),
    imageUrl: r2Base ? undefined : '/data/layers/subsidence_tr.png',
    imageBounds: r2Base ? undefined : TR_IMAGE_BOUNDS,
    cogUrl: r2LayerUrl('cog/subsidence_tr.tif') ?? '/data/layers/subsidence_tr.tif',
    legend: [
      { color: '#38bdf8', label: '< 1–1.5 cm/yıl' },
      { color: '#f59e0b', label: '2–5 cm/yıl' },
      { color: '#be123c', label: '5+ cm/yıl' },
    ],
  },
  {
    id: 'tr_dams',
    name: 'Baraj Doluluk Oranları (İSKİ / Büyükşehirler)',
    category: 'water',
    description:
      'Belediye su idareleri (İSKİ, ASKİ, İZSU, BUSKİ) ve DSİ kaynaklı il bazlı güncel içme suyu baraj doluluk oranları.',
    sourceName: 'Belediye Su İdareleri & DSİ (dolulukorani.com)',
    sourceUrl: 'https://www.dolulukorani.com/',
    license: 'CC BY 4.0',
    attribution: '© Belediye Su İdareleri / DSİ (CC BY 4.0)',
    unit: 'Doluluk (%)',
    status: 'live',
    geojsonUrl: '/data/live/dams.geojson',
    geojsonStyle: 'dams',
    legend: [
      { color: '#ef4444', label: '< %30 (Kritik)' },
      { color: '#f59e0b', label: '%30–50 (Düşük)' },
      { color: '#38bdf8', label: '%50–75 (Normal)' },
      { color: '#10b981', label: '> %75 (İyi / Güvenli)' },
    ],
  },
  {
    id: 'wri_water_stress',
    name: 'Su Stresi (WRI Aqueduct 4.0)',
    category: 'water',
    description:
      'Yıllık toplam su çekiminin yenilenebilir yüzey/yeraltı suyuna oranı. Kuraklık ve havza baskısını ölçer.',
    sourceName: 'World Resources Institute (Aqueduct 4.0)',
    sourceUrl: 'https://www.wri.org/aqueduct',
    license: 'CC BY 4.0',
    attribution: '© WRI Aqueduct 4.0 (CC BY 4.0)',
    unit: 'Stres Skoru (0–5)',
    status: 'live',
    pmtilesUrl: r2LayerUrl('layers/aqueduct_water_stress_tr.pmtiles'),
    geojsonUrl: r2Base ? undefined : '/data/layers/aqueduct_water_stress_tr.geojson',
    geojsonStyle: 'water-stress',
    legend: [
      { color: '#fef08a', label: 'Düşük (<%10)' },
      { color: '#fb923c', label: 'Orta-Yüksek (%20–40)' },
      { color: '#dc2626', label: 'Yüksek (%40–80)' },
      { color: '#7f1d1d', label: 'Aşırı (>%80)' },
    ],
  },
  {
    id: 'wri_flood_100y',
    name: '100 Yıllık Taşkın Derinliği',
    category: 'water',
    description:
      'Avrupa Komisyonu JRC / Copernicus küresel taşkın tehlike haritası: 100 yıllık dönüş periyodunda beklenen nehir taşkın derinliği.',
    sourceName: 'EC JRC / Copernicus Global Flood Hazard (rp100y)',
    sourceUrl: 'https://data.europa.eu/89h/jrc-floods-floodmapgl_rp100y-tif',
    license: 'CC BY 4.0',
    attribution: '© EC JRC / Copernicus GloFAS (CC BY 4.0)',
    unit: 'metre (m)',
    status: 'live',
    pmtilesUrl: r2LayerUrl('layers/flood_100y_tr.pmtiles'),
    imageUrl: r2Base ? undefined : '/data/layers/flood_100y_tr.png',
    imageBounds: r2Base ? undefined : TR_IMAGE_BOUNDS,
    cogUrl: r2LayerUrl('cog/flood_100y_tr.tif') ?? '/data/layers/flood_100y_tr.tif',
    legend: [
      { color: '#bae6fd', label: '0.1 – 0.5 m' },
      { color: '#0284c7', label: '0.5 – 1.5 m' },
      { color: '#1e3a8a', label: '1.5+ m' },
    ],
  },
  {
    id: 'cmip6_warming_2050',
    name: '2050 Sıcaklık Artışı (CMIP6 SSP5-8.5)',
    category: 'climate',
    description:
      'CMIP6 SSP5-8.5 (EC-Earth3-Veg) projeksiyonuna göre 2041–2060 yaz en yüksek sıcaklık artışı (1970–2000 ortalamasına kıyasla).',
    sourceName: 'WorldClim v2.1 / CMIP6 (EC-Earth3-Veg, SSP5-8.5)',
    sourceUrl: 'https://www.worldclim.org/data/cmip6/cmip6climate.html',
    license: 'CC BY 4.0 (Ticari Olmayan)',
    attribution: '© WorldClim v2.1 / CMIP6 EC-Earth3-Veg',
    unit: '°C fark',
    status: 'live',
    pmtilesUrl: r2LayerUrl('layers/cmip6_warming_2050_tr.pmtiles'),
    imageUrl: r2Base ? undefined : '/data/layers/cmip6_warming_2050_tr.png',
    imageBounds: r2Base ? undefined : TR_IMAGE_BOUNDS,
    cogUrl: r2LayerUrl('cog/cmip6_warming_2050_tr.tif') ?? '/data/layers/cmip6_warming_2050_tr.tif',
    legend: [
      { color: '#fde047', label: '+1.5 °C' },
      { color: '#f97316', label: '+2.5 °C' },
      { color: '#b91c1c', label: '+3.5+ °C' },
    ],
  },
  {
    id: 'copernicus_dem_90',
    name: 'Yükseklik (Topoğrafya DEM)',
    category: 'terrain',
    description: r2Base
      ? 'Avrupa Uzay Ajansı (ESA) Copernicus 90 m dijital yükseklik modeli. Taşkın ve heyelan analizi için temel katman.'
      : 'Küresel çok kaynaklı dijital yükseklik modeli (Terrarium DEM) ile Türkiye topoğrafyası ve kabartma gölgelendirme.',
    sourceName: r2Base ? 'ESA / Copernicus DEM GLO-90' : 'AWS Open Terrain / Mapzen Terrarium DEM',
    sourceUrl: r2Base
      ? 'https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM'
      : 'https://registry.opendata.aws/terrain-tiles/',
    license: r2Base ? 'Copernicus Açık Lisans' : 'Açık Veri (SRTM / GMTED / ETOPO1)',
    attribution: r2Base ? '© ESA Copernicus DEM' : '© Mapzen / AWS Open Terrain Tiles',
    unit: 'metre (m)',
    status: r2Base ? 'live' : 'external-tile',
    pmtilesUrl: r2LayerUrl('layers/copernicus_dem_tr.pmtiles'),
    cogUrl: r2LayerUrl('cog/copernicus_dem_tr.tif'),
    demTileUrl: r2Base
      ? undefined
      : 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png',
    demEncoding: 'terrarium',
    maxZoom: 14,
    legend: [
      { color: '#065f46', label: '0 – 250 m' },
      { color: '#ca8a04', label: '500 – 1200 m' },
      { color: '#a855f7', label: '2000+ m' },
    ],
  },
];
