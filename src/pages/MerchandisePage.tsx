import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useApp } from '../context/AppContext'
import { usePageTitle } from '../hooks/usePageTitle'
import { formatCurrency } from '../lib/format'
import { Modal } from '../components/ui/Modal'
import { ProductGallery } from '../components/ProductGallery'
import { productPhotos } from '../lib/productPhotos'
import '../styles/product-gallery.css'
import '../styles/merchandise.css'
import { ShopCheckout } from '../components/ShopCheckout'
import { orderItemKey, orderTotal, type OrderItem, type OrderReceipt } from '../lib/shopOrders'
import type { Merchandise } from '../types'

type ShopSort = 'date-asc' | 'date-desc' | 'name-asc' | 'name-desc'

const sortOptions: Array<{ value: ShopSort; label: string }> = [
  { value: 'date-asc', label: 'Date added: oldest first' },
  { value: 'date-desc', label: 'Date added: newest first' },
  { value: 'name-asc', label: 'Alphabetical: A–Z' },
  { value: 'name-desc', label: 'Alphabetical: Z–A' },
]

export function MerchandisePage() {
  usePageTitle('Merchandise')
  const [searchParams, setSearchParams] = useSearchParams()
  const { merchandise, singles } = useApp()
  const [selectedProduct, setSelectedProduct] = useState<Merchandise | null>(null)
  const [section, setSection] = useState<'merch' | 'singles'>(() => searchParams.get('section') === 'singles' ? 'singles' : 'merch')
  const [category, setCategory] = useState('All items')
  const [query, setQuery] = useState('')
  const [cart, setCart] = useState<OrderItem[]>([])
  const [checkoutOpen, setCheckoutOpen] = useState(false)
  const [checkoutBusy, setCheckoutBusy] = useState(false)
  const [receipt, setReceipt] = useState<OrderReceipt | null>(null)
  const [cartMessage, setCartMessage] = useState('')
  const addToCart = (item: Merchandise) => {
    const key = `${section}:${item.id}`
    const current = cart.find((entry) => orderItemKey(entry) === key)
    if ((current?.quantity ?? 0) >= Math.min(99, item.stock)) {
      setCartMessage(`You have added all available stock of ${item.name}.`)
      return
    }
    if (!current && cart.length >= 50) {
      setCartMessage('An order can contain up to 50 different items.')
      return
    }
    setCart((entries) => current
      ? entries.map((entry) => orderItemKey(entry) === key ? { ...entry, quantity: entry.quantity + 1 } : entry)
      : [...entries, { kind: section, id: item.id, name: item.name, quantity: 1, unitPrice: item.price }])
    setCartMessage(`${item.name} added to your cart.`)
  }
  const [sort, setSort] = useState<ShopSort>('date-desc')
  const publishedMerchandise = merchandise.filter((item) => item.published)
  const publishedSingles = singles.filter((item) => item.published)
  useEffect(() => {
    const requestedSection = searchParams.get('section') === 'singles' ? 'singles' : 'merch'
    const productId = searchParams.get('product')
    setSection(requestedSection)
    if (!productId) return
    const catalog = requestedSection === 'singles' ? publishedSingles : publishedMerchandise
    const requestedProduct = catalog.find((item) => item.id === productId)
    if (requestedProduct) setSelectedProduct(requestedProduct)
  }, [searchParams, merchandise, singles])

  const closeProductDetails = () => {
    setSelectedProduct(null)
    if (!searchParams.has('product')) return
    const nextParams = new URLSearchParams(searchParams)
    nextParams.delete('product')
    setSearchParams(nextParams, { replace: true })
  }
  const published = section === 'singles' ? publishedSingles : publishedMerchandise
  const sectionItems = published
  const categories = ['All items', ...new Set(sectionItems.map((item) => section === 'singles' ? item.game : item.category).filter((value): value is string => Boolean(value)))]
  const items = useMemo(() => sectionItems.filter((item) => {
    const itemFilter = section === 'singles' ? item.game : item.category
    const matchesCategory = category === 'All items' || itemFilter === category
    const searchText = [item.name, item.description, item.category, item.game, item.setName, item.cardNumber, ...item.tags].join(' ').toLowerCase()
    return matchesCategory && searchText.includes(query.trim().toLowerCase())
  }).sort((a, b) => {
    if (sort === 'name-asc' || sort === 'name-desc') {
      const direction = sort === 'name-asc' ? 1 : -1
      return direction * a.name.localeCompare(b.name, 'en', { sensitivity: 'base', numeric: true })
    }
    const aDate = Date.parse(a.createdAt)
    const bDate = Date.parse(b.createdAt)
    // Keep legacy items without valid dates after dated items in either direction.
    if (!Number.isFinite(aDate)) return Number.isFinite(bDate) ? 1 : 0
    if (!Number.isFinite(bDate)) return -1
    return (sort === 'date-asc' ? 1 : -1) * (aDate - bDate)
  }), [sectionItems, section, category, query, sort])

  return (
    <div className="merch-page">
      <section className="merch-hero">
        <img className="merch-hero__art" src={`${import.meta.env.BASE_URL}images/categories/merch-hero.webp`} alt="Decked Out black and yellow jerseys, displayed on their own and worn by two models" fetchPriority="high" width={1774} height={887} />
        <div className="container merch-hero__inner">
          <div className="merch-hero__copy">
            <p className="eyebrow"><span className="eyebrow__bar" />The Decked Out shop</p>
            <h1>Gear for<br /><span>your next<span className="merch-hero__desktop-break"><br /></span><span className="merch-hero__mobile-space"> </span>round.</span></h1>
            <p className="merch-hero__description">Club essentials, table-ready accessories, and cafe favorites. Find your next tournament day staple.</p>
            <a className="btn btn--primary merch-hero__cta" href="#shop-catalog">Shop the collection <span aria-hidden="true">?</span></a>
          </div>
        </div>
      </section>

      <div className="merch-section-switcher" id="shop-catalog">
        <div className="container merch-section-switcher__inner" role="group" aria-label="Shop sections">
          <button type="button" aria-pressed={section === 'merch'} className={section === 'merch' ? 'is-active' : ''} onClick={() => { setSection('merch'); setCategory('All items') }}>Merchandise <span>{publishedMerchandise.length}</span></button>
          <button type="button" aria-pressed={section === 'singles'} className={section === 'singles' ? 'is-active' : ''} onClick={() => { setSection('singles'); setCategory('All items') }}>Singles <span>{publishedSingles.length}</span></button>
        </div>
      </div>

      <section className="section merch-catalog">
        <div className="container">
          <div className="shop-cart-bar">
            <p role="status">{cartMessage || 'Order online for pickup at the cafe.'}</p>
            <button type="button" className="btn btn--primary btn--small" disabled={!cart.length} onClick={() => { setReceipt(null); setCheckoutOpen(true) }}>
              View cart ({cart.reduce((sum, item) => sum + item.quantity, 0)}) · {formatCurrency(orderTotal(cart))}
            </button>
          </div>
          <div className="section-head">
            <div className="section-head__copy">
              <p className="eyebrow">{section === 'singles' ? 'Find your next favorite' : 'Made for the community'}</p>
              <h2 className="section-title">{section === 'singles' ? 'The singles case' : 'The collection'}</h2>
              <p className="section-desc">{section === 'singles' ? 'Individual cards from the games you play. Filter by game and check condition, set, and price.' : `${sectionItems.length} items from the cafe and the club, including sealed card products.`}</p>
            </div>
            <div className="merch-search-tools">
              <label className="merch-search"><span className="sr-only">Search {section === 'singles' ? 'singles' : 'merchandise'}</span><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search the shop" /></label>
              <details
                className="merch-sort"
                onKeyDown={(event) => {
                  if (event.key === 'Escape') {
                    event.currentTarget.open = false
                    event.currentTarget.querySelector('summary')?.focus()
                  }
                }}
                onBlur={(event) => {
                  if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false
                }}
              >
                <summary title={sortOptions.find((option) => option.value === sort)?.label}>
                  Sort <span aria-hidden="true">▾</span>
                  <span className="sr-only">: {sortOptions.find((option) => option.value === sort)?.label}</span>
                </summary>
                <div className="merch-sort__options" role="group" aria-label="Sort shop items">
                  {sortOptions.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      aria-pressed={sort === option.value}
                      onClick={(event) => {
                        setSort(option.value)
                        const disclosure = event.currentTarget.closest('details')
                        if (disclosure) {
                          disclosure.open = false
                          disclosure.querySelector('summary')?.focus()
                        }
                      }}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </details>
            </div>
          </div>
          <div className="merch-filters" aria-label={section === 'singles' ? 'Filter singles by card game' : 'Merchandise categories'}>
            {categories.map((item) => <button key={item} type="button" className={`merch-filter ${category === item ? 'is-active' : ''}`} aria-pressed={category === item} onClick={() => setCategory(item)}>{item}</button>)}
          </div>
          {items.length ? <div className="merch-grid">
            {items.map((item) => <article className={`merch-card ${section === 'singles' ? 'merch-card--single' : ''}`} key={item.id}>
              <button type="button" className="merch-card__image-wrap product-photo-trigger" onClick={() => setSelectedProduct(item)} aria-label={`View photos and details of ${item.name}`} aria-haspopup="dialog">
                {productPhotos(item)[0] ? <img src={productPhotos(item)[0]} alt={item.name} loading="lazy" /> : <span className="merch-card__placeholder">DO</span>}
                {productPhotos(item)[1] && <img className="product-photo-trigger__alternate" src={productPhotos(item)[1]} alt="" loading="lazy" onError={(event) => { event.currentTarget.style.display = 'none' }} />}
                <span className="product-photo-trigger__hint">View photos{productPhotos(item).length > 1 ? ` (${productPhotos(item).length})` : ''}</span>
                <span className="merch-card__category">{section === 'singles' ? item.game : item.category || 'Merch'}</span>
              </button>
              <div className="merch-card__body">
                {section === 'singles' && <div className="single-card__meta"><span>{item.setName || item.game}</span>{item.cardNumber && <span>#{item.cardNumber}</span>}{item.rarity && <strong>{item.rarity}</strong>}{item.condition && <em>{item.condition}</em>}</div>}
                <div className="merch-card__heading"><h3><button type="button" className="product-name-trigger" onClick={() => setSelectedProduct(item)} aria-haspopup="dialog">{item.name}</button></h3><strong>{formatCurrency(item.price)}</strong></div>
                <p>{item.description}</p>
                {item.tags.length > 0 && <div className="merch-tags">{item.tags.map((tag) => <span key={tag}>{tag}</span>)}</div>}
                <div className="merch-card__foot"><span className={item.stock === 0 ? 'is-sold-out' : section === 'singles' && item.stock <= 3 ? 'is-low-stock' : ''}>{item.stock === 0 ? 'Sold out' : section === 'singles' && item.stock <= 3 ? `Only ${item.stock} left` : `${item.stock} available`}</span><span>{section === 'singles' ? item.stock > 0 ? 'Ask to see this card' : 'Unavailable' : 'Available at the cafe'}</span></div>
                <button type="button" className="btn btn--primary btn--small shop-add-button" disabled={item.stock <= 0} onClick={() => addToCart(item)}>{item.stock <= 0 ? 'Sold out' : 'Add to cart'}</button>
              </div>
            </article>)}
          </div> : <div className="merch-empty"><strong>{sectionItems.length ? "No items match that search." : "New arrivals are on the way."}</strong><span>{sectionItems.length ? "Try another category or search term." : "Check back soon for more items in this collection."}</span>{(query || category !== "All items") && <button type="button" className="btn btn--secondary btn--small" onClick={() => { setQuery(''); setCategory('All items') }}>Clear filters</button>}</div>}
          <p className="merch-note">Orders are for cafe pickup. Payments and stock are confirmed by staff before collection.</p>
        </div>
      </section>
      <Modal open={Boolean(selectedProduct)} onClose={closeProductDetails} title={selectedProduct?.name ?? 'Product photos'} eyebrow="Product details" size="wide">
        {selectedProduct && <ProductGallery key={`${selectedProduct.section}-${selectedProduct.id}`} item={selectedProduct} onAdd={() => { addToCart(selectedProduct); setSelectedProduct(null) }} />}
      </Modal>
      <Modal open={checkoutOpen} onClose={() => { if (!checkoutBusy) setCheckoutOpen(false) }} title={receipt ? 'Order submitted' : 'Your order'} eyebrow="Cafe pickup" size="wide">
        {receipt ? <div className="reg-success" role="status">
          <h3>Payment pending review</h3>
          <p>Save your order reference. Staff will verify payment and availability before confirming pickup. Contact the cafe with this reference for updates.</p>
          <div className="reg-success__code"><span>Order reference</span><strong className="shop-reference">{receipt.reference}</strong></div>
          <p>Total: {formatCurrency(receipt.total)}</p>
          <button type="button" className="btn btn--primary" onClick={() => setCheckoutOpen(false)}>Continue shopping</button>
        </div> : <ShopCheckout items={cart} onBusyChange={setCheckoutBusy}
          onQuantityChange={(key, quantity) => setCart((entries) => entries.flatMap((entry) => orderItemKey(entry) !== key ? [entry] : quantity ? [{ ...entry, quantity }] : []))}
          onComplete={(order) => { setReceipt(order); setCart([]); setCartMessage('Your order has been submitted for review.') }} />}
      </Modal>
    </div>
  )
}
