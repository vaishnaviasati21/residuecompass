import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowRight, CheckCircle2, Truck, XCircle } from 'lucide-react'
import { SunehriShell } from '../../components/layout/SunehriShell.jsx'
import { DataSourceBadge, StatusChip } from '../../components/ui/Badges.jsx'
import { EmptyState, ErrorBanner, Skeleton } from '../../components/ui/Feedback.jsx'
import { api } from '../../lib/api.js'
import { formatDate, formatINR, formatTonnes } from '../../lib/format.js'

const NEXT_STAGE = { assigned: 'baled', baled: 'in_transit', in_transit: 'delivered' }

export default function BuyerPortal() {
  const qc = useQueryClient()
  const [actionErr, setActionErr] = useState(null)

  const matchesQ = useQuery({ queryKey: ['buyer-matches'], queryFn: () => api.matches({ limit: 100 }) })
  const capQ = useQuery({ queryKey: ['buyer-capacity'], queryFn: api.buyersCapacity })
  const notifQ = useQuery({ queryKey: ['buyer-notifs'], queryFn: () => api.notifications({ limit: 20 }) })

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['buyer-matches'] })
    qc.invalidateQueries({ queryKey: ['buyer-capacity'] })
  }

  const confirmMut = useMutation({
    mutationFn: (id) => api.confirmMatch(id),
    onSuccess: () => { setActionErr(null); invalidate() },
    onError: (e) => setActionErr(e),
  })
  const cancelMut = useMutation({
    mutationFn: (id) => api.cancelMatch(id),
    onSuccess: () => { setActionErr(null); invalidate() },
    onError: (e) => setActionErr(e),
  })
  const stageMut = useMutation({
    mutationFn: ({ id, stage }) => api.updateMatchStage(id, stage),
    onSuccess: () => { setActionErr(null); invalidate() },
    onError: (e) => setActionErr(e),
  })

  const matches = matchesQ.data || []
  const cap = capQ.data?.[0]

  return (
    <SunehriShell title="Buyer Supply Portal">
      {(matchesQ.error || actionErr) && <ErrorBanner error={actionErr || matchesQ.error} onRetry={matchesQ.refetch} />}

      {cap && (
        <div className="glass-panel p-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs text-[#8FA699]">Facility Capacity Utilisation</div>
            <div className="text-xl font-extrabold text-[#E6F2EA]">{cap.name}</div>
          </div>
          <div className="flex items-center gap-4 text-sm tabular-nums">
            <span className="text-[#22C55E] font-bold">{cap.matched_tonnes} t matched</span>
            <span className="text-[#F5B301] font-bold">{cap.utilisation_pct}% of {cap.capacity_t_per_day} t/day</span>
            <DataSourceBadge source={cap.data_source} />
          </div>
        </div>
      )}

      <div className="glass-panel p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-[#E6F2EA]">Assigned Village Pickups ({matches.length})</h2>
          <DataSourceBadge source="simulated" />
        </div>

        {matchesQ.isLoading ? (
          <Skeleton className="h-48" />
        ) : matches.length === 0 ? (
          <EmptyState title="No matches assigned to your facility" />
        ) : (
          <div className="space-y-3">
            {matches.map((m) => {
              const next = m.status === 'CONFIRMED' ? NEXT_STAGE[m.fulfilment_stage] : null
              return (
                <div
                  key={m.match_id}
                  className="rounded-xl border border-[#1F3A2D] bg-[#0E1A15] p-4 flex flex-wrap items-center justify-between gap-3 text-xs"
                >
                  <div className="space-y-1">
                    <div className="font-bold text-[#E6F2EA] text-sm">
                      {m.match_id} · Village {m.village_id}
                    </div>
                    <div className="text-[#8FA699]">
                      Pickup {formatDate(m.pickup_date)} · {formatTonnes(m.tonnes)} · {formatINR(m.price_per_tonne_inr)}/t · {m.buyer.distance_km} km
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <StatusChip status={m.status} />
                    <StatusChip status={m.fulfilment_stage} />
                    {m.status === 'PROPOSED' && (
                      <button
                        type="button"
                        onClick={() => confirmMut.mutate(m.match_id)}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#1F7A4A] px-3 py-1.5 font-semibold text-white"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Confirm</span>
                      </button>
                    )}
                    {next && (
                      <button
                        type="button"
                        onClick={() => stageMut.mutate({ id: m.match_id, stage: next })}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#F5B301] px-3 py-1.5 font-bold text-[#0B1411]"
                      >
                        <Truck className="h-3.5 w-3.5" />
                        <span>{next.replace('_', ' ')}</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    )}
                    {(m.status === 'PROPOSED' || m.status === 'CONFIRMED') && (
                      <button
                        type="button"
                        onClick={() => cancelMut.mutate(m.match_id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-1.5 font-semibold text-red-300"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        <span>Cancel</span>
                      </button>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      <div className="glass-panel p-4 space-y-2">
        <h2 className="text-sm font-bold text-[#E6F2EA]">Notification History</h2>
        {(notifQ.data?.items || []).length === 0 ? (
          <EmptyState title="No notifications yet" />
        ) : (
          <div className="space-y-2 text-xs">
            {notifQ.data.items.map((n) => (
              <div key={n.id} className="rounded-lg bg-[#0E1A15] border border-[#1F3A2D] p-3 flex justify-between gap-2">
                <span className="text-[#DCECE2]">{n.body}</span>
                <StatusChip status={n.status} />
              </div>
            ))}
          </div>
        )}
      </div>
    </SunehriShell>
  )
}
