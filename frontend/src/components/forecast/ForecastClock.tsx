import { formatEta, hoursAfter } from '@/lib/format'
import { useForecastStore } from '@/stores/forecast-store'
import type { ForecastClockProps } from '@/types'

export function ForecastClock({ departureAt, isLoading }: ForecastClockProps) {
  const hour = useForecastStore((state) => Math.round(state.hour))
  return (
    <div className="w-28 shrink-0">
      <p className="font-semibold tabular-nums">{hour === 0 ? 'Departure' : `+${hour} h`}</p>
      <p className="text-xs text-muted-foreground tabular-nums">
        {isLoading ? 'Loading forecast…' : formatEta(hoursAfter(departureAt, hour))}
      </p>
    </div>
  )
}
