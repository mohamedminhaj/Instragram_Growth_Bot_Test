import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

export default function StatCard({ label, value, icon: Icon, tone, foot, badge }: {
  label: string
  value: ReactNode
  icon: LucideIcon
  tone?: 'real' | 'sim'
  foot?: ReactNode
  badge?: ReactNode
}) {
  return (
    <section className={`card stat ${tone ?? ''}`}>
      <div className="label">
        <span className="ico"><Icon size={15} /></span>
        {label}
        {badge && <span style={{ marginLeft: 'auto' }}>{badge}</span>}
      </div>
      <div className="value">{value}</div>
      {foot && <div className="foot">{foot}</div>}
    </section>
  )
}
