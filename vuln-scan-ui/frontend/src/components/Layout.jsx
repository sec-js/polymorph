import { Outlet, NavLink } from 'react-router-dom'
import {
  LayoutDashboard, Search, Clock, ShieldCheck, LogOut, ChevronRight
} from 'lucide-react'
import { useAuth } from '../hooks/useAuth'

const navItems = [
  { to: '/dashboard',      label: 'Dashboard',      icon: LayoutDashboard },
  { to: '/scans/new',      label: 'New Scan',        icon: Search },
  { to: '/history',        label: 'Scan History',    icon: Clock },
  { to: '/access-control', label: 'Access Control',  icon: ShieldCheck, adminOnly: true },
]

export default function Layout() {
  const { user, logout } = useAuth()

  return (
    <div className="flex h-screen overflow-hidden">
      {/* Sidebar */}
      <aside className="w-64 flex-shrink-0 bg-gray-900 flex flex-col">
        <div className="px-6 py-5 border-b border-gray-700">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-7 h-7 text-brand-400" />
            <span className="text-white font-semibold text-base leading-tight">
              VulnScan<br />
              <span className="text-gray-400 text-xs font-normal">Internal Portal</span>
            </span>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {navItems.map(({ to, label, icon: Icon, adminOnly }) => {
            if (adminOnly && !user?.roles?.includes('admin')) return null
            return (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors ${
                    isActive
                      ? 'bg-brand-600 text-white'
                      : 'text-gray-400 hover:bg-gray-800 hover:text-white'
                  }`
                }
              >
                <Icon className="w-4 h-4 flex-shrink-0" />
                {label}
              </NavLink>
            )
          })}
        </nav>

        <div className="px-4 py-4 border-t border-gray-700">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-8 h-8 rounded-full bg-brand-600 flex items-center justify-center text-white text-sm font-medium">
              {user?.name?.[0]?.toUpperCase() ?? '?'}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-white text-sm font-medium truncate">{user?.name}</p>
              <p className="text-gray-400 text-xs truncate">{user?.email}</p>
            </div>
          </div>
          <button onClick={logout} className="flex items-center gap-2 text-gray-400 hover:text-white text-sm transition-colors w-full">
            <LogOut className="w-4 h-4" />
            Sign out
          </button>
        </div>
      </aside>

      {/* Main content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        <header className="bg-white border-b border-gray-200 px-6 py-3 flex items-center gap-2 text-sm text-gray-500">
          <ChevronRight className="w-4 h-4" />
          <span className="capitalize font-medium text-gray-800">
            {window.location.pathname.split('/').filter(Boolean).join(' / ')}
          </span>
          <div className="ml-auto flex items-center gap-2">
            {user?.roles?.map(r => (
              <span key={r} className="badge-info capitalize">{r}</span>
            ))}
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-6">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
