import { Ban, CalendarClock, Play, ScrollText, Trash2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Page } from '../components/Layout'
import { Badge, Card, Empty, ErrorBanner, Field, statusTone } from '../components/ui'
import { useAccounts } from '../hooks/useAccounts'
import { useFetch } from '../hooks/useFetch'
import { api, errorMessage } from '../services/api'
import type { TaskType } from '../types'
import { dateTime, timeAgo, toLocalInput } from '../utils/format'

const TYPES: { id: TaskType; label: string; needs: 'account' | 'run' | 'message' }[] = [
  { id: 'sync_account', label: 'Sync account (API)', needs: 'account' },
  { id: 'run_analytics', label: 'Run analytics report', needs: 'account' },
  { id: 'run_simulation_step', label: 'Advance simulation', needs: 'run' },
  { id: 'publish_reminder', label: 'Publishing reminder', needs: 'message' },
]
const CATS = ['all', 'real', 'simulation', 'task', 'system'] as const
const catTone = { real: 'real', simulation: 'sim' } as const

export default function Tasks() {
  const tasks = useFetch(api.tasks, [], 10000)
  const [cat, setCat] = useState<(typeof CATS)[number]>('all')
  const logs = useFetch(() => api.logs({ limit: 200, category: cat === 'all' ? undefined : cat }), [cat], 10000)
  const [err, setErr] = useState<string | null>(null)

  async function act(fn: () => Promise<unknown>) {
    setErr(null)
    try { await fn(); await Promise.all([tasks.reload(), logs.reload()]) } catch (e) { setErr(errorMessage(e)) }
  }

  return (
    <Page title="Tasks & Scheduler" subtitle="Scheduled jobs run in the background every 30 seconds" showAccount={false}>
      <ErrorBanner error={err ?? tasks.error} />
      <div className="grid cols-3">
        <NewTask onCreate={(b) => act(() => api.createTask(b))} />
        <Card title="Scheduled tasks" className="span-2">
          {!tasks.data?.length ? <Empty icon={CalendarClock} title="No tasks scheduled" /> : (
            <div className="table-wrap">
              <table>
                <thead><tr><th>Task</th><th>Status</th><th>Next / scheduled</th><th>Repeat</th><th>Last run</th><th /></tr></thead>
                <tbody>
                  {tasks.data.map((t) => (
                    <tr key={t.id}>
                      <td><strong>{t.title}</strong><div className="muted small mono">{t.task_type}</div></td>
                      <td><Badge tone={statusTone(t.status)}>{t.status}</Badge></td>
                      <td>{dateTime(t.scheduled_at)}</td>
                      <td className="muted">{t.repeat_minutes ? `every ${t.repeat_minutes}m` : 'once'}</td>
                      <td className="muted">{timeAgo(t.last_run_at)}</td>
                      <td>
                        <div className="row" style={{ justifyContent: 'flex-end', flexWrap: 'nowrap' }}>
                          <button className="btn sm" onClick={() => act(() => api.runTask(t.id))} disabled={t.status === 'running'}><Play size={13} /> Run</button>
                          {(t.status === 'pending' || t.status === 'failed') &&
                            <button className="btn sm ghost icon" title="Cancel" onClick={() => act(() => api.cancelTask(t.id))}><Ban size={13} /></button>}
                          <button className="btn sm ghost icon" title="Delete" onClick={() => act(() => api.deleteTask(t.id))}><Trash2 size={13} /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>

      <Card title="Activity log" right={
        <div className="segmented">{CATS.map((c) => <button key={c} className={cat === c ? 'on' : ''} onClick={() => setCat(c)}>{c}</button>)}</div>
      }>
        {!logs.data?.length ? <Empty icon={ScrollText} title="Nothing logged yet" /> : (
          <div className="feed" style={{ maxHeight: 420, overflowY: 'auto' }}>
            {logs.data.map((l) => (
              <div key={l.id} className="feed-item">
                <Badge tone={l.level === 'error' ? 'danger' : catTone[l.category as keyof typeof catTone]}>{l.category}</Badge>
                <div className="msg">{l.message}</div>
                <div className="when">{dateTime(l.created_at)}</div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </Page>
  )
}

function NewTask({ onCreate }: { onCreate: (b: Parameters<typeof api.createTask>[0]) => Promise<void> }) {
  const { accounts } = useAccounts()
  const runs = useFetch(api.simulationHistory, [])
  const [type, setType] = useState<TaskType>('run_analytics')
  const [title, setTitle] = useState('')
  const [accountId, setAccountId] = useState('')
  const [runId, setRunId] = useState('')
  const [steps, setSteps] = useState('1')
  const [message, setMessage] = useState('')
  const [when, setWhen] = useState(toLocalInput())
  const [repeat, setRepeat] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const needs = TYPES.find((t) => t.id === type)!.needs
  const running = (runs.data ?? []).filter((r) => r.status === 'running')

  async function submit(e: FormEvent) {
    e.preventDefault()
    setErr(null)
    const payload: Record<string, unknown> =
      needs === 'account' ? { account_id: Number(accountId || accounts[0]?.id) }
        : needs === 'run' ? { run_id: Number(runId || running[0]?.id), steps: Number(steps) }
          : { message }
    try {
      await onCreate({ task_type: type, title, payload, scheduled_at: new Date(when).toISOString(),
        repeat_minutes: repeat ? Number(repeat) : null })
      setTitle(''); setMessage('')
    } catch (x) { setErr(errorMessage(x)) }
  }

  return (
    <Card title="New task">
      <form className="stack" onSubmit={submit}>
        <ErrorBanner error={err} />
        <Field label="Task type">
          <select className="input" value={type} onChange={(e) => setType(e.target.value as TaskType)}>
            {TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
          </select>
        </Field>
        <Field label="Title (optional)"><input className="input" value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} /></Field>
        {needs === 'account' && (
          <Field label="Account" hint={type === 'sync_account' ? 'Requires an API-connected account' : undefined}>
            <select className="input" value={accountId} onChange={(e) => setAccountId(e.target.value)} required>
              {accounts.length === 0 && <option value="">No accounts</option>}
              {accounts.map((a) => <option key={a.id} value={a.id}>@{a.username}{a.is_api_connected ? ' (API)' : ''}</option>)}
            </select>
          </Field>
        )}
        {needs === 'run' && (
          <div className="form-grid">
            <Field label="Running simulation">
              <select className="input" value={runId} onChange={(e) => setRunId(e.target.value)} required>
                {running.length === 0 && <option value="">None running</option>}
                {running.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
              </select>
            </Field>
            <Field label="Steps"><input className="input" type="number" min={1} max={365} value={steps} onChange={(e) => setSteps(e.target.value)} /></Field>
          </div>
        )}
        {needs === 'message' && (
          <Field label="Reminder"><input className="input" value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Post the travel reel" required /></Field>
        )}
        <div className="form-grid">
          <Field label="Run at"><input className="input" type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} required /></Field>
          <Field label="Repeat every (min)" hint="blank = once, min 5"><input className="input" type="number" min={5} value={repeat} onChange={(e) => setRepeat(e.target.value)} /></Field>
        </div>
        <button className="btn primary">Schedule task</button>
      </form>
    </Card>
  )
}
