import { Suspense, lazy } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useNavigate } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AuthProvider, homeFor, useAuth } from './lib/auth.jsx'
import Login from './pages/Login.jsx'
import RegisterInvite from './pages/RegisterInvite.jsx'
import { Skeleton } from './components/ui/Feedback.jsx'

const CommandCenter = lazy(() => import('./pages/officer/CommandCenter.jsx'))
const VillageIntelligence = lazy(() => import('./pages/officer/VillageIntelligence.jsx'))
const MatchOperations = lazy(() => import('./pages/officer/MatchOperations.jsx'))
const BurnMonitoring = lazy(() => import('./pages/officer/BurnMonitoring.jsx'))
const OperationsPage = lazy(() => import('./pages/officer/OperationsPage.jsx'))
const SettingsPage = lazy(() => import('./pages/SettingsPage.jsx'))
const FarmerHome = lazy(() => import('./pages/farmer/FarmerHome.jsx'))
const BuyerPortal = lazy(() => import('./pages/buyer/BuyerPortal.jsx'))

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
})

function RequireRole({ roles, children }) {
  const { user } = useAuth()
  if (!user) return <Navigate to="/login" replace />
  if (roles && !roles.includes(user.role)) return <Navigate to={homeFor(user.role)} replace />
  return children
}

function LoginRoute() {
  const { user } = useAuth()
  const navigate = useNavigate()
  if (user) return <Navigate to={homeFor(user.role)} replace />
  return <Login onNavigate={(to) => navigate(to)} />
}

function RegisterRoute() {
  const { user } = useAuth()
  const navigate = useNavigate()
  if (user) return <Navigate to={homeFor(user.role)} replace />
  return <RegisterInvite onNavigate={(to) => navigate(to)} />
}

function RouteFallback() {
  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] p-6 space-y-4">
      <Skeleton className="h-10 w-64" />
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
        <Skeleton className="h-24" />
        <Skeleton className="h-24" />
        <Skeleton className="h-24" />
        <Skeleton className="h-24" />
      </div>
      <Skeleton className="h-96" />
    </div>
  )
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <Suspense fallback={<RouteFallback />}>
            <Routes>
              <Route path="/login" element={<LoginRoute />} />
              <Route path="/register" element={<RegisterRoute />} />

              {/* Officer Routes (5 main + Admin Tools) */}
              <Route path="/officer" element={<RequireRole roles={['officer']}><CommandCenter /></RequireRole>} />
              <Route path="/officer/villages" element={<RequireRole roles={['officer']}><VillageIntelligence /></RequireRole>} />
              <Route path="/officer/predictions" element={<Navigate to="/officer/villages" replace />} />
              <Route path="/officer/decisions" element={<Navigate to="/officer/villages" replace />} />
              <Route path="/officer/economics" element={<Navigate to="/officer/villages" replace />} />
              <Route path="/officer/exchange" element={<RequireRole roles={['officer']}><MatchOperations /></RequireRole>} />
              <Route path="/officer/matches" element={<Navigate to="/officer/exchange" replace />} />
              <Route path="/officer/burn" element={<RequireRole roles={['officer']}><BurnMonitoring /></RequireRole>} />
              <Route path="/officer/notifications" element={<Navigate to="/officer/operations" replace />} />
              <Route path="/officer/operations" element={<RequireRole roles={['officer']}><OperationsPage /></RequireRole>} />
              <Route path="/officer/settings" element={<RequireRole roles={['officer']}><SettingsPage /></RequireRole>} />

              {/* Farmer Routes (My Field + Settings only) */}
              <Route path="/farmer" element={<RequireRole roles={['farmer']}><FarmerHome /></RequireRole>} />
              <Route path="/farmer/settings" element={<RequireRole roles={['farmer']}><SettingsPage /></RequireRole>} />
              <Route path="/farmer/*" element={<Navigate to="/farmer" replace />} />

              {/* Buyer Routes (Supply Portal + Settings only) */}
              <Route path="/buyer" element={<RequireRole roles={['buyer']}><BuyerPortal /></RequireRole>} />
              <Route path="/buyer/settings" element={<RequireRole roles={['buyer']}><SettingsPage /></RequireRole>} />
              <Route path="/buyer/*" element={<Navigate to="/buyer" replace />} />

              <Route path="*" element={<Navigate to="/login" replace />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  )
}
