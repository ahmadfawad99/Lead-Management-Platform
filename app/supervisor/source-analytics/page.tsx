'use client'
import { useEffect, useState } from 'react'
import {
  Radar, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis,
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, Legend, ComposedChart, Line, Area
} from 'recharts'

const COLORS = ['#2563eb', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4']

export default function SourceAnalyticsPage() {
  const [data, setData] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [days, setDays] = useState('30')

  useEffect(() => {
    setLoading(true)
    fetch(`/api/metrics/team?days=${days}`)
      .then(r => r.json())
      .then(d => { setData(d); setLoading(false) })
      .catch(() => setLoading(false))
  }, [days])

  // Transform for Radar Chart (comparing first 3-4 sources)
  const radarData = (data?.sources ?? []).slice(0, 4).map((s: any) => ({
    subject: s.sourceName,
    "Freshness (Unique)": s.uniqueRatio,
    "Cleanliness (No Unsub)": 100 - Math.round((s.unsub / s.totalLeads) * 100 || 0),
    "Efficiency (Low Dup)": 100 - s.duplicateRatio,
    "New Market (No Cust)": 100 - Math.round((s.customers / s.totalLeads) * 100 || 0),
    fullMark: 100,
  }))

  const metrics = [
    { label: 'Top Performing Source', value: data?.sources[0]?.sourceName || '—', sub: `${data?.sources[0]?.uniqueRatio || 0}% Unique Rate` },
    { label: 'Average Rejection', value: `${Math.round(data?.sources.reduce((a:any,b:any)=>a+(b.rejectionRatio||0),0)/data?.sources.length || 0)}%`, sub: 'Across all sources' },
    { label: 'Total Source Diversity', value: data?.sources.length || 0, sub: 'Active lead providers' },
  ]

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Lead Source Intelligence</h1>
          <p className="page-subtitle">Comparative analysis of provider quality and conversion potential</p>
        </div>
        <div className="flex-center gap-3">
          <select className="form-select" value={days} onChange={e => setDays(e.target.value)} style={{ width: '150px' }}>
            <option value="7">Last 7 Days</option>
            <option value="30">Last 30 Days</option>
            <option value="90">Last 90 Days</option>
          </select>
        </div>
      </div>

      <div className="page-body">
        {/* Top KPI Row */}
        <div className="stats-grid">
          {metrics.map(m => (
            <div key={m.label} className="stat-card">
              <div className="stat-label">{m.label}</div>
              <div className="stat-value">{m.value}</div>
              <div className="stat-sub">{m.sub}</div>
            </div>
          ))}
        </div>

        <div className="grid-layout grid-cols-2 mb-lg">
          {/* Main Comparison Chart */}
          <div className="card">
            <div className="card-header">
               <div className="card-title">📊 Source Quality Head-to-Head</div>
            </div>
            <div className="card-body">
              <div className="chart-wrap" style={{ height: '350px' }}>
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={data?.sources ?? []}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(255,255,255,0.05)" />
                    <XAxis dataKey="sourceName" stroke="var(--text-muted)" fontSize={11} />
                    <YAxis stroke="var(--text-muted)" fontSize={11} />
                    <Tooltip 
                      contentStyle={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-strong)', borderRadius: 'var(--radius)', boxShadow: 'var(--shadow-xl)' }}
                      itemStyle={{ fontSize: '12px' }}
                    />
                    <Legend iconType="circle" />
                    <Bar dataKey="uniqueLeads" name="Unique Leads" fill="var(--status-unique)" radius={[4, 4, 0, 0]} barSize={32} />
                    <Bar dataKey="duplicates" name="Duplicates" fill="var(--status-duplicate)" radius={[4, 4, 0, 0]} barSize={32} />
                    <Line type="monotone" dataKey="uniqueRatio" name="Yield %" stroke="var(--status-customer)" strokeWidth={3} dot={{ r: 4 }} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Radar Chart for Quality Balance */}
          <div className="card">
            <div className="card-header">
               <div className="card-title">🕸 Provider Quality Fingerprint</div>
            </div>
            <div className="card-body">
              <div className="chart-wrap" style={{ height: '350px' }}>
                {radarData.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <RadarChart cx="50%" cy="50%" outerRadius="70%" data={radarData}>
                      <PolarGrid stroke="rgba(255,255,255,0.1)" />
                      <PolarAngleAxis dataKey="subject" stroke="var(--text-muted)" fontSize={10} />
                      <Tooltip 
                         contentStyle={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-strong)', borderRadius: 'var(--radius)' }}
                      />
                      <Radar name="Freshness" dataKey="Freshness (Unique)" stroke={COLORS[0]} fill={COLORS[0]} fillOpacity={0.4} />
                      <Radar name="Cleanliness" dataKey="Cleanliness (No Unsub)" stroke={COLORS[1]} fill={COLORS[1]} fillOpacity={0.4} />
                      <Radar name="Efficiency" dataKey="Efficiency (Low Dup)" stroke={COLORS[2]} fill={COLORS[2]} fillOpacity={0.4} />
                    </RadarChart>
                  </ResponsiveContainer>
                ) : <div className="empty-state">Insufficient data for fingerprint</div>}
              </div>
            </div>
          </div>
        </div>

        {/* Detailed Leaderboard */}
        <div className="card">
          <div className="card-header">
             <div className="card-title">🏆 Provider Quality Leaderboard</div>
          </div>
          <div className="card-body" style={{ padding: 0 }}>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th style={{ paddingLeft: 'var(--sp-xl)' }}>Provider</th>
                    <th>Leads Audited</th>
                    <th>Unique Yield</th>
                    <th>Internal Dupes</th>
                    <th>Suppression Hits</th>
                    <th style={{ paddingRight: 'var(--sp-xl)' }}>Quality Score</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr><td colSpan={6} className="text-center py-12"><div className="spinner mx-auto" /></td></tr>
                  ) : data?.sources.map((s: any) => (
                    <tr key={s.sourceId}>
                      <td style={{ paddingLeft: 'var(--sp-xl)' }}>
                        <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{s.sourceName}</div>
                        <div className="text-muted" style={{ fontSize: '11px' }}>{s.uploads} uploads</div>
                      </td>
                      <td className="font-mono">{s.totalLeads.toLocaleString()}</td>
                      <td>
                        <div style={{ color: 'var(--status-unique)', fontWeight: 700 }}>{s.uniqueLeads.toLocaleString()}</div>
                        <div className="text-xs text-muted">{s.uniqueRatio}% yield</div>
                      </td>
                      <td>
                        <div style={{ fontWeight: 600 }}>{s.duplicates.toLocaleString()}</div>
                        <div className="text-xs text-muted">{s.duplicateRatio}% overlap</div>
                      </td>
                      <td>
                        <div style={{ fontWeight: 600 }}>{(s.unsub + s.customers + s.notInterested).toLocaleString()}</div>
                        <div className="text-xs text-muted">Exclusions</div>
                      </td>
                      <td style={{ paddingRight: 'var(--sp-xl)' }}>
                         <div className="h-stack" style={{ gap: '8px' }}>
                           <div className="progress-bar-wrap" style={{ width: '60px' }}>
                             <div 
                               className="progress-bar-fill" 
                               style={{ 
                                 width: `${s.uniqueRatio}%`, 
                                 backgroundColor: s.uniqueRatio > 70 ? 'var(--status-unique)' : s.uniqueRatio > 40 ? 'var(--status-customer)' : 'var(--status-duplicate)' 
                               }} 
                             />
                           </div>
                           <span style={{ fontSize: '12px', fontWeight: 700 }}>{s.uniqueRatio}%</span>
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
