import { AlertTriangle, Loader2, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

export function Card({ title, hint, right, tone, children, className = '' }: {
  title?: ReactNode; hint?: ReactNode; right?: ReactNode; tone?: 'real' | 'sim'; children: ReactNode; className?: string
}) {
  return (
    <section className={`card ${tone ?? ''} ${className}`}>
      {(title || right) && (
        <div className="card-head">
          {title && <h3>{title}</h3>}
          {hint && <span className="hint">{hint}</span>}
          {right && <div className="right">{right}</div>}
        </div>
      )}
      {children}
    </section>
  )
}

export function Badge({ tone, children, dot, pulse }: {
  tone?: 'real' | 'sim' | 'ok' | 'danger' | 'warn'; children: ReactNode; dot?: boolean; pulse?: boolean
}) {
  return (
    <span className={`badge ${tone ?? ''}`}>
      {dot && <span className={`dot ${pulse ? 'pulse' : ''}`} />}
      {children}
    </span>
  )
}

export const SimBadge = () => <Badge tone="sim">SIMULATED</Badge>
export const RealBadge = () => <Badge tone="real">REAL</Badge>

export function ErrorBanner({ error }: { error: string | null }) {
  if (!error) return null
  return <div className="alert error"><AlertTriangle size={16} style={{ flex: 'none', marginTop: 2 }} />{error}</div>
}

export function Empty({ icon: Icon, title, children }: { icon: LucideIcon; title: string; children?: ReactNode }) {
  return (
    <div className="empty">
      <div className="icon-wrap"><Icon size={20} /></div>
      <strong>{title}</strong>
      {children}
    </div>
  )
}

export function Spinner({ size = 16 }: { size?: number }) {
  return <Loader2 size={size} className="spin" />
}

export function Loading() {
  return <div className="empty"><Spinner size={22} /></div>
}

export function Field({ label, hint, children, className = '' }: {
  label: string; hint?: ReactNode; children: ReactNode; className?: string
}) {
  return (
    <label className={`field ${className}`}>
      <span>{label}</span>
      {children}
      {hint && <small>{hint}</small>}
    </label>
  )
}

export function statusTone(status: string): 'ok' | 'danger' | 'warn' | 'sim' | undefined {
  return ({ done: 'ok', completed: 'ok', running: 'sim', failed: 'danger', pending: 'warn' } as const)[
    status as 'done'
  ]
}
