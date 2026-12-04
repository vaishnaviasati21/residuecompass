import { AlertCircle, Inbox, RefreshCw } from 'lucide-react'
import { useTranslation } from 'react-i18next'

export function Skeleton({ className = 'h-6 w-full' }) {
  return <div className={`animate-pulse rounded-xl bg-[#1A2E25] ${className}`} aria-hidden="true" />
}

export function ErrorBanner({ error, onRetry }) {
  const { t } = useTranslation()
  if (!error) return null
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-500/35 bg-red-500/10 px-4 py-3 text-sm text-red-200"
    >
      <div className="flex items-center gap-2.5">
        <AlertCircle className="h-4 w-4 shrink-0 text-red-400" aria-hidden="true" />
        <span>{error.message || String(error)}</span>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-1.5 rounded-lg border border-red-400/40 bg-red-500/15 px-3 py-1 text-xs font-semibold text-red-100 hover:bg-red-500/25"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{t('common.retry')}</span>
        </button>
      )}
    </div>
  )
}

export function EmptyState({ title, subtitle }) {
  const { t } = useTranslation()
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#1F3A2D] bg-[#0E1A15]/60 px-6 py-10 text-center">
      <Inbox className="h-8 w-8 text-[#637D6F] mb-2" aria-hidden="true" />
      <p className="text-sm font-semibold text-[#C6DCD0]">{title || t('common.empty')}</p>
      {subtitle && <p className="mt-1 text-xs text-[#8FA699] max-w-md">{subtitle}</p>}
    </div>
  )
}
