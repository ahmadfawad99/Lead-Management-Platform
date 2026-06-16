'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'

interface Upload {
  id: string
  originalName: string
  totalRows: number
  status: string
  uploadedAt: string
  source?: { name: string } | null
}

const STATUS_BADGE: Record<string, string> = {
  DONE: 'badge badge-done', PROCESSING: 'badge badge-processing',
  PENDING: 'badge badge-pending', FAILED: 'badge badge-failed',
}

export default function MyResults() {
  const [uploads, setUploads] = useState<Upload[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch('/api/executive/uploads')
      .then(r => r.json())
      .then(u => { setUploads(Array.isArray(u) ? u : []); setLoading(false) })
      .catch(() => setLoading(false))
  }, [])

  return (
    <>
      <div className="page-header">
        <div>
          <div className="page-title">My Uploaded Leads</div>
          <div className="page-subtitle">Historical list of processed lead files</div>
        </div>
      </div>

      <div className="page-body">
        <div className="card">
          {loading ? (
             <div className="empty-state"><div className="spinner" style={{ margin: '0 auto' }} /></div>
          ) : uploads.length === 0 ? (
            <div className="empty-state">No uploads found.</div>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>File Name</th>
                    <th>Lead Source</th>
                    <th>Rows</th>
                    <th>Status</th>
                    <th>Uploaded Date</th>
                    <th style={{ textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {uploads.map(u => (
                    <tr key={u.id}>
                      <td className="font-mono" style={{ fontWeight: 600 }}>{u.originalName}</td>
                      <td><span className="badge badge-pending">{u.source?.name ?? '—'}</span></td>
                      <td>{u.totalRows.toLocaleString()}</td>
                      <td><span className={STATUS_BADGE[u.status] ?? 'badge badge-pending'}>{u.status}</span></td>
                      <td className="text-muted">{new Date(u.uploadedAt).toLocaleString()}</td>
                      <td style={{ textAlign: 'right' }}>
                        <div className="flex-center gap-2" style={{ justifyContent: 'flex-end' }}>
                          <Link href={`/executive/results/${u.id}`} className="btn btn-secondary btn-sm">
                            View Results
                          </Link>
                          {u.status === 'DONE' && (
                            <>
                              <a 
                                href={`/api/download/${u.id}?filter=unique`} 
                                download={`unique_${u.id}.csv`} 
                                className="btn btn-ghost btn-sm" 
                                title="Download Unique Leads Only"
                                style={{ color: 'var(--status-unique)' }}
                              >
                                ★
                              </a>
                              <a href={`/api/download/${u.id}`} download={`results_${u.id}.csv`} className="btn btn-ghost btn-sm" title="Download Full CSV">
                                ⬇
                              </a>
                            </>
                          )}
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
    </>
  )
}
