import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { LogOut, UserCheck } from 'lucide-react'
import { SunehriShell } from '../components/layout/SunehriShell.jsx'
import { LanguageSwitcher } from '../components/LanguageSwitcher.jsx'
import { Card } from '../components/ui/Primitives.jsx'
import { useAuth } from '../lib/auth.jsx'

export default function SettingsPage() {
  const { t } = useTranslation()
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  const handleLogout = async () => {
    await logout()
    navigate('/login')
  }

  return (
    <SunehriShell title={t('settings.title')}>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
        <Card className="lg:col-span-6" title={t('settings.profileTitle')} hint="GET /auth/me">
          <div className="space-y-3 text-xs">
            <div className="flex items-center gap-3">
              <div className="h-12 w-12 rounded-full bg-[#163D27] border border-[#22C55E]/40 flex items-center justify-center text-[var(--accent-green)]">
                <UserCheck className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <div className="text-base font-bold text-white">{user?.name || '—'}</div>
                <div className="text-[var(--text-muted)] uppercase tracking-wider text-[11px]">
                  {user?.role ? t(`roles.${user.role}`) : '—'}
                </div>
              </div>
            </div>

            <div className="divide-y divide-[var(--border-subtle)]/60 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subcard)] px-3">
              <div className="py-2.5 flex justify-between">
                <span className="text-[var(--text-muted)]">{t('settings.userId')}</span>
                <span className="font-mono text-white">{user?.user_id || '—'}</span>
              </div>
              <div className="py-2.5 flex justify-between">
                <span className="text-[var(--text-muted)]">{t('settings.villageScope')}</span>
                <span className="font-semibold text-white">{user?.village_id || t('settings.allPilotVillages')}</span>
              </div>
              <div className="py-2.5 flex justify-between">
                <span className="text-[var(--text-muted)]">{t('settings.facilityScope')}</span>
                <span className="font-semibold text-white">{user?.buyer_id || '—'}</span>
              </div>
            </div>
          </div>
        </Card>

        <Card className="lg:col-span-6 justify-between" title={t('settings.languageSessionTitle')}>
          <div className="space-y-3 text-xs">
            <div className="text-[var(--text-muted)]">{t('settings.interfaceLanguage')}</div>
            <LanguageSwitcher variant="grid" />
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="w-full rounded-xl border border-red-500/40 bg-red-500/10 hover:bg-red-500/20 py-2.5 text-xs font-bold text-red-300 flex items-center justify-center gap-2"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>{t('nav.logout')}</span>
          </button>
        </Card>
      </div>
    </SunehriShell>
  )
}
