import { useEffect, useRef, useState } from 'react';
import maplibregl, { Map, Marker, Popup } from 'maplibre-gl';
import {
  renderWeatherFieldDataUrl,
  sampleBilinearScalar,
  WEATHER_IMAGE_BOUNDS,
  WeatherGridData,
} from '../lib/liveWeatherGrid';
import { ensurePmtilesProtocol } from '../lib/pmtilesProtocol';
import {
  CogReadResult,
  LiveFeedsState,
  LiveGeoJsonCollection,
  RiskLayerConfig,
  SelectedLocation,
} from '../types/risk';

interface MapViewProps {
  liveFeeds: LiveFeedsState;
  showEarthquakes: boolean;
  showFaults: boolean;
  activeLayer: RiskLayerConfig | null;
  layerOpacity: number;
  weatherGrid?: WeatherGridData | null;
  weatherStepIndex?: number;
  selectedLocation: SelectedLocation | null;
  flyToTarget: { lon: number; lat: number; zoom?: number; seq: number } | null;
  onSelectCoordinates: (lat: number, lon: number) => void;
  onInspectOverlayFeature?: (result: CogReadResult | null) => void;
}

const OVERLAY_LAYER_IDS = [
  'active-risk-overlay',
  'active-risk-overlay-outline',
  'active-risk-overlay-labels',
  'active-risk-hillshade',
] as const;
const OVERLAY_SOURCE_ID = 'active-risk-source';
const PERSISTENT_FAULTS_SOURCE_ID = 'turkey-faults-always-source';
const PERSISTENT_FAULTS_LAYER_ID = 'turkey-faults-always-line';

function translateSlipType(raw: unknown): string {
  const s = String(raw || '').trim();
  switch (s) {
    case 'Dextral':
      return 'Sağ Yanal Doğrultu Atımlı';
    case 'Sinistral':
      return 'Sol Yanal Doğrultu Atımlı';
    case 'Normal':
      return 'Normal Fay';
    case 'Reverse':
      return 'Ters / Bindirme Fayı';
    case 'Dextral-Normal':
      return 'Sağ Yanal - Normal';
    case 'Sinistral-Normal':
      return 'Sol Yanal - Normal';
    case 'Dextral-Reverse':
      return 'Sağ Yanal - Ters';
    case 'Sinistral-Reverse':
      return 'Sol Yanal - Ters';
    default:
      return s || 'Diri Fay';
  }
}

function translateMgmLevel(level: unknown): string {
  switch (level) {
    case 'red':
      return 'Kırmızı Uyarı';
    case 'orange':
      return 'Turuncu Uyarı';
    case 'yellow':
      return 'Sarı Uyarı';
    default:
      return 'Aktif Uyarı Yok';
  }
}

function translateWaterStressLabel(label: unknown): string {
  const s = String(label || '').trim();
  switch (s) {
    case 'Low (<10%)':
      return 'Düşük (<%10)';
    case 'Low - Medium (10-20%)':
      return 'Düşük-Orta (%10–20)';
    case 'Medium - High (20-40%)':
      return 'Orta-Yüksek (%20–40)';
    case 'High (40-80%)':
      return 'Yüksek (%40–80)';
    case 'Extremely High (>80%)':
      return 'Aşırı Yüksek (>%80)';
    case 'Arid and Low Water Use':
      return 'Kurak / Düşük Kullanım';
    default:
      return s;
  }
}

const TURKEY_CENTER: [number, number] = [35.24, 39.0];
const TURKEY_BOUNDS: [[number, number], [number, number]] = [
  [22.0, 33.0],
  [48.5, 44.5],
];

const FALLBACK_RASTER_STYLE: maplibregl.StyleSpecification = {
  version: 8,
  name: 'Carto Light Fallback',
  sources: {
    'carto-light': {
      type: 'raster',
      tiles: [
        'https://a.basemaps.cartocdn.com/light_all/{z}/{x}/{y}@2x.png',
        'https://b.basemaps.cartocdn.com/light_all/{z}/{x}/{y}@2x.png',
        'https://c.basemaps.cartocdn.com/light_all/{z}/{x}/{y}@2x.png',
      ],
      tileSize: 256,
      attribution: '© OpenStreetMap contributors, © CARTO',
    },
  },
  layers: [
    {
      id: 'carto-light-layer',
      type: 'raster',
      source: 'carto-light',
      minzoom: 0,
      maxzoom: 19,
    },
  ],
};

function getBasemapStyle(): string | maplibregl.StyleSpecification {
  const customStyle = import.meta.env.VITE_BASEMAP_STYLE_URL;
  if (customStyle) return customStyle;

  const pmtilesUrl = import.meta.env.VITE_BASEMAP_PMTILES_URL;
  if (pmtilesUrl) {
    return {
      version: 8,
      sources: {
        protomaps: {
          type: 'vector',
          url: `pmtiles://${pmtilesUrl}`,
          attribution: '© OpenStreetMap contributors | Protomaps',
        },
      },
      layers: [
        {
          id: 'background',
          type: 'background',
          paint: { 'background-color': '#f2f1ef' },
        },
        {
          id: 'water',
          type: 'fill',
          source: 'protomaps',
          'source-layer': 'water',
          paint: { 'fill-color': '#e6eaee' },
        },
        {
          id: 'roads',
          type: 'line',
          source: 'protomaps',
          'source-layer': 'roads',
          paint: { 'line-color': '#d4d4d4', 'line-width': 0.8 },
        },
        {
          id: 'boundaries',
          type: 'line',
          source: 'protomaps',
          'source-layer': 'boundaries',
          paint: { 'line-color': '#9aa0a6', 'line-width': 1 },
        },
      ],
    };
  }

  return 'https://tiles.openfreemap.org/styles/positron';
}

