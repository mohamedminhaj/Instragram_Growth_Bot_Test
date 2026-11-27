import { CheckCircle2, KeyRound, Server, ShieldCheck, XCircle } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Page } from '../components/Layout'
import { Badge, Card, ErrorBanner, Field } from '../components/ui'
import { useFetch } from '../hooks/useFetch'
import { api, errorMessage } from '../services/api'
import { dateTime } from '../utils/format'

export default function Settings() {
  const health = useFetch(api.health, [], 15000)
  const dash = useFetch(api.dashboard, [], 15000)
  const [cur, setCur] = useState('')
  const [next, setNext] = useState('')
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    try { await api.changePassword(cur, next); setCur(''); setNext(''); setMsg({ ok: true, text: 'Password updated.' }) }
    catch (x) { setMsg({ ok: false, text: errorMessage(x) }) }
  }

  const up = health.data?.status === 'ok'
  return (
    <Page title="Settings" showAccount={false}>
      <div className="grid cols-2">
        <Card title="System status" right={<Server size={16} className="muted" />}>
          <div className="stack">
            <div className="row">{up ? <CheckCircle2 size={16} className="up" /> : <XCircle size={16} className="down" />}
              API & database <span className="spacer" /><Badge tone={up ? 'ok' : 'danger'}>{up ? 'healthy' : 'unreachable'}</Badge></div>
            <ErrorBanner error={health.error} />
            <div className="row">{dash.data?.scheduler.running ? <CheckCircle2 size={16} className="up" /> : <XCircle size={16} className="down" />}
              Scheduler <span className="spacer" /><Badge tone={dash.data?.scheduler.running ? 'ok' : 'danger'}>{dash.data?.scheduler.running ? 'running' : 'stopped'}</Badge></div>
            {dash.data?.scheduler.jobs.map((j) => (
              <div key={j.id} className="row small" style={{ paddingLeft: 26 }}>
                <span className="mono">{j.id}</span><span className="spacer" /><span className="muted">next {dateTime(j.next_run)}</span>
              </div>
            ))}
          </div>
        </Card>
        <Card title="Change password" right={<KeyRound size={16} className="muted" />}>
          <form className="stack" onSubmit={submit}>
            {msg && <div className={`alert ${msg.ok ? 'ok' : 'error'}`}>{msg.text}</div>}
            <Field label="Current password"><input className="input" type="password" value={cur} onChange={(e) => setCur(e.target.value)} required autoComplete="current-password" /></Field>
            <Field label="New password" hint="At least 8 characters"><input className="input" type="password" value={next} minLength={8} onChange={(e) => setNext(e.target.value)} required autoComplete="new-password" /></Field>
            <div><button className="btn primary">Update password</button></div>
          </form>
        </Card>
      </div>
      <Card title="Instagram API setup" right={<ShieldCheck size={16} className="muted" />}>
        <ol className="stack" style={{ margin: 0, paddingLeft: 18, color: 'var(--text-2)' }}>
          <li>In the Instagram app: <strong>Settings → Account type and tools → Switch to professional account → Creator</strong>. Your followers and posts stay the same.</li>
          <li>Go to <strong>developers.facebook.com</strong>, create an app, and add the <strong>Instagram API with Instagram Login</strong> product.</li>
          <li>Add your Instagram account as an Instagram tester / role on the app, then generate an access token for it.</li>
          <li>Paste the token on the <strong>Accounts</strong> page. The token is encrypted in the database and auto-refreshed before it expires (~60 days).</li>
          <li>The scheduler syncs connected accounts every 6 hours; you can also sync manually.</li>
        </ol>
      </Card>
      <Card title="Data separation">
        <p className="muted" style={{ margin: 0 }}>
          Real metrics are stored in <span className="mono">follower_metrics</span> / <span className="mono">content_metrics</span>.
          Simulated data is stored only in <span className="mono">simulation_runs</span> / <span className="mono">simulated_metrics</span>.
          The two are never summed, and simulated values are always marked <Badge tone="sim">SIMULATED</Badge> in amber.
        </p>
      </Card>
    </Page>
  )
}
