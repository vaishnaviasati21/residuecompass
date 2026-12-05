import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Map as MapLibreMap, setWorkerUrl } from 'maplibre-gl'
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'
import 'maplibre-gl/dist/maplibre-gl.css'
import { Check, ChevronDown, Layers, Minus, Plus, RotateCcw, X } from 'lucide-react'
import { useEnumLabel } from '../../lib/enums.js'

setWorkerUrl(maplibreWorkerUrl)

const PUNJAB_BOUNDS = [
  [74.5, 29.7],
  [76.2, 31.6],
]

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

export function normalizeStatus(raw) {
  const s = String(raw || 'GROWING').trim().toUpperCase()
  if (s === 'HARVESTED' || s === 'READY_SOON' || s === 'GROWING' || s === 'BURN' || s === 'ALERT') {
    return s
  }
  if (s.includes('HARVEST')) return 'HARVESTED'
  if (s.includes('READY') || s.includes('SOON')) return 'READY_SOON'
  if (s.includes('BURN') || s.includes('FIRE')) return 'BURN'
  return 'GROWING'
}

export function dotColorForStatus(normStatus) {
  if (normStatus === 'HARVESTED') return '#22C55E'
  if (normStatus === 'READY_SOON') return '#FACC15'
  if (normStatus === 'BURN' || normStatus === 'ALERT') return '#EF4444'
  return '#38BDF8'
}

function centroidOfRing(ring) {
  if (!Array.isArray(ring) || ring.length === 0) return null
  let sx = 0
  let sy = 0
  let n = 0
  for (const pt of ring) {
    if (Array.isArray(pt) && pt.length >= 2) {
      const x = Number(pt[0])
      const y = Number(pt[1])
      if (Number.isFinite(x) && Number.isFinite(y)) {
        sx += x
        sy += y
        n += 1
      }
    }
  }
  return n > 0 ? [sx / n, sy / n] : null
}

function extractCentroid(geometry, props) {
  if (geometry) {
    if (geometry.type === 'Point' && Array.isArray(geometry.coordinates) && geometry.coordinates.length >= 2) {
      const x = Number(geometry.coordinates[0])
      const y = Number(geometry.coordinates[1])
      if (Number.isFinite(x) && Number.isFinite(y)) return [x, y]
    }
    if (geometry.type === 'Polygon' && Array.isArray(geometry.coordinates)) {
      const c = centroidOfRing(geometry.coordinates[0])
      if (c) return c
    }
    if (geometry.type === 'MultiPolygon' && Array.isArray(geometry.coordinates)) {
      const c = centroidOfRing(geometry.coordinates[0]?.[0])
      if (c) return c
    }
  }
  const lon = Number(props?.lon ?? props?.lng ?? props?.centroid_lon)
  const lat = Number(props?.lat ?? props?.centroid_lat)
  if (Number.isFinite(lon) && Number.isFinite(lat)) return [lon, lat]
  return null
}

export function buildNormalizedSources(geojson, overlayMode = 'all') {
  const features = geojson?.features || []
  const polygonFeatures = []
  const dotFeatures = []

  for (const f of features) {
    const rawProps = f.properties || {}
    const normStatus = normalizeStatus(rawProps.harvest_status ?? rawProps.status)
    const dotColor = dotColorForStatus(normStatus)
    const props = {
      ...rawProps,
      _norm_status: normStatus,
      __dotColor: dotColor,
    }
    const gType = f.geometry?.type
    if (gType === 'Polygon' || gType === 'MultiPolygon') {
      polygonFeatures.push({
        type: 'Feature',
        geometry: f.geometry,
        properties: props,
      })
    }
    const centerPt = extractCentroid(f.geometry, rawProps)
    if (centerPt) {
      dotFeatures.push({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: centerPt },
        properties: props,
      })
    }
  }

  let activeDots = dotFeatures
  if (overlayMode === 'top5') {
    activeDots = [...dotFeatures]
      .sort((a, b) => Number(b.properties?.expected_straw_tonnes || 0) - Number(a.properties?.expected_straw_tonnes || 0))
      .slice(0, 5)
  }

  return {
    polygons: { type: 'FeatureCollection', features: polygonFeatures },
    dots: { type: 'FeatureCollection', features: activeDots },
  }
}

