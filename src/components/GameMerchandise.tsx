import { Link } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { fetchCatalog } from '../lib/api'
import { formatCurrency } from '../lib/format'
import { merchandiseGameNames } from '../lib/gameMerchandise'
import { productPhotos, productThumbnail } from '../lib/productPhotos'
import type { Game, Merchandise } from '../types'
import { ArrowLink, EmptyState } from './ui/EmptyState'
import { SectionHeader } from './ui/SectionHeader'
import '../styles/game-merchandise.css'

export function GameMerchandise({ game }: { game: Game }) {
  const [items, setItems] = useState<Array<Merchandise & { catalogSection: 'merch' | 'singles' }>>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [revision, setRevision] = useState(0)
  const gameNames = merchandiseGameNames(game).join(',')
  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError('')
    setItems([])
    Promise.all([
      fetchCatalog({ section: 'merch', gameNames, limit: 12 }, controller.signal),
      fetchCatalog({ section: 'singles', gameNames, limit: 12 }, controller.signal),
    ]).then(([merchandise, singles]) => {
      if (!controller.signal.aborted) setItems([
        ...merchandise.items.map((item) => ({ ...item, catalogSection: 'merch' as const })),
        ...singles.items.map((item) => ({ ...item, catalogSection: 'singles' as const })),
      ])
    }).catch((cause: unknown) => {
      if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : 'Unable to load merchandise.')
    }).finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [gameNames, revision])

  return (
    <section className={`game-merchandise game--${game.slug}`} aria-label={`${game.shortName} merchandise`}>
      <SectionHeader
        kicker="From the shop"
        title={`${game.shortName} merch`}
        description={`Browse merchandise and singles for ${game.shortName} and order for cafe pickup.`}
        action={<ArrowLink to="/merchandise" label="Shop all merchandise" />}
      />
      {loading && <p role="status">Loading merchandise...</p>}
      {error && <p role="alert">{error} <button type="button" onClick={() => setRevision((value) => value + 1)}>Retry</button></p>}
      {items.length ? (
        <div className="merch-grid">
          {items.map((item) => {
            const isSingle = item.catalogSection === 'singles'
            const detailUrl = `/merchandise?section=${item.catalogSection}&product=${encodeURIComponent(item.id)}`
            const image = productPhotos(item)[0]
            return (
              <article className={`merch-card${isSingle ? ' merch-card--single' : ''}`} key={`${item.catalogSection}-${item.id}`}>
                <Link className="merch-card__image-wrap" to={detailUrl} aria-label={`View ${item.name} in the shop`}>
                  {image ? <img src={productThumbnail(image)} onError={(event) => { if (!event.currentTarget.dataset.fallback) { event.currentTarget.dataset.fallback = 'true'; event.currentTarget.src = image } }} alt={item.name} loading="lazy" /> : <span className="merch-card__placeholder" aria-hidden="true">DO</span>}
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
      ) : !loading && !error ? (
        <EmptyState title={`No ${game.shortName} merch yet`}>
          Check back soon for merchandise and singles for this game.
        </EmptyState>
      ) : null}
    </section>
  )
}
