import { useEffect } from 'react'
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom'
import { Header } from './components/Header'
import { Footer } from './components/Footer'
import { AppProvider, PageDataBoundary } from './context/AppContext'
import { HomePage } from './pages/HomePage'
import { GamesPage } from './pages/GamesPage'
import { MoreGamesPage } from './pages/MoreGamesPage'
import { GameCategoryPage } from './pages/GameCategoryPage'
import { TournamentsPage } from './pages/TournamentsPage'
import { RankingsPage } from './pages/RankingsPage'
import { ResultsPage } from './pages/ResultsPage'
import { MerchandisePage } from './pages/MerchandisePage'
import { NotFoundPage } from './pages/NotFoundPage'
import { AdminLayout } from './pages/admin/AdminLayout'
import { AdminLoginPage } from './pages/admin/AdminLoginPage'
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage'
import { AdminEventsPage } from './pages/admin/AdminEventsPage'
import { AdminEventEditorPage } from './pages/admin/AdminEventEditorPage'
import { AdminEventDetailPage } from './pages/admin/AdminEventDetailPage'
import { AdminPaymentsPage } from './pages/admin/AdminPaymentsPage'
import { AdminOrdersPage } from './pages/admin/AdminOrdersPage'
import { AdminMerchandisePage } from './pages/admin/AdminMerchandisePage'
import { AdminReportsPage } from './pages/admin/AdminReportsPage'
import { AdminUsersPage } from './pages/admin/AdminUsersPage'

function ScrollToTop() {
  const { pathname, hash } = useLocation()
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const target = hash ? document.getElementById(hash.slice(1)) : null
      if (target) target.scrollIntoView({ behavior: 'instant', block: 'start' })
      else window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
    })
    return () => cancelAnimationFrame(frame)
  }, [pathname, hash])
  return null
}

function AppShell() {
  const { pathname } = useLocation()
  const isAdmin = pathname.startsWith('/admin')

  return (
    <>
      <ScrollToTop />
      {!isAdmin && (
        <>
          <a href="#main" className="skip-link">
            Skip to content
          </a>
          <Header />
        </>
      )}

      {isAdmin ? (
        <PageDataBoundary>
        <Routes>
          <Route path="/admin/login" element={<AdminLoginPage />} />
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<AdminDashboardPage />} />
            <Route path="events" element={<AdminEventsPage />} />
            <Route path="events/new" element={<AdminEventEditorPage />} />
            <Route path="events/:id" element={<AdminEventDetailPage />} />
            <Route path="events/:id/edit" element={<AdminEventEditorPage />} />
            <Route path="payments" element={<AdminPaymentsPage />} />
            <Route path="orders" element={<AdminOrdersPage />} />
            <Route path="merchandise" element={<AdminMerchandisePage />} />
            <Route path="reports" element={<AdminReportsPage />} />
            <Route path="users" element={<AdminUsersPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
        </PageDataBoundary>
      ) : (
        <>
          <main id="main">
            <PageDataBoundary>
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/games" element={<GamesPage />} />
              <Route path="/more-games" element={<MoreGamesPage />} />
              <Route path="/games/:slug" element={<GameCategoryPage />} />
              <Route path="/tournaments" element={<TournamentsPage />} />
              <Route path="/rankings" element={<RankingsPage />} />
              <Route path="/results" element={<ResultsPage />} />
              <Route path="/merchandise" element={<MerchandisePage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
            </PageDataBoundary>
          </main>
          <Footer />
        </>
      )}
    </>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <AppProvider>
        <AppShell />
      </AppProvider>
    </BrowserRouter>
  )
}
