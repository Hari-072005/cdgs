import { useEffect, type ReactNode } from 'react'
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import { motion } from 'framer-motion'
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
 * Smooth fade + slide-in on route entry. Keyed by pathname so navigating
 * between sibling routes that share a component still re-animates.
 */
function PageTransition({ children }: { children: ReactNode }) {
  const location = useLocation()
  return (
    <motion.div
      key={location.pathname}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
    >
      {children}
    </motion.div>
  )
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
          <Route path="/" element={<PageTransition><LandingPage /></PageTransition>} />
          <Route path="/login" element={<PageTransition><LoginPage /></PageTransition>} />
        </Route>

        {/* Protected layout */}
        <Route element={<BaseLayout />}>
          <Route element={<ProtectedRoute />}>
            <Route path="/dashboard" element={<PageTransition><DashboardPage /></PageTransition>} />
            <Route path="/repositories" element={<PageTransition><RepositoriesPage /></PageTransition>} />
            <Route path="/repositories/:id" element={<PageTransition><RepositoryDetailPage /></PageTransition>} />
            <Route path="/profile" element={<PageTransition><ProfilePage /></PageTransition>} />
          </Route>
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
