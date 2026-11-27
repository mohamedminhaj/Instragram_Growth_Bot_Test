import { Activity, CalendarClock, FlaskConical, Gauge, Plug, TrendingUp, Users } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import GrowthChart from '../components/GrowthChart'
import { Page } from '../components/Layout'
import StatCard from '../components/StatCard'
import { Badge, Card, Empty, ErrorBanner, Loading, RealBadge, SimBadge } from '../components/ui'
import { useFetch } from '../hooks/useFetch'
import { api } from '../services/api'
import { dateShort, fmt, signed, timeAgo } from '../utils/format'

const catTone = { real: 'real', simulation: 'sim', task: undefined, system: undefined } as const

export default function Dashboard() {
  const { data: d, error, loading } = useFetch(api.dashboard, [], 5000)

  if (loading && !d) return <Page title="Dashboard" showAccount={false}><Loading /></Page>

  const real = d?.real
  const run = d?.simulation.latest_run
  const delta = real?.delta_7d

  return (
    <Page title="Dashboard" subtitle="Real and simulated numbers are tracked separately — never combined." showAccount={false}>
      <ErrorBanner error={error} />
      {d && (
        <>
          <div className="grid cols-4">
            <StatCard tone="real" icon={Users} label="Real Instagram followers" badge={<RealBadge />}
              value={fmt(real?.followers)}
              foot={real ? <>@{real.username} · {real.account_type}</> : <Link to="/accounts" className="up">Add an account →</Link>} />
            <StatCard tone="real" icon={TrendingUp} label="Real change (7 days)"
              value={<span className={delta == null ? '' : delta >= 0 ? 'up' : 'down'}>{signed(delta)}</span>}
              foot={real?.history.length ? `${real.history.length} data points in 30 days` : 'Not enough data yet'} />
            <StatCard tone="sim" icon={FlaskConical} label="Simulated followers" badge={<SimBadge />}
              value={fmt(run?.followers)}
              foot={run ? <>{run.name} · {run.status}</> : <Link to="/simulation">Start a simulation →</Link>} />
            <StatCard icon={CalendarClock} label="Pending tasks" value={d.pending_tasks}
              foot={<Link to="/tasks">Manage tasks →</Link>} />
          </div>

          <div className="grid cols-2">
            <Card tone="real" title="Real follower history" hint="last 30 days" right={<RealBadge />}>
              {real && real.history.length >= 2 ? (
                <GrowthChart seriesName="Real followers" tone="real"
                  data={real.history.map((h) => ({ label: dateShort(h.recorded_at), value: h.follower_count }))} />
              ) : (
                <Empty icon={Users} title="No real history yet">
                  <span>Record follower counts manually or connect a Creator account via the API.</span>
                  <Link to="/accounts" className="btn sm">Go to Accounts</Link>
                </Empty>
              )}
            </Card>
            <Card tone="sim" title={run ? `Simulation: ${run.name}` : 'Simulation'}
              hint={run ? `step ${run.steps_done}/${run.total_steps}` : undefined} right={<SimBadge />}>
              {run && run.history.length >= 2 ? (
                <GrowthChart seriesName="Simulated followers (local only)" tone="sim"
                  data={run.history.map((h) => ({ label: `Day ${h.step}`, value: h.follower_count }))} />
              ) : (
                <Empty icon={FlaskConical} title="No simulation data">
                  <span>Run a local simulation to test the dashboard and automation.</span>
                  <Link to="/simulation" className="btn sm">Open simulator</Link>
                </Empty>
              )}
            </Card>
          </div>

          <div className="grid cols-3">
            <Card title="Engines">
              <div className="stack">
                <EngineRow icon={Plug} name="Real growth engine"
                  status={real?.is_api_connected ? <Badge tone="ok" dot>API connected</Badge>
                    : real ? <Badge tone="warn" dot>Manual data</Badge> : <Badge dot>Waiting for account</Badge>}
                  detail={real?.is_api_connected ? `Last sync ${timeAgo(real.last_synced_at)}` : 'Creator/Business account required for API'} />
                <EngineRow icon={FlaskConical} name="Simulation engine"
                  status={d.simulation.running_count ? <Badge tone="sim" dot pulse>{d.simulation.running_count} running</Badge>
                    : <Badge tone="ok" dot>Ready</Badge>}
                  detail="Local database only — never touches Instagram" />
                <EngineRow icon={Gauge} name="Scheduler"
                  status={d.scheduler.running ? <Badge tone="ok" dot>Running</Badge> : <Badge tone="danger" dot>Stopped</Badge>}
                  detail={`${d.scheduler.jobs.length} background jobs`} />
              </div>
            </Card>
            <Card title="Recent activity" className="span-2" right={<Link to="/tasks" className="btn sm ghost">View all</Link>}>
              {d.recent_activity.length ? (
                <div className="feed">
                  {d.recent_activity.map((l) => (
                    <div key={l.id} className="feed-item">
                      <Badge tone={l.level === 'error' ? 'danger' : catTone[l.category as keyof typeof catTone]}>
                        {l.category}
                      </Badge>
                      <div className="msg">{l.message}</div>
                      <div className="when">{timeAgo(l.created_at)}</div>
                    </div>
                  ))}
                </div>
              ) : <Empty icon={Activity} title="No activity yet" />}
            </Card>
          </div>
        </>
      )}
    </Page>
  )
}

function EngineRow({ icon: Icon, name, status, detail }: {
  icon: typeof Plug; name: string; status: ReactNode; detail: string
}) {
  return (
    <div className="row" style={{ alignItems: 'flex-start', flexWrap: 'nowrap' }}>
      <div className="avatar" style={{ borderRadius: 9, flex: 'none' }}><Icon size={15} /></div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div className="row" style={{ justifyContent: 'space-between' }}><strong style={{ fontWeight: 600 }}>{name}</strong>{status}</div>
        <div className="muted small">{detail}</div>
      </div>
    </div>
  )
}
