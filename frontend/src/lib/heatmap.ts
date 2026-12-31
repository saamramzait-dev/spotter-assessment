import type { CorridorGrid, HeatmapShape, LonLat } from '@/types'
import { mercatorY, mercatorYToLat, milesBetween, mix } from './geometry'

const LONGEST_SIDE = 320
const MILES_PER_DEGREE = 69
/** Share of the band around a route that stays fully visible before it fades out. */
const SOLID_SHARE = 0.35

/**
 * Work out, once per trip, which weather points each heatmap pixel blends and how strongly.
 * Moving the slider then only re-blends numbers.
 */
export function buildHeatmapShape(grid: CorridorGrid, lines: LonLat[][]): HeatmapShape {
  const [west, south] = grid.south_west
  const east = west + (grid.columns - 1) * grid.lon_step
  const north = south + (grid.rows - 1) * grid.lat_step
  const top = mercatorY(north)
  const spanX = ((east - west) * Math.PI) / 180
  const spanY = top - mercatorY(south)
  const scale = LONGEST_SIDE / Math.max(spanX, spanY)
  const width = Math.max(1, Math.round(spanX * scale))
  const height = Math.max(1, Math.round(spanY * scale))

  const lons = Array.from({ length: width }, (_, x) => mix(west, east, (x + 0.5) / width))
  // Rows follow the map's projection, so the picture lines up with the roads.
  const lats = Array.from({ length: height }, (_, y) =>
    mercatorYToLat(top - (spanY * (y + 0.5)) / height),
  )
  const distances = milesToLines(lons, lats, lines, grid.reach_miles)

  const indexByCell = new Map(
    grid.cells.map(([column, row], index) => [row * grid.columns + column, index]),
  )
  const pixels: number[] = []
  const points: number[] = []
  const weights: number[] = []
  const fades: number[] = []
  distances.forEach((distance, pixel) => {
    if (distance >= grid.reach_miles) return
    const column = ((lons[pixel % width] ?? west) - west) / grid.lon_step
    const row = ((lats[Math.floor(pixel / width)] ?? south) - south) / grid.lat_step
    const corners = nearestPoints(column, row, grid.columns, indexByCell)
    if (!corners) return
    pixels.push(pixel)
    points.push(...corners.points)
    weights.push(...corners.weights)
    fades.push(fadeAt(distance / grid.reach_miles))
  })

  return {
    width,
    height,
    corners: [
      [west, north],
      [east, north],
      [east, south],
      [west, south],
    ],
    pixels: Uint32Array.from(pixels),
    points: Uint16Array.from(points),
    weights: Float32Array.from(weights),
    fades: Float32Array.from(fades),
  }
}

/** Every point's value at any moment, blended between the hours before and after it. */
export function valuesAt(hours: Float32Array[], hour: number): Float32Array {
  const index = Math.min(Math.max(Math.floor(hour), 0), hours.length - 1)
  const before = hours[index] ?? new Float32Array()
  const after = hours[index + 1] ?? before
  return before.map((value, point) => mix(value, after[point] ?? value, hour - index))
}

/** Fill RGBA pixels from point values (0 to 1) and a table of 256 colours. */
export function paintHeatmap(
  shape: HeatmapShape,
  values: Float32Array,
  colors: Uint8ClampedArray,
  output: Uint8ClampedArray,
): void {
  const { pixels, points, weights, fades } = shape
  for (let index = 0; index < pixels.length; index++) {
    let value = 0
    for (let corner = index * 4; corner < index * 4 + 4; corner++) {
      value += (values[points[corner] ?? 0] ?? 0) * (weights[corner] ?? 0)
    }
    const color = Math.round(value * 255) * 4
    const target = (pixels[index] ?? 0) * 4
    output[target] = colors[color] ?? 0
    output[target + 1] = colors[color + 1] ?? 0
    output[target + 2] = colors[color + 2] ?? 0
    output[target + 3] = (colors[color + 3] ?? 0) * (fades[index] ?? 0)
  }
}

/** The four points around a position and their shares. Points without weather are left out. */
function nearestPoints(
  column: number,
  row: number,
  columns: number,
  indexByCell: Map<number, number>,
): { points: number[]; weights: number[] } | null {
  const left = Math.floor(column)
  const bottom = Math.floor(row)
  const [x, y] = [column - left, row - bottom]
  const corners = [
    { cell: bottom * columns + left, share: (1 - x) * (1 - y) },
    { cell: bottom * columns + left + 1, share: x * (1 - y) },
    { cell: (bottom + 1) * columns + left, share: (1 - x) * y },
    { cell: (bottom + 1) * columns + left + 1, share: x * y },
  ].map(({ cell, share }) => {
    const point = indexByCell.get(cell)
    return point === undefined ? { point: 0, share: 0 } : { point, share }
  })
  const total = corners.reduce((sum, { share }) => sum + share, 0)
  if (total === 0) return null
  return {
    points: corners.map(({ point }) => point),
    weights: corners.map(({ share }) => share / total),
  }
}

/** Miles from every pixel to the closest line, or infinity beyond `reach`. */
function milesToLines(
  lons: number[],
  lats: number[],
  lines: LonLat[][],
  reach: number,
): Float32Array {
  const distances = new Float32Array(lons.length * lats.length).fill(Infinity)
  const lonPerPixel = (lons[1] ?? 1) - (lons[0] ?? 0)
  for (const [lon, lat] of lines.flatMap((line) => pointsAlong(line, reach / 6))) {
    lats.forEach((pixelLat, y) => {
      const dy = (pixelLat - lat) * MILES_PER_DEGREE
      if (Math.abs(dy) >= reach) return
      const milesPerLon = MILES_PER_DEGREE * Math.cos((pixelLat * Math.PI) / 180)
      const middle = (lon - (lons[0] ?? 0)) / lonPerPixel
      const half = reach / milesPerLon / lonPerPixel
      const last = Math.min(lons.length - 1, Math.floor(middle + half))
      for (let x = Math.max(0, Math.ceil(middle - half)); x <= last; x++) {
        const distance = Math.hypot(((lons[x] ?? 0) - lon) * milesPerLon, dy)
        const pixel = y * lons.length + x
        if (distance < (distances[pixel] ?? 0)) distances[pixel] = distance
      }
    })
  }
  return distances
}

/** Points on a line, no more than `step` miles apart. */
function pointsAlong(line: LonLat[], step: number): LonLat[] {
  const [first] = line
  if (!first) return []
  const found = [first]
  let last = first
  line.forEach((vertex, index) => {
    const start = line[index - 1] ?? vertex
    const pieces = Math.ceil(milesBetween(start, vertex) / step)
    for (let piece = 1; piece <= pieces; piece++) {
      const ratio = piece / pieces
      const point: LonLat = [mix(start[0], vertex[0], ratio), mix(start[1], vertex[1], ratio)]
      // Bends have many vertices close together; most add nothing.
      if (milesBetween(last, point) < step / 2) continue
      found.push(point)
      last = point
    }
  })
  return found
}

function fadeAt(share: number): number {
  const rest = Math.min(1, (1 - share) / (1 - SOLID_SHARE))
  return rest * rest * (3 - 2 * rest)
}
