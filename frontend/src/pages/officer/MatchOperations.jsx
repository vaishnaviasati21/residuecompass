import { Suspense, lazy, useMemo, useState } from 'react'
import { Play, Filter, ClipboardList, Layers, Truck, CheckCircle2 } from 'lucide-react'
import DarkShell from '../../components/layout/DarkShell.jsx'
import { Card } from '../../components/ui/Card.jsx'
import { StatusChip } from '../../components/ui/StatusChip.jsx'
import { ErrorState, ProgressBar, SampleBadge, Skeleton, Stepper, Toast } from '../../components/ui/Feedback.jsx'
import { useBuyers, useMatches, useVillages } from '../../hooks/useCompassData.js'
import { inr } from '../../lib/format.js'

const MatchRoutesMap = lazy(() => import('../../components/map/MatchRoutesMap.jsx'))

export default function MatchOperations() {
  const { data: mData, isLoading: mLoading, error: mError, refetch } = useMatches()
  const { data: vData } = useVillages()
  const { data: bData } = useBuyers()

  const [selectedMatchId, setSelectedMatchId] = useState('M-1001')
  const [dispatchedIds, setDispatchedIds] = useState({})
  const [animating, setAnimating] = useState(false)
  const [toast, setToast] = useState(null)

  const matches = mData?.items || []
  const villages = vData?.items || []
  const buyers = bData?.items || []

  const selectedMatch = useMemo(
    () => matches.find((m) => m.match_id === selectedMatchId) || matches[0] || null,
    [matches, selectedMatchId]
  )

  const featuredLogistics = useMemo(() => matches.slice(0, 2), [matches])

  const pipelineSteps = useMemo(() => {
    const stage = dispatchedIds[selectedMatch?.match_id] ? 'In Transit' : (selectedMatch?.stage || 'In Transit')
    const order = ['Assigned', 'Baled', 'In Transit', 'Delivered']
    const idx = Math.max(0, order.indexOf(stage))
    const icons = [ClipboardList, Layers, Truck, CheckCircle2]
    return order.map((label, i) => ({
      label,
      icon: icons[i],
      state: i < idx ? 'done' : i === idx ? 'active' : 'pending',
    }))
  }, [selectedMatch, dispatchedIds])

  const handleRunMatch = () => {
    setAnimating(true)
    setToast('Running logistics match optimization across active buyers…')
    setTimeout(() => setAnimating(false), 1200)
    setTimeout(() => setToast(null), 3200)
  }

  const handleDispatch = (match) => {
    setDispatchedIds((prev) => ({ ...prev, [match.match_id]: true }))
    setSelectedMatchId(match.match_id)
    setToast(`Dispatched convoy for ${match.buyer?.name} (${inr(match.tonnes)} T)`)
    setTimeout(() => setToast(null), 3200)
  }

  const headerRight = (
    <>
      <button
        type="button"
        className="h-8 px-3 rounded-[8px] bg-[#101C17] border border-[#1F3A2D] hover:bg-[#14241D] text-[11.5px] font-semibold text-[#E6F2EA] inline-flex items-center gap-1.5"
      >
        <Filter size={13} className="text-[#8FA699]" />
        <span>Baler Routes</span>
      </button>
      <button
        type="button"
        onClick={handleRunMatch}
        className="h-8 px-3.5 rounded-[8px] bg-[#22C55E] hover:bg-[#16A34A] text-[#07140D] text-[11.5px] font-bold inline-flex items-center gap-1.5"
      >
        <Play size={12} fill="currentColor" />
        <span>Run Match</span>
      </button>
    </>
  )

  if (mError) {
    return (
      <DarkShell title="Match Operations" headerRight={headerRight}>
        <ErrorState dark message={mError.message} onRetry={refetch} />
      </DarkShell>
    )
  }

  return (
    <DarkShell title="Match Operations" headerRight={headerRight}>
      <div className="space-y-3">
        {/* Map + Right Logistics Support Panel */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch">
          <div className="lg:col-span-8 xl:col-span-9">
            {mLoading ? (
              <Skeleton dark className="h-[360px] lg:h-[385px] w-full" />
            ) : (
              <Suspense fallback={<Skeleton dark className="h-[360px] lg:h-[385px] w-full" />}>
                <MatchRoutesMap
                  matches={matches}
                  villages={villages}
                  buyers={buyers}
                  selectedBuyerId={selectedMatch?.buyer?.id}
                  animating={animating}
                />
              </Suspense>
            )}
          </div>

          <Card dark className="lg:col-span-4 xl:col-span-3 p-3.5 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-[12.5px] font-bold tracking-[0.05em] uppercase text-[#E6F2EA]">
                  Logistics Support
                </h2>
                {mData?.hasMock && <SampleBadge dark />}
              </div>

              <div className="space-y-3">
                {featuredLogistics.map((m, idx) => {
                  const isFirst = idx === 0
                  const dispatched = Boolean(dispatchedIds[m.match_id])
                  const chipStatus = dispatched
                    ? 'Scheduled'
                    : m.status === 'PROPOSED'
                      ? 'Pending'
                      : 'Scheduled'
                  return (
                    <div
                      key={m.match_id}
                      onClick={() => setSelectedMatchId(m.match_id)}
                      className={`p-3 rounded-[10px] border cursor-pointer transition-colors ${
                        selectedMatch?.match_id === m.match_id
                          ? 'bg-[#14241D] border-[#22C55E]/50'
                          : 'bg-[#0D1713] border-[#1F3A2D] hover:border-[#2C5240]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[13px] font-bold text-[#E6F2EA] truncate">
                          {m.buyer?.name}
                        </span>
                        <StatusChip status={chipStatus} dark />
                      </div>
                      <p className="text-[19px] font-extrabold text-[#E6F2EA] tabular-nums mt-1">
                        {inr(m.tonnes)} T
                      </p>
                      <p className="text-[11px] text-[#8FA699] mt-0.5 truncate">
                        {m.note || `${m.buyer?.distance_km} km • Pickup ${m.pickup_date}`}
                      </p>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          handleDispatch(m)
                        }}
                        className={`mt-2.5 w-full h-8 rounded-[8px] text-[12px] font-bold transition-colors ${
                          isFirst
                            ? 'bg-[#F5B301] hover:bg-[#D99A00] text-[#0B1411]'
                            : 'bg-[#101C17] border border-[#1F3A2D] hover:border-[#2E5743] text-[#E6F2EA]'
                        }`}
                      >
                        {isFirst ? (dispatched ? 'Dispatched' : 'Dispatch') : 'Crew Dispatch'}
                      </button>
                    </div>
                  )
                })}
              </div>
            </div>
          </Card>
        </div>

        {/* Bottom 3-Column Row */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
          {/* 1. Buyer Intelligence */}
          <Card dark className="lg:col-span-4 p-3.5">
            <div className="flex items-center justify-between mb-2.5 text-[11.5px] font-bold uppercase tracking-[0.04em] text-[#E6F2EA]">
              <span>Buyer Intelligence</span>
              <span className="text-[#8FA699] font-medium normal-case">Tonnage</span>
            </div>
            <div className="space-y-1.5">
              {matches.slice(0, 3).map((m) => {
                const active = selectedMatch?.match_id === m.match_id
                return (
                  <button
                    key={m.match_id}
                    type="button"
                    onClick={() => setSelectedMatchId(m.match_id)}
                    className={`w-full flex items-center justify-between px-2.5 py-2 rounded-[8px] text-left transition-colors ${
                      active ? 'bg-[#14241D] border border-[#22C55E]/40' : 'hover:bg-[#13211B] border border-transparent'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                          active ? 'bg-[#22C55E]' : 'bg-[#F5B301]'
                        }`}
                      />
                      <div className="min-w-0">
                        <p className="text-[12px] font-semibold text-[#E6F2EA] truncate">{m.buyer?.name}</p>
                        <p className="text-[10px] text-[#8FA699]">{m.buyer?.type}</p>
                      </div>
                    </div>
                    <span className="text-[12.5px] font-bold text-[#E6F2EA] tabular-nums shrink-0">
                      {inr(m.tonnes)} T
                    </span>
                  </button>
                )
              })}
            </div>
          </Card>

          {/* 2. Updates Pipeline Stepper */}
          <Card dark className="lg:col-span-4 p-3.5 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-[12px] font-bold uppercase tracking-[0.04em] text-[#E6F2EA]">
                Updates
              </h2>
              <span className="text-[10.5px] text-[#8FA699]">
                {selectedMatch?.match_id || 'M-1001'}
              </span>
            </div>
            <Stepper steps={pipelineSteps} />
          </Card>

          {/* 3. Buyer Utilization */}
          <Card dark className="lg:col-span-4 p-3.5 flex flex-col justify-between">
            <div>
              <h2 className="text-[12px] font-bold uppercase tracking-[0.04em] text-[#E6F2EA] mb-3">
                Buyer Utilization
              </h2>
              <div className="space-y-3">
                <ProgressBar
                  label="Buyer-pull saturation"
                  value={buyers[0]?.utilization_pct ?? 100}
                  color="#22C55E"
                  dark
                />
                <ProgressBar
                  label="Power utilization"
                  value={buyers[1]?.utilization_pct ?? 86}
                  color="#22C55E"
                  dark
                />
              </div>
            </div>
            <button
              type="button"
              onClick={handleRunMatch}
              className="mt-3 w-full h-8 rounded-[8px] bg-[#14241D] border border-[#1F3A2D] hover:border-[#2E5743] text-[11.5px] font-semibold text-[#E6F2EA]"
            >
              Sync Dispatch
            </button>
          </Card>
        </div>
      </div>

      <Toast message={toast} onClose={() => setToast(null)} />
    </DarkShell>
  )
}
