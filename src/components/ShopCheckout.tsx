import { useRef, useState, type FormEvent } from 'react'
import { PaymentProofUpload } from './PaymentProof'
import { emsApi } from '../lib/api'
import { formatCurrency } from '../lib/format'
import { orderItemKey, orderTotal, shopPaymentMethods, type OrderItem, type OrderReceipt } from '../lib/shopOrders'
import type { PaymentMethod } from '../types'

export function ShopCheckout({ items, onQuantityChange, onComplete, onBusyChange }: {
  items: OrderItem[]
  onQuantityChange: (key: string, quantity: number) => void
  onComplete: (receipt: OrderReceipt) => void
  onBusyChange: (busy: boolean) => void
}) {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [method, setMethod] = useState<PaymentMethod>('Digital')
  const [paymentProof, setPaymentProof] = useState('')
  const [reference, setReference] = useState('')
  const [note, setNote] = useState('')
  const [consent, setConsent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const submission = useRef<{ signature: string; key: string } | null>(null)
  const submitting = useRef(false)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (submitting.current || !items.length) return
    if (!paymentProof) { setError('Upload your payment screenshot before submitting.'); return }
    const payload = { name: name.trim(), email: email.trim(), phone: phone.trim(), method,
      reference: reference.trim(), paymentProof, note: note.trim(), consent,
      items: items.map(({ kind, id, quantity, unitPrice }) => ({ kind, id, quantity, unitPrice })) }
    const signature = JSON.stringify(payload)
    const attempt = submission.current?.signature === signature
      ? submission.current
      : { signature, key: crypto.randomUUID() }
    submission.current = attempt
    submitting.current = true
    setBusy(true)
    onBusyChange(true)
    setError('')
    try {
      const { order } = await emsApi.orders.create({ ...payload, requestKey: attempt.key })
      onComplete(order)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to submit order.')
    } finally {
      submitting.current = false
      setBusy(false)
      onBusyChange(false)
    }
  }

  return <form className="reg-form shop-checkout" onSubmit={submit}>
    <p>Cafe pickup at Decked Out Cafe. Staff will review your payment before confirming your order. Stock is allocated when payment is verified.</p>
    <fieldset disabled={busy}>
      <legend className="sr-only">Order and payment details</legend>
      <div className="shop-cart-items">
        {items.map((item) => <div className="shop-cart-item" key={orderItemKey(item)}>
          <div><strong>{item.name}</strong><p>{formatCurrency(item.unitPrice)} each · {item.kind === 'singles' ? 'Single' : 'Merchandise'}</p></div>
          <label className="field"><span className="field__label">Quantity</span><input type="number" min="1" max="99" required aria-label={`Quantity for ${item.name}`} value={item.quantity} onChange={(event) => onQuantityChange(orderItemKey(item), Math.max(1, Math.min(99, Number(event.target.value) || 1)))} /></label>
          <strong>{formatCurrency(Math.round(item.unitPrice * 100) * item.quantity / 100)}</strong>
          <button type="button" className="text-btn" onClick={() => onQuantityChange(orderItemKey(item), 0)} aria-label={`Remove ${item.name}`}>Remove</button>
        </div>)}
      </div>
      {!items.length && <p>Your cart is empty. Add an item from the shop.</p>}
      <div className="reg-form__section"><strong>Order total</strong><span className="reg-form__amount">{formatCurrency(orderTotal(items))}</span></div>
      <div className="field-row">
        <label className="field"><span className="field__label">Full name</span><input required minLength={2} maxLength={160} autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} /></label>
        <label className="field"><span className="field__label">Confirmation email</span><input type="email" required maxLength={254} autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} /><span className="field__hint">We will email your order confirmation here after payment verification.</span></label>
      </div>
      <label className="field"><span className="field__label">Contact number</span><input type="tel" required minLength={7} maxLength={40} autoComplete="tel" value={phone} onChange={(event) => setPhone(event.target.value)} /></label>
      <div className="field-row">
        <label className="field"><span className="field__label">Payment method</span><select value={method} onChange={(event) => setMethod(event.target.value as PaymentMethod)}>{shopPaymentMethods.map((value) => <option key={value}>{value}</option>)}</select></label>
        <label className="field"><span className="field__label">Payment reference</span><input required minLength={5} maxLength={160} value={reference} onChange={(event) => setReference(event.target.value)} /></label>
      </div>
      <p className="reg-form__section-copy">Confirm payment details and availability with the cafe, then submit your payment reference and screenshot. Digital and card payments require admin or staff verification. This form does not charge your account.</p>
      <PaymentProofUpload value={paymentProof} onChange={setPaymentProof} disabled={busy} />
      <label className="field"><span className="field__label">Note (optional)</span><textarea maxLength={2000} rows={3} value={note} onChange={(event) => setNote(event.target.value)} /></label>
      <label className="check-field"><input type="checkbox" required checked={consent} onChange={(event) => setConsent(event.target.checked)} /><span>I confirm my order and payment details are accurate. I understand this is a pickup request pending staff review and stock confirmation.</span></label>
      {error && <p className="form-error" role="alert">{error}</p>}
      <button className="btn btn--primary" disabled={busy || !items.length || !paymentProof}>{busy ? 'Submitting order…' : 'Submit order for review'}</button>
    </fieldset>
  </form>
}
