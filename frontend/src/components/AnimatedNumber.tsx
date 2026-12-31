import { useRef } from 'react'
import { DURATION, gsap, prefersReducedMotion, useGSAP } from '@/lib/motion'
import type { AnimatedNumberProps } from '@/types'

/** Counts up to `value` when it first appears or changes. */
export function AnimatedNumber({ value, format }: AnimatedNumberProps) {
  const ref = useRef<HTMLSpanElement>(null)

  useGSAP(
    () => {
      const element = ref.current
      if (!element || prefersReducedMotion()) return
      const counter = { value: 0 }
      gsap.to(counter, {
        value,
        duration: DURATION.draw * 0.8,
        onUpdate: () => {
          element.textContent = format(counter.value)
        },
      })
      return () => {
        element.textContent = format(value)
      }
    },
    { dependencies: [value] },
  )

  return <span ref={ref}>{format(value)}</span>
}
