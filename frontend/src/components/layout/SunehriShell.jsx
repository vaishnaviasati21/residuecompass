import { useState } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import {
  ArrowLeftRight,
  BarChart3,
  Bell,
  Building2,
  CalendarClock,
  CheckSquare,
  Flame,
  Gauge,
  Globe,
  IndianRupee,
  LayoutDashboard,
  LogOut,
  MapPin,
  MessageSquare,
  Search,
  Settings,
  SlidersHorizontal,
} from 'lucide-react'
import heroBg from '../../assets/hero.png'
import { api } from '../../lib/api.js'
import { useAuth } from '../../lib/auth.jsx'
import { setLanguage } from '../../i18n/index.js'
import { SunehriLogo } from '../ui/SunehriLogo.jsx'

export function SunehriShell({
  title = null,
  children,
  provenanceLabel = 'Provenance: Model / Satellite',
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
          { to: '/officer', label: 'Dashboard', sublabel: 'Command Center', icon: LayoutDashboard, end: true },
          { to: '/officer/villages', label: 'Villages', icon: MapPin },
          { to: '/officer/predictions', label: 'Predictions', icon: BarChart3 },
          { to: '/officer/decisions', label: 'Decisions', icon: CheckSquare },
          { to: '/officer/exchange', label: 'Exchange', sublabel: 'Match Operations', icon: ArrowLeftRight },
          { to: '/officer/burn', label: 'Burn Verification', sublabel: 'Risk Monitoring', icon: Flame },
          { to: '/officer/notifications', label: 'Notifications', icon: Bell, badge: notifCount },
          { to: '/officer/operations', label: 'Operations', sublabel: 'Admin & Provenance', icon: SlidersHorizontal },
          { to: '/officer/settings', label: 'Settings', icon: Settings },
        ]
      : role === 'farmer'
        ? [
            { to: '/farmer', label: 'My Field', sublabel: 'ਮੇਰਾ ਖੇਤ', icon: LayoutDashboard, end: true },
            { to: '/farmer/villages', label: 'Villages', icon: MapPin },
            { to: '/farmer/predictions', label: 'Predictions', icon: BarChart3 },
            { to: '/farmer/decisions', label: 'Decisions', icon: CheckSquare },
            { to: '/farmer/exchange', label: 'Exchange', icon: ArrowLeftRight },
            { to: '/farmer/burn', label: 'Burn Verification', icon: Flame },
            { to: '/farmer/earnings', label: 'Pickup & Earnings', icon: IndianRupee },
            { to: '/farmer/messages', label: 'Messages', sublabel: 'SMS/WhatsApp', icon: MessageSquare },
            { to: '/farmer/settings', label: 'Settings', icon: Settings },
          ]
        : [
            { to: '/buyer/dashboard', label: 'Dashboard', sublabel: 'Command Center', icon: LayoutDashboard },
            { to: '/buyer/villages', label: 'Villages', icon: MapPin },
            { to: '/buyer/exchange', label: 'Exchange', icon: ArrowLeftRight },
            { to: '/buyer/burn', label: 'Burn Verification', icon: Flame },
            { to: '/buyer', label: 'Buyer Portal', sublabel: 'Supply & Logistics', icon: Building2, end: true },
            { to: '/buyer/schedule', label: 'Supply Schedule', icon: CalendarClock },
            { to: '/buyer/capacity', label: 'Plant Capacity', icon: Gauge },
            { to: '/buyer/notifications', label: 'Notifications', icon: Bell, badge: notifCount },
            { to: '/buyer/settings', label: 'Settings', icon: Settings },
          ]

  const health = healthQuery.data

  const handleLogout = async () => {
    await logout()
    navigate('/login')
  }

  const roleSubtitle =
    role === 'officer'
      ? 'District Official'
      : role === 'farmer'
        ? user?.village_id || 'Village Farmer'
        : 'Off-Taker Plant'

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] flex">
      {/* Desktop Left Sidebar */}
      <aside className="hidden md:flex md:w-[var(--sidebar-width)] md:flex-col md:fixed md:inset-y-0 bg-[var(--bg-sidebar)] border-r border-[var(--border-subtle)] z-30">
        <div className="px-4 pt-4 pb-3.5 border-b border-[var(--border-subtle)]/70 flex flex-col items-center text-center">
          <SunehriLogo size={42} showText={false} />
          <div className="mt-1 text-[20px] font-extrabold tracking-[0.06em] text-[var(--accent-green-bright)] leading-none">
            SUNEHRI
          </div>
          <div className="mt-1 text-[10px] text-[var(--text-muted)] tracking-wide">
            Predict. Decide. Match. Verify.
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
                  <>
                    <span className="flex items-center gap-2.5 min-w-0">
                      {isActive ? (
                        <span className="h-6 w-6 rounded-md bg-[var(--accent-green)] text-[#07150D] flex items-center justify-center shrink-0">
                          <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                        </span>
                      ) : (
                        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                      )}
                      <span className="flex flex-col min-w-0 leading-tight">
                        <span className="truncate">{item.label}</span>
                        {isActive && item.sublabel && (
                          <span className="text-[10px] font-normal text-[#A7D7BA] truncate">
                            {item.sublabel}
                          </span>
                        )}
                      </span>
                    </span>
                    {item.badge > 0 && (
                      <span className="rounded-full bg-[var(--accent-red)] px-1.5 py-0.5 text-[10px] font-bold text-white tabular-nums">
                        {item.badge > 99 ? '99+' : item.badge}
                      </span>
                    )}
                  </>
                )}
              </NavLink>
            )
          })}
        </nav>

        {/* Bottom faded field tagline */}
        <div className="relative h-20 overflow-hidden border-t border-[var(--border-subtle)]/70 px-4 py-3 flex items-center justify-center text-center">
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
            Towards a Cleaner &amp;
            <br />
            Greener India
          </p>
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
                  <span>{user?.village_id || 'Assigned Village'}</span>
                </span>
              ) : role === 'buyer' ? (
                <>
                  <span className="hidden sm:inline-flex items-center gap-1.5 h-9 rounded-full border border-[var(--border-pill)] bg-[#101C17]/85 px-3 text-xs text-[var(--text-primary)]">
                    <Globe className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
                    <span>Punjab</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 h-9 rounded-full border border-[var(--border-pill)] bg-[#101C17]/85 px-3 text-xs text-[var(--text-primary)]">
                    <Building2 className="h-3.5 w-3.5 text-[var(--accent-blue)]" aria-hidden="true" />
                    <span>{user?.buyer_id || 'Off-Taker Facility'}</span>
                  </span>
                </>
              ) : (
                <>
                  <span className="hidden sm:inline-flex items-center gap-1.5 h-9 rounded-full border border-[var(--border-pill)] bg-[#101C17]/85 px-3 text-xs text-[var(--text-primary)]">
                    <Globe className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
                    <span>Punjab</span>
                  </span>
                  {onDistrictChange !== null && (
                    <select
                      aria-label={t('common.district')}
                      value={districtFilter}
                      onChange={(e) => onDistrictChange(e.target.value)}
                      className="h-9 rounded-full border border-[var(--border-pill)] bg-[#101C17]/85 px-3 text-xs text-[var(--text-primary)] focus:border-[var(--accent-green)] focus:outline-none"
                    >
                      <option value="">Sangrur (585) / Tarn Taran (493)</option>
                      <option value="Sangrur">Sangrur (585)</option>
                      <option value="Tarn Taran">Tarn Taran (493)</option>
                    </select>
                  )}
                </>
              )}

              <span className="hidden lg:inline-flex items-center h-9 rounded-full border border-[var(--border-pill)] bg-[#101C17]/85 px-3 text-xs text-[var(--text-secondary)]">
                Kharif 2025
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
                  <option value="HIGH">HIGH</option>
                  <option value="MEDIUM">MEDIUM</option>
                  <option value="LOW">LOW</option>
                </select>
              )}
            </div>

            {/* Right status & user controls */}
            <div className="flex items-center gap-2">
              {role === 'farmer' && (
                <div className="hidden sm:inline-flex items-center h-9 rounded-full border border-[var(--border-pill)] bg-[#101C17]/85 px-1.5 gap-1 text-xs">
                  {[
                    { code: 'pa', label: 'ਪੰਜਾਬੀ' },
                    { code: 'hi', label: 'हिन्दी' },
                    { code: 'en', label: 'English' },
                  ].map((lng) => (
                    <button
                      key={lng.code}
                      type="button"
                      onClick={() => setLanguage(lng.code)}
                      className={`px-2.5 py-1 rounded-full font-semibold transition-colors ${
                        i18n.language === lng.code
                          ? 'bg-[#163D27] text-[var(--accent-green-bright)]'
                          : 'text-[var(--text-muted)] hover:text-white'
                      }`}
                    >
                      {lng.label}
                    </button>
                  ))}
                </div>
              )}

              <span className="inline-flex items-center gap-1.5 h-9 rounded-full border border-[#22C55E]/35 bg-[#133322]/90 px-3 text-xs font-semibold text-[#D7F7E3]">
                <span
                  className={`h-2 w-2 rounded-full ${
                    health?.status === 'ok' ? 'bg-[var(--accent-green)]' : 'bg-[var(--accent-red)]'
                  }`}
                />
                <span>{health?.status === 'ok' ? 'System Online' : 'Offline'}</span>
              </span>

              {health?.demo_mode && (
                <span className="inline-flex items-center gap-1.5 h-9 rounded-full border border-[#FF8A1F]/40 bg-[#3A2210]/90 px-3 text-xs font-semibold text-[#FCD34D]">
                  <span className="h-2 w-2 rounded-full bg-[var(--accent-orange)]" />
                  <span>Demo Mode: Active</span>
                </span>
              )}

              {role !== 'farmer' && !health?.demo_mode && (
                <span className="hidden xl:inline-flex items-center h-9 rounded-full border border-[var(--border-pill)] bg-[#101C17]/85 px-3 text-[11px] text-[var(--text-secondary)]">
                  {provenanceLabel}
                </span>
              )}

              {role !== 'farmer' && (
                <NavLink
                  to={role === 'buyer' ? '/buyer/notifications' : '/officer/notifications'}
                  aria-label="Notifications"
                  className="relative h-9 w-9 rounded-full border border-[var(--border-pill)] bg-[#101C17]/85 flex items-center justify-center text-[var(--text-secondary)] hover:text-white"
                >
                  <Bell className="h-4 w-4" />
                  {notifCount > 0 && (
                    <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-[var(--accent-red)]" />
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
                  className="inline-flex items-center gap-2 h-9 rounded-full border border-[var(--border-pill)] bg-[#101C17]/85 pl-1.5 pr-3 text-xs hover:border-[var(--accent-green)]/50"
                >
                  <span className="h-6 w-6 rounded-full bg-[#1F7A4A] text-white font-bold flex items-center justify-center uppercase text-[11px]">
                    {(user?.name || 'U').slice(0, 1)}
                  </span>
                  <span className="hidden sm:flex flex-col items-start leading-none text-left">
                    <span className="font-semibold text-[var(--text-primary)] text-[11px]">{user?.name || role}</span>
                    <span className="text-[9px] text-[var(--text-muted)]">{roleSubtitle}</span>
                  </span>
                </button>

                {menuOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 mt-2 w-56 rounded-xl border border-[var(--border-subtle)] bg-[#101C17] p-3 shadow-2xl z-50 space-y-2.5 text-xs"
                  >
                    <div className="border-b border-[var(--border-subtle)] pb-2">
                      <div className="font-bold text-[var(--text-primary)]">{user?.name}</div>
                      <div className="text-[var(--text-muted)] uppercase text-[10px] tracking-wider">{user?.role}</div>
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
                              : 'bg-[#14241D] text-[var(--text-muted)] hover:text-white'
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

        <main className="flex-1 p-4 sm:p-5 space-y-4 max-w-[1440px] w-full mx-auto">
          {title && <h1 className="text-xl font-bold tracking-tight text-[var(--text-primary)]">{title}</h1>}
          {children}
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
              <span className="truncate max-w-[64px]">{item.label}</span>
            </NavLink>
          )
        })}
      </nav>
    </div>
  )
}
