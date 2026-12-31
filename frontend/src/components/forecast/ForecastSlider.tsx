import { Slider } from 'radix-ui'
import type { KeyboardEvent } from 'react'
import { formatEta, hoursAfter } from '@/lib/format'
import { FORECAST_HOURS, useForecastStore } from '@/stores/forecast-store'
import type { ForecastSliderProps } from '@/types'
import { ScaleTicks } from './ScaleTicks'

const TICKS = ['0 h', '12', '24', '36', '48']
const KEY_STEPS: Partial<Record<string, number>> = {
  ArrowRight: 1,
  ArrowUp: 1,
  ArrowLeft: -1,
  ArrowDown: -1,
  PageUp: 6,
  PageDown: -6,
}

export function ForecastSlider({ departureAt, disabled }: ForecastSliderProps) {
  const hour = useForecastStore((state) => state.hour)
  const setHour = useForecastStore((state) => state.setHour)
  const setPlaying = useForecastStore((state) => state.setPlaying)
  const wholeHour = Math.round(hour)

  function moveTo(next: number) {
    setPlaying(false)
    setHour(Math.min(FORECAST_HOURS, Math.max(0, next)))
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
        max={FORECAST_HOURS}
        step={0.1}
        disabled={disabled}
        onValueChange={([next]) => next !== undefined && moveTo(next)}
        onKeyDown={handleKey}
        className="relative flex h-11 touch-none items-center select-none data-disabled:opacity-50 lg:h-8"
      >
        <Slider.Track className="relative h-1.5 w-full rounded-full bg-secondary">
          <Slider.Range className="absolute h-full rounded-full bg-primary" />
        </Slider.Track>
        <Slider.Thumb
          aria-label="Forecast hour"
          aria-valuetext={`${wholeHour} hours after departure, ${formatEta(hoursAfter(departureAt, wholeHour))}`}
          className="block size-5 cursor-grab rounded-full border-2 border-primary bg-card shadow outline-none focus-visible:ring-4 focus-visible:ring-ring/40 active:cursor-grabbing"
        />
      </Slider.Root>
      <div aria-hidden>
        <ScaleTicks labels={TICKS} />
      </div>
    </div>
  )
}
