import { useLocation } from 'react-router-dom'
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import type {
  PaymentMethod,
  PaymentStatus,
  Registration,
  RegistrationStatus,
  Merchandise,
  Tournament,
  TournamentStatus,
  TournamentResult,
  LeaderboardEntry,
} from '../types'
import { isRegistrationOpen } from '../lib/events'
import { ApiError, authTokenKey, emsApi, type AdminReportStats } from '../lib/api'
import { clearMerchandiseReportCache } from '../lib/merchandiseReportCache'
import { useScheduledTournaments } from '../hooks/useScheduledTournaments'
import { LoadingState } from '../components/ui/LoadingState'

interface AppStore {
  dashboardStats?: AdminReportStats
  tournaments: Tournament[]
  registrations: Registration[]
  favorites: string[]
  merchandise: Merchandise[]
  singles: Merchandise[]
  results: TournamentResult[]
  leaderboard: LeaderboardEntry[]
}

export interface RegistrationInput {
  entryFeeOptionId?: string
  expectedEntryFee?: number
  tournamentId: string
  name: string
  email: string
  tag: string
  paymentProof: string
  method: PaymentMethod
  reference: string
  note?: string
}

export interface ActionResult {
  ok: boolean
  error?: string
  warning?: string
  registration?: Registration
}

interface AppContextValue {
  dashboardStats?: AdminReportStats
  tournaments: Tournament[]
  registrations: Registration[]
  merchandise: Merchandise[]
  singles: Merchandise[]
  results: TournamentResult[]
  leaderboard: LeaderboardEntry[]
  favorites: string[]
  isAdmin: boolean
  emsRole: 'admin' | 'staff' | null
  authLoading: boolean
  isFavorite: (id: string) => boolean
  toggleFavorite: (id: string) => void
  registerForTournament: (input: RegistrationInput) => Promise<ActionResult>
  addTournament: (tournament: Omit<Tournament, 'id' | 'createdAt'>, requestKey?: string) => Promise<string>
  updateTournament: (id: string, patch: Partial<Tournament>) => Promise<void>
  setTournamentStatus: (id: string, status: TournamentStatus) => Promise<ActionResult>
  unpublishTournament: (id: string) => Promise<ActionResult>
  deleteTournament: (id: string) => Promise<ActionResult>
  reviewPayment: (registrationId: string, status: PaymentStatus, note: string) => Promise<ActionResult>
  refreshEventPayments: (signal?: AbortSignal) => Promise<void>
  setRegistrationStatus: (
    registrationId: string,
    status: RegistrationStatus,
  ) => Promise<ActionResult>
  addMerchandise: (item: Omit<Merchandise, 'id' | 'createdAt'>, requestKey?: string) => Promise<string>
  updateMerchandise: (id: string, patch: Partial<Merchandise>) => Promise<void>
  archiveMerchandise: (id: string) => Promise<void>
  addSingle: (item: Omit<Merchandise, 'id' | 'createdAt'>, requestKey?: string) => Promise<string>
  updateSingle: (id: string, patch: Partial<Merchandise>) => Promise<void>
  archiveSingle: (id: string) => Promise<void>
  saveResult: (value: Omit<TournamentResult, 'id'>, id?: string) => Promise<void>
  login: (email: string, password: string) => Promise<boolean>
  logout: () => void
}

const AppContext = createContext<AppContextValue | null>(null)
const PageDataContext = createContext({ loading: true, error: '', retry: () => {} })

export function PageDataBoundary({ children }: { children: ReactNode }) {
  const { loading, error, retry } = useContext(PageDataContext)
  if (error) return <div className="container page-data-state" role="alert">
    <h1>Unable to load this page</h1><p>{error}</p>
    <button className="btn btn--primary" type="button" onClick={retry}>Try again</button>
  </div>
  if (loading) return <div className="container page-data-state"><LoadingState /></div>
  return children
}

