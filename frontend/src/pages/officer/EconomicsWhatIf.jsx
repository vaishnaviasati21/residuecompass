import { useRef, useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ArrowRight, RotateCcw } from 'lucide-react'
import { SunehriShell } from '../../components/layout/SunehriShell.jsx'
import { ConfidenceBadge, DataSourceBadge } from '../../components/ui/Badges.jsx'
import { EmptyState, ErrorBanner, Skeleton } from '../../components/ui/Feedback.jsx'
import { api } from '../../lib/api.js'
import { useDate } from '../../context/DateContext.jsx'
import { useEnumLabel } from '../../lib/enums.js'
import { formatINR } from '../../lib/format.js'

export default function EconomicsWhatIf() {
  const { t } = useTranslation()
  const enumLabel = useEnumLabel()
  const [selectedId, setSelectedId] = useState('')
  const [overrideSliders, setOverrideSliders] = useState(null)
  const [simResult, setSimResult] = useState(null)
  const debounceRef = useRef(null)
  const { selectedDate } = useDate()

  const BOUNDS = [
    { key: 'fertilizer_value_per_tonne', label: t('decisions.fertilizerValue'), unit: t('common.perTonne'), min: 0, max: 5000, step: 20, prefix: '₹' },
    { key: 'baling_cost_per_tonne', label: t('decisions.balingCost'), unit: t('common.perTonne'), min: 0, max: 2000, step: 25, prefix: '₹' },
    { key: 'distance_km', label: t('decisions.distanceToBuyer'), unit: ` ${t('common.kmUnit')}`, min: 0, max: 500, step: 1, prefix: '' },
    { key: 'transport_cost_per_tonne_per_km', label: t('decisions.transportRate'), unit: `${t('common.perTonne')}/${t('common.kmUnit')}`, min: 0, max: 100, step: 0.5, prefix: '₹' },
    { key: 'diesel_price_per_litre', label: t('decisions.dieselPrice'), unit: '/L', min: 50, max: 200, step: 1, prefix: '₹' },
  ]

  const OPTION_META = [
    { key: 'keep', title: enumLabel('decisionOption', 'keep'), gainLabel: t('decisions.gainLabel'), costLabel: t('decisions.costLabel') },
    { key: 'sell', title: enumLabel('decisionOption', 'sell'), gainLabel: t('decisions.offeredLabel'), costLabel: t('decisions.balingTransportLabel') },
    { key: 'feed', title: enumLabel('decisionOption', 'feed'), gainLabel: t('decisions.priceLabel'), costLabel: t('decisions.handlingLabel') },
  ]

  const villagesQ = useQuery({
    queryKey: ['econ-villages', selectedDate],
    queryFn: () => api.villages({ limit: 100, as_of: selectedDate }),
  })
  const villages = villagesQ.data || []
  const villageId = selectedId || villages[0]?.village_id || ''

  const decisionQ = useQuery({
    queryKey: ['decision', villageId],
    queryFn: () => api.decision(villageId),
    enabled: Boolean(villageId),
  })

  const simMutation = useMutation({
    mutationFn: ({ vid, body }) => api.simulateDecision(vid, body),
    onSuccess: (data) => setSimResult(data),
  })

  const sliders = overrideSliders ?? decisionQ.data?.assumptions ?? null

  const handleSliderChange = (key, val) => {
    const next = { ...(sliders || {}), [key]: val }
    setOverrideSliders(next)
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => {
      if (villageId) simMutation.mutate({ vid: villageId, body: next })
    }, 250)
  }

  const runNow = () => {
    if (villageId && sliders) {
      simMutation.mutate({ vid: villageId, body: sliders })
    }
  }

  const current = simResult || decisionQ.data
  const chartData = current
    ? ['keep', 'sell', 'feed'].map((k) => ({
        option: enumLabel('decisionOption', k),
        gain: current.per_tonne_inr[k].gain,
        cost: current.per_tonne_inr[k].cost,
        net: current.per_tonne_inr[k].net,
      }))
    : []

  const resetSliders = () => {
    setOverrideSliders(null)
    setSimResult(null)
  }

  return (
    <SunehriShell>
      {/* Village selector bar */}
      <div className="glass-panel px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <label htmlFor="econ-village" className="text-xs font-medium text-[var(--text-muted)]">
            {t('villages.selectedVillage')}
          </label>
          <select
            id="econ-village"
            value={villageId}
            onChange={(e) => {
              setSelectedId(e.target.value)
              resetSliders()
            }}
            className="h-8 rounded-lg border border-[var(--border-pill)] bg-[var(--bg-subcard)] px-3 text-xs font-semibold text-white focus:border-[var(--accent-green)] focus:outline-none"
          >
            {villages.map((v) => (
              <option key={v.village_id} value={v.village_id}>
                {v.village_id} — {v.village_name}, {v.district}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          {current && <ConfidenceBadge tag={current.confidence.tag} reasons={current.confidence.reasons} />}
          {current && <DataSourceBadge source={current.data_source} />}
          <button
            type="button"
            onClick={resetSliders}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-pill)] bg-[var(--bg-subcard)] px-3 py-1.5 text-xs font-semibold text-[var(--text-secondary)] hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>{t('decisions.resetBaseline')}</span>
          </button>
        </div>
      </div>

      {(decisionQ.error || simMutation.error) && (
        <ErrorBanner error={simMutation.error || decisionQ.error} onRetry={decisionQ.refetch} />
      )}

      {decisionQ.isLoading ? (
        <Skeleton className="h-80" />
      ) : !current ? (
        <EmptyState title={t('decisions.noDecisionEmpty')} />
      ) : (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
            {/* Left 6 cols: Economic Decision Comparison (Decide) */}
            <div className="lg:col-span-6 glass-panel p-4 flex flex-col justify-between gap-3">
              <div className="flex items-center justify-between">
                <div className="flex items-baseline gap-1.5">
                  <h2 className="text-sm font-bold text-[var(--text-primary)]">{t('decisions.comparisonTitle')}</h2>
                  <span className="text-xs text-[var(--text-muted)]">({t('decisions.decideHint')})</span>
                </div>
                <ArrowRight className="h-4 w-4 text-[var(--text-muted)]" aria-hidden="true" />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {OPTION_META.map((opt) => {
                  const row = current.per_tonne_inr[opt.key]
                  const isBest = current.best_option === opt.key
                  return (
                    <div
                      key={opt.key}
                      style={isBest ? { background: 'var(--bg-best-card)' } : undefined}
                      className={`rounded-xl p-3 text-center flex flex-col justify-between gap-2 border ${
                        isBest
                          ? 'border-[var(--accent-green)]/70 shadow-[0_0_20px_rgba(34,197,94,0.18)]'
                          : 'bg-[var(--bg-subcard)] border-[var(--border-subtle)]'
                      }`}
                    >
                      <div className="space-y-1">
                        {isBest ? (
                          <span className="inline-block rounded-full bg-[var(--accent-green)] px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-[#07150D]">
                            {t('decisions.bestOption')}
                          </span>
                        ) : (
                          <div className="text-[10px] text-[var(--text-muted)]">{t('decisions.perTonneLabel')}</div>
                        )}
                        <div className="text-sm font-bold text-white">{opt.title}</div>
                      </div>

                      <div className="text-[11px] space-y-0.5 text-[var(--text-secondary)] tabular-nums">
                        <div>
                          {opt.gainLabel}: {formatINR(row.gain)}{t('common.perTonne')}
                        </div>
                        <div>
                          {opt.costLabel}: {formatINR(row.cost)}{t('common.perTonne')}
                        </div>
                      </div>

                      <div className="pt-1 border-t border-[var(--border-subtle)]/60 text-sm font-extrabold tabular-nums text-[#15803D]">
                        {t('decisions.netLabel')} {row.net >= 0 ? '+' : ''}
                        {formatINR(row.net)}{t('common.perTonne')}
                      </div>
                    </div>
                  )
                })}
              </div>

              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subcard)] px-3.5 py-2 text-xs text-center text-[var(--text-secondary)] tabular-nums">
                {t('decisions.breakEvenPrice')}{' '}
                <span className="font-bold text-[var(--accent-amber)]">
                  {formatINR(current.break_even_price_per_tonne_inr)}{t('common.perTonne')}
                </span>
                {' | '}{t('decisions.recommendedBand')}{' '}
                <span className="font-bold text-[var(--accent-amber)]">
                  {formatINR(current.price_range_inr.low)} – {formatINR(current.price_range_inr.high)}{t('common.perTonne')}
                </span>{' '}
                <span className="text-[var(--text-muted)]">{t('decisions.assumptionNote')}</span>
              </div>
            </div>

            {/* Right 6 cols: What-If Economic Simulator */}
            <div className="lg:col-span-6 glass-panel p-4 flex flex-col justify-between gap-3">
              <div className="flex items-center justify-between">
                <div className="flex items-baseline gap-1.5">
                  <h2 className="text-sm font-bold text-[var(--text-primary)]">{t('decisions.simulatorTitle')}</h2>
                  <span className="text-xs text-[var(--text-muted)]">(POST /decisions/simulate)</span>
                </div>
                <ArrowRight className="h-4 w-4 text-[var(--text-muted)]" aria-hidden="true" />
              </div>

              {sliders && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-3">
                  {BOUNDS.map((b) => (
                    <div key={b.key} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <label htmlFor={`slider-${b.key}`} className="text-[var(--text-secondary)]">
                          {b.label}:{' '}
                          <span className="font-bold tabular-nums text-white">
                            {b.prefix}
                            {sliders[b.key]}
                            {b.unit}
                          </span>
                        </label>
                      </div>
                      <input
                        id={`slider-${b.key}`}
                        type="range"
                        min={b.min}
                        max={b.max}
                        step={b.step}
                        value={sliders[b.key] ?? b.min}
                        onChange={(e) => handleSliderChange(b.key, Number(e.target.value))}
                        className="w-full accent-[#22C55E]"
                      />
                      <div className="flex justify-between text-[10px] text-[#637D6F] tabular-nums">
                        <span>{b.min}</span>
                        <span>{b.max}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={runNow}
                  disabled={simMutation.isPending}
                  className="rounded-lg bg-[#22C55E] hover:bg-[#16A34A] px-4 py-2 text-xs font-extrabold text-[#07150D] transition-colors disabled:opacity-60"
                >
                  {simMutation.isPending ? t('decisions.recalculating') : t('decisions.recalculate')}
                </button>

                <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subcard)] px-3 py-2 text-xs tabular-nums">
                  {t('decisions.simulatedBest')}{' '}
                  <span className="font-extrabold uppercase text-[#15803D]">
                    {enumLabel('decisionOption', current.best_option)} (
                    {current.per_tonne_inr[current.best_option]?.net >= 0 ? '+' : ''}
                    {formatINR(current.per_tonne_inr[current.best_option]?.net)}{t('common.perTonne')}{' '}
                    {t('decisions.netSuffix')})
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Per-tonne comparison chart */}
          <div className="glass-panel p-4 space-y-2">
            <h3 className="text-sm font-bold text-[var(--text-primary)]">{t('decisions.chartTitle')}</h3>
            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1E372B" vertical={false} />
                  <XAxis dataKey="option" tick={{ fill: '#88A294', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: '#88A294', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#101C17', borderColor: '#1C3629', borderRadius: 10, fontSize: 12 }}
                  />
                  <Bar dataKey="gain" name={t('decisions.chartGain')} fill="#38BDF8" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="cost" name={t('decisions.chartCost')} fill="#FF8A1F" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="net" name={t('decisions.chartNet')} fill="#22C55E" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </>
      )}
    </SunehriShell>
  )
}
