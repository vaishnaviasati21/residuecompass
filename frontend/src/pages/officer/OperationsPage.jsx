import { useEffect, useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { AlertTriangle, Check, CheckCircle2, Copy, KeyRound, MessageSquare, Play, UserPlus } from 'lucide-react'
import { SunehriShell } from '../../components/layout/SunehriShell.jsx'
import { DataSourceBadge, StatusChip } from '../../components/ui/Badges.jsx'
import { ErrorBanner, Skeleton } from '../../components/ui/Feedback.jsx'
import { Card } from '../../components/ui/Primitives.jsx'
import { api } from '../../lib/api.js'
import { formatDate } from '../../lib/format.js'

const JOBS = [
  'refresh_forecasts',
  'compute_decisions',
  'run_matching',
  'run_burn_check',
  'daily_pipeline',
  'daily_refresh',
]

export default function OperationsPage() {
  const { t } = useTranslation()
  const [runs, setRuns] = useState([])
  const [inviteRole, setInviteRole] = useState('farmer')
  const [villageSearch, setVillageSearch] = useState('')
  const [targetId, setTargetId] = useState('')
  const [expiresHours, setExpiresHours] = useState(72)
  const [createdInvite, setCreatedInvite] = useState(null)
  const [copiedInvite, setCopiedInvite] = useState(false)
  const [demoResult, setDemoResult] = useState(null)
  const [err, setErr] = useState(null)

  // Create User form state
  const [newName, setNewName] = useState('')
  const [newEmail, setNewEmail] = useState('')
  const [newPhone, setNewPhone] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [newRole, setNewRole] = useState('farmer')
  const [newLang, setNewLang] = useState('en')
  const [newTargetId, setNewTargetId] = useState('')
  const [createdUserMsg, setCreatedUserMsg] = useState('')

  const healthQ = useQuery({ queryKey: ['health'], queryFn: api.health, staleTime: 30_000 })
  const provQ = useQuery({ queryKey: ['provenance'], queryFn: api.provenance })
  const notifQ = useQuery({ queryKey: ['ops-notifications'], queryFn: () => api.notifications({ limit: 20 }) })
  const villagesQ = useQuery({
    queryKey: ['ops-villages', villageSearch],
    queryFn: () => api.villages({ search: villageSearch || undefined, limit: 100 }),
  })
  const buyersQ = useQuery({ queryKey: ['ops-buyers'], queryFn: () => api.buyers() })

  const activeTarget =
    targetId ||
    (inviteRole === 'farmer' ? villagesQ.data?.[0]?.village_id : buyersQ.data?.[0]?.buyer_id) ||
    ''

  const activeNewTarget =
    newTargetId ||
    (newRole === 'farmer'
      ? villagesQ.data?.[0]?.village_id
      : newRole === 'buyer'
        ? buyersQ.data?.[0]?.buyer_id
        : '') ||
    ''

  const runJobMut = useMutation({
    mutationFn: (job) => api.runJob(job),
    onSuccess: (res) => {
      setErr(null)
      setRuns((prev) => [{ run_id: res.run_id, job: res.job || 'job', status: res.status || 'running' }, ...prev.slice(0, 7)])
    },
    onError: (e) => setErr(e),
  })

  const demoMut = useMutation({
    mutationFn: () => api.demoRun(villagesQ.data?.[0]?.village_id),
    onSuccess: (res) => {
      setErr(null)
      setDemoResult(res)
    },
    onError: (e) => setErr(e),
  })

  const inviteMut = useMutation({
    mutationFn: () =>
      api.createInvite({
        role: inviteRole,
        village_id: inviteRole === 'farmer' ? activeTarget : null,
        buyer_id: inviteRole === 'buyer' ? activeTarget : null,
        expires_in_hours: Number(expiresHours) || 72,
      }),
    onSuccess: (res) => {
      setErr(null)
      setCreatedInvite(res)
    },
    onError: (e) => setErr(e),
  })

  const createUserMut = useMutation({
    mutationFn: () =>
      api.registerUser({
        name: newName.trim(),
        email: newEmail.trim() || null,
        phone: newPhone.trim() || null,
        password: newPassword,
        role: newRole,
        language: newLang,
        village_id: newRole === 'farmer' ? activeNewTarget : null,
        buyer_id: newRole === 'buyer' ? activeNewTarget : null,
      }),
    onSuccess: (res) => {
      setErr(null)
      setCreatedUserMsg(t('operations.userCreatedMsg', { role: t(`roles.${res.role}`), id: res.user_id, name: res.name }))
      setNewName('')
      setNewEmail('')
      setNewPhone('')
      setNewPassword('')
    },
    onError: (e) => {
      setCreatedUserMsg('')
      setErr(e)
    },
  })

  useEffect(() => {
    const runningIds = runs.filter((r) => r.status === 'running' || r.status === 'queued').map((r) => r.run_id)
    if (runningIds.length === 0) return undefined
    const timer = setInterval(async () => {
      const updated = await Promise.all(
        runningIds.map((id) => api.jobStatus(id).catch(() => null))
      )
      setRuns((prev) =>
        prev.map((row) => {
          const hit = updated.find((u) => u && u.run_id === row.run_id)
          return hit ? { ...row, ...hit } : row
        })
      )
    }, 2500)
    return () => clearInterval(timer)
  }, [runs])

  const formatDuration = (r) => {
    if (!r.started_at || !r.finished_at) return '—'
    const ms = new Date(r.finished_at) - new Date(r.started_at)
    return Number.isFinite(ms) && ms >= 0 ? `${(ms / 1000).toFixed(1)}s` : '—'
  }

  const prov = provQ.data

  return (
    <SunehriShell provenanceKey="topbar.provenanceSystem">
      {err && <ErrorBanner error={err} />}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
        {/* Top Left: Background Jobs & Demo Loop */}
        <Card className="lg:col-span-6" title={t('operations.jobsTitle')} hint="POST /jobs/run">
          <div className="flex flex-wrap gap-2">
            {JOBS.map((job) => (
              <button
                key={job}
                type="button"
                disabled={runJobMut.isPending}
                onClick={() => runJobMut.mutate(job)}
                className="rounded-full border border-[var(--border-pill)] bg-[var(--bg-subcard)] hover:border-[var(--accent-green)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] transition-colors"
              >
                {job}
              </button>
            ))}
          </div>

          {healthQ.data?.demo_mode && (
            <button
              type="button"
              disabled={demoMut.isPending}
              onClick={() => demoMut.mutate()}
              className="w-full rounded-xl bg-gradient-to-r from-[#D99B16] via-[#5BA847] to-[#1E6B43] hover:opacity-95 py-2.5 px-4 text-xs font-extrabold text-white flex items-center justify-center gap-2 shadow-lg transition-opacity"
            >
              <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
              <span>{demoMut.isPending ? t('operations.demoRunning') : t('operations.demoButton')}</span>
            </button>
          )}

          {demoResult && (
            <div className="rounded-xl border border-[var(--accent-green)]/40 bg-[#163D27]/40 p-3 text-xs space-y-1">
              <div className="font-bold text-[var(--accent-green-bright)]">{t('operations.demoCompleted')}</div>
              <pre className="text-[11px] text-[var(--text-secondary)] overflow-x-auto">
                {JSON.stringify(demoResult, null, 2)}
              </pre>
            </div>
          )}

          <div className="space-y-2 pt-1">
            <div className="text-xs font-semibold text-[var(--text-muted)]">{t('operations.liveJobStatus')}</div>
            {runs.length === 0 ? (
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subcard)] p-3 text-xs text-[var(--text-muted)]">
                {t('operations.liveJobEmpty')}
              </div>
            ) : (
              <div className="space-y-2">
                {runs.map((r) => (
                  <div
                    key={r.run_id}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subcard)] px-3 py-2 text-xs space-y-1.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-white">{r.run_id}</span>
                        <span className="text-[var(--text-secondary)]">{r.job}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <StatusChip status={r.status} />
                        <span className="tabular-nums text-[var(--text-muted)]">{formatDuration(r)}</span>
                      </div>
                    </div>
                    {r.status === 'running' && (
                      <div className="h-1.5 w-full rounded-full bg-[#08110D] overflow-hidden">
                        <div className="h-full w-1/2 rounded-full bg-[var(--accent-amber)] animate-pulse" />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </Card>

        {/* Top Right: Invite Code Generator */}
        <Card className="lg:col-span-6 justify-between" title={t('operations.inviteTitle')} hint="POST /auth/invites">
          <div className="space-y-3 text-xs">
            <div className="flex items-center justify-between gap-3">
              <span className="text-[var(--text-muted)]">{t('operations.roleToggleLabel')}</span>
              <div className="inline-flex gap-2">
                {['farmer', 'buyer'].map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => {
                      setInviteRole(r)
                      setTargetId('')
                    }}
                    className={`rounded-full px-4 py-1 font-semibold border transition-colors ${
                      inviteRole === r
                        ? 'bg-[#163D27] border-[var(--accent-green)] text-white'
                        : 'bg-[var(--bg-subcard)] border-[var(--border-subtle)] text-[var(--text-muted)]'
                    }`}
                  >
                    {t(`roles.${r}`)}
                  </button>
                ))}
              </div>
            </div>

            {inviteRole === 'farmer' && (
              <div className="flex items-center justify-between gap-3">
                <label htmlFor="invite-village-search" className="text-[var(--text-muted)] shrink-0">
                  {t('common.search')}
                </label>
                <input
                  id="invite-village-search"
                  type="search"
                  value={villageSearch}
                  onChange={(e) => {
                    setVillageSearch(e.target.value)
                    setTargetId('')
                  }}
                  placeholder={t('operations.searchVillagePlaceholder')}
                  className="flex-1 max-w-xs h-8 rounded-lg border border-[var(--border-pill)] bg-[var(--bg-subcard)] px-3 text-xs text-white placeholder-[var(--text-muted)] focus:outline-none"
                />
              </div>
            )}

            <div className="flex items-center justify-between gap-3">
              <label htmlFor="invite-target" className="text-[var(--text-muted)] shrink-0">
                {t('operations.targetDropdownLabel')}
              </label>
              <select
                id="invite-target"
                value={activeTarget}
                onChange={(e) => setTargetId(e.target.value)}
                className="flex-1 max-w-xs h-9 rounded-lg border border-[var(--border-pill)] bg-[var(--bg-subcard)] px-3 text-xs text-white focus:outline-none"
              >
                {inviteRole === 'farmer'
                  ? (villagesQ.data || []).map((v) => (
                      <option key={v.village_id} value={v.village_id}>
                        {v.village_id} ({v.village_name}, {v.district})
                      </option>
                    ))
                  : (buyersQ.data || []).map((b) => (
                      <option key={b.buyer_id} value={b.buyer_id}>
                        {b.buyer_id} ({b.name})
                      </option>
                    ))}
              </select>
            </div>

            <div className="flex items-center justify-between gap-3">
              <label htmlFor="invite-expiry" className="text-[var(--text-muted)] shrink-0">
                {t('operations.expiryLabel')}
              </label>
              <select
                id="invite-expiry"
                value={expiresHours}
                onChange={(e) => setExpiresHours(Number(e.target.value))}
                className="flex-1 max-w-xs h-9 rounded-lg border border-[var(--border-pill)] bg-[var(--bg-subcard)] px-3 text-xs text-white focus:outline-none"
              >
                <option value={24}>{t('operations.hours24')}</option>
                <option value={72}>{t('operations.hours72')}</option>
                <option value={168}>{t('operations.hours168')}</option>
                <option value={720}>{t('operations.hours720')}</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              disabled={inviteMut.isPending || !activeTarget}
              onClick={() => inviteMut.mutate()}
              className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent-green)] hover:bg-[#16A34A] px-4 py-2.5 text-xs font-extrabold text-[#07150D] transition-colors disabled:opacity-50"
            >
              <KeyRound className="h-4 w-4" aria-hidden="true" />
              <span>{inviteMut.isPending ? t('operations.generatingInvite') : t('operations.generateInvite')}</span>
            </button>

            {createdInvite && (
              <div className="flex-1 min-w-[200px] rounded-xl border border-[var(--accent-green)]/40 bg-[var(--bg-subcard)] px-3 py-2 flex items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <div className="font-mono font-bold text-white truncate">
                    {t('operations.codePrefix', { code: createdInvite.code })}
                  </div>
                  <div className="text-[10px] text-[var(--text-muted)] truncate">
                    {t('operations.boundTo', { target: createdInvite.village_id || createdInvite.buyer_id })} ·{' '}
                    {t('operations.expiresAt', { time: formatDate(createdInvite.expires_at) })}
                  </div>
                </div>
                <button
                  type="button"
                  aria-label={t('operations.copyInviteAria')}
                  onClick={() => {
                    navigator.clipboard?.writeText(createdInvite.code)
                    setCopiedInvite(true)
                    setTimeout(() => setCopiedInvite(false), 1500)
                  }}
                  className="p-1.5 rounded-lg border border-[var(--border-pill)] hover:text-white"
                >
                  {copiedInvite ? <Check className="h-3.5 w-3.5 text-[var(--accent-green)]" /> : <Copy className="h-3.5 w-3.5" />}
                </button>
              </div>
            )}
          </div>
        </Card>

        {/* Create User Form (Officer Only) */}
        <Card className="lg:col-span-12" title={t('operations.createUserTitle')} hint="POST /auth/register">
          {createdUserMsg && (
            <div className="flex items-center gap-2 rounded-xl border border-[#22C55E]/40 bg-[#163D27]/50 px-3 py-2 text-xs text-[#4ADE80]">
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{createdUserMsg}</span>
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault()
              createUserMut.mutate()
            }}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs"
          >
            <div>
              <label htmlFor="cu-name" className="block text-[var(--text-muted)] mb-1">{t('operations.createUserName')}</label>
              <input
                id="cu-name"
                type="text"
                required
                minLength={2}
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                className="w-full h-9 rounded-lg border border-[var(--border-pill)] bg-[var(--bg-subcard)] px-3 text-white focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="cu-email" className="block text-[var(--text-muted)] mb-1">{t('operations.createUserEmail')}</label>
              <input
                id="cu-email"
                type="email"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                className="w-full h-9 rounded-lg border border-[var(--border-pill)] bg-[var(--bg-subcard)] px-3 text-white focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="cu-phone" className="block text-[var(--text-muted)] mb-1">{t('operations.createUserPhone')}</label>
              <input
                id="cu-phone"
                type="tel"
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                placeholder="+919876543210"
                className="w-full h-9 rounded-lg border border-[var(--border-pill)] bg-[var(--bg-subcard)] px-3 text-white focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="cu-pw" className="block text-[var(--text-muted)] mb-1">{t('operations.createUserPassword')}</label>
              <input
                id="cu-pw"
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full h-9 rounded-lg border border-[var(--border-pill)] bg-[var(--bg-subcard)] px-3 text-white focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="cu-role" className="block text-[var(--text-muted)] mb-1">{t('operations.createUserRole')}</label>
              <select
                id="cu-role"
                value={newRole}
                onChange={(e) => {
                  setNewRole(e.target.value)
                  setNewTargetId('')
                }}
                className="w-full h-9 rounded-lg border border-[var(--border-pill)] bg-[var(--bg-subcard)] px-3 text-white focus:outline-none"
              >
                <option value="farmer">{t('roles.farmer')}</option>
                <option value="buyer">{t('roles.buyer')}</option>
                <option value="officer">{t('roles.officer')}</option>
              </select>
            </div>

            <div>
              <label htmlFor="cu-lang" className="block text-[var(--text-muted)] mb-1">{t('operations.createUserLanguage')}</label>
              <select
                id="cu-lang"
                value={newLang}
                onChange={(e) => setNewLang(e.target.value)}
                className="w-full h-9 rounded-lg border border-[var(--border-pill)] bg-[var(--bg-subcard)] px-3 text-white focus:outline-none"
              >
                <option value="en">English</option>
                <option value="hi">हिन्दी</option>
                <option value="pa">ਪੰਜਾਬੀ</option>
              </select>
            </div>

            {newRole !== 'officer' && (
              <div>
                <label htmlFor="cu-target" className="block text-[var(--text-muted)] mb-1">{t('operations.targetDropdownLabel')}</label>
                <select
                  id="cu-target"
                  value={activeNewTarget}
                  onChange={(e) => setNewTargetId(e.target.value)}
                  className="w-full h-9 rounded-lg border border-[var(--border-pill)] bg-[var(--bg-subcard)] px-3 text-white focus:outline-none"
                >
                  {newRole === 'farmer'
                    ? (villagesQ.data || []).map((v) => (
                        <option key={v.village_id} value={v.village_id}>
                          {v.village_id} ({v.village_name})
                        </option>
                      ))
                    : (buyersQ.data || []).map((b) => (
                        <option key={b.buyer_id} value={b.buyer_id}>
                          {b.buyer_id} ({b.name})
                        </option>
                      ))}
                </select>
              </div>
            )}

            <div className="flex items-end">
              <button
                type="submit"
                disabled={createUserMut.isPending}
                className="w-full h-9 inline-flex items-center justify-center gap-2 rounded-lg bg-[var(--accent-green)] hover:bg-[#16A34A] px-4 text-xs font-extrabold text-[#07150D] disabled:opacity-60"
              >
                <UserPlus className="h-4 w-4" aria-hidden="true" />
                <span>{createUserMut.isPending ? t('operations.creatingUser') : t('operations.createUserSubmit')}</span>
              </button>
            </div>
          </form>
        </Card>

        {/* Bottom Left: Multilingual Notification Log */}
        <Card className="lg:col-span-6" title={t('operations.notifLogTitle')} hint="GET /notifications">
          {notifQ.isLoading ? (
            <Skeleton className="h-48" />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] text-[11px] text-[var(--text-muted)]">
                    <th className="py-2 font-medium">{t('operations.colChannelLang')}</th>
                    <th className="py-2 font-medium">{t('operations.colMessage')}</th>
                    <th className="py-2 font-medium text-right">{t('operations.colStatus')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]/50">
                  {(notifQ.data?.items || []).slice(0, 6).map((n) => (
                    <tr key={n.notification_id}>
                      <td className="py-2.5 pr-2 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--accent-green-bright)]">
                          <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>[{n.channel}] [{String(n.language).toUpperCase()}]</span>
                        </span>
                      </td>
                      <td className="py-2.5 pr-2 text-[var(--text-secondary)] max-w-xs truncate">{n.body}</td>
                      <td className="py-2.5 text-right whitespace-nowrap">
                        <StatusChip status={n.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        {/* Bottom Right: Data Provenance & Model Caveats */}
        <Card className="lg:col-span-6 justify-between" title={t('operations.provenanceTitle')} hint="GET /meta/provenance">
          {provQ.isLoading ? (
            <Skeleton className="h-48" />
          ) : (
            <div className="space-y-2.5">
              <div className="divide-y divide-[var(--border-subtle)]/60 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subcard)] px-3">
                {Object.entries(prov?.sources || {}).map(([key, val]) => (
                  <div key={key} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-white capitalize">{key.replace(/_/g, ' ')}</span>
                    <DataSourceBadge
                      source={
                        String(val).toLowerCase().includes('sim')
                          ? 'simulated'
                          : String(val).toLowerCase().includes('model')
                            ? 'model'
                            : 'satellite'
                      }
                    />
                  </div>
                ))}
              </div>

              <div className="rounded-xl border border-[#F5B301]/45 bg-[#2A200B] p-3 flex items-start gap-2.5 text-xs">
                <AlertTriangle className="h-4 w-4 text-[var(--accent-amber)] shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <strong className="text-[var(--accent-amber)]">{t('operations.calibrationTitle')} </strong>
                  <span className="text-[#E5D5A8]">
                    {prov?.ground_truth_warning || t('operations.calibrationFallback')}
                  </span>
                </div>
              </div>
            </div>
          )}
        </Card>
      </div>
    </SunehriShell>
  )
}
