import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { AlertTriangle, Database } from 'lucide-react'
import { SunehriShell } from '../components/layout/SunehriShell.jsx'
import { DataSourceBadge } from '../components/ui/Badges.jsx'
import { ErrorBanner, Skeleton } from '../components/ui/Feedback.jsx'
import { api } from '../lib/api.js'

export default function ProvenancePage() {
  const { t } = useTranslation()
  const provQ = useQuery({ queryKey: ['provenance'], queryFn: api.provenance })
  const data = provQ.data

  return (
    <SunehriShell title={t('provenance.title')}>
      {provQ.error && <ErrorBanner error={provQ.error} onRetry={provQ.refetch} />}

      {provQ.isLoading ? (
        <Skeleton className="h-64" />
      ) : data ? (
        <div className="space-y-4">
          <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-4 text-xs text-amber-200 flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 shrink-0 text-[#F5B301]" />
            <div>
              <div className="font-bold text-sm text-amber-100">{data.pilot_scope}</div>
              <p className="mt-1">{data.ground_truth_warning}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {data.sources.map((src) => (
              <div key={src.name} className="glass-panel p-4 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Database className="h-4 w-4 text-[#22C55E] shrink-0" />
                    <h2 className="text-sm font-bold text-[#E6F2EA]">{src.name}</h2>
                  </div>
                  <DataSourceBadge source={src.is_simulated ? 'simulated' : src.category} />
                </div>
                <div className="text-[11px] text-[#F5B301] font-semibold">
                  {t('provenance.period', { period: src.period })}
                </div>
                <p className="text-xs text-[#8FA699] leading-relaxed">{src.limitations}</p>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </SunehriShell>
  )
}
