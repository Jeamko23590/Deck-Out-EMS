import { useEffect, useRef, useState } from 'react'
import { PaymentProofReview } from '../../components/PaymentProof'
import { Modal } from '../../components/ui/Modal'
import { emsApi } from '../../lib/api'
import { formatCurrency, formatDateTime, paymentStatusLabel } from '../../lib/format'
import { orderItemKey, type OrderAction, type ShopOrder } from '../../lib/shopOrders'
import { usePageTitle } from '../../hooks/usePageTitle'

const orderStatusLabel: Record<ShopOrder['status'], string> = {
  pending: 'Pending review',
  ready: 'Ready for pickup',
  collected: 'Collected',
  cancelled: 'Cancelled',
}

export function AdminOrdersPage() {
  usePageTitle('Shop orders')
  const [orders, setOrders] = useState<ShopOrder[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [revision, setRevision] = useState(0)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('pending')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [feedback, setFeedback] = useState('')
  const reviewing = useRef(false)
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [stats, setStats] = useState({ total: 0, pending: 0, verified: 0, rejected: 0 })
  const [reviewed, setReviewed] = useState<ShopOrder>()
  const selected = reviewed?.id === selectedId ? reviewed : orders.find((order) => order.id === selectedId)

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setLoadError('')
    const timer = window.setTimeout(() => {
      emsApi.orders.page(new URLSearchParams({ limit: '25', offset: String((page - 1) * 25), q: query.trim(), status: filter }), controller.signal)
        .then((value) => {
          if (!controller.signal.aborted) {
            setOrders(value.orders); setTotal(value.total); setStats(value.stats)
            setPage((current) => Math.min(current, Math.max(1, Math.ceil(value.total / 25))))
          }
        })
        .catch((cause: unknown) => { if (!controller.signal.aborted) setLoadError(cause instanceof Error ? cause.message : 'Unable to load shop orders.') })
        .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    }, 300)
    return () => { window.clearTimeout(timer); controller.abort() }
  }, [revision, page, query, filter])

  const review = async (action: OrderAction) => {
    if (!selected || reviewing.current || loading || loadError) return
    if (['rejected', 'refunded', 'cancelled'].includes(action) && note.trim().length < 4) {
      setError('Enter a review note of at least 4 characters.'); return
    }
    reviewing.current = true
    setBusy(true)
    setError('')
    setFeedback('')
    try {
      const { order } = await emsApi.orders.review(selected.id, action, note.trim())
      setReviewed(order)
      setRevision((value) => value + 1)
      setOrders((current) => current.map((item) => item.id === order.id ? order : item))
      setNote('')
      setFeedback('Order review saved.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to update order.')
    } finally { reviewing.current = false; setBusy(false) }
  }
  const rows = orders
  const pendingCount = stats.pending
  const verifiedTotal = stats.verified
  const rejectedCount = stats.rejected

  return <div className="admin-page">
    <header className="admin-page__head">
      <div>
        <p className="eyebrow">Shop payment review</p>
        <h1>Shop Orders</h1>
        <p>Verify payment, confirm stock, and record cafe pickup for merchandise and singles.</p>
      </div>
      <span className="admin-page__head-stat">
        <em>Pending review</em>
        <strong>{loading || loadError ? '—' : String(pendingCount).padStart(2, '0')}</strong>
      </span>
    </header>

    <section className="admin-stats admin-stats--compact">
      <article className="admin-stat admin-stat--alert">
        <span className="admin-stat__label">Pending</span>
        <strong>{loading || loadError ? '—' : String(pendingCount).padStart(2, '0')}</strong>
        <span className="admin-stat__meta">Needs a payment and stock check</span>
      </article>
      <article className="admin-stat">
        <span className="admin-stat__label">Verified total</span>
        <strong>{loading || loadError ? '—' : formatCurrency(verifiedTotal)}</strong>
        <span className="admin-stat__meta">Verified shop payments</span>
      </article>
      <article className="admin-stat">
        <span className="admin-stat__label">Rejected</span>
        <strong>{loading || loadError ? '—' : String(rejectedCount).padStart(2, '0')}</strong>
        <span className="admin-stat__meta">Rejected shop payments</span>
      </article>
      <article className="admin-stat">
        <span className="admin-stat__label">All records</span>
        <strong>{loading || loadError ? '—' : String(stats.total).padStart(2, '0')}</strong>
        <span className="admin-stat__meta">Shop orders</span>
      </article>
    </section>

    <div className="admin-toolbar">
      <label className="admin-search">
        <svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true">
          <circle cx="6.5" cy="6.5" r="4.5" stroke="currentColor" strokeWidth="1.3" fill="none" />
          <path d="M10 10l4 4" stroke="currentColor" strokeWidth="1.3" />
        </svg>
        <input type="search" aria-label="Search shop orders" placeholder="Search customer, item or reference" value={query} onChange={(event) => { setQuery(event.target.value); setPage(1) }} />
      </label>
      <label className="select-field">
        <span>Order</span>
        <select value={filter} onChange={(event) => { setFilter(event.target.value); setPage(1) }}>
          <option value="pending">Pending review</option>
          <option value="ready">Ready for pickup</option>
          <option value="collected">Collected</option>
          <option value="cancelled">Cancelled / rejected / refunded</option>
          <option value="all">All orders</option>
        </select>
      </label>
      <button type="button" className="btn btn--ghost btn--small" disabled={loading || busy} onClick={() => { setLoading(true); setRevision((value) => value + 1) }}>Refresh orders</button>
      {!loading && !loadError && <span className="admin-toolbar__count">{rows.length} {rows.length === 1 ? 'record' : 'records'}</span>}
    </div>

    <section className="admin-panel" aria-busy={loading}>
      {loadError ? <div className="admin-empty"><p className="form-error" role="alert">{loadError}</p></div>
        : loading ? <div className="admin-empty" role="status">Loading orders...</div>
        : rows.length === 0 ? <div className="admin-empty"><strong>No orders match.</strong><span>Try a different status or clear the search.</span></div>
        : <div className="admin-table-wrap">
          <table className="admin-table admin-table--payments">
            <thead><tr><th>Customer</th><th>Order</th><th>Method / reference</th><th>Amount</th><th>Submitted</th><th>Payment</th><th>Pickup</th><th aria-label="Actions" /></tr></thead>
            <tbody>
              {rows.map((order) => <tr key={order.id}>
                <td><strong>{order.name}</strong><span className="admin-table__sub">{order.email}</span></td>
                <td><strong>{order.reference}</strong><span className="admin-table__sub">{order.items.reduce((sum, item) => sum + item.quantity, 0)} items</span></td>
                <td>{order.method}<span className="admin-table__sub">{order.paymentReference || 'Cash at counter'}</span></td>
                <td>{formatCurrency(order.total)}</td>
                <td>{formatDateTime(order.createdAt)}</td>
                <td><span className={`admin-pill admin-pill--${order.paymentStatus}`}>{paymentStatusLabel[order.paymentStatus]}</span></td>
                <td><span className="admin-pill">{orderStatusLabel[order.status]}</span></td>
                <td className="admin-table__actions"><button type="button" className="text-btn" onClick={() => { setReviewed(order); setSelectedId(order.id); setNote(''); setError(''); setFeedback('') }}>Review</button></td>
              </tr>)}
            </tbody>
          </table>
        </div>}
    </section>
    <nav className="merch-catalog-pagination" aria-label="Order pages">
      <button type="button" disabled={loading || busy || page <= 1} onClick={() => setPage((value) => value - 1)}>Previous</button>
      <span>Page {page} of {Math.max(1, Math.ceil(total / 25))}</span>
      <button type="button" disabled={loading || busy || page * 25 >= total} onClick={() => setPage((value) => value + 1)}>Next</button>
    </nav>
    <Modal open={Boolean(selected)} onClose={() => { if (!busy) setSelectedId(null) }} title={selected?.name ?? 'Order'} eyebrow="Shop order review" size="wide">
      {selected && <div className="payment-review">
        {loading && <p role="status">Refreshing orders...</p>}
        {loadError && <p className="form-error" role="alert">{loadError}</p>}
        <div className="payment-review__top">
          <div><span className="payment-review__label">Order reference</span><strong>{selected.reference}</strong></div>
          <span className={`admin-pill admin-pill--${selected.paymentStatus}`}>{paymentStatusLabel[selected.paymentStatus]}</span>
        </div>
        <dl className="payment-review__grid">
          <div><dt>Customer</dt><dd>{selected.name}<span>{selected.email}</span><span>{selected.phone}</span></dd></div>
          <div><dt>Amount due</dt><dd>{formatCurrency(selected.total)}</dd></div>
          <div><dt>Method</dt><dd>{selected.method}</dd></div>
          <div><dt>Payment reference</dt><dd>{selected.paymentReference || 'Cash at counter'}</dd></div>
          <div><dt>Pickup status</dt><dd>{orderStatusLabel[selected.status]}</dd></div>
          <div><dt>Submitted</dt><dd>{formatDateTime(selected.createdAt)}</dd></div>
        </dl>
        <div className="shop-cart-items">{selected.items.map((item) => <div className="shop-cart-item" key={orderItemKey(item)}><span>{item.name} <small>({item.kind})</small></span><span>{item.quantity} × {formatCurrency(item.unitPrice)}</span><strong>{formatCurrency(Math.round(item.unitPrice * 100) * item.quantity / 100)}</strong></div>)}</div>
        {selected.note && <div className="payment-review__note"><span>Customer note</span><p>{selected.note}</p></div>}
        <PaymentProofReview key={selected.id} orderId={selected.id} />
        <div className="payment-review__history">
          <h3>Review trail</h3>
          {selected.history.map((entry, index) => <div className="payment-review__event" key={`${entry.at}:${index}`}>
            <span className={`payment-review__dot payment-review__dot--${entry.action}`} />
            <div><strong>{entry.action}</strong><span>{entry.actor} &middot; {formatDateTime(entry.at)}</span>{entry.note && <p>{entry.note}</p>}</div>
          </div>)}
        </div>
        {['pending', 'ready'].includes(selected.status) && <div className="payment-review__actions">
          <label className="field"><span className="field__label">Review note</span><textarea rows={3} maxLength={2000} disabled={busy || loading || Boolean(loadError)} value={note} onChange={(event) => setNote(event.target.value)} placeholder="Required for rejection, cancellation or refund." /></label>
          <p>{selected.status === 'pending' ? 'Verify only after confirming the payment was received. Verification allocates stock and marks the order ready for pickup. If a received transfer must be returned before verification, record the refund after returning it.' : 'Mark collected only after handover. Record a refund only after returning the payment; this restores stock for this uncollected order.'}</p>
          <div className="modal-actions">
            {selected.status === 'pending' ? <>
              <button type="button" className="btn btn--primary" disabled={busy || loading || Boolean(loadError)} onClick={() => review('verified')}>Verify payment</button>
              <button type="button" className="btn btn--danger" disabled={busy || loading || Boolean(loadError)} onClick={() => review('rejected')}>Reject payment</button>
              <button type="button" className="btn btn--ghost" disabled={busy || loading || Boolean(loadError)} onClick={() => review('cancelled')}>Cancel order</button>
              <button type="button" className="btn btn--danger" disabled={busy || loading || Boolean(loadError)} onClick={() => review('refunded')}>Record refund</button>
            </> : <>
              <button type="button" className="btn btn--primary" disabled={busy || loading || Boolean(loadError)} onClick={() => review('collected')}>Mark collected</button>
              <button type="button" className="btn btn--danger" disabled={busy || loading || Boolean(loadError)} onClick={() => review('refunded')}>Record refund</button>
            </>}
          </div>
        </div>}
        {busy && <p role="status">Saving review…</p>}
        {error && <p className="form-error" role="alert">{error}</p>}
        {feedback && <p className="admin-feedback" role="status">{feedback}</p>}
        <div className="modal-actions"><button type="button" className="btn btn--ghost" disabled={busy} onClick={() => setSelectedId(null)}>Close</button></div>
      </div>}
    </Modal>
  </div>
}
