import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Bell } from 'lucide-react'
import { SunehriShell } from '../../components/layout/SunehriShell.jsx'
import { StatusChip } from '../../components/ui/Badges.jsx'
import { EmptyState, ErrorBanner, Skeleton } from '../../components/ui/Feedback.jsx'
import { api } from '../../lib/api.js'
import { formatDate } from '../../lib/format.js'

export default function NotificationsPage() {
  const { t } = useTranslation()
  const notifQ = useQuery({
    queryKey: ['notifications-list'],
    queryFn: () => api.notifications({ limit: 100, offset: 0 }),
  })

  const items = notifQ.data?.items || []

  return (
    <SunehriShell title={t('notifications.title')}>
      {notifQ.error && <ErrorBanner error={notifQ.error} onRetry={notifQ.refetch} />}

      <div className="glass-panel p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-[#E6F2EA] flex items-center gap-2">
            <Bell className="h-4 w-4 text-[#22C55E]" />
            <span>{t('notifications.dispatchedTitle', { count: notifQ.data?.total ?? items.length })}</span>
          </h2>
        </div>

        {notifQ.isLoading ? (
          <Skeleton className="h-64" />
        ) : items.length === 0 ? (
          <EmptyState title={t('notifications.empty')} />
        ) : (
          <div className="space-y-2.5">
            {items.map((n) => (
              <div
                key={n.id}
                className="rounded-xl border border-[#1F3A2D] bg-[#0E1A15] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-[#E6F2EA]">
                      {n.match_id || t('notifications.itemFallback', { id: n.id })}
                    </span>
                    <span className="rounded bg-[#14241D] px-1.5 py-0.5 text-[10px] uppercase text-[#8FA699]">
                      {n.channel} · {n.language}
                    </span>
                  </div>
                  <p className="text-[#C6DCD0]">{n.body}</p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <StatusChip status={n.status} />
                  <span className="text-[11px] text-[#8FA699]">{formatDate(n.sent_at)}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </SunehriShell>
  )
}
