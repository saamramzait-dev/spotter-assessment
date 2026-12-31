import { formatDuration, formatEta, hoursAfter } from '@/lib/format'
import { useForecastStore } from '@/stores/forecast-store'
import type { ForecastClockProps } from '@/types'

/** The slider's time, and how far the truck is through its drive. */
export function ForecastClock({ departureAt, driveHours, isLoading }: ForecastClockProps) {
  // Whole hours, so the text changes calmly while the slider glides.
  const hour = useForecastStore((state) =>
    state.hour >= driveHours && state.hour < driveHours + 0.5 ? driveHours : Math.round(state.hour),
  )
  const drive = formatDuration(driveHours * 3600)

  let title = `+${hour} h`
  let detail = `of ${drive}`
  if (hour === 0) [title, detail] = ['Departure', `${drive} drive`]
  else if (hour === driveHours) [title, detail] = ['Arrived', `after ${drive}`]
  else if (hour > driveHours) detail = 'already arrived'

  return (
    <div className="min-w-0 flex-1 sm:w-48 sm:flex-none">
      <p className="truncate tabular-nums">
        <span className="font-semibold">{title}</span>{' '}
        <span className="text-xs text-muted-foreground">{detail}</span>
      </p>
      <p className="text-xs text-muted-foreground tabular-nums">
        {isLoading ? 'Loading forecast…' : formatEta(hoursAfter(departureAt, hour))}
      </p>
    </div>
  )
}
