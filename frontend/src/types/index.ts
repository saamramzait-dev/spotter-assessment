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
}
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
  selectedRouteId: string | null
  selectedCheckpoint: number
  onSelectRoute: (id: string) => void
  onSelectCheckpoint: (index: number) => void
}
