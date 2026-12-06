import '../../styles/loading.css'

export function LoadingState({ label = 'Loading page...', cards = 3 }: { label?: string; cards?: number }) {
  return <div className="loading-state" role="status" aria-live="polite">
    <p className="loading-state__label"><span className="loading-state__spinner" aria-hidden="true" />{label}</p>
    <div className="loading-state__grid" aria-hidden="true">
      {Array.from({ length: cards }, (_, index) => <div className="loading-state__card" key={index}>
        <div className="loading-state__image" />
        <div className="loading-state__line" />
        <div className="loading-state__line loading-state__line--short" />
      </div>)}
    </div>
  </div>
}
