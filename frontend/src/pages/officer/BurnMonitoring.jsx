import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { AlertTriangle, Calendar, ChevronLeft, ChevronRight, Clock, Flame, Layers, Users } from 'lucide-react'
import { SunehriShell } from '../../components/layout/SunehriShell.jsx'
import { SatelliteMap } from '../../components/map/SatelliteMap.jsx'
import { ConfidenceBadge, StatusChip } from '../../components/ui/Badges.jsx'
import { EmptyState, ErrorBanner, Skeleton } from '../../components/ui/Feedback.jsx'
import { Card, KpiCard } from '../../components/ui/Primitives.jsx'
import { api } from '../../lib/api.js'
import { useEnumLabel } from '../../lib/enums.js'
import { formatDate, formatNumber } from '../../lib/format.js'

const REVIEW_CHIPS = [
  { status: 'reviewed_controlled', activeCls: 'bg-[#163D27] border-[#22C55E] text-[#4ADE80]' },
  { status: 'field_team_dispatched', activeCls: 'bg-[#3A2510] border-[#F5B301] text-[#FCD34D]' },
  { status: 'flagged', activeCls: 'bg-[#3A1616] border-[#EF4444] text-[#FCA5A5]' },
  { status: 'false_positive', activeCls: 'bg-[#1E293B] border-[#64748B] text-[#CBD5E1]' },
]

const PAGE_SIZE = 20

