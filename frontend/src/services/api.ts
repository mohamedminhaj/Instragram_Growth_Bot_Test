import axios, { AxiosError } from 'axios'
import type {
  Account, ActivityLog, Analytics, ContentMetric, Dashboard, FollowerMetric, Recommendations,
  SimulationRun, SimulationRunDetail, SimulationStartBody, Task, TaskType,
} from '../types'

const TOKEN_KEY = 'igbot_token'

export const tokenStore = {
  get: () => { try { return localStorage.getItem(TOKEN_KEY) } catch { return null } },
  set: (t: string) => { try { localStorage.setItem(TOKEN_KEY, t) } catch { /* ignore */ } },
  clear: () => { try { localStorage.removeItem(TOKEN_KEY) } catch { /* ignore */ } },
}

export const http = axios.create({ baseURL: import.meta.env.VITE_API_URL ?? '' })

http.interceptors.request.use((cfg) => {
  const t = tokenStore.get()
  if (t) cfg.headers.Authorization = `Bearer ${t}`
  return cfg
})

http.interceptors.response.use(
  (r) => r,
  (err: AxiosError) => {
    if (err.response?.status === 401 && !err.config?.url?.includes('/auth/login')) {
      tokenStore.clear()
      window.dispatchEvent(new Event('igbot:logout'))
    }
    return Promise.reject(err)
  },
)

export function errorMessage(e: unknown): string {
  if (axios.isAxiosError(e)) {
    const d = e.response?.data as { detail?: unknown } | undefined
    if (typeof d?.detail === 'string') return d.detail
    if (Array.isArray(d?.detail)) {
      return d.detail.map((x: { loc?: unknown[]; msg?: string }) =>
        `${(x.loc ?? []).slice(1).join('.')}: ${x.msg}`).join('; ')
    }
    if (!e.response) return 'Cannot reach the backend. Is the API running on port 8000?'
    return e.message
  }
  return String(e)
}

const get = <T,>(url: string, params?: object) => http.get<T>(url, { params }).then((r) => r.data)
const post = <T,>(url: string, body?: object) => http.post<T>(url, body).then((r) => r.data)

export const api = {
  login: (username: string, password: string) =>
    post<{ access_token: string; username: string }>('/api/auth/login', { username, password }),
  me: () => get<{ id: number; username: string }>('/api/auth/me'),
  changePassword: (current_password: string, new_password: string) =>
    post('/api/auth/change-password', { current_password, new_password }),
  health: () => get<{ status: string }>('/api/health'),

  dashboard: () => get<Dashboard>('/api/dashboard'),

  accounts: () => get<Account[]>('/api/accounts'),
  addAccount: (username: string, account_type: string) => post<Account>('/api/accounts', { username, account_type }),
  connectAccount: (access_token: string) => post<Account>('/api/accounts/connect', { access_token }),
  syncAccount: (id: number) => post<{ followers: number; media_synced: number }>(`/api/accounts/${id}/sync`),
  disconnectAccount: (id: number) => post<Account>(`/api/accounts/${id}/disconnect`),
  updateAccount: (id: number, account_type: string) =>
    http.patch<Account>(`/api/accounts/${id}`, { account_type }).then((r) => r.data),
  deleteAccount: (id: number) => http.delete(`/api/accounts/${id}`),

  followerHistory: (account_id: number, days = 30) =>
    get<FollowerMetric[]>('/api/followers/history', { account_id, days }),
  addFollowerMetric: (body: { account_id: number; follower_count: number; following_count?: number | null;
    media_count?: number | null; recorded_at?: string | null }) => post<FollowerMetric>('/api/followers/manual', body),
  deleteFollowerMetric: (id: number) => http.delete(`/api/followers/manual/${id}`),
  content: (account_id: number) => get<ContentMetric[]>('/api/followers/content', { account_id }),
  upsertContent: (body: Partial<ContentMetric> & { account_id: number; post_id: string }) =>
    post<ContentMetric>('/api/followers/content', body),
  deleteContent: (id: number) => http.delete(`/api/followers/content/${id}`),

  analytics: (account_id: number) => get<Analytics>('/api/analytics', { account_id }),
  recommendations: (account_id: number) => get<Recommendations>('/api/growth/recommendations', { account_id }),

  simulationHistory: () => get<SimulationRun[]>('/api/simulation/history'),
  simulation: (id: number) => get<SimulationRunDetail>(`/api/simulation/${id}`),
  startSimulation: (body: SimulationStartBody) => post<SimulationRun>('/api/simulation/start', body),
  stopSimulation: (run_id: number) => post<SimulationRun>('/api/simulation/stop', { run_id }),
  stepSimulation: (id: number, steps = 1) => post<SimulationRun>(`/api/simulation/${id}/step?steps=${steps}`),
  deleteSimulation: (id: number) => http.delete(`/api/simulation/${id}`),

  tasks: () => get<Task[]>('/api/tasks'),
  createTask: (body: { task_type: TaskType; title?: string; payload?: Record<string, unknown>;
    scheduled_at?: string | null; repeat_minutes?: number | null }) => post<Task>('/api/tasks', body),
  runTask: (id: number) => post<Task>(`/api/tasks/${id}/run`),
  cancelTask: (id: number) => post<Task>(`/api/tasks/${id}/cancel`),
  deleteTask: (id: number) => http.delete(`/api/tasks/${id}`),
  logs: (params?: { limit?: number; category?: string }) => get<ActivityLog[]>('/api/logs', params),
}
