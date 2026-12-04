import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { BarChart, Bar, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis, RadialBarChart, RadialBar } from 'recharts'
import { ArrowRight, Flame, MapPin, Sprout, Truck } from 'lucide-react'
import heroBg from '../../assets/hero.png'
import { SunehriShell } from '../../components/layout/SunehriShell.jsx'
import { SatelliteMap } from '../../components/map/SatelliteMap.jsx'
import { DataSourceBadge } from '../../components/ui/Badges.jsx'
import { ErrorBanner, Skeleton } from '../../components/ui/Feedback.jsx'
import { api } from '../../lib/api.js'
import { formatNumber, formatTonnes } from '../../lib/format.js'

export default function CommandCenter() {
  const [district, setDistrict] = useState('')
  const [search, setSearch] = useState('')

  const summaryQ = useQuery({ queryKey: ['dashboard-summary'], queryFn: api.dashboardSummary })
  const timelineQ = useQuery({ queryKey: ['harvest-timeline'], queryFn: api.harvestTimeline })
  const geoQ = useQuery({
    queryKey: ['villages-geojson', district],
    queryFn: () => api.villagesGeoJson({ district: district || undefined }),
  })
  const burnSumQ = useQuery({ queryKey: ['burn-summary'], queryFn: () => api.burnSummary() })
  const matchSumQ = useQuery({ queryKey: ['matches-summary'], queryFn: api.matchesSummary })
  const capQ = useQuery({ queryKey: ['buyers-capacity'], queryFn: api.buyersCapacity })

  const summary = summaryQ.data
  const burnSum = burnSumQ.data
  const matchSum = matchSumQ.data

  const filteredGeo =
    geoQ.data && search.trim()
      ? {
          ...geoQ.data,
          features: geoQ.data.features.filter(
            (f) =>
              f.properties.village_name.toLowerCase().includes(search.toLowerCase()) ||
              f.properties.village_id.toLowerCase().includes(search.toLowerCase())
          ),
        }
      : geoQ.data

  const burnFreePct = summary ? Math.round(summary.burn_free_share * 1000) / 10 : 0
  const radialData = [{ name: 'Burn-Free', value: burnFreePct, fill: '#22C55E' }]

  return (
    <SunehriShell
      title="Command Center"
      searchValue={search}
      onSearchChange={setSearch}
      districtFilter={district}
      onDistrictChange={setDistrict}
    >
      {summaryQ.error && <ErrorBanner error={summaryQ.error} onRetry={summaryQ.refetch} />}

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="glass-panel p-4 flex items-center gap-4">
          <div className="h-11 w-11 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-[#22C55E]">
            <MapPin className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <div className="text-2xl font-extrabold tabular-nums text-[#E6F2EA]">
              {summary ? formatNumber(summary.villages_monitored) : <Skeleton className="h-7 w-16" />}
            </div>
            <div className="text-xs text-[#8FA699]">Villages Monitored · Pilot</div>
          </div>
        </div>

        <div className="glass-panel p-4 flex items-center gap-4">
          <div className="h-11 w-11 rounded-xl bg-red-500/15 border border-red-500/30 flex items-center justify-center text-[#EF4444]">
            <Flame className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <div className="text-2xl font-extrabold tabular-nums text-[#E6F2EA]">
              {summary ? formatNumber(summary.high_risk_count) : <Skeleton className="h-7 w-16" />}
            </div>
            <div className="text-xs text-[#8FA699]">
              High-Risk Villages ({burnSum ? formatNumber(burnSum.total_events) : '—'} events)
            </div>
          </div>
        </div>

        <div className="glass-panel p-4 flex items-center gap-4">
          <div className="h-11 w-11 rounded-xl bg-sky-500/15 border border-sky-500/30 flex items-center justify-center text-sky-400">
            <Truck className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <div className="text-2xl font-extrabold tabular-nums text-[#E6F2EA]">
              {summary ? formatTonnes(summary.tonnes_matched) : <Skeleton className="h-7 w-20" />}
            </div>
            <div className="text-xs text-[#8FA699] flex items-center gap-1.5">
              <span>{matchSum ? `${matchSum.total_matches} matches` : 'Matched straw'}</span>
              <DataSourceBadge source="simulated" />
            </div>
          </div>
        </div>

        <div className="glass-panel p-4 flex items-center gap-4">
          <div className="h-11 w-11 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-[#F5B301]">
            <Sprout className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <div className="text-2xl font-extrabold tabular-nums text-[#E6F2EA]">
              {summary ? formatTonnes(summary.tonnes_expected) : <Skeleton className="h-7 w-24" />}
            </div>
            <div className="text-xs text-[#8FA699] flex items-center gap-1.5">
              <span>Expected Straw</span>
              <DataSourceBadge source="model" />
            </div>
          </div>
        </div>
      </div>

      {/* Map + Right Highlight/Alert Column */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-8 glass-panel p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-[#E6F2EA]">Village Harvest &amp; Straw Choropleth</h2>
              <p className="text-xs text-[#8FA699]">Esri World Imagery · Click or hover any village polygon</p>
            </div>
            <DataSourceBadge source="satellite" />
          </div>
          {geoQ.isLoading ? (
            <Skeleton className="h-[360px]" />
          ) : (
            <SatelliteMap
              geojson={filteredGeo}
              heightClass="h-[360px]"
              legend={[
                { label: 'Harvested', color: '#22C55E' },
                { label: 'Ready Soon', color: '#F5B301' },
                { label: 'Growing', color: '#38BDF8' },
              ]}
            />
          )}
        </div>

        <div className="lg:col-span-4 space-y-4">
          {/* Highlight card */}
          <div className="glass-panel overflow-hidden">
            <div className="relative h-32">
              <img src={heroBg} alt="Punjab paddy fields" className="h-full w-full object-cover opacity-55" />
              <div className="absolute inset-0 bg-gradient-to-t from-[#101C17] via-[#101C17]/50 to-transparent" />
              <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between">
                <div>
                  <div className="text-[11px] uppercase tracking-wider text-[#C6DCD0] font-semibold">
                    Estimated Pilot Biomass
                  </div>
                  <div className="text-2xl font-extrabold tabular-nums text-white">
                    {summary ? formatTonnes(summary.tonnes_expected) : '—'}
                  </div>
                </div>
                <DataSourceBadge source="model" />
              </div>
            </div>
            <div className="p-4 text-xs text-[#8FA699] space-y-2">
              <p>{summary?.data_provenance_note || 'Satellite-based estimates without Punjab ground-truth labels.'}</p>
              <Link
                to="/provenance"
                className="inline-flex items-center gap-1 text-[#22C55E] font-semibold hover:underline"
              >
                <span>View Data Provenance</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>

          {/* Alert card */}
          <div className="glass-panel p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#E6F2EA] flex items-center gap-2">
                <Flame className="h-4 w-4 text-[#EF4444]" aria-hidden="true" />
                <span>Burn Verification Summary</span>
              </h2>
              <Link to="/officer/burn" className="text-xs font-semibold text-[#F5B301] hover:underline">
                Open Register
              </Link>
            </div>
            {burnSum ? (
              <div className="grid grid-cols-3 gap-2 text-center">
                {['HIGH', 'MEDIUM', 'LOW'].map((tier) => (
                  <div key={tier} className="rounded-xl border border-[#1F3A2D] bg-[#0E1A15] p-2.5">
                    <div className="text-lg font-extrabold tabular-nums text-[#E6F2EA]">
                      {formatNumber(burnSum.by_confidence?.[tier] || 0)}
                    </div>
                    <div className="text-[10px] font-semibold text-[#8FA699]">{tier}</div>
                  </div>
                ))}
              </div>
            ) : (
              <Skeleton className="h-16" />
            )}
          </div>
        </div>
      </div>

      {/* Bottom Row: Harvest Volume Chart, Buyer Capacity List, Radial Gauge */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-5 glass-panel p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#E6F2EA]">Weekly Harvest Straw Volume</h2>
            <DataSourceBadge source="model" />
          </div>
          <div className="h-52">
            {timelineQ.isLoading ? (
              <Skeleton className="h-full" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={timelineQ.data || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1F3A2D" />
                  <XAxis dataKey="harvest_week" tick={{ fill: '#8FA699', fontSize: 10 }} />
                  <YAxis tick={{ fill: '#8FA699', fontSize: 10 }} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#101C17', borderColor: '#1F3A2D', borderRadius: 10, fontSize: 12 }}
                  />
                  <Bar dataKey="straw_tonnes_expected" name="Straw (t)" fill="#22C55E" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="lg:col-span-4 glass-panel p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#E6F2EA]">Buyer Capacity Utilisation</h2>
            <DataSourceBadge source="simulated" />
          </div>
          <div className="space-y-3">
            {(capQ.data || []).map((b) => (
              <div key={b.buyer_id} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#E6F2EA] truncate">{b.name}</span>
                  <span className="tabular-nums text-[#F5B301]">{b.utilisation_pct}%</span>
                </div>
                <div className="h-2 rounded-full bg-[#0B1411] overflow-hidden border border-[#1F3A2D]">
                  <div
                    className="h-full rounded-full bg-[#22C55E]"
                    style={{ width: `${Math.min(100, b.utilisation_pct)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-3 glass-panel p-4 flex flex-col items-center justify-between">
          <div className="w-full flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#E6F2EA]">Burn-Free Share</h2>
            <DataSourceBadge source="satellite" />
          </div>
          <div className="h-40 w-full flex items-center justify-center relative">
            <ResponsiveContainer width="100%" height="100%">
              <RadialBarChart
                cx="50%"
                cy="55%"
                innerRadius="65%"
                outerRadius="95%"
                barSize={14}
                data={radialData}
                startAngle={180}
                endAngle={0}
              >
                <RadialBar background={{ fill: '#1A2E25' }} dataKey="value" cornerRadius={8} />
              </RadialBarChart>
            </ResponsiveContainer>
            <div className="absolute inset-0 flex flex-col items-center justify-center pt-6">
              <span className="text-2xl font-extrabold tabular-nums text-[#22C55E]">{burnFreePct}%</span>
              <span className="text-[11px] text-[#8FA699]">No high/med burn</span>
            </div>
          </div>
        </div>
      </div>
    </SunehriShell>
  )
}
