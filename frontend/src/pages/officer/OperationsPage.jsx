import { useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { KeyRound, Play, RefreshCw, Sparkles } from 'lucide-react'
import { SunehriShell } from '../../components/layout/SunehriShell.jsx'
import { StatusChip } from '../../components/ui/Badges.jsx'
import { ErrorBanner } from '../../components/ui/Feedback.jsx'
import { api } from '../../lib/api.js'

const JOBS = [
  { id: 'daily_pipeline', label: 'Run Daily Pipeline (Forecasts → Decisions → Matches → Burns)' },
  { id: 'refresh_forecasts', label: 'Refresh ML Forecasts' },
  { id: 'compute_decisions', label: 'Compute Economic Decisions' },
  { id: 'run_matching', label: 'Run Logistics Matching' },
  { id: 'run_burn_check', label: 'Run Burn Verification' },
]

export default function OperationsPage() {
  const [runId, setRunId] = useState('')
  const [inviteRole, setInviteRole] = useState('farmer')
  const [targetId, setTargetId] = useState('')
  const [inviteResult, setInviteResult] = useState(null)
  const [demoVillage, setDemoVillage] = useState('PB-SNG-0142')
  const [err, setErr] = useState(null)

  const healthQ = useQuery({ queryKey: ['health'], queryFn: api.health })
  const jobPollQ = useQuery({
    queryKey: ['job-status', runId],
    queryFn: () => api.jobStatus(runId),
    enabled: Boolean(runId),
    refetchInterval: (q) => (q.state.data?.status === 'queued' || q.state.data?.status === 'running' ? 2000 : false),
  })

  const runJobMut = useMutation({
    mutationFn: (job) => api.runJob(job),
    onSuccess: (res) => {
      setErr(null)
      setRunId(res.run_id)
    },
    onError: (e) => setErr(e),
  })

  const inviteMut = useMutation({
    mutationFn: (payload) => api.createInvite(payload),
    onSuccess: (res) => {
      setErr(null)
      setInviteResult(res)
    },
    onError: (e) => setErr(e),
  })

  const demoMut = useMutation({
    mutationFn: (vid) => api.demoRun(vid),
    onError: (e) => setErr(e),
  })

  const handleCreateInvite = (e) => {
    e.preventDefault()
    inviteMut.mutate({
      role: inviteRole,
      village_id: inviteRole === 'farmer' ? targetId.trim() : null,
      buyer_id: inviteRole === 'buyer' ? targetId.trim() : null,
      expires_in_hours: 72,
    })
  }

  return (
    <SunehriShell title="Officer Operations">
      {err && <ErrorBanner error={err} />}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Background Jobs Runner */}
        <div className="glass-panel p-5 space-y-4">
          <h2 className="text-sm font-bold text-[#E6F2EA] flex items-center gap-2">
            <Play className="h-4 w-4 text-[#22C55E]" />
            <span>Intelligence Pipeline Jobs</span>
          </h2>
          <div className="space-y-2">
            {JOBS.map((j) => (
              <button
                key={j.id}
                type="button"
                disabled={runJobMut.isPending}
                onClick={() => runJobMut.mutate(j.id)}
                className="w-full text-left rounded-xl border border-[#1F3A2D] bg-[#0E1A15] hover:border-[#22C55E]/50 px-3.5 py-2.5 text-xs font-semibold text-[#E6F2EA] flex items-center justify-between"
              >
                <span>{j.label}</span>
                <RefreshCw className={`h-3.5 w-3.5 text-[#22C55E] ${runJobMut.isPending ? 'animate-spin' : ''}`} />
              </button>
            ))}
          </div>

          {jobPollQ.data && (
            <div className="rounded-xl border border-[#1F3A2D] bg-[#070E0B] p-3 text-xs space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[#8FA699]">{jobPollQ.data.run_id}</span>
                <StatusChip status={jobPollQ.data.status} />
              </div>
              {jobPollQ.data.result && (
                <pre className="text-[11px] font-mono text-[#9AE6B4] overflow-auto">
                  {JSON.stringify(jobPollQ.data.result, null, 2)}
                </pre>
              )}
              {jobPollQ.data.error && <p className="text-red-400">{jobPollQ.data.error}</p>}
            </div>
          )}
        </div>

        {/* Invite Code Generator */}
        <div className="glass-panel p-5 space-y-4">
          <h2 className="text-sm font-bold text-[#E6F2EA] flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-[#F5B301]" />
            <span>Issue Farmer / Buyer Invite Code</span>
          </h2>
          <form onSubmit={handleCreateInvite} className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-2">
              <select
                aria-label="Invite role"
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value)}
                className="h-10 rounded-xl border border-[#1F3A2D] bg-[#0E1A15] px-3 text-[#E6F2EA]"
              >
                <option value="farmer">Farmer</option>
                <option value="buyer">Buyer</option>
              </select>
              <input
                type="text"
                required
                value={targetId}
                onChange={(e) => setTargetId(e.target.value)}
                placeholder={inviteRole === 'farmer' ? 'Village ID (e.g. PB-SNG-039755)' : 'Buyer ID (e.g. BUY-001)'}
                className="h-10 rounded-xl border border-[#1F3A2D] bg-[#0E1A15] px-3 text-[#E6F2EA]"
              />
            </div>
            <button
              type="submit"
              disabled={inviteMut.isPending}
              className="h-10 px-4 rounded-xl bg-[#F5B301] hover:bg-[#D99A00] text-[#0B1411] font-bold"
            >
              Generate 72h Invite Code
            </button>
          </form>

          {inviteResult && (
            <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-3 text-xs space-y-1">
              <div className="text-[#8FA699]">Single-use invite code:</div>
              <div className="text-lg font-mono font-extrabold text-[#22C55E]">{inviteResult.code}</div>
              <div className="text-[11px] text-[#C6DCD0]">
                Role: {inviteResult.role} · Bound ID: {inviteResult.village_id || inviteResult.buyer_id}
              </div>
            </div>
          )}

          {/* Demo Runner (only visible when demo_mode === true) */}
          {healthQ.data?.demo_mode === true && (
            <div className="pt-4 border-t border-[#1A2F25] space-y-2">
              <h3 className="text-xs font-bold text-[#F5B301] flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5" />
                <span>Demo Mode Controls</span>
              </h3>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={demoVillage}
                  onChange={(e) => setDemoVillage(e.target.value)}
                  className="h-9 flex-1 rounded-xl border border-[#1F3A2D] bg-[#0E1A15] px-3 text-xs"
                />
                <button
                  type="button"
                  onClick={() => demoMut.mutate(demoVillage)}
                  className="h-9 px-3 rounded-xl bg-[#1F7A4A] text-white text-xs font-semibold"
                >
                  Run Demo
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </SunehriShell>
  )
}
