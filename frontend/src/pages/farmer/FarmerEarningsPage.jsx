import { useQuery } from '@tanstack/react-query'
import { IndianRupee, Truck } from 'lucide-react'
import { SunehriShell } from '../../components/layout/SunehriShell.jsx'
import { StatusChip } from '../../components/ui/Badges.jsx'
import { EmptyState, Skeleton } from '../../components/ui/Feedback.jsx'
import { Card, KpiCard, StageTracker } from '../../components/ui/Primitives.jsx'
import { api } from '../../lib/api.js'
import { useAuth } from '../../lib/auth.jsx'
import { formatDate, formatINR, formatNumber, formatTonnes } from '../../lib/format.js'

export default function FarmerEarningsPage() {
  const { user } = useAuth()
  const matchesQ = useQuery({
    queryKey: ['farmer-earnings-matches', user?.village_id],
    queryFn: () => api.matches({ village_id: user?.village_id, limit: 50 }),
    enabled: Boolean(user?.village_id),
  })

  const matches = matchesQ.data || []
  const totalNet = matches
    .filter((m) => m.status !== 'CANCELLED')
    .reduce((s, m) => s + Number(m.net_to_farmers_inr || 0), 0)
  const totalTonnes = matches
    .filter((m) => m.status !== 'CANCELLED')
    .reduce((s, m) => s + Number(m.tonnes || 0), 0)

  return (
    <SunehriShell title="Pickup & Earnings • ਪਿਕਅੱਪ ਅਤੇ ਕਮਾਈ">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <KpiCard
          icon={IndianRupee}
          tone="green"
          value={`${formatINR(totalNet)} (Est.)`}
          label="Estimated Net Earnings to Farmers"
        />
        <KpiCard
          icon={Truck}
          tone="blue"
          value={formatTonnes(totalTonnes)}
          label="Matched Straw Volume"
          footnote="Sample / Optimizer estimate"
        />
      </div>

      <Card title="Village Pickup Matches" hint="GET /matches">
        {matchesQ.isLoading ? (
          <Skeleton className="h-48" />
        ) : matches.length === 0 ? (
          <EmptyState title="No pickup matches found for your village" />
        ) : (
          <div className="space-y-3">
            {matches.map((m) => (
              <div key={m.match_id} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subcard)] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div>
                    <span className="font-bold text-white">{m.match_id}</span>
                    <span className="text-[var(--text-muted)]"> · {m.buyer_name || m.buyer_id} · {formatDate(m.pickup_date)}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold tabular-nums text-[var(--accent-amber)]">
                      {formatNumber(m.tonnes, 0)} t · {formatINR(m.net_to_farmers_inr)}
                    </span>
                    <StatusChip status={m.status} />
                  </div>
                </div>
                <StageTracker currentStage={m.fulfilment_stage} compact />
              </div>
            ))}
          </div>
        )}
      </Card>
    </SunehriShell>
  )
}
