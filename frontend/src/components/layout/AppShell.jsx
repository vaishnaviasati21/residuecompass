import Icon from '../Icon.jsx'
import Logo from '../Logo.jsx'
import { useAuth } from '../../lib/auth.jsx'

const links = [
  { path: '/officer', label: 'Command Center', icon: 'grid' },
  { path: '/officer/intelligence/PB-SNG-0142', label: 'Village Intelligence', icon: 'village' },
  { path: '/officer/burns', label: 'Burn Monitoring', icon: 'flame' },
  { path: '/officer/matches', label: 'Match Operations', icon: 'route' },
]

export default function AppShell({ children, dark = false, onNavigate, path }) {
  const { user, logout } = useAuth()
  return (
    <div className={`app-shell ${dark ? 'theme-dark' : ''}`}>
      <aside className="sidebar">
        <Logo compact={!dark} />
        <nav aria-label="Primary navigation">
          {links.map(link => (
            <button key={link.path} className={path === link.path || (link.path === '/officer' && path === '/officer') ? 'nav-link active' : 'nav-link'} onClick={() => onNavigate(link.path)} title={link.label}>
              <Icon name={link.icon} /><span>{link.label}</span>
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <button className="nav-link" onClick={() => onNavigate('/officer/messages')}><Icon name="message" /><span>Messages</span></button>
          <button className="nav-link" onClick={() => onNavigate('/officer/assumptions')}><Icon name="settings" /><span>Assumptions</span></button>
        </div>
      </aside>
      <div className="main-column">
        <header className="topbar">
          <div className="topbar-title">
            <span className="district-dot"></span>
            <strong>Residue Command</strong>
            <span className="muted">Punjab pilot</span>
          </div>
          <div className="topbar-actions">
            <button className="icon-button" aria-label="Search"><Icon name="search" /></button>
            <button className="icon-button notification" aria-label="Notifications"><Icon name="bell" /><i></i></button>
            <select aria-label="District filter" className="district-select" defaultValue="All districts">
              <option>All districts</option>
              <option>Sangrur</option>
              <option>Tarn Taran</option>
            </select>
            <div className="profile">
              <span className="avatar">{user?.name?.charAt(0) || 'O'}</span>
              <span><strong>{user?.name || 'Officer'}</strong><small>Officer</small></span>
            </div>
            <button className="icon-button" onClick={logout} aria-label="Log out"><Icon name="logout" /></button>
          </div>
        </header>
        <main className={dark ? 'page page-dark' : 'page'}>{children}</main>
      </div>
    </div>
  )
}
