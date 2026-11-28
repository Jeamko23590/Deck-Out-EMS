import { useEffect, useRef, useState } from 'react'
import { PaymentProofReview } from '../../components/PaymentProof'
import { Modal } from '../../components/ui/Modal'
import { emsApi } from '../../lib/api'
import { formatCurrency, formatDateTime, paymentStatusLabel } from '../../lib/format'
import { orderItemKey, type OrderAction, type ShopOrder } from '../../lib/shopOrders'
import { usePageTitle } from '../../hooks/usePageTitle'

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
  const selected = orders.find((order) => order.id === selectedId)

  useEffect(() => {
    let active = true
    setLoading(true)
    setLoadError('')
    emsApi.orders.list().then((value) => { if (active) setOrders(value) })
      .catch((cause: unknown) => { if (active) setLoadError(cause instanceof Error ? cause.message : 'Unable to load shop orders.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [revision])

  const review = async (action: OrderAction) => {
    if (!selected || reviewing.current) return
    if (['rejected', 'refunded', 'cancelled'].includes(action) && note.trim().length < 4) {
      setError('Enter a review note of at least 4 characters.'); return
    }
    reviewing.current = true
    setBusy(true)
    setError('')
    setFeedback('')
    try {
      const { order } = await emsApi.orders.review(selected.id, action, note.trim())
      setOrders((current) => current.map((item) => item.id === order.id ? order : item))
      setNote('')
      setFeedback('Order review saved.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to update order.')
    } finally { reviewing.current = false; setBusy(false) }
  }
  const needle = query.trim().toLowerCase()
  const rows = orders.filter((order) => (filter === 'all' || order.status === filter) &&
    [order.reference, order.name, order.email, order.paymentReference, ...order.items.map((item) => item.name)].join(' ').toLowerCase().includes(needle))

  return <div className="admin-page">
    <header className="admin-page__head"><div><p className="eyebrow">Shop payment review</p><h1>Orders</h1><p>Verify payment, confirm stock, and record cafe pickup for merchandise and singles.</p></div></header>
    <div className="shop-order-controls">
      <label className="field"><span className="field__label">Search orders</span><input type="search" placeholder="Customer, item or reference" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
      <label className="field"><span className="field__label">Status</span><select value={filter} onChange={(event) => setFilter(event.target.value)}><option value="pending">Pending review</option><option value="ready">Ready for pickup</option><option value="collected">Collected</option><option value="cancelled">Cancelled / rejected / refunded</option><option value="all">All orders</option></select></label>
      <button type="button" className="btn btn--ghost btn--small" disabled={loading || busy} onClick={() => setRevision((value) => value + 1)}>Refresh orders</button>
    </div>
    {loadError && <p className="form-error" role="alert">{loadError}</p>}
    {loading ? <p role="status">Loading orders…</p> : !loadError && <>
      <p>{rows.length} orders · {orders.filter((order) => order.status === 'pending').length} pending review</p>
      <div className="shop-order-list">
        {rows.map((order) => <button type="button" className="shop-order-row" key={order.id} onClick={() => { setSelectedId(order.id); setNote(''); setError(''); setFeedback('') }}>
          <span><strong>{order.name}</strong><small className="shop-reference">{order.reference}</small></span>
          <span>{formatDateTime(order.createdAt)}<small>{order.items.reduce((sum, item) => sum + item.quantity, 0)} items</small></span>
          <span>{paymentStatusLabel[order.paymentStatus]}<small>{order.status === 'ready' ? 'Ready for pickup' : order.status}</small></span>
          <strong>{formatCurrency(order.total)}</strong><span>Review →</span>
        </button>)}
        {!rows.length && <p>No orders match these filters.</p>}
      </div>
    </>}
    <Modal open={Boolean(selected)} onClose={() => { if (!busy) setSelectedId(null) }} title={selected?.name ?? 'Order'} eyebrow="Shop order review" size="wide">
      {selected && <div className="shop-order-review">
        <p className="shop-reference">{selected.reference}</p>
        <p>{selected.email} · {selected.phone}</p>
        <p><strong>{paymentStatusLabel[selected.paymentStatus]}</strong> · {selected.status === 'ready' ? 'Ready for pickup' : selected.status}</p>
        <p>Method: {selected.method}<br />Payment reference: {selected.paymentReference || 'Cash at counter'}</p>
        <div className="shop-cart-items">{selected.items.map((item) => <div className="shop-cart-item" key={orderItemKey(item)}><span>{item.name} <small>({item.kind})</small></span><span>{item.quantity} × {formatCurrency(item.unitPrice)}</span><strong>{formatCurrency(Math.round(item.unitPrice * 100) * item.quantity / 100)}</strong></div>)}</div>
        <p><strong>Total: {formatCurrency(selected.total)}</strong></p>
        {selected.note && <p>Customer note: {selected.note}</p>}
        <PaymentProofReview value={selected.paymentProof} />
        <h3>Review trail</h3>
        <ol className="shop-order-history">{selected.history.map((entry, index) => <li key={`${entry.at}:${index}`}><strong>{entry.action}</strong> · {entry.actor} · {formatDateTime(entry.at)}{entry.note && <p>{entry.note}</p>}</li>)}</ol>
        {['pending', 'ready'].includes(selected.status) && <>
          <label className="field"><span className="field__label">Review note</span><textarea rows={3} maxLength={2000} disabled={busy} value={note} onChange={(event) => setNote(event.target.value)} placeholder="Required for rejection, cancellation or refund." /></label>
          <p>{selected.status === 'pending' ? 'Verify only after confirming the payment was received. Verification allocates stock and marks the order ready for pickup. If a received transfer must be returned before verification, record the refund after returning it.' : 'Mark collected only after handover. Record a refund only after returning the payment; this restores stock for this uncollected order.'}</p>
          <div className="shop-order-actions">
            {selected.status === 'pending' ? <>
              <button type="button" className="btn btn--primary" disabled={busy} onClick={() => review('verified')}>Verify payment</button>
              <button type="button" className="btn btn--danger" disabled={busy} onClick={() => review('rejected')}>Reject payment</button>
              <button type="button" className="btn btn--ghost" disabled={busy} onClick={() => review('cancelled')}>Cancel order</button>
              <button type="button" className="btn btn--danger" disabled={busy} onClick={() => review('refunded')}>Record refund</button>
            </> : <>
              <button type="button" className="btn btn--primary" disabled={busy} onClick={() => review('collected')}>Mark collected</button>
              <button type="button" className="btn btn--danger" disabled={busy} onClick={() => review('refunded')}>Record refund</button>
            </>}
          </div>
        </>}
        {busy && <p role="status">Saving review…</p>}
        {error && <p className="form-error" role="alert">{error}</p>}
        {feedback && <p role="status">{feedback}</p>}
      </div>}
    </Modal>
  </div>
}
