import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { usePageTitle } from '../../hooks/usePageTitle'
import { emsApi, type AdminReportStats, type MerchandiseReport } from '../../lib/api'
import { formatCurrency } from '../../lib/format'

const reportTypes = [
  { id: 'tournaments', label: 'Tournament report', description: 'Events, formats, dates, and status.' },
  { id: 'registrations', label: 'Registration report', description: 'Entrants, payment status, and event details.' },
  { id: 'results', label: 'Results report', description: 'Published event results and placements.' },
  { id: 'leaderboard', label: 'Leaderboard report', description: 'Player standings and points.' },
]
type ReportTab = 'events' | 'merchandise'
type DateFilter = 'Today' | 'This Week' | 'Last Week' | 'This Month' | 'This Year' | 'Custom'
const dateKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
function rangeFor(filter: DateFilter, now = new Date()): [string, string] {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const end = new Date(start)
  if (filter === 'Today') return [dateKey(start), dateKey(start)]
  if (filter === 'This Week' || filter === 'Last Week') {
    start.setDate(start.getDate() - ((start.getDay() + 6) % 7) - (filter === 'Last Week' ? 7 : 0))
    end.setTime(start.getTime()); end.setDate(end.getDate() + 6)
  } else if (filter === 'This Month') { start.setDate(1); end.setMonth(end.getMonth() + 1, 0) }
  else if (filter === 'This Year') { start.setMonth(0, 1); end.setMonth(11, 31) }
  return [dateKey(start), dateKey(end)]
}
function csvValue(value: unknown): string {
  const text = value === null || value === undefined ? '' : typeof value === 'object' ? JSON.stringify(value) : String(value)
  return `"${text.replaceAll('"', '""')}"`
}

