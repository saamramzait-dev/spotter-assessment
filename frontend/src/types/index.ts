import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import type { z } from 'zod'
import type {
  checkpointSchema,
  placeSchema,
  riskLevelSchema,
  routeOptionSchema,
  tripPlanSchema,
  tripRequestSchema,
} from '@/schemas/trip'
import type { themeSchema } from '@/schemas/theme'
import type { corridorWeatherSchema } from '@/schemas/weather'

// Theme
export type Theme = z.infer<typeof themeSchema>
export type ThemeState = {
  /** Null until the user picks a theme. */
  choice: Theme | null
  device: Theme
  toggleTheme: () => void
}

// Data
export type RiskLevel = z.infer<typeof riskLevelSchema>
export type Place = z.infer<typeof placeSchema>
export type Checkpoint = z.infer<typeof checkpointSchema>
export type RouteOption = z.infer<typeof routeOptionSchema>
export type TripPlan = z.infer<typeof tripPlanSchema>
export type TripRequest = z.output<typeof tripRequestSchema>
export type LonLat = Place['position']

export type RiskColors = Record<'fill' | 'text', Record<RiskLevel, string>>
export type RiskStyle = { label: string; icon: LucideIcon; rank: number }
export type RiskSpan = { risk: RiskLevel; start: number; end: number }
export type MeasuredLine = {
  coordinates: LonLat[]
  /** Share of total road distance at each vertex, 0 to 1. */
  distance: number[]
  /** Share of on-screen (Mercator) length at each vertex, 0 to 1. */
  screen: number[]
}

// Heatmap
export type CorridorWeather = z.infer<typeof corridorWeatherSchema>
export type CorridorGrid = CorridorWeather['grid']
export type WeatherView = 'risk' | 'wind' | 'rain' | 'snow'
/** For each view, one list per hour with every grid point's place on the colour scale, 0 to 1. */
export type CorridorForecast = { grid: CorridorGrid; views: Record<WeatherView, Float32Array[]> }
export type HeatmapShape = {
  width: number
  height: number
  /** Clockwise from the north-west, as MapLibre expects. */
  corners: [LonLat, LonLat, LonLat, LonLat]
  pixels: Uint32Array
  /** Four grid points per pixel, with their `weights`. */
  points: Uint16Array
  weights: Float32Array
  fades: Float32Array
}
/** `heading` is in degrees clockwise from north. */
export type TruckPlace = { position: LonLat; heading: number }
export type WeatherScale = {
  label: string
  /** Values at the five evenly spaced stops of the scale. */
  stops: [number, number, number, number, number]
  ticks: string[]
  unit: string
}
export type Heatmap = {
  paint: (hour: number, view: WeatherView, theme: Theme) => void
  remove: () => void
}
export type ForecastState = {
  /** Hours after departure. Not always whole. */
  hour: number
  view: WeatherView
  isPlaying: boolean
  setHour: (hour: number) => void
  setView: (view: WeatherView) => void
  setPlaying: (isPlaying: boolean) => void
  restart: () => void
}
export type ForecastPanelProps = {
  departureAt: Date
  /** The slider's last hour. */
  hours: number
  /** How long the selected route takes. */
  driveHours: number
  isLoading: boolean
  error: Error | null
  onRetry: () => void
}
export type ForecastSliderProps = {
  departureAt: Date
  hours: number
  driveHours: number
  disabled: boolean
}
/** `share` is the place along the scale, 0 to 1. */
export type ScaleTick = { label: string; share: number }
export type ScaleTicksProps = { ticks: ScaleTick[] }
export type ForecastClockProps = { departureAt: Date; driveHours: number; isLoading: boolean }

// Trip form
export type TripFormValues = {
  origin: Place | null
  destination: Place | null
  date: Date | undefined
  time: string
  loadWeight: string
  interval: string
}
export type TripFormField = keyof TripFormValues
export type TripFormErrors = Partial<Record<TripFormField, string>>
export type TripFormProps = {
  values: TripFormValues
  onChange: (values: TripFormValues) => void
  onSubmit: (request: TripRequest) => void
  isPending: boolean
  /** Missing until there are results to go back to. */
  onBack: (() => void) | undefined
}
/** A search as sent, with the form as it was filled in. */
export type TripSearch = { request: TripRequest; values: TripFormValues }
export type FormFieldProps = {
  id: string
  label: string
  error: string | undefined
  children: ReactNode
}
export type PlacePickerProps = {
  id: TripFormField
  label: string
  value: Place | null
  error: string | undefined
  onChange: (value: Place) => void
}
export type DatePickerProps = {
  id: string
  value: Date | undefined
  invalid: boolean
  onChange: (value: Date | undefined) => void
}
export type TripSummaryProps = { plan: TripPlan; request: TripRequest; onEdit: () => void }

// Results
export type CollapsedPanelProps = {
  plan: TripPlan
  route: RouteOption
  onExpand: () => void
}
export type RouteResultsProps = {
  plan: TripPlan
  selectedRouteId: string
  onSelectRoute: (id: string) => void
  onRetry: () => void
}
export type RouteCardProps = {
  route: RouteOption
  isRecommended: boolean
  isSelected: boolean
  onSelect: () => void
}
export type RiskStripProps = { route: RouteOption; isSelected: boolean }
export type RiskBadgeProps = { risk: RiskLevel }
export type AnimatedNumberProps = { value: number; format: (value: number) => string }
export type CheckpointDockProps = {
  route: RouteOption
  selectedIndex: number
  onSelect: (index: number) => void
}
export type ReadoutProps = { label: string; value: string }
export type ErrorMessageProps = { message: string; onRetry: () => void }

// Map
export type MapPalette = Record<
  'land' | 'green' | 'water' | 'road' | 'border' | 'label' | 'halo' | 'mutedRoute',
  string
>
export type TripMapProps = {
  plan: TripPlan | null
  forecast: CorridorForecast | null
  selectedRouteId: string | null
  selectedCheckpoint: number
  isPanelCollapsed: boolean
  onSelectRoute: (id: string) => void
  onSelectCheckpoint: (index: number) => void
}
