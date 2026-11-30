import { useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { Modal } from './ui/Modal'
import '../styles/product-image-cropper.css'

type Crop = { x: number; y: number; width: number }
type Corner = 'nw' | 'ne' | 'sw' | 'se'
const corners: Corner[] = ['nw', 'ne', 'sw', 'se']
const cornerLabels = { nw: 'top left', ne: 'top right', sw: 'bottom left', se: 'bottom right' }
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value))

function imageWorkspace(image: HTMLImageElement, ratio: number) {
  const fitWidth = Math.max(image.naturalWidth, image.naturalHeight * ratio)
  const width = fitWidth * 1.5
  const height = width / ratio
  return { width, height, fitWidth, imageX: (width - image.naturalWidth) / 2, imageY: (height - image.naturalHeight) / 2 }
}

function initialCrop(image: HTMLImageElement, ratio: number): Crop {
  const space = imageWorkspace(image, ratio)
  return { x: (space.width - space.fitWidth) / 2, y: (space.height - space.fitWidth / ratio) / 2, width: space.fitWidth }
}

export function ProductImageCropper({ source, ratio, onComplete }: {
  source: string
  ratio: number
  onComplete: (image: string | null) => void
}) {
  const stage = useRef<HTMLDivElement>(null)
  const helpId = useId()
  const [image, setImage] = useState<HTMLImageElement | null>(null)
  const [crop, setCrop] = useState<Crop>({ x: 0, y: 0, width: 1 })
  const [error, setError] = useState('')
  const space = image ? imageWorkspace(image, ratio) : null
  const drag = useRef<{ x: number; y: number; crop: Crop; corner?: Corner; pointerId: number } | null>(null)

  useEffect(() => {
    let active = true
    const loaded = new Image()
    if (/^https?:\/\//i.test(source)) loaded.crossOrigin = 'anonymous'
    loaded.onload = () => { if (active) { setImage(loaded); setCrop(initialCrop(loaded, ratio)) } }
    loaded.onerror = () => { if (active) setError('Unable to open this image for cropping. If it is hosted elsewhere, download it and upload the file instead.') }
    loaded.src = source
    return () => { active = false }
  }, [source, ratio])

  const adjust = (start: Crop, dx: number, dy: number, corner?: Corner) => {
    if (!image || !space) return
    if (!corner) {
      setCrop({ ...start, x: clamp(start.x + dx, 0, space.width - start.width),
        y: clamp(start.y + dy, 0, space.height - start.width / ratio) })
      return
    }
    // Resize around the opposite corner, keeping the display ratio locked.
    const sx = corner.endsWith('e') ? 1 : -1
    const sy = corner.startsWith('s') ? 1 : -1
    const anchorX = start.x + (sx < 0 ? start.width : 0)
    const anchorY = start.y + (sy < 0 ? start.width / ratio : 0)
    const maxWidth = Math.min(sx > 0 ? space.width - anchorX : anchorX,
      (sy > 0 ? space.height - anchorY : anchorY) * ratio)
    const minWidth = Math.min(maxWidth, Math.min(image.naturalWidth, image.naturalHeight * ratio) * 0.1)
    const width = clamp(start.width + (sx * dx + sy * dy / ratio) / (1 + 1 / (ratio * ratio)), minWidth, maxWidth)
    setCrop({ x: anchorX - (sx < 0 ? width : 0), y: anchorY - (sy < 0 ? width / ratio : 0), width })
  }

  const begin = (event: PointerEvent<HTMLButtonElement>, corner?: Corner) => {
    if (event.button !== 0 || drag.current) return
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = { x: event.clientX, y: event.clientY, crop, corner, pointerId: event.pointerId }
  }
  const move = (event: PointerEvent<HTMLButtonElement>) => {
    const current = drag.current
    const bounds = stage.current?.getBoundingClientRect()
    if (!current || !bounds || !space || event.pointerId !== current.pointerId) return
    adjust(current.crop, (event.clientX - current.x) * space.width / bounds.width,
      (event.clientY - current.y) * space.height / bounds.height, current.corner)
  }
  const keyboard = (event: KeyboardEvent<HTMLButtonElement>, corner?: Corner) => {
    if (!image || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return
    event.preventDefault()
    const step = Math.max(1, image.naturalWidth / 200) * (event.shiftKey ? 5 : 1)
    adjust(crop, event.key === 'ArrowLeft' ? -step : event.key === 'ArrowRight' ? step : 0,
      event.key === 'ArrowUp' ? -step : event.key === 'ArrowDown' ? step : 0, corner)
  }

  return <Modal open onClose={() => onComplete(null)} title="Crop product photo" eyebrow="Display preview">
    <div className="product-image-cropper">
      <p id={helpId}>Drag the box to move it or a corner to resize. Expand into the black space to keep the whole photo. Black space inside the box is saved with your image. The ratio stays locked. Arrow keys also move the focused box or corner.</p>
      {!image && !error && <p role="status">Loading photo…</p>}
      {image && space && <>
        <div className="product-image-cropper__workspace">
          <div ref={stage} className="product-image-cropper__stage" style={{ width: `min(100%, ${360 * ratio}px)`, aspectRatio: ratio }}>
            <img src={source} alt="Original product photo" draggable={false} style={{
              left: `${space.imageX / space.width * 100}%`, top: `${space.imageY / space.height * 100}%`,
              width: `${image.naturalWidth / space.width * 100}%`, height: `${image.naturalHeight / space.height * 100}%`,
            }} />
            <div className="product-image-cropper__selection" style={{
              left: `${crop.x / space.width * 100}%`, top: `${crop.y / space.height * 100}%`,
              width: `${crop.width / space.width * 100}%`, height: `${crop.width / ratio / space.height * 100}%`,
            }}>
              <button type="button" className="product-image-cropper__move" aria-label="Move crop selection" aria-describedby={helpId}
                onPointerDown={(event) => begin(event)} onPointerMove={move}
                onPointerUp={() => { drag.current = null }} onPointerCancel={() => { drag.current = null }} onLostPointerCapture={() => { drag.current = null }}
                onKeyDown={(event) => keyboard(event)}>
                <span className="product-image-cropper__grid" aria-hidden="true" />
              </button>
              {corners.map((corner) => <button key={corner} type="button"
                className={`product-image-cropper__handle product-image-cropper__handle--${corner}`}
                aria-label={`Resize crop from ${cornerLabels[corner]} corner`} aria-describedby={helpId}
                onPointerDown={(event) => begin(event, corner)} onPointerMove={move}
                onPointerUp={() => { drag.current = null }} onPointerCancel={() => { drag.current = null }} onLostPointerCapture={() => { drag.current = null }}
                onKeyDown={(event) => keyboard(event, corner)} />)}
            </div>
          </div>
        </div>
        <div className="product-image-cropper__toolbar">
          <span>{ratio === 4 / 3 ? '4:3' : '5:6'} · Locked ratio</span>
          <button type="button" className="text-btn" onClick={() => { setCrop(initialCrop(image, ratio)); setError('') }}>Fit whole photo</button>
          <button type="button" className="text-btn" onClick={() => { setCrop({ x: 0, y: 0, width: space.width }); setError('') }}>Maximize crop</button>
        </div>
      </>}
      <p className="field__hint">GIF uploads are saved as a still photo.</p>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="modal-actions">
        <button type="button" className="btn btn--ghost" onClick={() => onComplete(null)}>Cancel upload</button>
        <button type="button" className="btn btn--primary" disabled={!image || Boolean(error)} onClick={() => {
          try {
            if (!image || !space) return
            const canvas = document.createElement('canvas')
            const height = crop.width / ratio
            const scale = Math.min(1, 1200 / crop.width, 1200 / height)
            canvas.width = Math.max(1, Math.round(crop.width * scale))
            canvas.height = Math.max(1, Math.round(height * scale))
            const context = canvas.getContext('2d')
            if (!context) throw new Error()
            context.fillStyle = '#000000'
            context.fillRect(0, 0, canvas.width, canvas.height)
            // Canvas clips the photo to the selection, leaving outside areas black.
            const scaleX = canvas.width / crop.width
            const scaleY = canvas.height / height
            context.drawImage(image, (space.imageX - crop.x) * scaleX, (space.imageY - crop.y) * scaleY,
              image.naturalWidth * scaleX, image.naturalHeight * scaleY)
            const result = canvas.toDataURL('image/webp', 0.9)
            if (!result || result === 'data:,') throw new Error()
            onComplete(result)
          } catch { setError('Unable to crop this photo. Try a smaller image.') }
        }}>Apply crop</button>
      </div>
    </div>
  </Modal>
}
