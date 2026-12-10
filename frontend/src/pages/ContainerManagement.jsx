import { useCallback, useEffect, useState } from 'react'
import { Container as ContainerIcon, Search } from 'lucide-react'
import api, { apiError } from '../api'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../components/Toast'
import { SkeletonRows, EmptyState } from '../components/Skeleton'
import { STATUS_STEPS } from '../components/StatusStepper'
import { fmtDateTime, fmtWeight } from '../utils/format'
import { statusProgress } from '../utils/statusProgress'

export default function ContainerManagement() {
  const { isAdmin } = useAuth()
  const toast = useToast()
  const [containers, setContainers] = useState([])
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [statusDraft, setStatusDraft] = useState({})
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    try {
      const { data } = await api.get('/containers')
      setContainers(data)
    } catch (err) {
      setError(apiError(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const updateStatus = async (c) => {
    const status = statusDraft[c._id] || c.currentStatus
    if (status === c.currentStatus) return
    try {
      await api.put(`/containers/${c._id}/status`, { status })
      toast.success(`${c.containerId} is now ${status}`)
      load()
    } catch (err) {
      toast.error(apiError(err))
    }
  }

  const visible = containers.filter((c) => {
    const q = search.trim().toLowerCase()
    return (!statusFilter || c.currentStatus === statusFilter)
      && (!q || c.containerId.toLowerCase().includes(q) || c.goodsType.toLowerCase().includes(q))
  })

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>Containers</h1>
          <p className="muted">Track container status from booking to delivery for {containers.length} registered containers.</p>
        </div>
      </div>
      {error && <p className="error">{error}</p>}
      <div className="shipment-search">
        <Search size={17} />
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search container ID or goods" />
      </div>
      <div className="ship-filters">
        <button className={!statusFilter ? 'active' : ''} onClick={() => setStatusFilter('')}>All</button>
        {STATUS_STEPS.map((s) => (
          <button key={s} className={statusFilter === s ? 'active' : ''} onClick={() => setStatusFilter(s)}>{s}</button>
        ))}
      </div>

      {loading ? (
        <SkeletonRows />
      ) : visible.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={ContainerIcon}
            title="No containers found"
            hint={search || statusFilter ? 'Try a different search or filter.' : 'Containers are created automatically when a shipment is registered.'}
          />
        </div>
      ) : (
        <div className="ship-grid">
          {visible.map((c) => {
            const step = STATUS_STEPS.indexOf(c.currentStatus) + 1
            return (
              <article key={c._id} className="card ship-card">
                <div className="ship-card-head">
                  <div>
                    <strong>{c.containerId}</strong>
                    <span>{c.goodsType} · {fmtWeight(c.weight)}</span>
                    {c.shipment && <span>{c.shipment.trackingId} · {c.shipment.origin} → {c.shipment.destination}</span>}
                    {isAdmin && (c.shipment?.owner ? <span>{c.shipment.owner.name}</span> : c.shipment?.ownerName ? <span>{c.shipment.ownerName}</span> : null)}
                  </div>
                  <span className="pill status">{c.currentStatus}</span>
                </div>
                <div className="container-progress"><i style={{ width: `${statusProgress(c.currentStatus)}%` }} /></div>
                <div className="container-steps">
                  <span>Booked</span>
                  <strong>Step {step} of {STATUS_STEPS.length} · {c.currentStatus}</strong>
                  <span>Delivered</span>
                </div>
                <div className="container-history">
                  {STATUS_STEPS.slice(0, step).map((status) => {
                    const entry = [...(c.statusHistory || [])].reverse().find((h) => h.status === status)
                    return entry ? (
                      <div key={status}><span>{status}</span><time>{fmtDateTime(entry.date)}</time></div>
                    ) : null
                  })}
                </div>
                {isAdmin && (
                  <div className="container-admin">
                    <select
                      value={statusDraft[c._id] || c.currentStatus}
                      onChange={(e) => setStatusDraft({ ...statusDraft, [c._id]: e.target.value })}
                    >
                      {STATUS_STEPS.map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                    <button className="btn primary small" onClick={() => updateStatus(c)}>Update status</button>
                  </div>
                )}
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}
