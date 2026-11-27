import type { ReactNode } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import { Loading } from './components/ui'
import { AuthProvider, useAuth } from './hooks/useAuth'
import Accounts from './pages/Accounts'
import Analytics from './pages/Analytics'
import Dashboard from './pages/Dashboard'
import Growth from './pages/Growth'
import Login from './pages/Login'
import Settings from './pages/Settings'
import Simulation from './pages/Simulation'
import Tasks from './pages/Tasks'

function Protected({ children }: { children: ReactNode }) {
  const { username, ready } = useAuth()
  if (!ready) return <Loading />
  return username ? <>{children}</> : <Navigate to="/login" replace />
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route element={<Protected><Layout /></Protected>}>
            <Route index element={<Dashboard />} />
            <Route path="accounts" element={<Accounts />} />
            <Route path="growth" element={<Growth />} />
            <Route path="analytics" element={<Analytics />} />
            <Route path="simulation" element={<Simulation />} />
            <Route path="tasks" element={<Tasks />} />
            <Route path="settings" element={<Settings />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}
