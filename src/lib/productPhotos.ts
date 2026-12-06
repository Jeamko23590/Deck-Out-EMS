import type { Merchandise } from '../types'

export const productPhotos = (item: Merchandise) => [...new Set([item.imageUrl, ...(item.additionalImages ?? [])].filter(Boolean))]

export function photoBudgetError(cover: string, additional: string[]): string | null {
  if (additional.length > 5) return 'Add up to five additional photos.'
  if ([cover, ...additional].reduce((size, photo) => size + new Blob([photo]).size, 0) > 7 * 1024 * 1024) {
    return 'Photos together are too large. Use smaller images or image URLs.'
  }
  return null
}

// Only v2 uploads guarantee a paired thumbnail. Legacy and external URLs retain their original source.
export function productThumbnail(source: string): string {
  try {
    const url = new URL(source)
    if (/^https?:$/.test(url.protocol) && /\/catalog\/v2\/[0-9a-f-]+\.(jpeg|jpg|png|webp|gif)$/.test(url.pathname)) {
      url.pathname += '.thumb.webp'
      return url.href
    }
  } catch { /* Legacy data URLs have no thumbnail. */ }
  return source
}
