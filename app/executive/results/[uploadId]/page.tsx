'use client'
import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'

type Status = 'UNIQUE'|'DUPLICATE'|'UNSUB'|'EXISTING_CUSTOMER'|'NOT_INTERESTED'|'PENDING'|'REVIEW'

interface Row {
  id: string; rowIndex: number; email: string; normalizedEmail: string
  name: string; company: string; jobTitle: string; phone: string
  source: string; status: Status; matchedSource: string; reason: string
  processedAt: string
}

const BADGE: Record<string, string> = {
  UNIQUE: 'badge badge-unique', DUPLICATE: 'badge badge-duplicate',
  UNSUB: 'badge badge-unsub', EXISTING_CUSTOMER: 'badge badge-customer',
  NOT_INTERESTED: 'badge badge-notinterested', PENDING: 'badge badge-pending',
  REVIEW: 'badge badge-review',
}
const STATUS_LABEL: Record<string, string> = {
  UNIQUE: 'Unique', DUPLICATE: 'Duplicate', UNSUB: 'Unsubscribed',
  EXISTING_CUSTOMER: 'Existing Customer', NOT_INTERESTED: 'Not Interested', PENDING: 'Pending',
  REVIEW: 'Review Required',
}

export default function ResultsPage() {
  const { uploadId } = useParams<{ uploadId: string }>()
  const [job,     setJob]     = useState<any>(null)
  const [rows,    setRows]    = useState<Row[]>([])
  const [filter,  setFilter]  = useState<string>('ALL')
  const [query,   setQuery]   = useState('')
  const [loading, setLoading] = useState(true)
  const [page,    setPage]    = useState(1)
  const PER_PAGE = 50

  // Poll job status until done
  useEffect(() => {
    let timer: NodeJS.Timeout
    const poll = async () => {
      const res  = await fetch(`/api/classify/${uploadId}`)
      const data = await res.json()
      setJob(data)
      if (data.status !== 'DONE' && data.status !== 'FAILED') {
        timer = setTimeout(poll, 2000)
      } else {
        // Fetch rows
        const rr = await fetch(`/api/upload/rows/${uploadId}`)
        const rd = await rr.json()
        setRows(Array.isArray(rd) ? rd : [])
        setLoading(false)
      }
    }
    poll()
    return () => clearTimeout(timer)
  }, [uploadId])

  const filtered = rows.filter(r => {
    const matchFilter = filter === 'ALL' || r.status === filter
    const matchQuery  = !query || r.email.toLowerCase().includes(query.toLowerCase()) ||
                        (r.company || '').toLowerCase().includes(query.toLowerCase())
    return matchFilter && matchQuery
  })

  const paginated = filtered.slice((page - 1) * PER_PAGE, page * PER_PAGE)
  const totalPages = Math.ceil(filtered.length / PER_PAGE)

  const counts = rows.reduce((acc, r) => {
    acc[r.status] = (acc[r.status] ?? 0) + 1; return acc
  }, {} as Record<string, number>)

  const statCards = [
    { key: 'UNIQUE',            label: 'Unique',           color: 'var(--status-unique)',    line: 'var(--status-unique)' },
    { key: 'REVIEW',            label: 'Review Req.',      color: '#f59e0b',                 line: '#f59e0b' },
    { key: 'DUPLICATE',         label: 'Duplicate',        color: 'var(--status-duplicate)', line: 'var(--status-duplicate)' },
    { key: 'UNSUB',             label: 'Unsubscribed',     color: 'var(--status-unsub)',     line: 'var(--status-unsub)' },
    { key: 'EXISTING_CUSTOMER', label: 'Existing Customer',color: 'var(--status-customer)',  line: 'var(--status-customer)' },
  ]

  const isProcessing = job?.status === 'RUNNING' || job?.status === 'QUEUED' || (!job && loading)

  const [downloadFormat, setDownloadFormat] = useState('csv')
  const [isCommitting, setIsCommitting] = useState(false)
  const [showConfirm, setIsShowConfirm] = useState(false)
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null)

  const handleCommit = async () => {
    setIsCommitting(true)
    try {
      const res = await fetch(`/api/commit/${uploadId}`, { method: 'POST' })
      const data = await res.json()
      if (res.ok) {
        setToast({ 
          message: `${data.committed} leads added · ${data.skipped} duplicates skipped`, 
          type: 'success' 
        })
        // Update job state immediately
        setJob((prev: any) => ({ ...prev, masterCommitted: true, updatedAt: new Date().toISOString() }))
      } else {
        setToast({ message: data.error || 'Commit failed', type: 'error' })
      }
    } catch (err) {
      setToast({ message: 'Network error during commit', type: 'error' })
    } finally {
      setIsCommitting(false)
      setIsShowConfirm(false)
      setTimeout(() => setToast(null), 5000)
    }
  }

  const handleResolve = async (rowId: string, status: 'UNIQUE' | 'DUPLICATE') => {
    try {
      const res = await fetch(`/api/upload/rows/${uploadId}`, {
        method: 'PATCH',
        body: JSON.stringify({ rowId, status })
      })
      if (res.ok) {
        setRows(prev => prev.map(r => r.id === rowId ? { ...r, status, reason: `Resolved as ${status}` } : r))
        setToast({ message: `Row marked as ${status.toLowerCase()}`, type: 'success' })
      }
    } catch (err) {
      setToast({ message: 'Failed to resolve row', type: 'error' })
    } finally {
      setTimeout(() => setToast(null), 3000)
    }
  }

  return (
    <>
      {/* Toast Notification */}
      {toast && (
        <div className={`toast toast-${toast.type}`} style={{
          position: 'fixed', top: '24px', right: '24px', zIndex: 1000,
          padding: '12px 24px', borderRadius: '8px', color: 'white',
          background: toast.type === 'success' ? 'var(--status-unique)' : 'var(--status-duplicate)',
          boxShadow: '0 8px 24px rgba(0,0,0,0.2)', fontWeight: 600,
          animation: 'slideIn 0.3s ease-out'
        }}>
          {toast.type === 'success' ? '✓' : '✕'} {toast.message}
        </div>
      )}

      {/* Confirmation Modal */}
      {showConfirm && (
        <div className="modal-overlay" style={{
          position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', 
          display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2000,
          backdropFilter: 'blur(4px)'
        }}>
          <div className="card" style={{ width: '400px', padding: 'var(--sp-xl)' }}>
             <div className="card-title mb-md">Confirm Master Commit</div>
             <p className="text-muted mb-lg">
               This will add <strong>{counts['UNIQUE'] ?? 0}</strong> unique leads to your master database. 
               This action cannot be undone. {counts['REVIEW'] > 0 && `Note: ${counts['REVIEW']} leads requiring review will NOT be committed.`}
             </p>
             <div className="h-stack" style={{ justifyContent: 'flex-end' }}>
               <button className="btn btn-secondary" onClick={() => setIsShowConfirm(false)}>Cancel</button>
               <button 
                 className="btn btn-primary" 
                 style={{ background: 'var(--status-unique)' }}
                 disabled={isCommitting}
                 onClick={handleCommit}
               >
                 {isCommitting ? 'Committing...' : 'Yes, Save to Master'}
               </button>
             </div>
          </div>
        </div>
      )}

      <div className="page-header">
        <div>
          <div className="page-title">Classification Results</div>
          <div className="page-subtitle">
            {isProcessing ? `Processing batch... ${job?.progress ?? 0}%` :
             job?.status === 'DONE' ? `Batch classification complete · ${rows.length.toLocaleString()} records` :
             'Analysis report ready'}
          </div>
        </div>
        <div className="h-stack">
          {job?.status === 'DONE' && (
            <>
              {job.masterCommitted ? (
                <div className="text-muted" style={{ fontSize: '12px', fontWeight: 600, marginRight: '12px' }}>
                  ✓ Saved to master at {new Date(job.updatedAt).toLocaleTimeString()}
                </div>
              ) : (
                <button 
                  className={`btn btn-primary ${counts['REVIEW'] > 0 ? 'btn-warn' : ''}`}
                  style={{ background: 'var(--status-unique)', opacity: !job.downloadedAt ? 0.5 : 1 }}
                  disabled={!job.downloadedAt || isCommitting}
                  onClick={() => setIsShowConfirm(true)}
                  title={!job.downloadedAt ? "Download results first to enable saving" : ""}
                >
                  Save to Master {counts['REVIEW'] > 0 && `(${counts['UNIQUE']})`}
                </button>
              )}
              <div style={{ width: '1px', height: '24px', background: 'var(--border)', margin: '0 8px' }} />
              <select 
                className="form-select" 
                style={{ width: '100px' }}
                value={downloadFormat}
                onChange={(e) => setDownloadFormat(e.target.value)}
              >
                <option value="csv">.CSV</option>
                <option value="xlsx">.XLSX</option>
              </select>
              <a 
                href={`/api/download/${uploadId}?filter=unique&format=${downloadFormat}`} 
                onClick={() => {
                  // Optimistically update downloadedAt so the button enables without a refresh
                  if (!job.downloadedAt) {
                    setTimeout(() => {
                      setJob((prev: any) => ({ ...prev, downloadedAt: new Date().toISOString() }))
                    }, 1000)
                  }
                }}
                download={`unique_leads_${uploadId}.${downloadFormat}`} 
                className="btn btn-primary"
                style={{ background: 'var(--accent)', boxShadow: '0 4px 12px rgba(16,185,129,0.2)' }}
              >
                ⬇ Download Unique
              </a>
              <a 
                href={`/api/download/${uploadId}?format=${downloadFormat}`} 
                onClick={() => {
                  if (!job.downloadedAt) {
                    setTimeout(() => {
                      setJob((prev: any) => ({ ...prev, downloadedAt: new Date().toISOString() }))
                    }, 1000)
                  }
                }}
                download={`results_${uploadId}.${downloadFormat}`} 
                className="btn btn-secondary"
              >
                ⬇ Full Report
              </a>
            </>
          )}
          <Link href="/executive/upload" className="btn btn-secondary">↑ New Upload</Link>
        </div>
      </div>

      <div className="page-body">
        {/* Progress */}
        {isProcessing && (
          <div className="card mb-lg">
            <div className="card-body">
               <div className="flex-between mb-md">
                 <div className="card-title">⚙ Classifying records...</div>
                 <span className="badge badge-pending">{job?.progress ?? 0}%</span>
               </div>
               <div className="progress-bar-wrap">
                 <div className="progress-bar-fill" style={{ width: `${job?.progress ?? 0}%` }} />
               </div>
               <div className="text-muted mt-md" style={{ fontSize: '11px' }}>
                 Processing in chunks of 500 · Checking suppression lists → customer registries → master database
               </div>
            </div>
          </div>
        )}

        {/* Stat cards */}
        {!isProcessing && (
          <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(5, 1fr)' }}>
            {statCards.map(s => (
              <div
                key={s.key}
                className="stat-card"
                style={{ cursor: 'pointer', borderColor: filter === s.key ? s.color : 'var(--border)' }}
                onClick={() => setFilter(filter === s.key ? 'ALL' : s.key)}
              >
                <div className="stat-label">{s.label}</div>
                <div className="stat-value" style={{ color: s.color }}>
                  {(counts[s.key] ?? 0).toLocaleString()}
                </div>
                <div className="stat-sub">
                  {rows.length > 0 ? `${Math.round(((counts[s.key]??0)/rows.length)*100)}%` : '0%'} yield
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Table */}
        {!isProcessing && rows.length > 0 && (
          <div className="card">
            <div className="card-header">
               <div className="card-title">⊞ Results Breakdown ({filtered.length.toLocaleString()})</div>
               <div className="h-stack">
                 <input
                   className="form-input"
                   style={{ width: '260px' }}
                   placeholder="Search email or company..."
                   value={query}
                   onChange={e => { setQuery(e.target.value); setPage(1) }}
                 />
                 <select
                   className="form-select"
                   style={{ width: '160px' }}
                   value={filter}
                   onChange={e => { setFilter(e.target.value); setPage(1) }}
                 >
                   <option value="ALL">All Statuses</option>
                   {statCards.map(s => <option key={s.key} value={s.key}>{s.label}</option>)}
                 </select>
               </div>
            </div>

            <div className="card-body" style={{ padding: 0 }}>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th style={{ paddingLeft: 'var(--sp-xl)' }}>#</th>
                      <th>Email</th>
                      <th>Company</th>
                      <th>Status</th>
                      <th>Reasoning</th>
                      <th style={{ paddingRight: 'var(--sp-xl)' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paginated.map(r => (
                      <tr key={r.id}>
                        <td className="text-muted font-mono" style={{ paddingLeft: 'var(--sp-xl)' }}>{r.rowIndex + 1}</td>
                        <td className="font-mono" style={{ fontWeight: 600 }}>
                          {(() => {
                            if (r.normalizedEmail || r.email) return r.normalizedEmail || r.email;
                            const raw = JSON.parse((r as any).rawData || '{}');
                            const emailVal = Object.values(raw).find(v => typeof v === 'string' && v.includes('@'));
                            if (emailVal) return emailVal as string;
                            const liKey = Object.keys(raw).find(k => k.toLowerCase().includes('linkedin'));
                            if (liKey) return (raw[liKey] as string).replace(/^https?:\/\/(www\.)?linkedin\.com\/in\//, '');
                            const fallback = Object.values(raw).find(v => v && typeof v === 'string' && String(v).length > 2);
                            return (fallback as string) || '—';
                          })()}
                        </td>
                        <td>
                          {(() => {
                            if (r.company && String(r.company).trim() !== '' && r.company !== '—') return r.company;
                            const raw = JSON.parse((r as any).rawData || '{}');
                            const companyKeys = ['company', 'organization', 'business', 'account', 'employer', 'firm', 'corp'];
                            const foundKey = Object.keys(raw).find(k => 
                              companyKeys.some(ck => k.toLowerCase().includes(ck))
                            );
                            const val = foundKey ? raw[foundKey] : null;
                            return (val && String(val).trim() !== '') ? String(val) : '—';
                          })()}
                        </td>
                        <td><span className={BADGE[r.status] ?? 'badge badge-pending'}>{STATUS_LABEL[r.status] ?? r.status}</span></td>
                        <td className="text-muted" style={{ fontSize: '11px', maxWidth: '300px' }}>
                          <div style={{ fontWeight: 700, color: 'var(--text-main)', marginBottom: '2px' }}>{r.matchedSource || 'New Lead'}</div>
                          {r.reason || '—'}
                        </td>
                        <td style={{ paddingRight: 'var(--sp-xl)' }}>
                          {r.status === 'REVIEW' && (
                            <div className="h-stack" style={{ gap: '8px' }}>
                              <button 
                                className="btn btn-sm" 
                                style={{ background: 'var(--status-unique)', color: 'white', padding: '4px 10px', fontSize: '11px' }}
                                onClick={() => handleResolve(r.id, 'UNIQUE')}
                              >
                                Keep Unique
                              </button>
                              <button 
                                className="btn btn-sm" 
                                style={{ background: 'var(--status-duplicate)', color: 'white', padding: '4px 10px', fontSize: '11px' }}
                                onClick={() => handleResolve(r.id, 'DUPLICATE')}
                              >
                                Mark Duplicate
                              </button>
                            </div>
                          )}
                          {r.status !== 'REVIEW' && <span className="text-muted">—</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="card-footer">
                <div className="h-stack" style={{ justifyContent: 'center', gap: 'var(--sp-xl)' }}>
                  <button className="btn btn-secondary btn-sm" onClick={() => setPage(p => Math.max(1, p-1))} disabled={page===1}>← Previous</button>
                  <span style={{ fontSize: '13px', fontWeight: 700 }}>Page {page} of {totalPages}</span>
                  <button className="btn btn-secondary btn-sm" onClick={() => setPage(p => Math.min(totalPages, p+1))} disabled={page===totalPages}>Next Page →</button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </>
  )
}
