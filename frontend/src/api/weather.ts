import { useQuery } from '@tanstack/react-query'
import { toCorridorForecast } from '@/lib/weather-layers'
import { corridorWeatherSchema } from '@/schemas/weather'
import type { TripPlan, TripRequest } from '@/types'
import { postJson } from './client'

const FIFTEEN_MINUTES = 15 * 60 * 1000

/** Weather around every route for the 48 hours after departure. Loads once per trip. */
export function useCorridorForecast(plan: TripPlan | undefined, trip: TripRequest | undefined) {
  return useQuery({
    queryKey: [
      'corridor-weather',
      trip?.origin.position,
      trip?.destination.position,
      trip?.departureAt.toISOString(),
      trip?.loadWeight,
      trip?.interval,
    ],
    queryFn: async () => {
      const weather = await postJson('/api/weather/corridor/', corridorWeatherSchema, {
        departure_at: trip?.departureAt.toISOString(),
        load_weight_lb: trip?.loadWeight,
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
