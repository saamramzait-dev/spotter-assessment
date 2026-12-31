import type { LonLat, RouteOption, TruckPlace } from '@/types'
import { mercatorY, measureLine, mix, pointAtShare } from './geometry'

const HOUR = 60 * 60 * 1000
/** Share of the trip ahead and behind that sets the direction, so small bends don't shake the truck. */
const LOOK_AROUND = 0.004

/** Returns where the truck is on a route and where it is heading, for any hour after departure. */
export function truckTracker(route: RouteOption): (hour: number) => TruckPlace {
  const line = measureLine(route.geometry)
  const total = route.checkpoints.at(-1)?.mile ?? 0
  const stops = route.checkpoints.map(({ eta, mile }) => ({ time: Date.parse(eta), mile }))
  const departure = stops[0]?.time ?? 0

  /** Share of the trip driven. It stays at 1 after arrival. */
  function shareAt(hour: number): number {
    const now = departure + hour * HOUR
    const next = stops.findIndex(({ time }) => time > now)
    const end = stops[next]
    const start = stops[next - 1]
    if (!end || !start || total === 0) return 1
    return mix(start.mile, end.mile, (now - start.time) / (end.time - start.time)) / total
  }

  return (hour) => {
    const share = shareAt(hour)
    return {
      position: pointAtShare(line, share),
      heading: headingBetween(
        pointAtShare(line, Math.max(0, share - LOOK_AROUND)),
        pointAtShare(line, Math.min(1, share + LOOK_AROUND)),
      ),
    }
  }
}

/** Degrees clockwise from north, as drawn on the map. */
function headingBetween([lon1, lat1]: LonLat, [lon2, lat2]: LonLat): number {
  const east = ((lon2 - lon1) * Math.PI) / 180
  const north = mercatorY(lat2) - mercatorY(lat1)
  return (Math.atan2(east, north) * 180) / Math.PI
}
