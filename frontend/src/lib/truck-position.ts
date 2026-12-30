import type { LonLat, RouteOption } from '@/types'
import { measureLine, mix, pointAtShare } from './geometry'

const HOUR = 60 * 60 * 1000

/** Returns where the truck is on a route, for any hour after departure. It stays at the destination. */
export function truckTracker(route: RouteOption): (hour: number) => LonLat {
  const line = measureLine(route.geometry)
  const total = route.checkpoints.at(-1)?.mile ?? 0
  const stops = route.checkpoints.map(({ eta, mile }) => ({ time: Date.parse(eta), mile }))
  const departure = stops[0]?.time ?? 0

  return (hour) => {
    const now = departure + hour * HOUR
    const next = stops.findIndex(({ time }) => time > now)
    const end = stops[next]
    const start = stops[next - 1]
    if (!end || !start || total === 0) return pointAtShare(line, 1)
    const ratio = (now - start.time) / (end.time - start.time)
    return pointAtShare(line, mix(start.mile, end.mile, ratio) / total)
  }
}
