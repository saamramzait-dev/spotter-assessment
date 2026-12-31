import { useGSAP } from '@gsap/react'
import { gsap } from 'gsap'

gsap.registerPlugin(useGSAP)
gsap.defaults({ ease: 'power3.out', duration: 0.5 })

/** Seconds. Only forecast playback, which the driver starts, runs for longer than `draw`. */
export const DURATION = { quick: 0.3, base: 0.5, draw: 1, forecast: 12 }

export function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export { gsap, useGSAP }