export function AdminReportsPage() {
  usePageTitle('Admin reports')
  const [stats, setStats] = useState<AdminReportStats | null>(null)
  const [payments, setPayments] = useState<{ status: string; count: number; total: number }[]>([])
  const [loading, setLoading] = useState(true)
  const [busyReport, setBusyReport] = useState('')
  const [error, setError] = useState('')
  const [tab, setTab] = useState<ReportTab>('events')
  const [dateFilter, setDateFilter] = useState<DateFilter>('This Month')
  const [dateRange, setDateRange] = useState<[string, string]>(() => rangeFor('This Month'))
  const [report, setReport] = useState<MerchandiseReport | null>(null)
  const [merchandiseLoading, setMerchandiseLoading] = useState(false)

  const load = useCallback(async () => {
    setLoading(true); setError('')
    try {
      const [reportStats, paymentSummary] = await Promise.all([emsApi.admin.stats(), emsApi.admin.payments()])
      setStats(reportStats); setPayments(paymentSummary)
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to load reports.') }
    finally { setLoading(false) }
  }, [])
  useEffect(() => { void load() }, [load])
  useEffect(() => {
    if (tab !== 'merchandise') return
    let active = true
    setMerchandiseLoading(true)
    emsApi.admin.merchandiseReport(dateRange[0], dateRange[1]).then((value) => {
      if (active) { setReport(value); setError('') }
    }).catch((cause) => { if (active) setError(cause instanceof Error ? cause.message : 'Unable to load merchandise report.') })
      .finally(() => { if (active) setMerchandiseLoading(false) })
    return () => { active = false }
  }, [tab, dateRange])

  const download = async (type: string, label: string) => {
    setBusyReport(type); setError('')
    try {
      const result = await emsApi.admin.export(type)
      const columns = [...new Set(result.rows.flatMap((row) => Object.keys(row)))]
      const contents = [columns.map(csvValue).join(','), ...result.rows.map((row) => columns.map((column) => csvValue(row[column])).join(','))].join('\r\n')
      const url = URL.createObjectURL(new Blob([`\uFEFF${contents}`], { type: 'text/csv;charset=utf-8' }))
      const anchor = document.createElement('a'); anchor.href = url
      anchor.download = `ems-${type}-${new Date().toISOString().slice(0, 10)}.csv`; anchor.click(); URL.revokeObjectURL(url)
      setBusyReport(''); if (!result.count) setError(`${label} exported with no records.`)
    } catch (cause) { setError(cause instanceof Error ? cause.message : `Unable to export ${label.toLowerCase()}.`); setBusyReport('') }
  }
  const chooseFilter = (filter: DateFilter) => { setDateFilter(filter); if (filter !== 'Custom') setDateRange(rangeFor(filter)) }
  const categoryTotal = useMemo(() => report?.categories.reduce((sum, item) => sum + item.total_sales, 0) ?? 0, [report])

  return <div className="admin-page">
    <header className="admin-page__head">
      <div><p className="eyebrow">Business intelligence</p><h1>Reports</h1><p>Review event, registration, catalog, and payment activity. Export detailed records as CSV.</p></div>
      <button className="btn btn--ghost" type="button" onClick={() => tab === 'events' ? void load() : setDateRange([...dateRange])} disabled={tab === 'events' ? loading : merchandiseLoading}>{(tab === 'events' ? loading : merchandiseLoading) ? 'Refreshing…' : 'Refresh reports'}</button>
    </header>
    <div className="admin-report-tabs" role="tablist" aria-label="Report sections">
      <button type="button" role="tab" aria-selected={tab === 'events'} className={tab === 'events' ? 'is-active' : ''} onClick={() => setTab('events')}>Event Reports</button>
      <button type="button" role="tab" aria-selected={tab === 'merchandise'} className={tab === 'merchandise' ? 'is-active' : ''} onClick={() => setTab('merchandise')}>Merchandise Reports</button>
    </div>
    {error && <p className="form-error" role="alert">{error}</p>}
    {tab === 'events' ? <>
      <section className="admin-stats" aria-label="EMS reporting summary">
        <article className="admin-stat"><span className="admin-stat__label">Live events</span><strong>{stats?.events.live_events ?? '—'}</strong><span className="admin-stat__meta">{stats?.events.upcoming_events ?? '—'} upcoming</span></article>
        <article className="admin-stat"><span className="admin-stat__label">Registrations</span><strong>{stats?.registrations.total ?? '—'}</strong><span className="admin-stat__meta">{stats?.registrations.confirmed ?? 0} confirmed</span></article>
        <article className="admin-stat"><span className="admin-stat__label">Verified entry revenue</span><strong>{stats ? formatCurrency(stats.verifiedRevenue) : '—'}</strong><span className="admin-stat__meta">Verified registrations</span></article>
        <article className="admin-stat"><span className="admin-stat__label">Merchandise products</span><strong>{stats?.products ?? '—'}</strong><span className="admin-stat__meta">Plus {stats?.singles ?? '—'} separate card singles</span></article>
      </section>
      <div className="admin-grid admin-report-grid">
        <section className="admin-panel"><div className="admin-panel__head"><div><p className="eyebrow">Payment breakdown</p><h2>Registration payments</h2></div></div>
          {loading ? <div className="admin-empty">Loading payment totals…</div> : payments.length ? <div className="admin-report-payments">{payments.map((payment) => <div key={payment.status}><span><strong>{payment.status}</strong><small>{payment.count} registrations</small></span><b>{formatCurrency(Number(payment.total))}</b></div>)}</div> : <div className="admin-empty"><strong>No payment records.</strong><span>Payment summaries will appear as registrations come in.</span></div>}
          {stats && <p className="admin-report-note">{stats.registrations.pending_payments} registrations are waiting for payment review. <Link to="/admin/payments">Open payment desk →</Link></p>}
        </section>
        <section className="admin-panel"><div className="admin-panel__head"><div><p className="eyebrow">Data exports</p><h2>Download reports</h2></div></div>
          <div className="admin-report-downloads">{reportTypes.map((item) => <article key={item.id}><span><strong>{item.label}</strong><small>{item.description}</small></span><button className="btn btn--ghost btn--small" type="button" disabled={Boolean(busyReport)} onClick={() => void download(item.id, item.label)}>{busyReport === item.id ? 'Preparing…' : 'Export CSV'}</button></article>)}</div>
        </section>
      </div>
    </> : <>
      <section className="admin-panel merchandise-report-filters" aria-label="Merchandise report date filters">
        <div className="merchandise-report-quick-filters">{(['Today', 'This Week', 'Last Week', 'This Month', 'This Year'] as DateFilter[]).map((filter) => <button key={filter} type="button" className={dateFilter === filter ? 'is-active' : ''} aria-pressed={dateFilter === filter} onClick={() => chooseFilter(filter)}>{filter}</button>)}</div>
        <div className="merchandise-report-dates"><label className="field"><span className="field__label">From</span><input type="date" value={dateRange[0]} onChange={(event) => { setDateFilter('Custom'); setDateRange([event.target.value, dateRange[1]]) }} /></label><label className="field"><span className="field__label">To</span><input type="date" min={dateRange[0]} value={dateRange[1]} onChange={(event) => { setDateFilter('Custom'); setDateRange([dateRange[0], event.target.value]) }} /></label></div>
      </section>
      {merchandiseLoading && !report ? <div className="admin-empty">Loading merchandise reports…</div> : <>
        <section className="admin-stats" aria-label="Merchandise sales summary">{[
          ['Total Sales', report?.summary.totalSales], ['Total Orders', report?.summary.totalOrders], ['Average Order Value', report?.summary.averageOrderValue], ['Items Sold', report?.summary.itemsSold], ['Total Revenue', report?.summary.totalRevenue],
        ].map(([label, value]) => <article className="admin-stat" key={String(label)}><span className="admin-stat__label">{label}</span><strong>{value === undefined ? '—' : label === 'Total Orders' || label === 'Items Sold' ? Number(value).toLocaleString() : formatCurrency(Number(value))}</strong><span className="admin-stat__meta">Selected period</span></article>)}</section>
        <div className="admin-grid admin-report-grid">
          <section className="admin-panel"><div className="admin-panel__head"><div><p className="eyebrow">By item</p><h2>Items sold</h2></div></div>{report?.items.length ? <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Item name</th><th>Quantity sold</th><th>Total item sales</th></tr></thead><tbody>{report.items.map((item, index) => <tr key={`${item.item_name}-${index}`}><td>{item.item_name}</td><td>{item.quantity_sold}</td><td>{formatCurrency(item.total_sales)}</td></tr>)}</tbody></table></div> : <div className="admin-empty">No completed sales in this period.</div>}</section>
          <section className="admin-panel"><div className="admin-panel__head"><div><p className="eyebrow">Ranked by units sold</p><h2>Top-selling products</h2></div></div>{report?.topProducts.length ? <ol className="admin-report-ranking">{report.topProducts.map((item, index) => <li key={`${item.item_name}-${index}`}><span className="admin-report-rank">{index + 1}</span><span><strong>{item.item_name}</strong><small>{item.quantity_sold} sold</small></span><b>{formatCurrency(item.total_sales)}</b></li>)}</ol> : <div className="admin-empty">No top-selling products in this period.</div>}</section>
        </div>
        <section className="admin-panel"><div className="admin-panel__head"><div><p className="eyebrow">Approved payments</p><h2>Recent completed orders</h2></div></div>{report?.recentOrders.length ? <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Order number</th><th>Customer name</th><th>Date and time</th><th>Approved by</th><th>Mode of payment</th><th>Total payment made</th></tr></thead><tbody>{report.recentOrders.map((order) => <tr key={order.order_number}><td>{order.order_number}</td><td>{order.customer_name}</td><td>{new Date(order.created_at).toLocaleString()}</td><td>{order.approved_by || '—'}</td><td>{order.payment_method}</td><td>{formatCurrency(order.total_payment_made)}</td></tr>)}</tbody></table></div> : <div className="admin-empty">No completed orders in this period.</div>}</section>
        <section className="admin-panel"><div className="admin-panel__head"><div><p className="eyebrow">Revenue mix</p><h2>Sales by category</h2></div></div>{report?.categories.length ? <div className="admin-report-categories">{report.categories.map((item) => { const contribution = categoryTotal ? Math.round(item.total_sales / categoryTotal * 100) : 0; return <div className="admin-report-category" key={item.category}><div><strong>{item.category}</strong><span>{formatCurrency(item.total_sales)} · {contribution}% of total</span></div><div className="admin-report-progress" role="progressbar" aria-label={`${item.category} sales contribution`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={contribution}><span style={{ width: `${contribution}%` }} /></div></div> })}</div> : <div className="admin-empty">No category sales in this period.</div>}</section>
      </>}
    </>}
  </div>
}
