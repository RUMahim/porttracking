import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus, Trash2, Package, Search, Pencil } from 'lucide-react'
import api, { apiError } from '../api'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../components/Toast'
import { Modal, ConfirmModal } from '../components/Modal'
import { SkeletonRows, EmptyState } from '../components/Skeleton'
import { fmtDate } from '../utils/format'

const EMPTY = { type: 'import', containerId: '', goodsType: '', origin: '', destination: '', ship: '', owner: '', ownerName: '', ownerEmail: '', weight: '', trackingId: '' }

export default function ShipmentManagement() {
  const { isAdmin, user } = useAuth()
  const toast = useToast()
  const [shipments, setShipments] = useState([])
  const [ships, setShips] = useState([])
  const [owners, setOwners] = useState([])
  const [form, setForm] = useState(EMPTY)
  const [search, setSearch] = useState('')
  const [typeFilter, setTypeFilter] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState(null)
  const [confirmDelete, setConfirmDelete] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const allowedTypes = isAdmin || user?.role === 'both' ? ['import', 'export'] : [user?.role].filter(Boolean)

  const load = useCallback(async () => {
    try {
      const params = {}
      if (search) params.search = search
      if (typeFilter) params.type = typeFilter
      const { data } = await api.get('/shipments', { params })
      setShipments(data)
    } catch (err) {
      setError(apiError(err))
    } finally {
      setLoading(false)
    }
  }, [search, typeFilter])

  useEffect(() => { load() }, [load])
  useEffect(() => {
    api.get('/ships').then(({ data }) => setShips(data)).catch(() => {})
    if (isAdmin) api.get('/users').then(({ data }) => setOwners(data)).catch(() => {})
  }, [isAdmin])

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value })

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      const payload = { ...form, weight: form.weight ? Number(form.weight) : 0 }
      if (!payload.ship) delete payload.ship
      if (payload.owner === '__manual__') {
        delete payload.owner
      } else {
        if (!payload.owner) delete payload.owner
        delete payload.ownerName
        delete payload.ownerEmail
      }
      if (!payload.trackingId) delete payload.trackingId
      if (editing) {
        await api.put(`/shipments/${editing._id}`, payload)
        toast.success('Shipment updated')
      } else {
        const { data } = await api.post('/shipments', payload)
        toast.success(`Shipment created — tracking ID ${data.shipment.trackingId}`)
      }
      setForm(EMPTY)
      setEditing(null)
      setShowForm(false)
      load()
    } catch (err) {
      setError(apiError(err))
    } finally {
      setBusy(false)
    }
  }

  const remove = async () => {
    setBusy(true)
    try {
      await api.delete(`/shipments/${confirmDelete._id}`)
      toast.success('Shipment deleted')
      setConfirmDelete(null)
      load()
    } catch (err) {
      toast.error(apiError(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      <div className="page-head ships-head">
        <div>
          <h1>Shipments</h1>
          <p className="muted">Manage {allowedTypes.join(' and ')} shipments for {shipments.length} registered shipments.</p>
        </div>
        {isAdmin && (
          <button className="btn primary" onClick={() => { setEditing(null); setForm(EMPTY); setError(''); setShowForm(true) }}>
            <Plus size={16} /> New
          </button>
        )}
      </div>

      <div className="shipment-search">
        <Search size={17} />
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search tracking ID, container or goods" />
      </div>
      {allowedTypes.length > 1 && (
        <div className="ship-filters">
          <button className={!typeFilter ? 'active' : ''} onClick={() => setTypeFilter('')}>All</button>
          {allowedTypes.map((type) => (
            <button key={type} className={typeFilter === type ? 'active' : ''} onClick={() => setTypeFilter(type)}>
              {type === 'import' ? 'Import' : 'Export'}
            </button>
          ))}
        </div>
      )}

      {loading ? (
        <SkeletonRows />
      ) : shipments.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={Package}
            title="No shipments found"
            hint={search || typeFilter ? 'Try a different search or filter.' : isAdmin ? 'Register your first shipment to start tracking it.' : 'Your shipments will appear here once the Port Officer registers them.'}
            action={isAdmin && !search && !typeFilter && (
              <button className="btn primary small" onClick={() => setShowForm(true)}><Plus size={14} /> New shipment</button>
            )}
          />
        </div>
      ) : (
        <div className="ship-grid">
          {shipments.map((s) => (
            <article className="card ship-card" key={s._id}>
              <div className="ship-card-head">
                <div>
                  <span className="shipment-id">{s.trackingId}</span>
                  <strong>{s.goodsType}</strong>
                </div>
                <span className={`pill ${s.type}`}>{s.type}</span>
              </div>
              <p className="shipment-route">{s.origin} → {s.destination}</p>
              <p className="muted shipment-meta">Container {s.containerId}{s.ship ? ` · ${s.ship.name}` : ''}</p>
              <div className="shipment-foot">
                <span>{isAdmin ? `${s.owner ? s.owner.name : (s.ownerName || 'Unassigned')} · ` : ''}{fmtDate(s.createdAt)}</span>
                <span className="row-actions">
                  <Link className="btn small" to={`/track?q=${encodeURIComponent(s.trackingId)}`}><Search size={13} /> Track</Link>
                  {isAdmin && <button className="btn small" aria-label={`Edit ${s.trackingId}`} onClick={() => { setEditing(s); setForm({ type: s.type, containerId: s.containerId, goodsType: s.goodsType, origin: s.origin, destination: s.destination, ship: s.ship?._id || '', owner: s.owner?._id || (s.ownerName ? '__manual__' : ''), ownerName: s.ownerName || '', ownerEmail: s.ownerEmail || '', weight: '', trackingId: s.trackingId }); setError(''); setShowForm(true) }}><Pencil size={13} /></button>}
                  {isAdmin && <button className="btn small danger" aria-label={`Delete ${s.trackingId}`} onClick={() => setConfirmDelete(s)}><Trash2 size={13} /></button>}
                </span>
              </div>
            </article>
          ))}
        </div>
      )}

      {showForm && (
        <Modal title={editing ? 'Edit shipment' : 'New shipment'} onClose={() => setShowForm(false)} wide>
          <form onSubmit={submit} className="form grid-form">
            <label>Type
              <select value={form.type} onChange={set('type')}>
                {allowedTypes.map((type) => <option key={type} value={type}>{type === 'import' ? 'Import' : 'Export'}</option>)}
              </select>
            </label>
            <label>Container ID<input value={form.containerId} onChange={set('containerId')} placeholder="MSKU-482910-3" required /></label>
            <label>Goods type<input value={form.goodsType} onChange={set('goodsType')} placeholder="Electronics" required /></label>
            <label>Container weight (kg)<input type="number" min="0" value={form.weight} onChange={set('weight')} placeholder="18400" /></label>
            <label>Origin<input value={form.origin} onChange={set('origin')} placeholder="Shenzhen, China" required /></label>
            <label>Destination<input value={form.destination} onChange={set('destination')} placeholder="Destination port" required /></label>
            <label>Ship
              <select value={form.ship} onChange={set('ship')}>
                <option value="">Select ship (optional)</option>
                {ships.map((s) => <option key={s._id} value={s._id}>{s.name} — {s.dockNumber}</option>)}
              </select>
            </label>
            {isAdmin && (
              <label>Owner (importer/exporter)
                <select value={form.owner} onChange={set('owner')}>
                  <option value="">Myself ({user?.name})</option>
                  {owners.map((o) => <option key={o._id} value={o._id}>{o.name} ({o.role})</option>)}
                  <option value="__manual__">Unregistered trader (manual entry)</option>
                </select>
              </label>
            )}
            {isAdmin && form.owner === '__manual__' && (
              <>
                <label>Trader name<input value={form.ownerName} onChange={set('ownerName')} placeholder="e.g. Dhaka Textiles Ltd" required /></label>
                <label>Trader email<input type="email" value={form.ownerEmail} onChange={set('ownerEmail')} placeholder="trader@example.com" /></label>
                <p className="hint" style={{ gridColumn: '1 / -1' }}>No account needed. If the trader later registers with this email, the shipment will automatically appear in their account.</p>
              </>
            )}
            <label>Tracking ID (optional)<input value={form.trackingId} onChange={set('trackingId')} placeholder="Auto: PT-2026-XXXX" /></label>
            {error && <p className="error" style={{ gridColumn: '1 / -1' }}>{error}</p>}
            <div className="row end">
              <button type="button" className="btn" onClick={() => setShowForm(false)}>Cancel</button>
              <button className="btn primary" disabled={busy}>{busy ? 'Saving…' : editing ? 'Save changes' : 'Create shipment'}</button>
            </div>
          </form>
        </Modal>
      )}

      {confirmDelete && (
        <ConfirmModal
          title="Delete shipment?"
          message={`Shipment ${confirmDelete.trackingId} and its container will be permanently deleted.`}
          busy={busy}
          onConfirm={remove}
          onClose={() => setConfirmDelete(null)}
        />
      )}
    </div>
  )
}
