import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceArea,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { ChevronLeft, ChevronRight, CloudRain, Sprout } from 'lucide-react'
import { SunehriShell } from '../../components/layout/SunehriShell.jsx'
import { ConfidenceBadge, DataSourceBadge, StatusChip } from '../../components/ui/Badges.jsx'
import { DataTable } from '../../components/ui/DataTable.jsx'
import { EmptyState, ErrorBanner, Skeleton } from '../../components/ui/Feedback.jsx'
import { api } from '../../lib/api.js'
import { formatDate, formatNumber, formatTonnes } from '../../lib/format.js'

const PAGE_SIZE = 50

export default function VillageIntelligence() {
  const [search, setSearch] = useState('')
  const [district, setDistrict] = useState('')
  const [confidence, setConfidence] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [sortBy, setSortBy] = useState('village_id')
  const [sortDir, setSortDir] = useState('asc')
  const [page, setPage] = useState(0)
  const [selectedId, setSelectedId] = useState(null)

  const listQ = useQuery({
    queryKey: ['villages', district, confidence, statusFilter, search, sortBy, sortDir, page],
    queryFn: () =>
      api.villages({
        district: district || undefined,
        confidence: confidence || undefined,
        status: statusFilter || undefined,
        search: search || undefined,
        sort_by: sortBy,
        sort_dir: sortDir,
        limit: PAGE_SIZE,
        offset: page * PAGE_SIZE,
      }),
  })

  const rows = listQ.data || []
  const activeId = selectedId || rows[0]?.village_id || null

  const forecastQ = useQuery({
    queryKey: ['forecast', activeId],
    queryFn: () => api.forecast(activeId),
    enabled: Boolean(activeId),
  })
  const ndviQ = useQuery({
    queryKey: ['ndvi', activeId],
    queryFn: () => api.ndviSeries(activeId),
    enabled: Boolean(activeId),
  })
  const weatherQ = useQuery({
    queryKey: ['weather', activeId],
    queryFn: () => api.weatherSeries(activeId),
    enabled: Boolean(activeId),
  })

  const handleSort = (col) => {
    if (sortBy === col) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortBy(col)
      setSortDir('asc')
    }
    setPage(0)
  }

  const columns = [
    { key: 'village_id', label: 'ID', sortKey: 'village_id' },
    { key: 'village_name', label: 'Village', sortKey: 'village_name' },
    { key: 'district', label: 'District' },
    {
      key: 'paddy_area_ha',
      label: 'Paddy (ha)',
      sortKey: 'paddy_area_ha',
      render: (r) => <span className="tabular-nums">{formatNumber(r.paddy_area_ha, 1)}</span>,
    },
    {
      key: 'expected_harvest_date',
      label: 'Harvest',
      sortKey: 'expected_harvest_date',
      render: (r) => formatDate(r.expected_harvest_date),
    },
    {
      key: 'expected_straw_tonnes',
      label: 'Straw (t)',
      sortKey: 'expected_straw_tonnes',
      render: (r) => <span className="tabular-nums text-[#22C55E] font-semibold">{formatNumber(r.expected_straw_tonnes, 1)}</span>,
    },
    {
      key: 'harvest_status',
      label: 'Status',
      render: (r) => <StatusChip status={r.harvest_status} />,
    },
  ]

  const fc = forecastQ.data
  const ndviData = (ndviQ.data || []).map((p) => ({ ...p, date: String(p.obs_date) }))
  const recentWeather = (weatherQ.data || []).slice(-14)

  return (
    <SunehriShell
      title="Village Directory & Intelligence"
      searchValue={search}
      onSearchChange={(v) => {
        setSearch(v)
        setPage(0)
      }}
      districtFilter={district}
      onDistrictChange={(v) => {
        setDistrict(v)
        setPage(0)
      }}
      confidenceFilter={confidence}
      onConfidenceChange={(v) => {
        setConfidence(v)
        setPage(0)
      }}
    >
      {listQ.error && <ErrorBanner error={listQ.error} onRetry={listQ.refetch} />}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* Left: Table */}
        <div className="xl:col-span-7 glass-panel p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-[#8FA699]">Harvest Status:</span>
              {['', 'GROWING', 'READY_SOON', 'HARVESTED'].map((st) => (
                <button
                  key={st || 'ALL'}
                  type="button"
                  onClick={() => {
                    setStatusFilter(st)
                    setPage(0)
                  }}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-semibold border ${
                    statusFilter === st
                      ? 'bg-[#1F7A4A] border-[#22C55E] text-white'
                      : 'bg-[#0E1A15] border-[#1F3A2D] text-[#8FA699] hover:text-white'
                  }`}
                >
                  {st || 'All'}
                </button>
              ))}
            </div>
            <div className="text-xs text-[#8FA699] tabular-nums">
              Showing {rows.length} rows (Page {page + 1})
            </div>
          </div>

          {listQ.isLoading ? (
            <Skeleton className="h-[420px]" />
          ) : rows.length === 0 ? (
            <EmptyState title="No villages match your filters" />
          ) : (
            <DataTable
              caption="Village directory"
              columns={columns}
              rows={rows}
              rowKey={(r) => r.village_id}
              sortBy={sortBy}
              sortDir={sortDir}
              onSort={handleSort}
              onRowClick={(r) => setSelectedId(r.village_id)}
              selectedKey={activeId}
            />
          )}

          <div className="flex items-center justify-between pt-1">
            <button
              type="button"
              disabled={page === 0}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-[#1F3A2D] bg-[#0E1A15] px-3 py-1.5 text-xs font-semibold disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              <span>Previous</span>
            </button>
            <button
              type="button"
              disabled={rows.length < PAGE_SIZE}
              onClick={() => setPage((p) => p + 1)}
              className="inline-flex items-center gap-1 rounded-lg border border-[#1F3A2D] bg-[#0E1A15] px-3 py-1.5 text-xs font-semibold disabled:opacity-40"
            >
              <span>Next</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Right: Selected Village Intelligence */}
        <div className="xl:col-span-5 space-y-4">
          <div className="glass-panel p-4 space-y-3">
            {!activeId ? (
              <EmptyState title="Select a village" />
            ) : forecastQ.isLoading ? (
              <Skeleton className="h-36" />
            ) : fc ? (
              <>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-bold text-[#E6F2EA]">{fc.village_name}</h2>
                    <p className="text-xs text-[#8FA699]">
                      {fc.district} · {fc.village_id} · {fc.season}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <ConfidenceBadge tag={fc.confidence.tag} reasons={fc.confidence.reasons} />
                    <DataSourceBadge source={fc.data_source} />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 text-xs">
                  <div className="rounded-xl bg-[#0E1A15] border border-[#1F3A2D] p-2.5">
                    <div className="text-[#8FA699] text-[10px]">Expected Harvest</div>
                    <div className="font-bold text-[#E6F2EA] mt-0.5">{formatDate(fc.harvest.expected_date)}</div>
                    <div className="text-[10px] text-[#8FA699]">
                      {formatDate(fc.harvest.earliest_date)} – {formatDate(fc.harvest.latest_date)}
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#0E1A15] border border-[#1F3A2D] p-2.5">
                    <div className="text-[#8FA699] text-[10px]">Expected Straw</div>
                    <div className="font-bold text-[#22C55E] mt-0.5 tabular-nums">
                      {formatTonnes(fc.straw.expected_tonnes)}
                    </div>
                    <div className="text-[10px] text-[#8FA699] tabular-nums">
                      {formatNumber(fc.straw.low_tonnes, 0)}–{formatNumber(fc.straw.high_tonnes, 0)} t
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#0E1A15] border border-[#1F3A2D] p-2.5">
                    <div className="text-[#8FA699] text-[10px]">Paddy Area</div>
                    <div className="font-bold text-[#F5B301] mt-0.5 tabular-nums">
                      {formatNumber(fc.straw.paddy_area_ha, 1)} ha
                    </div>
                    <div className="text-[10px] text-[#8FA699]">{fc.model_version}</div>
                  </div>
                </div>
              </>
            ) : (
              <EmptyState title="No forecast stored for this village" />
            )}
          </div>

          {/* NDVI Series with predicted harvest window */}
          <div className="glass-panel p-4 space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#E6F2EA] flex items-center gap-2">
                <Sprout className="h-4 w-4 text-[#22C55E]" aria-hidden="true" />
                <span>Sentinel-2 NDVI Curve</span>
              </h3>
              <DataSourceBadge source="satellite" />
            </div>
            <div className="h-48">
              {ndviQ.isLoading ? (
                <Skeleton className="h-full" />
              ) : ndviData.length === 0 ? (
                <EmptyState title="No NDVI observations" />
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={ndviData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1F3A2D" />
                    <XAxis dataKey="date" tick={{ fill: '#8FA699', fontSize: 10 }} />
                    <YAxis domain={[0, 1]} tick={{ fill: '#8FA699', fontSize: 10 }} />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#101C17', borderColor: '#1F3A2D', borderRadius: 10, fontSize: 12 }}
                    />
                    {fc?.harvest?.earliest_date && fc?.harvest?.latest_date && (
                      <ReferenceArea
                        x1={fc.harvest.earliest_date}
                        x2={fc.harvest.latest_date}
                        fill="#F5B301"
                        fillOpacity={0.18}
                      />
                    )}
                    <Line
                      type="monotone"
                      dataKey="ndvi_mean"
                      name="Mean NDVI"
                      stroke="#22C55E"
                      strokeWidth={2.2}
                      dot={{ r: 2.5, fill: '#22C55E' }}
                      connectNulls
                    />
                  </LineChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          {/* Weather Series */}
          <div className="glass-panel p-4 space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#E6F2EA] flex items-center gap-2">
                <CloudRain className="h-4 w-4 text-sky-400" aria-hidden="true" />
                <span>ERA5-Land Recent Weather (14d)</span>
              </h3>
              <DataSourceBadge source="satellite" />
            </div>
            <div className="h-40">
              {weatherQ.isLoading ? (
                <Skeleton className="h-full" />
              ) : recentWeather.length === 0 ? (
                <EmptyState title="No weather observations" />
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={recentWeather}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1F3A2D" />
                    <XAxis dataKey="obs_date" tick={{ fill: '#8FA699', fontSize: 10 }} />
                    <YAxis tick={{ fill: '#8FA699', fontSize: 10 }} />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#101C17', borderColor: '#1F3A2D', borderRadius: 10, fontSize: 12 }}
                    />
                    <Line type="monotone" dataKey="temp_max_c" name="Max °C" stroke="#FF8A1F" strokeWidth={2} dot={false} />
                    <Line type="monotone" dataKey="temp_min_c" name="Min °C" stroke="#38BDF8" strokeWidth={2} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>
        </div>
      </div>
    </SunehriShell>
  )
}
