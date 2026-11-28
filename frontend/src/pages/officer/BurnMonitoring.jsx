import { Suspense, lazy, useMemo, useState } from 'react'
import { CheckCircle2, Send, Flag, X, Calendar, EyeOff } from 'lucide-react'
import DarkShell from '../../components/layout/DarkShell.jsx'
import { Card } from '../../components/ui/Card.jsx'
import { StatusChip } from '../../components/ui/StatusChip.jsx'
import { ErrorState, ProgressBar, SampleBadge, Skeleton, Toast } from '../../components/ui/Feedback.jsx'
import NdviTiles from '../../components/charts/NdviTiles.jsx'
import { useBurnEvents } from '../../hooks/useCompassData.js'

const DarkSatelliteMap = lazy(() => import('../../components/map/DarkSatelliteMap.jsx'))

export default function BurnMonitoring() {
  const { data, isLoading, error, refetch } = useBurnEvents()
  const [statusOverrides, setStatusOverrides] = useState({})
  const [selectedId, setSelectedId] = useState('TR-4025')
  const [panelOpen, setPanelOpen] = useState(true)
  const [hideControlled, setHideControlled] = useState(false)
  const [toast, setToast] = useState(null)

  const events = useMemo(() => {
    const raw = data?.items || []
    return raw.map((ev) => ({
      ...ev,
      status: statusOverrides[ev.event_id] || ev.status || (ev.confidence === 'HIGH' ? 'High-Risk' : 'Active'),
      score: ev.score || (ev.confidence === 'HIGH' ? 88 : ev.confidence === 'MEDIUM' ? 64 : 38),
      satellite: ev.satellite || ev.source || 'VIIRS/MODIS',
    }))
  }, [data, statusOverrides])

  const filteredEvents = useMemo(
    () => (hideControlled ? events.filter((e) => e.status !== 'Controlled') : events),
    [events, hideControlled]
  )

  const selected = useMemo(
    () => events.find((e) => e.event_id === selectedId) || events[0] || null,
    [events, selectedId]
  )

  const summary = useMemo(() => {
    const active = events.length
    const highRisk = events.filter((e) => e.status === 'High-Risk' || e.status === 'Flagged').length
    const controlled = events.filter((e) => e.status === 'Controlled').length
    return { active, highRisk, controlled }
  }, [events])

  const applyAction = (newStatus, msg) => {
    if (!selected) return
    setStatusOverrides((prev) => ({ ...prev, [selected.event_id]: newStatus }))
    setToast(`${selected.event_id}: ${msg}`)
    setTimeout(() => setToast(null), 3200)
  }

  const headerRight = (
    <>
      <button
        type="button"
        className="h-8 px-3 rounded-[8px] bg-[#101C17] border border-[#1F3A2D] hover:bg-[#14241D] text-[11.5px] font-semibold text-[#E6F2EA] inline-flex items-center gap-1.5"
      >
        <Calendar size={13} className="text-[#8FA699]" />
        <span>Last 7 Days</span>
      </button>
      <button
        type="button"
        onClick={() => setHideControlled((h) => !h)}
        className={`h-8 px-3 rounded-[8px] border text-[11.5px] font-semibold inline-flex items-center gap-1.5 ${
          hideControlled
            ? 'bg-[#22C55E]/15 border-[#22C55E]/40 text-[#4ADE80]'
            : 'bg-[#101C17] border-[#1F3A2D] text-[#E6F2EA] hover:bg-[#14241D]'
        }`}
      >
        <EyeOff size={13} />
        <span>{hideControlled ? 'Showing Active' : 'Dismissed'}</span>
      </button>
    </>
  )

  if (error) {
    return (
      <DarkShell title="Risk Monitoring" headerRight={headerRight}>
        <ErrorState dark message={error.message} onRetry={refetch} />
      </DarkShell>
    )
  }

  return (
    <DarkShell title="Risk Monitoring" headerRight={headerRight}>
      <div className="space-y-3">
        {/* Map + Right Evidence Overlay */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch">
          <div className={panelOpen ? 'lg:col-span-8 xl:col-span-9' : 'lg:col-span-12'}>
            {isLoading ? (
              <Skeleton dark className="h-[380px] lg:h-[420px] w-full" />
            ) : (
              <Suspense fallback={<Skeleton dark className="h-[380px] lg:h-[420px] w-full" />}>
                <DarkSatelliteMap
                  events={filteredEvents}
                  selectedId={selected?.event_id}
                  onSelectEvent={(ev) => {
                    setSelectedId(ev.event_id)
                    setPanelOpen(true)
                  }}
                  summary={summary}
                />
              </Suspense>
            )}
          </div>

          {panelOpen && selected && (
            <Card dark className="lg:col-span-4 xl:col-span-3 p-3.5 flex flex-col justify-between">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-[14px] font-bold text-[#E6F2EA]">Evidence &amp; Context</h2>
                    <p className="text-[11px] text-[#8FA699] mt-0.5">
                      Detection ID #{selected.event_id}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPanelOpen(false)}
                    aria-label="Close evidence panel"
                    className="text-[#8FA699] hover:text-[#E6F2EA] p-0.5"
                  >
                    <X size={15} />
                  </button>
                </div>

                <NdviTiles eventId={selected.event_id} />

                <div className="p-2.5 rounded-[8px] bg-[#14241D] border border-[#1F3A2D]">
                  <p className="text-[11px] font-semibold text-[#E6F2EA]">Work Vector</p>
                  <p className="text-[11px] text-[#8FA699] mt-0.5 leading-snug">
                    {selected.work_vector ||
                      `${selected.evidence?.fire_points || 4} fire points • ${selected.evidence?.burn_area_ha || 6.2} ha scar detected`}
                  </p>
                </div>

                <div>
                  <ProgressBar
                    label="Confidence"
                    value={selected.score || 85}
                    color="#22C55E"
                    dark
                  />
                </div>
              </div>

              <div className="mt-4 space-y-2">
                <button
                  type="button"
                  onClick={() => applyAction('Controlled', 'Marked Reviewed (Controlled)')}
                  className="w-full h-9 rounded-[8px] bg-[#22C55E] hover:bg-[#16A34A] text-[#07140D] text-[12px] font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
                >
                  <CheckCircle2 size={14} />
                  <span>Mark Reviewed (Controlled)</span>
                </button>
                <button
                  type="button"
                  onClick={() => applyAction('Dispatched', 'Field team dispatched')}
                  className="w-full h-8 rounded-[8px] bg-[#14241D] border border-[#1F3A2D] hover:border-[#2E5743] text-[#E6F2EA] text-[11.5px] font-semibold inline-flex items-center justify-center gap-1.5"
                >
                  <Send size={13} />
                  <span>Dispatched Field Team</span>
                </button>
                <button
                  type="button"
                  onClick={() => applyAction('Flagged', 'Flagged for investigation')}
                  className="w-full h-8 rounded-[8px] bg-[#14241D] border border-[#1F3A2D] hover:border-[#EF4444]/60 text-[#E6F2EA] text-[11.5px] font-semibold inline-flex items-center justify-center gap-1.5"
                >
                  <Flag size={13} />
                  <span>Flag Investigation</span>
                </button>
              </div>
            </Card>
          )}
        </div>

        {/* Bottom Docked Observations Table */}
        <Card dark className="p-3.5">
          <div className="flex items-center justify-between mb-2.5">
            <div className="flex items-center gap-2">
              <h2 className="text-[13.5px] font-bold text-[#E6F2EA]">Satellite Observation Feed</h2>
              {data?.hasMock && <SampleBadge dark />}
            </div>
            <button
              type="button"
              onClick={() => setPanelOpen(true)}
              className="h-7 px-2.5 rounded-[7px] bg-[#14241D] border border-[#1F3A2D] text-[11px] font-semibold text-[#E6F2EA] hover:border-[#2E5743]"
            >
              Work Database
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#1F3A2D] text-[11px] font-semibold text-[#8FA699]">
                  <th className="py-2 pr-3">Date</th>
                  <th className="py-2 px-3">Detection / Source</th>
                  <th className="py-2 px-3">Satellite</th>
                  <th className="py-2 px-3">Score</th>
                  <th className="py-2 pl-3 text-right">Status / Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#182B22] text-[12px]">
                {filteredEvents.slice(0, 8).map((ev) => {
                  const active = selected?.event_id === ev.event_id
                  return (
                    <tr
                      key={ev.event_id}
                      onClick={() => {
                        setSelectedId(ev.event_id)
                        setPanelOpen(true)
                      }}
                      className={`cursor-pointer transition-colors ${
                        active ? 'bg-[#14241D]' : 'hover:bg-[#13211B]'
                      }`}
                    >
                      <td className="py-2 pr-3 tabular-nums text-[#8FA699]">{ev.detected_on}</td>
                      <td className="py-2 px-3 font-semibold text-[#E6F2EA]">
                        Detection ID #{ev.event_id}
                      </td>
                      <td className="py-2 px-3 text-[#8FA699]">{ev.satellite}</td>
                      <td className="py-2 px-3 tabular-nums font-semibold text-[#E6F2EA]">{ev.score}</td>
                      <td className="py-2 pl-3 text-right">
                        <StatusChip status={ev.status} dark />
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      <Toast message={toast} onClose={() => setToast(null)} />
    </DarkShell>
  )
}
