'use client'
import { useEffect, useState } from 'react'

interface ExecMetric {
  userId: string; name: string; email: string; uploads: number; totalLeads: number; uniqueLeads: number; uniqueRatio: number
}

export default function ExecutivesList() {
  const [execs, setExecs] = useState<ExecMetric[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch('/api/metrics/executive?days=30')
      .then(r => r.json())
      .then(d => { setExecs(Array.isArray(d) ? d : []); setLoading(false) })
      .catch(() => setLoading(false))
  }, [])

  return (
    <>
      <div className="page-header">
        <div>
          <div className="page-title">Executive Performance</div>
          <div className="page-subtitle">Monthly breakdown of team member contribution</div>
        </div>
      </div>

      <div className="page-body">
        <div className="card">
          <div className="card-header">
             <div className="card-title">👥 Active Team Performance (Last 30 Days)</div>
          </div>
          <div className="card-body" style={{ padding: 0 }}>
            {loading ? (
              <div className="empty-state"><div className="spinner" /></div>
            ) : execs.length === 0 ? (
              <div className="empty-state">No activity records found.</div>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th style={{ paddingLeft: 'var(--sp-xl)' }}>Executive</th>
                      <th>Batch Imports</th>
                      <th>Gross Leads</th>
                      <th>Unique Yield</th>
                      <th>Efficiency Ratio</th>
                      <th style={{ paddingRight: 'var(--sp-xl)' }}>Quality Score</th>
                    </tr>
                  </thead>
                  <tbody>
                    {execs.map(e => (
                      <tr key={e.userId}>
                        <td style={{ paddingLeft: 'var(--sp-xl)' }}>
                          <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{e.name}</div>
                          <div className="text-muted" style={{ fontSize: '11px' }}>{e.email}</div>
                        </td>
                        <td className="font-mono">{e.uploads}</td>
                        <td className="font-mono">{e.totalLeads.toLocaleString()}</td>
                        <td>
                          <div style={{ color: 'var(--status-unique)', fontWeight: 700 }}>{e.uniqueLeads.toLocaleString()}</div>
                        </td>
                        <td>
                           <span className="badge badge-unique" style={{ minWidth: '60px', justifyContent: 'center' }}>{e.uniqueRatio}%</span>
                        </td>
                        <td style={{ paddingRight: 'var(--sp-xl)' }}>
                          <div className="h-stack" style={{ gap: '12px' }}>
                            <div className="progress-bar-wrap" style={{ width: '80px' }}>
                              <div
                                className="progress-bar-fill"
                                style={{
                                  width: `${e.uniqueRatio}%`,
                                  background: e.uniqueRatio > 50 ? 'var(--status-unique)' : e.uniqueRatio > 30 ? 'var(--status-duplicate)' : 'var(--status-unsub)'
                                }}
                              />
                            </div>
                            <span style={{ fontSize: '12px', fontWeight: 700 }}>{e.uniqueRatio}%</span>
                          </div>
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
