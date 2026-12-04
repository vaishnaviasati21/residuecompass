import { Suspense, lazy } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useNavigate } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AuthProvider, homeFor, useAuth } from './lib/auth.jsx'
import Login from './pages/Login.jsx'
import RegisterInvite from './pages/RegisterInvite.jsx'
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
const SettingsPage = lazy(() => import('./pages/SettingsPage.jsx'))
const FarmerHome = lazy(() => import('./pages/farmer/FarmerHome.jsx'))
const FarmerEarningsPage = lazy(() => import('./pages/farmer/FarmerEarningsPage.jsx'))
const BuyerPortal = lazy(() => import('./pages/buyer/BuyerPortal.jsx'))
const BuyerSchedulePage = lazy(() =>
  import('./pages/buyer/BuyerSecondaryPages.jsx').then((m) => ({ default: m.BuyerSchedulePage }))
)
const BuyerCapacityPage = lazy(() =>
  import('./pages/buyer/BuyerSecondaryPages.jsx').then((m) => ({ default: m.BuyerCapacityPage }))
)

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

              {/* Officer Routes */}
              <Route path="/officer" element={<RequireRole roles={['officer']}><CommandCenter /></RequireRole>} />
              <Route path="/officer/villages" element={<RequireRole roles={['officer']}><VillageIntelligence /></RequireRole>} />
              <Route path="/officer/predictions" element={<RequireRole roles={['officer']}><Predictions /></RequireRole>} />
              <Route path="/officer/decisions" element={<RequireRole roles={['officer']}><EconomicsWhatIf /></RequireRole>} />
              <Route path="/officer/economics" element={<RequireRole roles={['officer']}><EconomicsWhatIf /></RequireRole>} />
              <Route path="/officer/exchange" element={<RequireRole roles={['officer']}><MatchOperations /></RequireRole>} />
              <Route path="/officer/matches" element={<RequireRole roles={['officer']}><MatchOperations /></RequireRole>} />
              <Route path="/officer/burn" element={<RequireRole roles={['officer']}><BurnMonitoring /></RequireRole>} />
              <Route path="/officer/notifications" element={<RequireRole roles={['officer']}><NotificationsPage /></RequireRole>} />
              <Route path="/officer/operations" element={<RequireRole roles={['officer']}><OperationsPage /></RequireRole>} />
              <Route path="/officer/settings" element={<RequireRole roles={['officer']}><SettingsPage /></RequireRole>} />

              {/* Farmer Routes (Predictions/Decisions/Villages/Exchange/Burn scoped or accessible) */}
              <Route path="/farmer" element={<RequireRole roles={['farmer']}><FarmerHome /></RequireRole>} />
              <Route path="/farmer/villages" element={<RequireRole roles={['farmer']}><VillageIntelligence /></RequireRole>} />
              <Route path="/farmer/predictions" element={<RequireRole roles={['farmer']}><Predictions /></RequireRole>} />
              <Route path="/farmer/decisions" element={<RequireRole roles={['farmer']}><EconomicsWhatIf /></RequireRole>} />
              <Route path="/farmer/exchange" element={<RequireRole roles={['farmer']}><MatchOperations /></RequireRole>} />
              <Route path="/farmer/burn" element={<RequireRole roles={['farmer']}><BurnMonitoring /></RequireRole>} />
              <Route path="/farmer/earnings" element={<RequireRole roles={['farmer']}><FarmerEarningsPage /></RequireRole>} />
              <Route path="/farmer/messages" element={<RequireRole roles={['farmer']}><NotificationsPage /></RequireRole>} />
              <Route path="/farmer/settings" element={<RequireRole roles={['farmer']}><SettingsPage /></RequireRole>} />

              {/* Buyer Routes (Predictions & Decisions intentionally hidden) */}
              <Route path="/buyer" element={<RequireRole roles={['buyer']}><BuyerPortal /></RequireRole>} />
              <Route path="/buyer/dashboard" element={<RequireRole roles={['buyer']}><CommandCenter /></RequireRole>} />
              <Route path="/buyer/villages" element={<RequireRole roles={['buyer']}><VillageIntelligence /></RequireRole>} />
              <Route path="/buyer/exchange" element={<RequireRole roles={['buyer']}><MatchOperations /></RequireRole>} />
              <Route path="/buyer/burn" element={<RequireRole roles={['buyer']}><BurnMonitoring /></RequireRole>} />
              <Route path="/buyer/schedule" element={<RequireRole roles={['buyer']}><BuyerSchedulePage /></RequireRole>} />
              <Route path="/buyer/capacity" element={<RequireRole roles={['buyer']}><BuyerCapacityPage /></RequireRole>} />
              <Route path="/buyer/notifications" element={<RequireRole roles={['buyer']}><NotificationsPage /></RequireRole>} />
              <Route path="/buyer/settings" element={<RequireRole roles={['buyer']}><SettingsPage /></RequireRole>} />

              <Route path="/provenance" element={<RequireRole roles={['officer', 'farmer', 'buyer']}><ProvenancePage /></RequireRole>} />
              <Route path="*" element={<Navigate to="/login" replace />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  )
}
