import { AlertTriangle, CheckCircle2, Clock, Database, Info, ShieldAlert, Sparkles, XCircle } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useEnumLabel } from '../../lib/enums.js'

const CONFIDENCE_STYLES = {
  HIGH: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35',
  MEDIUM: 'bg-amber-500/15 text-amber-300 border-amber-500/35',
  LOW: 'bg-red-500/15 text-red-300 border-red-500/35',
}

export function ConfidenceBadge({ tag, reasons = [], showPrefix = false }) {
  const { t } = useTranslation()
  const enumLabel = useEnumLabel()
  const norm = String(tag || 'MEDIUM').toUpperCase()
  const cls = CONFIDENCE_STYLES[norm] || CONFIDENCE_STYLES.MEDIUM
  const reasonText =
    Array.isArray(reasons) && reasons.length > 0 ? reasons.join(' • ') : t('confidence.tooltipDefault')
  const label = enumLabel('confidence', norm)

  return (
    <span
      title={reasonText}
      aria-label={`${t('confidence.prefix')}${label}: ${reasonText}`}
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-wide ${cls}`}
    >
      <Info className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{showPrefix ? `${t('confidence.prefix')}${label}` : label}</span>
    </span>
  )
}

const SOURCE_STYLES = {
  model: { key: 'model', cls: 'bg-[#251D3D] text-[#C4B5FD] border-[#A78BFA]/35', Icon: Sparkles },
  satellite: { key: 'satellite', cls: 'bg-[#122D3D] text-[#7DD3FC] border-[#38BDF8]/35', Icon: Database },
  simulated: { key: 'simulated', cls: 'bg-[#3A2510] text-[#FCD34D] border-[#F5B301]/35', Icon: AlertTriangle },
  sample: { key: 'sample', cls: 'bg-[#251D3D] text-[#C4B5FD] border-[#A78BFA]/35', Icon: Info },
  optimizer: { key: 'optimizer', cls: 'bg-[#163D27] text-[#86EFAC] border-[#22C55E]/35', Icon: Sparkles },
}

export function DataSourceBadge({ source = 'model' }) {
  const enumLabel = useEnumLabel()
  const key = String(source || 'model').toLowerCase()
  const cfg = SOURCE_STYLES[key] || {
    key,
    cls: 'bg-[#13241C] text-[var(--text-secondary)] border-[var(--border-pill)]',
    Icon: Info,
  }
  const Icon = cfg.Icon
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${cfg.cls}`}
    >
      <Icon className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
      <span>{enumLabel('badges', cfg.key)}</span>
    </span>
  )
}

const STATUS_MAP = {
  GROWING: { group: 'status', cls: 'bg-sky-500/15 text-sky-300 border-sky-500/35', Icon: Clock },
  READY_SOON: { group: 'status', cls: 'bg-amber-500/15 text-amber-300 border-amber-500/35', Icon: AlertTriangle },
  HARVESTED: { group: 'status', cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35', Icon: CheckCircle2 },
  PROPOSED: { group: 'matchStatus', cls: 'bg-amber-500/15 text-amber-300 border-amber-500/35', Icon: Clock },
  CONFIRMED: { group: 'matchStatus', cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35', Icon: CheckCircle2 },
  COMPLETED: { group: 'matchStatus', cls: 'bg-sky-500/15 text-sky-300 border-sky-500/35', Icon: CheckCircle2 },
  CANCELLED: { group: 'matchStatus', cls: 'bg-red-500/15 text-red-300 border-red-500/35', Icon: XCircle },
  HIGH: { group: 'confidence', cls: 'bg-red-500/15 text-red-300 border-red-500/35', Icon: ShieldAlert },
  MEDIUM: { group: 'confidence', cls: 'bg-amber-500/15 text-amber-300 border-amber-500/35', Icon: AlertTriangle },
  LOW: { group: 'confidence', cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35', Icon: Info },
  sent: { group: 'badges', cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35', Icon: CheckCircle2 },
  queued: { group: 'badges', cls: 'bg-amber-500/15 text-amber-300 border-amber-500/35', Icon: Clock },
  failed: { group: 'badges', cls: 'bg-red-500/15 text-red-300 border-red-500/35', Icon: XCircle },
  done: { group: 'badges', cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35', Icon: CheckCircle2 },
  running: { group: 'badges', cls: 'bg-amber-500/15 text-amber-300 border-amber-500/35', Icon: Clock },
  pending: { group: 'reviewStatus', cls: 'bg-amber-500/15 text-amber-300 border-amber-500/35', Icon: Clock },
  reviewed_controlled: { group: 'reviewStatus', cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35', Icon: CheckCircle2 },
  field_team_dispatched: { group: 'reviewStatus', cls: 'bg-amber-500/15 text-amber-300 border-amber-500/35', Icon: Info },
  flagged: { group: 'reviewStatus', cls: 'bg-red-500/15 text-red-300 border-red-500/35', Icon: ShieldAlert },
  false_positive: { group: 'reviewStatus', cls: 'bg-slate-500/15 text-slate-300 border-slate-500/35', Icon: XCircle },
}

export function StatusChip({ status }) {
  const enumLabel = useEnumLabel()
  const raw = String(status || '—')
  const cfg = STATUS_MAP[raw] || STATUS_MAP[raw.toLowerCase()] || {
    group: null,
    cls: 'bg-[#14241D] text-[#E6F2EA] border-[#1F3A2D]',
    Icon: Info,
  }
  const Icon = cfg.Icon
  const text = cfg.group ? enumLabel(cfg.group, raw) : raw
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${cfg.cls}`}>
      <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{text}</span>
    </span>
  )
}
