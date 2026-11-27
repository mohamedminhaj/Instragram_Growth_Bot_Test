import { useId } from 'react'
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { compact, fmt } from '../utils/format'

export interface Point { label: string; value: number }

export default function GrowthChart({ data, tone = 'real', height = 260, seriesName }: {
  data: Point[]; tone?: 'real' | 'sim'; height?: number; seriesName: string
}) {
  const id = useId().replace(/:/g, '')
  const color = tone === 'real' ? 'var(--real)' : 'var(--sim)'
  const values = data.map((d) => d.value)
  const min = Math.min(...values)
  const max = Math.max(...values)
  const pad = Math.max(1, Math.round((max - min) * 0.1))

  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer>
        <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id={`g${id}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.32} />
              <stop offset="100%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} />
          <XAxis dataKey="label" tickLine={false} axisLine={false} minTickGap={24} />
          <YAxis tickLine={false} axisLine={false} width={max < 10000 ? 44 : 48} tickFormatter={(v: number) => (max < 10000 ? fmt(v) : compact(v))}
            domain={[Math.max(0, min - pad), max + pad]} allowDecimals={false} />
          <Tooltip
            cursor={{ stroke: 'rgba(255,255,255,0.15)' }}
            content={({ active, payload, label }) =>
              active && payload?.length ? (
                <div className="chart-tip">
                  <div className="muted">{label}</div>
                  <div className="v" style={{ color }}>{fmt(payload[0].value as number)}</div>
                  <div className="muted small">{seriesName}</div>
                </div>
              ) : null}
          />
          <Area type="monotone" dataKey="value" stroke={color} strokeWidth={2.2} fill={`url(#g${id})`}
            dot={data.length <= 14 ? { r: 2.5, fill: color, strokeWidth: 0 } : false} activeDot={{ r: 4 }}
            isAnimationActive={false} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}
