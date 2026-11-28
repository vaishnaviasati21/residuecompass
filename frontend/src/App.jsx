import { useEffect, useState } from 'react'
import { AuthProvider, useAuth, homeFor } from './lib/auth.jsx'
import Login from './pages/Login.jsx'
import AppShell from './components/layout/AppShell.jsx'
import CommandCenter from './pages/officer/CommandCenter.jsx'

function navigate(path) {
  window.location.hash = `#${path}`
}

function Router() {
  const { user } = useAuth()
  const [path, setPath] = useState(window.location.hash.slice(1) || '/login')

  useEffect(() => {
    const onHash = () => setPath(window.location.hash.slice(1) || '/login')
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  useEffect(() => {
    if (!user && path !== '/login') navigate('/login')
    if (user && path === '/login') navigate(homeFor(user.role))
  }, [user, path])

  if (path === '/login' || !user) return <Login onNavigate={navigate} />

  const placeholder = (title, detail, dark = false) => (
    <AppShell dark={dark} path={path} onNavigate={navigate}>
      <div className="coming-page"><span className="eyebrow">Residue Compass</span><h1>{title}</h1><p>{detail}</p><span className="sample-badge">Sample data</span></div>
    </AppShell>
  )

  if (path.startsWith('/officer')) {
    if (path === '/officer' || path === '/officer/') return <AppShell path={path} onNavigate={navigate}><CommandCenter /></AppShell>
    if (path.startsWith('/officer/intelligence')) return placeholder('Village Intelligence', 'Forecast, decision, assumptions and what-if pricing will appear here.')
    if (path === '/officer/burns') return placeholder('Burn Monitoring', 'Satellite observations, evidence and field actions will appear here.', true)
    if (path === '/officer/matches') return placeholder('Match Operations', 'Supply routes, buyer demand and dispatch operations will appear here.', true)
  }
  if (path.startsWith('/farmer')) return placeholder('Farmer Home', 'Your field’s best option and pickup plan will appear here.')
  if (path.startsWith('/buyer')) return placeholder('Buyer Portal', 'Assigned supply, pickup calendar and delivery status will appear here.')

  return placeholder('Page', 'This workspace is ready for the next stage.')
}

export default function App() {
  return <AuthProvider><Router /></AuthProvider>
}
