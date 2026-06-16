'use client'
import { useState, useRef, useCallback, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useSession } from 'next-auth/react'

export default function UploadPage() {
  const { data: session } = useSession()
  const router            = useRouter()
  const fileInputRef      = useRef<HTMLInputElement>(null)

  const [file,        setFile]       = useState<File | null>(null)
  const [sourceId,    setSourceId]   = useState('')
  const [dragOver,    setDragOver]   = useState(false)
  const [uploading,   setUploading]  = useState(false)
  const [error,       setError]      = useState('')
  const [sources,     setSources]    = useState<{id:string,name:string}[]>([])

  // Column mapping modal state
  const [showModal,   setShowModal]  = useState(false)
  const [columns,     setColumns]    = useState<string[]>([])
  const [matchFields, setMatchFields] = useState<string[]>(['email'])
  const [parsing,     setParsing]    = useState(false)
  const [showDiskFullModal, setShowDiskFullModal] = useState(false)

  // Fetch sources on mount
  useEffect(() => {
    fetch('/api/sources').then(r => r.json()).then(s => setSources(Array.isArray(s) ? s : []))
  }, [])

  const handleFile = useCallback(async (f: File) => {
    const ext = f.name.split('.').pop()?.toLowerCase()
    if (!['csv','xlsx','xls'].includes(ext ?? '')) {
      setError('Only CSV and XLSX files are supported.'); return
    }
    if (f.size > 50 * 1024 * 1024) {
      setError('File must be under 50MB.'); return
    }
    setError('')
    setFile(f)

    // Parse headers to show column picker
    setParsing(true)
    try {
      const fd = new FormData()
      fd.append('file', f)
      const res  = await fetch('/api/upload/parse-headers', { method: 'POST', body: fd })
      const data = await res.json()
      if (res.ok && data.headers?.length > 0) {
        setColumns(data.headers)
        // Auto-select 'email' if present
        const emailCol = data.headers.find((h: string) => h === 'email' || h === 'email_address')
        setMatchFields(emailCol ? [emailCol] : [data.headers[0]])
        setShowModal(true)
      }
    } catch {
      // Non-fatal — user can still proceed, match field defaults to 'email'
    } finally {
      setParsing(false)
    }
  }, [])

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault(); setDragOver(false)
    const f = e.dataTransfer.files[0]
    if (f) handleFile(f)
  }, [handleFile])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!file) { setError('Please select a file.'); return }
    setUploading(true); setError('')

    const fd = new FormData()
    fd.append('file', file)
    if (sourceId)   fd.append('sourceId',   sourceId)
    fd.append('matchField', matchFields.join(','))

    try {
      const res  = await fetch('/api/upload', { method: 'POST', body: fd })
      const data = await res.json()
      if (!res.ok) {
        if (data.errorType === 'DISK_FULL') {
          setShowDiskFullModal(true)
        } else {
          setError(data.error ?? 'Upload failed')
        }
        setUploading(false)
        return
      }
      router.push(`/executive/results/${data.uploadId}`)
    } catch {
      setError('Network error. Please try again.'); setUploading(false)
    }
  }

  const FIELD_LABELS: Record<string, string> = {
    email: 'Email Address', email_address: 'Email Address', phone: 'Phone Number',
    linkedin_url: 'LinkedIn URL', linkedin: 'LinkedIn URL', name: 'Full Name',
    company: 'Company', job_title: 'Job Title',
  }

  return (
    <>
      <div className="page-header">
        <div>
          <div className="page-title">Upload Leads</div>
          <div className="page-subtitle">Standardize and classify your lead lists with LeadPro AI</div>
        </div>
      </div>

      {/* ── Column Mapping Modal ─────────────────────────────────────────────── */}
      {showModal && (
        <div style={{
          position: 'fixed', inset: 0, zIndex: 1000,
          background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 'var(--sp-xl)',
        }}>
          <div className="card" style={{
            width: '100%', maxWidth: '560px',
            boxShadow: 'var(--shadow-lg)',
            animation: 'fadeIn 0.2s ease',
          }}>
            <div className="card-header" style={{ borderBottom: '1px solid var(--border)' }}>
              <div className="v-stack" style={{ gap: '4px' }}>
                <div className="card-title">🔗 Map Deduplication Column</div>
                <div className="text-muted" style={{ fontSize: '12px' }}>
                  We detected <strong>{columns.length}</strong> columns in <strong>{file?.name}</strong>. Select which field to use for duplicate checking.
                </div>
              </div>
            </div>
            <div className="card-body v-stack" style={{ 
              gap: 'var(--sp-lg)', 
              maxHeight: '400px', 
              overflowY: 'auto',
              paddingRight: 'var(--sp-sm)' 
            }}>
              <div className="v-stack" style={{ gap: 'var(--sp-md)' }}>
                {columns.map(col => {
                  const label = FIELD_LABELS[col] ?? col.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())
                  const isSelected = matchFields.includes(col)
                  return (
                    <label
                      key={col}
                      htmlFor={`col-${col}`}
                      style={{
                        display: 'flex', alignItems: 'center', gap: '14px',
                        padding: 'var(--sp-md)',
                        borderRadius: 'var(--radius)',
                        border: `2px solid ${isSelected ? 'var(--accent)' : 'var(--border)'}`,
                        background: isSelected ? 'var(--accent-glow)' : 'var(--bg-secondary)',
                        cursor: 'pointer',
                        transition: 'all var(--transition)',
                      }}
                    >
                      <input
                        id={`col-${col}`}
                        type="checkbox"
                        value={col}
                        checked={isSelected}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setMatchFields([...matchFields, col])
                          } else {
                            setMatchFields(matchFields.filter(f => f !== col))
                          }
                        }}
                        style={{ accentColor: 'var(--accent)', width: '18px', height: '18px' }}
                      />
                      <div className="v-stack" style={{ gap: '2px' }}>
                        <div style={{ fontWeight: 700, fontSize: '13px' }}>{label}</div>
                        <div className="text-muted" style={{ fontSize: '10px', fontFamily: 'monospace' }}>{col}</div>
                      </div>
                      {isSelected && (
                        <span style={{ marginLeft: 'auto', color: 'var(--accent)', fontWeight: 800, fontSize: '12px' }}>✓ ACTIVE</span>
                      )}
                    </label>
                  )
                })}
              </div>

              <div style={{
                padding: 'var(--sp-md)', borderRadius: 'var(--radius)',
                background: 'rgba(55,99,235,0.06)', border: '1px solid var(--accent-light)',
                fontSize: '12px', color: 'var(--text-muted)',
              }}>
                ℹ Select one or more fields. Deduplication will flag a lead if a match is found in <strong>any</strong> of the selected attributes.
              </div>
            </div>
            <div className="card-footer h-stack" style={{ gap: 'var(--sp-md)', justifyContent: 'flex-end', borderTop: '1px solid var(--border)' }}>
              <button
                className="btn btn-secondary"
                onClick={() => { setFile(null); setShowModal(false) }}
                style={{ minWidth: '100px' }}
              >
                Cancel
              </button>
              <button
                id="confirm-mapping-btn"
                className="btn btn-primary"
                onClick={() => setShowModal(false)}
                disabled={matchFields.length === 0}
                style={{ minWidth: '160px' }}
              >
                Confirm {matchFields.length} Fields →
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Disk Full Warning Modal ───────────────────────────────────────────── */}
      {showDiskFullModal && (
        <div 
          id="disk-full-modal"
          style={{
            position: 'fixed', inset: 0, zIndex: 1000,
            background: 'rgba(5, 5, 10, 0.75)', backdropFilter: 'blur(8px)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 'var(--sp-xl)',
          }}
        >
          <div 
            className="card" 
            style={{
              width: '100%', maxWidth: '480px',
              border: '1px solid rgba(239, 68, 68, 0.2)',
              boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.5), 0 10px 10px -5px rgba(0, 0, 0, 0.4), 0 0 40px rgba(239, 68, 68, 0.1)',
              animation: 'fadeIn 0.25s ease',
              background: '#080b14',
            }}
          >
            <div className="card-body v-stack" style={{ gap: 'var(--sp-lg)', padding: '28px', alignItems: 'center', textAlign: 'center' }}>
              
              {/* Styled Glowing Warning Icon */}
              <div style={{
                width: '64px', height: '64px',
                borderRadius: '50%',
                background: 'rgba(239, 68, 68, 0.1)',
                border: '2px dashed rgba(239, 68, 68, 0.4)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                boxShadow: '0 0 20px rgba(239, 68, 68, 0.2)',
                marginBottom: '4px'
              }}>
                <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#ef4444" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                  <line x1="12" y1="9" x2="12" y2="13" />
                  <line x1="12" y1="17" x2="12.01" y2="17" />
                </svg>
              </div>

              {/* Title & Description */}
              <div className="v-stack" style={{ gap: '8px' }}>
                <h3 style={{ 
                  color: '#ef4444', 
                  fontSize: '20px', 
                  fontWeight: 800, 
                  margin: 0,
                  letterSpacing: '-0.025em'
                }}>
                  Storage Limit Reached
                </h3>
                <p className="text-muted" style={{ fontSize: '13px', lineHeight: '1.6', margin: 0 }}>
                  The lead list upload failed because the server&apos;s database storage is full. Please clear results or request a database expansion.
                </p>
              </div>

              {/* Action Info Box */}
              <div style={{
                width: '100%',
                padding: '12px 16px',
                borderRadius: 'var(--radius)',
                background: 'rgba(239, 68, 68, 0.04)',
                border: '1px solid rgba(239, 68, 68, 0.1)',
                fontSize: '11px',
                color: '#fca5a5',
                fontFamily: 'monospace',
                textAlign: 'left',
                lineHeight: '1.4'
              }}>
                <div>• Error: SQLITE_FULL (Insertion Failed)</div>
                <div>• Action Required: Clear results in &quot;My Results&quot;</div>
              </div>

              {/* Confirm / Close Button */}
              <button
                id="close-disk-full-modal"
                className="btn btn-primary"
                onClick={() => setShowDiskFullModal(false)}
                style={{
                  width: '100%',
                  height: '46px',
                  background: '#ef4444',
                  borderColor: '#ef4444',
                  color: '#fff',
                  fontWeight: 700,
                  fontSize: '14px',
                  boxShadow: '0 4px 12px rgba(239, 68, 68, 0.25)',
                  cursor: 'pointer',
                  transition: 'all var(--transition)'
                }}
              >
                Acknowledge
              </button>

            </div>
          </div>
        </div>
      )}

      <div className="page-body">
        {error && <div className="alert alert-error mb-lg">⚠ {error}</div>}

        <div className="grid-layout" style={{ gridTemplateColumns: 'minmax(0, 1.5fr) minmax(0, 1fr)', alignItems: 'start' }}>
          {/* Main Action Column */}
          <form onSubmit={handleSubmit} className="v-stack" style={{ gap: 'var(--sp-lg)' }}>
            {/* Drop zone */}
            <div className="card">
              <div className="card-header">
                <div className="card-title">📤 Data Import</div>
              </div>
              <div className="card-body">
                <div
                  id="upload-dropzone"
                  className={`upload-zone ${dragOver ? 'drag-over' : ''}`}
                  onDragOver={e => { e.preventDefault(); setDragOver(true) }}
                  onDragLeave={() => setDragOver(false)}
                  onDrop={onDrop}
                  onClick={() => fileInputRef.current?.click()}
                  style={{ minHeight: '220px', position: 'relative' }}
                >
                  {parsing && (
                    <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.4)', borderRadius: 'inherit', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px', zIndex: 2, color: '#fff', fontWeight: 700 }}>
                      <span className="spinner" /> Reading columns...
                    </div>
                  )}
                  <div className="upload-zone-icon" style={{ fontSize: '40px', marginBottom: 'var(--sp-md)' }}>
                    {file ? '📄' : '☁️'}
                  </div>
                  {file ? (
                    <>
                      <div className="upload-zone-title" style={{ fontSize: '16px', fontWeight: 700 }}>{file.name}</div>
                      <div className="upload-zone-sub" style={{ fontSize: '13px', opacity: 0.7 }}>{(file.size / (1024 * 1024)).toFixed(2)} MB · Validated payload</div>
                      {matchFields.length > 0 && (
                        <div style={{ marginTop: 'var(--sp-md)', padding: '6px 14px', borderRadius: '20px', background: 'var(--accent-glow)', color: 'var(--accent-light)', fontSize: '11px', fontWeight: 700 }}>
                          🔗 {matchFields.length} Match Fields Active
                        </div>
                      )}
                      <div className="btn btn-secondary btn-sm mt-lg">Replace Document</div>
                    </>
                  ) : (
                    <>
                      <div className="upload-zone-title" style={{ fontSize: '16px', fontWeight: 700 }}>Drop your lead list here</div>
                      <div className="upload-zone-sub" style={{ fontSize: '13px', opacity: 0.7 }}>Support for CSV and Excel files up to 50MB</div>
                      <div className="btn btn-secondary btn-sm mt-lg">Select from Device</div>
                    </>
                  )}
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".csv,.xlsx,.xls"
                    style={{ display: 'none' }}
                    onChange={e => e.target.files?.[0] && handleFile(e.target.files[0])}
                    id="file-input"
                  />
                </div>
              </div>
            </div>

            {/* Source selector */}
            <div className="card">
              <div className="card-header">
                <div className="card-title">🔗 Attribution</div>
              </div>
              <div className="card-body">
                <label className="form-label" style={{ fontSize: '12px', fontWeight: 700, textTransform: 'uppercase', marginBottom: '8px', display: 'block', opacity: 0.6 }}>Primary Lead Source</label>
                <select
                  id="source-select"
                  className="form-select"
                  value={sourceId}
                  onChange={e => setSourceId(e.target.value)}
                  style={{ height: '48px', fontSize: '14px' }}
                >
                  <option value="">Select source attribution...</option>
                  {sources.map(s => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
                <p className="text-muted mt-md" style={{ fontSize: '11px' }}>Attributing leads to a source improves ROI analytics and provider quality scores.</p>
              </div>
            </div>

            <button
              id="upload-submit-btn"
              type="submit"
              className="btn btn-primary"
              disabled={!file || uploading || parsing}
              style={{ width: '100%', height: '56px', fontSize: '16px', fontWeight: 700, boxShadow: 'var(--shadow-lg)' }}
            >
              {uploading ? <><span className="spinner" /> Synthesizing Data...</> : '🚀 Initiate Classification'}
            </button>
          </form>

          {/* Info & Steps Column */}
          <div className="v-stack" style={{ gap: 'var(--sp-lg)' }}>
            <div className="card" style={{ border: '1px solid var(--accent-light)', background: 'rgba(55, 99, 235, 0.02)' }}>
              <div className="card-header">
                <div className="card-title" style={{ color: 'var(--accent)' }}>📋 Requirements</div>
              </div>
              <div className="card-body">
                <ul className="v-stack" style={{ gap: 'var(--sp-md)', padding: 0, listStyle: 'none' }}>
                  <li className="h-stack" style={{ alignItems: 'start', gap: '12px' }}>
                    <span style={{ color: 'var(--accent)', fontWeight: 800 }}>•</span>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '13px' }}>Flexible Matching</div>
                      <div className="text-muted" style={{ fontSize: '11px' }}>After upload, select which column to use for deduplication (email, phone, LinkedIn, etc.).</div>
                    </div>
                  </li>
                  <li className="h-stack" style={{ alignItems: 'start', gap: '12px' }}>
                    <span style={{ color: 'var(--accent)', fontWeight: 800 }}>•</span>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '13px' }}>Supported Attributes</div>
                      <div className="text-muted" style={{ fontSize: '11px' }}>Name, Email, Company, Job Title, Phone, and LinkedIn URL.</div>
                    </div>
                  </li>
                  <li className="h-stack" style={{ alignItems: 'start', gap: '12px' }}>
                    <span style={{ color: 'var(--accent)', fontWeight: 800 }}>•</span>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '13px' }}>Payload Limits</div>
                      <div className="text-muted" style={{ fontSize: '11px' }}>Maximum 500,000 rows per batch. Larger files should be split.</div>
                    </div>
                  </li>
                  <li className="h-stack" style={{ alignItems: 'start', gap: '12px' }}>
                    <span style={{ color: 'var(--accent)', fontWeight: 800 }}>•</span>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '13px' }}>Deferred Commit</div>
                      <div className="text-muted" style={{ fontSize: '11px' }}>Unique leads are only added to the master database when you download the report.</div>
                    </div>
                  </li>
                </ul>
              </div>
            </div>

            <div className="card">
              <div className="card-header">
                <div className="card-title">⚙️ Process Intelligence</div>
              </div>
              <div className="card-body">
                <div className="v-stack" style={{ gap: 'var(--sp-md)' }}>
                  {[
                    ['✨', 'Validation', 'Ensuring data integrity and schema compliance'],
                    ['🧹', 'Normalization', 'Cleaning emails and standardizing string formats'],
                    ['🏷', 'Classification', 'Running cross-source duplication and suppression checks'],
                    ['📊', 'Generation', 'Finalizing intelligence reports — commit on download'],
                  ].map(([icon, step, desc]) => (
                    <div key={step} className="h-stack" style={{ gap: 'var(--sp-md)', padding: 'var(--sp-sm)', borderRadius: 'var(--radius)', background: 'var(--bg-secondary)' }}>
                      <div style={{ fontSize: '16px' }}>{icon}</div>
                      <div className="v-stack" style={{ gap: '2px' }}>
                        <div style={{ fontWeight: 700, fontSize: '12px' }}>{step}</div>
                        <div className="text-muted" style={{ fontSize: '10px' }}>{desc}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  )
}
