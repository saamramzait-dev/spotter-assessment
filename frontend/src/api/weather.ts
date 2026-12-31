import { useQuery } from '@tanstack/react-query'
import { hoursToForecast } from '@/lib/forecast-hours'
import { toCorridorForecast } from '@/lib/weather-layers'
import { corridorWeatherSchema } from '@/schemas/weather'
import type { TripPlan, TripRequest } from '@/types'
import { postJson } from './client'

const FIFTEEN_MINUTES = 15 * 60 * 1000

/** Weather around every route from departure to at least 48 hours later. Loads once per trip. */
export function useCorridorForecast(plan: TripPlan | undefined, trip: TripRequest | undefined) {
  return useQuery({
    queryKey: [
      'corridor-weather',
      trip?.origin.position,
      trip?.destination.position,
      trip?.departureAt.toISOString(),
      trip?.loadWeight,
      trip?.interval,
      // A second try can find more routes for the same trip.
      plan?.routes.map((route) => route.duration_seconds),
    ],
    queryFn: async () => {
      const weather = await postJson('/api/weather/corridor/', corridorWeatherSchema, {
        departure_at: trip?.departureAt.toISOString(),
        load_weight_lb: trip?.loadWeight,
        hours: hoursToForecast(plan?.routes ?? []),
        positions: plan?.routes.flatMap((route) =>
          route.checkpoints.map(({ position }) => position),
        ),
      })
      return toCorridorForecast(weather)
    },
    enabled: Boolean(plan && trip),
    staleTime: FIFTEEN_MINUTES,
  })
}
