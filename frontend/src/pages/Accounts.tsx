import { History, Plug, RefreshCw, Trash2, Unplug, UserPlus, Users } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import GrowthChart from '../components/GrowthChart'
import { Page } from '../components/Layout'
import { Badge, Card, Empty, ErrorBanner, Field, Loading, RealBadge, Spinner } from '../components/ui'
import { useAccounts } from '../hooks/useAccounts'
import { useFetch } from '../hooks/useFetch'
import { api, errorMessage } from '../services/api'
import type { Account } from '../types'
import { dateShort, dateTime, fmt, timeAgo, toLocalInput } from '../utils/format'

export default function Accounts() {
  const { accounts, selected, select, reload, loading } = useAccounts()
  const [err, setErr] = useState<string | null>(null)
  const [ok, setOk] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)

  async function act(key: string, fn: () => Promise<unknown>, success?: string) {
    setBusy(key); setErr(null); setOk(null)
    try { await fn(); await reload(); if (success) setOk(success) } catch (e) { setErr(errorMessage(e)) } finally { setBusy(null) }
  }

  return (
    <Page title="Accounts" subtitle="Your real Instagram accounts — manual tracking or official API">
      <ErrorBanner error={err} />
      {ok && <div className="alert ok">{ok}</div>}

      <Card title="Your accounts" right={<RealBadge />} tone="real">
        {loading ? <Loading /> : accounts.length === 0 ? (
          <Empty icon={Users} title="No accounts yet">Add one manually below, or connect a Creator account via the API.</Empty>
        ) : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Account</th><th>Type</th><th>Connection</th><th className="num">Followers</th><th>Last sync</th><th /></tr></thead>
              <tbody>
                {accounts.map((a) => (
                  <tr key={a.id} style={{ cursor: 'pointer' }} onClick={() => select(a.id)}>
                    <td><strong>@{a.username}</strong> {selected?.id === a.id && <Badge tone="real">selected</Badge>}</td>
                    <td><TypeCell a={a} busy={busy} act={act} /></td>
                    <td>{a.is_api_connected ? <Badge tone="ok" dot>API</Badge> : <Badge dot>Manual</Badge>}
                      {a.last_sync_error && <div className="small down clip" title={a.last_sync_error}>{a.last_sync_error}</div>}</td>
                    <td className="num">{fmt(a.latest_follower_count)}</td>
                    <td className="muted">{a.is_api_connected ? timeAgo(a.last_synced_at) : '—'}</td>
                    <td onClick={(e) => e.stopPropagation()}>
                      <div className="row" style={{ justifyContent: 'flex-end', flexWrap: 'nowrap' }}>
                        {a.is_api_connected && <>
                          <button className="btn sm" disabled={!!busy} onClick={() => act(`sync${a.id}`, () => api.syncAccount(a.id), `Synced @${a.username}`)}>
                            {busy === `sync${a.id}` ? <Spinner size={13} /> : <RefreshCw size={13} />} Sync
                          </button>
                          <button className="btn sm ghost icon" title="Disconnect API" disabled={!!busy}
                            onClick={() => act(`dc${a.id}`, () => api.disconnectAccount(a.id))}><Unplug size={14} /></button>
                        </>}
                        <button className="btn sm ghost icon danger" title="Delete account and its data" disabled={!!busy}
                          onClick={() => confirm(`Delete @${a.username} and all of its recorded data?`) &&
                            act(`del${a.id}`, () => api.deleteAccount(a.id))}><Trash2 size={14} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <div className="grid cols-2">
        <AddManual onDone={(m) => act('add', m, 'Account added')} busy={busy === 'add'} />
        <ConnectApi onDone={(m) => act('connect', m, 'Account connected and synced')} busy={busy === 'connect'} />
      </div>

      {selected && <FollowerLog account={selected} onChange={reload} />}
    </Page>
  )
}

function TypeCell({ a, busy, act }: { a: Account; busy: string | null; act: (k: string, f: () => Promise<unknown>) => void }) {
  if (a.connection_mode === 'api') return <span style={{ textTransform: 'capitalize' }}>{a.account_type}</span>
  return (
    <select className="input" style={{ width: 'auto', padding: '4px 8px' }} value={a.account_type} disabled={!!busy}
      onClick={(e) => e.stopPropagation()} onChange={(e) => act(`t${a.id}`, () => api.updateAccount(a.id, e.target.value))}>
      <option value="personal">Personal</option><option value="creator">Creator</option><option value="business">Business</option>
    </select>
  )
}

function AddManual({ onDone, busy }: { onDone: (fn: () => Promise<unknown>) => void; busy: boolean }) {
  const [username, setUsername] = useState('')
  const [type, setType] = useState('personal')
  const submit = (e: FormEvent) => {
    e.preventDefault()
    onDone(async () => { await api.addAccount(username, type); setUsername('') })
  }
  return (
    <Card title="Add account manually" hint="works with Personal accounts">
      <form className="stack" onSubmit={submit}>
        <div className="form-grid">
          <Field label="Instagram username">
            <input className="input" placeholder="@your_username" value={username} onChange={(e) => setUsername(e.target.value)} required />
          </Field>
          <Field label="Account type">
            <select className="input" value={type} onChange={(e) => setType(e.target.value)}>
              <option value="personal">Personal</option><option value="creator">Creator</option><option value="business">Business</option>
            </select>
          </Field>
        </div>
        <p className="muted small" style={{ margin: 0 }}>You enter follower counts and post stats yourself. Nothing is sent to Instagram.</p>
        <div><button className="btn primary" disabled={busy}>{busy ? <Spinner size={14} /> : <UserPlus size={15} />} Add account</button></div>
      </form>
    </Card>
  )
}

function ConnectApi({ onDone, busy }: { onDone: (fn: () => Promise<unknown>) => void; busy: boolean }) {
  const [token, setToken] = useState('')
  const submit = (e: FormEvent) => {
    e.preventDefault()
    onDone(async () => { await api.connectAccount(token.trim()); setToken('') })
  }
  return (
    <Card title="Connect via official Instagram API" hint="Creator / Business only">
      <form className="stack" onSubmit={submit}>
        <Field label="Long-lived access token"
          hint={<>Create an app at developers.facebook.com → add “Instagram API with Instagram Login” → generate a token for your account. Stored encrypted.</>}>
          <input className="input mono" type="password" placeholder="IGAA…" value={token} onChange={(e) => setToken(e.target.value)} required minLength={20} />
        </Field>
        <div><button className="btn primary" disabled={busy}>{busy ? <Spinner size={14} /> : <Plug size={15} />} Connect & sync</button></div>
      </form>
    </Card>
  )
}

function FollowerLog({ account, onChange }: { account: Account; onChange: () => Promise<void> }) {
  const { data, error, reload } = useFetch(() => api.followerHistory(account.id, 365), [account.id])
  const [count, setCount] = useState('')
  const [following, setFollowing] = useState('')
  const [when, setWhen] = useState(toLocalInput())
  const [err, setErr] = useState<string | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setErr(null)
    try {
      await api.addFollowerMetric({
        account_id: account.id, follower_count: Number(count),
        following_count: following ? Number(following) : null, recorded_at: new Date(when).toISOString(),
      })
      setCount(''); setFollowing(''); setWhen(toLocalInput())
      await reload(); await onChange()
    } catch (x) { setErr(errorMessage(x)) }
  }

  async function remove(id: number) {
    try { await api.deleteFollowerMetric(id); await reload(); await onChange() } catch (x) { setErr(errorMessage(x)) }
  }

  const rows = data ?? []
  return (
    <div className="grid cols-3">
      <Card tone="real" title={`Real follower history · @${account.username}`} className="span-2" right={<RealBadge />}>
        <ErrorBanner error={error ?? err} />
        {rows.length >= 2 ? (
          <GrowthChart seriesName="Real followers" data={rows.map((r) => ({ label: dateShort(r.recorded_at), value: r.follower_count }))} />
        ) : <Empty icon={History} title="Add at least two data points to see a chart" />}
        {rows.length > 0 && (
          <div className="table-wrap" style={{ marginTop: 12, maxHeight: 260, overflowY: 'auto' }}>
            <table>
              <thead><tr><th>Recorded</th><th className="num">Followers</th><th className="num">Following</th><th>Source</th><th /></tr></thead>
              <tbody>
                {[...rows].reverse().map((r) => (
                  <tr key={r.id}>
                    <td>{dateTime(r.recorded_at)}</td><td className="num">{fmt(r.follower_count)}</td>
                    <td className="num">{fmt(r.following_count)}</td><td><Badge>{r.source}</Badge></td>
                    <td className="num">{r.source === 'manual' &&
                      <button className="btn sm ghost icon" onClick={() => remove(r.id)} aria-label="Delete"><Trash2 size={13} /></button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <Card title="Record follower count" hint="manual entry">
        <form className="stack" onSubmit={submit}>
          <Field label="Followers (from your profile)">
            <input className="input" type="number" min={0} value={count} onChange={(e) => setCount(e.target.value)} required />
          </Field>
          <Field label="Following (optional)">
            <input className="input" type="number" min={0} value={following} onChange={(e) => setFollowing(e.target.value)} />
          </Field>
          <Field label="Recorded at">
            <input className="input" type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} required />
          </Field>
          <button className="btn primary">Save data point</button>
        </form>
      </Card>
    </div>
  )
}
