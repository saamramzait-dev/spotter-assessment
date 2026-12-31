import type { LonLat, MeasuredLine } from '@/types'

const EARTH_RADIUS_MILES = 3958.8
const toRadians = (degrees: number) => (degrees * Math.PI) / 180

export const mix = (a: number, b: number, ratio: number) => a + (b - a) * ratio

/** Height on a Web Mercator map, in radians. */
export const mercatorY = (lat: number) => Math.log(Math.tan(Math.PI / 4 + toRadians(lat) / 2))
export const mercatorYToLat = (y: number) => (Math.atan(Math.sinh(y)) * 180) / Math.PI

export function milesBetween([lon1, lat1]: LonLat, [lon2, lat2]: LonLat): number {
  const a =
    Math.sin(toRadians(lat2 - lat1) / 2) ** 2 +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(toRadians(lon2 - lon1) / 2) ** 2
  return 2 * EARTH_RADIUS_MILES * Math.asin(Math.sqrt(a))
}

function screenLengthBetween(a: LonLat, b: LonLat): number {
  return Math.hypot(toRadians(b[0] - a[0]), mercatorY(b[1]) - mercatorY(a[1]))
}

function cumulativeShares(
  coordinates: LonLat[],
  lengthBetween: (a: LonLat, b: LonLat) => number,
): number[] {
  let total = 0
  const lengths = coordinates.map((point, index) => {
    const previous = coordinates[index - 1]
    if (previous) total += lengthBetween(previous, point)
    return total
  })
  return lengths.map((length) => (total > 0 ? length / total : 0))
}

export function measureLine(coordinates: LonLat[]): MeasuredLine {
  return {
    coordinates,
    distance: cumulativeShares(coordinates, milesBetween),
    screen: cumulativeShares(coordinates, screenLengthBetween),
  }
}

/** The segment containing a share of the distance, and how far along that segment it is. */
function locate(line: MeasuredLine, share: number): { index: number; ratio: number } {
  const found = line.distance.findIndex((value) => value >= share)
  const index = found === -1 ? line.distance.length - 1 : found
  if (index === 0) return { index: 1, ratio: 0 }
  const start = line.distance[index - 1] ?? 0
  const end = line.distance[index] ?? 1
  return { index, ratio: end > start ? Math.min(1, (share - start) / (end - start)) : 0 }
}

/** Convert a share of road distance into MapLibre's `line-progress`. */
export function screenShare(line: MeasuredLine, share: number): number {
  const { index, ratio } = locate(line, share)
  return mix(line.screen[index - 1] ?? 0, line.screen[index] ?? 1, ratio)
}

/** The place at a share of a line's road distance. */
export function pointAtShare(line: MeasuredLine, share: number): LonLat {
  const { index, ratio } = locate(line, share)
  const start = line.coordinates[index - 1] ?? [0, 0]
  const end = line.coordinates[index] ?? start
  return [mix(start[0], end[0], ratio), mix(start[1], end[1], ratio)]
}
