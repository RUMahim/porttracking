import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import api, { apiError } from '../api'

export default function ResetPassword() {
  const [params] = useSearchParams()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)
  const [busy, setBusy] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    if (password !== confirm) return setError('Passwords do not match')
    setBusy(true); setError('')
    try {
      await api.post('/auth/reset-password', { token: params.get('token'), password })
      setDone(true)
    } catch (err) { setError(apiError(err)) } finally { setBusy(false) }
  }

  return (
    <div className="auth-page"><div className="auth-card">
      <h1>Reset password</h1>
      {done ? <><p className="muted">Password reset successfully.</p><Link className="btn primary" to="/login">Sign in</Link></> : (
        <form className="form" onSubmit={submit}>
          <label>New password<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={6} /></label>
          <label>Confirm password<input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required minLength={6} /></label>
          {error && <p className="error">{error}</p>}
          <button className="btn primary" disabled={busy}>{busy ? 'Saving…' : 'Reset password'}</button>
        </form>
      )}
    </div></div>
  )
}
