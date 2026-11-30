import { useRef, useState, type ChangeEvent } from 'react'
import type { Registration, Standing, Tournament } from '../types'
import { csvFields, mapResultCsv, readResultCsv, type CsvMapping, type ImportedStanding, type ResultCsv } from '../lib/resultCsv'

const gameGuides: Partial<Record<Tournament['game'], { label: string; url: string; help: string }>> = {
  pokemon: { label: 'Pokemon / Limitless organizer guide', url: 'https://docs.limitlesstcg.com/organizer', help: 'Supports your GYM export: Ranking, Player ID, Alphabet Name, Match Point. This file does not include W-L-D records.' },
  riftbound: { label: 'Riftbound organized play', url: 'https://playriftbound.com/en-us/news/announcements/introducing-the-new-playriftboundcom/', help: 'Supports your Skirmish export: Rank, Player Name, Record, Score, OMW%, GW%, OGW%. Tiebreakers do not become tournament points.' },
  cyberpunk: { label: 'Cyberpunk / Melee organizer guide', url: 'https://cyberpunktcg.com/blog/melee-announcement', help: 'Melee supports CSV export from Standings Actions. Upload final standings and review the column mapping.' },
  mtg: { label: 'Wizards EventLink guide', url: 'https://wpn.wizards.com/en/news/definitive-guide-wizards-eventlink', help: 'Use final standings from your organizer. Melee offers standings CSV exports; for EventLink, use the template if no standings export is available. Player-registration CSVs do not contain results.' },
  'flesh-and-blood': { label: 'Flesh and Blood GEM guide', url: 'https://storage.googleapis.com/fabtcg.com/media/documents/How_to_use_GEM_Software_11112019.pdf', help: 'Use GEM final standings. Map your CSV columns, or transfer the standings to the template. A native CSV layout has not been confirmed.' },
  'cardfight-vanguard': { label: 'Bushi Navi store guide', url: 'https://en.bushiroad.com/wp/wp-content/uploads/Bushi-Navi-Manual-for-Stores-v1.1.pdf', help: 'Use Bushi Navi final standings. Map your CSV columns, or transfer the standings to the template. A native CSV layout has not been confirmed.' },
  beyblade: { label: 'WBO organizer guide', url: 'https://worldbeyblade.org/pages.php?page=organize', help: 'WBO uses Challonge. Map final standings columns or use the template. Resolve tied placements before import; bracket scores are not W-L-D records.' },
  'cookie-run': { label: 'CookieRun: Braverse', url: 'https://www.cookierunbraverse.com/', help: 'Map final standings from your organizer or use the template. A native CSV layout has not been confirmed.' },
}

const normalize = (value: string) => value.trim().toLowerCase().replace(/\s+/g, ' ')

