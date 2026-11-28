import { useEffect, useMemo, useRef, useState } from 'react'
import * as maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import { LocateFixed, Minus, Plus, Layers } from 'lucide-react'

function toHotspotsGeoJSON(events) {
  return {
    type: 'FeatureCollection',
    features: events.map((ev) => ({
      type: 'Feature',
      properties: {
        event_id: ev.event_id,
        confidence: ev.confidence,
        status: ev.status,
        score: ev.score || 75,
        color:
          ev.status === 'Controlled'
            ? '#22C55E'
            : ev.confidence === 'HIGH'
              ? '#FF8A1F'
              : '#F5B301',
      },
      geometry: ev.location,
    })),
  }
}

export default function DarkSatelliteMap({
  events = [],
  selectedId,
  onSelectEvent,
  summary = { active: 18, highRisk: 4, controlled: 14 },
}) {
  const containerRef = useRef(null)
  const mapRef = useRef(null)
  const [showTiles, setShowTiles] = useState(false)

  const geojson = useMemo(() => toHotspotsGeoJSON(events), [events])

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: {
        version: 8,
        sources: {
          ...(showTiles
            ? {
                carto: {
                  type: 'raster',
                  tiles: ['https://basemaps.cartocdn.com/dark_all/{z}/{x}/{y}.png'],
                  tileSize: 256,
                },
              }
            : {}),
          hotspots: { type: 'geojson', data: geojson },
        },
        layers: [
          {
            id: 'bg',
            type: 'background',
            paint: { 'background-color': '#091410' },
          },
          ...(showTiles
            ? [{ id: 'carto-layer', type: 'raster', source: 'carto', paint: { 'raster-opacity': 0.5 } }]
            : []),
          {
            id: 'hotspot-halo',
            type: 'circle',
            source: 'hotspots',
            paint: {
              'circle-radius': ['interpolate', ['linear'], ['get', 'score'], 25, 14, 95, 28],
              'circle-color': ['get', 'color'],
              'circle-opacity': 0.35,
              'circle-blur': 0.85,
            },
          },
          {
            id: 'hotspot-core',
            type: 'circle',
            source: 'hotspots',
            paint: {
              'circle-radius': ['interpolate', ['linear'], ['get', 'score'], 25, 4, 95, 8],
              'circle-color': ['get', 'color'],
              'circle-stroke-width': 1.5,
              'circle-stroke-color': '#FFF7ED',
              'circle-opacity': 0.95,
            },
          },
          {
            id: 'hotspot-selected',
            type: 'circle',
            source: 'hotspots',
            filter: ['==', ['get', 'event_id'], selectedId || ''],
            paint: {
              'circle-radius': 15,
              'circle-color': 'transparent',
              'circle-stroke-width': 2,
              'circle-stroke-color': '#22C55E',
            },
          },
        ],
      },
      center: [75.38, 30.65],
      zoom: 7.3,
      attributionControl: false,
    })

    map.on('click', 'hotspot-core', (e) => {
      const eid = e.features?.[0]?.properties?.event_id
      const found = events.find((x) => x.event_id === eid)
      if (found) onSelectEvent?.(found)
    })

    map.on('mouseenter', 'hotspot-core', () => {
      map.getCanvas().style.cursor = 'pointer'
    })
    map.on('mouseleave', 'hotspot-core', () => {
      map.getCanvas().style.cursor = ''
    })

    mapRef.current = map
    return () => {
      map.remove()
      mapRef.current = null
    }
  }, [showTiles])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    const sync = () => {
      const src = map.getSource('hotspots')
      if (src) src.setData(geojson)
      if (map.getLayer('hotspot-selected')) {
        map.setFilter('hotspot-selected', ['==', ['get', 'event_id'], selectedId || ''])
      }
    }
    if (map.isStyleLoaded()) sync()
    else map.once('load', sync)
  }, [geojson, selectedId])

  return (
    <div className="relative w-full h-[380px] lg:h-[420px] rounded-[12px] overflow-hidden border border-[#1F3A2D] bg-[#091410]">
      <div ref={containerRef} className="w-full h-full" aria-label="Dark satellite burn monitoring map" />

      {/* Subtle dark contour / grid texture */}
      <div
        className="pointer-events-none absolute inset-0 opacity-25"
        style={{
          backgroundImage:
            'radial-gradient(circle at 48% 54%, rgba(34,197,94,0.14), transparent 52%), linear-gradient(to right, rgba(31,58,45,0.45) 1px, transparent 1px), linear-gradient(to bottom, rgba(31,58,45,0.45) 1px, transparent 1px)',
          backgroundSize: '100% 100%, 44px 44px, 44px 44px',
        }}
        aria-hidden="true"
      />

      {/* Floating Translucent Summary Card Top-Left */}
      <div className="absolute top-3 left-3 z-10 w-[186px] rounded-[12px] bg-[#101C17]/88 backdrop-blur-md border border-[#1F3A2D] p-3.5 space-y-2.5">
        <div>
          <p className="text-[10.5px] text-[#8FA699]">Active Observations</p>
          <p className="text-[20px] font-bold text-[#F5B301] tabular-nums leading-tight">
            {summary.active}
          </p>
        </div>
        <div>
          <p className="text-[10.5px] text-[#8FA699]">High-Risk</p>
          <p className="text-[20px] font-bold text-[#EF4444] tabular-nums leading-tight">
            {summary.highRisk}
          </p>
        </div>
        <div>
          <p className="text-[10.5px] text-[#8FA699]">Verified Controlled</p>
          <p className="text-[20px] font-bold text-[#22C55E] tabular-nums leading-tight">
            {summary.controlled}
          </p>
        </div>
      </div>

      {/* Right Zoom & Tile Controls */}
      <div className="absolute bottom-3 right-3 z-10 flex flex-col gap-1.5">
        <button
          type="button"
          onClick={() => setShowTiles((s) => !s)}
          aria-label="Toggle dark map tiles"
          className={`w-8 h-8 rounded-[8px] border border-[#1F3A2D] flex items-center justify-center ${
            showTiles ? 'bg-[#22C55E] text-[#0B1411]' : 'bg-[#101C17] text-[#E6F2EA] hover:bg-[#14241D]'
          }`}
        >
          <Layers size={14} />
        </button>
        <button
          type="button"
          onClick={() => mapRef.current?.flyTo({ center: [75.38, 30.65], zoom: 7.3, duration: 400 })}
          aria-label="Recenter map"
          className="w-8 h-8 rounded-[8px] bg-[#101C17] border border-[#1F3A2D] flex items-center justify-center text-[#E6F2EA] hover:bg-[#14241D]"
        >
          <LocateFixed size={14} />
        </button>
        <div className="flex flex-col bg-[#101C17] border border-[#1F3A2D] rounded-[8px] overflow-hidden">
          <button
            type="button"
            onClick={() => mapRef.current?.zoomIn()}
            aria-label="Zoom in"
            className="w-8 h-8 flex items-center justify-center text-[#E6F2EA] hover:bg-[#14241D] border-b border-[#1F3A2D]"
          >
            <Plus size={14} />
          </button>
          <button
            type="button"
            onClick={() => mapRef.current?.zoomOut()}
            aria-label="Zoom out"
            className="w-8 h-8 flex items-center justify-center text-[#E6F2EA] hover:bg-[#14241D]"
          >
            <Minus size={14} />
          </button>
        </div>
      </div>
    </div>
  )
}
