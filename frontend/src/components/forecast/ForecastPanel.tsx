import { Pause, Play } from 'lucide-react'
import { useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { DURATION, gsap, prefersReducedMotion } from '@/lib/motion'
import { WEATHER_SCALES, WEATHER_VIEWS } from '@/lib/weather-layers'
import { useForecastStore } from '@/stores/forecast-store'
import type { ForecastPanelProps } from '@/types'
import { ForecastClock } from './ForecastClock'
import { ForecastSlider } from './ForecastSlider'
import { WeatherLegend } from './WeatherLegend'

/** Moves the heatmap and the truck through the drive, and through the weather after it. */
export function ForecastPanel({
  departureAt,
  hours,
  driveHours,
  isLoading,
  error,
  onRetry,
}: ForecastPanelProps) {
  const view = useForecastStore((state) => state.view)
  const setView = useForecastStore((state) => state.setView)
  const isPlaying = useForecastStore((state) => state.isPlaying)
  const setPlaying = useForecastStore((state) => state.setPlaying)

  useEffect(() => {
    if (!isPlaying) return
    const { hour, setHour } = useForecastStore.getState()
    // The drive is over at arrival, so playing stops there and starts again from departure.
    const end = Math.min(driveHours, hours)
    const clock = { hour: hour >= end ? 0 : hour }
    const tween = gsap.to(clock, {
      hour: end,
      duration: DURATION.forecast * (1 - clock.hour / end),
      ease: 'none',
      // Without motion, the heatmap changes once an hour instead of flowing.
      snap: prefersReducedMotion() ? 'hour' : undefined,
      onUpdate: () => setHour(clock.hour),
      onComplete: () => {
        setHour(end)
        setPlaying(false)
      },
    })
    return () => {
      tween.kill()
    }
  }, [isPlaying, setPlaying, driveHours, hours])

  return (
    <section
      aria-label="Weather during the trip"
      aria-busy={isLoading}
      className="rounded-2xl border bg-card p-4 shadow-2xl shadow-black/15 lg:py-3 dark:shadow-black/40"
    >
      {error ? (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 text-sm">
          <div className="min-w-0 flex-1 basis-60">
            <p className="font-semibold">The weather map didn’t load</p>
            <p className="text-muted-foreground">{error.message}</p>
          </div>
          <Button type="button" variant="outline" className="h-11 px-4" onClick={onRetry}>
            Try again
          </Button>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-x-3 sm:flex-nowrap">
            <Button
              type="button"
              className="size-11 rounded-full"
              aria-label={isPlaying ? 'Pause forecast' : 'Play forecast'}
              disabled={isLoading}
              onClick={() => setPlaying(!isPlaying)}
            >
              {isPlaying ? <Pause /> : <Play />}
            </Button>
            <ForecastClock
              departureAt={departureAt}
              driveHours={driveHours}
              isLoading={isLoading}
            />
            <ForecastSlider
              departureAt={departureAt}
              hours={hours}
              driveHours={driveHours}
              disabled={isLoading}
            />
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-3 lg:mt-2">
            <ToggleGroup
              type="single"
              variant="outline"
              spacing={0}
              aria-label="Show on the map"
              value={view}
              onValueChange={(next) => {
                const chosen = WEATHER_VIEWS.find((option) => option === next)
                if (chosen) setView(chosen)
              }}
              className="w-full sm:w-auto"
            >
              {WEATHER_VIEWS.map((option) => (
                <ToggleGroupItem
                  key={option}
                  value={option}
                  className="h-11 flex-1 px-4 data-[state=on]:bg-primary data-[state=on]:text-primary-foreground sm:flex-none lg:h-8"
                >
                  {WEATHER_SCALES[option].label}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
            <WeatherLegend />
          </div>
        </>
      )}
    </section>
  )
}
