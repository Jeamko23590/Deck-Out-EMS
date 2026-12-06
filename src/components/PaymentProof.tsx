import { useEffect, useRef, useState } from 'react'
import { emsApi } from '../lib/api'

export function PaymentProofUpload({ value, onChange, disabled = false }: {
  value: string
  onChange: (value: string) => void
  disabled?: boolean
}) {
  const [error, setError] = useState('')
  const [reading, setReading] = useState(false)
  const attempt = useRef(0)

  return <div className="field">
    <label>
      <span className="field__label">Payment screenshot (required)</span>
      <input type="file" accept="image/png,image/jpeg,image/webp" disabled={disabled}
        onChange={(event) => {
          const version = ++attempt.current
          const file = event.target.files?.[0]
          onChange('')
          setError('')
          setReading(false)
          if (!file) return
          if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 4 * 1024 * 1024 || !file.size) {
            setError('Choose a PNG, JPEG or WebP image up to 4 MB.')
            event.target.value = ''
            return
          }
          setReading(true)
          const reader = new FileReader()
          reader.onload = () => {
            if (version !== attempt.current) return
            setReading(false)
            if (typeof reader.result === 'string') onChange(reader.result)
          }
          reader.onerror = () => {
            if (version !== attempt.current) return
            setReading(false)
            setError('Unable to read this image. Please choose it again.')
          }
          reader.readAsDataURL(file)
        }} />
    </label>
    <small>PNG, JPEG or WebP, up to 4 MB. Show the amount and transaction reference. Hide full card numbers, security codes and unrelated account details.</small>
    {reading && <span role="status">Reading screenshot…</span>}
    {error && <span className="field__error" role="alert">{error}</span>}
    {value && <img src={value} alt="Selected payment screenshot" style={{ maxWidth: '100%', maxHeight: 320, objectFit: 'contain' }} />}
  </div>
}

export function PaymentProofReview({ value, registrationId, orderId }: { value?: string; registrationId?: string; orderId?: string }) {
  const [proof, setProof] = useState(value)
  const [loading, setLoading] = useState(Boolean(registrationId || orderId))
  const [error, setError] = useState('')
  const [revision, setRevision] = useState(0)
  useEffect(() => {
    setProof(value)
    setError('')
    if (!registrationId && !orderId) { setLoading(false); return }
    const controller = new AbortController()
    setLoading(true)
    void (orderId ? emsApi.orders.get(orderId, controller.signal).then((order) => order.paymentProof)
      : emsApi.registrations.get(registrationId!, controller.signal).then((registration) => registration.payment.paymentProof)).then((source) => {
      if (!controller.signal.aborted) setProof(source)
    }).catch((cause: unknown) => {
      if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : 'Unable to load screenshot.')
    }).finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [registrationId, orderId, value, revision])
  if (loading) return <p role="status">Loading payment screenshot...</p>
  if (error) return <div role="alert">{error} <button type="button" onClick={() => setRevision((value) => value + 1)}>Retry screenshot</button></div>
  return <section>
    <h3>Payment screenshot</h3>
    {proof ? <>
      <img src={proof} alt="Customer payment screenshot for verification" style={{ display: 'block', maxWidth: '100%', maxHeight: 560, objectFit: 'contain' }} />
      <a href={proof} download="payment-screenshot" className="text-btn">Download screenshot</a>
    </> : <p>No screenshot was attached to this existing payment.</p>}
  </section>
}
