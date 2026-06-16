'use client'
import { useEffect, useState } from 'react'
import { format } from 'date-fns'

interface AuditLog {
  id: string
  action: string
  entity: string
  entityId: string
  diff: string | null
  timestamp: string
  user: { name: string; email: string }
}

export default function AuditLogsPage() {
  const [logs, setLogs] = useState<AuditLog[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch('/api/admin/audit-logs')
      .then(r => r.json())
      .then(data => { setLogs(data); setLoading(false) })
  }, [])

  const getActionBadge = (action: string) => {
    if (action.includes('CREATED')) return 'badge-unique'
    if (action.includes('UPDATED')) return 'badge-processing'
    if (action.includes('DELETED')) return 'badge-failed'
    return 'badge-pending'
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">System Audit Logs</h1>
          <p className="page-subtitle">Historical record of all administrative actions</p>
        </div>
      </div>

      <div className="page-body">
        <div className="card">
          <div className="card-body">
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Timestamp</th>
                    <th>User</th>
                    <th>Action</th>
                    <th>Entity</th>
                    <th>Details</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr><td colSpan={5} className="text-center py-8">Loading logs...</td></tr>
                  ) : logs.length === 0 ? (
                    <tr><td colSpan={5} className="text-center py-8 text-muted">No activity recorded yet.</td></tr>
                  ) : logs.map(log => (
                    <tr key={log.id}>
                      <td className="font-mono text-xs text-muted">
                        {format(new Date(log.timestamp), 'MMM dd, HH:mm:ss')}
                      </td>
                      <td>
                        <div className="profile-block">
                          <div className="sidebar-avatar" style={{ width: '28px', height: '28px', fontSize: '10px' }}>
                            {log.user.name.split(' ').map(n=>n[0]).join('')}
                          </div>
                          <div className="profile-info">
                            <span className="profile-name" style={{ fontSize: '13px' }}>{log.user.name}</span>
                            <span className="profile-sub">{log.user.email}</span>
                          </div>
                        </div>
                      </td>
                      <td>
                        <span className={`badge ${getActionBadge(log.action)}`} style={{ fontSize: '10px' }}>
                          {log.action.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="text-sm">
                        <div className="font-mono" style={{ fontWeight: 600 }}>{log.entity}</div>
                        <div className="text-xs text-muted">ID: {log.entityId.slice(-8)}...</div>
                      </td>
                      <td>
                        <div style={{ maxWidth: '300px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} className="text-xs font-mono text-muted">
                          {log.diff || '—'}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </>
  )
}
