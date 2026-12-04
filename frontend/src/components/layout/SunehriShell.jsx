import { useState } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import {
  BarChart3,
  Bell,
  Building2,
  Calculator,
  Database,
  Flame,
  LayoutDashboard,
  LogOut,
  MapPin,
  Search,
  Settings,
  Sprout,
  Truck,
} from 'lucide-react'
import heroBg from '../../assets/hero.png'
import { api } from '../../lib/api.js'
import { useAuth } from '../../lib/auth.jsx'
import { setLanguage } from '../../i18n/index.js'
import { SunehriLogo } from '../ui/SunehriLogo.jsx'

export function SunehriShell({
  title,
  children,
  searchValue = '',
  onSearchChange = null,
  districtFilter = '',
  onDistrictChange = null,
  confidenceFilter = '',
  onConfidenceChange = null,
}) {
  const { t, i18n } = useTranslation()
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [menuOpen, setMenuOpen] = useState(false)

  const healthQuery = useQuery({
    queryKey: ['health'],
    queryFn: api.health,
    staleTime: 30_000,
    retry: 0,
  })

  const notifQuery = useQuery({
    queryKey: ['notifications-badge'],
    queryFn: () => api.notifications({ limit: 50 }),
    enabled: Boolean(user),
    staleTime: 30_000,
  })
  const notifCount = notifQuery.data?.items?.length || 0

  const role = user?.role || 'officer'
  const navItems =
    role === 'officer'
      ? [
          { to: '/officer', label: t('nav.dashboard'), icon: LayoutDashboard, end: true },
          { to: '/officer/villages', label: t('nav.villages'), icon: MapPin },
          { to: '/officer/predictions', label: t('nav.predictions'), icon: BarChart3 },
          { to: '/officer/economics', label: t('nav.economics'), icon: Calculator },
          { to: '/officer/matches', label: t('nav.matches'), icon: Truck },
          { to: '/officer/burn', label: t('nav.burns'), icon: Flame },
          { to: '/officer/notifications', label: t('nav.notifications'), icon: Bell, badge: notifCount },
          { to: '/officer/operations', label: t('nav.operations'), icon: Settings },
          { to: '/provenance', label: t('nav.provenance'), icon: Database },
        ]
      : role === 'farmer'
        ? [
            { to: '/farmer', label: t('nav.farmer_home'), icon: Sprout, end: true },
            { to: '/provenance', label: t('nav.provenance'), icon: Database },
          ]
        : [
            { to: '/buyer', label: t('nav.buyer_portal'), icon: Building2, end: true },
            { to: '/provenance', label: t('nav.provenance'), icon: Database },
          ]

  const health = healthQuery.data

  const handleLogout = async () => {
    await logout()
    navigate('/login')
  }

  return (
    <div className="min-h-screen bg-[#0B1411] text-[#E6F2EA] flex">
      {/* Desktop Left Sidebar */}
      <aside className="hidden md:flex md:w-60 md:flex-col md:fixed md:inset-y-0 bg-[#0D1813] border-r border-[#1F3A2D] z-30">
        <div className="px-5 py-5 border-b border-[#1A2F25]">
          <SunehriLogo size={34} />
        </div>

        <nav aria-label="Primary" className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex items-center justify-between gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all ${
                    isActive
                      ? 'bg-[#1F7A4A] text-white shadow-[0_0_16px_rgba(34,197,94,0.25)]'
                      : 'text-[#9BB5A6] hover:bg-[#14241D] hover:text-[#E6F2EA]'
                  }`
                }
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </span>
                {item.badge > 0 && (
                  <span className="rounded-full bg-[#EF4444] px-1.5 py-0.5 text-[10px] font-bold text-white tabular-nums">
                    {item.badge > 99 ? '99+' : item.badge}
                  </span>
                )}
              </NavLink>
            )
          })}
        </nav>

        {/* Faded farmland band at sidebar bottom */}
        <div className="relative h-24 overflow-hidden border-t border-[#1A2F25] px-4 py-3 flex flex-col justify-end">
          <img
            src={heroBg}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 h-full w-full object-cover opacity-25"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#0D1813] via-[#0D1813]/75 to-transparent"
          />
          <div className="relative z-10 flex items-center justify-between">
            <SunehriLogo size={22} />
            <span className="text-[10px] text-[#8FA699]">Kharif 2025</span>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 md:pl-60 flex flex-col min-w-0 pb-16 md:pb-0">
        {/* Top Bar with faded farmland photo */}
        <header className="relative border-b border-[#1F3A2D] bg-[#0E1A15]">
          <img
            src={heroBg}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 h-full w-full object-cover opacity-20 pointer-events-none"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#0B1411]/90 via-[#0E1A15]/75 to-[#0B1411]/90 pointer-events-none"
          />

          <div className="relative z-10 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-0">
              {onSearchChange !== null && (
                <div className="relative w-full sm:w-56">
                  <Search className="h-3.5 w-3.5 text-[#8FA699] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                  <input
                    type="search"
                    aria-label={t('common.search')}
                    value={searchValue}
                    onChange={(e) => onSearchChange(e.target.value)}
                    placeholder={t('common.search')}
                    className="w-full h-9 rounded-full border border-[#1F3A2D] bg-[#101C17]/90 pl-8 pr-3 text-xs text-[#E6F2EA] placeholder-[#8FA699] focus:border-[#22C55E] focus:outline-none"
                  />
                </div>
              )}

              {onDistrictChange !== null && (
                <select
                  aria-label={t('common.district')}
                  value={districtFilter}
                  onChange={(e) => onDistrictChange(e.target.value)}
                  className="h-9 rounded-full border border-[#1F3A2D] bg-[#101C17]/90 px-3 text-xs text-[#E6F2EA] focus:border-[#22C55E] focus:outline-none"
                >
                  <option value="">{t('common.all_districts')}</option>
                  <option value="Sangrur">Sangrur</option>
                  <option value="Tarn Taran">Tarn Taran</option>
                </select>
              )}

              <span className="hidden lg:inline-flex items-center h-9 rounded-full border border-[#1F3A2D] bg-[#101C17]/90 px-3 text-xs text-[#C6DCD0]">
                {t('common.season')}
              </span>

              {onConfidenceChange !== null && (
                <select
                  aria-label={t('common.confidence')}
                  value={confidenceFilter}
                  onChange={(e) => onConfidenceChange(e.target.value)}
                  className="h-9 rounded-full border border-[#1F3A2D] bg-[#101C17]/90 px-3 text-xs text-[#E6F2EA] focus:border-[#22C55E] focus:outline-none"
                >
                  <option value="">{t('common.all_confidence')}</option>
                  <option value="HIGH">HIGH</option>
                  <option value="MEDIUM">MEDIUM</option>
                  <option value="LOW">LOW</option>
                </select>
              )}
            </div>

            <div className="flex items-center gap-2.5">
              {/* Live / Demo chip */}
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#1F3A2D] bg-[#101C17]/90 px-3 py-1 text-xs font-semibold">
                <span
                  className={`h-2 w-2 rounded-full ${
                    health?.status === 'ok'
                      ? health.demo_mode
                        ? 'bg-[#F5B301]'
                        : 'bg-[#22C55E]'
                      : 'bg-[#EF4444]'
                  }`}
                />
                <span>
                  {health?.status === 'ok'
                    ? health.demo_mode
                      ? t('login.demo_mode')
                      : t('login.live_mode')
                    : 'Offline'}
                </span>
              </span>

              {role === 'officer' && (
                <NavLink
                  to="/officer/notifications"
                  aria-label="Notifications"
                  className="relative h-9 w-9 rounded-full border border-[#1F3A2D] bg-[#101C17]/90 flex items-center justify-center text-[#C6DCD0] hover:text-white"
                >
                  <Bell className="h-4 w-4" />
                  {notifCount > 0 && (
                    <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-[#EF4444]" />
                  )}
                </NavLink>
              )}

              {/* Avatar Menu */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setMenuOpen((v) => !v)}
                  aria-expanded={menuOpen}
                  aria-haspopup="menu"
                  className="inline-flex items-center gap-2 rounded-full border border-[#1F3A2D] bg-[#101C17]/90 pl-2 pr-3 py-1 text-xs hover:border-[#22C55E]/50"
                >
                  <span className="h-6 w-6 rounded-full bg-[#1F7A4A] text-white font-bold flex items-center justify-center uppercase">
                    {(user?.name || 'U').slice(0, 1)}
                  </span>
                  <span className="hidden sm:inline font-semibold text-[#E6F2EA]">{user?.name || 'User'}</span>
                </button>

                {menuOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 mt-2 w-56 rounded-xl border border-[#1F3A2D] bg-[#101C17] p-3 shadow-2xl z-50 space-y-2.5 text-xs"
                  >
                    <div className="border-b border-[#1A2F25] pb-2">
                      <div className="font-bold text-[#E6F2EA]">{user?.name}</div>
                      <div className="text-[#8FA699] uppercase text-[10px] tracking-wider">{user?.role}</div>
                    </div>
                    <div className="flex items-center justify-between gap-1">
                      {['en', 'hi', 'pa'].map((lng) => (
                        <button
                          key={lng}
                          type="button"
                          onClick={() => setLanguage(lng)}
                          className={`flex-1 rounded-lg py-1 font-semibold uppercase ${
                            i18n.language === lng
                              ? 'bg-[#1F7A4A] text-white'
                              : 'bg-[#14241D] text-[#8FA699] hover:text-white'
                          }`}
                        >
                          {lng}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="w-full flex items-center justify-center gap-2 rounded-lg border border-red-500/30 bg-red-500/10 py-1.5 font-semibold text-red-300 hover:bg-red-500/20"
                    >
                      <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{t('nav.logout')}</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 space-y-5 max-w-[1440px] w-full mx-auto">
          {title && <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#E6F2EA]">{title}</h1>}
          {children}
        </main>
      </div>

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 border-t border-[#1F3A2D] bg-[#0D1813]/95 backdrop-blur-md flex items-center justify-around px-1 py-1.5"
      >
        {navItems.slice(0, 5).map((item) => {
          const Icon = item.icon
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `flex flex-col items-center gap-0.5 px-2 py-1 rounded-lg text-[10px] font-medium ${
                  isActive ? 'text-[#22C55E]' : 'text-[#8FA699]'
                }`
              }
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              <span className="truncate max-w-[64px]">{item.label}</span>
            </NavLink>
          )
        })}
      </nav>
    </div>
  )
}
