import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { CalendarCheck, CheckCircle2, Factory, HandCoins, Sprout, Truck } from 'lucide-react'
import { SunehriShell } from '../../components/layout/SunehriShell.jsx'
import { ConfidenceBadge, DataSourceBadge, StatusChip } from '../../components/ui/Badges.jsx'
import { EmptyState, ErrorBanner, Skeleton } from '../../components/ui/Feedback.jsx'
import { Card, StageTracker } from '../../components/ui/Primitives.jsx'
import { api } from '../../lib/api.js'
import { useAuth } from '../../lib/auth.jsx'
import { useEnumLabel } from '../../lib/enums.js'
import { formatDate, formatINR, formatNumber, formatTonnes } from '../../lib/format.js'

export default function FarmerHome() {
  const { t } = useTranslation()
  const enumLabel = useEnumLabel()
  const { user } = useAuth()
  const qc = useQueryClient()
  const [err, setErr] = useState(null)

  const villageId = user?.village_id
  const fcQ = useQuery({
    queryKey: ['farmer-forecast', villageId],
    queryFn: () => api.forecast(villageId),
    enabled: Boolean(villageId),
  })
  const decQ = useQuery({
    queryKey: ['farmer-decision', villageId],
    queryFn: () => api.decision(villageId),
    enabled: Boolean(villageId),
  })
  const matchesQ = useQuery({
    queryKey: ['farmer-matches', villageId],
    queryFn: () => api.matches({ village_id: villageId, limit: 20 }),
    enabled: Boolean(villageId),
  })
  const notifQ = useQuery({
    queryKey: ['farmer-notifications', villageId],
    queryFn: () => api.notifications({ limit: 20 }),
    enabled: Boolean(villageId),
  })

  const confirmMut = useMutation({
    mutationFn: (matchId) => api.confirmMatch(matchId),
    onSuccess: () => {
      setErr(null)
      qc.invalidateQueries({ queryKey: ['farmer-matches'] })
      qc.invalidateQueries({ queryKey: ['farmer-notifications'] })
    },
    onError: (e) => setErr(e),
  })

  const fc = fcQ.data
  const dec = decQ.data
  const matches = matchesQ.data || []
  const activeMatch = matches.find((m) => m.status !== 'CANCELLED') || matches[0] || null
  const matchNotifs = (notifQ.data?.items || []).filter(
    (n) => !activeMatch || n.match_id === activeMatch.match_id || n.village_id === villageId
  )
  const paMsg = matchNotifs.find((n) => n.language === 'pa')?.body
  const enMsg = matchNotifs.find((n) => n.language === 'en')?.body

  return (
    <SunehriShell>
      {err && <ErrorBanner error={err} />}

      {!villageId ? (
        <EmptyState title={t('farmer.noVillageLinked')} />
      ) : (
        <>
          {/* Row 1: 3 Top Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            <Card title={t('farmer.harvestStatus')}>
              {fcQ.isLoading ? (
                <Skeleton className="h-20" />
              ) : fc ? (
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <StatusChip status={fc.harvest.status} />
                    <span className="text-xl font-extrabold text-white">{formatDate(fc.harvest.expected_date)}</span>
                  </div>
                  <div className="text-xs text-[var(--text-secondary)]">
                    {t('farmer.expectedWindow', {
                      date: formatDate(fc.harvest.expected_date),
                      start: formatDate(fc.harvest.earliest_date),
                      end: formatDate(fc.harvest.latest_date),
                    })}
                  </div>
                  <ConfidenceBadge tag={fc.confidence.tag} reasons={fc.confidence.reasons} showPrefix />
                </div>
              ) : (
                <EmptyState title={t('farmer.noForecast')} />
              )}
            </Card>

            <Card title={t('farmer.strawEstimate')}>
              {fcQ.isLoading ? (
                <Skeleton className="h-20" />
              ) : fc ? (
                <div className="flex items-center gap-3.5">
                  <div className="h-14 w-14 rounded-full bg-[#3A2510] border border-[#F5B301]/35 flex items-center justify-center text-[var(--accent-amber)] shrink-0">
                    <Sprout className="h-6 w-6" aria-hidden="true" />
                  </div>
                  <div className="space-y-1">
                    <div className="text-2xl font-extrabold tabular-nums text-white">
                      {formatTonnes(fc.straw.expected_tonnes)} {t('common.estShort')}
                    </div>
                    <div className="text-xs text-[var(--text-secondary)] tabular-nums">
                      {t('farmer.rangeTonnes', {
                        low: formatNumber(fc.straw.low_tonnes, 0),
                        high: formatNumber(fc.straw.high_tonnes, 0),
                      })}
                    </div>
                    <DataSourceBadge source={fc.data_source} />
                  </div>
                </div>
              ) : (
                <EmptyState title={t('farmer.noStrawEstimate')} />
              )}
            </Card>

            <Card title={t('farmer.recommendedAction')}>
              {decQ.isLoading ? (
                <Skeleton className="h-20" />
              ) : dec ? (
                <div className="flex items-center gap-3.5">
                  <div className="h-14 w-14 rounded-full bg-[#163D27] border border-[#22C55E]/35 flex items-center justify-center text-[var(--accent-green)] shrink-0">
                    <HandCoins className="h-6 w-6" aria-hidden="true" />
                  </div>
                  <div className="space-y-1">
                    <span className="inline-block rounded-full bg-[#163D27] border border-[#22C55E]/40 px-3 py-0.5 text-sm font-extrabold text-[#4ADE80]">
                      {enumLabel('decisionOption', dec.best_option)}
                    </span>
                    <div className="text-xs text-[var(--text-secondary)] tabular-nums">
                      {t('farmer.netProfitCompare', {
                        best: formatINR(dec.per_tonne_inr[dec.best_option]?.net),
                        keep: formatINR(dec.per_tonne_inr.keep?.net),
                      })}
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)] tabular-nums">
                      {t('farmer.breakEvenNote', { price: formatINR(dec.break_even_price_per_tonne_inr) })}
                    </div>
                  </div>
                </div>
              ) : (
                <EmptyState title={t('farmer.noDecision')} />
              )}
            </Card>
          </div>

          {/* Row 2: Active Pickup Offer + Fulfilment & SMS Preview */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
            <Card
              className="lg:col-span-7 justify-between"
              title={t('farmer.activePickupOffer')}
              hint={activeMatch?.match_id}
              right={<DataSourceBadge source="optimizer" />}
            >
              {matchesQ.isLoading ? (
                <Skeleton className="h-56" />
              ) : !activeMatch ? (
                <EmptyState title={t('farmer.noPickupOffer')} />
              ) : (
                <div className="space-y-3.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subcard)] p-4 text-center space-y-1.5">
                      <Factory className="h-6 w-6 text-[var(--text-secondary)] mx-auto" aria-hidden="true" />
                      <div className="text-xs font-bold text-white">
                        {t('farmer.buyerLabel')} {activeMatch.buyer_name || activeMatch.buyer_id}
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)]">
                        ({enumLabel('buyerType', activeMatch.buyer_type || 'OTHER')} • {activeMatch.distance_km} {t('common.kmUnit')})
                      </div>
                    </div>

                    <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subcard)] p-4 text-center space-y-1.5">
                      <CalendarCheck className="h-6 w-6 text-[var(--text-secondary)] mx-auto" aria-hidden="true" />
                      <div className="text-xs font-bold text-white">{t('farmer.pickupDateLabel')}</div>
                      <div className="text-xs text-[var(--text-secondary)]">{formatDate(activeMatch.pickup_date)}</div>
                    </div>

                    <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subcard)] p-4 text-center space-y-1.5">
                      <Truck className="h-6 w-6 text-[var(--text-secondary)] mx-auto" aria-hidden="true" />
                      <div className="text-xs font-bold text-white">{t('farmer.machineryLabel')}</div>
                      <div className="text-[11px] text-[var(--text-secondary)]">
                        {t('farmer.machineryValue', {
                          baler: activeMatch.baler_id || '—',
                          truck: activeMatch.truck_id || '—',
                        })}
                      </div>
                    </div>

                    <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subcard)] p-4 text-center space-y-1.5">
                      <HandCoins className="h-6 w-6 text-[var(--text-secondary)] mx-auto" aria-hidden="true" />
                      <div className="text-xs text-white">
                        {t('farmer.offeredPriceLabel')}{' '}
                        <strong className="text-[var(--accent-amber)]">
                          {formatINR(activeMatch.offered_price_per_tonne_inr)}{t('common.perTonne')}
                        </strong>
                      </div>
                      <div className="text-xs text-white">
                        {t('farmer.netEarningsLabel')}{' '}
                        <strong className="text-[var(--accent-amber)]">
                          {formatINR(activeMatch.net_to_farmers_inr)} {t('common.estShort')}
                        </strong>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={activeMatch.status !== 'PROPOSED' || confirmMut.isPending}
                    onClick={() => confirmMut.mutate(activeMatch.match_id)}
                    className={`w-full rounded-xl py-3.5 px-4 text-sm font-extrabold flex items-center justify-center gap-2 transition-colors ${
                      activeMatch.status === 'PROPOSED'
                        ? 'bg-[var(--accent-green)] hover:bg-[#16A34A] text-[#07150D]'
                        : 'bg-[#163D27] border border-[#22C55E]/40 text-[#4ADE80] cursor-not-allowed'
                    }`}
                  >
                    <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                    <span>
                      {activeMatch.status === 'PROPOSED'
                        ? confirmMut.isPending
                          ? t('farmer.confirming')
                          : t('farmer.confirmPickup')
                        : t('farmer.confirmedState', { status: enumLabel('matchStatus', activeMatch.status) })}
                    </span>
                  </button>
                </div>
              )}
            </Card>

            <div className="lg:col-span-5 space-y-3.5">
              <Card title={t('farmer.fulfilmentTracker')}>
                {activeMatch ? (
                  <StageTracker currentStage={activeMatch.fulfilment_stage} compact />
                ) : (
                  <EmptyState title={t('farmer.noActiveStage')} />
                )}
              </Card>

              <Card title={t('farmer.smsPreviewTitle')}>
                <div className="space-y-2.5 text-xs">
                  <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subcard)] p-3 leading-relaxed text-[var(--text-primary)]">
                    {paMsg || t('farmer.noPaSms')}
                  </div>
                  <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subcard)] p-3 leading-relaxed text-[var(--text-secondary)]">
                    {enMsg || t('farmer.noEnSms')}
                  </div>
                  <p className="text-[10px] text-[var(--text-muted)] text-center">
                    {t('dashboard.divertedFootnote')}
                  </p>
                </div>
              </Card>
            </div>
          </div>
        </>
      )}
    </SunehriShell>
  )
}
