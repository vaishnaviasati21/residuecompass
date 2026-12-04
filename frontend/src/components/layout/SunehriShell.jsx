import { useState } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import {
  ArrowLeftRight,
  Building2,
  Flame,
  Globe,
  LayoutDashboard,
  LogOut,
  MapPin,
  Search,
  Settings,
  SlidersHorizontal,
} from 'lucide-react'
import heroBg from '../../assets/hero.png'
import { api } from '../../lib/api.js'
import { useAuth } from '../../lib/auth.jsx'
import { LanguageSwitcher } from '../LanguageSwitcher.jsx'
import { SunehriLogo } from '../ui/SunehriLogo.jsx'

export function SunehriShell({
  title = null,
  children,
  provenanceKey = 'topbar.provenanceModel',
  searchValue = '',
  onSearchChange = null,
  districtFilter = '',
  onDistrictChange = null,
  confidenceFilter = '',
  onConfidenceChange = null,
}) {
  const { t } = useTranslation()
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [menuOpen, setMenuOpen] = useState(false)

  const healthQuery = useQuery({
    queryKey: ['health'],
    queryFn: api.health,
    staleTime: 30_000,
    retry: 0,
  })

  const role = user?.role || 'officer'
  const navItems =
    role === 'officer'
      ? [
          { to: '/officer', label: t('nav.dashboard'), sublabel: t('nav.dashboardSub'), icon: LayoutDashboard, end: true },
          { to: '/officer/villages', label: t('nav.villages'), icon: MapPin },
          { to: '/officer/burn', label: t('nav.burn'), sublabel: t('nav.burnSub'), icon: Flame },
          { to: '/officer/exchange', label: t('nav.exchange'), sublabel: t('nav.exchangeSub'), icon: ArrowLeftRight },
          { to: '/officer/settings', label: t('nav.settings'), icon: Settings },
        ]
      : role === 'farmer'
        ? [
            { to: '/farmer', label: t('nav.myField'), sublabel: t('nav.myFieldSub'), icon: LayoutDashboard, end: true },
            { to: '/farmer/settings', label: t('nav.settings'), icon: Settings },
          ]
        : [
            { to: '/buyer', label: t('nav.buyerPortal'), sublabel: t('nav.buyerPortalSub'), icon: Building2, end: true },
            { to: '/buyer/settings', label: t('nav.settings'), icon: Settings },
          ]

  const health = healthQuery.data

  const handleLogout = async () => {
    await logout()
    navigate('/login')
  }

  const roleSubtitle =
    role === 'officer'
      ? t('topbar.districtOfficial')
      : role === 'farmer'
        ? user?.village_id || t('topbar.villageFarmer')
        : t('topbar.offTakerPlant')

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] flex">
      {/* Desktop Left Sidebar */}
      <aside className="hidden md:flex md:w-[var(--sidebar-width)] md:flex-col md:fixed md:inset-y-0 bg-[var(--bg-sidebar)] border-r border-[var(--border-subtle)] z-30">
        <div className="px-4 pt-4 pb-3.5 border-b border-[var(--border-subtle)]/70 flex flex-col items-center text-center">
          <SunehriLogo size={42} showWordmark={false} />
          <div className="mt-1 text-[19px] font-extrabold tracking-[0.06em] text-[var(--accent-green-bright)] leading-none">
            {t('brand')}
          </div>
          <div className="mt-1 text-[10px] text-[var(--text-muted)] tracking-wide">
            {t('tagline')}
          </div>
        </div>

        <nav aria-label="Primary" className="flex-1 overflow-y-auto px-3 py-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-[13px] font-medium transition-all ${
                    isActive
                      ? 'bg-[linear-gradient(90deg,#1E6B43_0%,#133B26_100%)] text-white border border-[var(--border-active)] shadow-[var(--glow-active)]'
                      : 'text-[#9BB5A6] hover:bg-[#14241D] hover:text-[var(--text-primary)] border border-transparent'
                  }`
                }
              >
                {({ isActive }) => (
                  <span className="flex items-center gap-2.5 min-w-0">
                    {isActive ? (
                      <span className="h-6 w-6 rounded-md bg-[var(--accent-green)] text-[#07150D] flex items-center justify-center shrink-0">
                        <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>
                    ) : (
                      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    )}
                    <span className="flex flex-col min-w-0 leading-tight">
                      <span className="break-words">{item.label}</span>
                      {isActive && item.sublabel && (
                        <span className="text-[10px] font-normal text-[#A7D7BA] break-words">
                          {item.sublabel}
                        </span>
                      )}
                    </span>
                  </span>
                )}
              </NavLink>
            )
          })}
        </nav>

        {/* Bottom Admin Tools (Officer only) + Tagline */}
        <div className="border-t border-[var(--border-subtle)]/70">
          {role === 'officer' && (
            <div className="px-3 pt-2.5">
              <NavLink
                to="/officer/operations"
                className={({ isActive }) =>
                  `flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                    isActive
                      ? 'bg-[#163D27] text-white'
                      : 'text-[var(--text-muted)] hover:bg-[#14241D] hover:text-white'
                  }`
                }
              >
                <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{t('nav.operations')}</span>
              </NavLink>
            </div>
          )}
          <div className="relative h-16 overflow-hidden px-4 py-2.5 flex items-center justify-center text-center">
            <img
              src={heroBg}
              alt=""
              aria-hidden="true"
              className="absolute inset-0 h-full w-full object-cover opacity-15"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-[var(--bg-sidebar)] via-[var(--bg-sidebar)]/80 to-transparent"
            />
            <p className="relative z-10 text-[11px] leading-snug text-[#7C9487]">
              {t('footerTagline')}
            </p>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 md:pl-[var(--sidebar-width)] flex flex-col min-w-0 pb-16 md:pb-0">
        {/* Top Bar with misty farmland photo */}
        <header className="relative min-h-[72px] border-b border-[var(--border-subtle)] bg-[var(--bg-topbar)] flex items-center">
          <img
            src={heroBg}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 h-full w-full object-cover opacity-25 pointer-events-none"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#08110D]/90 via-[#0C1913]/65 to-[#08110D]/90 pointer-events-none"
          />

          <div className="relative z-10 w-full px-4 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
            {/* Left pills */}
            <div className="flex flex-wrap items-center gap-2 flex-1 min-w-0">
              {role === 'farmer' ? (
                <span className="inline-flex items-center gap-1.5 h-9 rounded-full border border-[var(--border-pill)] bg-[#101C17]/85 px-3 text-xs text-[var(--text-primary)]">
                  <MapPin className="h-3.5 w-3.5 text-[var(--accent-green)]" aria-hidden="true" />
                  <span>{user?.village_id || t('topbar.assignedVillage')}</span>
                </span>
              ) : role === 'buyer' ? (
                <span className="hidden sm:inline-flex items-center gap-1.5 h-9 rounded-full border border-[var(--border-pill)] bg-[#101C17]/85 px-3 text-xs text-[var(--text-primary)]">
                  <Globe className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
                  <span>{t('topbar.punjab')}</span>
                </span>
              ) : (
                <>
                  <span className="hidden sm:inline-flex items-center gap-1.5 h-9 rounded-full border border-[var(--border-pill)] bg-[#101C17]/85 px-3 text-xs text-[var(--text-primary)]">
                    <Globe className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
                    <span>{t('topbar.punjab')}</span>
                  </span>
                  {onDistrictChange !== null && (
                    <select
                      aria-label={t('common.district')}
                      value={districtFilter}
                      onChange={(e) => onDistrictChange(e.target.value)}
                      className="h-9 rounded-full border border-[var(--border-pill)] bg-[#101C17]/85 px-3 text-xs text-[var(--text-primary)] focus:border-[var(--accent-green)] focus:outline-none"
                    >
                      <option value="">{t('common.all_districts')}</option>
                      <option value="Sangrur">{t('common.sangrurCount')}</option>
                      <option value="Tarn Taran">{t('common.tarnTaranCount')}</option>
                    </select>
                  )}
                </>
              )}

              <span className="hidden lg:inline-flex items-center h-9 rounded-full border border-[var(--border-pill)] bg-[#101C17]/85 px-3 text-xs text-[var(--text-secondary)]">
                {t('common.season')}
              </span>

              {onSearchChange !== null && (
                <div className="relative w-full sm:w-44">
                  <Search className="h-3.5 w-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                  <input
                    type="search"
                    aria-label={t('common.search')}
                    value={searchValue}
                    onChange={(e) => onSearchChange(e.target.value)}
                    placeholder={t('common.search')}
                    className="w-full h-9 rounded-full border border-[var(--border-pill)] bg-[#101C17]/85 pl-8 pr-3 text-xs text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:border-[var(--accent-green)] focus:outline-none"
                  />
                </div>
              )}

              {onConfidenceChange !== null && (
                <select
                  aria-label={t('common.confidence')}
                  value={confidenceFilter}
                  onChange={(e) => onConfidenceChange(e.target.value)}
                  className="h-9 rounded-full border border-[var(--border-pill)] bg-[#101C17]/85 px-3 text-xs text-[var(--text-primary)] focus:border-[var(--accent-green)] focus:outline-none"
                >
                  <option value="">{t('common.all_confidence')}</option>
                  <option value="HIGH">{t('confidence.HIGH')}</option>
                  <option value="MEDIUM">{t('confidence.MEDIUM')}</option>
                  <option value="LOW">{t('confidence.LOW')}</option>
                </select>
              )}
            </div>

            {/* Right status & user controls */}
            <div className="flex items-center gap-2 flex-wrap">
              {(role === 'farmer' || role === 'buyer') && (
                <LanguageSwitcher variant="pill" />
              )}

              <span className="inline-flex items-center gap-1.5 h-9 rounded-full border border-[#22C55E]/35 bg-[#133322]/90 px-3 text-xs font-semibold text-[#D7F7E3]">
                <span
                  className={`h-2 w-2 rounded-full ${
                    health?.status === 'ok' ? 'bg-[var(--accent-green)]' : 'bg-[var(--accent-red)]'
                  }`}
                />
                <span>{health?.status === 'ok' ? t('topbar.systemOnline') : t('topbar.offline')}</span>
              </span>

              {health?.demo_mode && (
                <span className="inline-flex items-center gap-1.5 h-9 rounded-full border border-[#FF8A1F]/40 bg-[#3A2210]/90 px-3 text-xs font-semibold text-[#FCD34D]">
                  <span className="h-2 w-2 rounded-full bg-[var(--accent-orange)]" />
                  <span>{t('topbar.demoModeActive')}</span>
                </span>
              )}

              {role === 'officer' && !health?.demo_mode && (
                <span className="hidden xl:inline-flex items-center h-9 rounded-full border border-[var(--border-pill)] bg-[#101C17]/85 px-3 text-[11px] text-[var(--text-secondary)]">
                  {t(provenanceKey)}
                </span>
              )}

              {/* Avatar Menu */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setMenuOpen((v) => !v)}
                  aria-expanded={menuOpen}
                  aria-haspopup="menu"
                  className="inline-flex items-center gap-2 h-9 rounded-full border border-[var(--border-pill)] bg-[#101C17]/85 pl-1.5 pr-3 text-xs hover:border-[var(--accent-green)]/50"
                >
                  <span className="h-6 w-6 rounded-full bg-[#1F7A4A] text-white font-bold flex items-center justify-center uppercase text-[11px]">
                    {(user?.name || 'U').slice(0, 1)}
                  </span>
                  <span className="hidden sm:flex flex-col items-start leading-none text-left">
                    <span className="font-semibold text-[var(--text-primary)] text-[11px]">
                      {user?.name || t(`roles.${role}`)}
                    </span>
                    <span className="text-[9px] text-[var(--text-muted)]">{roleSubtitle}</span>
                  </span>
                </button>

                {menuOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 mt-2 w-60 rounded-xl border border-[var(--border-subtle)] bg-[#101C17] p-3 shadow-2xl z-50 space-y-2.5 text-xs"
                  >
                    <div className="border-b border-[var(--border-subtle)] pb-2">
                      <div className="font-bold text-[var(--text-primary)]">{user?.name}</div>
                      <div className="text-[var(--text-muted)] uppercase text-[10px] tracking-wider">
                        {t(`roles.${role}`)}
                      </div>
                    </div>
                    <LanguageSwitcher variant="grid" />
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

        <main className="flex-1 p-4 sm:p-5 space-y-4 max-w-[1440px] w-full mx-auto">
          {title && <h1 className="text-xl font-bold tracking-tight text-[var(--text-primary)]">{title}</h1>}
          {children}
          <footer className="pt-2 text-center text-[11px] text-[var(--text-muted)]">
            {t('common.prototypeNote')}
          </footer>
        </main>
      </div>

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 border-t border-[var(--border-subtle)] bg-[#0A1510]/95 backdrop-blur-md flex items-center justify-around px-1 py-1.5"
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
                  isActive ? 'text-[var(--accent-green)]' : 'text-[var(--text-muted)]'
                }`
              }
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              <span className="truncate max-w-[68px]" title={item.label}>
                {item.label}
              </span>
            </NavLink>
          )
        })}
      </nav>
    </div>
  )
}
