import { useState } from 'react'
import { Package, CheckCircle2 } from 'lucide-react'
import LightShell from '../../components/layout/LightShell.jsx'
import { Card, KpiCard } from '../../components/ui/Card.jsx'
import { StatusChip } from '../../components/ui/StatusChip.jsx'
import { ErrorState, SampleBadge, Skeleton, Toast } from '../../components/ui/Feedback.jsx'
import { useMatches } from '../../hooks/useCompassData.js'
import { api } from '../../lib/api.js'
import { formatFullDate, inr, rupees } from '../../lib/format.js'

const NAV = [{ to: '/buyer', label: 'Assigned Supply', icon: Package, end: true }]

export default function BuyerPortal() {
  const { data, isLoading, error, refetch } = useMatches()
  const [confirmedIds, setConfirmedIds] = useState({})
  const [toast, setToast] = useState(null)

  const matches = data?.items || []
  const totalTonnes = matches.reduce((s, m) => s + Number(m.tonnes || 0), 0)

  const confirm = async (m) => {
    await api.confirmMatch(m.match_id)
    setConfirmedIds((p) => ({ ...p, [m.match_id]: true }))
    setToast(`Confirmed receipt schedule for ${m.match_id}`)
    setTimeout(() => setToast(null), 3000)
  }

  return (
    <LightShell title="Buyer Supply Portal" navItems={NAV} footerNote={<SampleBadge />}>
      {error ? (
        <ErrorState message={error.message} onRetry={refetch} />
      ) : isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
            <KpiCard label="Assigned Straw Volume" value={`${inr(totalTonnes)} T`} />
            <KpiCard label="Active Schedules" value={inr(matches.length)} accent="green" />
            <KpiCard
              label="Avg Contract Price"
              value={rupees(
                matches.length
                  ? matches.reduce((s, m) => s + Number(m.price_per_tonne_inr || 0), 0) / matches.length
                  : 0
              )}
            />
          </div>

          <Card className="p-4">
            <h2 className="text-[14px] font-bold text-[#16231C] mb-3">Incoming Pickup Matches</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E3EAE0] text-[11px] font-semibold text-[#5B6B61]">
                    <th className="py-2 pr-3">Match</th>
                    <th className="py-2 px-3">Village</th>
                    <th className="py-2 px-3">Tonnes</th>
                    <th className="py-2 px-3">Pickup Date</th>
                    <th className="py-2 px-3">Price / T</th>
                    <th className="py-2 px-3">Status</th>
                    <th className="py-2 pl-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFF3ED] text-[12.5px]">
                  {matches.map((m) => {
                    const st = confirmedIds[m.match_id] ? 'CONFIRMED' : m.status
                    return (
                      <tr key={m.match_id} className="hover:bg-[#F8FAF7]">
                        <td className="py-2.5 pr-3 font-semibold">{m.match_id}</td>
                        <td className="py-2.5 px-3 text-[#5B6B61]">{m.village_id}</td>
                        <td className="py-2.5 px-3 tabular-nums font-semibold">{inr(m.tonnes)} T</td>
                        <td className="py-2.5 px-3">{formatFullDate(m.pickup_date)}</td>
                        <td className="py-2.5 px-3 tabular-nums">{rupees(m.price_per_tonne_inr)}</td>
                        <td className="py-2.5 px-3">
                          <StatusChip status={st} />
                        </td>
                        <td className="py-2.5 pl-3 text-right">
                          {st === 'PROPOSED' ? (
                            <button
                              type="button"
                              onClick={() => confirm(m)}
                              className="h-7 px-2.5 rounded-[7px] bg-[#1F7A4A] hover:bg-[#18623B] text-white text-[11px] font-semibold inline-flex items-center gap-1"
                            >
                              <CheckCircle2 size={12} /> Confirm
                            </button>
                          ) : (
                            <span className="text-[11px] text-[#5B6B61]">—</span>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}
      <Toast message={toast} onClose={() => setToast(null)} />
    </LightShell>
  )
}
