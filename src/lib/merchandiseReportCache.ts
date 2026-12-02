import type { MerchandiseReport } from './api'

const TTL_MS = 60_000
const MAX_ENTRIES = 20
interface Entry {
  value?: MerchandiseReport
  expiresAt: number
  pending?: Promise<MerchandiseReport>
}
const entries = new Map<string, Entry>()

// Memory only: customer/order details are never persisted in browser storage.
export function clearMerchandiseReportCache(): void {
  entries.clear()
}

export function readMerchandiseReport(key: string, fetchReport: () => Promise<MerchandiseReport>): Promise<MerchandiseReport> {
  const cached = entries.get(key)
  if (cached?.pending) return cached.pending
  if (cached?.value && cached.expiresAt > Date.now()) return Promise.resolve(cached.value)

  entries.delete(key)
  if (entries.size >= MAX_ENTRIES) {
    const oldest = entries.keys().next().value
    if (oldest !== undefined) entries.delete(oldest)
  }
  const entry: Entry = { expiresAt: 0 }
  entries.set(key, entry)
  entry.pending = fetchReport().then((value) => {
    // A write, logout, or refresh may have invalidated this in-flight request.
    if (entries.get(key) === entry) {
      entry.value = value
      entry.expiresAt = Date.now() + TTL_MS
      entry.pending = undefined
    }
    return value
  }).catch((error: unknown) => {
    if (entries.get(key) === entry) entries.delete(key)
    throw error
  })
  return entry.pending
}
