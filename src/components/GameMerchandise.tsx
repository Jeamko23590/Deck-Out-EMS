import { Link } from 'react-router-dom'
import { useApp } from '../context/AppContext'
import { formatCurrency } from '../lib/format'
import { merchandiseMatchesGame } from '../lib/gameMerchandise'
import { productPhotos } from '../lib/productPhotos'
import type { Game } from '../types'
import { ArrowLink, EmptyState } from './ui/EmptyState'
import { SectionHeader } from './ui/SectionHeader'
import '../styles/game-merchandise.css'

export function GameMerchandise({ game }: { game: Game }) {
  const { merchandise, singles } = useApp()
  const items = [
    ...merchandise.map((item) => ({ ...item, catalogSection: 'merch' as const })),
    ...singles.map((item) => ({ ...item, catalogSection: 'singles' as const })),
  ].filter((item) => item.published && merchandiseMatchesGame(item, game))

  return (
    <section className={`game-merchandise game--${game.slug}`} aria-label={`${game.shortName} merchandise`}>
      <SectionHeader
        kicker="From the shop"
        title={`${game.shortName} merch`}
        description={`Browse merchandise and singles for ${game.shortName} and order for cafe pickup.`}
        action={<ArrowLink to="/merchandise" label="Shop all merchandise" />}
      />
      {items.length ? (
        <div className="merch-grid">
          {items.map((item) => {
            const isSingle = item.catalogSection === 'singles'
            const detailUrl = `/merchandise?section=${item.catalogSection}&product=${encodeURIComponent(item.id)}`
            const image = productPhotos(item)[0]
            return (
              <article className={`merch-card${isSingle ? ' merch-card--single' : ''}`} key={`${item.catalogSection}-${item.id}`}>
                <Link className="merch-card__image-wrap" to={detailUrl} aria-label={`View ${item.name} in the shop`}>
                  {image ? <img src={image} alt={item.name} loading="lazy" /> : <span className="merch-card__placeholder" aria-hidden="true">DO</span>}
                  <span className="merch-card__category">{isSingle ? `Single · ${item.game || item.category}` : item.category}</span>
                </Link>
                <div className="merch-card__body">
                  <div className="merch-card__heading">
                    <h3><Link to={detailUrl}>{item.name}</Link></h3>
                    <strong>{formatCurrency(item.price)}</strong>
                  </div>
                  <p>{item.description}</p>
                  <div className="merch-card__foot">
                    <span className={item.stock <= 0 ? 'is-sold-out' : undefined}>
                      {item.stock <= 0 ? 'Sold out' : `${item.stock} available`}
                    </span>
                    <Link to={detailUrl} aria-label={`View details for ${item.name}`}>View product</Link>
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      ) : (
        <EmptyState title={`No ${game.shortName} merch yet`}>
          Check back soon for merchandise and singles for this game.
        </EmptyState>
      )}
    </section>
  )
}
