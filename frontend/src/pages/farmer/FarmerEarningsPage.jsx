import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { IndianRupee, Truck } from 'lucide-react'
import { SunehriShell } from '../../components/layout/SunehriShell.jsx'
import { StatusChip } from '../../components/ui/Badges.jsx'
import { EmptyState, Skeleton } from '../../components/ui/Feedback.jsx'
import { Card, KpiCard, StageTracker } from '../../components/ui/Primitives.jsx'
import { api } from '../../lib/api.js'
import { useAuth } from '../../lib/auth.jsx'
import { useDate } from '../../context/DateContext.jsx'
import { formatDate, formatINR, formatNumber, formatTonnes } from '../../lib/format.js'

export default function FarmerEarningsPage() {
  const { t } = useTranslation()
  const { user } = useAuth()
  const { selectedDate } = useDate()
  const matchesQ = useQuery({
    queryKey: ['farmer-earnings-matches', user?.village_id, selectedDate],
    queryFn: () => api.matches({ village_id: user?.village_id, limit: 50, as_of: selectedDate }),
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
    <SunehriShell title={t('farmer.earningsTitle')}>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <KpiCard
          icon={IndianRupee}
          tone="green"
          value={`${formatINR(totalNet)} ${t('common.estShort')}`}
          label={t('farmer.estNetEarnings')}
        />
        <KpiCard
          icon={Truck}
          tone="blue"
          value={formatTonnes(totalTonnes)}
          label={t('farmer.matchedStrawVol')}
          footnote={t('farmer.sampleOptimizerNote')}
        />
      </div>

      <Card title={t('farmer.villagePickupsTitle')} hint="GET /matches">
        {matchesQ.isLoading ? (
          <Skeleton className="h-48" />
        ) : matches.length === 0 ? (
          <EmptyState title={t('farmer.noVillageMatches')} />
        ) : (
          <div className="space-y-3">
            {matches.map((m) => (
              <div key={m.match_id} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subcard)] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div>
                    <span className="font-bold text-white">{m.match_id}</span>
                    <span className="text-[var(--text-muted)]">
                      {' '}· {m.buyer_name || m.buyer_id} · {formatDate(m.pickup_date)}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold tabular-nums text-[var(--accent-amber)]">
                      {formatNumber(m.tonnes, 0)} {t('common.tonnesUnit')} · {formatINR(m.net_to_farmers_inr)}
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
