import { Flag } from 'lucide-react'
import { Slider } from 'radix-ui'
import type { KeyboardEvent } from 'react'
import { hourTicks } from '@/lib/forecast-hours'
import { formatEta, hoursAfter } from '@/lib/format'
import { useForecastStore } from '@/stores/forecast-store'
import type { ForecastSliderProps } from '@/types'
import { ScaleTicks } from './ScaleTicks'

const THUMB_SIZE = 20
const KEY_STEPS: Partial<Record<string, number>> = {
  ArrowRight: 1,
  ArrowUp: 1,
  ArrowLeft: -1,
  ArrowDown: -1,
  PageUp: 6,
  PageDown: -6,
}

export function ForecastSlider({ departureAt, hours, driveHours, disabled }: ForecastSliderProps) {
  const hour = useForecastStore((state) => state.hour)
  const setHour = useForecastStore((state) => state.setHour)
  const setPlaying = useForecastStore((state) => state.setPlaying)
  const wholeHour = Math.round(hour)
  const arrival = Math.min(1, driveHours / hours)
  // The thumb stays inside the track, so its middle is slightly off near both ends.
  const arrivalLeft = `calc(${arrival * 100}% + ${THUMB_SIZE * (0.5 - arrival)}px)`

  function moveTo(next: number) {
    setPlaying(false)
    setHour(Math.min(hours, Math.max(0, next)))
  }

  // Dragging moves smoothly between hours, but the keyboard goes hour by hour.
  function handleKey(event: KeyboardEvent) {
    const step = KEY_STEPS[event.key]
    if (!step) return
    event.preventDefault()
    moveTo(wholeHour + step)
  }

  return (
    <div className="min-w-0 flex-1 basis-full sm:basis-0">
      <Slider.Root
        value={[hour]}
        max={hours}
        step={0.1}
        disabled={disabled}
        onValueChange={([next]) => next !== undefined && moveTo(next)}
        onKeyDown={handleKey}
        className="relative flex h-11 touch-none items-center select-none data-disabled:opacity-50 lg:h-8"
      >
        <Slider.Track className="relative h-1.5 w-full rounded-full bg-secondary/60">
          <span
            className="absolute h-full rounded-full bg-primary/25"
            style={{ width: arrivalLeft }}
          />
          <Slider.Range className="absolute h-full rounded-full bg-primary" />
        </Slider.Track>
        {driveHours <= hours && (
          <Flag
            aria-hidden
            className="pointer-events-none absolute bottom-1/2 size-4 -translate-x-[3px] fill-brand text-brand"
            style={{ left: arrivalLeft }}
          />
        )}
        <Slider.Thumb
          aria-label="Forecast hour"
          aria-valuetext={`${wholeHour} hours after departure, ${formatEta(hoursAfter(departureAt, wholeHour))}`}
          className="block size-5 cursor-grab rounded-full border-2 border-primary bg-card shadow outline-none focus-visible:ring-4 focus-visible:ring-ring/40 active:cursor-grabbing"
        />
      </Slider.Root>
      <div aria-hidden>
        <ScaleTicks ticks={hourTicks(hours)} />
      </div>
    </div>
  )
}
