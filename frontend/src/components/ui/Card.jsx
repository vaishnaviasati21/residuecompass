export function Card({ children, className = '', dark = false, ...props }) {
  const base = dark
    ? 'bg-[#101C17] border border-[#1F3A2D] text-[#E6F2EA] rounded-[12px]'
    : 'bg-white border border-[#E3EAE0] text-[#16231C] rounded-[12px]'
  return (
    <div className={`${base} ${className}`} {...props}>
      {children}
    </div>
  )
}

export function KpiCard({ icon: Icon, label, value, accent = 'default', className = '' }) {
  const valueColor =
    accent === 'danger'
      ? 'text-[#EF4444]'
      : accent === 'green'
        ? 'text-[#1F7A4A]'
        : 'text-[#16231C]'

  return (
    <div
      className={`bg-white border border-[#E3EAE0] rounded-[12px] px-4 py-3.5 flex flex-col justify-between min-h-[82px] ${className}`}
    >
      <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#5B6B61]">
        {Icon && <Icon size={13} strokeWidth={1.8} className="shrink-0 opacity-80" aria-hidden="true" />}
        <span className="truncate">{label}</span>
      </div>
      <div className={`text-[21px] font-bold tracking-tight tabular-nums mt-1.5 ${valueColor}`}>
        {value}
      </div>
    </div>
  )
}
