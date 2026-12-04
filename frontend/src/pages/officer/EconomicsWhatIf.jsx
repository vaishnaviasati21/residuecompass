import { useRef, useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { RotateCcw, Sparkles } from 'lucide-react'
import { SunehriShell } from '../../components/layout/SunehriShell.jsx'
import { ConfidenceBadge, DataSourceBadge } from '../../components/ui/Badges.jsx'
import { EmptyState, ErrorBanner, Skeleton } from '../../components/ui/Feedback.jsx'
import { api } from '../../lib/api.js'
import { formatINR } from '../../lib/format.js'

const BOUNDS = [
  { key: 'fertilizer_value_per_tonne', label: 'Fertilizer Value (₹/t)', min: 0, max: 5000, step: 20 },
  { key: 'baling_cost_per_tonne', label: 'Baling Cost (₹/t)', min: 0, max: 2000, step: 25 },
  { key: 'transport_cost_per_tonne_per_km', label: 'Transport Rate (₹/t/km)', min: 0, max: 100, step: 0.5 },
  { key: 'distance_km', label: 'Distance to Buyer (km)', min: 0, max: 500, step: 1 },
  { key: 'diesel_price_per_litre', label: 'Diesel Price (₹/L)', min: 50, max: 200, step: 1 },
]

export default function EconomicsWhatIf() {
  const [selectedId, setSelectedId] = useState('')
  const [activeTab, setActiveTab] = useState('sell')
  const [overrideSliders, setOverrideSliders] = useState(null)
  const [simResult, setSimResult] = useState(null)
  const debounceRef = useRef(null)

  const villagesQ = useQuery({
    queryKey: ['econ-villages'],
    queryFn: () => api.villages({ limit: 100 }),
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

  const current = simResult || decisionQ.data
  const chartData = current
    ? ['keep', 'sell', 'feed'].map((k) => ({
        option: k.toUpperCase(),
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
    <SunehriShell title="Economic Decision Support & What-If">
      <div className="glass-panel p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <label htmlFor="econ-village" className="text-xs font-semibold text-[#8FA699]">
            Select Village:
          </label>
          <select
            id="econ-village"
            value={villageId}
            onChange={(e) => setSelectedId(e.target.value)}
            className="h-9 rounded-xl border border-[#1F3A2D] bg-[#0E1A15] px-3 text-xs text-[#E6F2EA] focus:border-[#22C55E] focus:outline-none"
          >
            {villages.map((v) => (
              <option key={v.village_id} value={v.village_id}>
                {v.village_name} ({v.district} · {v.village_id})
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={resetSliders}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#1F3A2D] bg-[#0E1A15] px-3 py-1.5 text-xs font-semibold text-[#C6DCD0] hover:text-white"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Reset Baseline</span>
        </button>
      </div>

      {(decisionQ.error || simMutation.error) && (
        <ErrorBanner error={simMutation.error || decisionQ.error} onRetry={decisionQ.refetch} />
      )}

      {decisionQ.isLoading ? (
        <Skeleton className="h-80" />
      ) : !current ? (
        <EmptyState title="No economic decision available for this village" />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Sliders Panel */}
          <div className="lg:col-span-5 glass-panel p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#E6F2EA]">What-If Parameters (Live Engine)</h2>
              {simMutation.isPending && <span className="text-[11px] text-[#F5B301]">Recalculating...</span>}
            </div>

            {sliders &&
              BOUNDS.map((b) => (
                <div key={b.key} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor={`slider-${b.key}`} className="text-[#C6DCD0] font-medium">
                      {b.label}
                    </label>
                    <span className="tabular-nums font-bold text-[#F5B301]">{sliders[b.key]}</span>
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
                  <div className="flex justify-between text-[10px] text-[#637D6F]">
                    <span>{b.min}</span>
                    <span>{b.max}</span>
                  </div>
                </div>
              ))}
          </div>

          {/* Right: Decision Summary + Keep/Sell/Feed Tabs + Chart */}
          <div className="lg:col-span-7 space-y-4">
            <div className="glass-panel p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-[#F5B301]" />
                  <span className="text-sm font-bold text-[#E6F2EA]">
                    Recommended Action:{' '}
                    <span className="uppercase text-[#22C55E]">{current.best_option}</span>
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <ConfidenceBadge tag={current.confidence.tag} reasons={current.confidence.reasons} />
                  <DataSourceBadge source={current.data_source} />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="rounded-xl bg-[#0E1A15] border border-[#1F3A2D] p-3">
                  <div className="text-[11px] text-[#8FA699]">Break-Even Price</div>
                  <div className="text-xl font-extrabold tabular-nums text-[#F5B301] mt-0.5">
                    {formatINR(current.break_even_price_per_tonne_inr)}/t
                  </div>
                </div>
                <div className="rounded-xl bg-[#0E1A15] border border-[#1F3A2D] p-3">
                  <div className="text-[11px] text-[#8FA699]">Recommended Offer Range</div>
                  <div className="text-base font-bold tabular-nums text-[#E6F2EA] mt-1">
                    {formatINR(current.price_range_inr.low)} – {formatINR(current.price_range_inr.high)}
                  </div>
                </div>
                <div className="rounded-xl bg-[#0E1A15] border border-[#1F3A2D] p-3">
                  <div className="text-[11px] text-[#8FA699]">Selected Option Net</div>
                  <div className="text-xl font-extrabold tabular-nums text-[#22C55E] mt-0.5">
                    {formatINR(current.per_tonne_inr[current.best_option]?.net)}/t
                  </div>
                </div>
              </div>

              {/* Keep / Sell / Feed Tabs */}
              <div role="tablist" className="grid grid-cols-3 gap-2 rounded-xl bg-[#0B1411] p-1 border border-[#1F3A2D]">
                {['keep', 'sell', 'feed'].map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    role="tab"
                    aria-selected={activeTab === opt}
                    onClick={() => setActiveTab(opt)}
                    className={`rounded-lg py-2 text-xs font-bold uppercase transition-colors ${
                      activeTab === opt ? 'bg-[#1F7A4A] text-white' : 'text-[#8FA699] hover:text-white'
                    }`}
                  >
                    {opt} ({formatINR(current.per_tonne_inr[opt].net)}/t)
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-3 gap-2 text-xs rounded-xl bg-[#0E1A15] border border-[#1F3A2D] p-3">
                <div>
                  <span className="text-[#8FA699]">Gross Gain: </span>
                  <span className="font-bold tabular-nums text-[#E6F2EA]">
                    {formatINR(current.per_tonne_inr[activeTab].gain)}
                  </span>
                </div>
                <div>
                  <span className="text-[#8FA699]">Cost: </span>
                  <span className="font-bold tabular-nums text-[#FF8A1F]">
                    {formatINR(current.per_tonne_inr[activeTab].cost)}
                  </span>
                </div>
                <div>
                  <span className="text-[#8FA699]">Net Return: </span>
                  <span className="font-bold tabular-nums text-[#22C55E]">
                    {formatINR(current.per_tonne_inr[activeTab].net)}
                  </span>
                </div>
              </div>
            </div>

            <div className="glass-panel p-4 space-y-2">
              <h3 className="text-sm font-bold text-[#E6F2EA]">Per-Tonne Economics Comparison (INR/t)</h3>
              <div className="h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1F3A2D" />
                    <XAxis dataKey="option" tick={{ fill: '#8FA699', fontSize: 11 }} />
                    <YAxis tick={{ fill: '#8FA699', fontSize: 11 }} />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#101C17', borderColor: '#1F3A2D', borderRadius: 10, fontSize: 12 }}
                    />
                    <Bar dataKey="gain" name="Gain (₹/t)" fill="#38BDF8" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="cost" name="Cost (₹/t)" fill="#FF8A1F" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="net" name="Net (₹/t)" fill="#22C55E" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      )}
    </SunehriShell>
  )
}
