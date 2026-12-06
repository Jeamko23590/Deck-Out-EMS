import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { fetchCatalog } from '../lib/api'
import { productPhotos, productThumbnail } from '../lib/productPhotos'
import type { Merchandise } from '../types'
import { ArrowLink } from './ui/EmptyState'
import { SectionHeader } from './ui/SectionHeader'
import { LoadingState } from './ui/LoadingState'
import '../styles/featured-products.css'

type CatalogProduct = Merchandise & { catalogSection: 'merch' | 'singles' }

export function FeaturedProductsCarousel() {
  const [products, setProducts] = useState<CatalogProduct[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reducedMotion, setReducedMotion] = useState(false)
  const loadingRef = useRef(false)

  const refresh = useCallback(async () => {
    if (loadingRef.current) return
    loadingRef.current = true
    setLoading(true)
    setError('')
    try {
      const [merchandise, singles] = await Promise.all([
        fetchCatalog({ section: 'merch', featured: 'true', limit: 12 }),
        fetchCatalog({ section: 'singles', featured: 'true', limit: 12 }),
      ])
      setProducts([
        ...merchandise.items.map((item) => ({ ...item, catalogSection: 'merch' as const })),
        ...singles.items.map((item) => ({ ...item, catalogSection: 'singles' as const })),
      ].filter((item) => item.published && item.tags.includes('Featured')))
      setError('')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to load featured products.')
    } finally {
      setLoading(false)
      loadingRef.current = false
    }
  }, [])

  useEffect(() => {
    void refresh()
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') void refresh()
    }, 60_000)
    const onFocus = () => void refresh()
    window.addEventListener('focus', onFocus)
    return () => {
      window.clearInterval(interval)
      window.removeEventListener('focus', onFocus)
    }
  }, [refresh])

  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)')
    const updatePreference = () => setReducedMotion(preference.matches)
    updatePreference()
    preference.addEventListener('change', updatePreference)
    return () => preference.removeEventListener('change', updatePreference)
  }, [])

  if (!loading && !products.length && !error) return null

  const durationSeconds = Math.max(18, products.length * 6)

  const renderProducts = (duplicate = false) => products.map((item) => {
    const section = item.catalogSection
    const detailUrl = `/merchandise?section=${section}&product=${encodeURIComponent(item.id)}`
    const image = productPhotos(item)[0]
    const visibleTags = item.tags.filter((tag) => tag !== 'Featured')
    return (
      <Link
        className="featured-product"
        key={`${duplicate ? 'copy-' : ''}${section}-${item.id}`}
        to={detailUrl}
        aria-label={`View ${item.name} in the shop`}
        tabIndex={duplicate ? -1 : undefined}
        aria-hidden={duplicate || undefined}
      >
        {image ? <img src={productThumbnail(image)} onError={(event) => { if (!event.currentTarget.dataset.fallback) { event.currentTarget.dataset.fallback = 'true'; event.currentTarget.src = image } }} alt={item.name} loading="lazy" /> : <span className="featured-product__placeholder" aria-hidden="true">DO</span>}
        {visibleTags.length > 0 && (
          <span className="featured-product__tags" aria-label="Product tags">
            {visibleTags.map((tag) => <span key={tag}>{tag}</span>)}
          </span>
        )}
      </Link>
    )
  })

  return (
    <section
      className={`section featured-products${reducedMotion ? ' featured-products--reduced-motion' : ''}`}
      aria-label="Featured merchandise"
    >
      <div className="container">
        <div className="featured-products__heading">
          <SectionHeader
            kicker="From the shop"
            title="Featured merch"
            action={<ArrowLink to="/merchandise" label="Shop all products" />}
          />
        </div>
        {loading && !products.length ? (
          <LoadingState label="Loading featured products..." />
        ) : error && !products.length ? (
          <div className="featured-products__message" role="status">
            <span>{error}</span>
            <button type="button" onClick={() => void refresh()}>Try again</button>
          </div>
        ) : products.length ? (
          <div className="featured-products__viewport" aria-label="Featured products moving carousel">
            <div
              className="featured-products__slides"
              style={{ '--featured-duration': `${durationSeconds}s` } as CSSProperties}
            >
              <div className="featured-products__group">{renderProducts()}</div>
              <div className="featured-products__group featured-products__group--duplicate" aria-hidden="true" inert>{renderProducts(true)}</div>
            </div>
          </div>
        ) : (
          <p className="featured-products__message" role="status">No featured products right now.</p>
        )}
      </div>
    </section>
  )
}