export default function BurnMonitoring() {
  const { t } = useTranslation()
  const enumLabel = useEnumLabel()
  const qc = useQueryClient()
  const [confidence, setConfidence] = useState('')
  const [reviewFilter, setReviewFilter] = useState('')
  const [district, setDistrict] = useState('')
  const [page, setPage] = useState(0)
  const [selectedEventId, setSelectedEventId] = useState(null)
  const [selectedReviewStatus, setSelectedReviewStatus] = useState('field_team_dispatched')
  const [notes, setNotes] = useState('')
  const [actionErr, setActionErr] = useState(null)

  const summaryQ = useQuery({ queryKey: ['burn-summary'], queryFn: () => api.burnSummary() })
  const geoQ = useQuery({
    queryKey: ['burn-villages-geo', district],
    queryFn: () => api.villagesGeoJson({ district: district || undefined }),
  })
  const eventsQ = useQuery({
    queryKey: ['burn-events', confidence, reviewFilter, page],
    queryFn: () =>
      api.burnEvents({
        confidence: confidence || undefined,
        review_status: reviewFilter || undefined,
        limit: PAGE_SIZE,
        offset: page * PAGE_SIZE,
      }),
  })

  const reviewMut = useMutation({
    mutationFn: ({ id, status, review_notes }) => api.reviewBurnEvent(id, status, review_notes),
    onSuccess: () => {
      setActionErr(null)
      setNotes('')
      qc.invalidateQueries({ queryKey: ['burn-events'] })
      qc.invalidateQueries({ queryKey: ['burn-summary'] })
    },
    onError: (e) => setActionErr(e),
  })

  const rawEvents = eventsQ.data || []
  const events = district
    ? rawEvents.filter((ev) =>
        district === 'Sangrur'
          ? String(ev.village_id).startsWith('PB-SNG')
          : String(ev.village_id).startsWith('PB-TTN')
      )
    : rawEvents

  const activeEvent = events.find((e) => e.event_id === selectedEventId) || events[0] || null
  const sum = summaryQ.data

  const points = events
    .filter((ev) => Array.isArray(ev.location?.coordinates))
    .map((ev) => {
      const isSelected = activeEvent?.event_id === ev.event_id
      const firePts = Number(ev.evidence?.fire_points || 1)
      return {
        lon: ev.location.coordinates[0],
        lat: ev.location.coordinates[1],
        color: isSelected
          ? '#38BDF8'
          : ev.confidence === 'HIGH'
            ? '#EF4444'
            : ev.confidence === 'MEDIUM'
              ? '#FF8A1F'
              : '#F5B301',
        radius: Math.min(14, Math.max(5, 4 + firePts * 1.4)),
        label: ev.village_id,
      }
    })

  return (
    <SunehriShell
      provenanceKey="topbar.provenanceBurns"
      districtFilter={district}
      onDistrictChange={(v) => {
        setDistrict(v)
        setPage(0)
      }}
      confidenceFilter={confidence}
      onConfidenceChange={(v) => {
        setConfidence(v)
        setPage(0)
      }}
    >
      {(eventsQ.error || actionErr) && (
        <ErrorBanner error={actionErr || eventsQ.error} onRetry={eventsQ.refetch} />
      )}

      {/* Top KPI Strip + Filter Card */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
        <KpiCard
          icon={Calendar}
          tone="green"
          value={sum ? formatNumber(sum.total_events) : <Skeleton className="h-6 w-14" />}
          label={t('burn.totalEvents')}
        />
        <KpiCard
          icon={AlertTriangle}
          tone="amber"
          value={sum ? formatNumber(sum.by_confidence?.HIGH || 0) : <Skeleton className="h-6 w-12" />}
          label={t('burn.highConfidence')}
        />
        <KpiCard
          icon={Flame}
          tone="orange"
          value={sum ? formatNumber(sum.by_confidence?.MEDIUM || 0) : <Skeleton className="h-6 w-12" />}
          label={t('burn.mediumConfidence')}
        />
        <KpiCard
          icon={Clock}
          tone="blue"
          value={sum ? formatNumber(sum.by_review_status?.pending || 0) : <Skeleton className="h-6 w-12" />}
          label={t('burn.pendingReview')}
        />
        <KpiCard
          icon={Users}
          tone="green"
          value={sum ? formatNumber(sum.by_review_status?.field_team_dispatched || 0) : <Skeleton className="h-6 w-12" />}
          label={t('burn.teamDispatched')}
        />

        <div className="glass-panel p-3 flex flex-col justify-center gap-1.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="burn-conf-select" className="text-[var(--text-muted)]">{t('burn.confidenceLabel')}</label>
            <select
              id="burn-conf-select"
              value={confidence}
              onChange={(e) => {
                setConfidence(e.target.value)
                setPage(0)
              }}
              className="bg-transparent text-right font-semibold text-[var(--accent-amber)] focus:outline-none"
            >
              <option value="" className="bg-[#101C17]">{t('common.all')}</option>
              <option value="HIGH" className="bg-[#101C17]">{enumLabel('confidence', 'HIGH')}</option>
              <option value="MEDIUM" className="bg-[#101C17]">{enumLabel('confidence', 'MEDIUM')}</option>
              <option value="LOW" className="bg-[#101C17]">{enumLabel('confidence', 'LOW')}</option>
            </select>
          </div>
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="burn-rev-select" className="text-[var(--text-muted)]">{t('burn.reviewLabel')}</label>
            <select
              id="burn-rev-select"
              value={reviewFilter}
              onChange={(e) => {
                setReviewFilter(e.target.value)
                setPage(0)
              }}
              className="bg-transparent text-right font-semibold text-[var(--accent-amber)] focus:outline-none max-w-[120px]"
            >
              <option value="" className="bg-[#101C17]">{t('common.all')}</option>
              <option value="pending" className="bg-[#101C17]">{enumLabel('reviewStatus', 'pending')}</option>
              <option value="field_team_dispatched" className="bg-[#101C17]">{enumLabel('reviewStatus', 'field_team_dispatched')}</option>
              <option value="reviewed_controlled" className="bg-[#101C17]">{enumLabel('reviewStatus', 'reviewed_controlled')}</option>
              <option value="flagged" className="bg-[#101C17]">{enumLabel('reviewStatus', 'flagged')}</option>
              <option value="false_positive" className="bg-[#101C17]">{enumLabel('reviewStatus', 'false_positive')}</option>
            </select>
          </div>
        </div>
      </div>

      {/* Main 12-Col Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
        {/* Left 8 Cols: Map + Observation Feed */}
        <div className="lg:col-span-8 space-y-3.5">
          <Card
            title={t('burn.mapTitle')}
            right={
              <Link
                to="/officer/villages"
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-pill)] bg-[var(--bg-subcard)] px-2.5 py-1 text-[11px] text-[var(--text-secondary)] hover:text-white"
              >
                <Layers className="h-3 w-3" aria-hidden="true" />
                <span>{t('map.layers')}</span>
              </Link>
            }
          >
            <SatelliteMap geojson={geoQ.data} points={points} heightClass="h-[340px]" />
            <div className="flex flex-wrap items-center gap-4 text-[11px] text-[var(--text-secondary)]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[var(--accent-red)]" /> {t('burn.legendHotspot')}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[var(--accent-orange)]" /> {t('burn.legendScar')}
              </span>
              {activeEvent && (
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-[var(--accent-blue)]" /> {t('burn.legendSelected')}{' '}
                  <strong className="text-[var(--accent-blue)]">{activeEvent.event_id}</strong>
                </span>
              )}
            </div>
          </Card>

          <Card title={t('burn.feedTitle')} hint="GET /burn-events">
            {eventsQ.isLoading ? (
              <Skeleton className="h-48" />
            ) : events.length === 0 ? (
              <EmptyState title={t('burn.noEventsEmpty')} />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[var(--border-subtle)] text-[11px] text-[var(--text-muted)]">
                      <th className="py-2 font-medium">{t('burn.colEventId')}</th>
                      <th className="py-2 font-medium">{t('burn.colVillage')}</th>
                      <th className="py-2 font-medium">{t('burn.colDetectedDate')}</th>
                      <th className="py-2 font-medium">{t('burn.colConfidence')}</th>
                      <th className="py-2 font-medium">{t('burn.colEvidence')}</th>
                      <th className="py-2 font-medium text-right">{t('burn.colReviewStatus')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]/50">
                    {events.map((ev) => {
                      const isSel = activeEvent?.event_id === ev.event_id
                      return (
                        <tr
                          key={ev.event_id}
                          onClick={() => {
                            setSelectedEventId(ev.event_id)
                            setSelectedReviewStatus(ev.review_status === 'pending' ? 'field_team_dispatched' : ev.review_status)
                          }}
                          className={`cursor-pointer transition-colors ${
                            isSel
                              ? 'bg-[#163D27]/60 ring-1 ring-inset ring-[var(--accent-green)]'
                              : 'hover:bg-[#14241D]/60'
                          }`}
                        >
                          <td className="py-2 font-semibold text-white whitespace-nowrap">{ev.event_id}</td>
                          <td className="py-2 text-[var(--text-secondary)] whitespace-nowrap">{ev.village_id}</td>
                          <td className="py-2 tabular-nums text-[var(--text-muted)] whitespace-nowrap">
                            {formatDate(ev.detected_at)}
                          </td>
                          <td className="py-2 whitespace-nowrap">
                            <StatusChip status={ev.confidence} />
                          </td>
                          <td className="py-2 tabular-nums text-[var(--text-secondary)] whitespace-nowrap">
                            {t('burn.evidencePtsHa', {
                              pts: ev.evidence?.fire_points ?? 0,
                              ha: ev.evidence?.burn_area_ha ?? 0,
                            })}
                          </td>
                          <td className="py-2 text-right whitespace-nowrap">
                            <StatusChip status={ev.review_status} />
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}

            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                disabled={page === 0}
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subcard)] px-3 py-1.5 text-xs font-semibold disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                <span>{t('common.previous')}</span>
              </button>
              <span className="text-xs text-[var(--text-muted)] tabular-nums">{t('common.page', { page: page + 1 })}</span>
              <button
                type="button"
                disabled={rawEvents.length < PAGE_SIZE}
                onClick={() => setPage((p) => p + 1)}
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subcard)] px-3 py-1.5 text-xs font-semibold disabled:opacity-40"
              >
                <span>{t('common.next')}</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </Card>
        </div>

        {/* Right 4 Cols: Evidence & Officer Review Panel */}
        <Card className="lg:col-span-4 justify-between" title={t('burn.reviewPanelTitle')}>
          {!activeEvent ? (
            <EmptyState title={t('burn.selectEventEmpty')} />
          ) : (
            <div className="space-y-4">
              <div>
                <div className="text-xs text-[var(--text-muted)]">
                  {t('burn.forEvent')} <strong className="text-white">{activeEvent.event_id}</strong> — {activeEvent.village_id}
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <ConfidenceBadge tag={activeEvent.confidence} showPrefix />
                  <span className="text-[11px] text-[var(--text-muted)]">
                    {t('burn.sourceLabel')} {activeEvent.data_source || t('burn.defaultSource')}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subcard)] p-2.5">
                  <div className="text-[10px] text-[var(--text-muted)]">{t('burn.firmsFirePoints')}</div>
                  <div className="text-xl font-extrabold tabular-nums text-white mt-1">
                    {activeEvent.evidence?.fire_points ?? 0}
                  </div>
                </div>
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subcard)] p-2.5">
                  <div className="text-[10px] text-[var(--text-muted)]">{t('burn.burnScarDetected')}</div>
                  <div className="text-xl font-extrabold text-white mt-1">
                    {activeEvent.evidence?.burn_scar_detected ? t('burn.yes') : t('burn.no')}
                  </div>
                </div>
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subcard)] p-2.5">
                  <div className="text-[10px] text-[var(--text-muted)]">{t('burn.burnArea')}</div>
                  <div className="text-lg font-extrabold tabular-nums text-white mt-1">
                    {activeEvent.evidence?.burn_area_ha ?? 0} {t('common.haUnit')}
                  </div>
                  <div className="text-[9px] text-[var(--text-muted)]">{t('burn.approxExtent')}</div>
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-semibold text-[var(--text-primary)]">{t('burn.officerReviewAction')}</div>
                <div className="flex flex-wrap gap-1.5">
                  {REVIEW_CHIPS.map((c) => {
                    const active = selectedReviewStatus === c.status
                    return (
                      <button
                        key={c.status}
                        type="button"
                        onClick={() => setSelectedReviewStatus(c.status)}
                        className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                          active
                            ? c.activeCls
                            : 'bg-[var(--bg-subcard)] border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-white'
                        }`}
                      >
                        {enumLabel('reviewStatus', c.status)}
                      </button>
                    )
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="burn-review-notes" className="font-semibold text-[var(--text-primary)]">
                    {t('burn.reviewNotesLabel')}
                  </label>
                  <span className="text-[10px] tabular-nums text-[var(--text-muted)]">{notes.length}/1000</span>
                </div>
                <textarea
                  id="burn-review-notes"
                  rows={4}
                  maxLength={1000}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={t('burn.reviewNotesPlaceholder')}
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subcard)] p-3 text-xs text-white placeholder-[var(--text-muted)] focus:border-[var(--accent-green)] focus:outline-none"
                />
              </div>

              <button
                type="button"
                disabled={reviewMut.isPending}
                onClick={() =>
                  reviewMut.mutate({
                    id: activeEvent.event_id,
                    status: selectedReviewStatus,
                    review_notes: notes,
                  })
                }
                className="w-full rounded-xl bg-[var(--accent-green)] hover:bg-[#16A34A] py-2.5 text-xs font-extrabold text-[#07150D] transition-colors disabled:opacity-60"
              >
                {reviewMut.isPending ? t('burn.submittingReview') : t('burn.submitReview')}
              </button>
            </div>
          )}
        </Card>
      </div>
    </SunehriShell>
  )
}
