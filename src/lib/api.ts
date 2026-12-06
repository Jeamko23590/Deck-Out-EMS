import type { ApprovedPlayer, EloHistoryEntry, LeaderboardEntry, Merchandise, PaymentMethod, PaymentStatus, Registration, Tournament, TournamentResult } from '../types'
import type { CreateOrderInput, OrderAction, OrderReceipt, ShopOrder } from './shopOrders'
import { clearPublicDataCache, readPublicData } from './publicDataCache'
import { clearMerchandiseReportCache, readMerchandiseReport } from './merchandiseReportCache'

const configuredApiBase = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/+$/, '')
const API_BASE = /\/api$/i.test(configuredApiBase) ? configuredApiBase : `${configuredApiBase}/api`
const TOKEN_KEY = 'deckout-ems-token-v1'
const PUBLIC_CACHED_PATHS = new Set(['/tournaments', '/products', '/singles', '/results', '/leaderboard', '/tournaments/featured?limit=12', '/results?summary=true&limit=3', '/leaderboard?limit=6', '/results?summary=true'])
let cacheToken: string | null = null

interface ApiEnvelope<T> {
  success: boolean
  message?: string
  error?: string
  data: T
}

export interface EmsAdminUser {
  id: string
  username: string
  email: string
  full_name: string
  role: 'admin' | 'staff'
  is_active: boolean
  created_at: string
}

export interface AdminReportStats {
  events: { live_events: number; upcoming_events: number }
  registrations: { total: number; confirmed: number; pending_payments: number }
  verifiedRevenue: number
  products: number
  singles: number
}

export interface MerchandiseReport {
  paymentMethods?: { payment_method: string; order_count: number; total_sales: number }[]
  summary: { totalSales: number; totalOrders: number; averageOrderValue: number; itemsSold: number; totalRevenue: number }
  items: { item_name: string; quantity_sold: number; total_sales: number }[]
  topProducts: { item_name: string; quantity_sold: number; total_sales: number }[]
  recentOrders: { order_number: string; customer_name: string; created_at: string; approved_by: string | null; payment_method: string; total_payment_made: number; items?: ShopOrder['items'] | null; status?: ShopOrder['status'] | null; payment_reference?: string | null; note?: string | null; history?: ShopOrder['history'] | null }[]
  categories: { category: string; total_sales: number }[]
}

export class ApiError extends Error {
  readonly status: number
  readonly retryAfterSeconds?: number

