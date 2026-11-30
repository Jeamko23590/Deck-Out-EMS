import type { GameSlug, Standing } from '../types'

export type CsvField = 'place' | 'player' | 'playerId' | 'points' | 'record' | 'wins' | 'losses' | 'draws' | 'country'
export type CsvMapping = Record<CsvField, number>
export interface ResultCsv {
  headers: string[]
  rows: string[][]
  mapping: CsvMapping
  format: string
}
export interface ImportedStanding extends Standing { sourcePlayer: string; sourceId: string }

export const csvFields: Array<{ key: CsvField; label: string }> = [
  { key: 'place', label: 'Placement (required)' }, { key: 'player', label: 'Player name (required)' },
  { key: 'playerId', label: 'Player ID' }, { key: 'points', label: 'Website score' },
  { key: 'record', label: 'Record (W-L-D)' }, { key: 'wins', label: 'Wins' },
  { key: 'losses', label: 'Losses' }, { key: 'draws', label: 'Draws' }, { key: 'country', label: 'Country code' },
]

const aliases: Record<CsvField, string[]> = {
  place: ['place', 'rank', 'ranking', 'position', 'standing'],
  player: ['player', 'player name', 'alphabet name', 'name', 'participant', 'display name'],
  playerId: ['player id', 'participant id', 'user id'],
  points: ['points', 'match point', 'match points', 'score'],
  record: ['record', 'w-l-d', 'match record'], wins: ['wins', 'win'],
  losses: ['losses', 'loss'], draws: ['draws', 'draw'], country: ['country', 'country code'],
}

// Parse quoted CSV fields, including escaped quotes and embedded newlines.
function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = [], cell = '', quoted = false, closed = false
  const finishCell = () => { row.push(cell.trim()); cell = ''; closed = false }
  const finishRow = () => { finishCell(); if (row.some(Boolean)) rows.push(row); row = [] }
  text = text.replace(/^\uFEFF/, '')
  for (let i = 0; i < text.length; i++) {
    const char = text[i]
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') { cell += '"'; i++ }
      else if (char === '"') { quoted = false; closed = true }
      else cell += char
    } else if (char === ',') finishCell()
    else if (char === '\r' || char === '\n') {
      finishRow()
      if (char === '\r' && text[i + 1] === '\n') i++
    } else if (char === '"') {
      if (cell || closed) throw new Error('Unexpected quote in CSV. Export again with comma-separated, quoted fields.')
      quoted = true
    } else {
      if (closed && !/\s/.test(char)) throw new Error('Unexpected text after a quoted CSV field.')
      if (!closed) cell += char
    }
    if (rows.length > 1001) throw new Error('Import at most 1000 players at a time.')
  }
  if (quoted) throw new Error('The CSV has an unclosed quoted field.')
  if (cell || row.length || closed) finishRow()
  return rows
}

export function readResultCsv(text: string, game: GameSlug): ResultCsv {
  const [headers, ...rows] = parseCsv(text)
  if (!headers?.length || !rows.length) throw new Error('Include a header row and at least one player.')
  if (rows.length > 1000) throw new Error('Import at most 1000 players at a time.')
  const normalized = headers.map((header) => header.toLowerCase().trim())
  if (new Set(normalized).size !== normalized.length || normalized.some((header) => !header)) throw new Error('CSV headers must be nonempty and unique.')
  const malformed = rows.findIndex((row) => row.length !== headers.length)
  if (malformed !== -1) throw new Error(`Data row ${malformed + 1} has a different number of columns from the header.`)
  const pokemon = ['ranking', 'player id', 'alphabet name', 'match point'].every((header) => normalized.includes(header))
  const riftbound = ['rank', 'player name', 'record', 'score', 'omw%', 'gw%', 'ogw%'].every((header) => normalized.includes(header))
  if (pokemon && game !== 'pokemon') throw new Error('This is the Pokemon GYM sample format. Import it into a Pokemon event.')
  // Other sites can share Riftbound's generic standings headers; only name the preset for Riftbound.
  const mapping = Object.fromEntries(csvFields.map(({ key }) => [key, normalized.findIndex((header) => aliases[key].includes(header))])) as CsvMapping
  return { headers, rows, mapping, format: pokemon ? 'Pokemon GYM' : riftbound && game === 'riftbound' ? 'Riftbound Skirmish' : 'Custom standings CSV' }
}

export function mapResultCsv(csv: ResultCsv, mapping: CsvMapping): ImportedStanding[] {
  if (mapping.place < 0 || mapping.player < 0) throw new Error('Choose the placement and player name columns.')
  const assigned = Object.values(mapping).filter((index) => index >= 0)
  if (new Set(assigned).size !== assigned.length) throw new Error('Map each column to only one field.')
  const places = new Set<number>(), names = new Set<string>()
  const result = csv.rows.map((row, index) => {
    const value = (field: CsvField) => mapping[field] < 0 ? '' : row[mapping[field]]
    const fail = (message: string): never => { throw new Error(`Data row ${index + 1}: ${message}`) }
    const integer = (raw: string, label: string, min = 0, max = 1000000) => {
      if (!/^\d+$/.test(raw) || !Number.isSafeInteger(Number(raw)) || Number(raw) < min || Number(raw) > max) return fail(`${label} must be a whole number from ${min} to ${max}.`)
      return Number(raw)
    }
    const player = value('player'), country = value('country')
    if (!player || player.length > 160) fail('Player name must contain 1 to 160 characters.')
    if (country.length > 8) fail('Country code must be at most 8 characters.')
    const place = integer(value('place'), 'Placement', 1)
    if (places.has(place)) fail('Duplicate placement. Resolve tied final placements before importing.')
    if (names.has(player.toLowerCase())) fail('Duplicate player name.')
    places.add(place); names.add(player.toLowerCase())
    const points = mapping.points < 0 ? 0 : integer(value('points').replace(/\s*(?:pts?|points?)\s*$/i, '').trim(), 'Score')
    let record = value('record').replace(/\s/g, '')
    if (record && !/^\d{1,4}-\d{1,4}(?:-\d{1,4})?$/.test(record)) fail('Record must use W-L-D or W-L.')
    if (!record && (mapping.wins >= 0 || mapping.losses >= 0 || mapping.draws >= 0)) {
      const wins = integer(value('wins'), 'Wins', 0, 9999), losses = integer(value('losses'), 'Losses', 0, 9999)
      const draws = mapping.draws < 0 ? 0 : integer(value('draws'), 'Draws', 0, 9999)
      record = `${wins}-${losses}-${draws}`
    }
    return { place, player, country: country.toUpperCase(), record, points, sourcePlayer: player, sourceId: value('playerId') }
  })
  if (!places.has(1)) throw new Error('The standings must include a first-place finisher.')
  return result.sort((a, b) => a.place - b.place)
}
