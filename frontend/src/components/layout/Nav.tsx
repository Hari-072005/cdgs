import { NavLink } from 'react-router-dom'
import { useAuthStore } from '../../store/authStore'

const PUBLIC_LINKS = [
  { to: '/', label: 'Overview', id: 'nav-home' },
] as const

const PROTECTED_LINKS = [
  { to: '/dashboard', label: 'Console', id: 'nav-dashboard' },
  { to: '/repositories', label: 'Repositories', id: 'nav-repos' },
] as const

/**
 * Primary navigation with sleek active tab indicators.
 */
export default function Nav() {
  const { isAuthenticated } = useAuthStore()

  const links = isAuthenticated
    ? [...PUBLIC_LINKS, ...PROTECTED_LINKS]
    : PUBLIC_LINKS

  return (
    <nav aria-label="Primary navigation">
      <ul className="flex items-center gap-1 sm:gap-1.5">
        {links.map(({ to, label, id }) => (
          <li key={to}>
            <NavLink
              to={to}
              id={id}
              end={to === '/'}
              className={({ isActive }) =>
                [
                  'px-3 py-1.5 rounded-xl text-xs sm:text-sm font-medium transition-all duration-150',
                  isActive
                    ? 'bg-[#161B22] text-brand-300 border border-brand-500/30 shadow-sm'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-white/5 border border-transparent',
                ].join(' ')
              }
            >
              {label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}
