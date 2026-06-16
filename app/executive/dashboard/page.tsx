'use client'
import { useEffect, useState } from 'react'
import { useSession } from 'next-auth/react'
import Link from 'next/link'

interface Upload {
  id: string
  originalName: string
  totalRows: number
  status: string
  uploadedAt: string
  source?: { name: string } | null
}
interface MyMetrics {
  totalUploads: number
  totalRows: number
  uniqueCount: number
  duplicateCount: number
  unsubCount: number
  existingCustomerCount: number
  notInterestedCount: number
}

const STATUS_BADGE: Record<string, string> = {
  DONE: 'badge badge-done', PROCESSING: 'badge badge-processing',
  PENDING: 'badge badge-pending', FAILED: 'badge badge-failed',
}

export default function ExecutiveDashboard() {
  const { data: session } = useSession()
  const [uploads,  setUploads]  = useState<Upload[]>([])
  const [metrics,  setMetrics]  = useState<MyMetrics | null>(null)
  const [loading,  setLoading]  = useState(true)

  useEffect(() => {
    Promise.all([
      fetch('/api/executive/uploads').then(r => r.json()),
      fetch('/api/executive/metrics').then(r => r.json()),
    ]).then(([u, m]) => {
      setUploads(Array.isArray(u) ? u : [])
      setMetrics(m || null)
      setLoading(false)
    }).catch(() => setLoading(false))
  }, [])

  const uniqueRatio = metrics && metrics.totalRows > 0
    ? Math.round((metrics.uniqueCount / metrics.totalRows) * 100) : 0

  const stats = [
    { label: 'Total Uploads',  value: metrics?.totalUploads ?? 0, color: 'var(--accent)',           sub: 'all time' },
    { label: 'Total Leads',    value: (metrics?.totalRows ?? 0).toLocaleString(), color: 'var(--cyan)',  sub: 'rows processed' },
    { label: 'Unique Leads',   value: (metrics?.uniqueCount ?? 0).toLocaleString(), color: 'var(--status-unique)', sub: `${uniqueRatio}% of total` },
    { label: 'Duplicates',     value: (metrics?.duplicateCount ?? 0).toLocaleString(), color: 'var(--status-duplicate)', sub: 'in master DB' },
    { label: 'Unsubscribed',   value: (metrics?.unsubCount ?? 0).toLocaleString(), color: 'var(--status-unsub)', sub: 'suppressed' },
    { label: 'Existing Cust.', value: (metrics?.existingCustomerCount ?? 0).toLocaleString(), color: 'var(--status-customer)', sub: 'customers' },
  ]

  return (
    <>
      <div className="page-header">
        <div>
          <div className="page-title">Welcome back, {session?.user?.name?.split(' ')[0]} 👋</div>
          <div className="page-subtitle">Your lead processing overview</div>
        </div>
        <Link href="/executive/upload" className="btn btn-primary">
          ↑ Upload Leads
        </Link>
      </div>

      <div className="page-body">
        {/* Stats */}
        <div className="stats-grid">
          {stats.map(s => (
            <div key={s.label} className="stat-card">
              <div className="stat-label">
                <span style={{ color: s.color, marginRight: '6px' }}>●</span>
                {s.label}
              </div>
              <div className="stat-value">
                {loading ? <span className="spinner" /> : s.value}
              </div>
              <div className="stat-sub">{s.sub}</div>
            </div>
          ))}
        </div>

        {/* Recent uploads */}
        <div className="card">
          <div className="card-header">
            <div className="card-title">⬆ Recent Data Imports</div>
            <div className="h-stack">
              <Link href="/executive/results" className="btn btn-secondary btn-sm">Full History →</Link>
              <Link href="/executive/upload" className="btn btn-primary btn-sm">New Upload</Link>
            </div>
          </div>

          <div className="card-body" style={{ padding: 0 }}>
            {loading ? (
              <div className="empty-state"><div className="spinner" /></div>
            ) : uploads.length === 0 ? (
              <div className="empty-state">
                <div style={{ fontSize: '32px', marginBottom: 'var(--sp-md)' }}>📂</div>
                <p>No uploads yet. <Link href="/executive/upload" style={{ color: 'var(--accent-light)' }}>Upload your first file →</Link></p>
              </div>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th style={{ paddingLeft: 'var(--sp-xl)' }}>File Name</th>
                      <th>Source</th>
                      <th>Records</th>
                      <th>Status</th>
                      <th>Processed</th>
                      <th className="text-right" style={{ paddingRight: 'var(--sp-xl)' }}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {uploads.slice(0, 10).map(u => (
                      <tr key={u.id}>
                        <td style={{ paddingLeft: 'var(--sp-xl)' }}>
                          <span style={{ fontWeight: 600 }}>{u.originalName}</span>
                        </td>
                        <td>
                          <span className="badge badge-pending" style={{ fontSize: '10px' }}>{u.source?.name ?? '—'}</span>
                        </td>
                        <td className="font-mono">{u.totalRows.toLocaleString()}</td>
                        <td><span className={STATUS_BADGE[u.status] ?? 'badge badge-pending'}>{u.status}</span></td>
                        <td className="text-muted text-sm">{new Date(u.uploadedAt).toLocaleDateString()}</td>
                        <td className="text-right" style={{ paddingRight: 'var(--sp-xl)' }}>
                          {u.status === 'DONE' && (
                            <Link href={`/executive/results/${u.id}`} className="btn btn-secondary btn-sm">
                              Report →
                            </Link>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  )
}
