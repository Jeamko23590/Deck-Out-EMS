import { useState, type FormEvent } from 'react'
import type { PaymentMethod, Registration, Tournament } from '../types'
import { formatCurrency, formatDateTime } from '../lib/format'
import { PaymentProofUpload } from './PaymentProof'
import { useApp } from '../context/AppContext'
import { EntryFeeSelector } from './EntryFeeSelector'

type FormState = {
  entryFeeOptionId: string
  name: string
  email: string
  tag: string
  paymentProof: string
  method: PaymentMethod
  reference: string
  note: string
  consent: boolean
}

const initialForm: FormState = {
  entryFeeOptionId: '',
  name: '',
  email: '',
  tag: '',
  method: 'Digital',
  paymentProof: '',
  reference: '',
  note: '',
  consent: false,
}

const paymentMethods: PaymentMethod[] = ['Digital', 'Card']

export function RegistrationForm({
  tournament,
  onClose,
  initialEntryFeeOptionId = '',
}: {
  tournament: Tournament
  onClose: () => void
  initialEntryFeeOptionId?: string
}) {
  const { registerForTournament } = useApp()
  const [form, setForm] = useState<FormState>(() => ({ ...initialForm, entryFeeOptionId: initialEntryFeeOptionId }))
  const [errors, setErrors] = useState<Partial<Record<keyof FormState, string>>>({})
  const [status, setStatus] = useState<'idle' | 'submitting'>('idle')
  const [submitError, setSubmitError] = useState('')
  const [registration, setRegistration] = useState<Registration | null>(null)
  const feeOptions = tournament.entryFeeOptions ?? []
  const selectedOption = feeOptions.find((option) => option.id === form.entryFeeOptionId)
  const entryFee = selectedOption?.amount ?? tournament.entryFee

  const update = <Key extends keyof FormState>(key: Key, value: FormState[Key]) => {
    setForm((current) => ({ ...current, [key]: value }))
    setErrors((current) => ({ ...current, [key]: undefined }))
    setSubmitError('')
  }

  const validate = (): boolean => {
    const next: Partial<Record<keyof FormState, string>> = {}
    if (feeOptions.length && !selectedOption) next.entryFeeOptionId = 'Choose an entrance fee option.'
    if (form.name.trim().length < 2) next.name = 'Enter your full name.'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.email.trim())) {
      next.email = 'Enter a valid email address.'
    }
    if (form.tag.trim().length < 3) next.tag = 'Gamer tag must be at least 3 characters.'
    if (form.reference.trim().length < 5) {
      next.reference = 'Enter the reference number from your payment.'
    }
    if (!form.paymentProof) next.paymentProof = 'Upload your payment screenshot.'
    if (!form.consent) next.consent = 'Confirm the entry and payment reference details are accurate.'
    setErrors(next)
    return Object.keys(next).length === 0
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!validate()) return
    setStatus('submitting')
    const result = await registerForTournament({
      tournamentId: tournament.id,
      entryFeeOptionId: selectedOption?.id,
      expectedEntryFee: entryFee,
      name: form.name,
      email: form.email,
      tag: form.tag,
      method: form.method,
      paymentProof: form.paymentProof,
      reference: form.reference,
      note: form.note,
    })
    setStatus('idle')
    if (!result.ok || !result.registration) {
      setSubmitError(result.error ?? 'Unable to save this registration.')
      return
    }
    setRegistration(result.registration)
  }

  if (registration) {
    return (
      <div className="reg-success" role="status">
        <div className="reg-success__mark" aria-hidden="true">
          <svg width="26" height="26" viewBox="0 0 26 26" fill="none">
            <path d="M5 13.5 10.5 19 21 7.5" stroke="currentColor" strokeWidth="2" />
          </svg>
        </div>
        <p className="eyebrow">Entry submitted · payment pending</p>
        <h3>Seat requested, {form.name.trim().split(' ')[0]}.</h3>
        <p className="reg-success__copy">
          Your entry for <strong>{tournament.title}</strong> is in the Admin review queue. A
          staff member will verify the reference and screenshot before confirming your seat.
        </p>
        <div className="reg-success__code">
          <span>Registration reference</span>
          <strong>{registration.reference}</strong>
        </div>
        <dl className="reg-success__facts">
          <div>
            <dt>Event</dt>
            <dd>{tournament.title}</dd>
          </div>
          <div>
            <dt>Date</dt>
            <dd>{formatDateTime(tournament.start)}</dd>
          </div>
          <div>
            <dt>Entry fee</dt>
            <dd>{formatCurrency(registration.entryFee)}</dd>
          </div>
          {registration.entryFeeOption && <div><dt>Entry option</dt><dd>{registration.entryFeeOption.label}</dd></div>}
          <div>
            <dt>Payment</dt>
            <dd>
              {registration.payment.method} · pending review
            </dd>
          </div>
        </dl>
        <div className="reg-note">
          <strong>Awaiting staff review</strong>
          <span>Your registration and payment reference are saved for event staff.</span>
        </div>
        <button type="button" className="btn btn--primary" onClick={onClose}>
          Back to events
        </button>
      </div>
    )
  }

  return (
    <form className="reg-form" onSubmit={submit} noValidate>
      <div className="reg-form__banner">
        <div>
          <span>Registering for</span>
          <strong>{tournament.title}</strong>
        </div>
        <div className="reg-form__banner-meta">
          <span>{formatDateTime(tournament.start)}</span>
          <span>
            {tournament.location} · {feeOptions.length && !selectedOption ? 'Choose an entry option below' : `${formatCurrency(entryFee)} entry`}
          </span>
        </div>
      </div>

      <div className="field-row">
        <label className="field">
          <span className="field__label">Full name</span>
          <input
            type="text"
            value={form.name}
            onChange={(event) => update('name', event.target.value)}
            aria-invalid={Boolean(errors.name)}
            autoComplete="name"
            placeholder="Mika Reyes"
          />
          {errors.name && <span className="field__error">{errors.name}</span>}
        </label>
        <label className="field">
          <span className="field__label">Confirmation email</span>
          <input
            type="email"
            required
            maxLength={254}
            value={form.email}
            onChange={(event) => update('email', event.target.value)}
            aria-invalid={Boolean(errors.email)}
            autoComplete="email"
            placeholder="mika@example.com"
          />
          <span className="field__hint">We will email your event confirmation here after payment verification and seat confirmation.</span>
          {errors.email && <span className="field__error">{errors.email}</span>}
        </label>
      </div>

      <div>
        <label className="field">
          <span className="field__label">Gamer tag</span>
          <input
            type="text"
            value={form.tag}
            onChange={(event) => update('tag', event.target.value)}
            aria-invalid={Boolean(errors.tag)}
            placeholder="SPINSTAR"
          />
          {errors.tag && <span className="field__error">{errors.tag}</span>}
        </label>
      </div>

      {feeOptions.length > 0 && (
        <EntryFeeSelector options={feeOptions} value={form.entryFeeOptionId}
          onChange={(id) => update('entryFeeOptionId', id)} disabled={status === 'submitting'} error={errors.entryFeeOptionId} />
      )}

      <div className="reg-form__section">
        <div>
          <p className="eyebrow">Payment details</p>
          <p className="reg-form__section-copy">
            {feeOptions.length && !selectedOption ? 'Choose an entry option to see your payment amount.' : `Submit the reference for your ${formatCurrency(entryFee)} entry payment.`}
          </p>
        </div>
        <span className="reg-form__amount">{feeOptions.length && !selectedOption ? '—' : formatCurrency(entryFee)}</span>
      </div>

      <div className="field-row">
        <label className="field">
          <span className="field__label">Payment method</span>
          <select
            value={form.method}
            onChange={(event) => update('method', event.target.value as PaymentMethod)}
          >
            {paymentMethods.map((method) => (
              <option key={method} value={method}>
                {method}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span className="field__label">Reference number</span>
          <input
            type="text"
            value={form.reference}
            onChange={(event) => update('reference', event.target.value)}
            aria-invalid={Boolean(errors.reference)}
            placeholder="GC-8842190"
          />
          {errors.reference && <span className="field__error">{errors.reference}</span>}
        </label>
      </div>

      <PaymentProofUpload value={form.paymentProof} onChange={(value) => update('paymentProof', value)} disabled={status === 'submitting'} />
      {errors.paymentProof && <span className="field__error">{errors.paymentProof}</span>}

      <label className="field">
        <span className="field__label">Payment note <em>optional</em></span>
        <textarea
          rows={3}
          value={form.note}
          onChange={(event) => update('note', event.target.value)}
          placeholder="Anything the counter team should know about this payment."
        />
      </label>

      <label className={`check-field ${errors.consent ? 'has-error' : ''}`}>
        <input
          type="checkbox"
          checked={form.consent}
          onChange={(event) => update('consent', event.target.checked)}
        />
        <span>
          I confirm the payment reference is accurate and understand my entry will wait in the Admin
          review queue until staff verifies it. Once approved, my player name and tag will appear
          in the event’s public player list.
        </span>
      </label>
      {errors.consent && <span className="field__error">{errors.consent}</span>}
      {submitError && (
        <p className="form-error" role="alert">
          {submitError}
        </p>
      )}

      <div className="modal-actions">
        <button type="button" className="btn btn--ghost" onClick={onClose}>
          Cancel
        </button>
        <button type="submit" className="btn btn--primary" disabled={status === 'submitting' || !form.paymentProof || Boolean(feeOptions.length && !selectedOption)}>
          {status === 'submitting' ? 'Submitting entry…' : feeOptions.length && !selectedOption ? 'Choose an entry option' : `Submit entry · ${formatCurrency(entryFee)}`}
        </button>
      </div>
    </form>
  )
}
