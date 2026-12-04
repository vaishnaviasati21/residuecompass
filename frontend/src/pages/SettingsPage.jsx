import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { LogOut, UserCheck } from 'lucide-react'
import { SunehriShell } from '../components/layout/SunehriShell.jsx'
import { Card } from '../components/ui/Primitives.jsx'
import { setLanguage } from '../i18n/index.js'
import { useAuth } from '../lib/auth.jsx'

export default function SettingsPage() {
  const { i18n, t } = useTranslation()
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  const handleLogout = async () => {
    await logout()
    navigate('/login')
  }

  return (
    <SunehriShell title="Settings & Account">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
        <Card className="lg:col-span-6" title="Account Profile" hint="GET /auth/me">
          <div className="space-y-3 text-xs">
            <div className="flex items-center gap-3">
              <div className="h-12 w-12 rounded-full bg-[#163D27] border border-[#22C55E]/40 flex items-center justify-center text-[var(--accent-green)]">
                <UserCheck className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <div className="text-base font-bold text-white">{user?.name || 'User'}</div>
                <div className="text-[var(--text-muted)] uppercase tracking-wider text-[11px]">{user?.role}</div>
              </div>
            </div>

            <div className="divide-y divide-[var(--border-subtle)]/60 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subcard)] px-3">
              <div className="py-2.5 flex justify-between">
                <span className="text-[var(--text-muted)]">User ID</span>
                <span className="font-mono text-white">{user?.user_id || '—'}</span>
              </div>
              <div className="py-2.5 flex justify-between">
                <span className="text-[var(--text-muted)]">Village Scope</span>
                <span className="font-semibold text-white">{user?.village_id || 'All Pilot Villages'}</span>
              </div>
              <div className="py-2.5 flex justify-between">
                <span className="text-[var(--text-muted)]">Facility Scope</span>
                <span className="font-semibold text-white">{user?.buyer_id || '—'}</span>
              </div>
            </div>
          </div>
        </Card>

        <Card className="lg:col-span-6 justify-between" title="Language & Session">
          <div className="space-y-3 text-xs">
            <div className="text-[var(--text-muted)]">Interface Language</div>
            <div className="grid grid-cols-3 gap-2">
              {[
                { code: 'en', label: 'English' },
                { code: 'hi', label: 'हिन्दी' },
                { code: 'pa', label: 'ਪੰਜਾਬੀ' },
              ].map((lng) => (
                <button
                  key={lng.code}
                  type="button"
                  onClick={() => setLanguage(lng.code)}
                  className={`rounded-xl py-2.5 font-semibold border transition-colors ${
                    i18n.language === lng.code
                      ? 'bg-[#1E6B43] border-[var(--accent-green)] text-white'
                      : 'bg-[var(--bg-subcard)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-white'
                  }`}
                >
                  {lng.label}
                </button>
              ))}
            </div>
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
