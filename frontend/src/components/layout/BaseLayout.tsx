import { Outlet, Link } from 'react-router-dom'
import Header from './Header'
import CdgsLogo from '../ui/CdgsLogo'

/**
 * BaseLayout — wraps all pages with header and minimal footer.
 * Theme-aware background using CSS custom properties.
 */
export default function BaseLayout() {
  return (
    <div
      className="min-h-screen flex flex-col"
      style={{ background: 'var(--bg-base)', color: 'var(--text-primary)' }}
    >
      <Header />
      <main className="flex-1">
        <Outlet />
      </main>
      <footer
        className="py-6"
        style={{ borderTop: '1px solid var(--border)' }}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <Link to="/" className="focus-visible:outline-none">
              <CdgsLogo size={18} />
            </Link>
            <div className="flex items-center gap-6 text-xs" style={{ color: 'var(--text-muted)' }}>
              <Link to="/repositories" className="hover:text-[var(--text-secondary)] transition-colors">
                Repositories
              </Link>
              <Link to="/dashboard" className="hover:text-[var(--text-secondary)] transition-colors">
                Overview
              </Link>
              <a
                href="https://github.com"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-[var(--text-secondary)] transition-colors"
              >
                GitHub
              </a>
              <span>© {new Date().getFullYear()} CDGS</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  )
}
