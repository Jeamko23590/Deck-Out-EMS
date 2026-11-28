import type { Merchandise } from '../types'

export const productPhotos = (item: Merchandise) => [...new Set([item.imageUrl, ...(item.additionalImages ?? [])].filter(Boolean))]

export function photoBudgetError(cover: string, additional: string[]): string | null {
  if (additional.length > 5) return 'Add up to five additional photos.'
  if ([cover, ...additional].reduce((size, photo) => size + new Blob([photo]).size, 0) > 7 * 1024 * 1024) {
    return 'Photos together are too large. Use smaller images or image URLs.'
  }
  return null
}
