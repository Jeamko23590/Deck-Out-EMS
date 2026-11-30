import { useEffect, useRef, useState } from 'react'
import { photoBudgetError } from '../lib/productPhotos'
import { useProductImageCrop } from '../hooks/useProductImageCrop'
import '../styles/product-gallery.css'

export function ProductPhotoEditor({ cover, photos, onChange, onBusyChange, cropRatio }: {
  cropRatio: number
  cover: string
  photos: string[]
  onChange: (photos: string[]) => void
  onBusyChange: (busy: boolean) => void
}) {
  const [url, setUrl] = useState('')
  const { cropImage, cropDialog } = useProductImageCrop(cropRatio)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [imageMode, setImageMode] = useState<'url' | 'upload'>('upload')
  const [isDragging, setIsDragging] = useState(false)
  const imageInput = useRef<HTMLInputElement>(null)
  const reading = useRef(false)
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

  const cropExistingPhoto = async (index: number) => {
    if (reading.current) return
    reading.current = true
    setBusy(true)
    onBusyChange(true)
    try {
      const cropped = await cropImage(photos[index])
      if (!cropped || !mounted.current) return
      const next = photos.map((photo, position) => position === index ? cropped : photo)
      const problem = photoBudgetError(cover, next)
      if (problem) { setError(problem); return }
      onChange(next)
      setError('')
    } finally {
      reading.current = false
      if (mounted.current) { setBusy(false); onBusyChange(false) }
    }
  }

  const uploadFiles = async (files: File[]) => {
          if (!files.length || reading.current) return
          if (files.length + photos.length > 5) { setError('Add up to five additional photos.'); return }
          if (files.some((file) => !['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type) || !file.size || file.size > 4 * 1024 * 1024)) {
            setError('Choose JPG, PNG, WebP or GIF files up to 4 MB each.'); return
          }
          reading.current = true
          setBusy(true)
          onBusyChange(true)
          try {
            const images = await Promise.all(files.map((file) => new Promise<string>((resolve, reject) => {
              const reader = new FileReader()
              reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('Unable to read photo.'))
              reader.onerror = () => reject(new Error('Unable to read photo. Please try again.'))
              reader.readAsDataURL(file)
            })))
            const cropped: string[] = []
            for (const image of images) {
              if (!mounted.current) return
              const result = await cropImage(image)
              if (!result || !mounted.current) return
              cropped.push(result)
            }
            append(cropped)
          } catch (cause) {
            if (mounted.current) setError(cause instanceof Error ? cause.message : 'Unable to load photos.')
          } finally {
            reading.current = false
            if (mounted.current) { setBusy(false); onBusyChange(false) }
          }
  }

  return <>{cropDialog}<details className="product-photo-editor">
    <summary>
      <span>Additional photos <span className="product-photo-editor__count">({photos.length}/5)</span><small>Optional</small></span>
      <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="m4 6 4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.5" /></svg>
    </summary>
    <fieldset className="product-photo-editor__content" disabled={busy}>
      <legend className="sr-only">Additional product photos</legend>
      <p>Show other angles, packaging, or the front and back of a single. The first extra photo is the hover preview.</p>
      <div className="merch-image-mode" role="group" aria-label="Choose additional photo source">
        <button type="button" aria-pressed={imageMode === 'url'} className={imageMode === 'url' ? 'is-active' : ''} onClick={() => setImageMode('url')}>Image URL</button>
        <button type="button" aria-pressed={imageMode === 'upload'} className={imageMode === 'upload' ? 'is-active' : ''} onClick={() => setImageMode('upload')}>Upload images</button>
      </div>
      {imageMode === 'url' ? <>
        <label className="field"><span className="field__label">Additional photo URL</span>
          <input type="text" inputMode="url" value={url} maxLength={2048} onChange={(event) => setUrl(event.target.value)} placeholder="https://..." />
        </label>
        <button type="button" className="btn btn--ghost btn--small" disabled={photos.length >= 5 || !url.trim()} onClick={() => {
          try {
            const parsed = new URL(url.trim())
            if (!['http:', 'https:'].includes(parsed.protocol) || parsed.username || parsed.password) throw new Error()
            append([url.trim()])
          } catch { setError('Enter a full http or https image URL.') }
        }}>Add photo URL</button>
      </> : <>
        <input ref={imageInput} className="merch-image-input" type="file" multiple accept="image/jpeg,image/png,image/webp,image/gif" disabled={photos.length >= 5}
          tabIndex={-1} aria-label="Upload additional photos"
          onChange={(event) => {
            const files = Array.from(event.target.files ?? [])
            event.target.value = ''
            void uploadFiles(files)
          }} />
        <button type="button" className={`merch-image-drop${isDragging ? ' is-dragging' : ''}`} disabled={photos.length >= 5}
          onClick={() => imageInput.current?.click()}
          onDragOver={(event) => { event.preventDefault(); if (!busy && photos.length < 5) setIsDragging(true) }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(event) => { event.preventDefault(); setIsDragging(false); if (!busy) void uploadFiles(Array.from(event.dataTransfer.files)) }}>
          <strong>{photos.length >= 5 ? 'All five photo slots are filled' : 'Drop images here or browse files'}</strong>
          <span>JPG, PNG, WebP, or GIF &middot; up to 4 MB each</span>
        </button>
      </>}
      <span className="field__hint">Add up to five extra photos. Use smaller images if the combined gallery exceeds the upload limit.</span>
    {busy && <p role="status">Reading photos…</p>}
    {error && <p className="form-error" role="alert">{error}</p>}
    <div className="product-photo-editor__photos">
      {photos.map((photo, index) => <div key={`${index}-${photo}`}>
        <button type="button" className="product-recrop-trigger" aria-label={`Crop additional photo ${index + 1}`} aria-haspopup="dialog" onClick={() => void cropExistingPhoto(index)}>
          <img src={photo} alt={`Additional product photo ${index + 1}`} />
          <span>Click to crop</span>
        </button>
        <button type="button" className="text-btn" disabled={index === 0} onClick={() => {
          const next = [...photos]; [next[index - 1], next[index]] = [next[index], next[index - 1]]; onChange(next)
        }}>Move earlier</button>
        <button type="button" className="text-btn" aria-label={`Remove additional photo ${index + 1}`} onClick={() => onChange(photos.filter((_, position) => position !== index))}>Remove</button>
      </div>)}
    </div>
    </fieldset>
  </details></>
}
