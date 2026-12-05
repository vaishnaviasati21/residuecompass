import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { SunehriShell } from '../../components/layout/SunehriShell.jsx'
import { StatusChip } from '../../components/ui/Badges.jsx'
import { EmptyState, Skeleton } from '../../components/ui/Feedback.jsx'
import { Card, RadialGauge } from '../../components/ui/Primitives.jsx'
import { api } from '../../lib/api.js'
import { useAuth } from '../../lib/auth.jsx'
import { useDate } from '../../context/DateContext.jsx'
import { useEnumLabel } from '../../lib/enums.js'
import { formatDate, formatINR, formatNumber } from '../../lib/format.js'

export function BuyerSchedulePage() {
  const { t } = useTranslation()
  const enumLabel = useEnumLabel()
  const { user } = useAuth()
  const { selectedDate } = useDate()
  const matchesQ = useQuery({
    queryKey: ['buyer-schedule', user?.buyer_id, selectedDate],
    queryFn: () => api.matches({ buyer_id: user?.buyer_id || undefined, limit: 100, as_of: selectedDate }),
  })

  const sorted = [...(matchesQ.data || [])].sort((a, b) => String(a.pickup_date).localeCompare(String(b.pickup_date)))

  return (
    <SunehriShell title={t('buyer.scheduleTitle')} provenanceKey="topbar.provenanceOptimizer">
      <Card title={t('buyer.upcomingPickupsTitle')} hint="GET /matches">
        {matchesQ.isLoading ? (
          <Skeleton className="h-56" />
        ) : sorted.length === 0 ? (
          <EmptyState title={t('buyer.noScheduledPickups')} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] text-[11px] text-[var(--text-muted)]">
                  <th className="py-2 font-medium">{t('buyer.colPickupDate')}</th>
                  <th className="py-2 font-medium">{t('buyer.colMatchId')}</th>
                  <th className="py-2 font-medium">{t('dashboard.colVillage')}</th>
                  <th className="py-2 font-medium">{t('buyer.colTonnes')}</th>
                  <th className="py-2 font-medium">{t('buyer.colPrice')}</th>
                  <th className="py-2 font-medium">{t('buyer.colStatus')}</th>
                  <th className="py-2 font-medium text-right">{t('buyer.colStage')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]/50">
                {sorted.map((m) => (
                  <tr key={m.match_id}>
                    <td className="py-2.5 font-semibold text-white whitespace-nowrap">{formatDate(m.pickup_date)}</td>
                    <td className="py-2.5 text-[var(--text-secondary)] whitespace-nowrap">{m.match_id}</td>
                    <td className="py-2.5 text-[var(--text-secondary)] whitespace-nowrap">{m.village_id}</td>
                    <td className="py-2.5 tabular-nums text-white whitespace-nowrap">
                      {formatNumber(m.tonnes, 0)} {t('common.tonnesUnit')}
                    </td>
                    <td className="py-2.5 tabular-nums text-[var(--text-secondary)] whitespace-nowrap">
                      {formatINR(m.offered_price_per_tonne_inr)}{t('common.perTonne')}
                    </td>
                    <td className="py-2.5 whitespace-nowrap"><StatusChip status={m.status} /></td>
                    <td className="py-2.5 text-right text-[var(--text-primary)] whitespace-nowrap">
                      {enumLabel('stage', m.fulfilment_stage)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </SunehriShell>
  )
}

export function BuyerCapacityPage() {
  const { t } = useTranslation()
  const enumLabel = useEnumLabel()
  const capQ = useQuery({ queryKey: ['buyer-capacity-all'], queryFn: api.buyersCapacity })

  return (
    <SunehriShell title={t('buyer.capacityTitle')} provenanceKey="topbar.provenanceOptimizer">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        {capQ.isLoading ? (
          <Skeleton className="h-52 md:col-span-3" />
        ) : (
          (capQ.data || []).map((b) => (
            <Card key={b.buyer_id} title={b.name} hint={enumLabel('buyerType', b.buyer_type)}>
              <RadialGauge
                value={b.utilisation_pct}
                label={t('buyer.dailyUtilisation')}
                color={b.utilisation_pct >= 80 ? '#F5B301' : '#22C55E'}
                sublabel={`${formatNumber(b.assigned_tonnes_per_day, 0)} / ${formatNumber(b.capacity_tonnes_per_day, 0)} ${t('common.perDay')}`}
              />
            </Card>
          ))
        )}
      </div>
    </SunehriShell>
  )
}
