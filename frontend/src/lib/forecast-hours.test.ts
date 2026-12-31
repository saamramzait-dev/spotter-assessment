import { describe, expect, it } from 'vitest'
import type { RouteOption } from '@/types'
import { hoursToForecast, hourTicks } from './forecast-hours'

const drive = (hours: number): RouteOption => ({
  id: 'route-1',
  name: 'Via Omaha',
  distance_miles: 1000,
  duration_seconds: hours * 3600,
  arrival_at: '2027-01-05T12:00:00Z',
  worst_risk: 'low',
  miles_by_risk: { low: 1000, moderate: 0, high: 0, severe: 0, no_travel: 0 },
  geometry: [
    [-105, 40],
    [-104, 40],
  ],
  checkpoints: [],
})

describe('hoursToForecast', () => {
  it('is 48 hours for shorter drives, as the brief asks', () => {
    expect(hoursToForecast([drive(3), drive(19.2)])).toBe(48)
  })

  it('covers the slowest route of a longer trip', () => {
    expect(hoursToForecast([drive(53.1), drive(54.03)])).toBe(55)
  })

  it('stays within what the API accepts', () => {
    expect(hoursToForecast([drive(120)])).toBe(96)
  })
})

describe('hourTicks', () => {
  const labels = (hours: number) => hourTicks(hours).map(({ label }) => label)

  it('labels every 12 hours and the last one', () => {
    expect(labels(48)).toEqual(['0 h', '12', '24', '36', '48'])
    expect(labels(55)).toEqual(['0 h', '12', '24', '36', '48', '55'])
  })

  it('drops a label that would touch the last one', () => {
    expect(labels(50)).toEqual(['0 h', '12', '24', '36', '50'])
  })
})