  constructor(message: string, status: number, retryAfterSeconds?: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.retryAfterSeconds = retryAfterSeconds
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = window.sessionStorage.getItem(TOKEN_KEY)
  if (token !== cacheToken) {
    clearPublicDataCache()
    clearMerchandiseReportCache()
    cacheToken = token
  }
  const method = (init.method || 'GET').toUpperCase()
  if (method === 'GET' && PUBLIC_CACHED_PATHS.has(path)) {
    return readPublicData(path, () => fetchRequest<T>(path, init, token))
  }
  if (method === 'GET' && token && path.startsWith('/admin/reports/merchandise?')) {
    return readMerchandiseReport(path, () => fetchRequest<MerchandiseReport>(path, init, token)) as Promise<T>
  }
  const data = await fetchRequest<T>(path, init, token)
  // Writes can affect multiple home sections (e.g. results also change rankings).
  if (method !== 'GET' && method !== 'HEAD') {
    clearPublicDataCache()
    clearMerchandiseReportCache()
  }
  return data
}

async function fetchRequest<T>(path: string, init: RequestInit, token: string | null): Promise<T> {
  // Bound reads without encouraging retries of writes that may have committed.
  if (!['GET', 'HEAD'].includes((init.method || 'GET').toUpperCase())) {
    return fetchResponse<T>(path, init, token)
  }
  const controller = new AbortController()
  const abort = () => controller.abort()
  let timedOut = false
  if (init.signal?.aborted) abort()
  else init.signal?.addEventListener('abort', abort, { once: true })
  const timer = window.setTimeout(() => { timedOut = true; controller.abort() }, 30_000)
  try {
    return await fetchResponse<T>(path, { ...init, signal: controller.signal }, token)
  } catch (cause) {
    if (timedOut) throw new ApiError('The server is taking too long to respond. Please try again.', 0)
    throw cause
  } finally {
    window.clearTimeout(timer)
    init.signal?.removeEventListener('abort', abort)
  }
}

async function fetchResponse<T>(path: string, init: RequestInit, token: string | null): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init.headers,
    },
  }).catch(() => {
    throw new ApiError('Cannot reach the server. Check your connection and try again.', 0)
  })
  const envelope = await response.json().catch((cause: unknown) => {
    if (init.signal?.aborted) throw cause
    return {}
  }) as ApiEnvelope<T>
  if (!response.ok || envelope.success === false) {
    let message = envelope.message || envelope.error || 'Unable to complete this request. Please try again.'
    let retryAfterSeconds: number | undefined
    if (response.status === 429) {
      const retryAfter = response.headers.get('Retry-After')
      const seconds = retryAfter && /^\d+$/.test(retryAfter)
        ? Number(retryAfter)
        : retryAfter ? Math.ceil((Date.parse(retryAfter) - Date.now()) / 1000) : NaN
      if (Number.isFinite(seconds) && seconds > 0) retryAfterSeconds = seconds
      message = path === '/auth/login'
        ? 'Sign-in is temporarily limited because too many requests were made from your network.'
        : 'Too many requests were made from your network.'
      const minutes = retryAfterSeconds ? Math.ceil(retryAfterSeconds / 60) : 0
      message += retryAfterSeconds
        ? ` Please wait ${minutes} ${minutes === 1 ? 'minute' : 'minutes'} before trying again.`
        : ' Please wait a few minutes before trying again.'
    } else if (response.status >= 500) {
      message = 'The service is temporarily unavailable. Please try again later.'
    } else if (path === '/auth/login' && response.status === 401) {
      message = 'Unable to sign in with these details. Check your email and password. If this continues, contact your POS administrator.'
    } else if (path === '/auth/login' && response.status === 403) {
      message = 'This account does not have access to EMS. Contact your POS administrator for help.'
    }
    throw new ApiError(message, response.status, retryAfterSeconds)
  }
  return envelope.data
}

const json = (method: string, body?: unknown): RequestInit => ({
  method,
  ...(body === undefined ? {} : { body: JSON.stringify(body) }),
})

const creationJson = (body: unknown, requestKey?: string): RequestInit => ({
  ...json('POST', body),
  headers: { 'Idempotency-Key': requestKey ?? crypto.randomUUID() },
})

export const authTokenKey = TOKEN_KEY

export interface CatalogPage {
  items: Merchandise[]
  total: number
  counts: { merch: number; singles: number }
  categories: string[]
  nextOffset: number | null
}

export function fetchCatalog(options: { section: 'merch' | 'singles'; offset?: number; limit?: number; q?: string; category?: string; sort?: string; featured?: string; id?: string; gameNames?: string }, signal?: AbortSignal) {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(options)) if (value !== undefined && value !== '') params.set(key, String(value))
  return request<CatalogPage>(`/catalog?${params}`, { signal })
}

