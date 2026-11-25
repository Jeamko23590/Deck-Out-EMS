import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { BrandLogo } from '../../components/BrandLogo'
import { useApp } from '../../context/AppContext'
import { usePageTitle } from '../../hooks/usePageTitle'
import { ApiError } from '../../lib/api'

export function AdminLoginPage() {
  usePageTitle('Staff access')
  const { isAdmin, login } = useApp()
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const submittingRef = useRef(false)
  const [retryAt, setRetryAt] = useState(0)
  const [remainingSeconds, setRemainingSeconds] = useState(0)

  useEffect(() => {
    if (!retryAt) return
    const update = () => {
      const remaining = Math.max(0, Math.ceil((retryAt - Date.now()) / 1000))
      setRemainingSeconds(remaining)
      if (!remaining) {
        setRetryAt(0)
        setError('The wait period has ended. You can try signing in again.')
      }
    }
    update()
    const timer = window.setInterval(update, 1000)
    return () => window.clearInterval(timer)
  }, [retryAt])

  if (isAdmin) return <Navigate to="/admin" replace />

  const destination =
    (location.state as { from?: string } | null)?.from ?? '/admin'

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (submittingRef.current || retryAt > Date.now()) return
    submittingRef.current = true
    setSubmitting(true)
    setError('')
    try {
      if (await login(email.trim(), password)) navigate(destination, { replace: true })
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to sign in. Please try again.')
      if (cause instanceof ApiError && cause.status === 429 && cause.retryAfterSeconds) {
        setRetryAt(Date.now() + cause.retryAfterSeconds * 1000)
        setRemainingSeconds(cause.retryAfterSeconds)
      }
    } finally {
      submittingRef.current = false
      setSubmitting(false)
    }
  }

  return (
    <main id="main" className="admin-login">
      <div className="admin-login__brand">
        <Link to="/" aria-label="Decked Out Cafe home">
          <BrandLogo />
        </Link>
        <span>STAFF WORKSPACE</span>
      </div>

      <div className="admin-login__grid">
        <section className="admin-login__panel">
          <p className="eyebrow">Front desk access</p>
          <h1>
            Run the room.
            <br />
            <span>Keep the meta moving.</span>
          </h1>
          <p className="admin-login__lede">
            Manage the event calendar, publish tournament nights and verify entry payments from one
            focused workspace.
          </p>

          <form className="admin-login__form" onSubmit={submit} aria-busy={submitting} aria-describedby={error ? 'login-error' : undefined}>
            <label className="field">
              <span className="field__label">Email</span>
              <input
                type="email"
                required
                disabled={submitting}
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value)
                  if (!retryAt) setError('')
                }}
                autoComplete="username"
                placeholder="admin@deckout.cafe"
              />
            </label>
            <label className="field">
              <span className="field__label">Password</span>
              <input
                type="password"
                required
                disabled={submitting}
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value)
                  if (!retryAt) setError('')
                }}
                autoComplete="current-password"
                placeholder="Enter your password"
              />
            </label>
            {error && (
              <p id="login-error" className="form-error" role="alert">
                {error}
              </p>
            )}
            <button type="submit" className="btn btn--primary" disabled={submitting || remainingSeconds > 0}>
              {submitting ? 'Signing in…' : remainingSeconds > 0 ? `Try again in ${Math.floor(remainingSeconds / 60)}:${String(remainingSeconds % 60).padStart(2, '0')}` : 'Enter workspace'}
              <span className="btn__arrow" aria-hidden="true">
                →
              </span>
            </button>
          </form>


          <Link to="/" className="admin-login__back">
            ← Return to the public site
          </Link>
        </section>

        <aside className="admin-login__visual">
          <div className="admin-login__visual-inner">
            <span className="admin-login__number">07</span>
            <p className="eyebrow">Tonight at the cafe</p>
            <h2>Doors open at six. The queue starts earlier.</h2>
            <div className="admin-login__board">
              <div>
                <span>EVENTS LIVE</span>
                <strong>01</strong>
              </div>
              <div>
                <span>PAYMENTS TO REVIEW</span>
                <strong>02</strong>
              </div>
              <div>
                <span>SEASON</span>
                <strong>2026</strong>
              </div>
            </div>
            <p className="admin-login__note">
              Sign in with an active administrator account from the POS staff directory.
            </p>
          </div>
        </aside>
      </div>
    </main>
  )
}
