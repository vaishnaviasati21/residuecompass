import { AlertTriangle, CheckCircle2, Clock, Database, Info, ShieldAlert, Sparkles, XCircle } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useEnumLabel } from '../../lib/enums.js'

const CONFIDENCE_STYLES = {
  HIGH: 'bg-[#163826] text-white border-[#1C4E2C]',
  MEDIUM: 'bg-[#FEF3C7] text-[#78350F] border-[#D99A00]',
  LOW: 'bg-[#FEE2E2] text-[#7F1D1D] border-[#FCA5A5]',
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
  model: { key: 'model', cls: 'bg-[#EDE9FE] text-[#4C1D95] border-[#C4B5FD]', Icon: Sparkles },
  satellite: { key: 'satellite', cls: 'bg-[#E0F2FE] text-[#0F172A] border-[#7DD3FC]', Icon: Database },
  simulated: { key: 'simulated', cls: 'bg-[#FEF3C7] text-[#78350F] border-[#D99A00]', Icon: AlertTriangle },
  sample: { key: 'sample', cls: 'bg-[#EDE9FE] text-[#4C1D95] border-[#C4B5FD]', Icon: Info },
  optimizer: { key: 'optimizer', cls: 'bg-[#163826] text-white border-[#1C4E2C]', Icon: Sparkles },
}

export function DataSourceBadge({ source = 'model' }) {
  const enumLabel = useEnumLabel()
  const key = String(source || 'model').toLowerCase()
  const cfg = SOURCE_STYLES[key] || {
    key,
    cls: 'bg-[#F1F5F9] text-[#1E293B] border-[#CBD5E1]',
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
  GROWING: { group: 'status', cls: 'bg-[#E0F2FE] text-[#0F172A] border-[#7DD3FC]', Icon: Clock },
  READY_SOON: { group: 'status', cls: 'bg-[#FEF3C7] text-[#78350F] border-[#D99A00]', Icon: AlertTriangle },
  HARVESTED: { group: 'status', cls: 'bg-[#163826] text-white border-[#1C4E2C]', Icon: CheckCircle2 },
  PROPOSED: { group: 'matchStatus', cls: 'bg-[#FEF3C7] text-[#78350F] border-[#D99A00]', Icon: Clock },
  CONFIRMED: { group: 'matchStatus', cls: 'bg-[#163826] text-white border-[#1C4E2C]', Icon: CheckCircle2 },
  COMPLETED: { group: 'matchStatus', cls: 'bg-[#163826] text-white border-[#1C4E2C]', Icon: CheckCircle2 },
  CANCELLED: { group: 'matchStatus', cls: 'bg-[#FEE2E2] text-[#7F1D1D] border-[#FCA5A5]', Icon: XCircle },
  HIGH: { group: 'confidence', cls: 'bg-[#FEE2E2] text-[#7F1D1D] border-[#FCA5A5]', Icon: ShieldAlert },
  MEDIUM: { group: 'confidence', cls: 'bg-[#FEF3C7] text-[#78350F] border-[#D99A00]', Icon: AlertTriangle },
  LOW: { group: 'confidence', cls: 'bg-[#163826] text-white border-[#1C4E2C]', Icon: Info },
  sent: { group: 'badges', cls: 'bg-[#163826] text-white border-[#1C4E2C]', Icon: CheckCircle2 },
  queued: { group: 'badges', cls: 'bg-[#FEF3C7] text-[#78350F] border-[#D99A00]', Icon: Clock },
  failed: { group: 'badges', cls: 'bg-[#FEE2E2] text-[#7F1D1D] border-[#FCA5A5]', Icon: XCircle },
  done: { group: 'badges', cls: 'bg-[#163826] text-white border-[#1C4E2C]', Icon: CheckCircle2 },
  running: { group: 'badges', cls: 'bg-[#FEF3C7] text-[#78350F] border-[#D99A00]', Icon: Clock },
  pending: { group: 'reviewStatus', cls: 'bg-[#FEF3C7] text-[#78350F] border-[#D99A00]', Icon: Clock },
  reviewed_controlled: { group: 'reviewStatus', cls: 'bg-[#163826] text-white border-[#1C4E2C]', Icon: CheckCircle2 },
  field_team_dispatched: { group: 'reviewStatus', cls: 'bg-[#FEF3C7] text-[#78350F] border-[#D99A00]', Icon: Info },
  flagged: { group: 'reviewStatus', cls: 'bg-[#FEE2E2] text-[#7F1D1D] border-[#FCA5A5]', Icon: ShieldAlert },
  false_positive: { group: 'reviewStatus', cls: 'bg-[#F1F5F9] text-[#1E293B] border-[#CBD5E1]', Icon: XCircle },
}

export function StatusChip({ status }) {
  const enumLabel = useEnumLabel()
  const raw = String(status || '—')
  const cfg = STATUS_MAP[raw] || STATUS_MAP[raw.toLowerCase()] || {
    group: null,
    cls: 'bg-[#163826] text-white border-[#1C4E2C]',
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
