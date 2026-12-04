import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { CheckCircle2, IndianRupee, Layers, Truck } from 'lucide-react'
import { SunehriShell } from '../../components/layout/SunehriShell.jsx'
import { StatusChip } from '../../components/ui/Badges.jsx'
import { EmptyState, ErrorBanner, Skeleton } from '../../components/ui/Feedback.jsx'
import { Card, KpiCard, RadialGauge } from '../../components/ui/Primitives.jsx'
import { api } from '../../lib/api.js'
import { useAuth } from '../../lib/auth.jsx'
import { useEnumLabel } from '../../lib/enums.js'
import { formatDate, formatINR, formatNumber, formatTonnes } from '../../lib/format.js'

const STAGE_NEXT = {
  assigned: 'baled',
  baled: 'in_transit',
  in_transit: 'delivered',
}

export default function BuyerPortal() {
  const { t } = useTranslation()
  const enumLabel = useEnumLabel()
  const { user } = useAuth()
  const qc = useQueryClient()
  const [selectedMatchId, setSelectedMatchId] = useState(null)
  const [actionErr, setActionErr] = useState(null)

  const matchesQ = useQuery({
    queryKey: ['buyer-matches', user?.buyer_id],
    queryFn: () => api.matches({ buyer_id: user?.buyer_id || undefined, limit: 100 }),
  })
  const capQ = useQuery({ queryKey: ['buyer-capacity'], queryFn: api.buyersCapacity })
  const notifQ = useQuery({ queryKey: ['buyer-notifications'], queryFn: () => api.notifications({ limit: 10 }) })

  const invalidate = () => {
    setActionErr(null)
    qc.invalidateQueries({ queryKey: ['buyer-matches'] })
    qc.invalidateQueries({ queryKey: ['buyer-capacity'] })
  }

  const confirmMut = useMutation({
    mutationFn: (id) => api.confirmMatch(id),
    onSuccess: invalidate,
    onError: (e) => setActionErr(e),
  })
  const stageMut = useMutation({
    mutationFn: ({ id, stage }) => api.updateMatchStage(id, stage),
    onSuccess: invalidate,
    onError: (e) => setActionErr(e),
  })

  const matches = matchesQ.data || []
  const myCap = (capQ.data || []).find((c) => c.buyer_id === user?.buyer_id) || capQ.data?.[0] || null

  const totalTonnes = matches.reduce((s, m) => s + (m.status !== 'CANCELLED' ? Number(m.tonnes || 0) : 0), 0)
  const avgPrice =
    matches.length > 0
      ? Math.round(matches.reduce((s, m) => s + Number(m.offered_price_per_tonne_inr || 0), 0) / matches.length)
      : 0
  const deliveredTonnes = matches
    .filter((m) => m.status === 'COMPLETED' || m.status === 'CONFIRMED')
    .reduce((s, m) => s + Number(m.tonnes || 0), 0)
  const confirmedQueue = matches
    .filter((m) => m.status === 'CONFIRMED')
    .reduce((s, m) => s + Number(m.tonnes || 0), 0)
  const proposedQueue = matches
    .filter((m) => m.status === 'PROPOSED')
    .reduce((s, m) => s + Number(m.tonnes || 0), 0)

  const activeMatch = matches.find((m) => m.match_id === selectedMatchId) || matches[0] || null

  return (
    <SunehriShell provenanceKey="topbar.provenanceOptimizer">
      {(matchesQ.error || actionErr) && (
        <ErrorBanner error={actionErr || matchesQ.error} onRetry={matchesQ.refetch} />
      )}

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        <KpiCard
          icon={Layers}
          tone="green"
          value={formatTonnes(totalTonnes)}
          label={t('buyer.assignedStrawVol')}
          badge={
            <span className="inline-block rounded-full bg-[#163D27] border border-[#22C55E]/30 px-2 py-0.5 text-[10px] font-semibold text-[#4ADE80]">
              {t('buyer.villageMatchesChip', { count: matches.length })}
            </span>
          }
        />

        <KpiCard
          icon={Truck}
          tone="blue"
          value={
            myCap
              ? `${formatNumber(myCap.assigned_tonnes_per_day, 0)} / ${formatNumber(myCap.capacity_tonnes_per_day, 0)} ${t('common.perDay')}`
              : '—'
          }
          label={t('buyer.dailyPlantCap')}
          badge={
            <span className="inline-block rounded-full bg-[#3A2510] border border-[#F5B301]/35 px-2 py-0.5 text-[10px] font-semibold text-[#FBBF24]">
              {myCap ? t('buyer.utilisationChip', { pct: myCap.utilisation_pct }) : '—'}
            </span>
          }
        />

        <KpiCard
          icon={IndianRupee}
          tone="amber"
          value={avgPrice ? `${formatINR(avgPrice)} ${t('common.perTonne')}` : '—'}
          label={t('buyer.avgContractedPrice')}
          badge={
            <span className="inline-block rounded-full bg-[#163D27] border border-[#22C55E]/30 px-2 py-0.5 text-[10px] font-semibold text-[#4ADE80]">
              {t('buyer.activeRateChip')}
            </span>
          }
        />

        <KpiCard
          icon={CheckCircle2}
          tone="green"
          value={formatTonnes(deliveredTonnes)}
          label={t('buyer.deliveredConfirmed')}
          footnote={t('buyer.estDivertedVol')}
        />
      </div>

      {/* Main 12-Col Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
        <Card className="lg:col-span-8 justify-between" title={t('buyer.incomingMatchesTitle')} hint="GET /matches">
          {matchesQ.isLoading ? (
            <Skeleton className="h-64" />
          ) : matches.length === 0 ? (
            <EmptyState title={t('buyer.noAssignedMatches')} />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] text-[11px] text-[var(--text-muted)]">
                    <th className="py-2 font-medium">{t('buyer.colMatchId')}</th>
                    <th className="py-2 font-medium">{t('buyer.colSourceVillage')}</th>
                    <th className="py-2 font-medium">{t('buyer.colTonnes')}</th>
                    <th className="py-2 font-medium">{t('buyer.colPickupDate')}</th>
                    <th className="py-2 font-medium">{t('buyer.colPrice')}</th>
                    <th className="py-2 font-medium">{t('buyer.colStatus')}</th>
                    <th className="py-2 font-medium">{t('buyer.colStage')}</th>
                    <th className="py-2 font-medium text-right">{t('buyer.colActions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]/50">
                  {matches.map((m) => {
                    const isSel = activeMatch?.match_id === m.match_id
                    const nextStage = STAGE_NEXT[m.fulfilment_stage]
                    return (
                      <tr
                        key={m.match_id}
                        onClick={() => setSelectedMatchId(m.match_id)}
                        className={`cursor-pointer transition-colors ${
                          isSel
                            ? 'bg-[#163D27]/55 ring-1 ring-inset ring-[var(--accent-green)]'
                            : 'hover:bg-[#14241D]/60'
                        }`}
                      >
                        <td className="py-2.5 pr-2 font-bold text-white whitespace-nowrap">{m.match_id}</td>
                        <td className="py-2.5 pr-2 text-[var(--text-secondary)] whitespace-nowrap">
                          {m.village_id} ({m.distance_km} {t('common.kmUnit')})
                        </td>
                        <td className="py-2.5 pr-2 tabular-nums text-white whitespace-nowrap">
                          {formatNumber(m.tonnes, 0)} {t('common.tonnesUnit')}
                        </td>
                        <td className="py-2.5 pr-2 tabular-nums text-[var(--text-muted)] whitespace-nowrap">
                          {formatDate(m.pickup_date)}
                        </td>
                        <td className="py-2.5 pr-2 tabular-nums text-white whitespace-nowrap">
                          {formatINR(m.offered_price_per_tonne_inr)}{t('common.perTonne')}
                        </td>
                        <td className="py-2.5 pr-2 whitespace-nowrap">
                          <StatusChip status={m.status} />
                        </td>
                        <td className="py-2.5 pr-2 text-[11px] font-medium text-[var(--text-primary)] whitespace-nowrap">
                          {enumLabel('stage', m.fulfilment_stage)}
                        </td>
                        <td className="py-2.5 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                          {m.status === 'PROPOSED' ? (
                            <button
                              type="button"
                              disabled={confirmMut.isPending}
                              onClick={() => confirmMut.mutate(m.match_id)}
                              className="rounded-md bg-[#1F7A4A] hover:bg-[#18623B] px-2.5 py-1 text-[11px] font-semibold text-white"
                            >
                              {t('buyer.confirmMatchBtn')}
                            </button>
                          ) : m.status === 'CONFIRMED' && nextStage ? (
                            <button
                              type="button"
                              disabled={stageMut.isPending}
                              onClick={() => stageMut.mutate({ id: m.match_id, stage: nextStage })}
                              className="rounded-md border border-[#38BDF8]/40 bg-[#122D3D] hover:bg-[#193F54] px-2.5 py-1 text-[11px] font-semibold text-[#7DD3FC]"
                            >
                              {t('buyer.updateStageBtn')}
                            </button>
                          ) : (
                            <span className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subcard)] px-2.5 py-1 text-[11px] text-[var(--text-muted)]">
                              {m.fulfilment_stage === 'delivered'
                                ? t('buyer.deliveredLabel')
                                : enumLabel('matchStatus', m.status)}
                            </span>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}

          <div className="pt-2 border-t border-[var(--border-subtle)]/70 flex flex-wrap items-center gap-2 text-[11px] text-[var(--text-muted)]">
            <span className="font-semibold text-[var(--text-secondary)]">{t('buyer.fulfilmentControls')}</span>
            <span className="rounded bg-[var(--bg-subcard)] px-2 py-0.5">{enumLabel('stage', 'assigned')}</span>
            <span>&rarr;</span>
            <span className="rounded bg-[var(--bg-subcard)] px-2 py-0.5">{enumLabel('stage', 'baled')}</span>
            <span>&rarr;</span>
            <span className="rounded bg-[var(--bg-subcard)] px-2 py-0.5">{enumLabel('stage', 'in_transit')}</span>
            <span>&rarr;</span>
            <span className="rounded bg-[#163D27] text-[#4ADE80] px-2 py-0.5">{enumLabel('stage', 'delivered')}</span>
          </div>
        </Card>

        <div className="lg:col-span-4 space-y-3.5">
          <Card title={t('buyer.facilityCapTitle')} hint="GET /buyers/capacity">
            {myCap ? (
              <div className="space-y-2 text-center">
                <div className="text-xs font-semibold text-white">
                  {myCap.name} ({myCap.buyer_id})
                </div>
                <RadialGauge value={myCap.utilisation_pct} label={t('buyer.dailyUtilisation')} />
                <div className="text-xs text-[var(--accent-green-bright)] tabular-nums font-semibold">
                  {formatNumber(myCap.assigned_tonnes_per_day, 0)} / {formatNumber(myCap.capacity_tonnes_per_day, 0)} {t('common.perDay')}
                </div>
                <div className="text-[11px] text-[var(--text-secondary)] space-y-0.5 tabular-nums">
                  <div>{t('buyer.confirmedQueue', { val: formatTonnes(confirmedQueue) })}</div>
                  <div>{t('buyer.proposedPending', { val: formatTonnes(proposedQueue) })}</div>
                </div>
              </div>
            ) : (
              <Skeleton className="h-44" />
            )}
          </Card>

          <Card title={t('buyer.dispatchHistoryTitle')} hint="GET /notifications">
            {notifQ.isLoading ? (
              <Skeleton className="h-32" />
            ) : (
              <div className="space-y-2 max-h-52 overflow-y-auto text-xs">
                {(notifQ.data?.items || []).slice(0, 5).map((n) => (
                  <div key={n.notification_id} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subcard)] p-2.5 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <StatusChip status={n.status} />
                      <span className="text-[10px] text-[var(--text-muted)]">{formatDate(n.created_at)}</span>
                    </div>
                    <p className="text-[var(--text-secondary)] leading-snug">{n.body}</p>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </SunehriShell>
  )
}
