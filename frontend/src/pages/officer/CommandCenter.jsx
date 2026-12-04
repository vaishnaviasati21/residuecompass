import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { BarChart, Bar, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ArrowRight, CheckCircle2, Flame, Handshake, Layers, Scale, ShieldCheck, Sprout } from 'lucide-react'
import heroBg from '../../assets/hero.png'
import { SunehriShell } from '../../components/layout/SunehriShell.jsx'
import { SatelliteMap } from '../../components/map/SatelliteMap.jsx'
import { ConfidenceBadge, DataSourceBadge, StatusChip } from '../../components/ui/Badges.jsx'
import { ErrorBanner, Skeleton } from '../../components/ui/Feedback.jsx'
import { Card, KpiCard, RadialGauge } from '../../components/ui/Primitives.jsx'
import { api } from '../../lib/api.js'
import { useEnumLabel } from '../../lib/enums.js'
import { formatINR, formatNumber, formatTonnes } from '../../lib/format.js'

export default function CommandCenter() {
  const { t } = useTranslation()
  const enumLabel = useEnumLabel()
  const [district, setDistrict] = useState('')
  const [search, setSearch] = useState('')
  const [selectedFeature, setSelectedFeature] = useState(null)

  const summaryQ = useQuery({ queryKey: ['dashboard-summary'], queryFn: api.dashboardSummary })
  const timelineQ = useQuery({ queryKey: ['harvest-timeline'], queryFn: api.harvestTimeline })
  const geoQ = useQuery({
    queryKey: ['villages-geojson', district],
    queryFn: () => api.villagesGeoJson({ district: district || undefined }),
  })
  const burnSumQ = useQuery({ queryKey: ['burn-summary'], queryFn: () => api.burnSummary() })
  const matchSumQ = useQuery({ queryKey: ['matches-summary'], queryFn: api.matchesSummary })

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

  const activeVillage = selectedFeature || filteredGeo?.features?.[0]?.properties || null
  const activeId = activeVillage?.village_id || null

  const decisionQ = useQuery({
    queryKey: ['dashboard-decision', activeId],
    queryFn: () => api.decision(activeId),
    enabled: Boolean(activeId),
  })

  const tableRows = (filteredGeo?.features || []).slice(0, 4).map((f) => f.properties)
  const burnFreePct = summary ? Math.round(summary.burn_free_share * 1000) / 10 : 0
  const divertedPct =
    summary && summary.tonnes_expected > 0
      ? Math.min(100, Math.round((summary.tonnes_matched / summary.tonnes_expected) * 1000) / 10)
      : 0

  const dec = decisionQ.data

  return (
    <SunehriShell
      searchValue={search}
      onSearchChange={setSearch}
      districtFilter={district}
      onDistrictChange={setDistrict}
      provenanceKey="topbar.provenanceModel"
    >
      {summaryQ.error && <ErrorBanner error={summaryQ.error} onRetry={summaryQ.refetch} />}

      {/* Row 1: 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        <KpiCard
          icon={Sprout}
          tone="green"
          value={summary ? formatTonnes(summary.tonnes_expected) : <Skeleton className="h-7 w-20" />}
          label={t('dashboard.expectedStrawEst')}
          badge={
            <span className="inline-block rounded-full bg-[#163D27] border border-[#22C55E]/30 px-2 py-0.5 text-[10px] font-semibold text-[#4ADE80]">
              {summary
                ? t('dashboard.villagesBadge', { count: formatNumber(summary.villages_monitored) })
                : t('dashboard.pilotBadge')}
            </span>
          }
        />

        <KpiCard
          icon={Flame}
          tone="orange"
          value={summary ? formatNumber(summary.high_risk_count) : <Skeleton className="h-7 w-16" />}
          label={t('dashboard.activeFireVillages')}
          badge={
            <span className="inline-block rounded-full bg-[#3A2510] border border-[#FF8A1F]/35 px-2 py-0.5 text-[10px] font-semibold text-[#FBBF24]">
              {t('dashboard.firmsDnbr', { count: burnSum ? formatNumber(burnSum.total_events) : '—' })}
            </span>
          }
        />

        <KpiCard
          icon={Handshake}
          tone="blue"
          value={summary ? formatTonnes(summary.tonnes_matched) : <Skeleton className="h-7 w-16" />}
          label={t('dashboard.matchedTonnesActive')}
          badge={
            <span className="inline-block rounded-full bg-[#163D27] border border-[#22C55E]/30 px-2 py-0.5 text-[10px] font-semibold text-[#4ADE80]">
              {matchSum ? t('dashboard.confirmedBadge', { count: matchSum.total_matches }) : enumLabel('badges', 'simulated')}
            </span>
          }
        />

        <KpiCard
          icon={ShieldCheck}
          tone="green"
          value={summary ? `${burnFreePct}%` : <Skeleton className="h-7 w-16" />}
          label={t('dashboard.burnFreeShare')}
          footnote={t('dashboard.estimatedNotVerified')}
        />
      </div>

      {/* Row 2: 8-col Map + 4-col Selected Village & Decision Suggestion */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
        <Card
          className="lg:col-span-8"
          title={t('dashboard.overviewMapTitle')}
          right={
            <div className="flex flex-wrap items-center gap-3 text-[11px]">
              <span className="inline-flex items-center gap-1.5 text-[var(--text-secondary)]">
                <span className="h-2 w-2 rounded-full bg-[#38BDF8]" /> {enumLabel('status', 'GROWING')}
              </span>
              <span className="inline-flex items-center gap-1.5 text-[var(--text-secondary)]">
                <span className="h-2 w-2 rounded-full bg-[#F5B301]" /> {enumLabel('status', 'READY_SOON')}
              </span>
              <span className="inline-flex items-center gap-1.5 text-[var(--text-secondary)]">
                <span className="h-2 w-2 rounded-full bg-[#22C55E]" /> {enumLabel('status', 'HARVESTED')}
              </span>
              <Link
                to="/officer/villages"
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-pill)] bg-[#13221B] px-2.5 py-1 text-[11px] text-[var(--text-secondary)] hover:text-white"
              >
                <Layers className="h-3 w-3" aria-hidden="true" />
                <span>{t('map.layers')}</span>
              </Link>
            </div>
          }
        >
          {geoQ.isLoading ? (
            <Skeleton className="h-[340px]" />
          ) : (
            <SatelliteMap
              geojson={filteredGeo}
              onSelectFeature={setSelectedFeature}
              heightClass="h-[340px]"
            />
          )}
        </Card>

        <div className="lg:col-span-4 flex flex-col gap-3.5">
          {/* Selected Village Details */}
          <Card
            title={t('dashboard.selectedVillageTitle')}
            className="flex-1 justify-between"
            right={
              <Link
                to="/officer/villages"
                className="inline-flex items-center gap-1 text-xs font-medium text-[#60A5FA] hover:underline"
              >
                <span>{t('dashboard.viewDetails')}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            }
          >
            {activeVillage ? (
              <>
                <div className="flex items-center gap-3">
                  <img
                    src={heroBg}
                    alt=""
                    className="h-16 w-24 rounded-lg object-cover border border-[var(--border-pill)] shrink-0"
                  />
                  <div className="min-w-0 space-y-1">
                    <div className="text-xs font-bold text-white truncate">
                      {activeVillage.village_id} — {activeVillage.village_name}
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)]">{activeVillage.district}</div>
                    <StatusChip status={activeVillage.harvest_status || 'HARVESTED'} />
                  </div>
                </div>

                <div className="space-y-1.5 text-xs pt-2 border-t border-[var(--border-subtle)]/70">
                  <div className="flex items-center justify-between">
                    <span className="text-[var(--text-muted)]">{t('dashboard.districtLabel')}</span>
                    <span className="font-semibold text-[var(--text-primary)]">{activeVillage.district}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[var(--text-muted)]">{t('dashboard.expectedStrawLabel')}</span>
                    <span className="font-semibold tabular-nums text-[var(--text-primary)]">
                      {activeVillage.expected_straw_tonnes != null
                        ? `${formatNumber(Math.round(activeVillage.expected_straw_tonnes))} ${t('common.tonnesUnit')} ${t('common.estShort')}`
                        : '—'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[var(--text-muted)]">{t('dashboard.confidenceLabel')}</span>
                    {dec?.confidence ? (
                      <ConfidenceBadge tag={dec.confidence.tag} reasons={dec.confidence.reasons} />
                    ) : (
                      <DataSourceBadge source="model" />
                    )}
                  </div>
                </div>
              </>
            ) : (
              <Skeleton className="h-28" />
            )}
          </Card>

          {/* Decision Suggestion */}
          <Card
            title={t('dashboard.decisionSuggestion')}
            right={
              <Link
                to="/officer/decisions"
                className="inline-flex items-center gap-1 rounded-lg bg-[#1F7A4A] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#18623B]"
              >
                <span>{t('dashboard.viewAnalysis')}</span>
                <ArrowRight className="h-3 w-3" />
              </Link>
            }
          >
            {decisionQ.isLoading ? (
              <Skeleton className="h-14" />
            ) : dec ? (
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-sm font-bold text-[#4ADE80]">
                  <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <span>
                    {dec.best_option === 'sell'
                      ? t('dashboard.sellingProfitable')
                      : t('dashboard.recommendedAction', { action: enumLabel('decisionOption', dec.best_option) })}
                  </span>
                </div>
                <div className="text-xs text-[var(--text-secondary)] tabular-nums flex flex-wrap gap-2">
                  <span>
                    {t('dashboard.expectedNet')}{' '}
                    <strong className="text-[var(--accent-amber)]">
                      {formatINR(dec.per_tonne_inr[dec.best_option]?.net)}{t('common.perTonne')}
                    </strong>
                  </span>
                  <span className="text-[var(--text-muted)]">|</span>
                  <span>
                    {t('dashboard.breakEven')}{' '}
                    <strong className="text-[var(--accent-amber)]">
                      {formatINR(dec.break_even_price_per_tonne_inr)}{t('common.perTonne')}
                    </strong>
                  </span>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
                <Scale className="h-4 w-4 text-[var(--accent-amber)]" aria-hidden="true" />
                <span>{summary?.data_provenance_note || t('dashboard.fallbackProvenance')}</span>
              </div>
            )}
          </Card>
        </div>
      </div>

      {/* Row 3: Bottom 3 Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
        <Card className="lg:col-span-4" title={t('dashboard.weeklyHarvestTitle')} hint={t('common.season')}>
          <div className="h-44">
            {timelineQ.isLoading ? (
              <Skeleton className="h-full" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={timelineQ.data || []} barSize={22}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1E372B" vertical={false} />
                  <XAxis dataKey="harvest_week" tick={{ fill: '#88A294', fontSize: 10 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: '#88A294', fontSize: 10 }} axisLine={false} tickLine={false} width={44} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#101C17', borderColor: '#1C3629', borderRadius: 10, fontSize: 12 }}
                  />
                  <Bar dataKey="straw_tonnes_expected" name={t('dashboard.strawChartName')} fill="#22C55E" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>

        <Card
          className="lg:col-span-5"
          title={t('dashboard.priorityVillagesTitle')}
          right={
            <Link
              to="/officer/villages"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#60A5FA] hover:underline"
            >
              <span>{t('dashboard.viewAll', { count: summary ? formatNumber(summary.villages_monitored) : '1,078' })}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          }
        >
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] text-[11px] text-[var(--text-muted)]">
                  <th className="py-2 font-medium">{t('dashboard.colVillage')}</th>
                  <th className="py-2 font-medium">{t('dashboard.colDistrict')}</th>
                  <th className="py-2 font-medium">{t('dashboard.colStatus')}</th>
                  <th className="py-2 font-medium text-right">{t('dashboard.colEstStraw')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]/50">
                {tableRows.map((v) => (
                  <tr key={v.village_id} className="hover:bg-[#14241D]/60">
                    <td className="py-2 font-semibold text-white whitespace-nowrap">{v.village_id}</td>
                    <td className="py-2 text-[var(--text-secondary)] whitespace-nowrap">{v.district}</td>
                    <td className="py-2 whitespace-nowrap">
                      <StatusChip status={v.harvest_status} />
                    </td>
                    <td className="py-2 text-right tabular-nums text-[var(--text-primary)] whitespace-nowrap">
                      {v.expected_straw_tonnes != null
                        ? `${formatNumber(Math.round(v.expected_straw_tonnes))} ${t('common.tonnesUnit')}`
                        : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card className="lg:col-span-3 justify-between" title={t('dashboard.divertedImpactTitle')}>
          <RadialGauge
            value={divertedPct}
            label={t('dashboard.divertedEstLabel')}
            sublabel={t('dashboard.divertedFootnote')}
          />
        </Card>
      </div>
    </SunehriShell>
  )
}
