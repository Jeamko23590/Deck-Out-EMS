import { useEffect, useRef, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { moreGames } from '../data/games'
import { usePageTitle } from '../hooks/usePageTitle'
import '../styles/more-games.css'

const pictures: Record<string, { file: string; alt: string; credit: string }> = {
  'marvel-rush': { file: 'marvel-rush.webp', alt: 'Marvel Hero Rush promotional artwork', credit: 'Marvel Hero Rush' },
  'gundam-assemble': { file: 'gundam-assemble.jpg', alt: 'Gundam Assemble promotional artwork featuring the miniature tabletop game', credit: 'Bandai' },
  'pokemon-champions': { file: 'pokemon-champions.jpg', alt: 'Pokemon Champions promotional artwork', credit: 'The Pokemon Company' },
  'dungeons-and-dragons': { file: 'dungeons-and-dragons.jpeg', alt: 'Fantasy adventure artwork for Dungeons and Dragons', credit: 'D&D Beyond / Wizards of the Coast' },
  'naruto-tcg': { file: 'naruto-tcg.jpg', alt: 'Naruto Card Game promotional artwork', credit: 'Bandai' },
  'board-games': { file: 'board-games.jpg', alt: 'Board game pieces arranged for tabletop play', credit: 'Unsplash' },
}

export function MoreGamesPage() {
  usePageTitle('More Games')
  const profilesRef = useRef<HTMLElement>(null)

  useEffect(() => {
    const book = profilesRef.current
    if (!book) return
    const pages = Array.from(book.querySelectorAll<HTMLElement>('.game-biography'))
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    let frame = 0
    let step = 1
    let headerHeight = 0
    const paint = () => {
      frame = 0
      if (motion.matches) return
      const offset = Math.max(0, headerHeight - book.getBoundingClientRect().top)
      const position = Math.min(pages.length - 1, offset / step)
      const base = Math.floor(position)
      // A bottom-to-top mask reveals the next stationary scene, matching the
      // counter-translated panels in the reference without moving typography.
      const progress = position - base
      const active = Math.min(pages.length - 1, base + (progress > 0.5 ? 1 : 0))
      pages.forEach((page, index) => {
        const reveal = index === 0 ? 1 : Math.min(1, Math.max(0, position - index + 1))
        const zoom = Math.min(1, Math.max(0, (position - index + 1) / 2))
        page.style.setProperty('--scene-inset', `${(1 - reveal) * 100}%`)
        page.style.setProperty('--scene-zoom', String(1 + zoom * 0.1))
        page.style.setProperty('--scene-progress', String(index === base ? progress : 0))
        page.style.visibility = index < base || index > base + 1 ? 'hidden' : 'visible'
        page.inert = index !== active
        page.setAttribute('aria-hidden', String(index !== active))
      })
    }
    const schedule = () => { if (!frame) frame = requestAnimationFrame(paint) }
    const measure = () => {
      headerHeight = document.querySelector('.site-header')?.getBoundingClientRect().height ?? 0
      const contentHeight = Math.max(...pages.map((page) => {
        const inner = page.querySelector<HTMLElement>('.game-biography__inner')
        return (inner?.scrollHeight ?? 0) + 64
      }))
      const height = Math.max(window.innerHeight - headerHeight, contentHeight)
      step = height
      book.style.setProperty('--book-top', `${headerHeight}px`)
      book.style.setProperty('--book-height', `${height}px`)
      book.style.setProperty('--book-step', `${step}px`)
      book.style.setProperty('--book-length', `${(pages.length - 1) * step + height}px`)
      schedule()
    }
    const configure = () => {
      book.classList.toggle('is-book', !motion.matches)
      book.querySelectorAll<HTMLElement>('.game-book-anchor').forEach((anchor, index) => {
        anchor.id = motion.matches ? '' : moreGames[index].slug
        pages[index].id = motion.matches ? moreGames[index].slug : ''
      })
      if (motion.matches) {
        pages.forEach((page) => {
          page.inert = false
          page.removeAttribute('aria-hidden')
          page.style.removeProperty('visibility')
        })
      } else measure()
    }
    const onScroll = () => { if (!motion.matches) schedule() }
    const onResize = () => { if (!motion.matches) measure() }
    configure()
    const resizeObserver = new ResizeObserver(onResize)
    pages.forEach((page) => {
      const inner = page.querySelector('.game-biography__inner')
      if (inner) resizeObserver.observe(inner)
    })
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onResize)
    motion.addEventListener('change', configure)
    return () => {
      cancelAnimationFrame(frame)
      resizeObserver.disconnect()
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onResize)
      motion.removeEventListener('change', configure)
      book.classList.remove('is-book')
      pages.forEach((page) => {
        page.inert = false
        page.removeAttribute('aria-hidden')
        page.style.removeProperty('visibility')
      })
    }
  }, [])

  return (
    <>
      <section className="page-hero">
        <div className="container">
          <nav className="breadcrumb" aria-label="Breadcrumb">
            <Link to="/">Home</Link><span aria-hidden="true">/</span><span>More games</span>
          </nav>
          <p className="eyebrow">Discover something new</p>
          <h1 className="page-hero__title">More games.<br /><span className="text-dim">More stories.</span></h1>
          <p className="page-hero__lede">Get to know the worlds behind the games. Explore trading cards, miniature battles, shared adventures and the simple joy of gathering around a table.</p>
        </div>
      </section>
      <section ref={profilesRef} className="section more-games-profiles" aria-label="Game profiles">
        {moreGames.map((game, index) => <span key={game.slug} id={game.slug} className="game-book-anchor" style={{ '--page-index': index } as CSSProperties} aria-hidden="true" />)}
        <div className="more-games-grid">
          {moreGames.map((game, index) => (
            <section key={game.slug} aria-labelledby={`${game.slug}-title`} className="game-biography"
              style={{ '--bio-accent': game.accent, '--bio-soft': game.accentSoft, '--page-layer': index + 1 } as CSSProperties}>
              <img className="game-biography__background" src={`${import.meta.env.BASE_URL}images/more-games/${pictures[game.slug].file}`} alt="" aria-hidden="true" loading="lazy" decoding="async" />
              <div className="container game-biography__inner">
              <figure className="game-biography__visual">
                <img src={`${import.meta.env.BASE_URL}images/more-games/${pictures[game.slug].file}`} alt={pictures[game.slug].alt} loading="lazy" decoding="async" />
                <figcaption>Image: {pictures[game.slug].credit}</figcaption>
              </figure>
              <div className="game-biography__copy">
              <div className="game-biography__intro">
                <span className="game-biography__number" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
                <p className="eyebrow">{game.tagline}</p>
                <h2 id={`${game.slug}-title`}>{game.shortName}</h2>
              </div>
              <p className="game-biography__description">{game.description}</p>
              {game.source && <a className="game-biography__source" href={game.source} target="_blank" rel="noopener noreferrer">Explore the official site <span aria-hidden="true">↗</span><span className="sr-only"> for {game.shortName} (opens in a new tab)</span></a>}
              <nav className="game-book-controls" aria-label={`${game.shortName} page navigation`}>
                {index > 0 && <Link to={`/more-games#${moreGames[index - 1].slug}`}>? Previous</Link>}
                <span>{index + 1} / {moreGames.length}</span>
                {index < moreGames.length - 1 && <Link to={`/more-games#${moreGames[index + 1].slug}`}>Next game ?</Link>}
              </nav>
              </div>
              </div>
            </section>
          ))}
        </div>
      </section>
    </>
  )
}
