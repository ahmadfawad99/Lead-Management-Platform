'use client'
import { useState } from 'react'
import { signIn } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import AuthProvider from '@/components/AuthProvider'

function LoginForm() {
  const router   = useRouter()
  const [email,    setEmail]    = useState('')
  const [password, setPassword] = useState('')
  const [error,    setError]    = useState('')
  const [loading,  setLoading]  = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true); setError('')
    const res = await signIn('credentials', { email, password, redirect: false })
    setLoading(false)
    if (res?.error) { setError('Invalid email or password.'); return }
    router.push('/')
  }

  const quickLogin = async (e: string, p: string) => {
    setEmail(e); setPassword(p)
    setLoading(true); setError('')
    const res = await signIn('credentials', { email: e, password: p, redirect: false })
    setLoading(false)
    if (res?.error) setError('Login failed.')
    else router.push('/')
  }

  return (
    <div className="login-page">
      <div className="login-card">
        <div className="login-logo">
          <div className="login-logo-icon">⚡</div>
          <div className="login-logo-title">LeadPro</div>
          <div className="login-logo-sub">Lead Validation & Management Platform</div>
        </div>

        {error && <div className="login-error">⚠ {error}</div>}

        <form onSubmit={handleSubmit} className="v-stack" style={{ gap: 'var(--sp-md)' }}>
          <div className="form-group">
            <label className="form-label">Email Address</label>
            <input
              id="email"
              type="email"
              className="form-input"
              placeholder="you@company.com"
              value={email}
              onChange={e => setEmail(e.target.value)}
              required
              style={{ height: '48px' }}
            />
          </div>
          <div className="form-group">
            <label className="form-label">Password</label>
            <input
              id="password"
              type="password"
              className="form-input"
              placeholder="••••••••"
              value={password}
              onChange={e => setPassword(e.target.value)}
              required
              style={{ height: '48px' }}
            />
          </div>
          <button
            id="login-btn"
            type="submit"
            className="btn btn-primary btn-lg mt-md"
            style={{ width: '100%', justifyContent: 'center', boxShadow: 'var(--shadow-glow)' }}
            disabled={loading}
          >
            {loading ? <><span className="spinner" /> Signing in...</> : 'Sign In to LeadPro →'}
          </button>
        </form>

        <div className="sidebar-divider" style={{ margin: 'var(--sp-xl) 0' }} />

        <div className="v-stack" style={{ gap: 'var(--sp-md)' }}>
          <div className="text-muted" style={{ fontSize: '11px', textTransform: 'uppercase', letterSpacing: '1.2px', fontWeight: 800, textAlign: 'center' }}>
            Available Demo Accounts
          </div>
          <div className="v-stack" style={{ gap: '10px' }}>
            {[
              { label: 'Executive Panel',  user: 'James Carter', email: 'exec1@leadpro.com',       pw: 'exec123',  color: 'var(--cyan)' },
              { label: 'Supervisor Console', user: 'Sarah Mitchell', email: 'supervisor@leadpro.com', pw: 'super123', color: 'var(--accent-light)' },
              { label: 'System Admin',     user: 'Root Access',    email: 'admin@leadpro.com',      pw: 'admin123', color: 'var(--status-duplicate)' },
            ].map(u => (
              <button
                key={u.email}
                className="btn btn-secondary"
                style={{ justifyContent: 'space-between', padding: 'var(--sp-md)', border: '1px solid var(--border-strong)' }}
                onClick={() => quickLogin(u.email, u.pw)}
                disabled={loading}
              >
                <div style={{ textAlign: 'left' }}>
                  <div style={{ fontSize: '12px', fontWeight: 700, color: u.color }}>{u.label}</div>
                  <div style={{ fontSize: '11px', opacity: 0.6 }}>{u.user}</div>
                </div>
                <div style={{ opacity: 0.3 }}>→</div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

export default function LoginPage() {
  return (
    <AuthProvider>
      <LoginForm />
    </AuthProvider>
  )
}
