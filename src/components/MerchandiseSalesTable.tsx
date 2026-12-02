import { useState, type ReactNode } from 'react'
import type { MerchandiseReport } from '../lib/api'
import { formatCurrency } from '../lib/format'
import { Modal } from './ui/Modal'
import { downloadReportCsv } from '../lib/reportCsv'

type ReportOrder = MerchandiseReport['recentOrders'][number]
const exportReports = [
  { id: 'orders', label: 'Orders report', description: 'Orders matching the table filters, from the latest 100 loaded records.' },
  { id: 'summary', label: 'Sales summary report', description: 'Revenue, order count, average order value, and units sold for the selected period.' },
  { id: 'items', label: 'Items sold report', description: 'Item quantities and sales totals for the selected period.' },
  { id: 'payments', label: 'Payment methods report', description: 'Orders and revenue by payment method for the selected period.' },
  { id: 'categories', label: 'Category sales report', description: 'Sales totals by category for the selected period.' },
] as const
const statusLabels = { pending: 'Pending review', ready: 'Ready for pickup', collected: 'Collected', cancelled: 'Cancelled' }
const timestamp = (value: string) => new Date(value).toLocaleString('en-PH', { timeZone: 'Asia/Manila' })

export function MerchandiseSalesTable({ report, children }: { report: MerchandiseReport; children?: ReactNode }) {
  const [selected, setSelected] = useState<ReportOrder | null>(null)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [method, setMethod] = useState('')
  const [notice, setNotice] = useState('')
  const needle = search.trim().toLowerCase()
  const rows = report.recentOrders.filter((order) =>
    (!status || order.status === status) && (!method || order.payment_method === method) &&
    [order.order_number, order.customer_name, ...(order.items ?? []).map((item) => item.name)].join(' ').toLowerCase().includes(needle))
  const exportRows = (exportType: typeof exportReports[number]['id']) => {
    try {
      const datasets: Record<string, { rows: Record<string, unknown>[]; columns: string[] }> = {
        orders: { rows: rows.map((order) => ({ order_number: order.order_number, customer: order.customer_name, ordered_at: order.created_at, pickup_status: order.status, payment_method: order.payment_method, payment_reference: order.payment_reference, approved_by: order.approved_by, units: order.items?.reduce((sum, item) => sum + item.quantity, 0), total: order.total_payment_made, items: order.items })), columns: ['order_number', 'customer', 'ordered_at', 'pickup_status', 'payment_method', 'payment_reference', 'approved_by', 'units', 'total', 'items'] },
        summary: { rows: [report.summary], columns: ['totalRevenue', 'totalOrders', 'averageOrderValue', 'itemsSold'] },
        items: { rows: report.items, columns: ['item_name', 'quantity_sold', 'total_sales'] },
        payments: { rows: report.paymentMethods ?? [], columns: ['payment_method', 'order_count', 'total_sales'] },
        categories: { rows: report.categories, columns: ['category', 'total_sales'] },
      }
      const data = datasets[exportType]
      downloadReportCsv(`ems-merchandise-${exportType}`, data.rows, data.columns)
      setNotice(`Exported ${data.rows.length} ${exportType} records.`)
    } catch (cause) { setNotice(cause instanceof Error ? cause.message : 'Unable to export report.') }
  }

  return <>
    <section className="admin-panel">
      <div className="admin-panel__head"><div><p className="eyebrow">Approved sales</p><h2>Orders & items</h2></div></div>
      <div className="report-table-controls">
        <label className="field"><span className="field__label">Search orders, customers, or items</span><input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search sales…" /></label>
        <label className="field"><span className="field__label">Pickup status</span><select value={status} onChange={(event) => setStatus(event.target.value)}><option value="">All statuses</option><option value="ready">Ready for pickup</option><option value="collected">Collected</option></select></label>
        <label className="field"><span className="field__label">Payment method</span><select value={method} onChange={(event) => setMethod(event.target.value)}><option value="">All methods</option>{[...new Set(report.recentOrders.map((order) => order.payment_method))].sort().map((value) => <option key={value}>{value}</option>)}</select></label>
        <button type="button" className="btn btn--ghost btn--small" onClick={() => { setSearch(''); setStatus(''); setMethod(''); setNotice('') }}>Clear filters</button>
      </div>
      <p className="admin-report-note">Search, pickup, and payment filters apply to loaded orders and the orders export only. Other exports include the full selected date range.</p>
      <p className="admin-report-note">Showing {rows.length} of {report.recentOrders.length} loaded orders · Latest 100 in the selected period. Summary totals include all qualifying orders. Times are in Manila.</p>
      {rows.length ? <div className="admin-table-wrap"><table className="admin-table admin-sales-table">
        <thead><tr><th scope="col">Order / customer</th><th scope="col">Items</th><th scope="col">Units</th><th scope="col">Ordered</th><th scope="col">Pickup status</th><th scope="col">Payment</th><th scope="col">Total</th><th scope="col">Action</th></tr></thead>
        <tbody>{rows.map((order) => <tr key={order.order_number}>
          <td><strong>{order.customer_name}</strong><small>{order.order_number}</small></td>
          <td>{!order.items && 'Item details unavailable'}{order.items?.slice(0, 2).map((item, index) => <div key={index}>{item.name} × {item.quantity}</div>)}{order.items && order.items.length > 2 && <small>+{order.items.length - 2} more items</small>}</td>
          <td>{order.items ? order.items.reduce((total, item) => total + item.quantity, 0) : '?'}</td>
          <td>{timestamp(order.created_at)}</td><td>{order.status ? statusLabels[order.status] : 'Unavailable'}</td><td>{order.payment_method}</td>
          <td>{formatCurrency(order.total_payment_made)}</td>
          <td><button type="button" className="btn btn--ghost btn--small" aria-label={`View order ${order.order_number}`} onClick={() => setSelected(order)}>View</button></td>
        </tr>)}</tbody>
      </table></div> : <div className="admin-empty">{search || status || method ? 'No orders match these filters.' : 'No approved sales in this period.'}</div>}
    </section>
    <div className="admin-grid admin-report-grid">
    {children}
    <section className="admin-panel">
      <div className="admin-panel__head"><div><p className="eyebrow">Data exports</p><h2>Download reports</h2></div></div>
      <div className="admin-report-downloads">{exportReports.map((item) => <article key={item.id}>
        <span><strong>{item.label}</strong><small>{item.description}</small></span>
        <button className="btn btn--ghost btn--small" type="button" aria-label={`Export ${item.label.toLowerCase()} as CSV`} onClick={() => exportRows(item.id)}>Export CSV</button>
      </article>)}</div>
      {notice && <p className="admin-feedback" role="status">{notice}</p>}
    </section>
    </div>
    <Modal open={Boolean(selected)} onClose={() => setSelected(null)} title="Sale details" eyebrow="Merchandise report" size="wide">
      {selected && <div className="report-sale-detail">
        <section><h3>Order & pickup</h3><dl>
          <div><dt>Order number</dt><dd>{selected.order_number}</dd></div><div><dt>Customer</dt><dd>{selected.customer_name}</dd></div>
          <div><dt>Ordered · Manila time</dt><dd>{timestamp(selected.created_at)}</dd></div><div><dt>Pickup status</dt><dd>{selected.status ? statusLabels[selected.status] : 'Unavailable'}</dd></div>
        </dl></section>
        <section><h3>Purchased items</h3>{!selected.items && <p>Item details are unavailable. Refresh reports after the updated API is running.</p>}<ul className="report-sale-items">{selected.items?.map((item, index) => <li key={index}>
          <div><strong>{item.name}</strong><small>{item.kind === 'singles' ? 'Single card' : 'Merchandise'} · {item.quantity} × {formatCurrency(item.unitPrice)}</small></div><strong>{formatCurrency(item.quantity * item.unitPrice)}</strong>
        </li>)}</ul></section>
        <section><h3>Payment approval</h3><dl>
          <div><dt>Method</dt><dd>{selected.payment_method}</dd></div><div><dt>Payment reference</dt><dd>{selected.payment_reference == null ? 'Unavailable' : selected.payment_reference || 'Not provided'}</dd></div>
          <div><dt>Approved by</dt><dd>{selected.approved_by || 'Not recorded'}</dd></div><div><dt>Total paid</dt><dd>{formatCurrency(selected.total_payment_made)}</dd></div>
        </dl></section>
        <section><h3>Customer note</h3><p>{selected.note == null ? 'Customer note unavailable.' : selected.note || 'No customer note.'}</p></section>
        <section><h3>Activity timeline</h3>{selected.history?.length ? <ol className="report-sale-history">{selected.history.map((entry, index) => <li key={index}>
          <strong>{entry.action.replaceAll('_', ' ')}</strong><span>{entry.actor || 'Not recorded'} · {timestamp(entry.at)}</span>{entry.note && <p>{entry.note}</p>}
        </li>)}</ol> : <p>{selected.history == null ? 'Activity history unavailable.' : 'No activity recorded.'}</p>}</section>
      </div>}
    </Modal>
  </>
}
