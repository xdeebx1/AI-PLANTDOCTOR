import type { ReactNode } from 'react'
import { motion, useReducedMotion } from 'framer-motion'

/** Fade-and-rise on scroll. Does nothing when the user prefers reduced motion. */
export function Reveal({ children, delay = 0, className, as = 'div' }: { children: ReactNode; delay?: number; className?: string; as?: 'div' | 'li' | 'section' }) {
  const reduce = useReducedMotion()
  const Tag = motion[as]
  if (reduce) return <Tag className={className}>{children}</Tag>
  return (
    <Tag
      className={className}
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '0px 0px -8% 0px' }}
      transition={{ duration: .6, delay, ease: [.22, .8, .24, 1] }}
    >
      {children}
    </Tag>
  )
}
