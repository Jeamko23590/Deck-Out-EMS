import { Fragment } from 'react'

interface LinkedTextProps {
  text: string
}

export function LinkedText({ text }: LinkedTextProps) {
  const parts = text.split(/((?:https?:\/\/|www\.)[^\s<>"']+)/gi)

  return <>{parts.map((part, index) => {
    if (index % 2 === 0) return <Fragment key={index}>{part}</Fragment>

    let url = part.replace(/[.,!?:;]+$/, '')
    while (url.endsWith(')') && (url.match(/\)/g)?.length ?? 0) > (url.match(/\(/g)?.length ?? 0)) {
      url = url.slice(0, -1)
    }
    const href = /^www\./i.test(url) ? `https://${url}` : url
    try {
      const parsed = new URL(href)
      if (!['http:', 'https:'].includes(parsed.protocol)) return <Fragment key={index}>{part}</Fragment>
    } catch {
      return <Fragment key={index}>{part}</Fragment>
    }

    return (
      <Fragment key={index}>
        <a className="event-text-link" href={href} target="_blank" rel="noopener noreferrer" onClick={(event) => event.stopPropagation()}>
          {url}
        </a>
        {part.slice(url.length)}
      </Fragment>
    )
  })}</>
}