const initialStore = (): AppStore => ({ tournaments: [], registrations: [], favorites: [], merchandise: [], singles: [], results: [], leaderboard: [] })

async function loadPageData(path: string, admin: boolean): Promise<Partial<AppStore>> {
  if (path.startsWith('/admin')) {
    if (!admin || path === '/admin/login') return {}
    if (path === '/admin') {
      const [tournaments, dashboardStats, recent, pending] = await Promise.all([
        emsApi.tournaments.listAdmin(), emsApi.admin.stats(),
        emsApi.registrations.page(new URLSearchParams({ limit: '5' })),
        emsApi.registrations.page(new URLSearchParams({ limit: '5', status: 'pending' })),
      ])
      return { tournaments, dashboardStats, registrations: [...new Map([...recent.registrations, ...pending.registrations].map((row) => [row.id, row])).values()] }
    }
    if (path.startsWith('/admin/events')) {
      const eventId = /^\/admin\/events\/(\d+)(?:\/edit)?$/.exec(path)?.[1]
      const detail = Boolean(eventId && !path.endsWith('/edit'))
      const [tournaments, registrations, result] = await Promise.all([
        eventId ? emsApi.tournaments.getAdmin(eventId).then((event) => [event]) : path.endsWith('/new') ? Promise.resolve([]) : emsApi.tournaments.listAdmin(),
        detail ? emsApi.registrations.forTournament(eventId!) : Promise.resolve([]),
        detail ? emsApi.results.byTournament(eventId!).catch((cause: unknown) => {
          if (cause instanceof ApiError && cause.status === 404) return null
          throw cause
        }) : Promise.resolve(null),
      ])
      return { tournaments, registrations, results: result ? [result] : [] }
    }
    if (path === '/admin/payments') return { tournaments: await emsApi.tournaments.listAdmin() }
    return {}
  }
  if (path === '/') {
    const [tournaments, results, leaderboard] = await Promise.all([
      emsApi.tournaments.featured(), emsApi.results.summaries(3), emsApi.leaderboard.preview(),
    ])
    return { tournaments, results, leaderboard }
  }
  if (path === '/results') return { results: await emsApi.results.summaries() }
  if (path === '/rankings') return { leaderboard: await emsApi.leaderboard.list() }
  if (path.startsWith('/games/') || path === '/games' || path === '/tournaments') {
    const [tournaments, results, leaderboard] = await Promise.all([
      emsApi.tournaments.list(), emsApi.results.summaries(),
      path.startsWith('/games/') ? emsApi.leaderboard.list() : Promise.resolve([]),
    ])
    return { tournaments, results, leaderboard }
  }
  return {}
}

