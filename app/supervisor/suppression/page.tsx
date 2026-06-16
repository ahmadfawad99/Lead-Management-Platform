'use client'
import { useEffect, useState, useRef } from 'react'

interface SuppressionList {
  id: string; name: string; type: string; _count: { entries: number }
}

export default function SuppressionManager() {
  const [lists, setLists] = useState<SuppressionList[]>([])
  const [loading, setLoading] = useState(true)
  const [listType, setListType] = useState('UNSUBSCRIBE')
  const [listName, setListName] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [uploading, setUploading] = useState(false)
  const [message, setMessage] = useState<{ type: 'success'|'error', text: string } | null>(null)

  const fileInputRef = useRef<HTMLInputElement>(null)

  const fetchLists = async () => {
    const res = await fetch('/api/suppression/upload')
    const data = await res.json()
    setLists(data)
    setLoading(false)
  }

  useEffect(() => { fetchLists() }, [])

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!file || !listName) return
    setUploading(true); setMessage(null)

    const fd = new FormData()
    fd.append('file', file)
    fd.append('listType', listType)
    fd.append('listName', listName)

    try {
      const res = await fetch('/api/suppression/upload', { method: 'POST', body: fd })
      const data = await res.json()
      if (res.ok) {
        setMessage({ type: 'success', text: `Successfully imported ${data.inserted} entries.` })
        setFile(null); setListName(''); if (fileInputRef.current) fileInputRef.current.value = ''
        fetchLists()
      } else {
        setMessage({ type: 'error', text: data.error || 'Upload failed.' })
      }
    } catch {
      setMessage({ type: 'error', text: 'Network error.' })
    } finally {
      setUploading(false)
    }
  }

  return (
    <>
      <div className="page-header">
        <div>
          <div className="page-title">Suppression Management</div>
          <div className="page-subtitle">Manage global opt-out and exclusion lists</div>
        </div>
      </div>

      <div className="page-body" style={{ maxWidth: '1000px', margin: '0 auto' }}>
        <div className="v-stack" style={{ gap: 'var(--sp-xl)' }}>
          {/* Upload New List */}
          <div className="card">
            <div className="card-header">
               <div className="card-title">↑ Import Suppression Data</div>
            </div>
            <div className="card-body">
              {message && <div className={`alert alert-${message.type} mb-lg`}>{message.text}</div>}
              <form onSubmit={handleUpload} className="grid-layout grid-cols-2">
                <div className="v-stack">
                  <div className="form-group">
                    <label className="form-label">List Identifier</label>
                    <input
                      className="form-input"
                      placeholder="e.g. Master Suppression Q2"
                      value={listName}
                      onChange={e => setListName(e.target.value)}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Classification Logic</label>
                    <select className="form-select" value={listType} onChange={e => setListType(e.target.value)}>
                      <option value="UNSUBSCRIBE">Unsubscribe (Global Opt-out)</option>
                      <option value="NOT_INTERESTED">Not Interested (Low Quality)</option>
                    </select>
                  </div>
                </div>

                <div className="v-stack">
                  <div className="form-group">
                    <label className="form-label">Data Source (CSV/XLSX)</label>
                    <div 
                      className="upload-zone" 
                      onClick={() => fileInputRef.current?.click()}
                      style={{ padding: 'var(--sp-lg)', borderStyle: 'dashed' }}
                    >
                      <div style={{ fontSize: '24px', marginBottom: '8px' }}>{file ? '📄' : '📁'}</div>
                      <div style={{ fontSize: '13px', fontWeight: 600 }}>{file ? file.name : 'Select or drop file'}</div>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept=".csv,.xlsx"
                        style={{ display: 'none' }}
                        onChange={e => setFile(e.target.files?.[0] || null)}
                      />
                    </div>
                  </div>
                  <button className="btn btn-primary btn-lg" type="submit" disabled={uploading} style={{ height: '52px', marginTop: 'auto' }}>
                    {uploading ? <><span className="spinner" /> Processing...</> : 'Execute Import'}
                  </button>
                </div>
              </form>
            </div>
          </div>

          {/* Existing Lists */}
          <div className="card">
            <div className="card-header">
               <div className="card-title">📋 Active Suppression Registries</div>
            </div>
            <div className="card-body" style={{ padding: 0 }}>
              {loading ? (
                <div className="empty-state"><div className="spinner" /></div>
              ) : lists.length === 0 ? (
                <div className="empty-state">No suppression lists configured yet.</div>
              ) : (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th style={{ paddingLeft: 'var(--sp-xl)' }}>Registry Name</th>
                        <th>Classification Type</th>
                        <th className="text-right" style={{ paddingRight: 'var(--sp-xl)' }}>Record Count</th>
                      </tr>
                    </thead>
                    <tbody>
                      {lists.map(l => (
                        <tr key={l.id}>
                          <td style={{ fontWeight: 600, paddingLeft: 'var(--sp-xl)' }}>{l.name}</td>
                          <td>
                            <span className={l.type === 'UNSUBSCRIBE' ? 'badge badge-unsub' : 'badge badge-notinterested'}>
                              {l.type === 'UNSUBSCRIBE' ? 'Global Unsub' : 'Not Interested'}
                            </span>
                          </td>
                          <td className="text-right font-mono" style={{ paddingRight: 'var(--sp-xl)', color: 'var(--text-secondary)' }}>
                            {l._count.entries.toLocaleString()}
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
      </div>
    </>
  )
}
