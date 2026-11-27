import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { api } from '../services/api'
import type { Account } from '../types'

const KEY = 'igbot_account'

interface AccountsState {
  accounts: Account[]
  selected: Account | null
  select: (id: number) => void
  reload: () => Promise<void>
  loading: boolean
}

const Ctx = createContext<AccountsState | null>(null)

function readSaved(): number | null {
  try { const v = localStorage.getItem(KEY); return v ? Number(v) : null } catch { return null }
}

export function AccountsProvider({ children }: { children: ReactNode }) {
  const [accounts, setAccounts] = useState<Account[]>([])
  const [selectedId, setSelectedId] = useState<number | null>(readSaved)
  const [loading, setLoading] = useState(true)

  const reload = useCallback(async () => {
    try { setAccounts(await api.accounts()) } finally { setLoading(false) }
  }, [])

  useEffect(() => { void reload() }, [reload])

  const select = (id: number) => {
    setSelectedId(id)
    try { localStorage.setItem(KEY, String(id)) } catch { /* ignore */ }
  }

  const selected = accounts.find((a) => a.id === selectedId) ?? accounts[0] ?? null
  return <Ctx.Provider value={{ accounts, selected, select, reload, loading }}>{children}</Ctx.Provider>
}

export function useAccounts() {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useAccounts must be used inside AccountsProvider')
  return ctx
}
