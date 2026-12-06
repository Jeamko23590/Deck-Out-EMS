import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useApp } from '../../context/AppContext'
import { useScheduledTournaments } from '../../hooks/useScheduledTournaments'
import { usePageTitle } from '../../hooks/usePageTitle'
import {
  formatCurrency,
  formatPrizePool,
  formatDateTime,
  formatNumber,
  paymentStatusLabel,
  registrationStatusLabel,
  statusLabel,
} from '../../lib/format'
import {
  canTransition,
  registrationStatusMessage,
  statusTransitions,
  transitionLabel,
} from '../../lib/events'
import type { TournamentStatus } from '../../types'
import { AdminEventResults } from '../../components/AdminEventResults'

const registrationDateFormatter = new Intl.DateTimeFormat('en-PH', {
  timeZone: 'Asia/Manila',
  year: 'numeric', month: 'short', day: 'numeric',
  hour: 'numeric', minute: '2-digit',
})

export function AdminEventDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const {
    tournaments,
    registrations,
    results,
    setTournamentStatus,
    unpublishTournament,
    deleteTournament,
    setRegistrationStatus,
  } = useApp()
  const event = tournaments.find((tournament) => tournament.id === id)
  const scheduledEvents = useScheduledTournaments(tournaments)
  const scheduledEvent = scheduledEvents.find((tournament) => tournament.id === id)
  usePageTitle(event ? event.title : 'Event not found')
  const [feedback, setFeedback] = useState('')
  const [error, setError] = useState('')
  const [confirmCancel, setConfirmCancel] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [registeredFrom, setRegisteredFrom] = useState('')
  const [registeredUntil, setRegisteredUntil] = useState('')

  useEffect(() => {
    setRegisteredFrom('')
    setRegisteredUntil('')
  }, [id])

  if (!event) {
    return (
      <div className="admin-page">
        <div className="admin-empty">
          <strong>Event not found.</strong>
          <span>It may have been removed.</span>
          <Link to="/admin/events" className="btn btn--ghost">
            Back to events
          </Link>
        </div>
      </div>
    )
  }

  const eventRegistrations = registrations.filter(
    (registration) => registration.tournamentId === event.id,
  )
  const eventResult = results.find((result) => result.tournamentId === event.id)
  const hasRegistrationHistory = eventRegistrations.length > 0
  // datetime-local has no timezone; explicitly interpret these inputs as Philippine time.
  const fromTime = registeredFrom ? Date.parse(`${registeredFrom}+08:00`) : -Infinity
  const untilTime = registeredUntil ? Date.parse(`${registeredUntil}+08:00`) + 59_999 : Infinity
  const invalidRange = Number.isNaN(fromTime) || Number.isNaN(untilTime) || fromTime > untilTime
  const hasDateFilter = Boolean(registeredFrom || registeredUntil)
  const filteredRegistrations = eventRegistrations.filter((registration) => {
    if (invalidRange) return false
    if (!hasDateFilter) return true
    const submitted = Date.parse(registration.createdAt)
    return submitted >= fromTime && submitted <= untilTime
  })
  const confirmed = eventRegistrations.filter(
    (registration) => registration.registrationStatus === 'confirmed',
  ).length
  const pendingPayments = eventRegistrations.filter(
    (registration) => registration.payment.status === 'pending',
  ).length
  const verifiedRevenue = eventRegistrations
    .filter((registration) => registration.payment.status === 'verified')
    .reduce((total, registration) => total + registration.entryFee, 0)
  const occupancy =
    event.capacity > 0 ? Math.min(100, Math.round((event.entrants / event.capacity) * 100)) : 0
  const transitions = statusTransitions[event.status]
  const displayedEvent = scheduledEvent ?? event

  const applyTransition = async (status: TournamentStatus) => {
    setError('')
    setFeedback('')
    const result = await setTournamentStatus(event.id, status)
    if (!result.ok) {
      setError(result.error ?? 'Unable to update status.')
      return
    }
    setConfirmCancel(false)
    setFeedback(`Event moved to ${statusLabel[status].toLowerCase()}.`)
  }

  const handleUnpublish = async () => {
    setError('')
    setFeedback('')
    const result = await unpublishTournament(event.id)
    if (!result.ok) {
      setError(result.error ?? 'Unable to unpublish event.')
      return
    }
    setFeedback('Event returned to draft and removed from the public calendar.')
  }

  const handleDelete = async () => {
    setError('')
    setFeedback('')
    if (hasRegistrationHistory) {
      setError('This event has registration history and cannot be deleted.')
      setConfirmDelete(false)
      return
    }
    const result = await deleteTournament(event.id)
    if (!result.ok) {
      setError(result.error ?? 'Unable to delete event.')
      setConfirmDelete(false)
      return
    }
    navigate('/admin/events', { replace: true })
  }

  return (
    <div className="admin-page">
      <nav className="admin-breadcrumb" aria-label="Breadcrumb">
        <Link to="/admin/events">Events</Link>
        <span>/</span>
        <span>{event.title}</span>
      </nav>

      <header className="admin-page__head admin-page__head--event">
        <div>
          <p className="eyebrow">
            {event.game.replaceAll('-', ' ')} · {event.format}
          </p>
          <h1>{event.title}</h1>
          <div className="admin-page__meta">
            <span className={`status status--${displayedEvent.status}`}>
              <span className="status__dot" aria-hidden="true" />
              {statusLabel[displayedEvent.status]}
            </span>
            <span>{formatDateTime(event.start)}</span>
            <span>{event.location}</span>
            {!event.published && <span className="admin-page__unpublished">Unpublished</span>}
          </div>
        </div>
        <div className="admin-page__head-actions">
          {event.published && event.status !== 'draft' && (
            <Link
              to={`/tournaments?q=${encodeURIComponent(event.title)}`}
              className="btn btn--ghost btn--small"
            >
              View public listing
            </Link>
          )}
          <Link to={`/admin/events/${event.id}/edit`} className="btn btn--primary btn--small">
            Edit event
          </Link>
        </div>
      </header>

      {feedback && (
        <p className="admin-feedback" role="status">
          {feedback}
        </p>
      )}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}

      <section className="admin-stats admin-stats--compact">
        <article className="admin-stat">
          <span className="admin-stat__label">Seats reserved</span>
          <strong>
            {formatNumber(event.entrants)}
            <em> / {formatNumber(event.capacity)}</em>
          </strong>
          <div className="admin-stat__bar">
            <span style={{ width: `${occupancy}%` }} />
          </div>
        </article>
        <article className="admin-stat">
          <span className="admin-stat__label">Confirmed players</span>
          <strong>{formatNumber(confirmed)}</strong>
          <span className="admin-stat__meta">{eventRegistrations.length} registrations total</span>
        </article>
        <article className={`admin-stat ${pendingPayments > 0 ? 'admin-stat--alert' : ''}`}>
          <span className="admin-stat__label">Pending payments</span>
          <strong>{String(pendingPayments).padStart(2, '0')}</strong>
          <span className="admin-stat__meta">Review before closing registration</span>
        </article>
        <article className="admin-stat">
          <span className="admin-stat__label">Verified revenue</span>
          <strong>{formatCurrency(verifiedRevenue)}</strong>
          <span className="admin-stat__meta">Entry fees for verified registrations</span>
        </article>
      </section>

      <AdminEventResults key={event.id} event={event} registrations={eventRegistrations} existing={eventResult} />

      <div className="admin-grid">
        <section className="admin-panel admin-panel--wide">
          <div className="admin-panel__head">
            <div>
              <p className="eyebrow">Registration desk</p>
              <h2>Players</h2>
            </div>
            <span className="admin-panel__hint">{registrationStatusMessage(displayedEvent)}</span>
          </div>

          <div className="registration-date-filters">
            <div className="registration-date-filters__inputs">
              <label className="field">
                <span>Registered from</span>
                <input type="datetime-local" value={registeredFrom} max={registeredUntil || undefined}
                  aria-describedby="registration-date-hint" aria-invalid={invalidRange}
                  onChange={(inputEvent) => setRegisteredFrom(inputEvent.target.value)} />
              </label>
              <label className="field">
                <span>Registered until</span>
                <input type="datetime-local" value={registeredUntil} min={registeredFrom || undefined}
                  aria-describedby="registration-date-hint" aria-invalid={invalidRange}
                  onChange={(inputEvent) => setRegisteredUntil(inputEvent.target.value)} />
              </label>
              <button type="button" className="btn btn--ghost btn--small" disabled={!hasDateFilter}
                onClick={() => { setRegisteredFrom(''); setRegisteredUntil('') }}>Clear dates</button>
            </div>
            <p id="registration-date-hint">Philippine time (UTC+8). Leave either end blank for an open range. The ending minute is included.</p>
            {invalidRange && <p role="alert">Enter a valid range with the end on or after the start.</p>}
            <p role="status">Showing {filteredRegistrations.length} of {eventRegistrations.length} players</p>
          </div>

          {eventRegistrations.length === 0 ? (
            <div className="admin-empty">
              <strong>No registrations yet.</strong>
              <span>Registrations from the public event page will appear here.</span>
            </div>
          ) : filteredRegistrations.length === 0 ? (
            <div className="admin-empty">
              <strong>{invalidRange ? 'Check the date range.' : 'No players registered in this date and time range.'}</strong>
              <span>Adjust the dates or clear them to see all players.</span>
            </div>
          ) : (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Player</th>
                    <th>Payment</th>
                    <th>Seat</th>
                    <th>Submitted (PHT)</th>
                    <th aria-label="Actions" />
                  </tr>
                </thead>
                <tbody>
                  {filteredRegistrations.map((registration) => (
                    <tr key={registration.id}>
                      <td>
                        <strong>{registration.playerName}</strong>
                        {registration.entryFeeOption && <span className="admin-table__sub">{registration.entryFeeOption.label} · {formatCurrency(registration.entryFee)}</span>}
                        <span className="admin-table__sub">
                          @{registration.tag}
                        </span>
                      </td>
                      <td>
                        <span
                          className={`admin-pill admin-pill--${registration.payment.status}`}
                        >
                          {paymentStatusLabel[registration.payment.status]}
                        </span>
                        <span className="admin-table__sub">
                          {registration.payment.method} · {registration.payment.reference}
                        </span>
                      </td>
                      <td>
                        <span
                          className={`admin-pill admin-pill--reg-${registration.registrationStatus}`}
                        >
                          {registrationStatusLabel[registration.registrationStatus]}
                        </span>
                      </td>
                      <td>{Number.isFinite(Date.parse(registration.createdAt))
                        ? registrationDateFormatter.format(new Date(registration.createdAt))
                        : 'Unavailable'}</td>
                      <td className="admin-table__actions">
                        <Link
                          to={`/admin/payments?registration=${registration.id}`}
                          className="text-btn"
                        >
                          Review
                        </Link>
                        {registration.registrationStatus !== 'cancelled' &&
                          registration.registrationStatus !== 'waitlisted' && (
                            <button
                              type="button"
                              className="text-btn"
                              onClick={async () => {
                                const result = await setRegistrationStatus(
                                  registration.id,
                                  'waitlisted',
                                )
                                if (!result.ok) {
                                  setError(result.error ?? 'Unable to update player.')
                                  return
                                }
                                setFeedback(`${registration.playerName} moved to the waitlist.`)
                              }}
                            >
                              Waitlist
                            </button>
                          )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <aside className="admin-side-stack">
          <section className="admin-panel">
            <div className="admin-panel__head">
              <div>
                <p className="eyebrow">Lifecycle</p>
                <h2>Event actions</h2>
              </div>
            </div>

            {transitions.length === 0 ? (
              <div className="admin-empty admin-empty--small">
                <strong>{statusLabel[event.status]}</strong>
                <span>No further lifecycle changes are available.</span>
              </div>
            ) : (
              <div className="admin-actions">
                {transitions.map((status) => {
                  if (status === 'cancelled') {
                    return (
                      <div className="admin-confirm" key={status}>
                        {confirmCancel ? (
                          <>
                            <p>
                              Cancel this event? Registrations and payment history will be kept.
                            </p>
                            <div>
                              <button
                                type="button"
                                className="btn btn--danger btn--small"
                                onClick={() => applyTransition('cancelled')}
                              >
                                Confirm cancellation
                              </button>
                              <button
                                type="button"
                                className="btn btn--ghost btn--small"
                                onClick={() => setConfirmCancel(false)}
                              >
                                Keep event
                              </button>
                            </div>
                          </>
                        ) : (
                          <button
                            type="button"
                            className="btn btn--ghost btn--small"
                            onClick={() => setConfirmCancel(true)}
                          >
                            {transitionLabel('cancelled')}
                          </button>
                        )}
                      </div>
                    )
                  }
                  return (
                    <button
                      type="button"
                      className={`btn btn--small ${
                        status === 'live' ? 'btn--primary' : 'btn--ghost'
                      }`}
                      key={status}
                      onClick={() => applyTransition(status)}
                      disabled={!canTransition(event.status, status)}
                    >
                      {transitionLabel(status)}
                    </button>
                  )
                })}
                {event.published && event.status !== 'ended' && event.status !== 'cancelled' && (
                  <button
                    type="button"
                    className="btn btn--ghost btn--small"
                    onClick={handleUnpublish}
                  >
                    Return to draft
                  </button>
                )}
              </div>
            )}
          </section>

          <section className="admin-panel">
            <div className="admin-panel__head">
              <div>
                <p className="eyebrow">Event details</p>
                <h2>At a glance</h2>
              </div>
            </div>
            <dl className="admin-facts">
              <div>
                <dt>Entry fee</dt>
                <dd>{formatCurrency(event.entryFee)}</dd>
              </div>
              <div>
                <dt>Prize pool</dt>
                <dd>{formatPrizePool(event.prize, false, event.prizes)}</dd>
              </div>
              {event.prizes?.map((prize, index) => (
                <div key={`prize-${index}`}>
                  <dt>{prize.label}</dt>
                  <dd style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{prize.kind === 'cards' ? prize.reward : formatCurrency(prize.amount)}</dd>
                </div>
              ))}
              <div>
                <dt>Registration opens</dt>
                <dd>
                  {event.registrationOpens
                    ? formatDateTime(event.registrationOpens)
                    : 'Not scheduled'}
                </dd>
              </div>
              <div>
                <dt>Registration closes</dt>
                <dd>
                  {event.registrationCloses
                    ? formatDateTime(event.registrationCloses)
                    : 'When full'}
                </dd>
              </div>
              <div>
                <dt>Visibility</dt>
                <dd>{event.published ? 'Public listing' : 'Hidden draft'}</dd>
              </div>
            </dl>
            <p className="admin-panel__copy admin-panel__copy--event-description">{event.description}</p>
          </section>

          <section className="admin-panel admin-panel--danger">
            <div className="admin-panel__head">
              <div>
                <p className="eyebrow">Danger zone</p>
                <h2>Remove event</h2>
              </div>
            </div>
            {confirmDelete ? (
              <div className="admin-confirm">
                <p>Permanently delete this event and all its saved results? Its results will also be removed from rankings and Elo calculations. This cannot be undone.</p>
                <div>
                  <button
                    type="button"
                    className="btn btn--danger btn--small"
                    onClick={handleDelete}
                    disabled={hasRegistrationHistory}
                  >
                    Delete permanently
                  </button>
                  <button
                    type="button"
                    className="btn btn--ghost btn--small"
                    onClick={() => setConfirmDelete(false)}
                  >
                    Keep event
                  </button>
                </div>
              </div>
            ) : (
              <>
                <p className="admin-panel__copy">
                  Deleting an event also deletes its saved results and removes their contribution to rankings. Events with registration history cannot be deleted.
                </p>
                <button
                  type="button"
                  className="btn btn--ghost btn--small"
                  onClick={() => setConfirmDelete(true)}
                  disabled={hasRegistrationHistory}
                >
                  Delete event
                </button>
              </>
            )}
          </section>
        </aside>
      </div>
    </div>
  )
}
