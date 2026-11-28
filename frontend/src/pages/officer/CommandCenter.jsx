import { Suspense, lazy, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Wheat, CalendarClock, ShieldCheck, AlertTriangle, ArrowUpRight, ChevronDown } from 'lucide-react'
import LightShell from '../../components/layout/LightShell.jsx'
import { Card, KpiCard } from '../../components/ui/Card.jsx'
import { StatusChip } from '../../components/ui/StatusChip.jsx'
import { ErrorState, SampleBadge, Skeleton } from '../../components/ui/Feedback.jsx'
import { useBurnEvents, useVillages } from '../../hooks/useCompassData.js'
import { compactTonnes, inr } from '../../lib/format.js'

const VoronoiChoroplethMap = lazy(() => import('../../components/map/VoronoiChoroplethMap.jsx'))
const HarvestTimelineChart = lazy(() => import('../../components/charts/HarvestTimelineChart.jsx'))

function buildTimelineBuckets(villages) {
  const buckets = [
    { label: 'Oct 15', ready: 0, peak: 0, urgent: false },
    { label: 'Oct 18', ready: 0, peak: 0, urgent: false },
    { label: 'Oct 21', ready: 0, peak: 0, urgent: true },
    { label: 'Oct 24', ready: 0, peak: 0, urgent: true },
    { label: 'Oct 27', ready: 0, peak: 0, urgent: false },
    { label: 'Nov 01', ready: 0, peak: 0, urgent: false },
    { label: 'Nov 04', ready: 0, peak: 0, urgent: false },
  ]
  villages.forEach((v, idx) => {
    const b = buckets[idx % buckets.length]
    const t = Math.round(Number(v.expected_straw_tonnes || 0) / 100)
    if (v.harvest_status === 'HARVESTED') b.ready += t
    else b.peak += t
  })
  return buckets
}

