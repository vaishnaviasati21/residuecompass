import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  LineChart,
  ReferenceArea,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { ArrowRight, ChevronLeft, ChevronRight, Search } from 'lucide-react'
import { SunehriShell } from '../../components/layout/SunehriShell.jsx'
import { ConfidenceBadge, DataSourceBadge, StatusChip } from '../../components/ui/Badges.jsx'
import { DataTable } from '../../components/ui/DataTable.jsx'
import { EmptyState, ErrorBanner, Skeleton } from '../../components/ui/Feedback.jsx'
import { api } from '../../lib/api.js'
import { useEnumLabel } from '../../lib/enums.js'
import { formatDate, formatNumber, formatTonnes } from '../../lib/format.js'

const PAGE_SIZE = 50

export default function VillageIntelligence() {
  const { t } = useTranslation()
  const enumLabel = useEnumLabel()
  const [search, setSearch] = useState('')
  const [district, setDistrict] = useState('')
  const [confidence, setConfidence] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [sortBy, setSortBy] = useState('village_id')
  const [sortDir, setSortDir] = useState('asc')
  const [page, setPage] = useState(0)
  const [selectedId, setSelectedId] = useState(null)
  const [seriesTab, setSeriesTab] = useState('ndvi')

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
  const activeRow = rows.find((r) => r.village_id === activeId) || rows[0] || null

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
    { key: 'village_id', label: t('villages.colId'), sortKey: 'village_id' },
    { key: 'village_name', label: t('villages.colVillage'), sortKey: 'village_name' },
    { key: 'district', label: t('villages.colDistrict') },
    {
      key: 'paddy_area_ha',
      label: t('villages.colPaddyHa'),
      sortKey: 'paddy_area_ha',
      render: (r) => <span className="tabular-nums">{formatNumber(r.paddy_area_ha, 1)}</span>,
    },
    {
      key: 'expected_harvest_date',
      label: t('villages.colHarvest'),
      sortKey: 'expected_harvest_date',
      render: (r) => formatDate(r.expected_harvest_date),
    },
    {
      key: 'expected_straw_tonnes',
      label: t('villages.colStrawT'),
      sortKey: 'expected_straw_tonnes',
      render: (r) => (
        <span className="tabular-nums text-[var(--accent-green)] font-semibold">
          {formatNumber(r.expected_straw_tonnes, 1)}
        </span>
      ),
    },
    {
      key: 'harvest_status',
      label: t('villages.colStatus'),
      render: (r) => <StatusChip status={r.harvest_status} />,
    },
  ]

  const fc = forecastQ.data
  const ndviData = (ndviQ.data || []).map((p) => ({ ...p, date: String(p.obs_date) }))
  const recentWeather = (weatherQ.data || []).slice(-14)

  return (
    <SunehriShell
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

      {/* Top Selected Village Selector Bar */}
      <div className="glass-panel px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-0">
          <label htmlFor="village-select" className="text-xs font-medium text-[var(--text-muted)] shrink-0">
            {t('villages.selectedVillage')}
          </label>
          <select
            id="village-select"
            value={activeId || ''}
            onChange={(e) => setSelectedId(e.target.value)}
            className="h-8 rounded-lg border border-[var(--border-pill)] bg-[var(--bg-subcard)] px-3 text-xs font-semibold text-white focus:border-[var(--accent-green)] focus:outline-none max-w-xs sm:max-w-sm"
          >
            {rows.map((r) => (
              <option key={r.village_id} value={r.village_id}>
                {r.village_id} — {r.village_name}, {r.district}
              </option>
            ))}
          </select>
          <div className="relative hidden sm:block w-44">
            <Search className="h-3.5 w-3.5 text-[var(--text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              type="search"
              aria-label={t('villages.filterAria')}
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setPage(0)
              }}
              placeholder={t('villages.filterPlaceholder')}
              className="w-full h-8 rounded-lg border border-[var(--border-pill)] bg-[var(--bg-subcard)] pl-8 pr-2.5 text-xs text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:border-[var(--accent-green)] focus:outline-none"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {activeRow?.harvest_status && <StatusChip status={activeRow.harvest_status} />}
          {(fc?.straw?.paddy_area_ha != null || activeRow?.paddy_area_ha != null) && (
            <span className="text-sm font-bold tabular-nums text-white">
              {formatNumber(fc?.straw?.paddy_area_ha ?? activeRow?.paddy_area_ha, 1)} {t('common.haUnit')}
            </span>
          )}
          <DataSourceBadge source={fc?.data_source || 'model'} />
        </div>
      </div>

      {/* Row 1: 6-col Forecast + 6-col Sentinel-2 NDVI & Weather Series */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
        <div className="lg:col-span-6 glass-panel p-4 flex flex-col justify-between gap-3">
          {!activeId ? (
            <EmptyState title={t('villages.selectVillageEmpty')} />
          ) : forecastQ.isLoading ? (
            <Skeleton className="h-60" />
          ) : fc ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-baseline gap-1.5">
                  <h2 className="text-sm font-bold text-[var(--text-primary)]">{t('villages.forecastTitle')}</h2>
                  <span className="text-xs text-[var(--text-muted)]">({t('villages.predictHint')})</span>
                </div>
                <ConfidenceBadge tag={fc.confidence.tag} reasons={fc.confidence.reasons} />
              </div>

              <div className="text-xs space-y-1">
                <div className="text-[var(--text-muted)] font-medium">{t('villages.reasonsLabel')}</div>
                <ul className="list-disc pl-4 space-y-0.5 text-[var(--text-secondary)]">
                  {(fc.confidence.reasons && fc.confidence.reasons.length > 0
                    ? fc.confidence.reasons
                    : [t('villages.defaultReason', { version: fc.model_version })]
                  ).map((reason, idx) => (
                    <li key={idx}>{reason}</li>
                  ))}
                </ul>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-xl bg-[var(--bg-subcard)] border border-[var(--border-subtle)] px-3.5 py-3 text-center">
                  <div className="text-[11px] text-[var(--text-muted)]">{t('villages.expectedHarvestLabel')}</div>
                  <div className="text-lg font-extrabold text-white mt-0.5">{formatDate(fc.harvest.expected_date)}</div>
                  <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
                    ({t('villages.windowLabel', {
                      start: formatDate(fc.harvest.earliest_date),
                      end: formatDate(fc.harvest.latest_date),
                    })})
                  </div>
                </div>

                <div className="rounded-xl bg-[var(--bg-subcard)] border border-[var(--border-subtle)] px-3.5 py-3 text-center">
                  <div className="text-[11px] text-[var(--text-muted)]">{t('villages.expectedStrawLabel')}</div>
                  <div className="text-lg font-extrabold text-white tabular-nums mt-0.5">
                    {formatTonnes(fc.straw.expected_tonnes)} {t('common.estShort')}
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)] tabular-nums mt-0.5">
                    ({t('villages.rangeLowHigh', {
                      low: formatNumber(fc.straw.low_tonnes, 0),
                      high: formatNumber(fc.straw.high_tonnes, 0),
                    })})
                  </div>
                </div>
              </div>
            </>
          ) : (
            <EmptyState title={t('villages.noForecastEmpty')} />
          )}
        </div>

        <div className="lg:col-span-6 glass-panel p-4 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-[var(--text-primary)]">{t('villages.ndviWeatherTitle')}</h2>
            <DataSourceBadge source="satellite" />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSeriesTab('ndvi')}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold border transition-colors ${
                seriesTab === 'ndvi'
                  ? 'bg-[#163D27] border-[var(--accent-green)]/50 text-white'
                  : 'bg-[var(--bg-subcard)] border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-white'
              }`}
            >
              <span className="h-2 w-2 rounded-full bg-[var(--accent-green)]" />
              <span>{t('villages.ndviTab')}</span>
            </button>
            <button
              type="button"
              onClick={() => setSeriesTab('weather')}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold border transition-colors ${
                seriesTab === 'weather'
                  ? 'bg-[#122D3D] border-[var(--accent-blue)]/50 text-white'
                  : 'bg-[var(--bg-subcard)] border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-white'
              }`}
            >
              <span className="h-2 w-2 rounded-full bg-[var(--accent-blue)]" />
              <span>{t('villages.weatherTab')}</span>
            </button>
          </div>

          <div className="h-48">
            {seriesTab === 'ndvi' ? (
              ndviQ.isLoading ? (
                <Skeleton className="h-full" />
              ) : ndviData.length === 0 ? (
                <EmptyState title={t('villages.noNdvi')} />
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={ndviData}>
                    <defs>
                      <linearGradient id="ndviFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#22C55E" stopOpacity={0.45} />
                        <stop offset="95%" stopColor="#22C55E" stopOpacity={0.04} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1E372B" vertical={false} />
                    <XAxis dataKey="date" tick={{ fill: '#88A294', fontSize: 10 }} axisLine={false} tickLine={false} />
                    <YAxis domain={[0, 1]} tick={{ fill: '#88A294', fontSize: 10 }} axisLine={false} tickLine={false} width={30} />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#101C17', borderColor: '#1C3629', borderRadius: 10, fontSize: 12 }}
                    />
                    {fc?.harvest?.earliest_date && fc?.harvest?.latest_date && (
                      <ReferenceArea
                        x1={fc.harvest.earliest_date}
                        x2={fc.harvest.latest_date}
                        fill="#F5B301"
                        fillOpacity={0.18}
                      />
                    )}
                    <Area
                      type="monotone"
                      dataKey="ndvi_mean"
                      name={t('villages.meanNdvi')}
                      stroke="#22C55E"
                      strokeWidth={2.4}
                      fill="url(#ndviFill)"
                      connectNulls
                    />
                  </AreaChart>
                </ResponsiveContainer>
              )
            ) : weatherQ.isLoading ? (
              <Skeleton className="h-full" />
            ) : recentWeather.length === 0 ? (
              <EmptyState title={t('villages.noWeather')} />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={recentWeather}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1E372B" vertical={false} />
                  <XAxis dataKey="obs_date" tick={{ fill: '#88A294', fontSize: 10 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: '#88A294', fontSize: 10 }} axisLine={false} tickLine={false} width={30} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#101C17', borderColor: '#1C3629', borderRadius: 10, fontSize: 12 }}
                  />
                  <Line type="monotone" dataKey="temp_max_c" name={t('villages.maxTemp')} stroke="#FF8A1F" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="temp_min_c" name={t('villages.minTemp')} stroke="#38BDF8" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* Row 2: Village Directory Table */}
      <div className="glass-panel p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-[var(--text-muted)]">{t('villages.harvestStatusFilter')}</span>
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
                    ? 'bg-[#1F7A4A] border-[var(--accent-green)] text-white'
                    : 'bg-[var(--bg-subcard)] border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-white'
                }`}
              >
                {st ? enumLabel('status', st) : t('common.all')}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xs text-[var(--text-muted)] tabular-nums">
              {t('villages.showingRows', { count: rows.length, page: page + 1 })}
            </span>
            <Link
              to="/officer/decisions"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent-green)] hover:underline"
            >
              <span>{t('villages.economicDecisionsLink')}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        {listQ.isLoading ? (
          <Skeleton className="h-64" />
        ) : rows.length === 0 ? (
          <EmptyState title={t('villages.noVillagesMatch')} />
        ) : (
          <DataTable
            caption={t('villages.tableCaption')}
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
            className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subcard)] px-3 py-1.5 text-xs font-semibold disabled:opacity-40"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            <span>{t('common.previous')}</span>
          </button>
          <button
            type="button"
            disabled={rows.length < PAGE_SIZE}
            onClick={() => setPage((p) => p + 1)}
            className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subcard)] px-3 py-1.5 text-xs font-semibold disabled:opacity-40"
          >
            <span>{t('common.next')}</span>
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </SunehriShell>
  )
}
