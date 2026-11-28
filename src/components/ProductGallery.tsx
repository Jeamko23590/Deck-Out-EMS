import { useState } from 'react'
import type { Merchandise } from '../types'
import { productPhotos } from '../lib/productPhotos'
import { formatCurrency } from '../lib/format'

export function ProductGallery({ item, onAdd }: { item: Merchandise; onAdd: () => void }) {
  const photos = productPhotos(item)
  const [index, setIndex] = useState(0)
  const [failed, setFailed] = useState<string[]>([])
  const source = photos[index]
  const move = (direction: number) => setIndex((current) => (current + direction + photos.length) % photos.length)

  return <div className="product-gallery">
    <div className="product-gallery__viewer" tabIndex={photos.length > 1 ? 0 : undefined}
      aria-label="Product photos. Use left and right arrow keys to browse."
      onKeyDown={(event) => {
        if (photos.length < 2) return
        if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
          event.preventDefault()
          move(event.key === 'ArrowLeft' ? -1 : 1)
        }
      }}>
      {source && !failed.includes(source)
        ? <img src={source} alt={`${item.name}, photo ${index + 1}`} onError={() => setFailed((current) => [...current, source])} />
        : <p>{source ? 'This photo could not be loaded. Try another photo.' : 'No photos available yet.'}</p>}
    </div>
    {photos.length > 1 && <>
      <div className="product-gallery__navigation">
        <button type="button" className="btn btn--ghost btn--small" onClick={() => move(-1)}>Previous</button>
        <span aria-live="polite">{index + 1} / {photos.length}</span>
        <button type="button" className="btn btn--ghost btn--small" onClick={() => move(1)}>Next</button>
      </div>
      <div className="product-gallery__thumbnails" aria-label="Choose product photo">
        {photos.map((photo, position) => <button key={photo} type="button" aria-label={`Show photo ${position + 1} of ${item.name}`}
          aria-pressed={index === position} onClick={() => setIndex(position)}>
          <img src={photo} alt="" loading="lazy" />
        </button>)}
      </div>
    </>}
    <p>{item.description}</p>
    {item.section === 'singles' && <p>{[item.game, item.setName, item.cardNumber, item.rarity, item.condition].filter(Boolean).join(' · ')}</p>}
    <div className="product-gallery__navigation">
      <strong>{formatCurrency(item.price)}</strong>
      <span>{item.stock > 0 ? `${item.stock} available` : 'Sold out'}</span>
      <button type="button" className="btn btn--primary" disabled={item.stock <= 0} onClick={onAdd}>{item.stock > 0 ? 'Add to cart' : 'Sold out'}</button>
    </div>
  </div>
}
