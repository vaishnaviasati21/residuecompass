import { NavLink, useNavigate } from 'react-router-dom'
import {
  LayoutGrid,
  MapPin,
  Flame,
  Route,
  Settings,
  HelpCircle,
  Bell,
  LogOut,
} from 'lucide-react'
import CompassLogo from '../ui/CompassLogo.jsx'
import { useAuth } from '../../lib/auth.jsx'

const OFFICER_NAV = [
  { to: '/officer', label: 'Command Center', icon: LayoutGrid, end: true },
  { to: '/officer/villages', label: 'Village Intelligence', icon: MapPin },
  { to: '/officer/burn', label: 'Burn Monitoring', icon: Flame },
  { to: '/officer/matches', label: 'Match Operations', icon: Route },
]

export default function LightShell({
  title,
  topbarRight,
  children,
  navItems = OFFICER_NAV,
  footerNote,
}) {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  const initials = (user?.name || 'RC')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  return (
    <div className="min-h-screen bg-[#F4F7F1] text-[#16231C] flex flex-col md:flex-row">
      {/* Desktop / Tablet Sidebar: 200px at >=1024px, 68px icon-only at md */}
      <aside className="hidden md:flex md:w-[68px] lg:w-[200px] shrink-0 bg-white border-r border-[#E3EAE0] flex-col sticky top-0 h-screen py-4 px-2.5 lg:px-3">
        <div className="flex items-center gap-2.5 px-1.5 mb-6">
          <CompassLogo size={32} variant="light" />
          <div className="hidden lg:flex flex-col leading-[1.05]">
            <span className="text-[11px] font-extrabold tracking-[0.04em] text-[#12301F] uppercase">
              Residue Compass
            </span>
            <span className="text-[9px] font-semibold tracking-[0.14em] text-[#5B6B61] uppercase mt-0.5">
              Exchange
            </span>
          </div>
        </div>

        <nav className="flex flex-col gap-1 flex-1" aria-label="Primary navigation">
          {navItems.map((item) => {
            const IconComp = item.icon
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex items-center justify-center lg:justify-start gap-2.5 px-2.5 py-2.5 rounded-[10px] text-[12.5px] font-semibold transition-colors ${
                    isActive
                      ? 'bg-[#1F7A4A] text-white shadow-xs'
                      : 'text-[#5B6B61] hover:bg-[#EFF4EC] hover:text-[#16231C]'
                  }`
                }
              >
                <IconComp size={16} strokeWidth={1.9} className="shrink-0" aria-hidden="true" />
                <span className="hidden lg:inline truncate">{item.label}</span>
              </NavLink>
            )
          })}
        </nav>

        <div className="pt-3 border-t border-[#E3EAE0] flex flex-col gap-1">
          <button
            type="button"
            onClick={handleLogout}
            className="flex items-center justify-center lg:justify-start gap-2.5 px-2.5 py-2 rounded-[10px] text-[12px] font-medium text-[#5B6B61] hover:bg-[#EFF4EC] hover:text-[#16231C]"
            title="Settings / Switch account"
          >
            <Settings size={15} strokeWidth={1.8} />
            <span className="hidden lg:inline">Settings</span>
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="flex items-center justify-center lg:justify-start gap-2.5 px-2.5 py-2 rounded-[10px] text-[12px] font-medium text-[#5B6B61] hover:bg-[#EFF4EC] hover:text-[#16231C]"
            title="Sign out"
          >
            <HelpCircle size={15} strokeWidth={1.8} />
            <span className="hidden lg:inline">Help &amp; Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col pb-16 md:pb-0">
        <header className="h-[58px] px-4 lg:px-6 flex items-center justify-between border-b border-[#E3EAE0]/70 bg-[#F4F7F1]/90 backdrop-blur-sm sticky top-0 z-20">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="md:hidden">
              <CompassLogo size={28} variant="light" />
            </div>
            <h1 className="text-[18px] lg:text-[21px] font-bold tracking-tight text-[#16231C] truncate">
              {title}
            </h1>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {topbarRight}
            <button
              type="button"
              className="w-8 h-8 rounded-full bg-white border border-[#E3EAE0] flex items-center justify-center text-[#5B6B61] hover:text-[#16231C]"
              aria-label="Notifications"
            >
              <Bell size={14} />
            </button>
            <button
              type="button"
              onClick={handleLogout}
              title={`${user?.name || 'User'} (${user?.role || ''}) — Click to sign out`}
              className="w-8 h-8 rounded-full bg-[#12301F] text-white text-[11px] font-bold flex items-center justify-center"
            >
              {initials}
            </button>
          </div>
        </header>

        <main className="flex-1 px-4 lg:px-6 py-4 max-w-[1440px] w-full mx-auto">
          {children}
          {footerNote && (
            <footer className="mt-4 pt-2 border-t border-[#E3EAE0] flex items-center justify-between text-[11px] text-[#5B6B61]">
              <span>{footerNote}</span>
            </footer>
          )}
        </main>
      </div>

      {/* Mobile Bottom Nav */}
      <nav
        className="md:hidden fixed bottom-0 inset-x-0 z-30 h-14 bg-white/95 backdrop-blur-md border-t border-[#E3EAE0] grid grid-cols-4 px-1"
        aria-label="Mobile navigation"
      >
        {navItems.map((item) => {
          const IconComp = item.icon
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold ${
                  isActive ? 'text-[#1F7A4A]' : 'text-[#5B6B61]'
                }`
              }
            >
              <IconComp size={16} />
              <span className="truncate max-w-[74px]">{item.label.split(' ')[0]}</span>
            </NavLink>
          )
        })}
        {navItems.length < 4 && (
          <button
            type="button"
            onClick={handleLogout}
            className="flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold text-[#5B6B61]"
          >
            <LogOut size={16} />
            <span>Sign out</span>
          </button>
        )}
      </nav>
    </div>
  )
}
