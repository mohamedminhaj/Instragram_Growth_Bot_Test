import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { api, tokenStore } from '../services/api'

interface AuthState {
  username: string | null
  ready: boolean
  login: (u: string, p: string) => Promise<void>
  logout: () => void
}

const AuthContext = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [username, setUsername] = useState<string | null>(null)
  const [ready, setReady] = useState(false)

  const logout = useCallback(() => {
    tokenStore.clear()
    setUsername(null)
  }, [])

  useEffect(() => {
    const onLogout = () => setUsername(null)
    window.addEventListener('igbot:logout', onLogout)
    if (tokenStore.get()) {
      api.me().then((u) => setUsername(u.username)).catch(() => tokenStore.clear()).finally(() => setReady(true))
    } else {
      setReady(true)
    }
    return () => window.removeEventListener('igbot:logout', onLogout)
  }, [])

  const login = useCallback(async (u: string, p: string) => {
    const r = await api.login(u, p)
    tokenStore.set(r.access_token)
    setUsername(r.username)
  }, [])

  return <AuthContext.Provider value={{ username, ready, login, logout }}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
