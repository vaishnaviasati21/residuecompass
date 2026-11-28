import { NavLink, useNavigate } from 'react-router-dom'
import { LayoutGrid, MapPin, Flame, Route, Bell, Settings } from 'lucide-react'
import CompassLogo from '../ui/CompassLogo.jsx'
import { useAuth } from '../../lib/auth.jsx'

const RAIL_NAV = [
  { to: '/officer', label: 'Command Center', icon: LayoutGrid, end: true },
  { to: '/officer/villages', label: 'Village Intelligence', icon: MapPin },
  { to: '/officer/burn', label: 'Burn Monitoring', icon: Flame },
  { to: '/officer/matches', label: 'Match Operations', icon: Route },
]

export default function DarkShell({ title, headerRight, children }) {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  const initials = (user?.name || 'RC')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

  return (
    <div className="min-h-screen bg-[#0B1411] text-[#E6F2EA] flex flex-col md:flex-row">
      {/* Slim 56px Icon Rail */}
      <aside className="hidden md:flex w-[56px] shrink-0 bg-[#0E1A15] border-r border-[#1F3A2D] flex-col items-center py-3 sticky top-0 h-screen">
        <NavLink to="/officer" title="Residue Compass Exchange" className="mb-5">
          <CompassLogo size={32} variant="dark" />
        </NavLink>

        <nav className="flex flex-col items-center gap-2 flex-1" aria-label="Dark workspace navigation">
          {RAIL_NAV.map((item) => {
            const IconComp = item.icon
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                title={item.label}
                aria-label={item.label}
                className={({ isActive }) =>
                  `w-9 h-9 rounded-[10px] flex items-center justify-center transition-colors ${
                    isActive
                      ? 'bg-[#22C55E]/15 text-[#22C55E] border border-[#22C55E]/40'
                      : 'text-[#8FA699] hover:text-[#E6F2EA] hover:bg-[#14241D]'
                  }`
                }
              >
                <IconComp size={17} strokeWidth={1.9} />
              </NavLink>
            )
          })}
        </nav>

        <div className="flex flex-col items-center gap-2.5 pt-3 border-t border-[#1F3A2D]">
          <button
            type="button"
            className="w-8 h-8 rounded-[8px] flex items-center justify-center text-[#8FA699] hover:text-[#E6F2EA] hover:bg-[#14241D]"
            aria-label="Alerts"
          >
            <Bell size={15} />
          </button>
          <button
            type="button"
            onClick={() => { logout(); navigate('/login') }}
            className="w-8 h-8 rounded-[8px] flex items-center justify-center text-[#8FA699] hover:text-[#E6F2EA] hover:bg-[#14241D]"
            aria-label="Sign out"
            title="Sign out"
          >
            <Settings size={15} />
          </button>
          <button
            type="button"
            onClick={() => { logout(); navigate('/login') }}
            title={`${user?.name || 'Officer'} — Click to sign out`}
            className="w-8 h-8 rounded-full bg-[#1F3A2D] text-[#E6F2EA] text-[10px] font-bold flex items-center justify-center border border-[#22C55E]/40"
          >
            {initials}
          </button>
        </div>
      </aside>

      {/* Main Workspace */}
      <div className="flex-1 min-w-0 flex flex-col pb-16 md:pb-0">
        <header className="h-[54px] px-4 lg:px-5 flex items-center justify-between border-b border-[#1F3A2D] bg-[#0B1411]/95 backdrop-blur-sm sticky top-0 z-20">
          <div className="flex items-center gap-2.5">
            <div className="md:hidden">
              <CompassLogo size={26} variant="dark" />
            </div>
            <h1 className="text-[14px] lg:text-[15px] font-bold tracking-[0.06em] uppercase text-[#E6F2EA]">
              {title}
            </h1>
          </div>
          <div className="flex items-center gap-2">{headerRight}</div>
        </header>

        <main className="flex-1 p-3 lg:p-4 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Nav */}
      <nav
        className="md:hidden fixed bottom-0 inset-x-0 z-30 h-14 bg-[#0E1A15]/95 backdrop-blur-md border-t border-[#1F3A2D] grid grid-cols-4 px-1"
        aria-label="Mobile dark navigation"
      >
        {RAIL_NAV.map((item) => {
          const IconComp = item.icon
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold ${
                  isActive ? 'text-[#22C55E]' : 'text-[#8FA699]'
                }`
              }
            >
              <IconComp size={16} />
              <span className="truncate max-w-[74px]">{item.label.split(' ')[0]}</span>
            </NavLink>
          )
        })}
      </nav>
    </div>
  )
}
