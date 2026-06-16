'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { signOut, useSession } from 'next-auth/react'
import ThemeToggle from './ThemeToggle'

interface NavItem {
  href:  string
  icon:  string
  label: string
}

const EXECUTIVE_NAV: NavItem[] = [
  { href: '/executive/dashboard', icon: '⊞', label: 'Dashboard' },
  { href: '/executive/upload',    icon: '↑', label: 'Upload Leads' },
  { href: '/executive/results',   icon: '✦', label: 'My Results' },
]

const SUPERVISOR_NAV: NavItem[] = [
  { href: '/supervisor/dashboard',  icon: '⊞', label: 'Dashboard' },
  { href: '/supervisor/executives', icon: '◉', label: 'Executives' },
  { href: '/supervisor/suppression',icon: '⊘', label: 'Suppression Lists' },
  { href: '/supervisor/source-analytics', icon: '🧬', label: 'Source Analytics' },
  { href: '/supervisor/reports',    icon: '▤', label: 'Reports' },
]

const ADMIN_NAV: NavItem[] = [
  { href: '/supervisor/dashboard',  icon: '⊞', label: 'Overview' },
  { href: '/admin/users',           icon: '◉', label: 'User Management' },
  { href: '/supervisor/suppression',icon: '⊘', label: 'Suppression' },
  { href: '/admin/matching-rules',  icon: '⚙', label: 'Matching Rules' },
  { href: '/admin/audit-logs',      icon: '▩', label: 'Audit Logs' },
  { href: '/supervisor/source-analytics', icon: '🧬', label: 'Source Analytics' },
  { href: '/supervisor/reports',    icon: '▤', label: 'Reports' },
]

export default function Sidebar() {
  const { data: session } = useSession()
  const pathname = usePathname()
  const role = session?.user?.role ?? 'EXECUTIVE'

  const navItems =
    role === 'SUPERVISOR' ? SUPERVISOR_NAV :
    role === 'ADMIN'      ? ADMIN_NAV      :
    EXECUTIVE_NAV

  const initials = session?.user?.name
    ?.split(' ').map(p => p[0]).slice(0, 2).join('').toUpperCase() ?? '?'

  return (
    <aside className="sidebar">
      {/* Logo */}
      <div className="sidebar-logo">
        <div className="sidebar-logo-icon">⚡</div>
        <div className="sidebar-logo-text">LeadPro</div>
      </div>
      <div className="sidebar-tenant">
        {role === 'EXECUTIVE' ? 'Executive Panel' : role === 'SUPERVISOR' ? 'Supervisor Console' : 'Administration'}
      </div>

      <nav className="sidebar-nav">
        {navItems.map(item => (
          <Link
            key={item.href}
            href={item.href}
            className={`sidebar-link ${pathname === item.href || pathname.startsWith(item.href + '/') ? 'active' : ''}`}
          >
            <span className="nav-icon">{item.icon}</span>
            {item.label}
          </Link>
        ))}
      </nav>

      {/* User footer */}
      <div className="sidebar-footer">
        <div style={{ marginBottom: 'var(--sp-md)' }}>
          <ThemeToggle />
        </div>
        <div className="sidebar-user">
          <div className="sidebar-avatar">{initials}</div>
          <div className="sidebar-user-info">
            <div className="sidebar-user-name">{session?.user?.name}</div>
            <div className="sidebar-user-role">{role.toLowerCase()}</div>
          </div>
          <button
            className="sidebar-logout"
            onClick={() => signOut({ callbackUrl: '/login' })}
            title="Sign out"
          >
            ⏻
          </button>
        </div>
      </div>
    </aside>
  )
}
