import { useState } from 'react'
import api, { apiError } from '../api'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../components/Toast'

export default function AccountSettings() {
  const { user, updateUser, isAdmin } = useAuth()
  const toast = useToast()
  const [form, setForm] = useState({
    name: user?.name || '',
    email: user?.email || '',
    companyName: user?.companyName || '',
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value })

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const { data } = await api.put('/auth/profile', form)
      updateUser(data)
      toast.success('Account settings saved')
    } catch (err) {
      setError(apiError(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <h1>Account settings</h1>
      <p className="muted">Update your account details.</p>
      <form className="card form" onSubmit={submit} style={{ maxWidth: 560 }}>
        <label>Name<input value={form.name} onChange={set('name')} required /></label>
        <label>Email<input type="email" value={form.email} onChange={set('email')} required /></label>
        {!isAdmin && (
          <label>Company name<input value={form.companyName} onChange={set('companyName')} /></label>
        )}
        {error && <p className="error">{error}</p>}
        <div className="row end">
          <button className="btn primary" disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</button>
        </div>
      </form>
    </>
  )
}
