import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { AlertTriangle, Check, Copy, Cpu } from 'lucide-react'
import { SunehriShell } from '../../components/layout/SunehriShell.jsx'
import { ConfidenceBadge, DataSourceBadge, StatusChip } from '../../components/ui/Badges.jsx'
import { DataTable } from '../../components/ui/DataTable.jsx'
import { EmptyState, ErrorBanner, Skeleton } from '../../components/ui/Feedback.jsx'
import { api } from '../../lib/api.js'
import { useDate } from '../../context/DateContext.jsx'
import { formatDate, formatNumber, formatTonnes } from '../../lib/format.js'

export default function Predictions() {
  const { t } = useTranslation()
  const [search, setSearch] = useState('')
  const [district, setDistrict] = useState('')
  const [confidence, setConfidence] = useState('')
  const [selectedId, setSelectedId] = useState(null)
  const [copied, setCopied] = useState(false)
  const { selectedDate } = useDate()

  const listQ = useQuery({
    queryKey: ['pred-villages', district, confidence, search, selectedDate],
    queryFn: () =>
      api.villages({
        district: district || undefined,
        confidence: confidence || undefined,
        search: search || undefined,
        limit: 50,
        as_of: selectedDate,
      }),
  })
  const rows = listQ.data || []
  const activeId = selectedId || rows[0]?.village_id || null

  const forecastQ = useQuery({
    queryKey: ['pred-forecast', activeId, selectedDate],
    queryFn: () => api.forecast(activeId, { as_of: selectedDate }),
    enabled: Boolean(activeId),
  })

  const fc = forecastQ.data
  const barData = fc
    ? [
        { band: t('predictions.bandLow'), tonnes: fc.straw.low_tonnes },
        { band: t('predictions.bandExpected'), tonnes: fc.straw.expected_tonnes },
        { band: t('predictions.bandHigh'), tonnes: fc.straw.high_tonnes },
      ]
    : []

  const copyJson = async () => {
    if (!fc) return
    await navigator.clipboard.writeText(JSON.stringify(fc, null, 2))
    setCopied(true)
    setTimeout(() => setCopied(false), 1800)
  }

  const columns = [
    { key: 'village_id', label: t('predictions.colVillageId') },
    { key: 'village_name', label: t('predictions.colName') },
    { key: 'district', label: t('predictions.colDistrict') },
    {
      key: 'expected_harvest_date',
      label: t('predictions.colExpectedHarvest'),
      render: (r) => formatDate(r.expected_harvest_date),
    },
    {
      key: 'expected_straw_tonnes',
      label: t('predictions.colExpectedStraw'),
      render: (r) => <span className="tabular-nums text-[#22C55E] font-semibold">{formatTonnes(r.expected_straw_tonnes)}</span>,
    },
    {
      key: 'confidence',
      label: t('predictions.colConfidence'),
      render: (r) => (r.confidence ? <ConfidenceBadge tag={r.confidence} /> : '—'),
    },
    {
      key: 'harvest_status',
      label: t('predictions.colStatus'),
      render: (r) => <StatusChip status={r.harvest_status} />,
    },
  ]

  return (
    <SunehriShell
      title={t('predictions.title')}
      searchValue={search}
      onSearchChange={setSearch}
      districtFilter={district}
      onDistrictChange={setDistrict}
      confidenceFilter={confidence}
      onConfidenceChange={setConfidence}
    >
      {/* Honesty / Prototype Disclaimer */}
      <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 px-4 py-3 text-xs text-amber-200 flex items-start gap-2.5">
        <AlertTriangle className="h-4 w-4 shrink-0 text-[#F5B301] mt-0.5" aria-hidden="true" />
        <div>
          <strong>{t('predictions.prototypeTitle')}</strong> {t('predictions.prototypeBody')}
        </div>
      </div>

      {listQ.error && <ErrorBanner error={listQ.error} onRetry={listQ.refetch} />}

      {/* Top Row: Stat Cards + Straw Bar Chart + JSON Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-4 glass-panel p-4 space-y-3">
          {forecastQ.isLoading ? (
            <Skeleton className="h-56" />
          ) : fc ? (
            <>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-[#E6F2EA]">{fc.village_name}</h2>
                  <p className="text-xs text-[#8FA699]">
                    {fc.district} · {fc.village_id}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <ConfidenceBadge tag={fc.confidence.tag} reasons={fc.confidence.reasons} />
                  <DataSourceBadge source={fc.data_source} />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="rounded-xl bg-[#0E1A15] border border-[#1F3A2D] p-3">
                  <div className="text-[#8FA699]">{t('predictions.expectedHarvest')}</div>
                  <div className="text-base font-extrabold text-[#F5B301] mt-0.5">
                    {formatDate(fc.harvest.expected_date)}
                  </div>
                </div>
                <div className="rounded-xl bg-[#0E1A15] border border-[#1F3A2D] p-3">
                  <div className="text-[#8FA699]">{t('predictions.expectedStraw')}</div>
                  <div className="text-base font-extrabold text-[#22C55E] mt-0.5 tabular-nums">
                    {formatTonnes(fc.straw.expected_tonnes)}
                  </div>
                </div>
                <div className="rounded-xl bg-[#0E1A15] border border-[#1F3A2D] p-3">
                  <div className="text-[#8FA699]">{t('predictions.modelVersion')}</div>
                  <div className="font-bold text-[#E6F2EA] mt-0.5 flex items-center gap-1">
                    <Cpu className="h-3.5 w-3.5 text-sky-400" />
                    <span>{fc.model_version}</span>
                  </div>
                </div>
                <div className="rounded-xl bg-[#0E1A15] border border-[#1F3A2D] p-3">
                  <div className="text-[#8FA699]">{t('predictions.paddyArea')}</div>
                  <div className="font-bold text-[#E6F2EA] mt-0.5 tabular-nums">
                    {formatNumber(fc.straw.paddy_area_ha, 1)} {t('common.haUnit')}
                  </div>
                </div>
              </div>

              <ul className="space-y-1 text-[11px] text-[#8FA699] list-disc pl-4">
                {(fc.confidence.reasons || []).map((r, i) => (
                  <li key={i}>{r}</li>
                ))}
              </ul>
            </>
          ) : (
            <EmptyState title={t('villages.selectVillageEmpty')} />
          )}
        </div>

        <div className="lg:col-span-4 glass-panel p-4 space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#E6F2EA]">{t('predictions.tonnageRangeTitle')}</h2>
            {fc && <DataSourceBadge source={fc.data_source} />}
          </div>
          <div className="h-56">
            {forecastQ.isLoading ? (
              <Skeleton className="h-full" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={barData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1F3A2D" />
                  <XAxis dataKey="band" tick={{ fill: '#8FA699', fontSize: 11 }} />
                  <YAxis tick={{ fill: '#8FA699', fontSize: 11 }} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#101C17', borderColor: '#1F3A2D', borderRadius: 10, fontSize: 12 }}
                  />
                  <Bar dataKey="tonnes" name={t('common.tonnesUnit')} fill="#F5B301" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* API JSON Panel */}
        <div className="lg:col-span-4 glass-panel p-4 flex flex-col">
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-sm font-bold text-[#E6F2EA]">{t('predictions.apiPayloadTitle')}</h2>
            <button
              type="button"
              onClick={copyJson}
              className="inline-flex items-center gap-1 rounded-lg border border-[#1F3A2D] bg-[#0E1A15] px-2.5 py-1 text-[11px] font-semibold text-[#C6DCD0] hover:text-white"
            >
              {copied ? <Check className="h-3 w-3 text-[#22C55E]" /> : <Copy className="h-3 w-3" />}
              <span>{copied ? t('common.copied') : t('predictions.copyJson')}</span>
            </button>
          </div>
          <pre className="flex-1 max-h-56 overflow-auto rounded-xl bg-[#070E0B] border border-[#1A2F25] p-3 text-[11px] font-mono text-[#9AE6B4]">
            {fc ? JSON.stringify(fc, null, 2) : '// —'}
          </pre>
        </div>
      </div>

      {/* Bottom Table */}
      <div className="glass-panel p-4 space-y-3">
        <h2 className="text-sm font-bold text-[#E6F2EA]">{t('predictions.tableTitle')}</h2>
        {listQ.isLoading ? (
          <Skeleton className="h-64" />
        ) : rows.length === 0 ? (
          <EmptyState title={t('common.empty')} />
        ) : (
          <DataTable
            caption={t('predictions.tableTitle')}
            columns={columns}
            rows={rows}
            rowKey={(r) => r.village_id}
            onRowClick={(r) => setSelectedId(r.village_id)}
            selectedKey={activeId}
          />
        )}
      </div>
    </SunehriShell>
  )
}
