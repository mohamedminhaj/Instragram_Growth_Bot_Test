import { createContext, useContext, useState, type ReactNode } from 'react'
import { Outlet } from 'react-router-dom'
import { AccountsProvider } from '../hooks/useAccounts'
import Navbar from './Navbar'
import Sidebar from './Sidebar'

const MenuCtx = createContext<() => void>(() => {})

export default function Layout() {
  const [open, setOpen] = useState(false)
  return (
    <AccountsProvider>
      <div className="shell">
        <Sidebar open={open} onNavigate={() => setOpen(false)} />
        {open && <div className="scrim" onClick={() => setOpen(false)} />}
        <MenuCtx.Provider value={() => setOpen(true)}>
          <main className="main"><Outlet /></main>
        </MenuCtx.Provider>
      </div>
    </AccountsProvider>
  )
}

export function Page({ title, subtitle, right, showAccount = true, children }: {
  title: string; subtitle?: string; right?: ReactNode; showAccount?: boolean; children: ReactNode
}) {
  const openMenu = useContext(MenuCtx)
  return (
    <>
      <Navbar title={title} subtitle={subtitle} onMenu={openMenu} showAccount={showAccount} right={right} />
      <div className="content">{children}</div>
    </>
  )
}