export interface RegistrationPage { registrations: Registration[]; total: number; stats: { total: number; pending: number; rejected: number; verified: number } }
export interface AdminCatalogPage { items: Merchandise[]; total: number; allTotal: number; categories: string[]; games: string[] }
export const emsApi = {
  catalogAdmin: (params: URLSearchParams, signal?: AbortSignal) => request<AdminCatalogPage>(`/catalog/admin?${params}`, { signal }),
  orders: {
    get: async (id: string, signal?: AbortSignal) => (await request<{ order: ShopOrder }>(`/orders/${encodeURIComponent(id)}`, { signal })).order,
    page: (params: URLSearchParams, signal?: AbortSignal) => request<{ orders: ShopOrder[]; total: number; stats: RegistrationPage['stats'] }>(`/orders?${params}`, { signal }),
    create: (value: CreateOrderInput) => request<{ order: OrderReceipt }>('/orders', json('POST', value)),
    list: async () => (await request<{ orders: ShopOrder[] }>('/orders')).orders,
    review: (id: string, action: OrderAction, note: string) => request<{ order: ShopOrder }>(`/orders/${encodeURIComponent(id)}/review`, json('PATCH', { action, note })),
  },
  auth: {
    login: (email: string, password: string) => request<{ token: string; user: { id: string; username: string; email: string; name: string; role: string } }>('/auth/login', json('POST', { email, password })),
    me: () => request<{ user: { id: string; username: string; email: string; name: string; role: string } }>('/auth/me'),
    updateProfile: (fullName: string) => request<{ user: { id: string; username: string; email: string; full_name: string; role: string } }>('/auth/profile', json('PUT', { fullName })),
    changePassword: (currentPassword: string, newPassword: string) => request<unknown>('/auth/password', json('PUT', { currentPassword, newPassword })),
  },
  tournaments: {
    getAdmin: async (id: string) => (await request<{ tournament: Tournament }>(`/tournaments/admin/${encodeURIComponent(id)}`)).tournament,
    featured: async () => (await request<{ tournaments: Tournament[] }>('/tournaments/featured?limit=12')).tournaments,
    get: async (id: string) => (await request<{ tournament: Tournament }>(`/tournaments/${encodeURIComponent(id)}`)).tournament,
    approvedPlayers: async (id: string) => (await request<{ players: ApprovedPlayer[] }>(`/tournaments/${encodeURIComponent(id)}/players`)).players,
    list: async () => (await request<{ tournaments: Tournament[] }>('/tournaments')).tournaments,
    listAdmin: async () => (await request<{ tournaments: Tournament[] }>('/tournaments/admin/all')).tournaments,
    create: (value: Omit<Tournament, 'id' | 'createdAt'>, requestKey?: string) => request<{ tournament: Tournament }>('/tournaments', creationJson(value, requestKey)),
    update: (id: string, value: Partial<Tournament>) => request<{ tournament: Tournament }>(`/tournaments/${encodeURIComponent(id)}`, json('PUT', value)),
    setStatus: (id: string, status: Tournament['status']) => request<{ tournament: Tournament }>(`/tournaments/${encodeURIComponent(id)}/status`, json('PATCH', { status })),
    remove: (id: string) => request<unknown>(`/tournaments/${encodeURIComponent(id)}`, json('DELETE')),
  },
  registrations: {
    forTournament: async (id: string) => (await request<{ registrations: Registration[] }>(`/registrations/tournament/${encodeURIComponent(id)}`)).registrations,
    page: (params: URLSearchParams, signal?: AbortSignal) => request<RegistrationPage>(`/registrations?${params}`, { signal }),
    summary: async (id: string, signal?: AbortSignal) => (await request<{ registration: Registration }>(`/registrations/${encodeURIComponent(id)}?summary=true`, { signal })).registration,
    get: async (id: string, signal?: AbortSignal) => (await request<{ registration: Registration }>(`/registrations/${encodeURIComponent(id)}`, { signal })).registration,
    listAdmin: async () => (await request<{ registrations: Registration[] }>('/registrations')).registrations,
    create: (value: { tournamentId: string; name: string; email: string; tag: string; method: PaymentMethod; reference: string; paymentProof: string; note?: string; entryFeeOptionId?: string; expectedEntryFee?: number }) => request<{ registration: Registration }>('/registrations', json('POST', value)),
    reviewPayment: (id: string, status: PaymentStatus, note: string) => request<{ registration: Registration }>(`/registrations/${encodeURIComponent(id)}/payment`, json('PATCH', { paymentStatus: status, note })),
    setStatus: (id: string, registrationStatus: Registration['registrationStatus']) => request<{ registration: Registration }>(`/registrations/${encodeURIComponent(id)}/status`, json('PATCH', { registrationStatus })),
  },
  results: {
    byTournament: async (id: string, signal?: AbortSignal, summary = false) => (await request<{ result: TournamentResult }>(`/results/tournament/${encodeURIComponent(id)}${summary ? '?summary=true' : ''}`, { signal })).result,
    get: async (id: string, signal?: AbortSignal) => (await request<{ result: TournamentResult }>(`/results/${encodeURIComponent(id)}`, { signal })).result,
    summaries: async (limit?: number) => (await request<{ results: TournamentResult[] }>(`/results?summary=true${limit ? `&limit=${limit}` : ''}`)).results,
    list: async () => (await request<{ results: TournamentResult[] }>('/results')).results,
    create: (value: Omit<TournamentResult, 'id'>) => request<{ result: TournamentResult }>('/results', json('POST', value)),
    update: (id: string, value: Partial<TournamentResult>) => request<{ result: TournamentResult }>(`/results/${encodeURIComponent(id)}`, json('PUT', value)),
    remove: (id: string) => request<unknown>(`/results/${encodeURIComponent(id)}`, json('DELETE')),
  },
  leaderboard: {
    preview: async () => (await request<{ leaderboard: LeaderboardEntry[] }>('/leaderboard?limit=6')).leaderboard,
    history: async (resultId: string) => (await request<{ history: EloHistoryEntry[] }>(`/leaderboard/history?resultId=${encodeURIComponent(resultId)}`)).history,
    list: async () => (await request<{ leaderboard: LeaderboardEntry[] }>('/leaderboard')).leaderboard,
    create: (value: Omit<LeaderboardEntry, 'id' | 'rank'>) => request<{ entry: LeaderboardEntry }>('/leaderboard', json('POST', value)),
    update: (id: string, value: Partial<LeaderboardEntry>) => request<{ entry: LeaderboardEntry }>(`/leaderboard/${encodeURIComponent(id)}`, json('PUT', value)),
    remove: (id: string) => request<unknown>(`/leaderboard/${encodeURIComponent(id)}`, json('DELETE')),
  },
  products: {
    list: async () => (await request<{ merchandise: Merchandise[] }>('/products')).merchandise,
    listAdmin: async () => (await request<{ merchandise: Merchandise[] }>('/products/admin')).merchandise,
    create: (value: Omit<Merchandise, 'id' | 'createdAt'>, requestKey?: string) => request<{ product: Merchandise }>('/products', creationJson(value, requestKey)),
    update: (id: string, value: Partial<Merchandise>) => request<{ product: Merchandise }>(`/products/${encodeURIComponent(id)}`, json('PUT', value)),
    archive: (id: string) => request<unknown>(`/products/${encodeURIComponent(id)}`, json('DELETE')),
  },
  singles: {
    list: async () => (await request<{ singles: Merchandise[] }>('/singles')).singles,
    listAdmin: async () => (await request<{ singles: Merchandise[] }>('/singles/admin')).singles,
    create: (value: Omit<Merchandise, 'id' | 'createdAt'>, requestKey?: string) => request<{ single: Merchandise }>('/singles', creationJson(value, requestKey)),
    update: (id: string, value: Partial<Merchandise>) => request<{ single: Merchandise }>(`/singles/${encodeURIComponent(id)}`, json('PUT', value)),
    archive: (id: string) => request<unknown>(`/singles/${encodeURIComponent(id)}`, json('DELETE')),
  },
  categories: {
    list: async () => (await request<{ categories: string[] }>('/categories')).categories,
    create: (name: string) => request<{ category: { id: number; name: string } }>('/categories', json('POST', { name })),
  },
  admin: {
    stats: () => request<AdminReportStats>('/admin/stats'),
    payments: async () => (await request<{ payments: { status: string; count: number; total: number }[] }>('/admin/payments')).payments,
    merchandiseReport: (from: string, to: string) => request<MerchandiseReport>(`/admin/reports/merchandise?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`),
    export: (type: string) => request<{ type: string; rows: Record<string, unknown>[]; count: number }>(`/admin/export/${encodeURIComponent(type)}`),
    listEmsUsers: async () => (await request<{ users: EmsAdminUser[] }>('/admin/ems-users')).users,
    createEmsUser: (value: { username: string; email: string; fullName: string; password: string; role: 'admin' | 'staff' }) => request<{ user: EmsAdminUser }>('/admin/ems-users', json('POST', value)),
    updateEmsUser: (id: string, value: { fullName?: string; role?: 'admin' | 'staff'; isActive?: boolean }) => request<{ user: EmsAdminUser }>(`/admin/ems-users/${encodeURIComponent(id)}`, json('PUT', value)),
  },
}
