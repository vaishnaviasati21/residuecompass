import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowRight, CheckCircle2, Truck, XCircle } from 'lucide-react'
import { SunehriShell } from '../../components/layout/SunehriShell.jsx'
import { SatelliteMap } from '../../components/map/SatelliteMap.jsx'
import { DataSourceBadge, StatusChip } from '../../components/ui/Badges.jsx'
import { DataTable } from '../../components/ui/DataTable.jsx'
import { EmptyState, ErrorBanner, Skeleton } from '../../components/ui/Feedback.jsx'
import { api } from '../../lib/api.js'
import { formatDate, formatINR, formatTonnes } from '../../lib/format.js'

const NEXT_STAGE = {
  assigned: 'baled',
  baled: 'in_transit',
  in_transit: 'delivered',
}

export default function MatchOperations() {
  const qc = useQueryClient()
  const [statusFilter, setStatusFilter] = useState('')
  const [stageFilter, setStageFilter] = useState('')
  const [selectedMatch, setSelectedMatch] = useState(null)
  const [actionErr, setActionErr] = useState(null)

  const matchesQ = useQuery({
    queryKey: ['matches', statusFilter],
    queryFn: () => api.matches({ status: statusFilter || undefined, limit: 100 }),
  })
  const summaryQ = useQuery({ queryKey: ['matches-summary'], queryFn: api.matchesSummary })
  const capQ = useQuery({ queryKey: ['buyers-capacity'], queryFn: api.buyersCapacity })
  const buyersQ = useQuery({ queryKey: ['buyers'], queryFn: () => api.buyers() })

  const invalidateAll = () => {
    qc.invalidateQueries({ queryKey: ['matches'] })
    qc.invalidateQueries({ queryKey: ['matches-summary'] })
    qc.invalidateQueries({ queryKey: ['buyers-capacity'] })
  }

  const confirmMut = useMutation({
    mutationFn: (id) => api.confirmMatch(id),
    onSuccess: () => {
      setActionErr(null)
      invalidateAll()
    },
    onError: (e) => setActionErr(e),
  })

  const cancelMut = useMutation({
    mutationFn: (id) => api.cancelMatch(id),
    onSuccess: () => {
      setActionErr(null)
      invalidateAll()
    },
    onError: (e) => setActionErr(e),
  })

  const stageMut = useMutation({
    mutationFn: ({ id, stage }) => api.updateMatchStage(id, stage),
    onSuccess: () => {
      setActionErr(null)
      invalidateAll()
    },
    onError: (e) => setActionErr(e),
  })

  const allMatches = matchesQ.data || []
  const rows = stageFilter ? allMatches.filter((m) => m.fulfilment_stage === stageFilter) : allMatches
  const active = selectedMatch || rows[0] || null

  const buyerPoints = (buyersQ.data || []).map((b) => ({
    lon: b.location.coordinates[0],
    lat: b.location.coordinates[1],
    color: '#F5B301',
    radius: 8,
    label: b.name,
  }))

  const columns = [
    { key: 'match_id', label: 'Match ID' },
    { key: 'village_id', label: 'Village' },
    { key: 'buyer', label: 'Buyer', render: (r) => r.buyer?.name },
    { key: 'tonnes', label: 'Tonnes', render: (r) => <span className="tabular-nums">{formatTonnes(r.tonnes)}</span> },
    { key: 'pickup_date', label: 'Pickup', render: (r) => formatDate(r.pickup_date) },
    {
      key: 'price_per_tonne_inr',
      label: 'Price',
      render: (r) => <span className="tabular-nums text-[#F5B301]">{formatINR(r.price_per_tonne_inr)}/t</span>,
    },
    { key: 'status', label: 'Status', render: (r) => <StatusChip status={r.status} /> },
    { key: 'fulfilment_stage', label: 'Stage', render: (r) => <StatusChip status={r.fulfilment_stage} /> },
  ]

  const nextStage = active && active.status !== 'CANCELLED' ? NEXT_STAGE[active.fulfilment_stage] : null

  return (
    <SunehriShell title="Supply Chain & Match Operations">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <p className="text-xs text-[#8FA699]">
          Stage workflow: <span className="text-[#E6F2EA] font-semibold">assigned → baled → in_transit → delivered</span>
        </p>
        <DataSourceBadge source="simulated" />
      </div>

      {(matchesQ.error || actionErr) && (
        <ErrorBanner error={actionErr || matchesQ.error} onRetry={matchesQ.refetch} />
      )}

      {/* Summary & Buyer Capacity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-4 glass-panel p-4 space-y-3">
          <h2 className="text-sm font-bold text-[#E6F2EA]">Match Summary</h2>
          {summaryQ.data ? (
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="rounded-xl bg-[#0E1A15] border border-[#1F3A2D] p-3">
                <div className="text-[#8FA699]">Total Matches</div>
                <div className="text-xl font-extrabold tabular-nums text-[#E6F2EA]">{summaryQ.data.total_matches}</div>
              </div>
              <div className="rounded-xl bg-[#0E1A15] border border-[#1F3A2D] p-3">
                <div className="text-[#8FA699]">Total Volume</div>
                <div className="text-xl font-extrabold tabular-nums text-[#22C55E]">
                  {formatTonnes(summaryQ.data.total_tonnes)}
                </div>
              </div>
            </div>
          ) : (
            <Skeleton className="h-20" />
          )}

          <h3 className="text-xs font-bold text-[#8FA699] pt-1">Buyer Capacity Utilisation</h3>
          <div className="space-y-2">
            {(capQ.data || []).map((b) => (
              <div key={b.buyer_id} className="text-xs space-y-1">
                <div className="flex justify-between">
                  <span className="font-semibold text-[#E6F2EA]">{b.name}</span>
                  <span className="tabular-nums text-[#F5B301]">
                    {b.matched_tonnes} / {b.capacity_t_per_day} t ({b.utilisation_pct}%)
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-[#0B1411] overflow-hidden">
                  <div className="h-full bg-[#22C55E]" style={{ width: `${Math.min(100, b.utilisation_pct)}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Route Map & Active Match Controls */}
        <div className="lg:col-span-8 glass-panel p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-[#E6F2EA]">Logistics Network &amp; Active Dispatch</h2>
            {active && (
              <div className="flex flex-wrap items-center gap-2">
                {active.status === 'PROPOSED' && (
                  <button
                    type="button"
                    onClick={() => confirmMut.mutate(active.match_id)}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#1F7A4A] hover:bg-[#18623B] px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>Confirm</span>
                  </button>
                )}
                {active.status === 'CONFIRMED' && nextStage && (
                  <button
                    type="button"
                    onClick={() => stageMut.mutate({ id: active.match_id, stage: nextStage })}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#F5B301] hover:bg-[#D99A00] px-3 py-1.5 text-xs font-bold text-[#0B1411]"
                  >
                    <Truck className="h-3.5 w-3.5" />
                    <span>Mark {nextStage.replace('_', ' ')}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                )}
                {(active.status === 'PROPOSED' || active.status === 'CONFIRMED') && (
                  <button
                    type="button"
                    onClick={() => cancelMut.mutate(active.match_id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-red-500/40 bg-red-500/10 hover:bg-red-500/20 px-3 py-1.5 text-xs font-semibold text-red-300"
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    <span>Cancel</span>
                  </button>
                )}
              </div>
            )}
          </div>

          <SatelliteMap
            points={buyerPoints}
            heightClass="h-[240px]"
            legend={[{ label: 'Simulated Buyers', color: '#F5B301' }]}
          />

          {active && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
              <div className="rounded-xl bg-[#0E1A15] border border-[#1F3A2D] p-2.5">
                <div className="text-[#8FA699] text-[10px]">Match</div>
                <div className="font-bold text-[#E6F2EA]">{active.match_id}</div>
              </div>
              <div className="rounded-xl bg-[#0E1A15] border border-[#1F3A2D] p-2.5">
                <div className="text-[#8FA699] text-[10px]">Baler / Truck</div>
                <div className="font-bold text-[#E6F2EA]">
                  {active.baler?.id} · {active.truck?.id}
                </div>
              </div>
              <div className="rounded-xl bg-[#0E1A15] border border-[#1F3A2D] p-2.5">
                <div className="text-[#8FA699] text-[10px]">Distance</div>
                <div className="font-bold text-[#E6F2EA] tabular-nums">{active.buyer?.distance_km} km</div>
              </div>
              <div className="rounded-xl bg-[#0E1A15] border border-[#1F3A2D] p-2.5">
                <div className="text-[#8FA699] text-[10px]">Est. Farmer Net</div>
                <div className="font-bold text-[#22C55E] tabular-nums">{formatINR(active.net_to_farmers_inr)}</div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Matches Table */}
      <div className="glass-panel p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-[#8FA699]">Status:</span>
          {['', 'PROPOSED', 'CONFIRMED', 'COMPLETED', 'CANCELLED'].map((st) => (
            <button
              key={st || 'ALL'}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded-full px-2.5 py-1 text-[11px] font-semibold border ${
                statusFilter === st
                  ? 'bg-[#1F7A4A] border-[#22C55E] text-white'
                  : 'bg-[#0E1A15] border-[#1F3A2D] text-[#8FA699]'
              }`}
            >
              {st || 'All'}
            </button>
          ))}
          <span className="text-xs font-semibold text-[#8FA699] ml-2">Stage:</span>
          {['', 'assigned', 'baled', 'in_transit', 'delivered'].map((sg) => (
            <button
              key={sg || 'ALL_STG'}
              type="button"
              onClick={() => setStageFilter(sg)}
              className={`rounded-full px-2.5 py-1 text-[11px] font-semibold border ${
                stageFilter === sg
                  ? 'bg-[#F5B301] border-[#F5B301] text-[#0B1411]'
                  : 'bg-[#0E1A15] border-[#1F3A2D] text-[#8FA699]'
              }`}
            >
              {sg || 'All'}
            </button>
          ))}
        </div>

        {matchesQ.isLoading ? (
          <Skeleton className="h-64" />
        ) : rows.length === 0 ? (
          <EmptyState title="No matches found" />
        ) : (
          <DataTable
            caption="Supply chain matches"
            columns={columns}
            rows={rows}
            rowKey={(r) => r.match_id}
            onRowClick={(r) => setSelectedMatch(r)}
            selectedKey={active?.match_id}
          />
        )}
      </div>
    </SunehriShell>
  )
}
