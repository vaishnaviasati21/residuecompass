import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Map as MapLibreMap } from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import { Minus, Plus, RotateCcw } from 'lucide-react'
import { useEnumLabel } from '../../lib/enums.js'

const ESRI_STYLE = {
  version: 8,
  sources: {
    'esri-satellite': {
      type: 'raster',
      tiles: [
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      ],
      tileSize: 256,
      attribution: 'Tiles © Esri — Source: Esri, Maxar, Earthstar Geographics',
    },
  },
  layers: [
    {
      id: 'esri-satellite-layer',
      type: 'raster',
      source: 'esri-satellite',
      paint: { 'raster-brightness-max': 0.85, 'raster-saturation': -0.1 },
    },
  ],
}

export function SatelliteMap({
  center = [75.55, 30.85],
  zoom = 7.8,
  geojson = null,
  points = [],
  routes = [],
  onSelectFeature = null,
  heightClass = 'h-[360px]',
  legend = [],
}) {
  const { t } = useTranslation()
  const enumLabel = useEnumLabel()
  const containerRef = useRef(null)
  const mapRef = useRef(null)
  const [hoverInfo, setHoverInfo] = useState(null)

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return
    const map = new MapLibreMap({
      container: containerRef.current,
      style: ESRI_STYLE,
      center,
      zoom,
      attributionControl: true,
    })
    mapRef.current = map

    map.on('load', () => {
      map.addSource('sunehri-polygons', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      })
      map.addLayer({
        id: 'sunehri-polygons-fill',
        type: 'fill',
        source: 'sunehri-polygons',
        paint: {
          'fill-color': [
            'match',
            ['get', 'harvest_status'],
            'HARVESTED', '#22C55E',
            'READY_SOON', '#F5B301',
            'GROWING', '#38BDF8',
            '#22C55E',
          ],
          'fill-opacity': 0.55,
        },
      })
      map.addLayer({
        id: 'sunehri-polygons-line',
        type: 'line',
        source: 'sunehri-polygons',
        paint: { 'line-color': '#E6F2EA', 'line-width': 0.8, 'line-opacity': 0.65 },
      })

      map.addSource('sunehri-routes', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      })
      map.addLayer({
        id: 'sunehri-routes-line',
        type: 'line',
        source: 'sunehri-routes',
        paint: {
          'line-color': '#F5B301',
          'line-width': 2.5,
          'line-dasharray': [2, 1.5],
        },
      })

      map.addSource('sunehri-points', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      })
      map.addLayer({
        id: 'sunehri-points-circle',
        type: 'circle',
        source: 'sunehri-points',
        paint: {
          'circle-radius': ['coalesce', ['get', 'radius'], 7],
          'circle-color': ['coalesce', ['get', 'color'], '#EF4444'],
          'circle-stroke-width': 2,
          'circle-stroke-color': '#0B1411',
          'circle-opacity': 0.9,
        },
      })

      map.on('mousemove', 'sunehri-polygons-fill', (e) => {
        const f = e.features?.[0]
        if (f?.properties) {
          map.getCanvas().style.cursor = 'pointer'
          setHoverInfo(f.properties)
        }
      })
      map.on('mouseleave', 'sunehri-polygons-fill', () => {
        map.getCanvas().style.cursor = ''
        setHoverInfo(null)
      })
      map.on('click', 'sunehri-polygons-fill', (e) => {
        const f = e.features?.[0]
        if (f?.properties && onSelectFeature) onSelectFeature(f.properties)
      })
    })

    return () => {
      map.remove()
      mapRef.current = null
    }
  }, [])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !map.isStyleLoaded()) return
    const src = map.getSource('sunehri-polygons')
    if (src && geojson) {
      src.setData(geojson)
      if (geojson.features?.length === 1) {
        const coords = geojson.features[0]?.geometry?.coordinates?.[0]?.[0]?.[0]
        if (Array.isArray(coords) && coords.length >= 2) {
          map.flyTo({ center: coords, zoom: 12 })
        }
      }
    }
  }, [geojson])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !map.isStyleLoaded()) return
    const src = map.getSource('sunehri-points')
    if (src) {
      src.setData({
        type: 'FeatureCollection',
        features: (points || []).map((p) => ({
          type: 'Feature',
          geometry: { type: 'Point', coordinates: [p.lon, p.lat] },
          properties: { color: p.color || '#EF4444', radius: p.radius || 7, label: p.label || '' },
        })),
      })
    }
  }, [points])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !map.isStyleLoaded()) return
    const src = map.getSource('sunehri-routes')
    if (src) {
      src.setData({
        type: 'FeatureCollection',
        features: (routes || []).map((r) => ({
          type: 'Feature',
          geometry: { type: 'LineString', coordinates: r.coordinates },
          properties: {},
        })),
      })
    }
  }, [routes])

  return (
    <div className={`relative w-full ${heightClass} rounded-xl overflow-hidden border border-[#1F3A2D] bg-[#0B1411]`}>
      <div ref={containerRef} className="h-full w-full" aria-label={t('map.ariaLabel')} />

      {/* Zoom controls */}
      <div className="absolute left-3 bottom-8 z-10 flex flex-col gap-1">
        <button
          type="button"
          aria-label={t('map.zoomIn')}
          title={t('map.zoomIn')}
          onClick={() => mapRef.current?.zoomIn()}
          className="h-8 w-8 rounded-lg bg-[#101C17]/90 border border-[#1F3A2D] text-[#E6F2EA] flex items-center justify-center hover:bg-[#162920]"
        >
          <Plus className="h-4 w-4" />
        </button>
        <button
          type="button"
          aria-label={t('map.zoomOut')}
          title={t('map.zoomOut')}
          onClick={() => mapRef.current?.zoomOut()}
          className="h-8 w-8 rounded-lg bg-[#101C17]/90 border border-[#1F3A2D] text-[#E6F2EA] flex items-center justify-center hover:bg-[#162920]"
        >
          <Minus className="h-4 w-4" />
        </button>
        <button
          type="button"
          aria-label={t('map.resetView')}
          title={t('map.resetView')}
          onClick={() => mapRef.current?.flyTo({ center, zoom })}
          className="h-8 w-8 rounded-lg bg-[#101C17]/90 border border-[#1F3A2D] text-[#E6F2EA] flex items-center justify-center hover:bg-[#162920]"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Hover tooltip */}
      {hoverInfo && (
        <div className="pointer-events-none absolute top-3 right-3 z-10 rounded-xl border border-[#22C55E]/40 bg-[#0B1411]/92 backdrop-blur-md px-3.5 py-2.5 text-xs shadow-xl">
          <div className="font-bold text-[#E6F2EA]">{hoverInfo.village_name}</div>
          <div className="text-[#8FA699]">
            {hoverInfo.district} · {hoverInfo.village_id}
          </div>
          <div className="mt-1 flex items-center gap-3 text-[11px] tabular-nums">
            <span className="text-[#22C55E]">
              {t('map.strawLabel')}{' '}
              {hoverInfo.expected_straw_tonnes != null ? `${Number(hoverInfo.expected_straw_tonnes).toFixed(1)} ${t('common.tonnesUnit')}` : '—'}
            </span>
            <span className="text-[#F5B301]">{enumLabel('status', hoverInfo.harvest_status)}</span>
          </div>
        </div>
      )}

      {/* Legend */}
      {legend.length > 0 && (
        <div className="absolute top-3 left-3 z-10 flex flex-wrap items-center gap-3 rounded-lg bg-[#0B1411]/85 backdrop-blur-md border border-[#1F3A2D] px-3 py-1.5 text-[11px]">
          {legend.map((item) => (
            <span key={item.label} className="inline-flex items-center gap-1.5 text-[#DCECE2]">
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: item.color }} />
              <span>{item.label}</span>
            </span>
          ))}
        </div>
      )}
    </div>
  )
}
