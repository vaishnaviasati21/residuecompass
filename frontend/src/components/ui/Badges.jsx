import { AlertTriangle, CheckCircle2, Clock, Database, Info, ShieldAlert, Sparkles, XCircle } from 'lucide-react'

const CONFIDENCE_STYLES = {
  HIGH: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35',
  MEDIUM: 'bg-amber-500/15 text-amber-300 border-amber-500/35',
  LOW: 'bg-red-500/15 text-red-300 border-red-500/35',
}

export function ConfidenceBadge({ tag, reasons = [], prefix = '' }) {
  const norm = String(tag || 'MEDIUM').toUpperCase()
  const cls = CONFIDENCE_STYLES[norm] || CONFIDENCE_STYLES.MEDIUM
  const reasonText = Array.isArray(reasons) && reasons.length > 0 ? reasons.join(' • ') : 'Satellite-derived estimate'

  return (
    <span
      title={reasonText}
      aria-label={`Confidence ${norm}: ${reasonText}`}
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-wide ${cls}`}
    >
      <Info className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{prefix ? `${prefix}${norm}` : norm}</span>
    </span>
  )
}

const SOURCE_STYLES = {
  model: { label: 'Model Estimate', cls: 'bg-[#251D3D] text-[#C4B5FD] border-[#A78BFA]/35', Icon: Sparkles },
  satellite: { label: 'Satellite', cls: 'bg-[#122D3D] text-[#7DD3FC] border-[#38BDF8]/35', Icon: Database },
  simulated: { label: 'Simulated', cls: 'bg-[#3A2510] text-[#FCD34D] border-[#F5B301]/35', Icon: AlertTriangle },
  sample: { label: 'Sample data', cls: 'bg-[#251D3D] text-[#C4B5FD] border-[#A78BFA]/35', Icon: Info },
  optimizer: { label: 'Optimizer', cls: 'bg-[#163D27] text-[#86EFAC] border-[#22C55E]/35', Icon: Sparkles },
}

export function DataSourceBadge({ source = 'model' }) {
  const key = String(source || 'model').toLowerCase()
  const cfg = SOURCE_STYLES[key] || {
    label: String(source),
    cls: 'bg-[#13241C] text-[var(--text-secondary)] border-[var(--border-pill)]',
    Icon: Info,
  }
  const Icon = cfg.Icon
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${cfg.cls}`}
    >
      <Icon className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
      <span>{cfg.label}</span>
    </span>
  )
}

const STATUS_MAP = {
  GROWING: { cls: 'bg-sky-500/15 text-sky-300 border-sky-500/35', Icon: Clock },
  READY_SOON: { cls: 'bg-amber-500/15 text-amber-300 border-amber-500/35', Icon: AlertTriangle },
  HARVESTED: { cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35', Icon: CheckCircle2 },
  PROPOSED: { cls: 'bg-amber-500/15 text-amber-300 border-amber-500/35', Icon: Clock },
  CONFIRMED: { cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35', Icon: CheckCircle2 },
  COMPLETED: { cls: 'bg-sky-500/15 text-sky-300 border-sky-500/35', Icon: CheckCircle2 },
  CANCELLED: { cls: 'bg-red-500/15 text-red-300 border-red-500/35', Icon: XCircle },
  HIGH: { cls: 'bg-red-500/15 text-red-300 border-red-500/35', Icon: ShieldAlert },
  MEDIUM: { cls: 'bg-amber-500/15 text-amber-300 border-amber-500/35', Icon: AlertTriangle },
  LOW: { cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35', Icon: Info },
  sent: { cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35', Icon: CheckCircle2 },
  queued: { cls: 'bg-amber-500/15 text-amber-300 border-amber-500/35', Icon: Clock },
  failed: { cls: 'bg-red-500/15 text-red-300 border-red-500/35', Icon: XCircle },
  done: { cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35', Icon: CheckCircle2 },
  running: { cls: 'bg-amber-500/15 text-amber-300 border-amber-500/35', Icon: Clock },
  pending: { cls: 'bg-amber-500/15 text-amber-300 border-amber-500/35', Icon: Clock },
  reviewed_controlled: { cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35', Icon: CheckCircle2 },
  field_team_dispatched: { cls: 'bg-amber-500/15 text-amber-300 border-amber-500/35', Icon: Info },
  flagged: { cls: 'bg-red-500/15 text-red-300 border-red-500/35', Icon: ShieldAlert },
  false_positive: { cls: 'bg-slate-500/15 text-slate-300 border-slate-500/35', Icon: XCircle },
}

export function StatusChip({ status }) {
  const raw = String(status || '—')
  const cfg = STATUS_MAP[raw] || STATUS_MAP[raw.toLowerCase()] || {
    cls: 'bg-[#14241D] text-[#E6F2EA] border-[#1F3A2D]',
    Icon: Info,
  }
  const Icon = cfg.Icon
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${cfg.cls}`}>
      <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{raw}</span>
    </span>
  )
}
