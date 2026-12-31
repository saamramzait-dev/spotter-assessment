import { describe, expect, it } from 'vitest'
import type { CorridorGrid, HeatmapShape, LonLat } from '@/types'
import { buildHeatmapShape, paintHeatmap, valuesAt } from './heatmap'

// A full grid, 5 by 5 points, half a degree (about 35 miles) apart, around a west-east road.
const grid: CorridorGrid = {
  south_west: [-101, 39],
  lon_step: 0.5,
  lat_step: 0.5,
  columns: 5,
  rows: 5,
  reach_miles: 40,
  cells: Array.from({ length: 25 }, (_, index) => [index % 5, Math.floor(index / 5)]),
}
const road: LonLat[] = [
  [-100.5, 40],
  [-99.5, 40],
]
const shape = buildHeatmapShape(grid, [road])

/** Grey levels equal to the value, fully opaque. */
const greys = Uint8ClampedArray.from({ length: 1024 }, (_, index) =>
  index % 4 === 3 ? 255 : Math.floor(index / 4),
)

function render(target: HeatmapShape, values: number[]) {
  const output = new Uint8ClampedArray(target.width * target.height * 4)
  paintHeatmap(target, Float32Array.from(values), greys, output)
  return (xShare: number, yShare: number) => {
    const x = Math.min(target.width - 1, Math.floor(xShare * target.width))
    const y = Math.min(target.height - 1, Math.floor(yShare * target.height))
    const start = (y * target.width + x) * 4
    return { value: (output[start] ?? 0) / 255, alpha: output[start + 3] ?? 0 }
  }
}

describe('the heatmap', () => {
  it('shows a weather point’s own value at that point', () => {
    const at = render(
      shape,
      grid.cells.map(([column, row]) => (column === 2 && row === 2 ? 1 : 0)),
    )
    expect(at(0.5, 0.5).value).toBeGreaterThan(0.97)
  })

  it('blends evenly between points', () => {
    const at = render(
      shape,
      grid.cells.map(([column]) => column / 4),
    )
    for (const share of [0.3, 0.4, 0.5, 0.65]) expect(at(share, 0.5).value).toBeCloseTo(share, 1)
  })

  it('puts north at the top', () => {
    const at = render(
      shape,
      grid.cells.map(([, row]) => row / 4),
    )
    expect(at(0.5, 0.4).value).toBeGreaterThan(at(0.5, 0.6).value)
  })

  it('is solid on the road and fades to nothing beyond the reach', () => {
    const at = render(
      shape,
      grid.cells.map(() => 1),
    )
    expect(at(0.5, 0.5).alpha).toBe(255)
    expect(at(0.5, 0.3).alpha).toBeGreaterThan(0)
    expect(at(0.5, 0.3).alpha).toBeLessThan(255)
    expect(at(0.5, 0.02).alpha).toBe(0)
  })

  it('ignores missing points instead of treating them as calm', () => {
    const withoutOne = { ...grid, cells: grid.cells.filter(([x, y]) => x !== 2 || y !== 2) }
    const partial = buildHeatmapShape(withoutOne, [road])
    const at = render(
      partial,
      withoutOne.cells.map(() => 1),
    )
    expect(at(0.45, 0.45).value).toBe(1)
  })
})

describe('valuesAt', () => {
  const hours = [Float32Array.of(0, 1), Float32Array.of(1, 0.5)]

  it('uses the forecast itself on the hour', () => {
    expect([...valuesAt(hours, 0)]).toEqual([0, 1])
    expect([...valuesAt(hours, 1)]).toEqual([1, 0.5])
  })

  it('blends between hours', () => {
    expect([...valuesAt(hours, 0.5)]).toEqual([0.5, 0.75])
  })
})
