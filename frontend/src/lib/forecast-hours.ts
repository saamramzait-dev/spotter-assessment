import type { RouteOption, ScaleTick } from '@/types'

/** The brief asks for 48 hours. Longer drives get as many as they need, up to the API's limit. */
const MIN_HOURS = 48
const MAX_HOURS = 96
const TICK_HOURS = 12
/** Labels closer than this share of the slider would touch on a phone. */
const MIN_TICK_GAP = 0.07

export const driveHours = (route: RouteOption) => route.duration_seconds / 3600

/** Hours of weather to load: enough for the slowest route, so switching routes keeps the slider. */
export function hoursToForecast(routes: RouteOption[]): number {
  const longest = Math.ceil(Math.max(...routes.map(driveHours)))
  return Math.min(MAX_HOURS, Math.max(MIN_HOURS, longest))
}

/** Slider labels every 12 hours, always ending with the last hour. */
export function hourTicks(hours: number): ScaleTick[] {
  const ticks: ScaleTick[] = []
  for (let hour = 0; hour / hours < 1 - MIN_TICK_GAP; hour += TICK_HOURS) {
    ticks.push({ label: hour === 0 ? '0 h' : String(hour), share: hour / hours })
  }
  return [...ticks, { label: String(hours), share: 1 }]
}
