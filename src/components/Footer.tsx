import { Link } from 'react-router-dom'
import { games } from '../data/games'
import { BrandLogo } from './BrandLogo'

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-grid">
          <div className="footer-brand">
            <Link to="/" className="brand" aria-label="Decked Out Cafe home">
              <BrandLogo footer />
            </Link>
            <p>
              A neighborhood gaming cafe and tournament club for players who take every turn
              seriously. Good tables, better coffee, and a front-row seat to the local meta.
            </p>
            <span className="footer-badge">Events · Community · TCG</span>
          </div>

          <nav className="footer-col" aria-label="Explore">
            <h3>Explore</h3>
            <Link to="/">Home</Link>
            <Link to="/games">All Games</Link>
            <Link to="/tournaments">Tournaments</Link>
            <Link to="/rankings">Rankings</Link>
            <Link to="/results">Results</Link>
            <Link to="/merchandise">Merch</Link>
            <Link to="/admin/login">Staff access</Link>
          </nav>

          <nav className="footer-col" aria-label="Game categories">
            <h3>Circuits</h3>
            {games.map((game) => (
              <Link key={game.slug} to={`/games/${game.slug}`}>
                {game.shortName}
              </Link>
            ))}
          </nav>

          <div className="footer-col footer-col--community">
            <h3>Community</h3>
            <a href="https://www.facebook.com/deckedoutcafe/" target="_blank" rel="noopener noreferrer">
              Facebook
            </a>
            <a href="https://www.instagram.com/deckedoutcafe" target="_blank" rel="noopener noreferrer">
              Instagram
            </a>
            <a href="https://discord.gg/Wjs4xemHj" target="_blank" rel="noopener noreferrer">
              Discord
            </a>
          </div>
        </div>

        <div className="footer-bottom">
          <p>© 2026 DECKED OUT CAFE. All rights reserved.</p>
          <p>
            Not affiliated with or endorsed by any game publisher. All game names and trademarks
            belong to their respective owners.
          </p>
        </div>
      </div>
    </footer>
  )
}

