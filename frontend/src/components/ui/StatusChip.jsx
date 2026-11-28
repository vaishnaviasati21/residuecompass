import { AlertTriangle, CheckCircle2, Clock, Eye, ShieldAlert, XCircle } from 'lucide-react'

const LIGHT_MAP = {
  Urgent:   { bg: 'bg-[#FEE2E2]', text: 'text-[#B91C1C]', icon: AlertTriangle },
  Soon:     { bg: 'bg-[#FFEDD5]', text: 'text-[#C2410C]', icon: Clock },
  Watch:    { bg: 'bg-[#FEF3C7]', text: 'text-[#A16207]', icon: Eye },
  'On track': { bg: 'bg-[#DCFCE7]', text: 'text-[#15803D]', icon: CheckCircle2 },
  PROPOSED: { bg: 'bg-[#FEF3C7]', text: 'text-[#A16207]', icon: Clock },
  CONFIRMED: { bg: 'bg-[#DCFCE7]', text: 'text-[#15803D]', icon: CheckCircle2 },
  COMPLETED: { bg: 'bg-[#E0F2FE]', text: 'text-[#0369A1]', icon: CheckCircle2 },
  CANCELLED: { bg: 'bg-[#F3F4F6]', text: 'text-[#4B5563]', icon: XCircle },
}

const DARK_MAP = {
  'High-Risk':  { bg: 'bg-[#EF4444]/15 border border-[#EF4444]/35', text: 'text-[#F87171]', icon: ShieldAlert },
  Active:       { bg: 'bg-[#FF8A1F]/15 border border-[#FF8A1F]/35', text: 'text-[#FFA74F]', icon: AlertTriangle },
  Dispatched:   { bg: 'bg-[#F5B301]/15 border border-[#F5B301]/35', text: 'text-[#FBBF24]', icon: Clock },
  Flagged:      { bg: 'bg-[#EF4444]/15 border border-[#EF4444]/35', text: 'text-[#F87171]', icon: AlertTriangle },
  Controlled:   { bg: 'bg-[#22C55E]/15 border border-[#22C55E]/35', text: 'text-[#4ADE80]', icon: CheckCircle2 },
  Pending:      { bg: 'bg-[#F5B301]/15 border border-[#F5B301]/35', text: 'text-[#F5B301]', icon: Clock },
  Scheduled:    { bg: 'bg-[#14B8A6]/15 border border-[#14B8A6]/35', text: 'text-[#2DD4BF]', icon: CheckCircle2 },
  Completed:    { bg: 'bg-[#22C55E]/15 border border-[#22C55E]/35', text: 'text-[#4ADE80]', icon: CheckCircle2 },
  Cancelled:    { bg: 'bg-white/5 border border-white/15', text: 'text-[#8FA699]', icon: XCircle },
}

export function StatusChip({ status, dark = false, className = '' }) {
  const palette = dark ? DARK_MAP : LIGHT_MAP
  const cfg = palette[status] || (dark
    ? { bg: 'bg-white/10', text: 'text-[#E6F2EA]', icon: Clock }
    : { bg: 'bg-[#EDF2EC]', text: 'text-[#16231C]', icon: Clock })
  const IconComp = cfg.icon

  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold whitespace-nowrap ${cfg.bg} ${cfg.text} ${className}`}
    >
      <IconComp size={11} strokeWidth={2.1} aria-hidden="true" />
      <span>{status}</span>
    </span>
  )
}

const CONF_MAP = {
  HIGH:   { bg: 'bg-[#DCFCE7] text-[#15803D]', darkBg: 'bg-[#22C55E]/15 text-[#4ADE80]', icon: CheckCircle2, label: 'HIGH' },
  MEDIUM: { bg: 'bg-[#CCFBF1] text-[#0F766E]', darkBg: 'bg-[#14B8A6]/15 text-[#2DD4BF]', icon: Eye, label: 'MEDIUM' },
  LOW:    { bg: 'bg-[#FEF3C7] text-[#B45309]', darkBg: 'bg-[#F5B301]/15 text-[#F5B301]', icon: AlertTriangle, label: 'LOW' },
}

export function ConfidenceTag({ tag = 'MEDIUM', dark = false }) {
  const cfg = CONF_MAP[tag] || CONF_MAP.MEDIUM
  const IconComp = cfg.icon
  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold tracking-wide ${dark ? cfg.darkBg : cfg.bg}`}
    >
      <IconComp size={11} strokeWidth={2.2} aria-hidden="true" />
      <span>{cfg.label}</span>
    </span>
  )
}
