import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CalendarCheck, CheckCircle2, Factory, HandCoins, Sprout, Truck } from 'lucide-react'
import { SunehriShell } from '../../components/layout/SunehriShell.jsx'
import { ConfidenceBadge, DataSourceBadge, StatusChip } from '../../components/ui/Badges.jsx'
import { EmptyState, ErrorBanner, Skeleton } from '../../components/ui/Feedback.jsx'
import { Card, StageTracker } from '../../components/ui/Primitives.jsx'
import { setLanguage } from '../../i18n/index.js'
import { api } from '../../lib/api.js'
import { useAuth } from '../../lib/auth.jsx'
import { formatDate, formatINR, formatNumber, formatTonnes } from '../../lib/format.js'

const ACTION_PA = {
  sell: 'ਵੇਚੋ • SELL',
  keep: 'ਰੱਖੋ • KEEP',
  feed: 'ਚਾਰਾ • FEED',
}

export default function FarmerHome() {
  const { user } = useAuth()
  const qc = useQueryClient()
  const [err, setErr] = useState(null)

  // Punjabi default on Farmer My Field if user hasn't explicitly picked another language
  useEffect(() => {
    if (!localStorage.getItem('sunehri_lang')) {
      setLanguage('pa')
    }
  }, [])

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
        <EmptyState title="No village linked to your farmer account" />
      ) : (
        <>
          {/* Row 1: 3 Bilingual Top Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            <Card title="Harvest Status • ਵਾਢੀ ਸਥਿਤੀ">
              {fcQ.isLoading ? (
                <Skeleton className="h-20" />
              ) : fc ? (
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <StatusChip status={fc.harvest.status} />
                    <span className="text-xl font-extrabold text-white">{formatDate(fc.harvest.expected_date)}</span>
                  </div>
                  <div className="text-xs text-[var(--text-secondary)]">
                    Expected: {formatDate(fc.harvest.expected_date)} (Window: {formatDate(fc.harvest.earliest_date)} –{' '}
                    {formatDate(fc.harvest.latest_date)})
                  </div>
                  <ConfidenceBadge tag={fc.confidence.tag} reasons={fc.confidence.reasons} prefix="CONFIDENCE: " />
                </div>
              ) : (
                <EmptyState title="No forecast available" />
              )}
            </Card>

            <Card title="Straw Estimate • ਅੰਦਾਜ਼ਨ ਪਰਾਲੀ">
              {fcQ.isLoading ? (
                <Skeleton className="h-20" />
              ) : fc ? (
                <div className="flex items-center gap-3.5">
                  <div className="h-14 w-14 rounded-full bg-[#3A2510] border border-[#F5B301]/35 flex items-center justify-center text-[var(--accent-amber)] shrink-0">
                    <Sprout className="h-6 w-6" aria-hidden="true" />
                  </div>
                  <div className="space-y-1">
                    <div className="text-2xl font-extrabold tabular-nums text-white">
                      {formatTonnes(fc.straw.expected_tonnes)} (Est.)
                    </div>
                    <div className="text-xs text-[var(--text-secondary)] tabular-nums">
                      Range: {formatNumber(fc.straw.low_tonnes, 0)} – {formatNumber(fc.straw.high_tonnes, 0)} t
                    </div>
                    <DataSourceBadge source={fc.data_source} />
                  </div>
                </div>
              ) : (
                <EmptyState title="No straw estimate available" />
              )}
            </Card>

            <Card title="Recommended Action • ਸਿਫ਼ਾਰਸ਼">
              {decQ.isLoading ? (
                <Skeleton className="h-20" />
              ) : dec ? (
                <div className="flex items-center gap-3.5">
                  <div className="h-14 w-14 rounded-full bg-[#163D27] border border-[#22C55E]/35 flex items-center justify-center text-[var(--accent-green)] shrink-0">
                    <HandCoins className="h-6 w-6" aria-hidden="true" />
                  </div>
                  <div className="space-y-1">
                    <span className="inline-block rounded-full bg-[#163D27] border border-[#22C55E]/40 px-3 py-0.5 text-sm font-extrabold text-[#4ADE80]">
                      {ACTION_PA[dec.best_option] || String(dec.best_option).toUpperCase()}
                    </span>
                    <div className="text-xs text-[var(--text-secondary)] tabular-nums">
                      Net profit: <strong className="text-[#4ADE80]">+{formatINR(dec.per_tonne_inr[dec.best_option]?.net)}/t</strong> vs Keep:{' '}
                      <strong className="text-[#4ADE80]">+{formatINR(dec.per_tonne_inr.keep?.net)}/t</strong>
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)] tabular-nums">
                      (Break-even: {formatINR(dec.break_even_price_per_tonne_inr)}/t)
                    </div>
                  </div>
                </div>
              ) : (
                <EmptyState title="No decision available" />
              )}
            </Card>
          </div>

          {/* Row 2: Active Pickup Offer + Fulfilment & SMS Preview */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
            <Card
              className="lg:col-span-7 justify-between"
              title="Active Pickup Offer • ਪਿਕਅੱਪ ਪੇਸ਼ਕਸ਼"
              hint={activeMatch?.match_id}
              right={<DataSourceBadge source="optimizer" />}
            >
              {matchesQ.isLoading ? (
                <Skeleton className="h-56" />
              ) : !activeMatch ? (
                <EmptyState title="No pickup offer assigned yet" />
              ) : (
                <div className="space-y-3.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subcard)] p-4 text-center space-y-1.5">
                      <Factory className="h-6 w-6 text-[var(--text-secondary)] mx-auto" aria-hidden="true" />
                      <div className="text-xs font-bold text-white">
                        Buyer: {activeMatch.buyer_name || activeMatch.buyer_id}
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)]">
                        ({activeMatch.buyer_type || 'Plant'} • {activeMatch.distance_km} km)
                      </div>
                    </div>

                    <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subcard)] p-4 text-center space-y-1.5">
                      <CalendarCheck className="h-6 w-6 text-[var(--text-secondary)] mx-auto" aria-hidden="true" />
                      <div className="text-xs font-bold text-white">Pickup Date:</div>
                      <div className="text-xs text-[var(--text-secondary)]">{formatDate(activeMatch.pickup_date)}</div>
                    </div>

                    <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subcard)] p-4 text-center space-y-1.5">
                      <Truck className="h-6 w-6 text-[var(--text-secondary)] mx-auto" aria-hidden="true" />
                      <div className="text-xs font-bold text-white">Machinery:</div>
                      <div className="text-[11px] text-[var(--text-secondary)]">
                        Baler {activeMatch.baler_id || '—'} • Truck {activeMatch.truck_id || '—'}
                      </div>
                    </div>

                    <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subcard)] p-4 text-center space-y-1.5">
                      <HandCoins className="h-6 w-6 text-[var(--text-secondary)] mx-auto" aria-hidden="true" />
                      <div className="text-xs text-white">
                        Offered Price: <strong className="text-[var(--accent-amber)]">{formatINR(activeMatch.offered_price_per_tonne_inr)}/t</strong>
                      </div>
                      <div className="text-xs text-white">
                        Net Earnings: <strong className="text-[var(--accent-amber)]">{formatINR(activeMatch.net_to_farmers_inr)} (Est.)</strong>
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
                          ? 'Confirming...'
                          : 'ਪਿਕਅੱਪ ਪੱਕਾ ਕਰੋ • Confirm Pickup'
                        : `Confirmed (${activeMatch.status})`}
                    </span>
                  </button>
                </div>
              )}
            </Card>

            <div className="lg:col-span-5 space-y-3.5">
              <Card title="Fulfilment Status Tracker">
                {activeMatch ? (
                  <StageTracker currentStage={activeMatch.fulfilment_stage} compact />
                ) : (
                  <EmptyState title="No active fulfilment stage" />
                )}
              </Card>

              <Card title="SMS / WhatsApp Message Preview • ਸੰਦੇਸ਼ ਪ੍ਰੀਵਿਊ">
                <div className="space-y-2.5 text-xs">
                  <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subcard)] p-3 leading-relaxed text-[var(--text-primary)]">
                    {paMsg ||
                      (activeMatch
                        ? `ਸੁਨੇਹਰੀ: ਖੁਸ਼ਖਬਰੀ! ${activeMatch.buyer_name || activeMatch.buyer_id} ${formatDate(activeMatch.pickup_date)} ਨੂੰ ਤੁਹਾਡੀ ਪਰਾਲੀ ਇਕੱਠੀ ਕਰੇਗਾ। ਤੁਹਾਨੂੰ ${formatINR(activeMatch.offered_price_per_tonne_inr)} ਪ੍ਰਤੀ ਟਨ ਮਿਲਣਗੇ।`
                        : 'ਕੋਈ ਸਰਗਰਮ ਸੁਨੇਹਾ ਨਹੀਂ ਹੈ।')}
                  </div>
                  <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subcard)] p-3 leading-relaxed text-[var(--text-secondary)]">
                    {enMsg ||
                      (activeMatch
                        ? `SUNEHRI: Good news! ${activeMatch.buyer_name || activeMatch.buyer_id} will collect your straw on ${formatDate(activeMatch.pickup_date)}. You will get ${formatINR(activeMatch.offered_price_per_tonne_inr)} per tonne.`
                        : 'No active dispatch notification yet.')}
                  </div>
                  <p className="text-[10px] text-[var(--text-muted)] text-center">
                    Estimated tonnes diverted from burning (not verified air-quality claim)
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