export function MapView({
  liveFeeds,
  showEarthquakes,
  showFaults,
  activeLayer,
  layerOpacity,
  weatherGrid = null,
  weatherStepIndex = 0,
  selectedLocation,
  flyToTarget,
  onSelectCoordinates,
  onInspectOverlayFeature,
}: MapViewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const windCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const mapRef = useRef<Map | null>(null);
  const markerRef = useRef<Marker | null>(null);
  const loadedRef = useRef(false);
  const fallbackAppliedRef = useRef(false);
  const [styleReadyCount, setStyleReadyCount] = useState(0);
  const onSelectRef = useRef(onSelectCoordinates);
  onSelectRef.current = onSelectCoordinates;
  const onInspectOverlayRef = useRef(onInspectOverlayFeature);
  onInspectOverlayRef.current = onInspectOverlayFeature;
  const activeLayerRef = useRef(activeLayer);
  activeLayerRef.current = activeLayer;
  const layerOpacityRef = useRef(layerOpacity);
  layerOpacityRef.current = layerOpacity;
  const liveFeedsRef = useRef(liveFeeds);
  liveFeedsRef.current = liveFeeds;
  const provincesCacheRef = useRef<LiveGeoJsonCollection<GeoJSON.Feature> | null>(null);
  const activeWeatherKindRef = useRef<string | null>(null);

  // Initialize MapLibre instance
  useEffect(() => {
    if (!containerRef.current) return;
    ensurePmtilesProtocol();

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: getBasemapStyle(),
      center: TURKEY_CENTER,
      zoom: 5.7,
      minZoom: 4.6,
      maxZoom: 16,
      maxBounds: TURKEY_BOUNDS,
      attributionControl: false,
    });

    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'bottom-right');
    map.addControl(
      new maplibregl.AttributionControl({
        compact: true,
        customAttribution: 'Açık Veri • Ticari Olmayan',
      }),
      'bottom-right'
    );
    window.requestAnimationFrame(() => {
      containerRef.current
        ?.querySelector('.maplibregl-ctrl-attrib')
        ?.classList.remove('maplibregl-compact-show');
    });

    map.on('error', (e) => {
      if (!loadedRef.current && !fallbackAppliedRef.current && e?.error) {
        fallbackAppliedRef.current = true;
        map.setStyle(FALLBACK_RASTER_STYLE);
      }
    });

    const setupLiveSources = () => {
      loadedRef.current = true;
      setStyleReadyCount((c) => c + 1);

      if (!map.getSource('live-earthquakes')) {
        map.addSource('live-earthquakes', {
          type: 'geojson',
          data: liveFeeds.earthquakes,
        });
        map.addLayer({
          id: 'live-earthquakes-circle',
          type: 'circle',
          source: 'live-earthquakes',
          paint: {
            'circle-radius': [
              'interpolate',
              ['linear'],
              ['coalesce', ['get', 'magnitude'], 2],
              1.5,
              4,
              3.5,
              8,
              5.0,
              14,
              6.5,
              22,
            ],
            'circle-color': [
              'interpolate',
              ['linear'],
              ['coalesce', ['get', 'magnitude'], 2],
              2.0,
              '#38bdf8',
              3.5,
              '#facc15',
              4.5,
              '#f97316',
              5.5,
              '#ef4444',
            ],
            'circle-opacity': 0.85,
            'circle-stroke-width': 2,
            'circle-stroke-color': '#ffffff',
          },
        });
      }

      if (!map.getSource(PERSISTENT_FAULTS_SOURCE_ID)) {
        map.addSource(PERSISTENT_FAULTS_SOURCE_ID, {
          type: 'geojson',
          data: '/data/layers/turkey_active_faults.geojson',
        });
        map.addLayer(
          {
            id: PERSISTENT_FAULTS_LAYER_ID,
            type: 'line',
            source: PERSISTENT_FAULTS_SOURCE_ID,
            layout: {
              visibility: 'none',
              'line-cap': 'round',
              'line-join': 'round',
            },
            paint: {
              'line-color': [
                'case',
                ['>=', ['coalesce', ['get', 'slip_rate_mm'], 0], 10],
                '#ef4444',
                ['>=', ['coalesce', ['get', 'slip_rate_mm'], 0], 2],
                '#f97316',
                '#facc15',
              ],
              'line-width': [
                'interpolate',
                ['linear'],
                ['zoom'],
                5,
                ['case', ['>=', ['coalesce', ['get', 'slip_rate_mm'], 0], 10], 2.0, 1.2],
                9,
                ['case', ['>=', ['coalesce', ['get', 'slip_rate_mm'], 0], 10], 3.2, 2.0],
              ],
              'line-opacity': 0.85,
            },
          },
          'live-earthquakes-circle'
        );
      }
    };

    map.on('style.load', setupLiveSources);

    const interactivePointLayerIds = ['live-earthquakes-circle'];

    map.on('click', (e) => {
      const existingPointLayers = interactivePointLayerIds.filter((id) => map.getLayer(id));
      const features = existingPointLayers.length
        ? map.queryRenderedFeatures(e.point, { layers: existingPointLayers })
        : [];

      if (features.length > 0) {
        const f = features[0];
        const props = f.properties || {};
        const coords = (f.geometry as GeoJSON.Point).coordinates;
        const magLine =
          props.magnitude !== undefined
            ? `<div>Büyüklük: <b>M${Number(props.magnitude).toFixed(1)}</b> • Derinlik: ${Number(
                props.depthKm ?? 0
              ).toFixed(1)} km</div>`
            : '';

        new Popup({ closeButton: true, maxWidth: '280px' })
          .setLngLat([coords[0], coords[1]])
          .setHTML(
            `<div class="space-y-1">
              <div class="font-semibold text-[#190a2d]">${props.title || 'Canlı Olay'}</div>
              ${magLine}
              <div class="text-[#5c6b8a]">Kaynak: ${props.source || '-'}</div>
              <div class="text-[#5c6b8a]">${new Date(props.time).toLocaleString('tr-TR')}</div>
            </div>`
          )
          .addTo(map);
        return;
      }

      const currentLayer = activeLayerRef.current;
      const styleMode = currentLayer?.geojsonStyle;

      // Popup for active air stations or dam occupancy points
      if ((styleMode === 'air-stations' || styleMode === 'dams') && map.getLayer('active-risk-overlay')) {
        const overlayHits = map.queryRenderedFeatures(e.point, { layers: ['active-risk-overlay'] });
        if (overlayHits.length > 0) {
          const hit = overlayHits[0];
          const p = hit.properties || {};
          const coords = (hit.geometry as GeoJSON.Point).coordinates;
          if (styleMode === 'air-stations') {
            const metrics = [
              p.pm10 != null ? `PM10: <b>${p.pm10}</b>` : '',
              p.pm25 != null ? `PM2.5: <b>${p.pm25}</b>` : '',
              p.no2 != null ? `NO₂: <b>${p.no2}</b>` : '',
              p.so2 != null ? `SO₂: <b>${p.so2}</b>` : '',
            ]
              .filter(Boolean)
              .join(' • ');
            new Popup({ closeButton: true, maxWidth: '290px' })
              .setLngLat([coords[0], coords[1]])
              .setHTML(
                `<div class="space-y-1">
                  <div class="font-semibold text-[#12826b]">${p.name || 'Hava İstasyonu'}</div>
                  <div class="text-[#5c6b8a]">${[p.town, p.province].filter(Boolean).join(', ')}</div>
                  <div>HKİ (AQI): <b>${p.aqi ?? '-'}</b> ${p.dominant ? `(${p.dominant})` : ''}</div>
                  ${metrics ? `<div class="text-[11px] text-[#5c6b8a]">${metrics}</div>` : ''}
                  <div class="text-[10px] text-[#5c6b8a]">${p.source || ''}</div>
                </div>`
              )
              .addTo(map);
            return;
          }
          if (styleMode === 'dams') {
            const deltaText =
              p.delta7d !== null && p.delta7d !== undefined
                ? ` • 7g değişim: <b>${Number(p.delta7d) >= 0 ? '+' : ''}${p.delta7d}%</b>`
                : '';
            new Popup({ closeButton: true, maxWidth: '280px' })
              .setLngLat([coords[0], coords[1]])
              .setHTML(
                `<div class="space-y-1">
                  <div class="font-semibold text-[#190a2d]">${p.name || p.province}</div>
                  <div>Doluluk: <b>%${p.occupancyPct}</b> (${p.status || '-'})${deltaText}</div>
                  ${p.reservoirCount ? `<div class="text-[#5c6b8a]">${p.reservoirCount} baraj/ölçüm noktası</div>` : ''}
                  <div class="text-[10px] text-[#5c6b8a]">${p.source || ''}</div>
                </div>`
              )
              .addTo(map);
            return;
          }
        }
      }

      // Popup for clicked active fault segment (either persistent toggle or active fault layer)
      const faultClickLayers = [
        ...(styleMode === 'active-faults' && map.getLayer('active-risk-overlay') ? ['active-risk-overlay'] : []),
        ...(map.getLayer(PERSISTENT_FAULTS_LAYER_ID) ? [PERSISTENT_FAULTS_LAYER_ID] : []),
      ];
      if (faultClickLayers.length > 0) {
        const faultHits = map.queryRenderedFeatures(e.point, { layers: faultClickLayers });
        if (faultHits.length > 0) {
          const p = faultHits[0].properties || {};
          new Popup({ closeButton: true, maxWidth: '280px' })
            .setLngLat(e.lngLat)
            .setHTML(
              `<div class="space-y-1">
                <div class="font-semibold text-rose-700">${p.name || 'Diri Fay Segmenti'}</div>
                <div class="text-[#190a2d]">Tür: ${translateSlipType(p.slip_type)}</div>
                ${p.net_slip_rate ? `<div>Kayma Hızı: <b>${p.net_slip_rate} mm/yıl</b></div>` : ''}
                <div class="text-[10px] text-[#5c6b8a]">${p.catalog_name || 'GEM / MTA'}</div>
              </div>`
            )
            .addTo(map);
          return;
        }
      }

      onSelectRef.current(e.lngLat.lat, e.lngLat.lng);

      if (currentLayer?.geojsonUrl && map.getLayer('active-risk-overlay')?.type === 'fill') {
        const polyHits = map.queryRenderedFeatures(e.point, { layers: ['active-risk-overlay'] });
        if (polyHits.length > 0) {
          const props = polyHits[0].properties || {};
          if (styleMode === 'mgm-warnings') {
            const levelTr = translateMgmLevel(props.mgmLevel);
            const detailParts = [
              props.name,
              props.mgmEvent || (props.mgmLevel === 'none' ? 'Aktif uyarı bulunmuyor' : ''),
            ].filter(Boolean);
            onInspectOverlayRef.current?.({
              layerId: currentLayer.id,
              layerName: currentLayer.name,
              value: null,
              unit: currentLayer.unit,
              status: 'ok',
              detail: `${levelTr}${detailParts.length ? ` • ${detailParts.join(' — ')}` : ''}`,
            });
          } else {
            const score = typeof props.bws_score === 'number' ? props.bws_score : Number(props.bws_score);
            const hasScore = Number.isFinite(score);
            const labelTr = translateWaterStressLabel(props.bws_label);
            const areaParts = [props.name_1, props.name_0].filter(Boolean).join(', ');
            const detail = [labelTr, areaParts].filter(Boolean).join(' • ');
            onInspectOverlayRef.current?.({
              layerId: currentLayer.id,
              layerName: currentLayer.name,
              value: hasScore ? Number(score.toFixed(2)) : null,
              unit: currentLayer.unit,
              status: hasScore ? 'ok' : 'nodata',
              detail: detail || undefined,
            });
          }
        } else {
          onInspectOverlayRef.current?.(null);
        }
      } else if (!currentLayer?.weatherField) {
        onInspectOverlayRef.current?.(null);
      }
    });

    map.on('mousemove', (e) => {
      const styleMode = activeLayerRef.current?.geojsonStyle;
      const hoverLayers = [
        ...interactivePointLayerIds,
        ...(styleMode === 'air-stations' || styleMode === 'dams' || styleMode === 'active-faults'
          ? ['active-risk-overlay']
          : []),
        PERSISTENT_FAULTS_LAYER_ID,
      ].filter((id) => map.getLayer(id));
      if (!hoverLayers.length) return;
      const hits = map.queryRenderedFeatures(e.point, { layers: hoverLayers });
      map.getCanvas().style.cursor = hits.length > 0 ? 'pointer' : 'crosshair';
    });

    mapRef.current = map;

    return () => {
      markerRef.current?.remove();
      map.remove();
      mapRef.current = null;
      loadedRef.current = false;
    };
  }, []);

  // Sync live GeoJSON feeds & visibility
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loadedRef.current) return;

    const eqSource = map.getSource('live-earthquakes') as maplibregl.GeoJSONSource | undefined;
    eqSource?.setData(liveFeeds.earthquakes);
    if (map.getLayer('live-earthquakes-circle')) {
      map.setLayoutProperty(
        'live-earthquakes-circle',
        'visibility',
        showEarthquakes ? 'visible' : 'none'
      );
    }
  }, [liveFeeds, showEarthquakes, styleReadyCount]);

  // Toggle persistent active fault lines
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loadedRef.current || !map.getLayer(PERSISTENT_FAULTS_LAYER_ID)) return;
    const hideDuplicate = activeLayer?.id === 'turkey_active_faults';
    map.setLayoutProperty(
      PERSISTENT_FAULTS_LAYER_ID,
      'visibility',
      showFaults && !hideDuplicate ? 'visible' : 'none'
    );
  }, [showFaults, activeLayer?.id, styleReadyCount]);

  // Manage active overlay raster/image/geojson/DEM/PMTiles layer (non-weatherField layers)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loadedRef.current) return;

    // Weather field layers are managed smoothly by the dedicated weather effect below
    if (activeLayer?.weatherField) {
      if (activeWeatherKindRef.current !== activeLayer.weatherField) {
        for (const layerId of OVERLAY_LAYER_IDS) {
          if (map.getLayer(layerId)) map.removeLayer(layerId);
        }
        if (map.getSource(OVERLAY_SOURCE_ID)) map.removeSource(OVERLAY_SOURCE_ID);
      }
      return;
    }

    activeWeatherKindRef.current = null;
    let cancelled = false;

    for (const layerId of OVERLAY_LAYER_IDS) {
      if (map.getLayer(layerId)) map.removeLayer(layerId);
    }
    if (map.getSource(OVERLAY_SOURCE_ID)) map.removeSource(OVERLAY_SOURCE_ID);

    if (!activeLayer) return;

    const beforeId = map.getLayer('live-earthquakes-circle')
      ? 'live-earthquakes-circle'
      : undefined;
    const opacity = layerOpacityRef.current;

    if (activeLayer.tileUrl) {
      map.addSource(OVERLAY_SOURCE_ID, {
        type: 'raster',
        tiles: [activeLayer.tileUrl],
        tileSize: activeLayer.tileSize ?? 256,
        maxzoom: activeLayer.maxZoom ?? 9,
        attribution: activeLayer.attribution,
      });
      map.addLayer(
        {
          id: 'active-risk-overlay',
          type: 'raster',
          source: OVERLAY_SOURCE_ID,
          paint: { 'raster-opacity': opacity },
        },
        beforeId
      );
    } else if (activeLayer.imageUrl && activeLayer.imageBounds) {
      map.addSource(OVERLAY_SOURCE_ID, {
        type: 'image',
        url: activeLayer.imageUrl,
        coordinates: activeLayer.imageBounds,
      });
      map.addLayer(
        {
          id: 'active-risk-overlay',
          type: 'raster',
          source: OVERLAY_SOURCE_ID,
          paint: { 'raster-opacity': opacity },
        },
        beforeId
      );
    } else if (activeLayer.geojsonUrl) {
      const styleMode = activeLayer.geojsonStyle ?? 'water-stress';

      if (styleMode === 'active-faults') {
        map.addSource(OVERLAY_SOURCE_ID, {
          type: 'geojson',
          data: activeLayer.geojsonUrl,
          attribution: activeLayer.attribution,
        });
        map.addLayer(
          {
            id: 'active-risk-overlay',
            type: 'line',
            source: OVERLAY_SOURCE_ID,
            layout: { 'line-cap': 'round', 'line-join': 'round' },
            paint: {
              'line-color': [
                'case',
                ['>=', ['coalesce', ['get', 'slip_rate_mm'], 0], 10],
                '#ef4444',
                ['>=', ['coalesce', ['get', 'slip_rate_mm'], 0], 2],
                '#f97316',
                '#facc15',
              ],
              'line-width': [
                'interpolate',
                ['linear'],
                ['zoom'],
                5,
                ['case', ['>=', ['coalesce', ['get', 'slip_rate_mm'], 0], 10], 2.4, 1.4],
                9,
                ['case', ['>=', ['coalesce', ['get', 'slip_rate_mm'], 0], 10], 3.8, 2.4],
              ],
              'line-opacity': opacity,
            },
          },
          beforeId
        );
      } else if (styleMode === 'air-stations') {
        map.addSource(OVERLAY_SOURCE_ID, {
          type: 'geojson',
          data: activeLayer.geojsonUrl,
          attribution: activeLayer.attribution,
        });
        map.addLayer(
          {
            id: 'active-risk-overlay',
            type: 'circle',
            source: OVERLAY_SOURCE_ID,
            paint: {
              'circle-radius': ['interpolate', ['linear'], ['zoom'], 5, 4.5, 9, 8],
              'circle-color': [
                'step',
                ['coalesce', ['get', 'aqi'], 25],
                '#10b981',
                51,
                '#facc15',
                101,
                '#f97316',
                151,
                '#ef4444',
              ],
              'circle-opacity': opacity,
              'circle-stroke-width': 1.5,
              'circle-stroke-color': '#ffffff',
            },
          },
          beforeId
        );
      } else if (styleMode === 'dams') {
        map.addSource(OVERLAY_SOURCE_ID, {
          type: 'geojson',
          data: activeLayer.geojsonUrl,
          attribution: activeLayer.attribution,
        });
        map.addLayer(
          {
            id: 'active-risk-overlay',
            type: 'circle',
            source: OVERLAY_SOURCE_ID,
            paint: {
              'circle-radius': ['interpolate', ['linear'], ['zoom'], 5, 7.5, 9, 12],
              'circle-color': [
                'step',
                ['coalesce', ['get', 'occupancyPct'], 0],
                '#ef4444',
                30,
                '#f59e0b',
                50,
                '#38bdf8',
                75,
                '#10b981',
              ],
              'circle-opacity': opacity,
              'circle-stroke-width': 1.8,
              'circle-stroke-color': '#ffffff',
            },
          },
          beforeId
        );
        if (map.getStyle()?.glyphs) {
          map.addLayer(
            {
              id: 'active-risk-overlay-labels',
              type: 'symbol',
              source: OVERLAY_SOURCE_ID,
              layout: {
                'text-field': ['concat', ['to-string', ['round', ['get', 'occupancyPct']]], '%'],
                'text-size': 10,
                'text-offset': [0, 1.4],
                'text-allow-overlap': false,
              },
              paint: {
                'text-color': '#190a2d',
                'text-halo-color': '#ffffff',
                'text-halo-width': 1.6,
              },
            },
            beforeId
          );
        }
      } else if (styleMode === 'mgm-warnings') {
        const loadProvincesWithMgm = async () => {
          let provGeo = provincesCacheRef.current;
          if (!provGeo) {
            const res = await fetch(activeLayer.geojsonUrl!);
            if (!res.ok) return;
            provGeo = (await res.json()) as LiveGeoJsonCollection<GeoJSON.Feature>;
            provincesCacheRef.current = provGeo;
          }
          if (cancelled) return;

          const rank = { none: 0, yellow: 1, orange: 2, red: 3 } as const;
          const byPlate = new globalThis.Map<
            number,
            { level: 'yellow' | 'orange' | 'red'; events: string[] }
          >();
          for (const w of liveFeedsRef.current.mgmWarnings.warnings) {
            const prev = byPlate.get(w.plate);
            if (!prev || rank[w.level] > rank[prev.level]) {
              byPlate.set(w.plate, { level: w.level, events: [w.event] });
            } else if (!prev.events.includes(w.event)) {
              prev.events.push(w.event);
            }
          }

          const enriched: GeoJSON.FeatureCollection = {
            type: 'FeatureCollection',
            features: provGeo.features.map((f) => {
              const plate = Number(f.properties?.plate);
              const hit = byPlate.get(plate);
              return {
                ...f,
                properties: {
                  ...f.properties,
                  mgmLevel: hit?.level ?? 'none',
                  mgmEvent: hit?.events.join(', ') ?? '',
                },
              };
            }),
          };

          if (map.getSource(OVERLAY_SOURCE_ID)) return;
          map.addSource(OVERLAY_SOURCE_ID, {
            type: 'geojson',
            data: enriched,
            attribution: activeLayer.attribution,
          });
          const beforeNow = map.getLayer('live-earthquakes-circle')
            ? 'live-earthquakes-circle'
            : undefined;
          map.addLayer(
            {
              id: 'active-risk-overlay',
              type: 'fill',
              source: OVERLAY_SOURCE_ID,
              paint: {
                'fill-color': [
                  'match',
                  ['get', 'mgmLevel'],
                  'red',
                  '#ef4444',
                  'orange',
                  '#f97316',
                  'yellow',
                  '#facc15',
                  '#334155',
                ],
                'fill-opacity': [
                  'match',
                  ['get', 'mgmLevel'],
                  'none',
                  Math.min(0.28, opacity * 0.35),
                  opacity,
                ],
              },
            },
            beforeNow
          );
          map.addLayer(
            {
              id: 'active-risk-overlay-outline',
              type: 'line',
              source: OVERLAY_SOURCE_ID,
              paint: {
                'line-color': 'rgba(148, 163, 184, 0.55)',
                'line-width': 0.9,
                'line-opacity': Math.min(1, opacity + 0.15),
              },
            },
            beforeNow
          );
        };
        loadProvincesWithMgm().catch(() => {});
      } else {
        map.addSource(OVERLAY_SOURCE_ID, {
          type: 'geojson',
          data: activeLayer.geojsonUrl,
          attribution: activeLayer.attribution,
        });
        map.addLayer(
          {
            id: 'active-risk-overlay',
            type: 'fill',
            source: OVERLAY_SOURCE_ID,
            paint: {
              'fill-color': [
                'case',
                ['==', ['typeof', ['get', 'bws_score']], 'number'],
                [
                  'step',
                  ['get', 'bws_score'],
                  '#fef08a',
                  1,
                  '#fde047',
                  2,
                  '#fb923c',
                  3,
                  '#dc2626',
                  4,
                  '#7f1d1d',
                ],
                '#64748b',
              ],
              'fill-opacity': opacity,
            },
          },
          beforeId
        );
        map.addLayer(
          {
            id: 'active-risk-overlay-outline',
            type: 'line',
            source: OVERLAY_SOURCE_ID,
            paint: {
              'line-color': 'rgba(15, 23, 42, 0.55)',
              'line-width': 0.8,
              'line-opacity': Math.min(1, opacity + 0.15),
            },
          },
          beforeId
        );
      }
    } else if (activeLayer.demTileUrl) {
      map.addSource(OVERLAY_SOURCE_ID, {
        type: 'raster-dem',
        tiles: [activeLayer.demTileUrl],
        encoding: activeLayer.demEncoding ?? 'terrarium',
        tileSize: 256,
        maxzoom: activeLayer.maxZoom ?? 14,
        attribution: activeLayer.attribution,
      });
      map.addLayer(
        {
          id: 'active-risk-overlay',
          type: 'color-relief',
          source: OVERLAY_SOURCE_ID,
          paint: {
            'color-relief-opacity': opacity,
            'color-relief-color': [
              'interpolate',
              ['linear'],
              ['elevation'],
              -10,
              'rgba(0, 0, 0, 0)',
              0.5,
              '#065f46',
              250,
              '#10b981',
              750,
              '#ca8a04',
              1500,
              '#c2410c',
              2500,
              '#a855f7',
              4500,
              '#f8fafc',
            ],
          },
        },
        beforeId
      );
      map.addLayer(
        {
          id: 'active-risk-hillshade',
          type: 'hillshade',
          source: OVERLAY_SOURCE_ID,
          paint: {
            'hillshade-exaggeration': Math.min(0.45, opacity * 0.45),
            'hillshade-shadow-color': '#020617',
            'hillshade-highlight-color': '#f8fafc',
          },
        },
        beforeId
      );
    } else if (activeLayer.pmtilesUrl && activeLayer.status === 'live') {
      map.addSource(OVERLAY_SOURCE_ID, {
        type: 'raster',
        url: `pmtiles://${activeLayer.pmtilesUrl}`,
        tileSize: 256,
        attribution: activeLayer.attribution,
      });
      map.addLayer(
        {
          id: 'active-risk-overlay',
          type: 'raster',
          source: OVERLAY_SOURCE_ID,
          paint: { 'raster-opacity': opacity },
        },
        beforeId
      );
    }

    return () => {
      cancelled = true;
    };
  }, [activeLayer, liveFeeds.mgmWarnings, styleReadyCount]);

  // Manage live Criora-style weather raster field (Precipitation, Temperature, Wind Speed)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loadedRef.current) return;
    const kind = activeLayer?.weatherField;
    if (!kind || !weatherGrid) return;

    const dataUrl = renderWeatherFieldDataUrl(weatherGrid, kind, weatherStepIndex);
    if (!dataUrl) return;

    const existingSource = map.getSource(OVERLAY_SOURCE_ID) as maplibregl.ImageSource | undefined;
    if (existingSource && activeWeatherKindRef.current === kind && typeof existingSource.updateImage === 'function') {
      existingSource.updateImage({
        url: dataUrl,
        coordinates: WEATHER_IMAGE_BOUNDS,
      });
      return;
    }

    for (const layerId of OVERLAY_LAYER_IDS) {
      if (map.getLayer(layerId)) map.removeLayer(layerId);
    }
    if (map.getSource(OVERLAY_SOURCE_ID)) map.removeSource(OVERLAY_SOURCE_ID);

    // Place weather wash underneath Positron place labels & earthquake circles so labels remain razor sharp
    const styleLayers = map.getStyle()?.layers ?? [];
    const firstSymbol = styleLayers.find(
      (l) => l.type === 'symbol' && l.id !== 'active-risk-overlay-labels'
    );
    const beforeId =
      firstSymbol && map.getLayer(firstSymbol.id)
        ? firstSymbol.id
        : map.getLayer('live-earthquakes-circle')
          ? 'live-earthquakes-circle'
          : undefined;

    map.addSource(OVERLAY_SOURCE_ID, {
      type: 'image',
      url: dataUrl,
      coordinates: WEATHER_IMAGE_BOUNDS,
    });
    map.addLayer(
      {
        id: 'active-risk-overlay',
        type: 'raster',
        source: OVERLAY_SOURCE_ID,
        paint: {
          'raster-opacity': layerOpacityRef.current,
          'raster-fade-duration': 0,
        },
      },
      beforeId
    );
    activeWeatherKindRef.current = kind;
  }, [activeLayer?.weatherField, weatherGrid, weatherStepIndex, styleReadyCount]);

  // 60 FPS Animated Wind Streamline Particles Canvas (active when weatherField === 'wind')
  useEffect(() => {
    const map = mapRef.current;
    const canvas = windCanvasRef.current;
    if (!map || !canvas) return;

    const isWindActive = activeLayer?.weatherField === 'wind' && Boolean(weatherGrid);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (!isWindActive || !weatherGrid) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }

    let animId = 0;
    let isInteracting = false;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    let cssW = 1;
    let cssH = 1;

    const syncCanvasSize = () => {
      const rect = canvas.parentElement?.getBoundingClientRect();
      cssW = Math.max(1, Math.round(rect?.width || window.innerWidth));
      cssH = Math.max(1, Math.round(rect?.height || window.innerHeight));
      const targetW = Math.round(cssW * dpr);
      const targetH = Math.round(cssH * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
    };
    syncCanvasSize();

    const particleCount = cssW < 768 ? 850 : 1650;
    interface WindParticle {
      x: number;
      y: number;
      age: number;
      maxAge: number;
    }

    const particles: WindParticle[] = Array.from({ length: particleCount }, () => ({
      x: Math.random() * cssW,
      y: Math.random() * cssH,
      age: Math.floor(Math.random() * 75),
      maxAge: 48 + Math.floor(Math.random() * 52),
    }));

    const respawn = (p: WindParticle) => {
      p.x = Math.random() * cssW;
      p.y = Math.random() * cssH;
      p.age = 0;
      p.maxAge = 48 + Math.floor(Math.random() * 52);
    };

    const latToMerc = (lat: number) => {
      const clamped = Math.max(-85, Math.min(85, lat));
      return Math.log(Math.tan(Math.PI / 4 + (clamped * Math.PI) / 360));
    };
    const mercToLat = (m: number) => ((2 * Math.atan(Math.exp(m)) - Math.PI / 2) * 180) / Math.PI;

    const stepIdx = Math.max(0, Math.min(weatherGrid.times.length - 1, weatherStepIndex));
    const uField = weatherGrid.windU[stepIdx];
    const vField = weatherGrid.windV[stepIdx];

    const clearTrails = () => {
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.restore();
    };

    const onMoveStart = () => {
      isInteracting = true;
      clearTrails();
    };
    const onMoveEnd = () => {
      isInteracting = false;
      syncCanvasSize();
    };
    const onResize = () => {
      syncCanvasSize();
      clearTrails();
    };

    map.on('movestart', onMoveStart);
    map.on('moveend', onMoveEnd);
    map.on('resize', onResize);

    // Pre-allocated path buckets for batched 3-stroke rendering (<1.2ms/frame)
    const bucket0: number[] = [];
    const bucket1: number[] = [];
    const bucket2: number[] = [];

    const renderFrame = () => {
      animId = window.requestAnimationFrame(renderFrame);
      if (isInteracting) return;

      // Decay existing streamline alpha while preserving 100% transparent background
      ctx.globalCompositeOperation = 'destination-in';
      ctx.fillStyle = 'rgba(0, 0, 0, 0.92)';
      ctx.fillRect(0, 0, cssW, cssH);
      ctx.globalCompositeOperation = 'source-over';

      const bounds = map.getBounds();
      const west = bounds.getWest();
      const east = bounds.getEast();
      const lonSpan = east - west;
      const mercN = latToMerc(bounds.getNorth());
      const mercS = latToMerc(bounds.getSouth());
      const mercSpan = mercN - mercS;
      if (lonSpan <= 0 || mercSpan <= 0) return;

      const zoom = map.getZoom();
      const velScale = 0.058 * Math.pow(1.16, zoom - 5.7);

      bucket0.length = 0;
      bucket1.length = 0;
      bucket2.length = 0;

      for (let i = 0; i < particles.length; i += 1) {
        const p = particles[i];
        if (p.age >= p.maxAge) {
          respawn(p);
        }

        const lon = west + (p.x / cssW) * lonSpan;
        const mercY = mercN - (p.y / cssH) * mercSpan;
        const lat = mercToLat(mercY);

        if (
          lon < weatherGrid.lonMin ||
          lon > weatherGrid.lonMax ||
          lat < weatherGrid.latMin ||
          lat > weatherGrid.latMax
        ) {
          respawn(p);
          continue;
        }

        const u = sampleBilinearScalar(uField, weatherGrid, lon, lat);
        const v = sampleBilinearScalar(vField, weatherGrid, lon, lat);
        const speed = Math.hypot(u, v);

        if (speed < 0.6) {
          p.age += 2;
          continue;
        }

        const nx = p.x + u * velScale;
        const ny = p.y - v * velScale;

        if (speed >= 36) {
          bucket2.push(p.x, p.y, nx, ny);
        } else if (speed >= 16) {
          bucket1.push(p.x, p.y, nx, ny);
        } else {
          bucket0.push(p.x, p.y, nx, ny);
        }

        p.x = nx;
        p.y = ny;
        p.age += 1;

        if (nx < 0 || nx > cssW || ny < 0 || ny > cssH) {
          respawn(p);
        }
      }

      const opacityMult = Math.max(0.35, Math.min(1, layerOpacityRef.current + 0.15));
      ctx.lineCap = 'round';

      if (bucket0.length > 0) {
        ctx.beginPath();
        for (let i = 0; i < bucket0.length; i += 4) {
          ctx.moveTo(bucket0[i], bucket0[i + 1]);
          ctx.lineTo(bucket0[i + 2], bucket0[i + 3]);
        }
        ctx.lineWidth = 1.25;
        ctx.strokeStyle = `rgba(25, 10, 45, ${(0.42 * opacityMult).toFixed(2)})`;
        ctx.stroke();
      }

      if (bucket1.length > 0) {
        ctx.beginPath();
        for (let i = 0; i < bucket1.length; i += 4) {
          ctx.moveTo(bucket1[i], bucket1[i + 1]);
          ctx.lineTo(bucket1[i + 2], bucket1[i + 3]);
        }
        ctx.lineWidth = 1.65;
        ctx.strokeStyle = `rgba(12, 74, 110, ${(0.72 * opacityMult).toFixed(2)})`;
        ctx.stroke();
      }

      if (bucket2.length > 0) {
        ctx.beginPath();
        for (let i = 0; i < bucket2.length; i += 4) {
          ctx.moveTo(bucket2[i], bucket2[i + 1]);
          ctx.lineTo(bucket2[i + 2], bucket2[i + 3]);
        }
        ctx.lineWidth = 2.2;
        ctx.strokeStyle = `rgba(126, 20, 118, ${(0.9 * opacityMult).toFixed(2)})`;
        ctx.stroke();
      }
    };

    animId = window.requestAnimationFrame(renderFrame);

    return () => {
      window.cancelAnimationFrame(animId);
      map.off('movestart', onMoveStart);
      map.off('moveend', onMoveEnd);
      map.off('resize', onResize);
      clearTrails();
    };
  }, [activeLayer?.weatherField, weatherGrid, weatherStepIndex]);
  // Update active overlay opacity
  useEffect(() => {
    const map = mapRef.current;
    const overlayLayer = map?.getLayer('active-risk-overlay');
    if (!map || !overlayLayer) return;

    if (overlayLayer.type === 'raster') {
      map.setPaintProperty('active-risk-overlay', 'raster-opacity', layerOpacity);
    } else if (overlayLayer.type === 'line') {
      map.setPaintProperty('active-risk-overlay', 'line-opacity', layerOpacity);
    } else if (overlayLayer.type === 'circle') {
      map.setPaintProperty('active-risk-overlay', 'circle-opacity', layerOpacity);
    } else if (overlayLayer.type === 'fill') {
      if (activeLayer?.geojsonStyle === 'mgm-warnings') {
        map.setPaintProperty('active-risk-overlay', 'fill-opacity', [
          'match',
          ['get', 'mgmLevel'],
          'none',
          Math.min(0.28, layerOpacity * 0.35),
          layerOpacity,
        ]);
      } else {
        map.setPaintProperty('active-risk-overlay', 'fill-opacity', layerOpacity);
      }
      if (map.getLayer('active-risk-overlay-outline')) {
        map.setPaintProperty(
          'active-risk-overlay-outline',
          'line-opacity',
          Math.min(1, layerOpacity + 0.15)
        );
      }
    } else if (overlayLayer.type === 'color-relief') {
      map.setPaintProperty('active-risk-overlay', 'color-relief-opacity', layerOpacity);
      if (map.getLayer('active-risk-hillshade')) {
        map.setPaintProperty(
          'active-risk-hillshade',
          'hillshade-exaggeration',
          Math.min(0.45, layerOpacity * 0.45)
        );
      }
    }
  }, [layerOpacity, activeLayer?.geojsonStyle]);

  // Selected location pin
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (!selectedLocation) {
      markerRef.current?.remove();
      markerRef.current = null;
      return;
    }

    if (!markerRef.current) {
      const el = document.createElement('div');
      el.className =
        'h-4 w-4 rounded-full bg-[#18b495] border-2 border-white shadow-[0_0_0_5px_rgba(24,180,149,0.28),0_4px_12px_rgba(25,10,45,0.35)]';
      markerRef.current = new maplibregl.Marker({ element: el })
        .setLngLat([selectedLocation.lon, selectedLocation.lat])
        .addTo(map);
    } else {
      markerRef.current.setLngLat([selectedLocation.lon, selectedLocation.lat]);
    }
  }, [selectedLocation]);

  // Fly to target on search / event click
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !flyToTarget) return;
    map.flyTo({
      center: [flyToTarget.lon, flyToTarget.lat],
      zoom: flyToTarget.zoom ?? 8.5,
      duration: 900,
    });
  }, [flyToTarget]);

  return (
    <div className="relative h-full w-full bg-[#eceae6]">
      <div ref={containerRef} className="h-full w-full" />
      <canvas ref={windCanvasRef} className="pointer-events-none absolute inset-0 z-[4]" />
    </div>
  );
}
