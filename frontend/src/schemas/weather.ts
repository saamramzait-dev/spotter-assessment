import { z } from 'zod'

/** One list per hour from departure, in the order of `grid.cells`. */
const hourlySchema = z.array(z.array(z.number())).length(49)

export const corridorWeatherSchema = z.object({
  grid: z.object({
    south_west: z.tuple([z.number(), z.number()]),
    lon_step: z.number().positive(),
    lat_step: z.number().positive(),
    columns: z.number().int().min(2),
    rows: z.number().int().min(2),
    reach_miles: z.number().positive(),
    /** Column and row of every point with weather, counted from the south-west corner. */
    cells: z.array(z.tuple([z.number(), z.number()])).min(1),
  }),
  wind_mph: hourlySchema,
  rain_in_per_hr: hourlySchema,
  snow_in_per_hr: hourlySchema,
  /** 0 (Low) to 4 (No Travel), with the load rules applied. */
  risk_rank: hourlySchema,
})
