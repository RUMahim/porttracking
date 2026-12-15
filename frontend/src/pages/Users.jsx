import { useCallback, useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { Users as UsersIcon, Search } from 'lucide-react'
import api, { apiError } from '../api'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../components/Toast'
import { ConfirmModal } from '../components/Modal'
import { SkeletonRows, EmptyState } from '../components/Skeleton'
import { fmtDate, roleLabel } from '../utils/format'

const initials = (name) => name.split(/\s+/).slice(0, 2).map((p) => p[0]).join('').toUpperCase()

export default function Users() {
  const { isAdmin, user } = useAuth()
  const toast = useToast()
  const [users, setUsers] = useState([])
  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState('')
  const [loading, setLoading] = useState(true)
  const [confirmStatus, setConfirmStatus] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    try {
      const { data } = await api.get('/users', { params: { all: 1 } })
      setUsers(data)
    } catch (err) { setError(apiError(err)) } finally { setLoading(false) }
  }, [])

  useEffect(() => { if (isAdmin) load() }, [isAdmin, load])
  if (!isAdmin) return <Navigate to="/" replace />

  const createResetLink = async (target) => {
    try {
      const { data } = await api.post(`/users/${target._id}/password-reset`)
      if (data.emailSent) {
        toast.success(`Reset email sent to ${target.email}`)
      } else {
        const link = `${window.location.origin}${data.resetPath}`
        await navigator.clipboard.writeText(link)
        toast.success('Email service is not connected. Reset link copied.')
      }
    } catch (err) { toast.error(apiError(err)) }
  }

  const changeStatus = async () => {
    setBusy(true)
    try {
      await api.patch(`/users/${confirmStatus._id}/status`, { isActive: confirmStatus.isActive === false })
      toast.success(confirmStatus.isActive === false ? 'User reactivated' : 'User deactivated')
      setConfirmStatus(null)
      load()
    } catch (err) { toast.error(apiError(err)) } finally { setBusy(false) }
  }

  const visible = users.filter((u) => {
    const q = search.trim().toLowerCase()
    return (!roleFilter || u.role === roleFilter)
      && (!q || [u.name, u.email, u.companyName].some((v) => (v || '').toLowerCase().includes(q)))
  })

  return (
    <div>
      <div className="page-head"><div>
        <h1>Users</h1>
        <p className="muted">Manage registered user accounts for {users.length} accounts.</p>
      </div></div>
      {error && <p className="error">{error}</p>}
      <div className="shipment-search">
        <Search size={17} />
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name or email" />
      </div>
      <div className="ship-filters">
        {[['', 'All'], ['admin', 'Port Officer'], ['importer', 'Importer'], ['exporter', 'Exporter'], ['both', 'Importer & Exporter']].map(([value, label]) => (
          <button key={value} className={roleFilter === value ? 'active' : ''} onClick={() => setRoleFilter(value)}>{label}</button>
        ))}
      </div>
      {loading ? <SkeletonRows /> : visible.length === 0 ? (
        <div className="card"><EmptyState icon={UsersIcon} title="No users found" hint="Try a different search or filter." /></div>
      ) : (
        <div className="ship-grid">
          {visible.map((u) => (
            <article className="card ship-card" key={u._id}>
              <div className="user-head">
                <span className="user-avatar">{initials(u.name)}</span>
                <div className="user-main">
                  <strong>{u.name}</strong>
                  <span>{u.email}</span>
                  {u.companyName && <span>{u.companyName}</span>}
                  {u._id === user?._id && <span>You</span>}
                  {u.isActive === false && <span>Deactivated</span>}
                </div>
                <span className={`pill ${u.role}`}>{roleLabel(u.role)}</span>
              </div>
              <div className="user-foot">
                <span>Joined {fmtDate(u.createdAt)}</span>
                {u._id !== user?._id && u.role !== 'admin' && (
                  <span className="row-actions">
                    <button className="btn small" onClick={() => createResetLink(u)}>Reset link</button>
                    <button className={`btn small ${u.isActive === false ? '' : 'danger'}`} onClick={() => setConfirmStatus(u)}>
                      {u.isActive === false ? 'Reactivate' : 'Deactivate'}
                    </button>
                  </span>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
      {confirmStatus && (
        <ConfirmModal
          title={confirmStatus.isActive === false ? 'Reactivate user?' : 'Deactivate user?'}
          message={confirmStatus.isActive === false
            ? `${confirmStatus.email} will be able to sign in again.`
            : `${confirmStatus.email} will be signed out and cannot sign in until reactivated. Their shipments will remain.`}
          confirmLabel={confirmStatus.isActive === false ? 'Reactivate' : 'Deactivate'}
          busy={busy}
          onConfirm={changeStatus}
          onClose={() => setConfirmStatus(null)}
        />
      )}
    </div>
  )
}
