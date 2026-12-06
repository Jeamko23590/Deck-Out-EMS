import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { LandingHero } from '../components/LandingHero'
import { FeaturedProductsCarousel } from '../components/FeaturedProductsCarousel'
import { GameCategorySection } from '../components/GameCategorySection'
import { TournamentCollection } from '../components/TournamentCollection'
import { ResultsGrid } from '../components/ResultsGrid'
import { SectionHeader } from '../components/ui/SectionHeader'
import { ArrowLink } from '../components/ui/EmptyState'
import { gameBySlug } from '../data/games'
import { sortTournaments } from '../lib/format'
import { isPublicTournament } from '../lib/events'
import { emsApi } from '../lib/api'
import { useApp } from '../context/AppContext'
import { usePageTitle } from '../hooks/usePageTitle'
import { useScheduledTournaments } from '../hooks/useScheduledTournaments'
import type { PublicTournamentStatus, Tournament } from '../types'
import '../styles/featured-events.css'

const tabs: Array<{ value: 'all' | PublicTournamentStatus; label: string }> = [
  { value: 'all', label: 'All featured' },
  { value: 'live', label: 'Live now' },
  { value: 'upcoming', label: 'Upcoming' },
  { value: 'ended', label: 'Recently ended' },
]

export function HomePage() {
  usePageTitle()
  const [tab, setTab] = useState<'all' | PublicTournamentStatus>('all')
  const { tournaments, results, leaderboard } = useApp()
  const [homeEvents, setHomeEvents] = useState<Tournament[]>(tournaments)
  const scheduledEvents = useScheduledTournaments(homeEvents)
  const [eventsLoading, setEventsLoading] = useState(true)
  const [eventsError, setEventsError] = useState('')
  const [refreshVersion, setRefreshVersion] = useState(0)

  useEffect(() => {
    let active = true
    let refreshing = false
    setHomeEvents(tournaments)
    setEventsLoading(true)
    const refresh = async () => {
      if (refreshing) return
      refreshing = true
      try {
        const events = await emsApi.tournaments.featured()
        if (active) { setHomeEvents(events); setEventsError('') }
      } catch (cause) {
        if (active) setEventsError(cause instanceof Error ? cause.message : 'Unable to load featured events.')
      } finally {
        refreshing = false
        if (active) setEventsLoading(false)
      }
    }
    const refreshVisible = () => { if (document.visibilityState === 'visible') void refresh() }
    void refresh()
    const interval = window.setInterval(refreshVisible, 60_000)
    window.addEventListener('focus', refreshVisible)
    document.addEventListener('visibilitychange', refreshVisible)
    return () => {
      active = false
      window.clearInterval(interval)
      window.removeEventListener('focus', refreshVisible)
      document.removeEventListener('visibilitychange', refreshVisible)
    }
  }, [tournaments, refreshVersion])

  const allFeatured = useMemo(() => sortTournaments(scheduledEvents.filter(
      (event) =>
        isPublicTournament(event) && event.featured && event.status !== 'cancelled',
    )), [scheduledEvents])
  const featured = tab === 'all' ? allFeatured : allFeatured.filter((event) => event.status === tab)

  const topPlayers = leaderboard.slice(0, 6)

  return (
    <>
      <LandingHero />
      <FeaturedProductsCarousel />
      <section className={`section featured-events${featured.length === 1 ? ' featured-events--single' : ''}`} aria-label="Featured tournaments">
        <div className="container">
          <SectionHeader
            kicker="Your next game night"
            title="Featured tournaments"
            description="Find your next event. Bring your deck, meet the community, and take your seat."
            action={<ArrowLink to="/tournaments" label="View all events" />}
          />
          <div className="featured-events__filters" role="group" aria-label="Filter featured events by status">
            {tabs.map((item) => (
              <button
                key={item.value}
                type="button"
                aria-pressed={tab === item.value}
                className={tab === item.value ? 'is-active' : ''}
                onClick={() => setTab(item.value)}
              >
                {item.label}
                <span>{item.value === 'all' ? allFeatured.length : allFeatured.filter((event) => event.status === item.value).length}</span>
              </button>
            ))}
          </div>
          {eventsError && <div className="featured-events__notice" role="alert">
            <p>{eventsError}</p>
            <button type="button" className="btn btn--ghost btn--small" onClick={() => setRefreshVersion((value) => value + 1)}>Retry featured events</button>
          </div>}
          {eventsLoading && !featured.length ? <p className="featured-events__notice" role="status">Loading featured events…</p> : (!eventsError || featured.length > 0) && <TournamentCollection
            items={featured}
            showArtwork
            emptyTitle="Nothing in this window"
            emptyMessage="No featured events match this status right now. Try another tab or browse the full calendar."
            onReset={tab !== 'all' ? () => setTab('all') : undefined}
          />}
        </div>
      </section>

      <GameCategorySection />

      <section className="section section--alt">
        <div className="container">
          <SectionHeader
            kicker="Final standings"
            title="Latest results"
            description="Recent championship nights, champions and final tables."
            action={<ArrowLink to="/results" label="All results" />}
          />
          <ResultsGrid items={results.slice(0, 3)} />
        </div>
      </section>

      <section className="section">
        <div className="container">
          <SectionHeader
            kicker="Season standings"
            title="Top players"
            description="The top point earners across the 2026 season. Filter the full leaderboard by game and metric."
            action={<ArrowLink to="/rankings" label="Full rankings" />}
          />

          <div className="rank-preview">
            {topPlayers.map((entry, index) => {
              const game = gameBySlug(entry.game)
              if (!game) return null
              return (
                <Link to="/rankings" className={`rank-preview__row game--${entry.game}`} key={entry.id}>
                  <span className="rank-preview__pos">{String(index + 1).padStart(2, '0')}</span>
                  <span className="rank-preview__player">
                    <strong>{entry.player}</strong>
                    <em>{entry.team}</em>
                  </span>
                  <span className="rank-preview__game">
                    <span className="rank-preview__swatch" aria-hidden="true" />
                    {game.shortName}
                  </span>
                  <span className="rank-preview__wins">{entry.wins} W</span>
                  <span className="rank-preview__points">
                    {entry.points}
                    <em>PTS</em>
                  </span>
                  <span className="rank-preview__arrow" aria-hidden="true">
                    →
                  </span>
                </Link>
              )
            })}
          </div>
        </div>
      </section>

      <section className="cta-band">
        <div className="container cta-band__inner">
          <div>
            <p className="eyebrow">
              <span className="eyebrow__bar" aria-hidden="true" />
              Join an event
            </p>
            <h2>
              Your next match
              <br />
              is already waiting.
            </h2>
          </div>
          <div className="cta-band__actions">
            <Link to="/tournaments?status=upcoming" className="btn btn--primary">
              Find an upcoming event
              <span className="btn__arrow" aria-hidden="true">→</span>
            </Link>
            <Link to="/games" className="btn btn--ghost">
              Explore the games
            </Link>
          </div>
        </div>
      </section>
    </>
  )
}
