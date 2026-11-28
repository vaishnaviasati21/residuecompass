import { Suspense, lazy } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useNavigate } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AuthProvider, homeFor, useAuth } from './lib/auth.jsx'
import Login from './pages/Login.jsx'
import { Skeleton } from './components/ui/Feedback.jsx'

const CommandCenter = lazy(() => import('./pages/officer/CommandCenter.jsx'))
const VillageIntelligence = lazy(() => import('./pages/officer/VillageIntelligence.jsx'))
const BurnMonitoring = lazy(() => import('./pages/officer/BurnMonitoring.jsx'))
const MatchOperations = lazy(() => import('./pages/officer/MatchOperations.jsx'))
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

function RequireRole({ role, children }) {
  const { user } = useAuth()
  if (!user) return <Navigate to="/login" replace />
  if (role && user.role !== role) return <Navigate to={homeFor(user.role)} replace />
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
    <div className="min-h-screen bg-[#F4F7F1] p-6 space-y-4">
      <Skeleton className="h-10 w-64" />
      <div className="grid grid-cols-4 gap-3">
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
              <Route
                path="/officer"
                element={
                  <RequireRole role="officer">
                    <CommandCenter />
                  </RequireRole>
                }
              />
              <Route
                path="/officer/villages"
                element={
                  <RequireRole role="officer">
                    <VillageIntelligence />
                  </RequireRole>
                }
              />
              <Route
                path="/officer/burn"
                element={
                  <RequireRole role="officer">
                    <BurnMonitoring />
                  </RequireRole>
                }
              />
              <Route
                path="/officer/matches"
                element={
                  <RequireRole role="officer">
                    <MatchOperations />
                  </RequireRole>
                }
              />
              <Route
                path="/farmer"
                element={
                  <RequireRole role="farmer">
                    <FarmerHome />
                  </RequireRole>
                }
              />
              <Route
                path="/buyer"
                element={
                  <RequireRole role="buyer">
                    <BuyerPortal />
                  </RequireRole>
                }
              />
              <Route path="*" element={<Navigate to="/login" replace />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  )
}
