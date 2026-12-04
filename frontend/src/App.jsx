import { Suspense, lazy } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useNavigate } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AuthProvider, homeFor, useAuth } from './lib/auth.jsx'
import Login from './pages/Login.jsx'
import { Skeleton } from './components/ui/Feedback.jsx'

const CommandCenter = lazy(() => import('./pages/officer/CommandCenter.jsx'))
const VillageIntelligence = lazy(() => import('./pages/officer/VillageIntelligence.jsx'))
const Predictions = lazy(() => import('./pages/officer/Predictions.jsx'))
const EconomicsWhatIf = lazy(() => import('./pages/officer/EconomicsWhatIf.jsx'))
const MatchOperations = lazy(() => import('./pages/officer/MatchOperations.jsx'))
const BurnMonitoring = lazy(() => import('./pages/officer/BurnMonitoring.jsx'))
const NotificationsPage = lazy(() => import('./pages/officer/NotificationsPage.jsx'))
const OperationsPage = lazy(() => import('./pages/officer/OperationsPage.jsx'))
const ProvenancePage = lazy(() => import('./pages/ProvenancePage.jsx'))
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

function RouteFallback() {
  return (
    <div className="min-h-screen bg-[#0B1411] p-6 space-y-4">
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
              <Route path="/officer" element={<RequireRole roles={['officer']}><CommandCenter /></RequireRole>} />
              <Route path="/officer/villages" element={<RequireRole roles={['officer']}><VillageIntelligence /></RequireRole>} />
              <Route path="/officer/predictions" element={<RequireRole roles={['officer']}><Predictions /></RequireRole>} />
              <Route path="/officer/economics" element={<RequireRole roles={['officer']}><EconomicsWhatIf /></RequireRole>} />
              <Route path="/officer/matches" element={<RequireRole roles={['officer']}><MatchOperations /></RequireRole>} />
              <Route path="/officer/burn" element={<RequireRole roles={['officer']}><BurnMonitoring /></RequireRole>} />
              <Route path="/officer/notifications" element={<RequireRole roles={['officer']}><NotificationsPage /></RequireRole>} />
              <Route path="/officer/operations" element={<RequireRole roles={['officer']}><OperationsPage /></RequireRole>} />
              <Route path="/provenance" element={<RequireRole roles={['officer', 'farmer', 'buyer']}><ProvenancePage /></RequireRole>} />
              <Route path="/farmer" element={<RequireRole roles={['farmer']}><FarmerHome /></RequireRole>} />
              <Route path="/buyer" element={<RequireRole roles={['buyer']}><BuyerPortal /></RequireRole>} />
              <Route path="*" element={<Navigate to="/login" replace />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  )
}
