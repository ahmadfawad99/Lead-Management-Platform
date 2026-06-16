'use client'
import { useEffect, useState } from 'react'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  LineChart, Line, Legend, AreaChart, Area, PieChart, Pie, Cell
} from 'recharts'

const COLORS = ['#2563eb', '#06b6d4', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6']

export default function AnalyticsReports() {
  const [data, setData] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [timeRange, setTimeRange] = useState('14')

  useEffect(() => {
    setLoading(true)
    fetch(`/api/metrics/team?days=${timeRange}`)
      .then(r => r.json())
      .then(d => { setData(d); setLoading(false) })
      .catch(() => setLoading(false))
  }, [timeRange])

  return (
    <>
      <div className="page-header">
        <div>
          <div className="page-title">Reporting & Analytics</div>
          <div className="page-subtitle">Deep dive into lead sources and team productivity</div>
        </div>
        <div className="flex-center gap-3">
          <select className="form-select" value={timeRange} onChange={e => setTimeRange(e.target.value)} style={{ width: '160px' }}>
            <option value="7">Last 7 Days</option>
            <option value="14">Last 14 Days</option>
            <option value="30">Last 30 Days</option>
            <option value="90">Last 90 Days</option>
          </select>
        </div>
      </div>

      <div className="page-body">
        {/* Row 1: Team Productivity & Source Split */}
        <div className="grid-layout grid-cols-2 mb-lg">
          <div className="card">
            <div className="card-header">
               <div className="card-title">📈 Team productivity (Total vs Unique)</div>
            </div>
            <div className="card-body">
              <div className="chart-wrap" style={{ height: '320px' }}>
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data?.daily ?? []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
                    <XAxis dataKey="date" stroke="var(--text-muted)" fontSize={11} tickFormatter={(val) => val.split('-').slice(1).join('/')} />
                    <YAxis stroke="var(--text-muted)" fontSize={11} />
                    <Tooltip contentStyle={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-strong)', borderRadius: 'var(--radius)', boxShadow: 'var(--shadow-xl)' }} />
                    <Legend verticalAlign="top" height={36} iconType="circle" />
                    <Area type="monotone" dataKey="totalRows" stroke="var(--text-muted)" fill="var(--text-muted)" fillOpacity={0.1} name="Total Leads" />
                    <Area type="monotone" dataKey="totalUnique" stroke="var(--status-unique)" fill="var(--status-unique)" fillOpacity={0.2} name="Unique Leads" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-header">
               <div className="card-title">🥧 Lead Source Contribution</div>
            </div>
            <div className="card-body">
              <div className="chart-wrap" style={{ height: '320px' }}>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={data?.sources ?? []}
                      cx="50%" cy="50%"
                      innerRadius={60}
                      outerRadius={80}
                      paddingAngle={5}
                      dataKey="totalLeads"
                      nameKey="sourceName"
                      stroke="none"
                    >
                      {(data?.sources ?? []).map((entry: any, index: number) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-strong)', borderRadius: 'var(--radius)' }} />
                    <Legend iconType="circle" />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>

        {/* Row 2: Lead Quality by Source */}
        <div className="card mb-lg">
          <div className="card-header">
             <div className="card-title">🧬 Lead Quality & Rejection Ratio by Source</div>
          </div>
          <div className="card-body">
            <div className="chart-wrap" style={{ height: '380px' }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data?.sources ?? []} layout="vertical" margin={{ left: 40, right: 40 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" horizontal={false} />
                  <XAxis type="number" stroke="var(--text-muted)" fontSize={11} domain={[0, 100]} tickFormatter={(val) => `${val}%`} />
                  <YAxis dataKey="sourceName" type="category" stroke="var(--text-muted)" fontSize={11} width={100} />
                  <Tooltip contentStyle={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-strong)', borderRadius: 'var(--radius)' }} />
                  <Legend iconType="circle" />
                  <Bar dataKey="uniqueRatio" name="Unique Lead %" fill="var(--status-unique)" radius={[0, 4, 4, 0]} barSize={16} />
                  <Bar dataKey="duplicateRatio" name="Duplicate %" fill="var(--status-duplicate)" radius={[0, 4, 4, 0]} barSize={16} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Performance Table */}
        <div className="card">
          <div className="card-header">
             <div className="card-title">📑 Lead Source Statistics Detail</div>
          </div>
          <div className="card-body" style={{ padding: 0 }}>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th style={{ paddingLeft: 'var(--sp-xl)' }}>Source Name</th>
                    <th>Uploads</th>
                    <th>Total Leads</th>
                    <th>Unique</th>
                    <th>Duplicates</th>
                    <th>Suppressed</th>
                    <th className="text-right" style={{ paddingRight: 'var(--sp-xl)' }}>Yield %</th>
                  </tr>
                </thead>
                <tbody>
                  {(data?.sources ?? []).map((s: any) => (
                    <tr key={s.sourceName}>
                      <td style={{ fontWeight: 700, paddingLeft: 'var(--sp-xl)' }}>{s.sourceName}</td>
                      <td>{s.uploads}</td>
                      <td className="font-mono">{s.totalLeads.toLocaleString()}</td>
                      <td style={{ color: 'var(--status-unique)', fontWeight: 700 }}>{s.uniqueLeads.toLocaleString()}</td>
                      <td style={{ color: 'var(--status-duplicate)' }}>{s.duplicates.toLocaleString()}</td>
                      <td style={{ color: 'var(--status-unsub)' }}>{s.unsub.toLocaleString()}</td>
                      <td className="text-right" style={{ paddingRight: 'var(--sp-xl)' }}>
                        <span className="badge badge-unique" style={{ minWidth: '60px', justifyContent: 'center' }}>
                          {s.uniqueRatio}%
                        </span>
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
