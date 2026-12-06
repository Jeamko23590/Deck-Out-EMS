import { PaymentProofReview } from '../../components/PaymentProof'
import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Modal } from '../../components/ui/Modal'
import { useApp } from '../../context/AppContext'
import { usePageTitle } from '../../hooks/usePageTitle'
import {
  formatCurrency,
  formatDateTime,
  paymentStatusLabel,
  registrationStatusLabel,
  statusLabel,
} from '../../lib/format'
import { emsApi, type RegistrationPage } from '../../lib/api'
import type { Registration, PaymentStatus } from '../../types'

const paymentFilters: Array<PaymentStatus | 'all'> = [
  'all',
  'pending',
  'verified',
  'rejected',
  'refunded',
]

export function AdminPaymentsPage() {
  usePageTitle('Event Payments')
  const { tournaments, reviewPayment, setRegistrationStatus } = useApp()
  const [params, setParams] = useSearchParams()
  const query = params.get('q') ?? ''
  const rawStatus = params.get('status')
  const status: PaymentStatus | 'all' = paymentFilters.includes(
    rawStatus as PaymentStatus | 'all',
  )
    ? (rawStatus as PaymentStatus | 'all')
    : 'all'
  const selectedId = params.get('registration')
  const [note, setNote] = useState('')
  const [actionError, setActionError] = useState('')
  const [actionFeedback, setActionFeedback] = useState('')

  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [revision, setRevision] = useState(0)
  const [busy, setBusy] = useState(false)
  const reviewing = useRef(false)

  const page = Math.min(40001, Math.max(1, Math.floor(Number(params.get('page')) || 1)))
  const [ledger, setLedger] = useState<RegistrationPage>({ registrations: [], total: 0, stats: { total: 0, pending: 0, rejected: 0, verified: 0 } })
  const [detailRevision, setDetailRevision] = useState(0)
  const [selected, setSelected] = useState<Registration | undefined>()
  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setLoadError('')
    const timer = window.setTimeout(() => {
      emsApi.registrations.page(new URLSearchParams({ limit: '25', offset: String((page - 1) * 25), q: query.trim(), status }), controller.signal)
        .then((value) => {
          if (controller.signal.aborted) return
          setLedger(value)
          const last = Math.max(1, Math.ceil(value.total / 25))
          if (page > last) setParams((current) => { const next = new URLSearchParams(current); next.set('page', String(last)); return next }, { replace: true })
        })
        .catch((cause: unknown) => { if (!controller.signal.aborted) setLoadError(cause instanceof Error ? cause.message : 'Unable to load payments.') })
        .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    }, 300)
    return () => { window.clearTimeout(timer); controller.abort() }
  }, [revision, page, query, status])
  useEffect(() => {
    const controller = new AbortController()
    setSelected(undefined)
    setActionError('')
    if (selectedId) emsApi.registrations.summary(selectedId, controller.signal).then((value) => {
      if (!controller.signal.aborted) setSelected(value)
    }).catch((cause: unknown) => {
      if (!controller.signal.aborted) setActionError(cause instanceof Error ? cause.message : 'Unable to load registration.')
    })
    return () => controller.abort()
  }, [selectedId, detailRevision])
  const selectedEvent = selected
    ? tournaments.find((event) => event.id === selected.tournamentId)
    : undefined

  const update = (key: string, value: string, fallback = '') => {
    const next = new URLSearchParams(params)
    if (key !== 'page') next.delete('page')
    if (!value || value === fallback) next.delete(key)
    else next.set(key, value)
    setParams(next, { replace: true })
  }

  const openReview = (id: string) => {
    setNote('')
    setActionError('')
    setActionFeedback('')
    const next = new URLSearchParams(params)
    next.set('registration', id)
    setParams(next, { replace: true })
  }

  const closeReview = () => {
    if (reviewing.current) return
    const next = new URLSearchParams(params)
    next.delete('registration')
    setParams(next, { replace: true })
  }

  const rows = ledger.registrations
  const pendingCount = ledger.stats.pending
  const verifiedTotal = ledger.stats.verified
  const rejectedCount = ledger.stats.rejected

  const applyPaymentAction = async (nextStatus: PaymentStatus) => {
    if (!selected || reviewing.current || loading || loadError) return
    if ((nextStatus === 'rejected' || nextStatus === 'refunded') && note.trim().length < 4) {
      setActionError('Add a short review note before rejecting or refunding.')
      return
    }
    reviewing.current = true
    setBusy(true)
    setActionError('')
    setActionFeedback('')
    const result = await reviewPayment(selected.id, nextStatus, note)
    reviewing.current = false
    setBusy(false)
    if (!result.ok) {
      setActionError(result.error ?? 'Unable to update payment.')
      return
    }
    if (result.registration) setSelected(result.registration)
    setRevision((value) => value + 1)
    setActionError('')
    setActionFeedback(`Payment marked ${paymentStatusLabel[nextStatus].toLowerCase()}. ${result.warning ?? ''}`.trim())
    setNote('')
  }

  const applySeatAction = async (nextStatus: 'confirmed' | 'waitlisted' | 'cancelled') => {
    if (!selected || reviewing.current || loading || loadError) return
    reviewing.current = true
    setBusy(true)
    setActionError('')
    setActionFeedback('')
    const result = await setRegistrationStatus(selected.id, nextStatus)
    reviewing.current = false
    setBusy(false)
    if (!result.ok) {
      setActionError(result.error ?? 'Unable to update seat.')
      return
    }
    if (result.registration) setSelected(result.registration)
    setRevision((value) => value + 1)
    setActionError('')
    setActionFeedback(`Seat updated to ${nextStatus}. ${result.warning ?? ''}`.trim())
  }

  return (
    <div className="admin-page">
      <header className="admin-page__head">
        <div>
          <p className="eyebrow">Front desk ledger</p>
          <h1>Event Payments</h1>
          <p>Review submitted payment references and manage tournament seats.</p>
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
          <span className="admin-stat__meta">Needs a reference check</span>
        </article>
        <article className="admin-stat">
          <span className="admin-stat__label">Verified total</span>
          <strong>{loading || loadError ? '—' : formatCurrency(verifiedTotal)}</strong>
          <span className="admin-stat__meta">Verified entry fees</span>
        </article>
        <article className="admin-stat">
          <span className="admin-stat__label">Rejected</span>
          <strong>{loading || loadError ? '—' : String(rejectedCount).padStart(2, '0')}</strong>
          <span className="admin-stat__meta">Reference could not be matched</span>
        </article>
        <article className="admin-stat">
          <span className="admin-stat__label">All records</span>
          <strong>{loading || loadError ? '—' : String(ledger.stats.total).padStart(2, '0')}</strong>
          <span className="admin-stat__meta">Registrations</span>
        </article>
      </section>

      <div className="admin-toolbar">
        <label className="admin-search">
          <svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true">
            <circle cx="6.5" cy="6.5" r="4.5" stroke="currentColor" strokeWidth="1.3" fill="none" />
            <path d="M10 10l4 4" stroke="currentColor" strokeWidth="1.3" />
          </svg>
          <input
            type="search"
            value={query}
            onChange={(event) => update('q', event.target.value)}
            placeholder="Search player, event or reference"
            aria-label="Search event payments"
          />
        </label>
        <label className="select-field">
          <span>Payment</span>
          <select
            value={status}
            onChange={(event) => update('status', event.target.value, 'all')}
          >
            {paymentFilters.map((option) => (
              <option key={option} value={option}>
                {option === 'all' ? 'All statuses' : paymentStatusLabel[option]}
              </option>
            ))}
          </select>
        </label>
        <button type="button" className="btn btn--ghost btn--small" disabled={loading || busy} onClick={() => { setLoading(true); setRevision((value) => value + 1) }}>Refresh event payments</button>
        {!loading && !loadError && <span className="admin-toolbar__count">
          {ledger.total} {ledger.total === 1 ? 'record' : 'records'}
        </span>}
      </div>

      <section className="admin-panel" aria-busy={loading}>
        {loadError ? <div className="admin-empty"><p className="form-error" role="alert">{loadError}</p></div>
          : loading ? <div className="admin-empty" role="status">Loading event payments...</div>
          : rows.length === 0 ? (
          <div className="admin-empty">
            <strong>No payment records match.</strong>
            <span>Try a different status or clear the search.</span>
          </div>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table admin-table--payments">
              <thead>
                <tr>
                  <th>Player</th>
                  <th>Event</th>
                  <th>Method / reference</th>
                  <th>Amount</th>
                  <th>Submitted</th>
                  <th>Payment</th>
                  <th>Seat</th>
                  <th aria-label="Actions" />
                </tr>
              </thead>
              <tbody>
                {rows.map((registration) => {
                  const event = tournaments.find(
                    (item) => item.id === registration.tournamentId,
                  )
                  return (
                    <tr key={registration.id}>
                      <td>
                        <strong>{registration.playerName}</strong>
                        <span className="admin-table__sub">{registration.email}</span>
                      </td>
                      <td>
                        {event?.title ?? 'Event removed'}
                        <span className="admin-table__sub">
                          {event ? statusLabel[event.status] : 'Archived'}
                        </span>
                      </td>
                      <td>
                        {registration.payment.method}
                        <span className="admin-table__sub">
                          {registration.payment.reference}
                        </span>
                      </td>
                      <td>{formatCurrency(registration.entryFee)}{registration.entryFeeOption && <span className="admin-table__sub">{registration.entryFeeOption.label}</span>}</td>
                      <td>{formatDateTime(registration.payment.submittedAt)}</td>
                      <td>
                        <span
                          className={`admin-pill admin-pill--${registration.payment.status}`}
                        >
                          {paymentStatusLabel[registration.payment.status]}
                        </span>
                      </td>
                      <td>
                        <span
                          className={`admin-pill admin-pill--reg-${registration.registrationStatus}`}
                        >
                          {registrationStatusLabel[registration.registrationStatus]}
                        </span>
                      </td>
                      <td className="admin-table__actions">
                        <button
                          type="button"
                          className="text-btn"
                          onClick={() => openReview(registration.id)}
                        >
                          Review
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <nav className="merch-catalog-pagination" aria-label="Payment pages">
        <button type="button" disabled={loading || busy || page <= 1} onClick={() => update('page', String(page - 1))}>Previous</button>
        <span>Page {page} of {Math.max(1, Math.ceil(ledger.total / 25))}</span>
        <button type="button" disabled={loading || busy || page * 25 >= ledger.total} onClick={() => update('page', String(page + 1))}>Next</button>
      </nav>
      {selectedId && !selected && <div role={actionError ? 'alert' : 'status'}>
        {actionError || 'Loading registration...'} {actionError && <button type="button" onClick={() => setDetailRevision((value) => value + 1)}>Retry</button>} <button type="button" onClick={closeReview}>Close</button>
      </div>}
      <Modal
        open={Boolean(selected)}
        onClose={closeReview}
        eyebrow="Payment review"
        title={selected ? selected.playerName : 'Payment'}
        size="wide"
      >
        {selected && (
          <div className="payment-review">
            {loading && <p role="status">Refreshing event payments...</p>}
            {loadError && <p className="form-error" role="alert">{loadError}</p>}
            {busy && <p role="status">Saving review...</p>}
            {actionError && <p className="form-error" role="alert">{actionError}</p>}
            {actionFeedback && <p className="admin-feedback" role="status">{actionFeedback}</p>}
            <div className="payment-review__top">
              <div>
                <span className="payment-review__label">Reference</span>
                <strong>{selected.payment.reference}</strong>
              </div>
              <span className={`admin-pill admin-pill--${selected.payment.status}`}>
                {paymentStatusLabel[selected.payment.status]}
              </span>
            </div>

            <dl className="payment-review__grid">
              <div>
                <dt>Event</dt>
                <dd>
                  {selectedEvent?.title ?? 'Event removed'}
                  {selectedEvent && (
                    <span className={`status status--${selectedEvent.status}`}>
                      <span className="status__dot" aria-hidden="true" />
                      {statusLabel[selectedEvent.status]}
                    </span>
                  )}
                </dd>
              </div>
              <div>
                <dt>Amount due</dt>
                <dd>{formatCurrency(selected.entryFee)}</dd>
              </div>
              {selected.entryFeeOption && <div><dt>Entry option</dt><dd>{selected.entryFeeOption.label}</dd></div>}
              <div>
                <dt>Method</dt>
                <dd>{selected.payment.method}</dd>
              </div>
              <div>
                <dt>Player</dt>
                <dd>
                  @{selected.tag}
                  <span>{selected.email}</span>
                </dd>
              </div>
              <div>
                <dt>Seat status</dt>
                <dd>{registrationStatusLabel[selected.registrationStatus]}</dd>
              </div>
              <div>
                <dt>Submitted</dt>
                <dd>{formatDateTime(selected.payment.submittedAt)}</dd>
              </div>
            </dl>

            <PaymentProofReview key={selected.id} registrationId={selected.id} />

            {selected.payment.note && (
              <div className="payment-review__note">
                <span>Player note</span>
                <p>{selected.payment.note}</p>
              </div>
            )}

            {selectedEvent?.status === 'cancelled' && (
              <p className="admin-feedback admin-feedback--warning">
                This event is cancelled. Verified payments should normally be refunded.
              </p>
            )}

            <div className="payment-review__history">
              <h3>Review trail</h3>
              {selected.payment.history.map((entry, index) => (
                <div className="payment-review__event" key={`${entry.at}-${index}`}>
                  <span className={`payment-review__dot payment-review__dot--${entry.action}`} />
                  <div>
                    <strong>{paymentStatusLabel[entry.action]}</strong>
                    <span>
                      {entry.actor} · {formatDateTime(entry.at)}
                    </span>
                    {entry.note && <p>{entry.note}</p>}
                  </div>
                </div>
              ))}
            </div>

            <div className="payment-review__actions">
              {selected.payment.status === 'pending' && (
                <>
                  <label className="field">
                    <span className="field__label">Review note</span>
                    <textarea
                      rows={3}
                      disabled={busy || loading || Boolean(loadError)}
                      value={note}
                      onChange={(event) => {
                        setNote(event.target.value)
                        setActionError('')
                      }}
                      placeholder="Matched GCash reference and amount."
                    />
                  </label>
                  <div className="modal-actions">
                    <button
                      type="button"
                      className="btn btn--ghost"
                      disabled={busy || loading || Boolean(loadError)}
                      onClick={() => applyPaymentAction('rejected')}
                    >
                      Reject payment
                    </button>
                    <button
                      type="button"
                      className="btn btn--primary"
                      disabled={busy || loading || Boolean(loadError)}
                      onClick={() => applyPaymentAction('verified')}
                    >
                      Verify & confirm seat
                    </button>
                  </div>
                </>
              )}

              {selected.payment.status === 'verified' && (
                <>
                  <div className="payment-review__verified">
                    <span>Verified by {selected.payment.reviewedBy}</span>
                    <strong>{formatDateTime(selected.payment.reviewedAt ?? selected.payment.submittedAt)}</strong>
                  </div>
                  <div className="payment-review__seat-actions">
                    <button
                      type="button"
                      className="btn btn--ghost btn--small"
                      disabled={busy || loading || Boolean(loadError)}
                      onClick={() => applySeatAction('waitlisted')}
                    >
                      Move to waitlist
                    </button>
                    <button
                      type="button"
                      className="btn btn--ghost btn--small"
                      disabled={busy || loading || Boolean(loadError)}
                      onClick={() => applySeatAction('cancelled')}
                    >
                      Cancel seat
                    </button>
                    <button
                      type="button"
                      className="btn btn--ghost btn--small"
                      disabled={busy || loading || Boolean(loadError)}
                      onClick={() => applySeatAction('confirmed')}
                    >
                      Confirm seat
                    </button>
                  </div>
                  <label className="field">
                    <span className="field__label">Refund note</span>
                    <textarea
                      rows={2}
                      disabled={busy || loading || Boolean(loadError)}
                      value={note}
                      onChange={(event) => {
                        setNote(event.target.value)
                        setActionError('')
                      }}
                      placeholder="Add a note before refunding."
                    />
                  </label>
                  <button
                    type="button"
                    className="btn btn--danger"
                    disabled={busy || loading || Boolean(loadError)}
                    onClick={() => applyPaymentAction('refunded')}
                  >
                    Record refund
                  </button>
                </>
              )}

              {(selected.payment.status === 'rejected' ||
                selected.payment.status === 'refunded') && (
                <p className="payment-review__closed">
                  This payment is closed. {selected.payment.reviewNote}
                </p>
              )}
            </div>

            <div className="modal-actions">
              <button type="button" className="btn btn--ghost" disabled={busy} onClick={closeReview}>
                Close
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
