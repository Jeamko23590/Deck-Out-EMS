import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import type { Tournament, TournamentResult } from '../types'
import { gameBySlug } from '../data/games'
import { formatCurrency, formatDate, formatDateTime, formatNumber, formatPrizePool, statusLabel } from '../lib/format'
import { isRegistrationOpen, registrationStatusMessage, scheduledTournament } from '../lib/events'
import { ApiError, emsApi } from '../lib/api'
import { Modal } from './ui/Modal'
import { StatusBadge } from './ui/StatusBadge'
import { LinkedText } from './ui/LinkedText'
import { RegistrationForm } from './RegistrationForm'
import { usePublicApp as useApp } from '../context/AppContext'
import { ApprovedPlayers } from './ApprovedPlayers'
import { EntryFeeSelector } from './EntryFeeSelector'

interface Props {
  tournament: Tournament
  onClose: () => void
  onResults: (resultId: string) => void
}

export function TournamentDetailsModal({ tournament: selectedTournament, onClose, onResults }: Props) {
  const { isFavorite, toggleFavorite } = useApp()
  const [result, setResult] = useState<TournamentResult>()
  const [resultError, setResultError] = useState('')
  const [resultRevision, setResultRevision] = useState(0)
  const [latest, setLatest] = useState<Tournament | null>(null)
  const [loadError, setLoadError] = useState('')
  const [selectedFeeId, setSelectedFeeId] = useState('')
  const tournament = scheduledTournament(latest?.id === selectedTournament.id ? latest : selectedTournament, Date.now())
  const selectedFee = tournament.entryFeeOptions?.find((option) => option.id === selectedFeeId)
  useEffect(() => {
    let active = true
    setLatest(null)
    setLoadError('')
    setSelectedFeeId('')
    setMode('overview')
    emsApi.tournaments.get(selectedTournament.id).then((event) => {
      if (active) setLatest(event)
    }).catch(() => {
      if (active) setLoadError('Unable to refresh entry options. Close and reopen this event to try again.')
    })
    return () => { active = false }
  }, [selectedTournament.id])
  const game = gameBySlug(tournament.game)!
  const [mode, setMode] = useState<'overview' | 'register'>('overview')
  useEffect(() => {
    const controller = new AbortController()
    setResult(undefined)
    setResultError('')
    if (tournament.status === 'ended') emsApi.results.byTournament(tournament.id, controller.signal, true).then((value) => {
      if (!controller.signal.aborted) setResult(value)
    }).catch((cause: unknown) => {
      if (!controller.signal.aborted && !(cause instanceof ApiError && cause.status === 404)) setResultError('Unable to load event results.')
    })
    return () => controller.abort()
  }, [tournament.id, tournament.status, resultRevision])
  const saved = isFavorite(tournament.id)



  return (
    <Modal
      open
      onClose={onClose}
      eyebrow={`${game.name} · ${statusLabel[tournament.status]} EVENT`}
      title={tournament.title}
      size="wide"
    >
      {mode === 'register' ? (
        <RegistrationForm tournament={tournament} onClose={onClose} initialEntryFeeOptionId={selectedFeeId} />
      ) : (
        <div className={`details game--${tournament.game}`}>
          <div className="details__status">
            <StatusBadge status={tournament.status} />
            <span>{tournament.format}</span>
          </div>

          <p className="details__description"><LinkedText text={tournament.description} /></p>

          <dl className="details__grid">
            <div>
              <dt>Date & time</dt>
              <dd>{formatDateTime(tournament.start)}</dd>
            </div>
            <div>
              <dt>Location</dt>
              <dd><LinkedText text={tournament.location} /></dd>
            </div>
            <div>
              <dt>Player</dt>
              <dd>
                {formatNumber(tournament.entrants)} / {formatNumber(tournament.capacity)} players
              </dd>
            </div>
            <div>
              <dt>Prize pool</dt>
              <dd>
                {formatPrizePool(tournament.prize, false, tournament.prizes)}
                {Boolean(tournament.prizes?.some((prize) => prize.kind !== 'cards' && prize.amount > 0)) && (
                  <ul>
                    {tournament.prizes?.filter((prize) => prize.kind !== 'cards' && prize.amount > 0).map((prize, index) => (
                      <li key={index}>{prize.label}: {formatCurrency(prize.amount)}</li>
                    ))}
                  </ul>
                )}
              </dd>
            </div>
            <div>
              <dt>Entry fee</dt>
              <dd>{formatCurrency(tournament.entryFeeOptions?.[0]?.amount ?? tournament.entryFee)}</dd>
            </div>
            <div>
              <dt>Registration closes</dt>
              <dd>
                {tournament.registrationCloses
                  ? formatDateTime(tournament.registrationCloses)
                  : tournament.status === 'ended'
                    ? 'Closed'
                    : 'Open until field is full'}
              </dd>
            </div>
          </dl>

          {!!tournament.entryFeeOptions?.length && (
            <section aria-label="Entrance fee options">
              <h3>Entrance fee options</h3>
              <EntryFeeSelector options={tournament.entryFeeOptions} value={selectedFeeId}
                onChange={setSelectedFeeId} disabled={!latest || !isRegistrationOpen(tournament)} />
            </section>
          )}
          {tournament.prizes?.some((prize) => prize.kind === 'cards') && (
            <section className="details__card-prizes" aria-label="Card prize structure">
              <h3>Card prize structure</h3>
              <dl className="details__grid">
                {tournament.prizes.filter((prize) => prize.kind === 'cards').map((prize, index) => (
                  <div key={index}>
                    <dt>{prize.label}</dt>
                    <dd>{prize.reward}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}

          <ApprovedPlayers tournamentId={tournament.id} />

          {resultError && <p role="alert">{resultError} <button type="button" onClick={() => setResultRevision((value) => value + 1)}>Retry</button></p>}
          {tournament.status === 'ended' && result && (
            <div className="details__result">
              <div>
                <span>Champion</span>
                <strong>{result.champion}</strong>
              </div>
              <div>
                <span>Runner-up</span>
                <strong>{result.runnerUp}</strong>
              </div>
              <button
                type="button"
                className="btn btn--ghost btn--small"
                onClick={() => onResults(result.tournamentId)}
              >
                Open full results
              </button>
            </div>
          )}

          <div className="details__note">
            <strong>{registrationStatusMessage(tournament)}</strong>
            <span>
              Decked Out Cafe is an independent frontend concept. This event, its prize pool and
              Event information is provided by the organizer. Submit payment references for staff review.
            </span>
          </div>

          {loadError && <p className="form-error" role="alert">{loadError}</p>}
          <div className="modal-actions">
            <button
              type="button"
              className={`btn btn--ghost ${saved ? 'is-saved' : ''}`}
              onClick={() => toggleFavorite(tournament.id)}
              aria-pressed={saved}
            >
              {saved ? 'Saved to your events' : 'Save event'}
            </button>
            <div className="modal-actions__right">
              <button type="button" className="btn btn--ghost" onClick={onClose}>
                Close
              </button>
              {isRegistrationOpen(tournament) && (
                <button
                  type="button"
                  className="btn btn--primary"
                  disabled={!latest || Boolean(tournament.entryFeeOptions?.length && !selectedFee)}
                  onClick={() => setMode('register')}
                >
                  {!latest ? 'Loading entry options…' : tournament.entryFeeOptions?.length && !selectedFee ? 'Choose an entry option' : `Register · ${formatCurrency(selectedFee?.amount ?? tournament.entryFee)}`}
                </button>
              )}
              {tournament.status === 'upcoming' && !isRegistrationOpen(tournament) && (
                <span className="details__closed">
                  {registrationStatusMessage(tournament)}
                </span>
              )}
              {tournament.status === 'live' && (
                <Link to="/tournaments?status=live" className="btn btn--primary" onClick={onClose}>
                  Browse live events
                </Link>
              )}
              {tournament.status === 'ended' && (
                <span className="details__closed">Event concluded {formatDate(tournament.start)}</span>
              )}
              {tournament.status === 'cancelled' && (
                <span className="details__closed">Event cancelled</span>
              )}
            </div>
          </div>
        </div>
      )}
    </Modal>
  )
}