export function ResultCsvImport({ event, registrations, hasDraft, disabled, onImport }: {
  event: Tournament; registrations: Registration[]; hasDraft: boolean; disabled: boolean
  onImport: (standings: Standing[]) => void
}) {
  const [csv, setCsv] = useState<ResultCsv | null>(null)
  const [mapping, setMapping] = useState<CsvMapping | null>(null)
  const [preview, setPreview] = useState<ImportedStanding[]>([])
  const [fileName, setFileName] = useState('')
  const [error, setError] = useState('')
  const [reading, setReading] = useState(false)
  const [useScores, setUseScores] = useState(false)
  const [replace, setReplace] = useState(false)
  const readVersion = useRef(0)
  const guide = gameGuides[event.game]
  const approved = registrations.filter((entry) => entry.registrationStatus === 'confirmed' && entry.payment.status === 'verified')
  const load = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    const version = ++readVersion.current
    setCsv(null); setMapping(null); setPreview([]); setError(''); setReplace(false); setUseScores(false); setReading(true)
    try {
      if (!/\.csv$/i.test(file.name)) throw new Error('Choose a .csv file.')
      if (file.size > 2 * 1024 * 1024) throw new Error('The CSV must be 2 MB or smaller.')
      const parsed = readResultCsv(await file.text(), event.game)
      if (version !== readVersion.current) return
      setCsv(parsed); setMapping(parsed.mapping); setFileName(file.name)
    } catch (cause) { if (version === readVersion.current) setError(cause instanceof Error ? cause.message : 'Unable to read CSV.') }
    finally { if (version === readVersion.current) setReading(false) }
  }
  const buildPreview = () => {
    if (!csv || !mapping) return
    setError(''); setPreview([]); setReplace(false)
    try {
      const rows = mapResultCsv(csv, mapping).map((row) => {
        const candidates = approved.filter((entry) =>
          normalize(entry.playerName) === normalize(row.sourcePlayer) ||
          (entry.tag && [row.sourcePlayer, row.sourceId].filter(Boolean).some((value) => normalize(value) === normalize(entry.tag))))
        return { ...row, player: candidates.length === 1 ? candidates[0].playerName : row.sourcePlayer }
      })
      setPreview(rows)
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to map CSV.') }
  }
  const apply = () => {
    const names = preview.map((row) => normalize(row.player))
    if (new Set(names).size !== names.length) { setError('Two imported rows map to the same player. Correct the player selections.'); return }
    onImport(preview.map(({ place, player, country, record, points }) => ({ place, player, country, record, points: useScores ? points : 0 })))
    setPreview([]); setCsv(null); setMapping(null); setReplace(false); setError('')
  }
  return <fieldset className="result-csv-import" disabled={disabled || reading}>
    <legend>Import standings from CSV</legend>
    <p>Import into <strong>{event.title}</strong>. Review the draft below, then publish when ready.</p>
    {guide ? <p>{guide.help} <a href={guide.url} target="_blank" rel="noopener noreferrer">{guide.label}</a></p>
      : <p>Upload your organizer's final standings and map the columns, or use the template. A native export format has not been confirmed for this game.</p>}
    <p>CSV imports do not create registrations or verify payments. Match opponents are not included, so CSV standings alone cannot calculate Elo.</p>
    <div className="result-csv-import__tools">
      <label className="field"><span className="field__label">Standings CSV (UTF-8, up to 2 MB / 1000 players)</span><input type="file" accept=".csv,text/csv" onChange={load} /></label>
      <a className="btn btn--ghost btn--small" download={`${event.game}-standings-template.csv`} href={`data:text/csv;charset=utf-8,${encodeURIComponent('Place,Player,Points,Record,Country\r\n1,Example Player,0,3-0-0,\r\n2,Another Player,0,2-1-0,\r\n')}`}>Download template</a>
    </div>
    {reading && <p role="status">Reading CSV...</p>}
    {csv && mapping && <>
      <p><strong>{csv.format}</strong> &middot; {fileName} &middot; {csv.rows.length} players</p>
      <div className="result-csv-import__mapping">
        {csvFields.map(({ key, label }) => <label className="field" key={key}><span className="field__label">{label}</span>
          <select value={mapping[key]} onChange={(e) => { setMapping({ ...mapping, [key]: Number(e.target.value) }); setPreview([]); setError(''); setReplace(false) }}>
            <option value={-1}>Not included</option>
            {csv.headers.map((header, index) => <option key={header} value={index}>{header}</option>)}
          </select>
        </label>)}
      </div>
      <p>Map Record as wins-losses-draws, or map separate Wins and Losses columns. Unmapped columns are not saved. Player IDs are used only for matching during preview.</p>
      <button type="button" className="btn btn--ghost btn--small" onClick={buildPreview}>Preview import</button>
    </>}
    {preview.length > 0 && <>
      <p>Exact names or tags are matched to approved event players. Review every selection; keeping a CSV name can create a separate leaderboard identity.</p>
      <div className="results-table-wrap"><table className="results-data-table">
        <thead><tr><th>Place</th><th>CSV player / ID</th><th>EMS player</th><th>Website score</th><th>W-L-D</th></tr></thead>
        <tbody>{preview.map((row, index) => <tr key={row.place}>
          <td>{row.place}</td><td>{row.sourcePlayer}{row.sourceId && <small className="admin-table__sub">{row.sourceId}</small>}</td>
          <td><select aria-label={`Match player for place ${row.place}`} value={row.player} onChange={(e) => { setPreview((rows) => rows.map((item, i) => i === index ? { ...item, player: e.target.value } : item)); setError('') }}>
            <option value={row.sourcePlayer}>CSV: {row.sourcePlayer}</option>
            {[...new Set(approved.map((entry) => entry.playerName))].filter((name) => name !== row.sourcePlayer).map((name) => <option key={name} value={name}>{name}</option>)}
          </select></td>
          <td>{mapping && mapping.points >= 0 ? row.points : 'Not supplied'}</td><td>{row.record || 'Enter in draft'}</td>
        </tr>)}</tbody>
      </table></div>
      {preview.some((row) => !row.record) && <p className="admin-feedback admin-feedback--warning">Missing W-L-D records must be entered in the draft before publishing. Scores cannot determine wins and losses.</p>}
      <label className="result-csv-import__choice"><input type="checkbox" checked={useScores} disabled={!mapping || mapping.points < 0} onChange={(e) => setUseScores(e.target.checked)} />Use website scores as awarded tournament points. Otherwise, points start at zero for manual entry.</label>
      {hasDraft && <label className="result-csv-import__choice"><input type="checkbox" checked={replace} onChange={(e) => setReplace(e.target.checked)} />Replace the current draft standings and match outcomes. Published results change only after publishing.</label>}
      <button type="button" className="btn btn--primary btn--small" disabled={hasDraft && !replace} onClick={apply}>Use imported standings</button>
    </>}
    {error && <p className="form-error" role="alert">{error}</p>}
  </fieldset>
}
