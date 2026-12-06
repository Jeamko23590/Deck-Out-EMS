import { useCallback, useEffect, useRef, useState } from 'react'
import { fetchCatalog, type CatalogPage } from '../lib/api'

export function useShopCatalog(section: 'merch' | 'singles', category: string, query: string, sort: string) {
  const [search, setSearch] = useState(query)
  const [page, setPage] = useState<CatalogPage>({ items: [], total: 0, counts: { merch: 0, singles: 0 }, categories: [], nextOffset: null })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [revision, setRevision] = useState(0)
  const sentinel = useRef<HTMLDivElement>(null)
  const active = useRef<AbortController | null>(null)
  const busy = useRef(false)
  const generation = useRef(0)
  const currentKey = JSON.stringify([section, category, search, sort])
  const loadedKey = useRef('')
  const pendingSearch = query !== search
  const matchesFilters = loadedKey.current === currentKey && !pendingSearch
  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(query), 300)
    return () => window.clearTimeout(timer)
  }, [query])
  const load = useCallback(async (offset: number, append: boolean) => {
    if (append && busy.current) return
    active.current?.abort()
    const controller = new AbortController()
    active.current = controller
    const version = ++generation.current
    busy.current = true
    setLoading(true)
    setError('')
    try {
      const result = await fetchCatalog({ section, category: category === 'All items' ? undefined : category, q: search.trim(), sort, offset, limit: 12 }, controller.signal)
      if (controller.signal.aborted || version !== generation.current) return
      loadedKey.current = currentKey
      setPage((previous) => ({ ...result, items: append
        ? [...previous.items, ...result.items.filter((item) => !previous.items.some((existing) => existing.id === item.id))]
        : result.items }))
    } catch (cause) {
      if (!controller.signal.aborted && version === generation.current) setError(cause instanceof Error ? cause.message : 'Unable to load products.')
    } finally {
      if (version === generation.current) { busy.current = false; setLoading(false) }
    }
  }, [section, category, search, sort, currentKey])
  useEffect(() => {
    setPage((previous) => ({ ...previous, items: [], nextOffset: null }))
    void load(0, false)
    return () => { active.current?.abort(); generation.current++; busy.current = false }
  }, [load, revision])
  const loadMore = useCallback(() => {
    if (matchesFilters && page.nextOffset !== null) void load(page.nextOffset, true)
  }, [matchesFilters, page.nextOffset, load])
  useEffect(() => {
    if (loading || error || query !== search || !sentinel.current || page.nextOffset === null || !('IntersectionObserver' in window)) return
    const observer = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) loadMore() }, { rootMargin: '200px' })
    observer.observe(sentinel.current)
    return () => observer.disconnect()
  }, [loading, error, query, search, page.nextOffset, loadMore])
  return { ...page, items: matchesFilters ? page.items : [],
    loading: loading || pendingSearch || (!matchesFilters && !error),
    error: pendingSearch ? '' : error, sentinel, loadMore, retry: () => {
    if (matchesFilters && page.items.length && page.nextOffset !== null) loadMore()
    else setRevision((value) => value + 1)
  } }
}
