import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Ship, Package, Container, CheckCircle2, PackageSearch, Search } from 'lucide-react'
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from 'recharts'
import api, { apiError } from '../api'
import { useAuth } from '../context/AuthContext'
import { SkeletonCards, SkeletonRows, EmptyState } from '../components/Skeleton'
import { fmtDate, roleLabel } from '../utils/format'

const COLORS = { import: '#2563eb', export: '#0e9a8b' }

export default function Dashboard() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const displayName = (user?.name || '').replace(/\s*\([^)]*\)\s*$/, '')

  useEffect(() => {
    api.get('/dashboard').then(({ data }) => setData(data)).catch((err) => setError(apiError(err)))
  }, [])

  const header = (
    <>
      <p className="dash-eyebrow">Port operations · Overview</p>
      <h1>Operations Dashboard</h1>
      <p className="muted">Welcome back, {displayName} · {roleLabel(user?.role)}</p>
      <form className="dash-search" onSubmit={(e) => { e.preventDefault(); if (query.trim()) navigate(`/track?id=${encodeURIComponent(query.trim())}`) }}>
        <Search size={17} />
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Track by tracking ID or container no." />
      </form>
    </>
  )

  if (error) return <p className="error">{error}</p>
  if (!data) return <div>{header}<SkeletonCards /><SkeletonRows /></div>

  const mix = [
    { name: 'Import', value: data.importCount, fill: COLORS.import },
    { name: 'Export', value: data.exportCount, fill: COLORS.export },
  ].filter((d) => d.value > 0)
  const totalMix = data.importCount + data.exportCount
  const maxStatus = Math.max(1, ...data.statusBreakdown.map((s) => s.count))
  const stats = [
    { icon: Ship, value: data.totalShips, label: 'Total ships', cls: 'navy' },
    { icon: Package, value: data.totalShipments, label: 'Total shipments', cls: 'blue' },
    { icon: Container, value: data.totalContainers, label: 'Total containers', cls: 'teal' },
    { icon: CheckCircle2, value: data.delivered, label: 'Delivered', cls: 'green' },
  ]

  return (
    <div className="dashboard-a">
      {header}
      <div className="stats">
        {stats.map(({ icon: Icon, value, label, cls }) => (
          <div className="stat" key={label}>
            <div className={`stat-icon ${cls}`}><Icon size={20} /></div>
            <div><strong>{value}</strong><span>{label}</span></div>
          </div>
        ))}
      </div>

      <div className="grid-2">
        <div className="card">
          <h2>Import vs Export</h2>
          {mix.length === 0 ? (
            <EmptyState icon={PackageSearch} title="No shipments yet" hint="Import and export counts will appear here." />
          ) : (
            <div className="mix-wrap">
              <div className="mix-chart">
                <ResponsiveContainer width="100%" height={170}>
                  <PieChart>
                    <Pie data={mix} dataKey="value" nameKey="name" innerRadius={52} outerRadius={78} paddingAngle={3}>
                      {mix.map((d) => <Cell key={d.name} fill={d.fill} />)}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
                <div className="mix-center"><strong>{totalMix}</strong><span>shipments</span></div>
              </div>
              <div className="mix-legend">
                <div><span className="dot import" /> Import <strong>{data.importCount}</strong><small>{totalMix ? Math.round(data.importCount / totalMix * 100) : 0}%</small></div>
                <div><span className="dot export" /> Export <strong>{data.exportCount}</strong><small>{totalMix ? Math.round(data.exportCount / totalMix * 100) : 0}%</small></div>
              </div>
            </div>
          )}
          <h3>Container pipeline</h3>
          <div className="pipeline">
            {data.statusBreakdown.map((s) => (
              <div className="pipeline-row" key={s.status}>
                <span>{s.status}</span>
                <div className="pipeline-track"><i className={s.status === 'Delivered' ? 'done' : ''} style={{ width: `${s.count / maxStatus * 100}%` }} /></div>
                <strong>{s.count}</strong>
              </div>
            ))}
          </div>
        </div>

        <div className="card">
          <div className="card-head"><h2>Vessel schedule</h2><Link to="/ships">View all</Link></div>
          {data.arrivingSoon.length === 0 && <EmptyState icon={Ship} title="No upcoming ships" hint="Ships with future arrivals will be listed here." />}
          {data.arrivingSoon.map((ship) => (
            <div key={ship._id} className="list-row">
              <div>
                <strong>{ship.name}</strong>
                <small>{ship.dockNumber} · {ship.company}</small>
                <small>Arrives {fmtDate(ship.arrivalDate)} · Departs {fmtDate(ship.departureDate)}</small>
              </div>
              <span className={`pill ${ship.status.toLowerCase()}`}>{ship.status}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="card">
        <div className="card-head"><h2>Recent shipments</h2><Link to="/shipments">View all</Link></div>
        {data.recentShipments.length === 0 && (
          <EmptyState icon={Package} title="No shipments yet" hint="Register your first import or export shipment to see it here." action={<Link className="btn primary small" to="/shipments">Add shipment</Link>} />
        )}
        {data.recentShipments.map((s) => (
          <div key={s._id} className="list-row shipment-row">
            <div>
              <small className="tracking-id">{s.trackingId}</small>
              <strong>{s.goodsType}</strong>
              <small>{s.origin} → {s.destination}</small>
              <small>{s.owner ? s.owner.name : (s.ownerName || '')}{s.owner || s.ownerName ? ' · ' : ''}{fmtDate(s.createdAt)}</small>
            </div>
            <span className={`pill ${s.type}`}>{s.type}</span>
          </div>
        ))}
      </div>
    </div>
  )
}
