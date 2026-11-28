import { useEffect, useRef, useState } from 'react'
import { photoBudgetError } from '../lib/productPhotos'
import '../styles/product-gallery.css'

export function ProductPhotoEditor({ cover, photos, onChange, onBusyChange }: {
  cover: string
  photos: string[]
  onChange: (photos: string[]) => void
  onBusyChange: (busy: boolean) => void
}) {
  const [url, setUrl] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const mounted = useRef(true)
  useEffect(() => { mounted.current = true; return () => { mounted.current = false } }, [])

  const append = (images: string[]) => {
    const next = [...new Set([...photos, ...images])]
    const problem = photoBudgetError(cover, next)
    if (problem) { setError(problem); return }
    onChange(next)
    setError('')
    setUrl('')
  }

  return <fieldset className="product-photo-editor" disabled={busy}>
    <legend>Additional photos ({photos.length}/5)</legend>
    <p>Show other angles, packaging, or the front and back of a single. The first extra photo is the hover preview.</p>
    <label className="field"><span className="field__label">Additional photo URL</span>
      <input type="url" value={url} maxLength={2048} onChange={(event) => setUrl(event.target.value)} placeholder="https://…" />
    </label>
    <button type="button" className="btn btn--ghost btn--small" disabled={photos.length >= 5 || !url.trim()} onClick={() => {
      try {
        const parsed = new URL(url.trim())
        if (!['http:', 'https:'].includes(parsed.protocol) || parsed.username || parsed.password) throw new Error()
        append([url.trim()])
      } catch { setError('Enter a full http or https image URL.') }
    }}>Add photo URL</button>
    <label className="field"><span className="field__label">Upload additional photos</span>
      <input type="file" multiple accept="image/jpeg,image/png,image/webp,image/gif" disabled={photos.length >= 5}
        onChange={async (event) => {
          const files = Array.from(event.target.files ?? [])
          event.target.value = ''
          if (!files.length) return
          if (files.length + photos.length > 5) { setError('Add up to five additional photos.'); return }
          if (files.some((file) => !['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type) || !file.size || file.size > 4 * 1024 * 1024)) {
            setError('Choose JPG, PNG, WebP or GIF files up to 4 MB each.'); return
          }
          setBusy(true)
          onBusyChange(true)
          try {
            const images = await Promise.all(files.map((file) => new Promise<string>((resolve, reject) => {
              const reader = new FileReader()
              reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('Unable to read photo.'))
              reader.onerror = () => reject(new Error('Unable to read photo. Please try again.'))
              reader.readAsDataURL(file)
            })))
            if (mounted.current) append(images)
          } catch (cause) {
            if (mounted.current) setError(cause instanceof Error ? cause.message : 'Unable to load photos.')
          } finally {
            if (mounted.current) { setBusy(false); onBusyChange(false) }
          }
        }} />
    </label>
    <small>Up to 4 MB each. Use smaller photos if the combined gallery exceeds the upload limit.</small>
    {busy && <p role="status">Reading photos…</p>}
    {error && <p className="form-error" role="alert">{error}</p>}
    <div className="product-photo-editor__photos">
      {photos.map((photo, index) => <div key={`${index}-${photo}`}>
        <img src={photo} alt={`Additional product photo ${index + 1}`} />
        <button type="button" className="text-btn" disabled={index === 0} onClick={() => {
          const next = [...photos]; [next[index - 1], next[index]] = [next[index], next[index - 1]]; onChange(next)
        }}>Move earlier</button>
        <button type="button" className="text-btn" aria-label={`Remove additional photo ${index + 1}`} onClick={() => onChange(photos.filter((_, position) => position !== index))}>Remove</button>
      </div>)}
    </div>
  </fieldset>
}
