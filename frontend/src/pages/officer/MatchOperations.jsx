import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { SunehriShell } from '../../components/layout/SunehriShell.jsx'
import { SatelliteMap } from '../../components/map/SatelliteMap.jsx'
import { StatusChip } from '../../components/ui/Badges.jsx'
import { EmptyState, ErrorBanner, Skeleton } from '../../components/ui/Feedback.jsx'
import { Card, StageTracker } from '../../components/ui/Primitives.jsx'
import { api } from '../../lib/api.js'
import { formatINR, formatNumber, formatTonnes } from '../../lib/format.js'

const STAGE_NEXT = {
  assigned: 'baled',
  baled: 'in_transit',
  in_transit: 'delivered',
}

export default function MatchOperations() {
  const qc = useQueryClient()
  const [statusFilter, setStatusFilter] = useState('')
  const [stageFilter, setStageFilter] = useState('')
  const [viewTab, setViewTab] = useState('matches')
  const [selectedId, setSelectedId] = useState(null)
  const [cancelTarget, setCancelTarget] = useState(null)
  const [actionErr, setActionErr] = useState(null)

  const summaryQ = useQuery({ queryKey: ['matches-summary'], queryFn: api.matchesSummary })
  const matchesQ = useQuery({
    queryKey: ['matches', statusFilter],
    queryFn: () => api.matches({ status: statusFilter || undefined, limit: 100 }),
  })
  const buyersQ = useQuery({ queryKey: ['buyers'], queryFn: () => api.buyers() })
  const capQ = useQuery({ queryKey: ['buyers-capacity'], queryFn: api.buyersCapacity })
  const geoQ = useQuery({ queryKey: ['match-villages-geo'], queryFn: () => api.villagesGeoJson() })
  const notifQ = useQuery({
    queryKey: ['match-notifications'],
    queryFn: () => api.notifications({ limit: 40 }),
    enabled: viewTab === 'notifications',
  })

  const invalidateAll = () => {
    setActionErr(null)
    qc.invalidateQueries({ queryKey: ['matches'] })
    qc.invalidateQueries({ queryKey: ['matches-summary'] })
    qc.invalidateQueries({ queryKey: ['buyers-capacity'] })
  }

  const confirmMut = useMutation({
    mutationFn: (id) => api.confirmMatch(id),
    onSuccess: invalidateAll,
    onError: (e) => setActionErr(e),
  })
  const cancelMut = useMutation({
    mutationFn: (id) => api.cancelMatch(id),
    onSuccess: () => {
      setCancelTarget(null)
      invalidateAll()
    },
    onError: (e) => setActionErr(e),
  })
  const stageMut = useMutation({
    mutationFn: ({ id, stage }) => api.updateMatchStage(id, stage),
    onSuccess: invalidateAll,
    onError: (e) => setActionErr(e),
  })

  const sum = summaryQ.data
  const rawMatches = matchesQ.data || []
  const matches = stageFilter ? rawMatches.filter((m) => m.fulfilment_stage === stageFilter) : rawMatches
  const activeMatch = matches.find((m) => m.match_id === selectedId) || matches[0] || null

  const buyers = buyersQ.data || []
  const buyerById = Object.fromEntries(buyers.map((b) => [b.buyer_id, b]))
  const villageCoords = Object.fromEntries(
    (geoQ.data?.features || [])
      .filter((f) => Array.isArray(f.geometry?.coordinates))
      .map((f) => [f.properties.village_id, f.geometry.coordinates])
  )

  const mapPoints = [
    ...buyers
      .filter((b) => Array.isArray(b.location?.coordinates))
      .map((b) => ({
        lon: b.location.coordinates[0],
        lat: b.location.coordinates[1],
        color: '#22C55E',
        radius: 7,
        label: b.name,
      })),
    ...(activeMatch && villageCoords[activeMatch.village_id]
      ? [
          {
            lon: villageCoords[activeMatch.village_id][0],
            lat: villageCoords[activeMatch.village_id][1],
            color: '#F5B301',
            radius: 7,
            label: activeMatch.village_id,
          },
        ]
      : []),
  ]

  const routes = matches
    .filter((m) => m.status !== 'CANCELLED' && villageCoords[m.village_id] && buyerById[m.buyer_id]?.location?.coordinates)
    .slice(0, 20)
    .map((m) => ({
      from: villageCoords[m.village_id],
      to: buyerById[m.buyer_id].location.coordinates,
    }))

  return (
    <SunehriShell provenanceLabel="Provenance: Optimizer / Sample">
      {(matchesQ.error || actionErr) && (
        <ErrorBanner error={actionErr || matchesQ.error} onRetry={matchesQ.refetch} />
      )}

      {/* Top Summary Chips */}
      <div className="glass-panel px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subcard)] px-3 py-1.5 font-semibold">
            Total Matches: <strong className="text-[var(--accent-green-bright)] tabular-nums">{sum ? formatNumber(sum.total_matches) : '—'}</strong>
          </span>
          <span className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subcard)] px-3 py-1.5 font-semibold">
            Matched Tonnes: <strong className="text-[var(--accent-green-bright)] tabular-nums">{sum ? formatTonnes(sum.total_tonnes) : '—'} (Est.)</strong>
          </span>
          <span className="rounded-full border border-[#F5B301]/40 bg-[#3A2510] px-2.5 py-1 font-bold text-[#FCD34D] tabular-nums">
            PROPOSED: {sum?.by_status?.PROPOSED || 0}
          </span>
          <span className="rounded-full border border-[#22C55E]/40 bg-[#163D27] px-2.5 py-1 font-bold text-[#4ADE80] tabular-nums">
            CONFIRMED: {sum?.by_status?.CONFIRMED || 0}
          </span>
          <span className="rounded-full border border-[#38BDF8]/40 bg-[#122D3D] px-2.5 py-1 font-bold text-[#7DD3FC] tabular-nums">
            COMPLETED: {sum?.by_status?.COMPLETED || 0}
          </span>
          <span className="rounded-full border border-[#EF4444]/40 bg-[#3A1616] px-2.5 py-1 font-bold text-[#FCA5A5] tabular-nums">
            CANCELLED: {sum?.by_status?.CANCELLED || 0}
          </span>
        </div>
      </div>

      {/* Filter & View Toggle Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <label htmlFor="match-status-filter" className="text-[var(--text-muted)]">Status:</label>
          <select
            id="match-status-filter"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-8 rounded-full border border-[var(--border-pill)] bg-[var(--bg-subcard)] px-3 text-xs text-white focus:outline-none"
          >
            <option value="">All</option>
            <option value="PROPOSED">PROPOSED</option>
            <option value="CONFIRMED">CONFIRMED</option>
            <option value="COMPLETED">COMPLETED</option>
            <option value="CANCELLED">CANCELLED</option>
          </select>

          <label htmlFor="match-stage-filter" className="text-[var(--text-muted)] ml-2">Stage:</label>
          <select
            id="match-stage-filter"
            value={stageFilter}
            onChange={(e) => setStageFilter(e.target.value)}
            className="h-8 rounded-full border border-[var(--border-pill)] bg-[var(--bg-subcard)] px-3 text-xs text-white focus:outline-none"
          >
            <option value="">All Stages</option>
            <option value="assigned">assigned</option>
            <option value="baled">baled</option>
            <option value="in_transit">in_transit</option>
            <option value="delivered">delivered</option>
          </select>
        </div>

        <div className="inline-flex rounded-full border border-[var(--border-pill)] bg-[var(--bg-subcard)] p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setViewTab('matches')}
            className={`rounded-full px-3.5 py-1 font-semibold transition-colors ${
              viewTab === 'matches' ? 'bg-[#1E6B43] text-white' : 'text-[var(--text-muted)] hover:text-white'
            }`}
          >
            Active Matches
          </button>
          <button
            type="button"
            onClick={() => setViewTab('notifications')}
            className={`rounded-full px-3.5 py-1 font-semibold transition-colors ${
              viewTab === 'notifications' ? 'bg-[#1E6B43] text-white' : 'text-[var(--text-muted)] hover:text-white'
            }`}
          >
            Notification Log
          </button>
        </div>
      </div>

      {/* Main 12-Col Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
        <Card
          className="lg:col-span-8"
          title={viewTab === 'matches' ? 'Active Village-to-Buyer Matches' : 'Match Notification Log'}
          hint={viewTab === 'matches' ? 'GET /matches' : 'GET /notifications'}
        >
          {viewTab === 'matches' ? (
            matchesQ.isLoading ? (
              <Skeleton className="h-64" />
            ) : matches.length === 0 ? (
              <EmptyState title="No matches found" />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[var(--border-subtle)] text-[11px] text-[var(--text-muted)]">
                      <th className="py-2 font-medium">Match / Route</th>
                      <th className="py-2 font-medium">Volume &amp; Price</th>
                      <th className="py-2 font-medium">Equipment</th>
                      <th className="py-2 font-medium">Status</th>
                      <th className="py-2 font-medium">Stage</th>
                      <th className="py-2 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]/50">
                    {matches.map((m) => {
                      const isSel = activeMatch?.match_id === m.match_id
                      const nextStage = STAGE_NEXT[m.fulfilment_stage]
                      return (
                        <tr
                          key={m.match_id}
                          onClick={() => setSelectedId(m.match_id)}
                          className={`cursor-pointer transition-colors ${
                            isSel
                              ? 'bg-[#163D27]/55 ring-1 ring-inset ring-[var(--accent-green)]'
                              : 'hover:bg-[#14241D]/60'
                          }`}
                        >
                          <td className="py-2.5 pr-2">
                            <div className="font-bold text-white">{m.match_id}</div>
                            <div className="text-[11px] text-[var(--text-secondary)]">
                              {m.village_id} &rarr; {m.buyer_name || m.buyer_id} ({m.buyer_type || 'Plant'}, {m.distance_km} km)
                            </div>
                          </td>
                          <td className="py-2.5 pr-2 tabular-nums whitespace-nowrap">
                            <div className="font-semibold text-white">{formatNumber(m.tonnes, 0)} t</div>
                            <div className="text-[11px] text-[var(--text-muted)]">@ {formatINR(m.offered_price_per_tonne_inr)}/t</div>
                          </td>
                          <td className="py-2.5 pr-2 text-[11px] text-[var(--text-secondary)] whitespace-nowrap">
                            {m.baler_id || '—'} / {m.truck_id || '—'}
                          </td>
                          <td className="py-2.5 pr-2 whitespace-nowrap">
                            <StatusChip status={m.status} />
                          </td>
                          <td className="py-2.5 pr-2 text-[11px] font-medium text-[var(--text-primary)] whitespace-nowrap">
                            {m.fulfilment_stage}
                          </td>
                          <td className="py-2.5 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                            <div className="inline-flex items-center gap-1.5">
                              {m.status === 'PROPOSED' && (
                                <button
                                  type="button"
                                  onClick={() => confirmMut.mutate(m.match_id)}
                                  disabled={confirmMut.isPending}
                                  className="rounded-md bg-[#1F7A4A] hover:bg-[#18623B] px-2 py-1 text-[11px] font-semibold text-white"
                                >
                                  Confirm
                                </button>
                              )}
                              {m.status === 'CONFIRMED' && nextStage && (
                                <button
                                  type="button"
                                  onClick={() => stageMut.mutate({ id: m.match_id, stage: nextStage })}
                                  disabled={stageMut.isPending}
                                  className="rounded-md bg-[#1F7A4A] hover:bg-[#18623B] px-2 py-1 text-[11px] font-semibold text-white"
                                >
                                  Advance
                                </button>
                              )}
                              {(m.status === 'PROPOSED' || m.status === 'CONFIRMED') && (
                                <button
                                  type="button"
                                  onClick={() => setCancelTarget(m)}
                                  className="rounded-md bg-[#3A1616] border border-[#EF4444]/40 hover:bg-[#521D1D] px-2 py-1 text-[11px] font-semibold text-[#FCA5A5]"
                                >
                                  Cancel
                                </button>
                              )}
                              {(m.status === 'COMPLETED' || m.status === 'CANCELLED') && (
                                <span className="text-[11px] text-[var(--text-muted)] px-1">{m.status}</span>
                              )}
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )
          ) : notifQ.isLoading ? (
            <Skeleton className="h-48" />
          ) : (
            <div className="space-y-2 max-h-72 overflow-y-auto">
              {(notifQ.data?.items || []).map((n) => (
                <div key={n.notification_id} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subcard)] p-3 text-xs flex items-start justify-between gap-3">
                  <div>
                    <div className="font-semibold text-[var(--accent-green-bright)]">
                      [{n.channel}] [{n.language}] · {n.village_id || n.match_id || 'System'}
                    </div>
                    <p className="text-[var(--text-secondary)] mt-0.5">{n.body}</p>
                  </div>
                  <StatusChip status={n.status} />
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="lg:col-span-4" title="Logistics Route Map" hint="Village -> Off-Taker Plant">
          <SatelliteMap points={mapPoints} routes={routes} heightClass="h-[300px]" />
          <div className="text-[11px] text-[var(--text-muted)]">
            Showing village centroids &amp; off-taker plant routes. Live baler/truck GPS positions are not reported by the backend.
          </div>
        </Card>
      </div>

      {/* Bottom 12-Col Grid: Stage Tracker + Buyer Capacity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
        <Card
          className="lg:col-span-8 justify-between"
          title="Fulfilment Stage Tracker & Savings Note"
          hint={activeMatch ? activeMatch.match_id : undefined}
        >
          {activeMatch ? (
            <>
              <StageTracker currentStage={activeMatch.fulfilment_stage} />
              <div className="pt-2 border-t border-[var(--border-subtle)]/70 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span>
                  Net to Farmers:{' '}
                  <strong className="text-[var(--accent-amber)] tabular-nums">
                    {formatINR(activeMatch.net_to_farmers_inr)} (Est.)
                  </strong>
                </span>
                <span className="text-[var(--text-secondary)]">
                  {activeMatch.saving_vs_burning_note || `Estimated ${formatNumber(activeMatch.tonnes, 0)} t diverted`} (not verified air-quality claim)
                </span>
              </div>
            </>
          ) : (
            <EmptyState title="Select a match to inspect fulfilment stage" />
          )}
        </Card>

        <Card className="lg:col-span-4" title="Buyer Capacity & Utilisation" hint="GET /buyers/capacity">
          <div className="space-y-3">
            {(capQ.data || []).map((b) => {
              const pct = Math.min(100, Number(b.utilisation_pct) || 0)
              const isHigh = pct >= 80
              return (
                <div key={b.buyer_id} className="space-y-1">
                  <div className="flex items-center justify-between text-xs gap-2">
                    <span className="font-semibold text-white truncate">
                      {b.name} <span className="text-[var(--text-muted)] font-normal">({b.buyer_type})</span>
                    </span>
                    <span className="tabular-nums text-[var(--text-secondary)] shrink-0">
                      {formatNumber(b.assigned_tonnes_per_day, 0)} / {formatNumber(b.capacity_tonnes_per_day, 0)} t/day ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-[#08110D] border border-[var(--border-subtle)] overflow-hidden">
                    <div
                      className={`h-full rounded-full ${isHigh ? 'bg-[var(--accent-amber)]' : 'bg-[var(--accent-green)]'}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        </Card>
      </div>

      {/* In-page Cancel Confirmation Modal */}
      {cancelTarget && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="glass-panel max-w-sm w-full p-5 space-y-4">
            <h3 className="text-base font-bold text-white">Cancel Match {cancelTarget.match_id}?</h3>
            <p className="text-xs text-[var(--text-secondary)]">
              This will cancel the pickup between {cancelTarget.village_id} and {cancelTarget.buyer_name || cancelTarget.buyer_id}.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCancelTarget(null)}
                className="rounded-lg border border-[var(--border-pill)] bg-[var(--bg-subcard)] px-3 py-1.5 text-xs font-semibold text-white"
              >
                Keep Match
              </button>
              <button
                type="button"
                disabled={cancelMut.isPending}
                onClick={() => cancelMut.mutate(cancelTarget.match_id)}
                className="rounded-lg bg-[var(--accent-red)] px-3 py-1.5 text-xs font-bold text-white"
              >
                {cancelMut.isPending ? 'Cancelling...' : 'Confirm Cancel'}
              </button>
            </div>
          </div>
        </div>
      )}
    </SunehriShell>
  )
}
