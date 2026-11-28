import { useEffect, useMemo, useRef, useState } from 'react'
import * as maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import { Delaunay } from 'd3-delaunay'
import { LocateFixed, Minus, Plus, Layers, X } from 'lucide-react'
import { inr, formatDate } from '../../lib/format.js'

const STATUS_COLOR = {
  Urgent: '#DC6B4A',
  Soon: '#E59A3C',
  Watch: '#D9C24B',
  'On track': '#87B46E',
}

function derivePriority(v) {
  if (v.priority_label) return v.priority_label
  if (v.harvest_status === 'READY_SOON' && v.expected_straw_tonnes >= 400) return 'Urgent'
  if (v.harvest_status === 'READY_SOON') return 'Soon'
  if (v.harvest_status === 'GROWING') return 'Watch'
  return 'On track'
}

// Deterministic organic jitter so Voronoi cells look like irregular village boundaries
function buildVoronoiGeoJSON(villages) {
  if (!villages.length) return { type: 'FeatureCollection', features: [] }
  const pts = villages.map((v) => v.centroid.coordinates)
  const lons = pts.map((p) => p[0])
  const lats = pts.map((p) => p[1])
  const padLon = 0.14
  const padLat = 0.12
  const bounds = [
    Math.min(...lons) - padLon,
    Math.min(...lats) - padLat,
    Math.max(...lons) + padLon,
    Math.max(...lats) + padLat,
  ]

  const delaunay = Delaunay.from(pts)
  const voronoi = delaunay.voronoi(bounds)

  const features = villages.map((v, idx) => {
    const poly = voronoi.cellPolygon(idx)
    if (!poly) return null
    const ring = poly.map(([x, y], i) => {
      const jx = Math.sin((idx + 1) * 3.1 + i * 1.9) * 0.004
      const jy = Math.cos((idx + 1) * 2.7 + i * 2.3) * 0.004
      return [Number((x + jx).toFixed(5)), Number((y + jy).toFixed(5))]
    })
    if (ring.length > 0) ring[ring.length - 1] = ring[0]
    const priority = derivePriority(v)
    return {
      type: 'Feature',
      id: idx + 1,
      properties: {
        village_id: v.village_id,
        village_name: v.village_name,
        district: v.district,
        tonnes: v.expected_straw_tonnes,
        harvest_status: v.harvest_status,
        priority,
        fill: STATUS_COLOR[priority] || '#87B46E',
      },
      geometry: { type: 'Polygon', coordinates: [ring] },
    }
  }).filter(Boolean)

  return { type: 'FeatureCollection', features }
}

function buildDistrictLabelsGeoJSON(villages) {
  const groups = {}
  for (const v of villages) {
    if (!groups[v.district]) groups[v.district] = { lons: [], lats: [] }
    groups[v.district].lons.push(v.centroid.coordinates[0])
    groups[v.district].lats.push(v.centroid.coordinates[1])
  }
  return {
    type: 'FeatureCollection',
    features: Object.entries(groups).map(([name, g]) => ({
      type: 'Feature',
      properties: { name },
      geometry: {
        type: 'Point',
        coordinates: [
          g.lons.reduce((a, b) => a + b, 0) / g.lons.length,
          g.lats.reduce((a, b) => a + b, 0) / g.lats.length,
        ],
      },
    })),
  }
}

