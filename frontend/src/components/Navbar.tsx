import { Menu } from 'lucide-react'
import type { ReactNode } from 'react'
import { useAccounts } from '../hooks/useAccounts'

export default function Navbar({ title, subtitle, onMenu, showAccount = true, right }: {
  title: string; subtitle?: string; onMenu: () => void; showAccount?: boolean; right?: ReactNode
}) {
  const { accounts, selected, select } = useAccounts()
  return (
    <header className="navbar">
      <button className="btn ghost icon menu-btn" onClick={onMenu} aria-label="Open menu"><Menu size={18} /></button>
      <div style={{ minWidth: 0 }}>
        <h1>{title}</h1>
        {subtitle && <div className="sub">{subtitle}</div>}
      </div>
      <div className="navbar-right">
        {right}
        {showAccount && accounts.length > 0 && (
          <select className="input" style={{ width: 'auto', minWidth: 150, padding: '7px 10px' }}
            value={selected?.id ?? ''} onChange={(e) => select(Number(e.target.value))} aria-label="Selected account">
            {accounts.map((a) => <option key={a.id} value={a.id}>@{a.username}</option>)}
          </select>
        )}
      </div>
    </header>
  )
}
