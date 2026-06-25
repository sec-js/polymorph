import { Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider, useAuth } from './hooks/useAuth'
import Layout from './components/Layout'
import Dashboard from './pages/Dashboard'
import NewScan from './pages/NewScan'
import ScanDetail from './pages/ScanDetail'
import History from './pages/History'
import AccessControl from './pages/AccessControl'
import Login from './pages/Login'

function ProtectedRoute({ children, requiredRole }) {
  const { user, loading } = useAuth()

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin w-8 h-8 border-4 border-brand-600 border-t-transparent rounded-full" />
      </div>
    )
  }

  if (!user) return <Navigate to="/login" replace />

  if (requiredRole && !user.roles.includes(requiredRole) && !user.roles.includes('admin')) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-xl font-semibold text-gray-800">Access Denied</h2>
          <p className="mt-1 text-gray-500">You don't have permission to view this page.</p>
        </div>
      </div>
    )
  }

  return children
}

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route
          path="/"
          element={
            <ProtectedRoute>
              <Layout />
            </ProtectedRoute>
          }
        >
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="dashboard" element={<Dashboard />} />
          <Route path="scans/new" element={<ProtectedRoute requiredRole="scanner"><NewScan /></ProtectedRoute>} />
          <Route path="scans/:scanId" element={<ScanDetail />} />
          <Route path="history" element={<History />} />
          <Route path="access-control" element={<ProtectedRoute requiredRole="admin"><AccessControl /></ProtectedRoute>} />
        </Route>
      </Routes>
    </AuthProvider>
  )
}
