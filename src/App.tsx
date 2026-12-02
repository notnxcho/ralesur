import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom"
import { AuthProvider, useAuth } from "@/hooks/useAuth"
import { Toaster } from "@/components/ui/sonner"
import Layout from "@/components/Layout"
import Login from "@/pages/Login"
import ForgotPassword from "@/pages/ForgotPassword"
import ResetPassword from "@/pages/ResetPassword"
import Dashboard from "@/pages/Dashboard"
import SaleNew from "@/pages/SaleNew"
import SaleUpload from "@/pages/SaleUpload"
import ClientSearch from "@/pages/ClientSearch"
import FranchiseSearch from "@/pages/FranchiseSearch"
import OrgUsers from "@/pages/OrgUsers"
import UserSettings from "@/pages/UserSettings"
import Admin from "@/pages/Admin"
import type { ReactNode } from "react"

function Spinner() {
  return (
    <div className="flex min-h-screen items-center justify-center">
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
    </div>
  )
}

// Si Supabase cae en otra URL (ej: Site URL) con un link de recuperación,
// llevar igual al usuario a fijar su contraseña nueva
function RecoveryRedirect() {
  const { isRecovery } = useAuth()
  const { pathname } = useLocation()
  if (isRecovery && pathname !== "/reset-password") {
    return <Navigate to="/reset-password" replace />
  }
  return null
}

function PublicRoute({ children }: { children: ReactNode }) {
  const { session, loading } = useAuth()
  if (loading) return <Spinner />
  if (session) return <Navigate to="/" replace />
  return <>{children}</>
}

function ProtectedRoute({ children }: { children: ReactNode }) {
  const { session, loading } = useAuth()
  if (loading) return <Spinner />
  if (!session) return <Navigate to="/login" replace />
  return <>{children}</>
}

function OwnerRoute({ children }: { children: ReactNode }) {
  const { session, loading, isOwner, isSuperadmin } = useAuth()
  if (loading) return <Spinner />
  if (!session) return <Navigate to="/login" replace />
  if (!isOwner && !isSuperadmin) return <Navigate to="/" replace />
  return <>{children}</>
}

function SuperadminRoute({ children }: { children: ReactNode }) {
  const { session, loading, isSuperadmin } = useAuth()
  if (loading) return <Spinner />
  if (!session) return <Navigate to="/login" replace />
  if (!isSuperadmin) return <Navigate to="/" replace />
  return <>{children}</>
}

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <RecoveryRedirect />
        <Routes>
          <Route
            path="/login"
            element={<PublicRoute><Login /></PublicRoute>}
          />
          <Route
            path="/forgot-password"
            element={<PublicRoute><ForgotPassword /></PublicRoute>}
          />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route
            element={
              <ProtectedRoute>
                <Layout />
              </ProtectedRoute>
            }
          >
            <Route path="/"              element={<Dashboard />} />
            <Route path="/sales/new"     element={<SaleNew />} />
            <Route path="/sales/upload"  element={<SaleUpload />} />
            <Route path="/search"        element={<ClientSearch />} />
            <Route path="/franchises"    element={<FranchiseSearch />} />
            <Route path="/settings"      element={<UserSettings />} />
            <Route
              path="/org/users"
              element={<OwnerRoute><OrgUsers /></OwnerRoute>}
            />
            <Route
              path="/admin"
              element={<SuperadminRoute><Admin /></SuperadminRoute>}
            />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        <Toaster />
      </AuthProvider>
    </BrowserRouter>
  )
}

export default App
