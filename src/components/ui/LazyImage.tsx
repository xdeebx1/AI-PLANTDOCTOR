import { useState } from 'react'

/** Image on a tinted placeholder that fades in once loaded, so cards never flash empty white. */
export function LazyImage({ src, alt, className = '', eager = false }: { src: string; alt: string; className?: string; eager?: boolean }) {
  const [loaded, setLoaded] = useState(false)
  return (
    <span className={`lazy-img ${loaded ? 'is-loaded' : 'skeleton'} ${className}`}>
      <img
        src={src}
        alt={alt}
        width="256"
        height="256"
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        onLoad={() => setLoaded(true)}
        ref={(node) => { if (node?.complete && !loaded) setLoaded(true) }}
      />
    </span>
  )
}
