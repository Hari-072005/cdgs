import { useEffect } from 'react'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import { useAuth } from './hooks/useAuth'
import { initTheme } from './lib/theme'
import BaseLayout from './components/layout/BaseLayout'
import ProtectedRoute from './components/ProtectedRoute'

// Pages
import LandingPage from './pages/LandingPage'
import LoginPage from './pages/LoginPage'
import DashboardPage from './pages/DashboardPage'
import RepositoriesPage from './pages/RepositoriesPage'
import RepositoryDetailPage from './pages/RepositoryDetailPage'
import ProfilePage from './pages/ProfilePage'

/**
 * AuthInitialiser — populates auth store from httpOnly cookie on mount.
 * ThemeInitialiser — ensures correct theme is applied after React hydration.
 */
function AppInitialiser() {
  useAuth()
  useEffect(() => {
    initTheme()
  }, [])
  return null
}

/**
 * Root application component.
 * Route tree:
 *   /           → LandingPage (public)
 *   /login      → LoginPage (redirects if authed)
 *   /dashboard  → DashboardPage (protected)
 *   /repositories        → RepositoriesPage (protected)
 *   /repositories/:id    → RepositoryDetailPage (protected)
 *   /profile    → ProfilePage (protected)
 */
export default function App() {
  return (
    <BrowserRouter>
      <AppInitialiser />

      {/* Global toast notifications — theme-aware via CSS variables */}
      <Toaster
        position="top-right"
        toastOptions={{
          style: {
            background: 'var(--bg-surface, #0D1117)',
            color: 'var(--text-primary, #F5F7FA)',
            border: '1px solid var(--border, #202938)',
            borderRadius: '8px',
            fontSize: '13px',
            fontFamily: 'Inter, system-ui, sans-serif',
            boxShadow: '0 8px 24px -4px rgba(0,0,0,0.5)',
            padding: '10px 14px',
          },
          success: {
            iconTheme: { primary: '#22C55E', secondary: 'var(--bg-surface, #0D1117)' },
          },
          error: {
            iconTheme: { primary: '#EF4444', secondary: 'var(--bg-surface, #0D1117)' },
          },
        }}
      />

      <Routes>
        {/* Public layout */}
        <Route element={<BaseLayout />}>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
        </Route>

        {/* Protected layout */}
        <Route element={<BaseLayout />}>
          <Route element={<ProtectedRoute />}>
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/repositories" element={<RepositoriesPage />} />
            <Route path="/repositories/:id" element={<RepositoryDetailPage />} />
            <Route path="/profile" element={<ProfilePage />} />
          </Route>
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
