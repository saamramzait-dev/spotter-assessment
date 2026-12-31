import { legendGradient, WEATHER_SCALES } from '@/lib/weather-layers'
import { useForecastStore } from '@/stores/forecast-store'
import { useTheme } from '@/stores/theme-store'
import { ScaleTicks } from './ScaleTicks'

export function WeatherLegend() {
  const view = useForecastStore((state) => state.view)
  const { label, ticks, unit } = WEATHER_SCALES[view]
  return (
    <div className="flex min-w-0 flex-1 basis-72 items-start gap-2 text-xs text-muted-foreground tabular-nums">
      <div className="min-w-0 flex-1" role="group" aria-label={`${label} colours, lowest to highest`}>
        <div
          className="h-2 rounded-full border bg-origin-border"
          style={{ backgroundImage: legendGradient(view, useTheme()) }}
        />
        <div className="mt-1">
          <ScaleTicks
            ticks={ticks.map((tick, index) => ({ label: tick, share: index / (ticks.length - 1) }))}
          />
        </div>
      </div>
      {unit && <span className="mt-3">{unit}</span>}
    </div>
  )
}
