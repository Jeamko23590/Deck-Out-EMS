import { useEffect, useId, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { moreGames } from '../data/games'
import '../styles/more-games-nav.css'

export function MoreGamesNav({ mobile = false, onNavigate }: { mobile?: boolean; onNavigate?: () => void }) {
  const [open, setOpen] = useState(false)
  const location = useLocation()
  const panelId = useId()
  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)

  useEffect(() => { setOpen(false) }, [location.pathname, location.hash])
  useEffect(() => {
    if (!open) return
    const closeOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false)
    }
    document.addEventListener('pointerdown', closeOutside)
    return () => document.removeEventListener('pointerdown', closeOutside)
  }, [open])

  const close = () => { setOpen(false); onNavigate?.() }
  return (
    <div ref={root} className={`more-games-nav ${mobile ? 'more-games-nav--mobile' : ''}`}
      onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false) }}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && open) {
          event.stopPropagation()
          setOpen(false)
          trigger.current?.focus()
        }
      }}>
      <button ref={trigger} type="button" aria-expanded={open} aria-controls={panelId}
        className={`${mobile ? 'mobile-nav__link' : 'nav__link'} more-games-nav__trigger ${location.pathname === '/more-games' ? 'is-active' : ''}`}
        onClick={() => setOpen(!open)}>
        More Games <span className={open ? 'is-open' : ''} aria-hidden="true">⌄</span>
      </button>
      <div id={panelId} className="more-games-nav__panel" hidden={!open}>
        <Link to="/more-games" onClick={close}>Explore all More Games</Link>
        {moreGames.map((game) => <Link key={game.slug} to={`/more-games#${game.slug}`} onClick={close}
          aria-current={location.pathname === '/more-games' && location.hash === `#${game.slug}` ? 'location' : undefined}>
          {game.shortName}
        </Link>)}
      </div>
    </div>
  )
}
