import { useMutation } from '@tanstack/react-query'
import { tripPlanSchema } from '@/schemas/trip'
import type { TripPlan, TripRequest } from '@/types'
import { postJson } from './client'

function planTrip(trip: TripRequest): Promise<TripPlan> {
  return postJson('/api/trips/plan/', tripPlanSchema, {
    origin: trip.origin,
    destination: trip.destination,
    departure_at: trip.departureAt.toISOString(),
    load_weight_lb: trip.loadWeight,
    interval_miles: trip.interval,
  })
}

export function useTripPlan() {
  return useMutation({ mutationFn: planTrip })
}
