import { useEffect, useState } from 'react'
import { emsApi } from '../lib/api'
import { downloadReportCsv } from '../lib/reportCsv'

const reports = {
  tournaments: { label: 'Tournaments', date: 'start_at', status: 'status', columns: ['title', 'game', 'status', 'start_at', 'location', 'format', 'entrants', 'capacity', 'entry_fee'] },
  registrations: { label: 'Registrations', date: 'created_at', status: 'payment_status', columns: ['reference', 'player_name', 'tournament_id', 'registration_status', 'payment_status', 'payment_method', 'entry_fee', 'created_at'] },
  results: { label: 'Results', date: 'event_date', status: '', columns: ['name', 'game', 'event_date', 'format', 'champion', 'runner_up', 'prize'] },
  leaderboard: { label: 'Leaderboard', date: '', status: '', columns: ['rank', 'player', 'game', 'points', 'wins', 'firsts', 'seconds', 'thirds'] },
}
type ReportType = keyof typeof reports
const label = (value: string) => value.replaceAll('_', ' ')
const day = (value: unknown) => {
  const date = new Date(String(value))
  return Number.isNaN(date.getTime()) ? '' : new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila', year: 'numeric', month: '2-digit', day: '2-digit' }).format(date)
}

export function EventReportTable({ revision, dateRange }: { revision: number; dateRange: [string, string] }) {
  const [from, to] = dateRange
  const [type, setType] = useState<ReportType>('tournaments')
  const [rows, setRows] = useState<Record<string, unknown>[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [game, setGame] = useState('')
  const [notice, setNotice] = useState('')
  const config = reports[type]
  useEffect(() => {
    let active = true
    setLoading(true); setError(''); setRows([]); setNotice('')
    emsApi.admin.export(type).then((result) => { if (active) setRows(result.rows) })
      .catch((cause: unknown) => { if (active) setError(cause instanceof Error ? cause.message : 'Unable to load records.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [type, revision])
  const invalid = Boolean(config.date && (!from || !to || from > to))
  const filtered = rows.filter((row) => !invalid &&
    config.columns.some((column) => String(row[column] ?? '').toLowerCase().includes(search.trim().toLowerCase())) &&
    (!status || row[config.status] === status) && (!game || row.game === game) &&
    (!config.date || ((!from || day(row[config.date]) >= from) && (!to || day(row[config.date]) <= to))))
  const options = (field: string) => [...new Set(rows.map((row) => String(row[field] ?? '')).filter(Boolean))].sort()
  return <section className="admin-panel">
    <div className="admin-panel__head"><div><p className="eyebrow">Explore records</p><h2>Event report data</h2></div></div>
    <div className="report-table-controls">
      <label className="field"><span className="field__label">Report</span><select value={type} onChange={(event) => { setType(event.target.value as ReportType); setStatus(''); setGame(''); setRows([]); setLoading(true) }}>{Object.entries(reports).map(([key, item]) => <option key={key} value={key}>{item.label}</option>)}</select></label>
      <label className="field"><span className="field__label">Search records</span><input type="search" value={search} onChange={(event) => setSearch(event.target.value)} /></label>
      {config.status && <label className="field"><span className="field__label">{label(config.status)}</span><select value={status} onChange={(event) => setStatus(event.target.value)}><option value="">All statuses</option>{options(config.status).map((value) => <option key={value}>{value}</option>)}</select></label>}
      {type !== 'registrations' && <label className="field"><span className="field__label">Game</span><select value={game} onChange={(event) => setGame(event.target.value)}><option value="">All games</option>{options('game').map((value) => <option key={value}>{value}</option>)}</select></label>}
      <button type="button" className="btn btn--ghost btn--small" onClick={() => { setSearch(''); setStatus(''); setGame(''); setNotice('') }}>Clear table filters</button>
      <button type="button" className="btn btn--ghost btn--small" disabled={loading || Boolean(error) || invalid || !filtered.length} onClick={() => { downloadReportCsv(`ems-${type}-filtered`, filtered, config.columns); setNotice(`Exported ${filtered.length} records.`) }}>Export filtered CSV</button>
    </div>
    <p className="admin-report-note">{config.date ? `Dates filter ${label(config.date)} in Manila time.` : 'Leaderboard shows current all-time standings.'} Filters apply to this table and its export; overview totals above remain all time.</p>
    {notice && <p role="status">{notice}</p>}
    {invalid && <p className="form-error" role="alert">Choose both dates above, with the end date on or after the start date.</p>}
    {error ? <p className="form-error" role="alert">{error} Use Refresh reports to retry.</p> : loading ? <p role="status">Loading records…</p> : <>
      <p className="admin-report-note">{filtered.length} matching records · Showing the first 100. Export includes all matches.</p>
      {filtered.length ? <div className="admin-table-wrap"><table className="admin-table"><thead><tr>{config.columns.map((column) => <th scope="col" key={column}>{label(column)}</th>)}</tr></thead><tbody>{filtered.slice(0, 100).map((row, index) => <tr key={String(row.id ?? index)}>{config.columns.map((column) => <td key={column}>{column === config.date ? day(row[column]) : String(row[column] ?? '—')}</td>)}</tr>)}</tbody></table></div> : <div className="admin-empty">No records match these filters.</div>}
    </>}
  </section>
}
