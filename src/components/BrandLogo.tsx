import '../styles/brand-logo.css'

export function BrandMark({ className = '' }: { className?: string }) {
  return (
    <span className={`brand-wordmark ${className}`}>
      <img src="/images/categories/logo.png" alt="Decked Out" />
    </span>
  )
}

export function BrandLogo({ footer = false }: { footer?: boolean }) {
  return (
    <span className={`brand-lockup ${footer ? 'brand-lockup--footer' : ''}`}>
      <BrandMark />
    </span>
  )
}
