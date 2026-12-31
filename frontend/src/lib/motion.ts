import { useGSAP } from '@gsap/react'
import { gsap } from 'gsap'

gsap.registerPlugin(useGSAP)
gsap.defaults({ ease: 'power3.out', duration: 0.5 })

/** Seconds. Nothing in the app animates for longer than `draw`. */
export const DURATION = { quick: 0.3, base: 0.5, draw: 1 }

export function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export { gsap, useGSAP }
