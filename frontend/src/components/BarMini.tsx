import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

export default function BarMini<T extends object>({ data, x, y, height = 200, color = 'var(--real)', unit = 'avg interactions' }: {
  data: T[]; x: string; y: string; height?: number; color?: string; unit?: string
}) {
  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer>
        <BarChart data={data as object[]} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
          <CartesianGrid vertical={false} />
          <XAxis dataKey={x} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={4} />
          <YAxis tickLine={false} axisLine={false} width={40} />
          <Tooltip cursor={{ fill: 'rgba(255,255,255,0.04)' }}
            content={({ active, payload, label }) => active && payload?.length ? (
              <div className="chart-tip"><div className="muted">{String(label)}</div>
                <div className="v" style={{ color }}>{String(payload[0].value)}</div><div className="muted small">{unit}</div></div>
            ) : null} />
          <Bar dataKey={y} fill={color} radius={[4, 4, 0, 0]} maxBarSize={36} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
