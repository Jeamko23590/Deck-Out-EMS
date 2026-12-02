import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { MerchandiseSalesTable } from '../../components/MerchandiseSalesTable'
import { MerchandiseSalesInsights } from '../../components/MerchandiseSalesInsights'
import { EventReportTable } from '../../components/EventReportTable'
import { usePageTitle } from '../../hooks/usePageTitle'
import { emsApi, type AdminReportStats, type MerchandiseReport } from '../../lib/api'
import { formatCurrency } from '../../lib/format'
import { downloadReportCsv } from '../../lib/reportCsv'
import { clearMerchandiseReportCache } from '../../lib/merchandiseReportCache'
import '../../styles/admin-reports.css'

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
export function AdminReportsPage() {
  usePageTitle('Admin reports')
  const [stats, setStats] = useState<AdminReportStats | null>(null)
  const [payments, setPayments] = useState<{ status: string; count: number; total: number }[]>([])
  const [loading, setLoading] = useState(true)
  const [eventRevision, setEventRevision] = useState(0)
  const [busyReport, setBusyReport] = useState('')
  const [error, setError] = useState('')
  const [merchandiseError, setMerchandiseError] = useState('')
  const [exportNotice, setExportNotice] = useState('')
  const [tab, setTab] = useState<ReportTab>('events')
  const [dateFilter, setDateFilter] = useState<DateFilter>('This Month')
  const [dateRange, setDateRange] = useState<[string, string]>(() => rangeFor('This Month'))
  const [eventDateFilter, setEventDateFilter] = useState<DateFilter>('This Month')
  const [eventDateRange, setEventDateRange] = useState<[string, string]>(() => rangeFor('This Month'))
  const activeDateFilter = tab === 'events' ? eventDateFilter : dateFilter
  const activeDateRange = tab === 'events' ? eventDateRange : dateRange
  const [report, setReport] = useState<MerchandiseReport | null>(null)
  const [merchandiseLoading, setMerchandiseLoading] = useState(false)
  const invalidRange = !dateRange[0] || !dateRange[1] || dateRange[0] > dateRange[1]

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
    if (invalidRange) { setReport(null); setMerchandiseLoading(false); return }
    let active = true
    setMerchandiseLoading(true)
    setReport(null)
    setMerchandiseError('')
    emsApi.admin.merchandiseReport(dateRange[0], dateRange[1]).then((value) => {
      if (active) setReport(value)
    }).catch((cause) => { if (active) setMerchandiseError(cause instanceof Error ? cause.message : 'Unable to load merchandise report.') })
      .finally(() => { if (active) setMerchandiseLoading(false) })
    return () => { active = false }
  }, [tab, dateRange, invalidRange])

  const download = async (type: string, label: string) => {
    setBusyReport(type); setExportNotice('')
    try {
      const result = await emsApi.admin.export(type)
      downloadReportCsv(`ems-${type}-${new Date().toISOString().slice(0, 10)}`, result.rows)
      setBusyReport(''); setExportNotice(result.count ? `${label} downloaded (${result.count} records).` : `${label} exported with no records.`)
    } catch (cause) { setExportNotice(cause instanceof Error ? cause.message : `Unable to export ${label.toLowerCase()}.`); setBusyReport('') }
  }
  const chooseFilter = (filter: DateFilter) => {
    if (tab === 'events') { setEventDateFilter(filter); if (filter !== 'Custom') setEventDateRange(rangeFor(filter)) }
    else { setDateFilter(filter); if (filter !== 'Custom') setDateRange(rangeFor(filter)) }
  }
  const updateDateRange = (range: [string, string]) => {
    if (tab === 'events') { setEventDateFilter('Custom'); setEventDateRange(range) }
    else { setDateFilter('Custom'); setDateRange(range) }
  }
  const refreshReports = () => {
    if (tab === 'events') { setEventRevision((value) => value + 1); void load(); return }
    clearMerchandiseReportCache()
    setDateRange([...dateRange])
  }

  return <div className="admin-page admin-reports">
    <header className="admin-page__head">
      <div><p className="eyebrow">Business intelligence</p><h1>Reports</h1><p>Review event, registration, catalog, and payment activity. Export detailed records as CSV.</p></div>
      <button className="btn btn--ghost" type="button" onClick={refreshReports} disabled={tab === 'events' ? loading : merchandiseLoading}>{(tab === 'events' ? loading : merchandiseLoading) ? 'Refreshing…' : 'Refresh reports'}</button>
    </header>
    <div className="admin-report-tabs" role="group" aria-label="Report sections">
      <button type="button" aria-pressed={tab === 'events'} className={tab === 'events' ? 'is-active' : ''} onClick={() => setTab('events')}>Event reports</button>
      <button type="button" aria-pressed={tab === 'merchandise'} className={tab === 'merchandise' ? 'is-active' : ''} onClick={() => setTab('merchandise')}>Merchandise reports</button>
    </div>
    <section className="admin-panel admin-report-controls" aria-label="Report scope and filters">
    <div className="admin-report-scope">
      <div><h2>{tab === 'events' ? 'Event reporting period' : 'Merchandise sales'}</h2><p>{tab === 'events' ? 'Filter event records and their CSV export by date. Overview cards, payment totals, full downloads, and leaderboard standings remain all time.' : 'Sales and approved orders for the selected date range.'}</p></div>
      <span className="admin-report-period">{activeDateFilter === 'Custom' ? 'Custom period' : activeDateFilter}</span>
    </div>
      <div className="merchandise-report-filters">
        <div className="merchandise-report-quick-filters">{(['Today', 'This Week', 'Last Week', 'This Month', 'This Year'] as DateFilter[]).map((filter) => <button key={filter} type="button" className={activeDateFilter === filter ? 'is-active' : ''} aria-pressed={activeDateFilter === filter} onClick={() => chooseFilter(filter)}>{filter}</button>)}</div>
        <div className="merchandise-report-dates"><label className="field"><span className="field__label">From</span><input type="date" value={activeDateRange[0]} onChange={(event) => updateDateRange([event.target.value, activeDateRange[1]])} /></label><label className="field"><span className="field__label">To</span><input type="date" min={activeDateRange[0]} value={activeDateRange[1]} onChange={(event) => updateDateRange([activeDateRange[0], event.target.value])} /></label></div>
      </div>
    </section>
    {(tab === 'events' ? error : merchandiseError) && <p className="form-error" role="alert">{tab === 'events' ? error : merchandiseError}</p>}
    {tab === 'events' && exportNotice && <p className="admin-feedback" role="status">{exportNotice}</p>}
    {tab === 'events' ? <>
      {loading ? <div className="admin-panel admin-empty" role="status">Loading event reports…</div> : !stats ? <div className="admin-panel admin-empty"><strong>Report unavailable</strong><span>Use Refresh reports to try again.</span></div> : <>
      <section className="admin-stats" aria-label="EMS reporting summary">
        <article className="admin-stat"><span className="admin-stat__label">Live events</span><strong>{stats.events.live_events}</strong><span className="admin-stat__meta">Current event status</span></article>
        <article className="admin-stat"><span className="admin-stat__label">Upcoming events</span><strong>{stats.events.upcoming_events}</strong><span className="admin-stat__meta">Scheduled events</span></article>
        <article className="admin-stat"><span className="admin-stat__label">Registrations</span><strong>{stats?.registrations.total ?? '—'}</strong><span className="admin-stat__meta">{stats?.registrations.confirmed ?? 0} confirmed</span></article>
        <article className="admin-stat"><span className="admin-stat__label">Verified entry revenue</span><strong>{stats ? formatCurrency(stats.verifiedRevenue) : '—'}</strong><span className="admin-stat__meta">Verified registrations</span></article>
        <article className="admin-stat"><span className="admin-stat__label">Pending payments</span><strong>{stats.registrations.pending_payments}</strong><span className="admin-stat__meta">Registrations awaiting review</span></article>
      </section>
      <EventReportTable revision={eventRevision} dateRange={eventDateRange} />
      <div className="admin-grid admin-report-grid">
        <section className="admin-panel"><div className="admin-panel__head"><div><p className="eyebrow">Payment breakdown</p><h2>Registration payments</h2></div></div>
          {payments.length ? <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Payment status</th><th>Registrations</th><th>Total amount</th></tr></thead><tbody>{payments.map((payment) => <tr key={payment.status}><td><span className={`admin-pill admin-pill--${payment.status}`}>{payment.status}</span></td><td>{payment.count}</td><td>{formatCurrency(Number(payment.total))}</td></tr>)}</tbody></table></div> : <div className="admin-empty"><strong>No payment records.</strong><span>Payment summaries will appear as registrations come in.</span></div>}
          {stats && <p className="admin-report-note">{stats.registrations.pending_payments} registrations are waiting for payment review. <Link to="/admin/payments">Open payment desk →</Link></p>}
        </section>
        <section className="admin-panel"><div className="admin-panel__head"><div><p className="eyebrow">Data exports</p><h2>Download reports</h2></div></div>
          <div className="admin-report-downloads">{reportTypes.map((item) => <article key={item.id}><span><strong>{item.label}</strong><small>{item.description}</small></span><button className="btn btn--ghost btn--small" type="button" disabled={Boolean(busyReport)} onClick={() => void download(item.id, item.label)}>{busyReport === item.id ? 'Preparing…' : 'Export CSV'}</button></article>)}</div>
        </section>
      </div>
      </>}
    </> : <>
      {invalidRange && <p className="form-error" role="alert">Choose a start and end date. The end date must be on or after the start date.</p>}
      {merchandiseLoading ? <div className="admin-panel admin-empty" role="status">Loading merchandise reports…</div> : !report ? <div className="admin-panel admin-empty"><strong>{invalidRange ? 'Choose a valid reporting period' : 'Report unavailable'}</strong><span>{invalidRange ? 'Update the dates above to view sales.' : 'Use Refresh reports to try again.'}</span></div> : <>
        <section className="admin-stats" aria-label="Merchandise sales summary">{[
          { label: 'Total revenue', value: formatCurrency(report.summary.totalRevenue), note: 'Verified, ready or collected orders' },
          { label: 'Total orders', value: report.summary.totalOrders.toLocaleString(), note: 'Selected period' },
          { label: 'Average order value', value: formatCurrency(report.summary.averageOrderValue), note: 'Revenue per order' },
          { label: 'Items sold', value: report.summary.itemsSold.toLocaleString(), note: 'Total units ordered' },
          { label: 'Items per order', value: report.summary.totalOrders ? (report.summary.itemsSold / report.summary.totalOrders).toLocaleString(undefined, { maximumFractionDigits: 1 }) : '—', note: 'Average basket size' },
        ].map(({ label, value, note }) => <article className="admin-stat" key={label}><span className="admin-stat__label">{label}</span><strong>{value}</strong><span className="admin-stat__meta">{note}</span></article>)}</section>
        <MerchandiseSalesTable key={`${dateRange[0]}-${dateRange[1]}-${merchandiseLoading}`} report={report}>
          <MerchandiseSalesInsights report={report} />
        </MerchandiseSalesTable>
        {!!report.paymentMethods?.length && <section className="admin-panel">
          <div className="admin-panel__head"><div><p className="eyebrow">Payment mix</p><h2>Revenue by payment method</h2></div></div>
          <div className="report-payment-mix">{report.paymentMethods.map((method) => <article key={method.payment_method}>
            <strong>{method.payment_method}</strong><span>{report.summary.totalRevenue ? (method.total_sales / report.summary.totalRevenue * 100).toFixed(1) : '0'}% of revenue</span>
            <small>{method.order_count} orders ? {formatCurrency(method.total_sales)}</small>
          </article>)}</div>
        </section>}
      </>}
    </>}
  </div>
}
