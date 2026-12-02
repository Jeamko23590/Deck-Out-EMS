import { Link } from 'react-router-dom'
import { GameCategoryCard } from '../components/GameCategoryCard'
import { games } from '../data/games'
import { isPublicTournament } from '../lib/events'
import { usePublicApp as useApp } from '../context/AppContext'
import { usePageTitle } from '../hooks/usePageTitle'

export function GamesPage() {
  const title = 'All Games'
  const listedGames = games
  usePageTitle(title)
  const { tournaments } = useApp()
  const publicEvents = tournaments.filter((event) => isPublicTournament(event) && listedGames.some((game) => game.slug === event.game))
  const liveCount = publicEvents.filter((tournament) => tournament.status === 'live').length

  return (
    <>
      <section className="page-hero">
        <div className="container">
          <nav className="breadcrumb" aria-label="Breadcrumb">
            <Link to="/">Home</Link>
            <span aria-hidden="true">/</span>
            <span>{title}</span>
          </nav>
          <div className="page-hero__grid">
            <div>
              <p className="eyebrow">
                <span className="eyebrow__bar" aria-hidden="true" />
                Find your game community
              </p>
              <h1 className="page-hero__title">
                Every arena.
                <br />
                <span className="text-dim">One community.</span>
              </h1>
              <p className="page-hero__lede">
                Find your next match, adventure or game night. Choose a game below to browse
                its events and register for a seat at Decked Out Cafe.
              </p>
            </div>
            <div className="page-hero__aside">
              <div className="page-hero__stat">
                <span>Games</span>
                <strong>{String(listedGames.length).padStart(2, '0')}</strong>
              </div>
              <div className="page-hero__stat">
                <span>Events listed</span>
                <strong>{String(publicEvents.length).padStart(2, '0')}</strong>
              </div>
              <div className="page-hero__stat page-hero__stat--accent">
                <span>Happening now</span>
                <strong>{String(liveCount).padStart(2, '0')}</strong>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="category-grid category-grid--detailed">
            {listedGames.map((game, index) => (
              <GameCategoryCard key={game.slug} game={game} index={index} detailed />
            ))}
          </div>
          <p className="page-note">
            Game listings describe the communities supported at Decked Out Cafe. No publisher affiliation is implied.
          </p>
        </div>
      </section>
    </>
  )
}
