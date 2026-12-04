import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Flame, ShieldAlert } from 'lucide-react'
import { SunehriShell } from '../../components/layout/SunehriShell.jsx'
import { SatelliteMap } from '../../components/map/SatelliteMap.jsx'
import { ConfidenceBadge, DataSourceBadge, StatusChip } from '../../components/ui/Badges.jsx'
import { EmptyState, ErrorBanner, Skeleton } from '../../components/ui/Feedback.jsx'
import { api } from '../../lib/api.js'
import { formatDate, formatNumber } from '../../lib/format.js'

const REVIEW_ACTIONS = [
  { status: 'reviewed_controlled', label: 'Controlled' },
  { status: 'field_team_dispatched', label: 'Dispatch Team' },
  { status: 'flagged', label: 'Flag' },
  { status: 'false_positive', label: 'False Positive' },
]

export default function BurnMonitoring() {
  const qc = useQueryClient()
  const [confidence, setConfidence] = useState('')
  const [reviewFilter, setReviewFilter] = useState('')
  const [notesByEvent, setNotesByEvent] = useState({})
  const [actionErr, setActionErr] = useState(null)

  const summaryQ = useQuery({ queryKey: ['burn-summary'], queryFn: () => api.burnSummary() })
  const eventsQ = useQuery({
    queryKey: ['burn-events', confidence, reviewFilter],
    queryFn: () =>
      api.burnEvents({
        confidence: confidence || undefined,
        review_status: reviewFilter || undefined,
        limit: 100,
      }),
  })

  const reviewMut = useMutation({
    mutationFn: ({ id, status, notes }) => api.reviewBurnEvent(id, status, notes),
    onSuccess: () => {
      setActionErr(null)
      qc.invalidateQueries({ queryKey: ['burn-events'] })
      qc.invalidateQueries({ queryKey: ['burn-summary'] })
    },
    onError: (e) => setActionErr(e),
  })

  const events = eventsQ.data || []
  const sum = summaryQ.data

  const points = events.map((ev) => ({
    lon: ev.location.coordinates[0],
    lat: ev.location.coordinates[1],
    color: ev.confidence === 'HIGH' ? '#EF4444' : ev.confidence === 'MEDIUM' ? '#FF8A1F' : '#F5B301',
    radius: ev.confidence === 'HIGH' ? 8 : 6,
    label: ev.village_id,
  }))

  return (
    <SunehriShell
      title="Fire Detection & Active Burn Registers"
      confidenceFilter={confidence}
      onConfidenceChange={setConfidence}
    >
      {(eventsQ.error || actionErr) && (
        <ErrorBanner error={actionErr || eventsQ.error} onRetry={eventsQ.refetch} />
      )}

      {/* Large Red Active Count Banner */}
      <div className="glass-panel p-4 flex flex-wrap items-center justify-between gap-4 border-red-500/30">
        <div className="flex items-center gap-4">
          <div className="h-12 w-12 rounded-xl bg-red-500/15 border border-red-500/35 flex items-center justify-center text-[#EF4444]">
            <Flame className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <div className="text-3xl font-extrabold tabular-nums text-[#EF4444]">
              {sum ? formatNumber(sum.total_events) : '—'}
            </div>
            <div className="text-xs text-[#8FA699]">
              Satellite Burn Events (FIRMS Thermal + Sentinel-2 dNBR)
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {['', 'pending', 'field_team_dispatched', 'reviewed_controlled', 'flagged', 'false_positive'].map((rs) => (
            <button
              key={rs || 'ALL'}
              type="button"
              onClick={() => setReviewFilter(rs)}
              className={`rounded-full px-3 py-1 text-[11px] font-semibold border ${
                reviewFilter === rs
                  ? 'bg-[#EF4444] border-[#EF4444] text-white'
                  : 'bg-[#0E1A15] border-[#1F3A2D] text-[#8FA699]'
              }`}
            >
              {rs ? rs.replace(/_/g, ' ') : 'All'}
            </button>
          ))}
        </div>
      </div>

      {/* Satellite Hotspot Map + Right Events Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 glass-panel p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#E6F2EA]">Active Fire &amp; Burn Scar Hotspots</h2>
            <DataSourceBadge source="satellite" />
          </div>
          <SatelliteMap
            points={points}
            heightClass="h-[460px]"
            legend={[
              { label: 'HIGH', color: '#EF4444' },
              { label: 'MEDIUM', color: '#FF8A1F' },
              { label: 'LOW', color: '#F5B301' },
            ]}
          />
        </div>

        <div className="lg:col-span-5 glass-panel p-4 space-y-3 max-h-[540px] overflow-y-auto">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#E6F2EA] flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-[#EF4444]" aria-hidden="true" />
              <span>Verification Queue ({events.length})</span>
            </h2>
          </div>

          {eventsQ.isLoading ? (
            <Skeleton className="h-64" />
          ) : events.length === 0 ? (
            <EmptyState title="No burn events match filters" />
          ) : (
            <div className="space-y-3">
              {events.map((ev) => (
                <div
                  key={ev.event_id}
                  className="rounded-xl border border-[#1F3A2D] bg-[#0E1A15] p-3.5 space-y-2.5 text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-bold text-[#E6F2EA]">
                        {ev.village_id} · {ev.event_id}
                      </div>
                      <div className="text-[#8FA699]">{formatDate(ev.detected_on)} · {ev.source}</div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <ConfidenceBadge tag={ev.confidence} />
                      <StatusChip status={ev.review_status} />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-[11px] bg-[#0B1411] rounded-lg p-2 border border-[#1A2F25]">
                    <div>
                      <span className="text-[#8FA699]">Fire Points: </span>
                      <span className="font-bold tabular-nums text-[#EF4444]">{ev.evidence.fire_points}</span>
                    </div>
                    <div>
                      <span className="text-[#8FA699]">Scar: </span>
                      <span className="font-bold text-[#E6F2EA]">
                        {ev.evidence.burn_scar_detected ? 'Yes' : 'No'}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#8FA699]">Area: </span>
                      <span className="font-bold tabular-nums text-[#F5B301]">
                        {formatNumber(ev.evidence.burn_area_ha, 1)} ha
                      </span>
                    </div>
                  </div>

                  <input
                    type="text"
                    aria-label={`Review notes for ${ev.event_id}`}
                    placeholder="Optional field review notes..."
                    value={notesByEvent[ev.event_id] ?? ev.review_notes ?? ''}
                    onChange={(e) =>
                      setNotesByEvent((prev) => ({ ...prev, [ev.event_id]: e.target.value }))
                    }
                    className="w-full h-8 rounded-lg border border-[#1F3A2D] bg-[#101C17] px-2.5 text-[11px] text-[#E6F2EA] placeholder-[#637D6F]"
                  />

                  <div className="flex flex-wrap gap-1.5">
                    {REVIEW_ACTIONS.map((act) => (
                      <button
                        key={act.status}
                        type="button"
                        disabled={reviewMut.isPending}
                        onClick={() =>
                          reviewMut.mutate({
                            id: ev.event_id,
                            status: act.status,
                            notes: notesByEvent[ev.event_id] ?? ev.review_notes,
                          })
                        }
                        className="rounded-lg border border-[#1F3A2D] bg-[#14241D] hover:bg-[#1F7A4A] hover:text-white px-2.5 py-1 text-[11px] font-semibold text-[#C6DCD0] transition-colors"
                      >
                        {act.label}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </SunehriShell>
  )
}
