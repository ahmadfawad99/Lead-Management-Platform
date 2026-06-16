'use client'
import { useEffect, useState } from 'react'
import { useSession } from 'next-auth/react'
import Link from 'next/link'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  LineChart, Line, Legend, AreaChart, Area
} from 'recharts'

interface TeamStats {
  daily: { date: string; totalUploads: number; totalRows: number; totalUnique: number }[]
  sources: { sourceName: string; totalLeads: number; uniqueLeads: number; uniqueRatio: number }[]
}

interface ExecMetric {
  userId: string; name: string; uploads: number; totalLeads: number; uniqueLeads: number; uniqueRatio: number
}

export default function SupervisorDashboard() {
  const { data: session } = useSession()
  const [teamStats, setTeamStats] = useState<TeamStats | null>(null)
  const [execs, setExecs] = useState<ExecMetric[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([
      fetch('/api/metrics/team?days=7').then(r => r.json()),
      fetch('/api/metrics/executive?days=7').then(r => r.json()),
    ]).then(([team, ex]) => {
      setTeamStats(team)
      setExecs(Array.isArray(ex) ? ex : [])
      setLoading(false)
    }).catch(() => setLoading(false))
  }, [])

  const totalLeads = teamStats?.daily.reduce((acc, d) => acc + d.totalRows, 0) ?? 0
  const totalUnique = teamStats?.daily.reduce((acc, d) => acc + d.totalUnique, 0) ?? 0

  return (
    <>
      <div className="page-header">
        <div>
          <div className="page-title">Supervisor Dashboard</div>
          <div className="page-subtitle">Team performance and lead quality monitoring</div>
        </div>
      </div>

      <div className="page-body">
        {/* Top summary cards */}
        <div className="stats-grid">
          <div className="stat-card">
            <div className="stat-label">Total Leads</div>
            <div className="stat-value">{loading ? '—' : totalLeads.toLocaleString()}</div>
            <div className="stat-sub">Team-wide processing</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">Unique Leads</div>
            <div className="stat-value" style={{ color: 'var(--status-unique)' }}>{loading ? '—' : totalUnique.toLocaleString()}</div>
            <div className="stat-sub">{totalLeads > 0 ? Math.round((totalUnique/totalLeads)*100) : 0}% contribution</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">Total Uploads</div>
            <div className="stat-value">{loading ? '—' : teamStats?.daily.reduce((acc, d) => acc + d.totalUploads, 0) ?? 0}</div>
            <div className="stat-sub">Completed batches</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">Active Executives</div>
            <div className="stat-value">{loading ? '—' : execs.length}</div>
            <div className="stat-sub">Logged in this week</div>
          </div>
        </div>

        <div className="grid-layout grid-cols-2 mb-6">
          {/* Daily Productivity Chart */}
          <div className="card">
            <div className="card-header">
              <div className="card-title">📈 Daily Productivity (Unique Leads)</div>
            </div>
            <div className="card-body">
              <div className="chart-wrap" style={{ minHeight: '300px' }}>
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={teamStats?.daily ?? []}>
                    <defs>
                      <linearGradient id="colorUnique" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="var(--accent)" stopOpacity={0.3}/>
                        <stop offset="95%" stopColor="var(--accent)" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.03)" vertical={false} />
                    <XAxis dataKey="date" stroke="var(--text-muted)" fontSize={11} tickLine={false} axisLine={false} tickFormatter={(val) => val.split('-').slice(1).join('/')} />
                    <YAxis stroke="var(--text-muted)" fontSize={11} tickLine={false} axisLine={false} />
                    <Tooltip
                      contentStyle={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-strong)', borderRadius: 'var(--radius)', boxShadow: 'var(--shadow-xl)', padding: '12px' }}
                      itemStyle={{ color: 'var(--text-primary)', fontSize: '12px' }}
                      cursor={{ stroke: 'var(--accent)', strokeWidth: 1 }}
                    />
                    <Area type="monotone" dataKey="totalUnique" stroke="var(--accent)" fillOpacity={1} fill="url(#colorUnique)" strokeWidth={3} name="Unique Leads" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Source Performance Chart */}
          <div className="card">
            <div className="card-header">
              <div className="card-title">📊 Sources by Unique Lead Ratio (%)</div>
            </div>
            <div className="card-body">
              <div className="chart-wrap" style={{ minHeight: '300px' }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={teamStats?.sources.slice(0,6) ?? []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.03)" vertical={false} />
                    <XAxis dataKey="sourceName" stroke="var(--text-muted)" fontSize={11} tickLine={false} axisLine={false} />
                    <YAxis stroke="var(--text-muted)" fontSize={11} tickLine={false} axisLine={false} />
                    <Tooltip
                      contentStyle={{ background: 'var(--bg-secondary)', border: '1px solid var(--border)', borderRadius: '12px', boxShadow: 'var(--shadow-card)', padding: '12px' }}
                      itemStyle={{ fontSize: '12px' }}
                      cursor={{ fill: 'rgba(255,255,255,0.05)' }}
                    />
                    <Bar dataKey="uniqueRatio" fill="var(--cyan)" radius={[6, 6, 0, 0]} name="Unique %" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>

        {/* Executive Breakdown Table */}
        <div className="card">
          <div className="card-header">
            <div className="card-title">👥 Executive Performance</div>
            <Link href="/supervisor/executives" className="btn btn-ghost btn-sm">View details →</Link>
          </div>
          <div className="card-body">
            {loading ? (
              <div className="empty-state"><div className="spinner" style={{ margin: '0 auto' }} /></div>
            ) : execs.length === 0 ? (
              <div className="empty-state">No activity records found.</div>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Executive</th>
                      <th>Uploads</th>
                      <th>Total Leads</th>
                      <th>Unique Leads</th>
                      <th>Unique Ratio</th>
                      <th className="text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {execs.map(e => (
                      <tr key={e.userId}>
                        <td>
                          <div className="profile-block">
                            <div className="sidebar-avatar">
                              {e.name.split(' ').map(n=>n[0]).join('')}
                            </div>
                            <div className="profile-info">
                              <span className="profile-name">{e.name}</span>
                              <span className="profile-sub">Lead Executive</span>
                            </div>
                          </div>
                        </td>
                        <td>{e.uploads}</td>
                        <td>{e.totalLeads.toLocaleString()}</td>
                        <td style={{ color: 'var(--status-unique)', fontWeight: 600 }}>{e.uniqueLeads.toLocaleString()}</td>
                        <td>
                           <div className="h-stack" style={{ gap: '8px' }}>
                             <div className="progress-bar-wrap" style={{ width: '80px' }}>
                               <div className="progress-bar-fill" style={{ width: `${e.uniqueRatio}%`, background: 'var(--status-unique)' }} />
                             </div>
                             <span style={{ fontSize: '12px', fontWeight: 600 }}>{e.uniqueRatio}%</span>
                           </div>
                        </td>
                        <td className="text-right">
                          <Link href="/supervisor/executives" className="btn btn-secondary btn-sm">Details →</Link>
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
