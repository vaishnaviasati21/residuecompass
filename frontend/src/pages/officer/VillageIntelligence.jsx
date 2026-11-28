import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts'
import { Calendar, Wheat, IndianRupee, Sliders } from 'lucide-react'
import LightShell from '../../components/layout/LightShell.jsx'
import { Card } from '../../components/ui/Card.jsx'
import { ConfidenceTag } from '../../components/ui/StatusChip.jsx'
import { ErrorState, SampleBadge, Skeleton } from '../../components/ui/Feedback.jsx'
import { useDecision, useForecast, useVillages } from '../../hooks/useCompassData.js'
import { formatFullDate, inr, rupees } from '../../lib/format.js'

export default function VillageIntelligence() {
  const [searchParams, setSearchParams] = useSearchParams()
  const { data: vData, isLoading: vLoading, error: vError } = useVillages()
  const villages = vData?.items || []

  const selectedId = searchParams.get('id') || villages[0]?.village_id || 'PB-SNG-0142'
  const { data: forecast, isLoading: fLoading } = useForecast(selectedId)
  const { data: decision, isLoading: dLoading } = useDecision(selectedId)

  const [balingCost, setBalingCost] = useState(450)
  const [distanceKm, setDistanceKm] = useState(36)
  const [dieselPrice, setDieselPrice] = useState(90)
  const [fertValue, setFertValue] = useState(640)

  const sim = useMemo(() => {
    const base = decision?.per_tonne_inr || {
      keep: { gain: 640, cost: 310, net: 330 },
      sell: { gain: 1920, cost: 880, net: 1040 },
      feed: { gain: 1150, cost: 520, net: 630 },
    }
    const effectiveRate = 12 * (dieselPrice / 90)
    const sellCost = Math.round(balingCost + effectiveRate * distanceKm)
    const sellNet = Math.round(base.sell.gain - sellCost)
    const keepNet = Math.round(fertValue - base.keep.cost)
    const feedNet = Math.round(base.feed.net)

    const options = [
      { key: 'keep', label: 'Keep (Mulch)', gain: fertValue, cost: base.keep.cost, net: keepNet },
      { key: 'sell', label: 'Sell to Buyer', gain: base.sell.gain, cost: sellCost, net: sellNet },
      { key: 'feed', label: 'Fodder / Feed', gain: base.feed.gain, cost: base.feed.cost, net: feedNet },
    ]
    const best = options.reduce((a, b) => (b.net > a.net ? b : a), options[0])
    return { options, best, breakEven: sellCost }
  }, [decision, balingCost, distanceKm, dieselPrice, fertValue])

  const topbarRight = (
    <select
      aria-label="Select village"
      value={selectedId}
      onChange={(e) => setSearchParams({ id: e.target.value })}
      className="h-8 px-3 rounded-[8px] bg-white border border-[#E3EAE0] text-[12px] font-semibold text-[#16231C]"
    >
      {villages.map((v) => (
        <option key={v.village_id} value={v.village_id}>
          {v.village_name} ({v.district})
        </option>
      ))}
    </select>
  )

  if (vError) {
    return (
      <LightShell title="Village Intelligence" topbarRight={topbarRight}>
        <ErrorState message={vError.message} />
      </LightShell>
    )
  }

  return (
    <LightShell
      title="Village Intelligence"
      topbarRight={topbarRight}
      footerNote={
        <span className="flex items-center gap-2">
          <SampleBadge /> Client-side what-if economics simulator
        </span>
      }
    >
      {vLoading || fLoading || dLoading ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <Skeleton className="h-44" />
          <Skeleton className="h-44" />
          <Skeleton className="h-44" />
        </div>
      ) : (
        <div className="space-y-4">
          {/* Top Summary Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            <Card className="p-4">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-[#5B6B61] flex items-center gap-1.5">
                  <Calendar size={14} /> Harvest Window
                </span>
                <ConfidenceTag tag={forecast?.confidence?.tag || 'HIGH'} />
              </div>
              <p className="text-[20px] font-bold text-[#16231C] mt-2">
                {formatFullDate(forecast?.harvest?.expected_date)}
              </p>
              <p className="text-[11.5px] text-[#5B6B61] mt-1">
                Range: {formatFullDate(forecast?.harvest?.earliest_date)} –{' '}
                {formatFullDate(forecast?.harvest?.latest_date)}
              </p>
            </Card>

            <Card className="p-4">
              <span className="text-[11px] font-semibold text-[#5B6B61] flex items-center gap-1.5">
                <Wheat size={14} /> Expected Straw Supply
              </span>
              <p className="text-[20px] font-bold text-[#16231C] mt-2 tabular-nums">
                {inr(forecast?.straw?.expected_tonnes)} Tonnes
              </p>
              <p className="text-[11.5px] text-[#5B6B61] mt-1 tabular-nums">
                Area: {inr(forecast?.straw?.paddy_area_ha)} ha ({inr(forecast?.straw?.low_tonnes)}–
                {inr(forecast?.straw?.high_tonnes)} T)
              </p>
            </Card>

            <Card className="p-4 border-[#1F7A4A]/40 bg-[#F0F7F2]">
              <span className="text-[11px] font-semibold text-[#1F7A4A] flex items-center gap-1.5">
                <IndianRupee size={14} /> Live Best Option
              </span>
              <p className="text-[20px] font-extrabold text-[#12301F] mt-2 capitalize">
                {sim.best.label} ({rupees(sim.best.net)}/t net)
              </p>
              <p className="text-[11.5px] text-[#5B6B61] mt-1 tabular-nums">
                Break-even sell price: {rupees(sim.breakEven)}/tonne
              </p>
            </Card>
          </div>

          {/* Chart + What-If Sliders */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
            <Card className="lg:col-span-7 p-4">
              <h2 className="text-[14px] font-bold text-[#16231C] mb-1">
                Keep vs Sell vs Feed (Net ₹ / Tonne)
              </h2>
              <p className="text-[11.5px] text-[#5B6B61] mb-3">
                Updates live as you adjust baling, haul distance, diesel, or soil value.
              </p>
              <div className="h-[240px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={sim.options} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#5B6B61' }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: '#5B6B61' }} axisLine={false} tickLine={false} />
                    <Tooltip
                      contentStyle={{
                        background: '#fff',
                        border: '1px solid #E3EAE0',
                        borderRadius: '8px',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="net" radius={[6, 6, 0, 0]}>
                      {sim.options.map((opt) => (
                        <Cell
                          key={opt.key}
                          fill={opt.key === sim.best.key ? '#1F7A4A' : '#A7C4B0'}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card className="lg:col-span-5 p-4 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-[14px] font-bold text-[#16231C] flex items-center gap-1.5">
                  <Sliders size={15} className="text-[#1F7A4A]" /> What-If Simulator
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setBalingCost(450)
                    setDistanceKm(36)
                    setDieselPrice(90)
                    setFertValue(640)
                  }}
                  className="text-[11px] font-semibold text-[#1F7A4A] hover:underline"
                >
                  Reset
                </button>
              </div>

              <label className="block text-[12px]">
                <div className="flex justify-between font-semibold mb-1">
                  <span>Baling Cost</span>
                  <span className="tabular-nums">{rupees(balingCost)} / t</span>
                </div>
                <input
                  type="range"
                  min={200}
                  max={1500}
                  step={25}
                  value={balingCost}
                  onChange={(e) => setBalingCost(Number(e.target.value))}
                  className="w-full accent-[#1F7A4A]"
                />
              </label>

              <label className="block text-[12px]">
                <div className="flex justify-between font-semibold mb-1">
                  <span>Haul Distance to Buyer</span>
                  <span className="tabular-nums">{distanceKm} km</span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={160}
                  step={1}
                  value={distanceKm}
                  onChange={(e) => setDistanceKm(Number(e.target.value))}
                  className="w-full accent-[#1F7A4A]"
                />
              </label>

              <label className="block text-[12px]">
                <div className="flex justify-between font-semibold mb-1">
                  <span>Diesel Price</span>
                  <span className="tabular-nums">{rupees(dieselPrice)} / L</span>
                </div>
                <input
                  type="range"
                  min={70}
                  max={140}
                  step={1}
                  value={dieselPrice}
                  onChange={(e) => setDieselPrice(Number(e.target.value))}
                  className="w-full accent-[#1F7A4A]"
                />
              </label>

              <label className="block text-[12px]">
                <div className="flex justify-between font-semibold mb-1">
                  <span>Soil Mulch Value</span>
                  <span className="tabular-nums">{rupees(fertValue)} / t</span>
                </div>
                <input
                  type="range"
                  min={300}
                  max={1500}
                  step={20}
                  value={fertValue}
                  onChange={(e) => setFertValue(Number(e.target.value))}
                  className="w-full accent-[#1F7A4A]"
                />
              </label>
            </Card>
          </div>
        </div>
      )}
    </LightShell>
  )
}
