import { AlertCircle, Inbox, CheckCircle2, X } from 'lucide-react'

export function Skeleton({ className = '', dark = false }) {
  return (
    <div
      className={`animate-pulse rounded-[8px] ${dark ? 'bg-[#14241D]' : 'bg-[#E6ECE4]'} ${className}`}
      aria-hidden="true"
    />
  )
}

export function EmptyState({ title = 'No data available', description = '', dark = false }) {
  return (
    <div
      className={`flex flex-col items-center justify-center text-center p-8 rounded-[12px] border ${
        dark
          ? 'bg-[#101C17] border-[#1F3A2D] text-[#E6F2EA]'
          : 'bg-white border-[#E3EAE0] text-[#16231C]'
      }`}
    >
      <Inbox size={26} className={dark ? 'text-[#8FA699] mb-2' : 'text-[#5B6B61] mb-2'} />
      <p className="text-sm font-semibold">{title}</p>
      {description && (
        <p className={`text-xs mt-1 max-w-xs ${dark ? 'text-[#8FA699]' : 'text-[#5B6B61]'}`}>
          {description}
        </p>
      )}
    </div>
  )
}

export function ErrorState({ message = 'Something went wrong', onRetry, dark = false }) {
  return (
    <div
      role="alert"
      className={`flex flex-col items-center justify-center text-center p-8 rounded-[12px] border ${
        dark
          ? 'bg-[#101C17] border-[#EF4444]/40 text-[#E6F2EA]'
          : 'bg-white border-[#FECACA] text-[#16231C]'
      }`}
    >
      <AlertCircle size={26} className="text-[#EF4444] mb-2" />
      <p className="text-sm font-semibold">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-3 px-3 py-1.5 rounded-[8px] text-xs font-semibold bg-[#1F7A4A] text-white hover:bg-[#18623B]"
        >
          Retry
        </button>
      )}
    </div>
  )
}

export function Toast({ message, tone = 'success', onClose }) {
  if (!message) return null
  const isError = tone === 'error'
  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed bottom-5 right-5 z-50 flex items-center gap-2.5 px-4 py-3 rounded-[10px] shadow-lg border text-xs font-semibold transition-transform ${
        isError
          ? 'bg-[#2A1215] border-[#EF4444]/50 text-[#FCA5A5]'
          : 'bg-[#101C17] border-[#22C55E]/50 text-[#E6F2EA]'
      }`}
    >
      {isError ? (
        <AlertCircle size={15} className="text-[#EF4444] shrink-0" />
      ) : (
        <CheckCircle2 size={15} className="text-[#22C55E] shrink-0" />
      )}
      <span>{message}</span>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          className="ml-1 opacity-70 hover:opacity-100"
          aria-label="Dismiss notification"
        >
          <X size={13} />
        </button>
      )}
    </div>
  )
}

export function ProgressBar({ value = 0, label, showPercent = true, color = '#22C55E', dark = true }) {
  const pct = Math.max(0, Math.min(100, Number(value) || 0))
  return (
    <div className="w-full">
      {(label || showPercent) && (
        <div className="flex items-center justify-between text-[11px] mb-1.5">
          {label && <span className={dark ? 'text-[#8FA699]' : 'text-[#5B6B61]'}>{label}</span>}
          {showPercent && (
            <span className="font-semibold tabular-nums" style={{ color }}>
              {pct}%
            </span>
          )}
        </div>
      )}
      <div className={`h-1.5 w-full rounded-full overflow-hidden ${dark ? 'bg-[#1A2E25]' : 'bg-[#E3EAE0]'}`}>
        <div
          className="h-full rounded-full transition-all duration-300"
          style={{ width: `${pct}%`, backgroundColor: color }}
        />
      </div>
    </div>
  )
}

export function Stepper({ steps = [] }) {
  return (
    <div className="flex items-center justify-between gap-1.5 w-full">
      {steps.map((step, idx) => {
        const active = step.state === 'active'
        const done = step.state === 'done'
        const IconComp = step.icon
        return (
          <div key={step.label} className="flex items-center flex-1 min-w-0">
            <div className="flex flex-col items-center text-center flex-1 min-w-0">
              <div
                className={`w-10 h-10 rounded-[10px] flex items-center justify-center border transition-colors ${
                  active
                    ? 'bg-[#F5B301]/15 border-[#F5B301] text-[#F5B301]'
                    : done
                      ? 'bg-[#22C55E]/15 border-[#22C55E]/50 text-[#22C55E]'
                      : 'bg-[#14241D] border-[#1F3A2D] text-[#8FA699]'
                }`}
              >
                {IconComp && <IconComp size={16} strokeWidth={1.9} />}
              </div>
              <span
                className={`mt-1.5 text-[10px] font-medium truncate max-w-full ${
                  active ? 'text-[#E6F2EA] font-semibold' : 'text-[#8FA699]'
                }`}
              >
                {step.label}
              </span>
            </div>
            {idx < steps.length - 1 && (
              <div
                className={`h-[1px] w-4 shrink-0 -mt-4 ${
                  done ? 'bg-[#22C55E]/60' : active ? 'bg-[#F5B301]/60' : 'bg-[#1F3A2D]'
                }`}
                aria-hidden="true"
              />
            )}
          </div>
        )
      })}
    </div>
  )
}

export function SampleBadge({ dark = false }) {
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
        dark
          ? 'bg-[#F5B301]/10 border-[#F5B301]/30 text-[#F5B301]'
          : 'bg-[#FAF4DF] border-[#D6C38F] text-[#80672C]'
      }`}
    >
      Sample data
    </span>
  )
}
