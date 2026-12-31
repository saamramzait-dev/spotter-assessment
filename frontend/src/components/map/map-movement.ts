import type { Map } from 'maplibre-gl'
import { prefersReducedMotion } from '@/lib/motion'

const WHEEL_GLIDE_MS = 500
/** One notch of a mouse wheel is about 100 pixels, which zooms half a level. */
const PIXELS_PER_LEVEL = 200
const PIXELS_PER_LINE = 40
/** Trackpads send many small steps, which already feel smooth. */
const SMALLEST_NOTCH = 50

export const easeInOut = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2)
const easeOut = (t: number) => 1 - (1 - t) ** 3

/**
 * Turn the steps of a mouse wheel into one continuous zoom towards the pointer,
 * and let the map glide a little further after a drag.
 */
export function smoothMovement(map: Map): void {
  map.dragPan.enable({ linearity: 0.3, deceleration: 1800, maxSpeed: 1800, easing: easeOut })

  /** Where the zoom is heading. Each notch moves it on, so quick notches add up. */
  let target: number | null = null
  map.on('moveend', () => {
    target = null
  })

  map.getCanvasContainer().addEventListener(
    'wheel',
    (event) => {
      const pixels = event.deltaMode === WheelEvent.DOM_DELTA_PIXEL ? event.deltaY : event.deltaY * PIXELS_PER_LINE
      // Pinching a trackpad arrives as a wheel with Ctrl held.
      if (event.ctrlKey || Math.abs(pixels) < SMALLEST_NOTCH || prefersReducedMotion()) return
      event.preventDefault()
      event.stopPropagation()

      const wanted = (target ?? map.getZoom()) - pixels / PIXELS_PER_LEVEL
      target = Math.min(Math.max(wanted, map.getMinZoom()), map.getMaxZoom())
      const box = map.getCanvas().getBoundingClientRect()
      map.easeTo({
        zoom: target,
        around: map.unproject([event.clientX - box.left, event.clientY - box.top]),
        duration: WHEEL_GLIDE_MS,
        easing: easeOut,
        // Keeps one movement going, instead of ending it and starting again at every notch.
        easeId: 'wheel',
      })
    },
    { capture: true, passive: false },
  )
}
