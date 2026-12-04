import { useEffect, useId, useRef, useState } from 'react'

export function ProductDescription({ description }: { description: string }) {
  const id = useId()
  const paragraph = useRef<HTMLParagraphElement>(null)
  const [expanded, setExpanded] = useState(false)
  const [overflows, setOverflows] = useState(false)

  useEffect(() => {
    const element = paragraph.current
    if (!element || expanded) return
    const measure = () => setOverflows(element.scrollHeight > element.clientHeight + 1)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [description, expanded])

  if (!description.trim()) return null

  return (
    <div className="merch-description">
      <p ref={paragraph} id={id} className={expanded ? 'is-expanded' : ''}>{description}</p>
      {(overflows || expanded) && (
        <button type="button" className="merch-description__toggle" aria-expanded={expanded} aria-controls={id} onClick={() => setExpanded((value) => !value)}>
          {expanded ? 'View less' : 'View more'}
          <span aria-hidden="true">{expanded ? ' −' : ' +'}</span>
        </button>
      )}
    </div>
  )
}
