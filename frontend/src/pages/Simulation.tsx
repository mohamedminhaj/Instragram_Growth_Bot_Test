import { FlaskConical, Pause, Play, SkipForward, Trash2, Zap } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import GrowthChart from '../components/GrowthChart'
import { Page } from '../components/Layout'
import StatCard from '../components/StatCard'
import { Badge, Card, Empty, ErrorBanner, Field, SimBadge, Spinner, statusTone } from '../components/ui'
import { useFetch } from '../hooks/useFetch'
import { api, errorMessage } from '../services/api'
import type { GrowthCurve, SimulationStartBody } from '../types'
import { dateTime, fmt, signed } from '../utils/format'

const CURVES: { id: GrowthCurve; label: string }[] = [
  { id: 'linear', label: 'Linear' }, { id: 'exponential', label: 'Exponential' },
  { id: 'logistic', label: 'S-curve' }, { id: 'random_walk', label: 'Random walk' },
]

const DEFAULTS: SimulationStartBody = {
  name: 'Test run', starting_count: 1000, target_count: 1100, total_steps: 30, growth_curve: 'linear',
  volatility: 0.15, churn_rate: 0.005, seed: null, instant: false,
}

export default function Simulation() {
  const runs = useFetch(api.simulationHistory, [], 4000)
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const runList = runs.data ?? []
  const activeId = selectedId ?? runList[0]?.id ?? null
  const isRunning = runList.find((r) => r.id === activeId)?.status === 'running'
  const detail = useFetch(() => (activeId ? api.simulation(activeId) : Promise.resolve(null)), [activeId, isRunning],
    isRunning ? 2500 : undefined)

  async function act(fn: () => Promise<unknown>) {
    setErr(null)
    try { await fn(); await runs.reload(); await detail.reload() } catch (e) { setErr(errorMessage(e)) }
  }

  const run = detail.data
  const metrics = run?.metrics ?? []
  const pct = run ? Math.round((run.steps_done / run.total_steps) * 100) : 0
  const gained = metrics.reduce((s, m) => s + m.gained, 0)
  const lost = metrics.reduce((s, m) => s + m.lost, 0)

  return (
    <Page title="Follower Simulation" subtitle="Artificial data for testing the dashboard and automation" showAccount={false}>
      <div className="alert sim">
        <FlaskConical size={16} style={{ flex: 'none', marginTop: 2 }} />
        <div><strong>Local simulation only.</strong> These numbers live in your own database. No accounts are created,
          nothing follows your profile, and simulated counts are never shown as real Instagram followers.</div>
      </div>
      <ErrorBanner error={err ?? runs.error} />

      <div className="grid cols-3">
        <NewRunForm onStart={(body) => act(async () => { const r = await api.startSimulation(body); setSelectedId(r.id) })} />

        <div className="span-2 stack" style={{ gap: 16 }}>
          {run ? (
            <>
              <div className="grid cols-3">
                <StatCard tone="sim" icon={FlaskConical} label="Simulated followers" badge={<SimBadge />} value={fmt(run.current_count)}
                  foot={<>target {fmt(run.target_count)}</>} />
                <StatCard tone="sim" icon={Zap} label="Net change" value={signed(run.current_count - run.starting_count)}
                  foot={<><span className="up">+{fmt(gained)}</span> / <span className="down">−{fmt(lost)}</span> churn</>} />
                <section className="card stat sim">
                  <div className="label">Progress <span style={{ marginLeft: 'auto' }}><Badge tone={statusTone(run.status)} dot pulse={run.status === 'running'}>{run.status}</Badge></span></div>
                  <div className="value">{pct}%</div>
                  <div className="progress"><div style={{ width: `${pct}%` }} /></div>
                  <div className="foot">step {run.steps_done} of {run.total_steps}</div>
                </section>
              </div>
              <Card tone="sim" title={run.name} hint={`${run.growth_curve.replace('_', ' ')} · seed ${run.seed}`}
                right={<>
                  {run.status === 'running' && <>
                    <button className="btn sm" onClick={() => act(() => api.stepSimulation(run.id, 1))}><SkipForward size={13} /> Step</button>
                    <button className="btn sm" onClick={() => act(() => api.stepSimulation(run.id, run.total_steps))}><Zap size={13} /> Finish</button>
                    <button className="btn sm danger" onClick={() => act(() => api.stopSimulation(run.id))}><Pause size={13} /> Stop</button>
                  </>}
                  <SimBadge />
                </>}>
                {metrics.length >= 2 ? (
                  <GrowthChart tone="sim" seriesName="Simulated followers (local only)" height={280}
                    data={metrics.map((m) => ({ label: `Day ${m.step}`, value: m.follower_count }))} />
                ) : (
                  <Empty icon={Play} title="Waiting for the first step">
                    The scheduler advances running simulations automatically every few seconds.
                  </Empty>
                )}
              </Card>
              {metrics.length >= 2 && (
                <Card tone="sim" title="Daily gained vs lost" hint="simulated">
                  <div style={{ height: 180 }}>
                    <ResponsiveContainer>
                      <BarChart data={metrics.slice(1)} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
                        <CartesianGrid vertical={false} />
                        <XAxis dataKey="step" tickLine={false} axisLine={false} tickFormatter={(s) => `D${s}`} minTickGap={16} />
                        <YAxis tickLine={false} axisLine={false} width={40} />
                        <Tooltip cursor={{ fill: 'rgba(255,255,255,0.04)' }} contentStyle={{ background: '#1e2230', border: '1px solid rgba(255,255,255,.13)', borderRadius: 8 }}
                          labelFormatter={(s) => `Day ${s}`} />
                        <Bar dataKey="gained" fill="var(--sim)" radius={[3, 3, 0, 0]} isAnimationActive={false} />
                        <Bar dataKey="lost" fill="var(--danger)" radius={[3, 3, 0, 0]} isAnimationActive={false} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </Card>
              )}
            </>
          ) : (
            <Card><Empty icon={FlaskConical} title="No simulation selected">Configure a run on the left and press Start.</Empty></Card>
          )}
        </div>
      </div>

      <Card title="Simulation history" right={<SimBadge />}>
        {runList.length === 0 ? <Empty icon={FlaskConical} title="No runs yet" /> : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Name</th><th>Curve</th><th className="num">Start</th><th className="num">Target</th>
                <th className="num">Current</th><th>Progress</th><th>Status</th><th>Started</th><th /></tr></thead>
              <tbody>
                {runList.map((r) => (
                  <tr key={r.id} onClick={() => setSelectedId(r.id)} style={{ cursor: 'pointer', background: r.id === activeId ? 'var(--surface-2)' : undefined }}>
                    <td><strong>{r.name}</strong></td><td>{r.growth_curve.replace('_', ' ')}</td>
                    <td className="num">{fmt(r.starting_count)}</td><td className="num">{fmt(r.target_count)}</td>
                    <td className="num">{fmt(r.current_count)}</td>
                    <td style={{ minWidth: 110 }}><div className="progress"><div style={{ width: `${(r.steps_done / r.total_steps) * 100}%` }} /></div></td>
                    <td><Badge tone={statusTone(r.status)}>{r.status}</Badge></td>
                    <td className="muted">{dateTime(r.started_at)}</td>
                    <td className="num" onClick={(e) => e.stopPropagation()}>
                      <button className="btn sm ghost icon" aria-label="Delete run"
                        onClick={() => confirm(`Delete simulation "${r.name}"?`) && act(async () => {
                          await api.deleteSimulation(r.id); if (r.id === activeId) setSelectedId(null)
                        })}><Trash2 size={13} /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </Page>
  )
}

function NewRunForm({ onStart }: { onStart: (b: SimulationStartBody) => Promise<void> }) {
  const [f, setF] = useState<SimulationStartBody>(DEFAULTS)
  const [busy, setBusy] = useState(false)
  const set = <K extends keyof SimulationStartBody>(k: K, v: SimulationStartBody[K]) => setF((p) => ({ ...p, [k]: v }))
  const diff = f.target_count - f.starting_count

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    try { await onStart(f) } finally { setBusy(false) }
  }

  return (
    <Card tone="sim" title="New simulation">
      <form className="stack" onSubmit={submit} style={{ gap: 14 }}>
        <Field label="Run name"><input className="input" value={f.name} maxLength={128} onChange={(e) => set('name', e.target.value)} /></Field>
        <div className="form-grid">
          <Field label="Starting followers">
            <input className="input" type="number" min={0} value={f.starting_count} onChange={(e) => set('starting_count', Number(e.target.value))} required />
          </Field>
          <Field label="Target followers">
            <input className="input" type="number" min={0} value={f.target_count} onChange={(e) => set('target_count', Number(e.target.value))} required />
          </Field>
        </div>
        <div className="muted small">Simulation adds <strong className={diff >= 0 ? 'up' : 'down'}>{signed(diff)}</strong> simulated followers.</div>
        <Field label="Duration (simulated days)">
          <input className="input" type="number" min={1} max={3650} value={f.total_steps} onChange={(e) => set('total_steps', Number(e.target.value))} required />
        </Field>
        <Field label="Growth curve">
          <div className="segmented">
            {CURVES.map((c) => (
              <button type="button" key={c.id} className={f.growth_curve === c.id ? 'on' : ''} onClick={() => setF((p) => ({ ...p, growth_curve: c.id,
                starting_count: c.id === 'exponential' || c.id === 'logistic' ? Math.max(1, p.starting_count) : p.starting_count }))}>{c.label}</button>
            ))}
          </div>
        </Field>
        <Field label={`Volatility · ${Math.round(f.volatility * 100)}%`} hint="Random day-to-day variation">
          <input type="range" min={0} max={1} step={0.05} value={f.volatility} onChange={(e) => set('volatility', Number(e.target.value))} />
        </Field>
        <Field label={`Daily churn · ${(f.churn_rate * 100).toFixed(1)}%`} hint="Share of followers lost each day (rebalanced to hit target)">
          <input type="range" min={0} max={0.05} step={0.001} value={f.churn_rate} onChange={(e) => set('churn_rate', Number(e.target.value))} />
        </Field>
        <Field label="Seed (optional)" hint="Same seed + settings = same result">
          <input className="input" type="number" value={f.seed ?? ''} placeholder="random"
            onChange={(e) => set('seed', e.target.value === '' ? null : Number(e.target.value))} />
        </Field>
        <Field label="Mode">
          <div className="segmented">
            <button type="button" className={!f.instant ? 'on' : ''} onClick={() => set('instant', false)}>Live (scheduler)</button>
            <button type="button" className={f.instant ? 'on' : ''} onClick={() => set('instant', true)}>Instant</button>
          </div>
        </Field>
        <button className="btn sim" disabled={busy}>{busy ? <Spinner size={14} /> : <Play size={15} />} Start simulation</button>
      </form>
    </Card>
  )
}
