import { Sparkles } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Navigate } from 'react-router-dom'
import { ErrorBanner, Field, Spinner } from '../components/ui'
import { useAuth } from '../hooks/useAuth'
import { errorMessage } from '../services/api'

export default function Login() {
  const { username, login } = useAuth()
  const [u, setU] = useState('admin')
  const [p, setP] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  if (username) return <Navigate to="/" replace />

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setErr(null)
    try { await login(u, p) } catch (x) { setErr(errorMessage(x)) } finally { setBusy(false) }
  }

  return (
    <div className="login-wrap">
      <form className="card login-card stack" onSubmit={submit} style={{ gap: 18 }}>
        <div className="row" style={{ gap: 12 }}>
          <div className="logo-mark"><Sparkles size={18} color="#fff" /></div>
          <div>
            <h2 style={{ fontSize: 18 }}>Growth Bot</h2>
            <div className="muted small">Sign in to your private dashboard</div>
          </div>
        </div>
        <ErrorBanner error={err} />
        <Field label="Username">
          <input className="input" value={u} onChange={(e) => setU(e.target.value)} autoComplete="username" required />
        </Field>
        <Field label="Password">
          <input className="input" type="password" value={p} onChange={(e) => setP(e.target.value)}
            autoComplete="current-password" required autoFocus />
        </Field>
        <button className="btn primary" disabled={busy}>{busy && <Spinner size={14} />} Sign in</button>
      </form>
    </div>
  )
}