export function SatelliteMap({
  center = [75.35, 30.65],
  zoom = 8.2,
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
  const dropdownRef = useRef(null)
  const listenersBoundRef = useRef(false)
  const boundsFittedRef = useRef(false)
  const styleReadyRef = useRef(false)

  const [overlayMode, setOverlayMode] = useState('all')
  const [overlayMenuOpen, setOverlayMenuOpen] = useState(false)
  const [hoverInfo, setHoverInfo] = useState(null)
  const [pinnedInfo, setPinnedInfo] = useState(null)

  const latestGeojsonRef = useRef(geojson)
  const latestPointsRef = useRef(points)
  const latestRoutesRef = useRef(routes)
  const overlayModeRef = useRef(overlayMode)
  latestGeojsonRef.current = geojson
  latestPointsRef.current = points
  latestRoutesRef.current = routes
  overlayModeRef.current = overlayMode

  useEffect(() => {
    if (!overlayMenuOpen) return
    const onDocClick = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setOverlayMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', onDocClick)
    return () => document.removeEventListener('mousedown', onDocClick)
  }, [overlayMenuOpen])

  const ensureSourcesAndLayers = (map) => {
    if (!map || !styleReadyRef.current) return false

    const mode = overlayModeRef.current
    const sources = buildNormalizedSources(latestGeojsonRef.current, mode)

    if (!map.getSource('sunehri-polygons')) {
      map.addSource('sunehri-polygons', { type: 'geojson', data: sources.polygons })
    } else {
      map.getSource('sunehri-polygons').setData(sources.polygons)
    }

    if (!map.getLayer('sunehri-polygons-fill')) {
      map.addLayer({
        id: 'sunehri-polygons-fill',
        type: 'fill',
        source: 'sunehri-polygons',
        paint: {
          'fill-color': ['get', '__dotColor'],
          'fill-opacity': 0.35,
        },
      })
    }
    if (!map.getLayer('sunehri-polygons-line')) {
      map.addLayer({
        id: 'sunehri-polygons-line',
        type: 'line',
        source: 'sunehri-polygons',
        paint: { 'line-color': '#E6F2EA', 'line-width': 0.7, 'line-opacity': 0.5 },
      })
    }

    if (!map.getSource('sunehri-routes')) {
      map.addSource('sunehri-routes', {
        type: 'geojson',
        data: {
          type: 'FeatureCollection',
          features: (latestRoutesRef.current || []).map((r) => ({
            type: 'Feature',
            geometry: { type: 'LineString', coordinates: r.coordinates },
            properties: {},
          })),
        },
      })
    }
    if (!map.getLayer('sunehri-routes-line')) {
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
    }

    if (!map.getSource('sunehri-village-dots')) {
      map.addSource('sunehri-village-dots', { type: 'geojson', data: sources.dots })
    } else {
      map.getSource('sunehri-village-dots').setData(sources.dots)
    }

    if (!map.getLayer('sunehri-village-dots-circle')) {
      map.addLayer({
        id: 'sunehri-village-dots-circle',
        type: 'circle',
        source: 'sunehri-village-dots',
        paint: {
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 5, 6, 10, 9, 14, 13],
          'circle-color': ['get', '__dotColor'],
          'circle-opacity': 1,
          'circle-stroke-width': 1.5,
          'circle-stroke-color': '#0F172A',
        },
      })
    }

    if (!map.getLayer('sunehri-village-dots-labels')) {
      map.addLayer({
        id: 'sunehri-village-dots-labels',
        type: 'symbol',
        source: 'sunehri-village-dots',
        layout: {
          'text-field': ['get', 'village_name'],
          'text-size': 11,
          'text-offset': [0, 1.3],
          'text-anchor': 'top',
          visibility: 'none',
        },
        paint: {
          'text-color': '#FFFFFF',
          'text-halo-color': '#0B1411',
          'text-halo-width': 1.5,
        },
      })
    }

    if (!map.getSource('sunehri-points')) {
      map.addSource('sunehri-points', {
        type: 'geojson',
        data: {
          type: 'FeatureCollection',
          features: (latestPointsRef.current || []).map((p) => ({
            type: 'Feature',
            geometry: { type: 'Point', coordinates: [p.lon, p.lat] },
            properties: { color: p.color || '#EF4444', radius: p.radius || 7, label: p.label || '' },
          })),
        },
      })
    }
    if (!map.getLayer('sunehri-points-circle')) {
      map.addLayer({
        id: 'sunehri-points-circle',
        type: 'circle',
        source: 'sunehri-points',
        paint: {
          'circle-radius': ['coalesce', ['get', 'radius'], 7],
          'circle-color': ['coalesce', ['get', 'color'], '#EF4444'],
          'circle-stroke-width': 2,
          'circle-stroke-color': '#FFFFFF',
          'circle-opacity': 0.95,
        },
      })
    }

    // Apply overlayMode visibility & styling
    const hideAll = mode === 'none'
    const isTop5 = mode === 'top5'

    map.setLayoutProperty('sunehri-polygons-fill', 'visibility', hideAll || isTop5 ? 'none' : 'visible')
    map.setLayoutProperty('sunehri-polygons-line', 'visibility', hideAll || isTop5 ? 'none' : 'visible')
    map.setLayoutProperty('sunehri-village-dots-circle', 'visibility', hideAll ? 'none' : 'visible')
    map.setLayoutProperty('sunehri-village-dots-labels', 'visibility', isTop5 ? 'visible' : 'none')

    if (isTop5) {
      map.setPaintProperty('sunehri-village-dots-circle', 'circle-radius', 11)
      map.setPaintProperty('sunehri-village-dots-circle', 'circle-stroke-width', 2.5)
      map.setPaintProperty('sunehri-village-dots-circle', 'circle-stroke-color', '#FACC15')
    } else {
      map.setPaintProperty('sunehri-village-dots-circle', 'circle-radius', [
        'interpolate',
        ['linear'],
        ['zoom'],
        5,
        6,
        10,
        9,
        14,
        13,
      ])
      map.setPaintProperty('sunehri-village-dots-circle', 'circle-stroke-width', 1.5)
      map.setPaintProperty('sunehri-village-dots-circle', 'circle-stroke-color', '#0F172A')
    }

    // Keep village dots & labels on top
    map.moveLayer('sunehri-village-dots-circle')
    map.moveLayer('sunehri-village-dots-labels')
    map.moveLayer('sunehri-points-circle')

    if (!listenersBoundRef.current) {
      listenersBoundRef.current = true
      for (const layerId of ['sunehri-village-dots-circle', 'sunehri-polygons-fill']) {
        map.on('mousemove', layerId, (e) => {
          const f = e.features?.[0]
          if (f?.properties) {
            map.getCanvas().style.cursor = 'pointer'
            setHoverInfo(f.properties)
          }
        })
        map.on('mouseleave', layerId, () => {
          map.getCanvas().style.cursor = ''
          setHoverInfo(null)
        })
        map.on('click', layerId, (e) => {
          const f = e.features?.[0]
          if (f?.properties) {
            setPinnedInfo(f.properties)
            if (onSelectFeature) onSelectFeature(f.properties)
          }
        })
      }
    }

    if (!boundsFittedRef.current) {
      boundsFittedRef.current = true
      map.fitBounds(PUNJAB_BOUNDS, { padding: 28, duration: 0 })
    }

    map.resize()
    map.triggerRepaint()
    return true
  }

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return
    const map = new MapLibreMap({
      container: containerRef.current,
      style: ESRI_STYLE,
      center,
      zoom,
      attributionControl: false,
    })
    mapRef.current = map

    const onReady = () => {
      styleReadyRef.current = true
      ensureSourcesAndLayers(map)
    }

    map.on('style.load', onReady)
    map.on('load', onReady)

    const ro = new ResizeObserver(() => {
      map.resize()
    })
    ro.observe(containerRef.current)

    return () => {
      ro.disconnect()
      styleReadyRef.current = false
      listenersBoundRef.current = false
      boundsFittedRef.current = false
      map.remove()
      mapRef.current = null
    }
  }, [])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !styleReadyRef.current) return
    ensureSourcesAndLayers(map)

    const { dots } = buildNormalizedSources(geojson, overlayMode)
    if (overlayMode === 'all' && dots.features.length === 1) {
      const coords = dots.features[0].geometry.coordinates
      if (Array.isArray(coords) && coords.length >= 2) {
        map.flyTo({ center: coords, zoom: 12 })
      }
    }
  }, [geojson, overlayMode])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return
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
      if (map.getLayer('sunehri-points-circle')) {
        map.moveLayer('sunehri-points-circle')
      }
      map.triggerRepaint()
    }
  }, [points])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return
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
      map.triggerRepaint()
    }
  }, [routes])

  const activePopup = pinnedInfo || hoverInfo
  const activeStatus = activePopup ? normalizeStatus(activePopup.harvest_status) : null
  const badgeColor = dotColorForStatus(activeStatus)

  const overlayOptions = [
    { id: 'all', label: t('map.overlayAll') },
    { id: 'top5', label: t('map.overlayTop5') },
    { id: 'none', label: t('map.overlayHide') },
  ]
  const activeOptionLabel = overlayOptions.find((o) => o.id === overlayMode)?.label || t('map.overlayLabel')

  return (
    <div className={`sunehri-map-box relative w-full ${heightClass} rounded-xl overflow-hidden border border-[#1F3A2D] bg-[#0B1411]`}>
      <div ref={containerRef} className="h-full w-full" aria-label={t('map.ariaLabel')} />
      <img
        src="/map-paddy-overlay.jpg"
        alt=""
        aria-hidden="true"
        className="pointer-events-none select-none hidden sm:block"
        style={{
          position: 'absolute',
          bottom: '28px',
          right: '12px',
          width: '220px',
          zIndex: 10,
          border: '4px solid #F5F0E6',
          borderRadius: '8px',
          boxShadow: '0 8px 16px rgba(0, 0, 0, 0.15)',
        }}
      />

      {/* Top-Left Map Overlay Dropdown + Optional Legend */}
      <div className="absolute top-3 left-3 z-20 flex flex-wrap items-center gap-2">
        <div ref={dropdownRef} className="relative">
          <button
            type="button"
            onClick={() => setOverlayMenuOpen((v) => !v)}
            aria-expanded={overlayMenuOpen}
            aria-haspopup="menu"
            style={{ backgroundColor: '#12301F', color: '#FFFFFF', borderColor: '#D99A00' }}
            className="sunehri-keep-white inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-semibold text-white shadow-lg hover:brightness-110 transition-all"
          >
            <Layers className="h-3.5 w-3.5 text-[#F5C84C]" aria-hidden="true" />
            <span className="sunehri-keep-white text-white">{t('map.overlayLabel')}: {activeOptionLabel}</span>
            <ChevronDown className="h-3.5 w-3.5 text-white/80" aria-hidden="true" />
          </button>

          {overlayMenuOpen && (
            <div
              role="menu"
              style={{ backgroundColor: '#F5F2E8', color: '#12301F', borderColor: '#D4CBB3' }}
              className="absolute left-0 mt-1.5 w-56 rounded-xl border shadow-2xl py-1 z-30"
            >
              {overlayOptions.map((opt) => {
                const isActive = opt.id === overlayMode
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="menuitemradio"
                    aria-checked={isActive}
                    onClick={() => {
                      setOverlayMode(opt.id)
                      setOverlayMenuOpen(false)
                    }}
                    style={{
                      backgroundColor: isActive ? '#12301F' : 'transparent',
                      color: isActive ? '#FFFFFF' : '#12301F',
                    }}
                    className="w-full px-3 py-2 text-left text-xs font-semibold flex items-center justify-between gap-2 hover:bg-[#EAE2D0] transition-colors"
                  >
                    <span>{opt.label}</span>
                    {isActive && <Check className="h-3.5 w-3.5 text-[#F5C84C] shrink-0" aria-hidden="true" />}
                  </button>
                )
              })}
            </div>
          )}
        </div>

        {legend.length > 0 && (
          <div className="flex flex-wrap items-center gap-3 rounded-lg bg-[#0B1411]/88 backdrop-blur-md border border-[#1F3A2D] px-3 py-1.5 text-[11px]">
            {legend.map((item) => (
              <span key={item.label} className="inline-flex items-center gap-1.5 text-[#DCECE2]">
                <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: item.color }} />
                <span>{item.label}</span>
              </span>
            ))}
          </div>
        )}
      </div>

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
          onClick={() => mapRef.current?.fitBounds(PUNJAB_BOUNDS, { padding: 28 })}
          className="h-8 w-8 rounded-lg bg-[#101C17]/90 border border-[#1F3A2D] text-[#E6F2EA] flex items-center justify-center hover:bg-[#162920]"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Interactive Village Hover / Click Popup */}
      {activePopup && (
        <div
          className="absolute top-3 right-3 z-20 w-64 rounded-xl border border-[#D99A00] px-3.5 py-2.5 text-xs shadow-2xl"
          style={{ backgroundColor: 'rgba(11, 20, 17, 0.95)', color: '#E6F2EA' }}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="font-bold text-white truncate">{activePopup.village_name}</div>
              <div className="text-[11px] text-[#A9C2B3]">
                {activePopup.district} · {activePopup.village_id}
              </div>
            </div>
            {pinnedInfo && (
              <button
                type="button"
                onClick={() => setPinnedInfo(null)}
                aria-label="Close popup"
                className="h-5 w-5 rounded flex items-center justify-center text-[#A9C2B3] hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="mt-2 flex items-center gap-2">
            <span
              className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold"
              style={{ backgroundColor: badgeColor, color: '#0B1411' }}
            >
              {enumLabel('status', activeStatus)}
            </span>
            {activePopup.days_to_harvest != null && (
              <span className="text-[11px] font-semibold tabular-nums text-[#FCD34D]">
                {activePopup.days_to_harvest >= 0
                  ? `${activePopup.days_to_harvest}d to harvest`
                  : `${Math.abs(activePopup.days_to_harvest)}d post-harvest`}
              </span>
            )}
          </div>

          <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-[11px] tabular-nums border-t border-white/10 pt-1.5">
            <div>
              <span className="text-[#8FA699]">Expected: </span>
              <span className="text-white font-semibold">{activePopup.expected_harvest_date || '—'}</span>
            </div>
            <div>
              <span className="text-[#8FA699]">Residue: </span>
              <span className="text-[#86EFAC] font-semibold">
                {activePopup.expected_straw_tonnes != null
                  ? `${Number(activePopup.expected_straw_tonnes).toFixed(1)} t`
                  : '—'}
              </span>
            </div>
            <div className="col-span-2">
              <span className="text-[#8FA699]">5d NDVI: </span>
              <span className="text-white font-semibold">
                {activePopup.ndvi_mean != null ? Number(activePopup.ndvi_mean).toFixed(3) : '—'}
              </span>
              {activePopup.ndvi_obs_date && (
                <span className="text-[#8FA699]"> ({activePopup.ndvi_obs_date})</span>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