export default function CommandCenter() {
  const navigate = useNavigate()
  const [district, setDistrict] = useState('')
  const [selectedVillageId, setSelectedVillageId] = useState('PB-SNG-0142')
  const [timelineScope, setTimelineScope] = useState('Dashboard')

  const { data: vData, isLoading: vLoading, error: vError, refetch } = useVillages(district)
  const { data: bData } = useBurnEvents()

  const villages = vData?.items || []
  const burns = bData?.items || []
  const hasMock = Boolean(vData?.hasMock || bData?.hasMock)

  const selectedVillage = useMemo(
    () => villages.find((v) => v.village_id === selectedVillageId) || villages[0] || null,
    [villages, selectedVillageId]
  )

  const kpis = useMemo(() => {
    const totalTonnes = villages.reduce((sum, v) => sum + Number(v.expected_straw_tonnes || 0), 0)
    const approaching = villages.filter((v) => v.harvest_status === 'READY_SOON').length
    const highRiskBurns = burns.filter((b) => b.confidence === 'HIGH' && b.status !== 'Controlled').length
    const burnFreePct = villages.length
      ? Math.max(0, 100 - (highRiskBurns / Math.max(villages.length, 1)) * 100).toFixed(1)
      : '94.2'
    return { totalTonnes, approaching, burnFreePct, highRiskBurns }
  }, [villages, burns])

  const timelineData = useMemo(() => buildTimelineBuckets(villages), [villages])

  const priorityVillages = useMemo(() => {
    const rank = { Urgent: 0, Soon: 1, Watch: 2, 'On track': 3 }
    return [...villages]
      .sort((a, b) => (rank[a.priority_label] ?? 9) - (rank[b.priority_label] ?? 9))
      .slice(0, 5)
  }, [villages])

  const topbarRight = (
    <div className="relative">
      <select
        aria-label="Filter by district"
        value={district}
        onChange={(e) => setDistrict(e.target.value)}
        className="appearance-none h-8 pl-3 pr-7 rounded-[8px] bg-white border border-[#E3EAE0] text-[12px] font-semibold text-[#16231C]"
      >
        <option value="">Command Center (All)</option>
        <option value="Sangrur">Sangrur</option>
        <option value="Tarn Taran">Tarn Taran</option>
        <option value="Bathinda">Bathinda</option>
      </select>
      <ChevronDown
        size={13}
        className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[#5B6B61]"
      />
    </div>
  )

  if (vError) {
    return (
      <LightShell title="Officer Command Center" topbarRight={topbarRight}>
        <ErrorState message={vError.message} onRetry={refetch} />
      </LightShell>
    )
  }

  return (
    <LightShell
      title="Officer Command Center"
      topbarRight={topbarRight}
      footerNote={
        hasMock ? (
          <span className="flex items-center gap-2">
            <SampleBadge /> Merged live FastAPI records with Punjab district sample dataset
          </span>
        ) : null
      }
    >
      {/* KPI Row + Strategic Insights Button */}
      <section aria-label="Key metrics" className="flex flex-col xl:flex-row xl:items-center gap-3 mb-3.5">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 flex-1">
          {vLoading ? (
            <>
              <Skeleton className="h-[82px]" />
              <Skeleton className="h-[82px]" />
              <Skeleton className="h-[82px]" />
              <Skeleton className="h-[82px]" />
            </>
          ) : (
            <>
              <KpiCard icon={Wheat} label="Total Crop Residue" value={compactTonnes(kpis.totalTonnes)} />
              <KpiCard icon={CalendarClock} label="Villages Approaching Harvest" value={inr(kpis.approaching)} />
              <KpiCard icon={ShieldCheck} label="Burn-Free Rate" value={`${kpis.burnFreePct}%`} accent="green" />
              <KpiCard
                icon={AlertTriangle}
                label="High-Risk"
                value={`${kpis.highRiskBurns} High-Risk`}
                accent="danger"
              />
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => navigate('/officer/villages')}
          className="h-9 px-3.5 rounded-[8px] bg-white border border-[#E3EAE0] hover:bg-[#EDF4EC] text-[12px] font-semibold text-[#16231C] inline-flex items-center justify-center gap-1.5 shrink-0"
        >
          <span>Strategic Insights</span>
          <ArrowUpRight size={14} />
        </button>
      </section>

      {/* Hero Map Card */}
      <section aria-label="District choropleth map" className="mb-3.5">
        <Suspense fallback={<Skeleton className="h-[360px] lg:h-[400px] w-full" />}>
          <VoronoiChoroplethMap
            villages={villages}
            selectedVillage={selectedVillage}
            onSelectVillage={(v) => setSelectedVillageId(v.village_id)}
            onInspectIntelligence={(vid) => navigate(`/officer/villages?id=${vid}`)}
          />
        </Suspense>
      </section>

      {/* Bottom 2-Column Row: Harvest Timeline & Priority Villages */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
        <Card className="lg:col-span-5 p-4">
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-[14px] font-bold text-[#16231C]">Harvest Timeline</h2>
            <select
              aria-label="Timeline view"
              value={timelineScope}
              onChange={(e) => setTimelineScope(e.target.value)}
              className="h-7 px-2 rounded-[6px] border border-[#E3EAE0] bg-[#F4F7F1] text-[11px] font-semibold text-[#16231C]"
            >
              <option value="Dashboard">Dashboard</option>
              <option value="Weekly">Weekly</option>
            </select>
          </div>
          <Suspense fallback={<Skeleton className="h-[195px] w-full" />}>
            <HarvestTimelineChart data={timelineData} />
          </Suspense>
        </Card>

        <Card className="lg:col-span-7 p-4">
          <div className="flex items-center justify-between mb-2.5">
            <h2 className="text-[14px] font-bold text-[#16231C]">Priority Villages</h2>
            <button
              type="button"
              onClick={() => navigate('/officer/villages')}
              className="text-[12px] font-semibold text-[#1F7A4A] hover:underline"
            >
              View All
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E3EAE0] text-[11px] font-semibold text-[#5B6B61]">
                  <th className="py-2 pr-3">Village</th>
                  <th className="py-2 px-3">Straw Tons</th>
                  <th className="py-2 px-3">Location</th>
                  <th className="py-2 pl-3 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFF3ED] text-[12.5px]">
                {priorityVillages.map((v) => {
                  const statusLabel = v.priority_label || (v.harvest_status === 'READY_SOON' ? 'Soon' : 'On track')
                  return (
                    <tr
                      key={v.village_id}
                      onClick={() => setSelectedVillageId(v.village_id)}
                      className={`cursor-pointer transition-colors ${
                        selectedVillage?.village_id === v.village_id
                          ? 'bg-[#EFF6F0]'
                          : 'hover:bg-[#F8FAF7]'
                      }`}
                    >
                      <td className="py-2.5 pr-3 font-semibold text-[#16231C]">{v.village_name}</td>
                      <td className="py-2.5 px-3 tabular-nums text-[#16231C]">
                        {inr(v.expected_straw_tonnes)} T
                      </td>
                      <td className="py-2.5 px-3 text-[#5B6B61]">{v.district}</td>
                      <td className="py-2.5 pl-3 text-right">
                        <StatusChip status={statusLabel} />
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </Card>
      </section>
    </LightShell>
  )
}
