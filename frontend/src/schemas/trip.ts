import { z } from 'zod'

export const MAX_LOAD_LB = 80_000
/** Forecasts reach 16 days ahead; the rest is left for the drive itself. */
export const MAX_DAYS_AHEAD = 12
export const MIN_SEARCH_LENGTH = 3

export const riskLevelSchema = z.enum(['low', 'moderate', 'high', 'severe', 'no_travel'])

const lonLatSchema = z.tuple([z.number(), z.number()])

export const placeSchema = z.object({
  id: z.string(),
  name: z.string(),
  position: lonLatSchema,
})

export const placeSearchSchema = z.object({ places: z.array(placeSchema) })

export const checkpointSchema = z.object({
  mile: z.number(),
  position: lonLatSchema,
  eta: z.iso.datetime({ offset: true }),
  wind_mph: z.number(),
  gust_mph: z.number(),
  rain_in_per_hr: z.number(),
  snow_in_per_hr: z.number(),
  risk: riskLevelSchema,
})

export const routeOptionSchema = z.object({
  id: z.string(),
  name: z.string(),
  distance_miles: z.number(),
  duration_seconds: z.number(),
  arrival_at: z.iso.datetime({ offset: true }),
  worst_risk: riskLevelSchema,
  miles_by_risk: z.record(riskLevelSchema, z.number()),
  geometry: z.array(lonLatSchema).min(2),
  checkpoints: z.array(checkpointSchema).min(2),
})

export const tripPlanSchema = z.object({
  origin: placeSchema,
  destination: placeSchema,
  /** Null when every route includes No Travel conditions. */
  recommended_route_id: z.string().nullable(),
  recommendation_reason: z.string(),
  /** True when the routing service was too busy to look for every alternative. */
  routes_incomplete: z.boolean(),
  /** Best first. */
  routes: z.array(routeOptionSchema).min(1),
})

/** Form values as typed, turned into a valid request or field errors. */
export const tripRequestSchema = z
  .object({
    origin: placeSchema.nullable().refine((place) => place !== null, 'Choose where the trip starts.'),
    destination: placeSchema
      .nullable()
      .refine((place) => place !== null, 'Choose where the trip ends.'),
    date: z.date({ error: 'Choose a departure date.' }),
    time: z.string().regex(/^\d{2}:\d{2}$/, 'Enter a departure time.'),
    loadWeight: z
      .string()
      .trim()
      .regex(/^\d[\d,]*$/, 'Enter the load weight in pounds.')
      .transform((value) => Number(value.replaceAll(',', '')))
      .pipe(
        z
          .number()
          .min(1, 'Enter the load weight in pounds.')
          .max(MAX_LOAD_LB, `Enter ${MAX_LOAD_LB.toLocaleString('en-US')} lb or less.`),
      ),
    interval: z.enum(['10', '25', '50']).transform(Number),
  })
  .transform(({ date, time, ...rest }, context) => {
    const departure = new Date(`${toDateString(date)}T${time}`)
    const latest = Date.now() + MAX_DAYS_AHEAD * 24 * 60 * 60 * 1000
    if (rest.origin.id === rest.destination.id) {
      context.addIssue({
        code: 'custom',
        path: ['destination'],
        message: 'Choose a different place from the origin.',
      })
    }
    // One minute of slack, because the picker has no seconds.
    if (departure.getTime() < Date.now() - 60_000) {
      context.addIssue({ code: 'custom', path: ['time'], message: 'Choose a time in the future.' })
    } else if (departure.getTime() > latest) {
      context.addIssue({
        code: 'custom',
        path: ['date'],
        message: `Forecasts only cover the next ${MAX_DAYS_AHEAD} days.`,
      })
    }
    return { ...rest, departureAt: departure }
  })

function toDateString(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}
