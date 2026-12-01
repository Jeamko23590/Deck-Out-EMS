// Keep public home/catalog reads for one minute within this page session.
// Do not persist API responses or authentication data to browser storage.
const CACHE_TTL_MS = 60_000

interface CacheEntry {
  value?: unknown
  expiresAt: number
  pending?: Promise<unknown>
}

const entries = new Map<string, CacheEntry>()

export function clearPublicDataCache(): void {
  entries.clear()
}

export function readPublicData<T>(key: string, load: () => Promise<T>): Promise<T> {
  const cached = entries.get(key)
  if (cached?.pending) return cached.pending as Promise<T>
  if (cached && cached.expiresAt > Date.now()) return Promise.resolve(cached.value as T)

  const entry: CacheEntry = { expiresAt: 0 }
  const pending = load().then((value) => {
    // A write or authentication change may have invalidated this request.
    if (entries.get(key) === entry) {
      entry.value = value
      entry.expiresAt = Date.now() + CACHE_TTL_MS
      entry.pending = undefined
    }
    return value
  }, (error: unknown) => {
    // Never cache failures: the existing retry controls must make a new request.
    if (entries.get(key) === entry) entries.delete(key)
    throw error
  })
  entry.pending = pending
  entries.set(key, entry)
  return pending
}
