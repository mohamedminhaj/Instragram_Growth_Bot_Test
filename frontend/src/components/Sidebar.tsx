import {
  BarChart3, CalendarClock, FlaskConical, LayoutDashboard, LogOut, Settings, Sparkles, TrendingUp, Users,
} from 'lucide-react'
import { NavLink } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'

const realNav = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/accounts', label: 'Accounts', icon: Users },
  { to: '/growth', label: 'Growth', icon: TrendingUp },
  { to: '/analytics', label: 'Analytics', icon: BarChart3 },
]
const toolsNav = [
  { to: '/simulation', label: 'Simulation', icon: FlaskConical, sim: true },
  { to: '/tasks', label: 'Tasks', icon: CalendarClock },
  { to: '/settings', label: 'Settings', icon: Settings },
]

export default function Sidebar({ open, onNavigate }: { open: boolean; onNavigate: () => void }) {
  const { username, logout } = useAuth()
  const link = ({ isActive }: { isActive: boolean }) => `nav-link ${isActive ? 'active' : ''}`
  return (
    <aside className={`sidebar ${open ? 'open' : ''}`}>
      <div className="logo">
        <div className="logo-mark"><Sparkles size={18} color="#fff" /></div>
        <div>
          <div className="logo-text">Growth Bot</div>
          <div className="logo-sub">Private · local</div>
        </div>
      </div>
      <div className="nav-section">Real growth</div>
      {realNav.map((n) => (
        <NavLink key={n.to} to={n.to} end={n.end} className={link} onClick={onNavigate}>
          <n.icon size={17} /> {n.label}
        </NavLink>
      ))}
      <div className="nav-section">Tools</div>
      {toolsNav.map((n) => (
        <NavLink key={n.to} to={n.to} className={link} onClick={onNavigate}>
          <n.icon size={17} /> {n.label}
          {n.sim && <span className="tag badge sim">TEST</span>}
        </NavLink>
      ))}
      <div className="sidebar-foot">
        <div className="avatar">{username?.[0]?.toUpperCase()}</div>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontWeight: 600, fontSize: 13 }}>{username}</div>
          <div className="muted small">Administrator</div>
        </div>
        <button className="btn ghost icon" style={{ marginLeft: 'auto' }} onClick={logout} title="Log out" aria-label="Log out">
          <LogOut size={16} />
        </button>
      </div>
    </aside>
  )
}
