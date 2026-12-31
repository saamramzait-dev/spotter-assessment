import { describe, expect, it } from 'vitest'
import type { Checkpoint, LonLat, RouteOption } from '@/types'
import { truckTracker } from './truck-position'

const checkpoint = (mile: number, hour: number, position: LonLat): Checkpoint => ({
  mile,
  position,
  eta: new Date(Date.UTC(2027, 0, 5, hour)).toISOString(),
  wind_mph: 0,
  gust_mph: 0,
  rain_in_per_hr: 0,
  snow_in_per_hr: 0,
  risk: 'low',
})

// One degree along the equator, then one degree north: equal distances, two hours each.
const route: RouteOption = {
  id: 'route-1',
  name: 'Via the corner',
  distance_miles: 138,
  duration_seconds: 4 * 3600,
  arrival_at: '2027-01-05T04:00:00Z',
  worst_risk: 'low',
  miles_by_risk: { low: 138, moderate: 0, high: 0, severe: 0, no_travel: 0 },
  geometry: [
    [-100, 0],
    [-99, 0],
    [-99, 1],
  ],
  checkpoints: [checkpoint(0, 0, [-100, 0]), checkpoint(69, 2, [-99, 0]), checkpoint(138, 4, [-99, 1])],
}
const truckAt = truckTracker(route)

describe('the truck', () => {
  it('starts at the origin, facing along the road', () => {
    expect(truckAt(0).position).toEqual([-100, 0])
    expect(truckAt(0).heading).toBeCloseTo(90)
  })

  it('is halfway along a stretch after half its time', () => {
    expect(truckAt(1).position[0]).toBeCloseTo(-99.5, 2)
  })

  it('turns with the road', () => {
    expect(truckAt(2).heading).toBeCloseTo(45, 0)
    expect(truckAt(3).heading).toBeCloseTo(0)
  })

  it('stays at the destination after arrival, facing the same way', () => {
    for (const hour of [4, 30]) {
      expect(truckAt(hour).position).toEqual([-99, 1])
      expect(truckAt(hour).heading).toBeCloseTo(0)
    }
  })
})