export default function VoronoiChoroplethMap({
  villages = [],
  selectedVillage,
  onSelectVillage,
  onInspectIntelligence,
}) {
  const containerRef = useRef(null)
  const mapRef = useRef(null)
  const [popupOpen, setPopupOpen] = useState(true)
  const [showTiles, setShowTiles] = useState(false)

  const voronoiGeo = useMemo(() => buildVoronoiGeoJSON(villages), [villages])
  const labelsGeo = useMemo(() => buildDistrictLabelsGeoJSON(villages), [villages])

  useEffect(() => {
    if (selectedVillage) setPopupOpen(true)
  }, [selectedVillage?.village_id])

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return

    const style = {
      version: 8,
      sources: {
        ...(showTiles
          ? {
              osm: {
                type: 'raster',
                tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
                tileSize: 256,
              },
            }
          : {}),
        villages: { type: 'geojson', data: voronoiGeo },
        districtLabels: { type: 'geojson', data: labelsGeo },
      },
      layers: [
        {
          id: 'bg',
          type: 'background',
          paint: { 'background-color': '#DCE6D5' },
        },
        ...(showTiles
          ? [{ id: 'osm-layer', type: 'raster', source: 'osm', paint: { 'raster-opacity': 0.38 } }]
          : []),
        {
          id: 'voronoi-fill',
          type: 'fill',
          source: 'villages',
          paint: {
            'fill-color': ['get', 'fill'],
            'fill-opacity': 0.84,
          },
        },
        {
          id: 'voronoi-line',
          type: 'line',
          source: 'villages',
          paint: {
            'line-color': '#FFFFFF',
            'line-width': 1.25,
            'line-opacity': 0.9,
          },
        },
        {
          id: 'voronoi-selected',
          type: 'line',
          source: 'villages',
          filter: ['==', ['get', 'village_id'], selectedVillage?.village_id || ''],
          paint: {
            'line-color': '#12301F',
            'line-width': 2.5,
          },
        },
        {
          id: 'district-labels',
          type: 'symbol',
          source: 'districtLabels',
          layout: {
            'text-field': ['get', 'name'],
            'text-size': 13,
            'text-font': ['Open Sans Bold', 'Arial Unicode MS Bold'],
          },
          paint: {
            'text-color': '#16231C',
            'text-halo-color': 'rgba(255,255,255,0.85)',
            'text-halo-width': 1.5,
          },
        },
      ],
    }

    const map = new maplibregl.Map({
      container: containerRef.current,
      style,
      center: [75.38, 30.58],
      zoom: 7.4,
      attributionControl: false,
    })

    map.on('click', 'voronoi-fill', (e) => {
      const vid = e.features?.[0]?.properties?.village_id
      const found = villages.find((v) => v.village_id === vid)
      if (found) onSelectVillage?.(found)
    })

    map.on('mouseenter', 'voronoi-fill', () => {
      map.getCanvas().style.cursor = 'pointer'
    })
    map.on('mouseleave', 'voronoi-fill', () => {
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
    const updateData = () => {
      const src = map.getSource('villages')
      const lbl = map.getSource('districtLabels')
      if (src) src.setData(voronoiGeo)
      if (lbl) lbl.setData(labelsGeo)
      if (map.getLayer('voronoi-selected')) {
        map.setFilter('voronoi-selected', ['==', ['get', 'village_id'], selectedVillage?.village_id || ''])
      }
    }
    if (map.isStyleLoaded()) updateData()
    else map.once('load', updateData)
  }, [voronoiGeo, labelsGeo, selectedVillage?.village_id])

  const recenter = () => {
    mapRef.current?.flyTo({ center: [75.38, 30.58], zoom: 7.4, duration: 400 })
  }

  return (
    <div className="relative w-full h-[360px] lg:h-[400px] rounded-[14px] overflow-hidden border border-[#E3EAE0] bg-[#DCE6D5]">
      <div ref={containerRef} className="w-full h-full" aria-label="Punjab district residue choropleth map" />

      {/* Subtle topographic grid overlay for crisp offline cartography */}
      <div
        className="pointer-events-none absolute inset-0 opacity-20"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(31,122,74,0.22) 1px, transparent 1px), linear-gradient(to bottom, rgba(31,122,74,0.22) 1px, transparent 1px)',
          backgroundSize: '42px 42px',
        }}
        aria-hidden="true"
      />

      {/* Top-left subtle legend */}
      <div className="absolute top-3 left-3 z-10 flex items-center gap-2 bg-white/90 backdrop-blur-sm border border-[#E3EAE0] rounded-[8px] px-2.5 py-1.5 text-[10px] font-semibold text-[#16231C]">
        <span className="inline-flex items-center gap-1"><i className="w-2.5 h-2.5 rounded-xs bg-[#87B46E]" />Low</span>
        <span className="inline-flex items-center gap-1"><i className="w-2.5 h-2.5 rounded-xs bg-[#D9C24B]" />Watch</span>
        <span className="inline-flex items-center gap-1"><i className="w-2.5 h-2.5 rounded-xs bg-[#E59A3C]" />Soon</span>
        <span className="inline-flex items-center gap-1"><i className="w-2.5 h-2.5 rounded-xs bg-[#DC6B4A]" />Urgent</span>
      </div>

      {/* Anchored White Village Inspection Card */}
      {selectedVillage && popupOpen && (
        <div className="absolute top-12 right-4 sm:right-14 z-10 w-[238px] bg-white border border-[#E3EAE0] rounded-[12px] shadow-[0_12px_32px_rgba(18,48,31,0.16)] p-3.5 text-left">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-[12.5px] font-bold text-[#16231C]">Village Inspection</p>
              <p className="text-[11px] font-medium text-[#5B6B61]">
                {selectedVillage.village_name}, {selectedVillage.district}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPopupOpen(false)}
              className="text-[#5B6B61] hover:text-[#16231C] p-0.5"
              aria-label="Close inspection popup"
            >
              <X size={14} />
            </button>
          </div>

          <div className="mt-2.5 pt-2.5 border-t border-[#E3EAE0] space-y-1.5 text-[11.5px]">
            <div className="flex items-center justify-between">
              <span className="text-[#5B6B61]">Straw Load</span>
              <span className="font-bold text-[#16231C] tabular-nums">
                {inr(selectedVillage.expected_straw_tonnes)} T
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#5B6B61]">Harvest Window</span>
              <span className="font-semibold text-[#16231C]">
                {formatDate(selectedVillage.expected_harvest_date)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#5B6B61]">Status</span>
              <span className="font-semibold text-[#1F7A4A]">
                {selectedVillage.harvest_status.replace('_', ' ')}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onInspectIntelligence?.(selectedVillage.village_id)}
            className="mt-3 w-full h-8 rounded-[8px] bg-[#1F7A4A] hover:bg-[#18623B] text-white text-[11.5px] font-semibold transition-colors"
          >
            View Intelligence
          </button>
        </div>
      )}

      {/* Lower-right Zoom & Tile Toggle Controls */}
      <div className="absolute bottom-3 right-3 z-10 flex flex-col gap-1.5">
        <button
          type="button"
          onClick={() => setShowTiles((s) => !s)}
          title={showTiles ? 'Switch to clean offline style' : 'Overlay OpenStreetMap tiles'}
          aria-label="Toggle map tiles"
          className={`w-8 h-8 rounded-[8px] border border-[#E3EAE0] flex items-center justify-center shadow-xs ${
            showTiles ? 'bg-[#1F7A4A] text-white' : 'bg-white text-[#16231C] hover:bg-[#F4F7F1]'
          }`}
        >
          <Layers size={14} />
        </button>
        <button
          type="button"
          onClick={recenter}
          aria-label="Recenter map"
          className="w-8 h-8 rounded-[8px] bg-white border border-[#E3EAE0] flex items-center justify-center text-[#16231C] hover:bg-[#F4F7F1] shadow-xs"
        >
          <LocateFixed size={14} />
        </button>
        <div className="flex flex-col bg-white border border-[#E3EAE0] rounded-[8px] overflow-hidden shadow-xs">
          <button
            type="button"
            onClick={() => mapRef.current?.zoomIn()}
            aria-label="Zoom in"
            className="w-8 h-8 flex items-center justify-center text-[#16231C] hover:bg-[#F4F7F1] border-b border-[#E3EAE0]"
          >
            <Plus size={14} />
          </button>
          <button
            type="button"
            onClick={() => mapRef.current?.zoomOut()}
            aria-label="Zoom out"
            className="w-8 h-8 flex items-center justify-center text-[#16231C] hover:bg-[#F4F7F1]"
          >
            <Minus size={14} />
          </button>
        </div>
      </div>
    </div>
  )
}
