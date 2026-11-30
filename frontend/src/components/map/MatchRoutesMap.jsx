import { useEffect, useMemo, useRef } from 'react'
import * as maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import { Minus, Plus, Truck } from 'lucide-react'

function buildRouteGeoJSON(matches, villages, buyers, selectedBuyerId) {
  const vMap = Object.fromEntries(villages.map((v) => [v.village_id, v]))
  const bMap = Object.fromEntries(buyers.map((b) => [b.id, b]))

  const lines = []
  const points = []

  for (const m of matches) {
    const v = vMap[m.village_id]
    const b = bMap[m.buyer?.id]
    if (!v || !b) continue
    const from = v.centroid.coordinates
    const to = b.coordinates
    const mid = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2 + 0.03]
    const isSelected = selectedBuyerId ? m.buyer?.id === selectedBuyerId : m.status === 'PROPOSED'

    lines.push({
      type: 'Feature',
      properties: {
        match_id: m.match_id,
        buyer_id: m.buyer?.id,
        label: `${m.buyer?.distance_km || 16} tons`,
        color: isSelected ? '#F5B301' : '#22C55E',
        width: isSelected ? 3 : 1.6,
      },
      geometry: {
        type: 'LineString',
        coordinates: [from, mid, to],
      },
    })

    points.push({
      type: 'Feature',
      properties: {
        kind: 'village',
        name: v.village_name,
        color: '#22C55E',
      },
      geometry: { type: 'Point', coordinates: from },
    })

    points.push({
      type: 'Feature',
      properties: {
        kind: 'buyer',
        name: b.name,
        color: isSelected ? '#F5B301' : '#2DD4BF',
      },
      geometry: { type: 'Point', coordinates: to },
    })
  }

  return {
    lines: { type: 'FeatureCollection', features: lines },
    points: { type: 'FeatureCollection', features: points },
  }
}

export default function MatchRoutesMap({
  matches = [],
  villages = [],
  buyers = [],
  selectedBuyerId,
  animating = false,
}) {
  const containerRef = useRef(null)
  const mapRef = useRef(null)

  const geo = useMemo(
    () => buildRouteGeoJSON(matches, villages, buyers, selectedBuyerId),
    [matches, villages, buyers, selectedBuyerId]
  )

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return
    const map = new maplibregl.Map({
      container: containerRef.current,
      style: {
        version: 8,
        sources: {
          routes: { type: 'geojson', data: geo.lines },
          nodes: { type: 'geojson', data: geo.points },
        },
        layers: [
          {
            id: 'bg',
            type: 'background',
            paint: { 'background-color': '#0E1714' },
          },
          {
            id: 'route-glow',
            type: 'line',
            source: 'routes',
            paint: {
              'line-color': ['get', 'color'],
              'line-width': 6,
              'line-opacity': 0.2,
              'line-blur': 3,
            },
          },
          {
            id: 'route-line',
            type: 'line',
            source: 'routes',
            paint: {
              'line-color': ['get', 'color'],
              'line-width': ['get', 'width'],
              'line-opacity': 0.92,
            },
          },
          {
            id: 'node-circle',
            type: 'circle',
            source: 'nodes',
            paint: {
              'circle-radius': 5.5,
              'circle-color': ['get', 'color'],
              'circle-stroke-width': 1.5,
              'circle-stroke-color': '#0B1411',
            },
          },
        ],
      },
      center: [75.38, 30.48],
      zoom: 7.4,
      attributionControl: false,
    })

    mapRef.current = map
    return () => {
      map.remove()
      mapRef.current = null
    }
  }, [])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    const sync = () => {
      map.getSource('routes')?.setData(geo.lines)
      map.getSource('nodes')?.setData(geo.points)
    }
    if (map.isStyleLoaded()) sync()
    else map.once('load', sync)
  }, [geo])

  return (
    <div className="relative w-full h-[360px] lg:h-[385px] rounded-[12px] overflow-hidden border border-[#1F3A2D] bg-[#0E1714]">
      <div ref={containerRef} className="w-full h-full" aria-label="Match logistics route map" />

      {/* Subtle dark road/district grid */}
      <div
        className="pointer-events-none absolute inset-0 opacity-20"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(34,197,94,0.2) 1px, transparent 1px), linear-gradient(to bottom, rgba(34,197,94,0.2) 1px, transparent 1px)',
          backgroundSize: '48px 48px',
        }}
        aria-hidden="true"
      />

      {/* Animated convoy truck badges matching Image 1 */}
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
        <div
          className={`flex items-center gap-6 transition-transform duration-500 ${
            animating ? 'scale-105' : 'scale-100'
          }`}
        >
          <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded-[8px] bg-[#101C17]/90 border border-[#22C55E]/50 text-[#22C55E] text-[10.5px] font-semibold shadow">
            <Truck size={13} />
            16 tons
          </span>
          <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded-[8px] bg-[#101C17]/90 border border-[#F5B301]/50 text-[#F5B301] text-[10.5px] font-semibold shadow">
            <Truck size={13} />
            Active Convoy
          </span>
        </div>
      </div>

      {/* Zoom Controls */}
      <div className="absolute bottom-3 right-3 z-10 flex flex-col bg-[#101C17] border border-[#1F3A2D] rounded-[8px] overflow-hidden">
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
  )
}
