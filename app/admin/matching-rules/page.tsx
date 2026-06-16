'use client'
import { useEffect, useState } from 'react'

interface Rule {
  id: string
  field: string
  matchType: string
  priority: number
  enabled: boolean
}

const FIELDS = ['EMAIL', 'PHONE', 'LINKEDIN_URL', 'DOMAIN', 'COMPANY']

export default function MatchingRulesPage() {
  const [rules, setRules] = useState<Rule[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    fetchRules()
  }, [])

  const fetchRules = async () => {
    const res = await fetch('/api/admin/rules')
    const data = await res.json()
    setRules(data)
    setLoading(false)
  }

  const toggleEnable = async (rule: Rule) => {
    setSaving(true)
    await fetch('/api/admin/rules', {
      method: 'POST',
      body: JSON.stringify({ ...rule, enabled: !rule.enabled }),
      headers: { 'Content-Type': 'application/json' },
    })
    fetchRules()
    setSaving(false)
  }

  const updatePriority = async (rule: Rule, newPriority: number) => {
    if (newPriority < 1) return
    setSaving(true)
    await fetch('/api/admin/rules', {
      method: 'POST',
      body: JSON.stringify({ ...rule, priority: newPriority }),
      headers: { 'Content-Type': 'application/json' },
    })
    fetchRules()
    setSaving(false)
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Matching Engine Configuration</h1>
          <p className="page-subtitle">Define the priority and fields used for lead classification</p>
        </div>
      </div>

      <div className="page-body">
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Active Matching Rules</h2>
          </div>
          
          <div className="card-body">
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Priority</th>
                    <th>Match Field</th>
                    <th>Match Logic</th>
                    <th>Status</th>
                    <th className="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr><td colSpan={5} className="text-center py-8">Loading rules...</td></tr>
                  ) : rules.map((r) => (
                    <tr key={r.id} style={{ opacity: r.enabled ? 1 : 0.5 }}>
                      <td>
                        <div className="h-stack">
                          <button 
                            className="btn btn-ghost btn-sm"
                            onClick={() => updatePriority(r, r.priority - 1)}
                            disabled={saving || r.priority === 1}
                          >
                            ▲
                          </button>
                          <span className="font-mono" style={{ fontWeight: 700, minWidth: '20px', textAlign: 'center' }}>{r.priority}</span>
                          <button 
                            className="btn btn-ghost btn-sm"
                            onClick={() => updatePriority(r, r.priority + 1)}
                            disabled={saving}
                          >
                            ▼
                          </button>
                        </div>
                      </td>
                      <td>
                        <span className="badge badge-pending">
                          {r.field}
                        </span>
                      </td>
                      <td>
                        <code className="text-xs">{r.matchType}</code>
                      </td>
                      <td>
                        <span className={`badge ${r.enabled ? 'badge-done' : 'badge-failed'}`}>
                          {r.enabled ? 'Enabled' : 'Disabled'}
                        </span>
                      </td>
                      <td className="text-right">
                        <button 
                          className={`btn ${r.enabled ? 'btn-secondary' : 'btn-primary'} btn-sm`}
                          onClick={() => toggleEnable(r)}
                          disabled={saving}
                        >
                          {r.enabled ? 'Disable' : 'Enable'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="card-footer">
            <p className="text-muted text-sm">
              💡 <strong>Priority</strong> determines the order in which fields are checked during the <strong>Duplicate</strong> detection phase. Lower numbers are checked first.
            </p>
          </div>
        </div>

        <div className="grid-layout grid-cols-2 mt-6">
          <div className="card">
            <div className="card-body">
              <h3 className="card-title mb-4">How it works</h3>
              <p className="text-muted text-sm" style={{ lineHeight: '1.6' }}>
                When a lead is uploaded, the matching engine iterates through these rules in priority order. 
                The first rule that finds a matching record in the Master Lead Database will mark the lead as a <strong>Duplicate</strong>.
              </p>
            </div>
          </div>
          <div className="card">
            <div className="card-body">
              <h3 className="card-title mb-4">Security Note</h3>
              <p className="text-muted text-sm" style={{ lineHeight: '1.6' }}>
                Matching rules apply specifically to the <strong>Duplicate</strong> check. 
                <strong>Suppression</strong> and <strong>Existing Customer</strong> matching have fixed system-level priorities (UNSUB &gt; Customer &gt; NI) for compliance and safety.
              </p>
            </div>
          </div>
        </div>
      </div>
    </>
  )
}
