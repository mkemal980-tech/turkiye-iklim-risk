import { useEffect, useRef, useState } from 'react';
import maplibregl, { Map, Marker, Popup } from 'maplibre-gl';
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
  name: 'Carto Dark Fallback',
  sources: {
    'carto-dark': {
      type: 'raster',
      tiles: [
        'https://a.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}@2x.png',
        'https://b.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}@2x.png',
        'https://c.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}@2x.png',
      ],
      tileSize: 256,
      attribution: '© OpenStreetMap contributors, © CARTO',
    },
  },
  layers: [
    {
      id: 'carto-dark-layer',
      type: 'raster',
      source: 'carto-dark',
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
          paint: { 'background-color': '#0b1220' },
        },
        {
          id: 'water',
          type: 'fill',
          source: 'protomaps',
          'source-layer': 'water',
          paint: { 'fill-color': '#0f2342' },
        },
        {
          id: 'roads',
          type: 'line',
          source: 'protomaps',
          'source-layer': 'roads',
          paint: { 'line-color': '#334155', 'line-width': 0.8 },
        },
        {
          id: 'boundaries',
          type: 'line',
          source: 'protomaps',
          'source-layer': 'boundaries',
          paint: { 'line-color': '#64748b', 'line-width': 1 },
        },
      ],
    };
  }

  return 'https://tiles.openfreemap.org/styles/dark';
}

export function MapView({
  liveFeeds,
  showEarthquakes,
  showFaults,
  activeLayer,
  layerOpacity,
  selectedLocation,
  flyToTarget,
  onSelectCoordinates,
  onInspectOverlayFeature,
}: MapViewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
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
        compact: false,
        customAttribution: 'Açık Veri • Ticari Olmayan',
      }),
      'bottom-right'
    );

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
            'circle-opacity': 0.82,
            'circle-stroke-width': 1.5,
            'circle-stroke-color': '#0f172a',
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
              <div class="font-semibold text-sky-300">${props.title || 'Canlı Olay'}</div>
              ${magLine}
              <div class="text-slate-400">Kaynak: ${props.source || '-'}</div>
              <div class="text-slate-400">${new Date(props.time).toLocaleString('tr-TR')}</div>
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
                  <div class="font-semibold text-emerald-300">${p.name || 'Hava İstasyonu'}</div>
                  <div class="text-slate-300">${[p.town, p.province].filter(Boolean).join(', ')}</div>
                  <div>HKİ (AQI): <b>${p.aqi ?? '-'}</b> ${p.dominant ? `(${p.dominant})` : ''}</div>
                  ${metrics ? `<div class="text-[11px] text-slate-300">${metrics}</div>` : ''}
                  <div class="text-[10px] text-slate-400">${p.source || ''}</div>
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
                  <div class="font-semibold text-sky-300">${p.name || p.province}</div>
                  <div>Doluluk: <b>%${p.occupancyPct}</b> (${p.status || '-'})${deltaText}</div>
                  ${p.reservoirCount ? `<div class="text-slate-300">${p.reservoirCount} baraj/ölçüm noktası</div>` : ''}
                  <div class="text-[10px] text-slate-400">${p.source || ''}</div>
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
                <div class="font-semibold text-rose-300">${p.name || 'Diri Fay Segmenti'}</div>
                <div class="text-slate-200">Tür: ${translateSlipType(p.slip_type)}</div>
                ${p.net_slip_rate ? `<div>Kayma Hızı: <b>${p.net_slip_rate} mm/yıl</b></div>` : ''}
                <div class="text-[10px] text-slate-400">${p.catalog_name || 'GEM / MTA'}</div>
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
      } else {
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

  // Manage active overlay raster/image/geojson/DEM/PMTiles layer
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loadedRef.current) return;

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
              'circle-stroke-width': 1.2,
              'circle-stroke-color': '#020617',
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
              'circle-stroke-color': '#0f172a',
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
                'text-color': '#e2e8f0',
                'text-halo-color': '#020617',
                'text-halo-width': 1.5,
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
        'h-4 w-4 rounded-full bg-sky-400 border-2 border-white shadow-[0_0_16px_rgba(56,189,248,0.9)]';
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
    <div className="relative h-full w-full">
      <div ref={containerRef} className="h-full w-full" />
      <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full border border-slate-700/70 bg-slate-950/80 px-3.5 py-1 text-[11px] text-slate-300 backdrop-blur-md">
        Anlık hava, hava kalitesi (CAMS) ve taşkın (GloFAS) raporu için haritada herhangi bir noktaya tıklayın
      </div>
    </div>
  );
}
