import type {
  CorridorForecast,
  CorridorWeather,
  RiskLevel,
  Theme,
  WeatherScale,
  WeatherView,
} from '@/types'
import { mix } from './geometry'
import { RISK_COLORS, RISK_LEVELS, RISK_STYLES } from './risk'

export const WEATHER_VIEWS: readonly WeatherView[] = ['risk', 'wind', 'rain', 'snow']

/** The stops are the limits where the risk level changes, so the legend matches the rules. */
export const WEATHER_SCALES: Record<WeatherView, WeatherScale> = {
  risk: {
    label: 'Risk',
    stops: [0, 1, 2, 3, 4],
    ticks: RISK_LEVELS.map((level) => RISK_STYLES[level].label),
    unit: '',
  },
  wind: {
    label: 'Wind',
    stops: [0, 25, 35, 45, 55],
    ticks: ['0', '25', '35', '45', '55+'],
    unit: 'mph',
  },
  rain: {
    label: 'Rain',
    stops: [0, 0.1, 0.25, 0.5, 1],
    ticks: ['0', '0.10', '0.25', '0.50', '1.00+'],
    unit: 'in/hr',
  },
  snow: {
    label: 'Snow',
    stops: [0, 0.5, 1, 2, 3],
    ticks: ['0', '0.5', '1', '2', '3+'],
    unit: 'in/hr',
  },
}

/** One hue per kind of weather. Stronger weather stands out more from the map in both themes. */
const WEATHER_COLORS: Record<Theme, Record<Exclude<WeatherView, 'risk'>, string[]>> = {
  light: {
    wind: ['#a698f0', '#8672e0', '#6a53c9', '#4f3aa6', '#37277a'],
    rain: ['#6aabf1', '#338ced', '#1b64be', '#0f4a96', '#0b2f63'],
    snow: ['#4fb5b2', '#2a9896', '#0f7b7b', '#075e60', '#034245'],
  },
  dark: {
    wind: ['#5b48b0', '#7a66d6', '#9a89ee', '#bdb1f8', '#e2dcff'],
    rain: ['#1757ac', '#2370cd', '#519ced', '#9dc8f7', '#dcecff'],
    snow: ['#0f6d70', '#1f9091', '#45b3b1', '#86d6d2', '#d3f5f2'],
  },
}

const RISK_OPACITY: Record<RiskLevel, number> = {
  low: 0.25,
  moderate: 0.5,
  high: 0.6,
  severe: 0.65,
  no_travel: 0.7,
}
const STRONGEST_OPACITY = 0.75

/** Convert the server's weather into places on each colour scale, ready to blend and paint. */
export function toCorridorForecast(weather: CorridorWeather): CorridorForecast {
  const place = (hours: number[][], view: WeatherView) =>
    hours.map((values) => Float32Array.from(values, (value) => shareOfScale(value, view)))
  return {
    grid: weather.grid,
    views: {
      risk: place(weather.risk_rank, 'risk'),
      wind: place(weather.wind_mph, 'wind'),
      rain: place(weather.rain_in_per_hr, 'rain'),
      snow: place(weather.snow_in_per_hr, 'snow'),
    },
  }
}

/** Where a value sits on its scale, 0 to 1. The stops are evenly spaced along it. */
export function shareOfScale(value: number, view: WeatherView): number {
  const { stops } = WEATHER_SCALES[view]
  const next = stops.findIndex((stop) => stop > value)
  if (next === -1) return 1
  if (next === 0) return 0
  const start = stops[next - 1] ?? 0
  const end = stops[next] ?? 1
  return (next - 1 + (value - start) / (end - start)) / (stops.length - 1)
}

const tables = new Map<string, Uint8ClampedArray>()

/** 256 RGBA colours along a scale. Kept, because every frame needs one. */
export function colorTable(view: WeatherView, theme: Theme): Uint8ClampedArray {
  const key = `${view}-${theme}`
  const known = tables.get(key)
  if (known) return known
  const table = Uint8ClampedArray.from(
    Array.from({ length: 256 }, (_, index) => colorAt(view, theme, index / 255)).flatMap(
      ([red, green, blue, opacity]) => [red, green, blue, opacity * 255],
    ),
  )
  tables.set(key, table)
  return table
}

/** The same colours as a CSS gradient, for the legend. */
export function legendGradient(view: WeatherView, theme: Theme): string {
  const colors = Array.from({ length: 13 }, (_, index) => {
    const [red, green, blue, opacity] = colorAt(view, theme, index / 12)
    return `rgb(${red} ${green} ${blue} / ${Math.round(opacity * 100)}%)`
  })
  return `linear-gradient(to right, ${colors.join(', ')})`
}

function colorAt(view: WeatherView, theme: Theme, share: number): [number, number, number, number] {
  const colors =
    view === 'risk'
      ? RISK_LEVELS.map((level) => RISK_COLORS[theme].fill[level])
      : WEATHER_COLORS[theme][view]
  const position = share * (colors.length - 1)
  const index = Math.min(Math.floor(position), colors.length - 2)
  const ratio = position - index
  const start = channels(colors[index])
  const end = channels(colors[index + 1])
  const blend = (channel: 0 | 1 | 2) => Math.round(mix(start[channel], end[channel], ratio))
  const opacity =
    view === 'risk'
      ? mix(opacityOf(index), opacityOf(index + 1), ratio)
      : // A light breeze or drizzle should already show, while none at all stays clear.
        STRONGEST_OPACITY * share ** 0.35
  return [blend(0), blend(1), blend(2), opacity]
}

function opacityOf(rank: number): number {
  return RISK_OPACITY[RISK_LEVELS[rank] ?? 'no_travel']
}

function channels(hex = '#000000'): [number, number, number] {
  const value = Number.parseInt(hex.slice(1), 16)
  return [value >> 16, (value >> 8) & 255, value & 255]
}