export function AppProvider({ children }: { children: ReactNode }) {
  const { pathname } = useLocation()
  const [loadedKey, setLoadedKey] = useState('')
  const [loadError, setLoadError] = useState({ key: '', message: '' })
  const [loadRevision, setLoadRevision] = useState(0)
  const [store, setStore] = useState<AppStore>(initialStore)
  const storeRef = useRef(store)
  const [isAdmin, setIsAdmin] = useState(false)
  const [emsRole, setEmsRole] = useState<'admin' | 'staff' | null>(null)
  const [authLoading, setAuthLoading] = useState(() => Boolean(window.sessionStorage.getItem(authTokenKey)))

  const commit = useCallback((next: AppStore) => {
    storeRef.current = next
    setStore(next)
  }, [])

  useEffect(() => {
    let active = true
    const token = window.sessionStorage.getItem(authTokenKey)
    if (token) {
      emsApi.auth.me().then(async ({ user }) => {
        if (!active) return
        setIsAdmin(true)
        setEmsRole(user.role === 'admin' ? 'admin' : 'staff')
      }).catch(() => {
        window.sessionStorage.removeItem(authTokenKey)
        setIsAdmin(false)
        setEmsRole(null)
      }).finally(() => { if (active) setAuthLoading(false) })
    } else {
      setAuthLoading(false)
    }
    return () => { active = false }
  }, [commit])

  const pageKey = `${pathname}:${isAdmin}:${authLoading}:${loadRevision}`
  useEffect(() => {
    if (authLoading) return
    let active = true
    setLoadError({ key: '', message: '' })
    loadPageData(pathname, isAdmin).then((data) => {
      if (active) { commit({ ...storeRef.current, ...data }); setLoadedKey(pageKey) }
    }).catch((cause: unknown) => {
      if (active) setLoadError({ key: pageKey, message: cause instanceof Error ? cause.message : 'Unable to load this page.' })
    })
    return () => { active = false }
  }, [pathname, isAdmin, authLoading, pageKey, loadRevision, commit])

  const toggleFavorite = useCallback(
    (id: string) => {
      const current = storeRef.current
      commit({
        ...current,
        favorites: current.favorites.includes(id)
          ? current.favorites.filter((item) => item !== id)
          : [...current.favorites, id],
      })
    },
    [commit],
  )

  const registerForTournament = useCallback(
    async (input: RegistrationInput): Promise<ActionResult> => {
      const current = storeRef.current
      const tournament = current.tournaments.find((item) => item.id === input.tournamentId)
      if (!tournament) return { ok: false, error: 'This event no longer exists.' }
      if (!isRegistrationOpen(tournament)) {
        return { ok: false, error: 'Registration is not open for this event.' }
      }
      const duplicate = current.registrations.some(
        (registration) =>
          registration.tournamentId === tournament.id &&
          registration.email.toLowerCase() === input.email.trim().toLowerCase() &&
          registration.registrationStatus !== 'cancelled',
      )
      if (duplicate) {
        return { ok: false, error: 'This email is already registered for the event.' }
      }
      try {
      const response = await emsApi.registrations.create(input)
      const registration = response.registration
      commit({ ...current, registrations: [registration, ...current.registrations] })
      return { ok: true, registration }
      } catch (error) {
        return { ok: false, error: error instanceof Error ? error.message : 'Unable to save registration.' }
      }
    },
    [commit],
  )

  const reloadAdmin = useCallback(async () => {
    const data = await loadPageData(pathname, true)
    commit({ ...storeRef.current, ...data })
  }, [commit, pathname])

  const saveResult = useCallback(async (value: Omit<TournamentResult, 'id'>, id?: string) => {
    if (id) await emsApi.results.update(id, value)
    else await emsApi.results.create(value)
    await reloadAdmin()
  }, [reloadAdmin])

  const addTournament = useCallback(async (tournament: Omit<Tournament, 'id' | 'createdAt'>, requestKey?: string): Promise<string> => {
    const { tournament: created } = await emsApi.tournaments.create(tournament, requestKey)
    // Creation has committed. A secondary catalog refresh must not invite another POST.
    commit({
      ...storeRef.current,
      tournaments: [...storeRef.current.tournaments.filter((event) => event.id !== created.id), created],
    })
    try {
      await reloadAdmin()
    } catch {
      console.warn('Event was created, but the admin catalog could not be refreshed.')
    }
    return created.id
  }, [commit, reloadAdmin])

  const updateTournament = useCallback(async (id: string, patch: Partial<Tournament>) => {
    const { tournament: saved } = await emsApi.tournaments.update(id, patch)
    if (patch.entryFeeOptions !== undefined && ((saved.entryFeeOptions ?? []).length !== patch.entryFeeOptions.length
      || patch.entryFeeOptions.some((option) => !saved.entryFeeOptions?.some((entry) => entry.id === option.id
        && entry.label === option.label.trim() && entry.amount === option.amount)))) {
      throw new Error('The server did not retain all entry fee options. Your edits are still here. Update the backend with the fee-options migration and save again.')
    }
    const cardPrizes = patch.prizes?.filter((prize) => prize.kind === 'cards') ?? []
    if (cardPrizes.some((prize) => !saved.prizes?.some((entry) => entry.kind === 'cards'
      && entry.label === prize.label && entry.reward === prize.reward))) {
      throw new Error('The server did not retain the card rewards. Keep this form open, restart the backend to load the card-prize update, then save again.')
    }
    commit({ ...storeRef.current, tournaments: storeRef.current.tournaments.map((event) => event.id === saved.id ? saved : event) })
  }, [commit])

  const setTournamentStatus = useCallback(async (id: string, status: TournamentStatus): Promise<ActionResult> => {
    try { await emsApi.tournaments.setStatus(id, status); await reloadAdmin(); return { ok: true } }
    catch (error) { return { ok: false, error: error instanceof Error ? error.message : 'Unable to update event.' } }
  }, [reloadAdmin])

  const unpublishTournament = useCallback(async (id: string): Promise<ActionResult> => setTournamentStatus(id, 'draft'), [setTournamentStatus])

  const deleteTournament = useCallback(async (id: string): Promise<ActionResult> => {
    try {
      await emsApi.tournaments.remove(id)
      commit({ ...storeRef.current, tournaments: storeRef.current.tournaments.filter((event) => event.id !== id), results: storeRef.current.results.filter((result) => result.tournamentId !== id) })
      return { ok: true }
    }
    catch (error) { return { ok: false, error: error instanceof Error ? error.message : 'Unable to delete event.' } }
  }, [reloadAdmin])

  const refreshEventPayments = useCallback(async (signal?: AbortSignal) => {
    const [registrations, tournaments] = await Promise.all([
      emsApi.registrations.listAdmin(), emsApi.tournaments.listAdmin(),
    ])
    if (!signal?.aborted) commit({ ...storeRef.current, registrations, tournaments })
  }, [commit])

  const acceptRegistrationReview = useCallback(async (registration: Registration): Promise<ActionResult> => {
    const current = storeRef.current
    commit({ ...current, registrations: current.registrations.some((item) => item.id === registration.id)
      ? current.registrations.map((item) => item.id === registration.id ? registration : item)
      : [registration, ...current.registrations] })
    // Seat changes affect event capacity. A failed follow-up read is not a failed save.
    try {
      const tournament = await emsApi.tournaments.getAdmin(registration.tournamentId)
      const tournaments = storeRef.current.tournaments.map((event) => event.id === tournament.id ? tournament : event)
      commit({ ...storeRef.current, tournaments })
      return { ok: true, registration }
    } catch {
      return { ok: true, registration, warning: 'Saved, but event details could not be refreshed. Refresh event payments to retry.' }
    }
  }, [commit])

  const reviewPayment = useCallback(async (registrationId: string, status: PaymentStatus, note: string): Promise<ActionResult> => {
    try {
      const { registration } = await emsApi.registrations.reviewPayment(registrationId, status, note)
      return await acceptRegistrationReview(registration)
    }
    catch (error) { return { ok: false, error: error instanceof Error ? error.message : 'Unable to review payment.' } }
  }, [acceptRegistrationReview])

  const setRegistrationStatus = useCallback(async (registrationId: string, status: RegistrationStatus): Promise<ActionResult> => {
    try {
      const { registration } = await emsApi.registrations.setStatus(registrationId, status)
      return await acceptRegistrationReview(registration)
    }
    catch (error) { return { ok: false, error: error instanceof Error ? error.message : 'Unable to update registration.' } }
  }, [acceptRegistrationReview])

  const addMerchandise = useCallback(async (item: Omit<Merchandise, 'id' | 'createdAt'>, requestKey?: string): Promise<string> => {
    const { product } = await emsApi.products.create(item, requestKey)
    commit({ ...storeRef.current, merchandise: [...storeRef.current.merchandise.filter((entry) => entry.id !== product.id), product] })
    return product.id
  }, [commit, reloadAdmin])

  const updateMerchandise = useCallback(async (id: string, patch: Partial<Merchandise>) => {
    await emsApi.products.update(id, patch)
  }, [reloadAdmin])

  const archiveMerchandise = useCallback(async (id: string) => {
    await emsApi.products.archive(id)
  }, [reloadAdmin])

  const addSingle = useCallback(async (item: Omit<Merchandise, 'id' | 'createdAt'>, requestKey?: string): Promise<string> => {
    const { single } = await emsApi.singles.create(item, requestKey)
    commit({ ...storeRef.current, singles: [...storeRef.current.singles.filter((entry) => entry.id !== single.id), single] })
    return single.id
  }, [commit, reloadAdmin])

  const updateSingle = useCallback(async (id: string, patch: Partial<Merchandise>) => {
    await emsApi.singles.update(id, patch)
  }, [reloadAdmin])

  const archiveSingle = useCallback(async (id: string) => {
    await emsApi.singles.archive(id)
  }, [reloadAdmin])
  const login = useCallback(async (email: string, password: string): Promise<boolean> => {
    try {
      const result = await emsApi.auth.login(email, password)
      window.sessionStorage.setItem(authTokenKey, result.token)
      setIsAdmin(true)
      setEmsRole(result.user.role === 'admin' ? 'admin' : 'staff')
      return true
    } catch (error) {
      window.sessionStorage.removeItem(authTokenKey)
      setIsAdmin(false)
      setEmsRole(null)
      throw error
    }
  }, [reloadAdmin])

  const logout = useCallback(() => {
    clearMerchandiseReportCache()
    setIsAdmin(false)
    setEmsRole(null)
    commit(initialStore())
    try {
      window.sessionStorage.removeItem(authTokenKey)
    } catch {
      // Nothing else to clear.
    }
  }, [])

  const value = useMemo<AppContextValue>(
    () => ({
      dashboardStats: store.dashboardStats,
      tournaments: store.tournaments,
      registrations: store.registrations,
      merchandise: store.merchandise,
      singles: store.singles,
      results: store.results,
      leaderboard: store.leaderboard,
      favorites: store.favorites,
      isAdmin,
      emsRole,
      authLoading,
      isFavorite: (id: string) => store.favorites.includes(id),
      toggleFavorite,
      registerForTournament,
      addTournament,
      updateTournament,
      setTournamentStatus,
      unpublishTournament,
      deleteTournament,
      reviewPayment,
      refreshEventPayments,
      setRegistrationStatus,
      addMerchandise,
      updateMerchandise,
      archiveMerchandise,
      addSingle,
      updateSingle,
      archiveSingle,
      saveResult,
      login,
      logout,
    }),
    [
      store,
      isAdmin,
      emsRole,
      authLoading,
      toggleFavorite,
      registerForTournament,
      addTournament,
      updateTournament,
      setTournamentStatus,
      unpublishTournament,
      deleteTournament,
      reviewPayment,
      refreshEventPayments,
      setRegistrationStatus,
      addMerchandise,
      updateMerchandise,
      archiveMerchandise,
      addSingle,
      updateSingle,
      archiveSingle,
      saveResult,
      login,
      logout,
    ],
  )

  return <AppContext.Provider value={value}>
    <PageDataContext.Provider value={{
      loading: authLoading || loadedKey !== pageKey,
      error: loadError.key === pageKey ? loadError.message : '',
      retry: () => setLoadRevision((value) => value + 1),
    }}>{children}</PageDataContext.Provider>
  </AppContext.Provider>
}

export function useApp(): AppContextValue {
  const context = useContext(AppContext)
  if (!context) throw new Error('useApp must be used inside AppProvider')
  return context
}

export function usePublicApp(): AppContextValue {
  const context = useApp()
  const tournaments = useScheduledTournaments(context.tournaments)
  return { ...context, tournaments }
}
