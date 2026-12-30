import { lazy, Suspense, useState } from 'react'
import { useTripPlan } from '@/api/trips'
import { useCorridorForecast } from '@/api/weather'
import { CheckpointDock } from '@/components/checkpoint-dock/CheckpointDock'
import { ErrorMessage } from '@/components/ErrorMessage'
import { ForecastPanel } from '@/components/forecast/ForecastPanel'
import { ResultsSkeleton } from '@/components/route-results/ResultsSkeleton'
import { RouteResults } from '@/components/route-results/RouteResults'
import { TripForm } from '@/components/trip-form/TripForm'
import { TripSummary } from '@/components/trip-form/TripSummary'
import { ThemeToggle } from '@/components/ThemeToggle'
import { useIsDesktop } from '@/hooks/use-is-desktop'
import { driveHours, hoursToForecast } from '@/lib/forecast-hours'
import { worstCheckpointIndex } from '@/lib/risk'
import { useForecastStore } from '@/stores/forecast-store'
import type { TripFormValues, TripPlan, TripRequest } from '@/types'

// The map library is large, so the form appears first.
const TripMap = lazy(() => import('@/components/map/TripMap'))

function initialValues(): TripFormValues {
  const nextHour = new Date()
  nextHour.setHours(nextHour.getHours() + 1, 0, 0, 0)
  return {
    origin: null,
    destination: null,
    date: nextHour,
    time: `${String(nextHour.getHours()).padStart(2, '0')}:00`,
    loadWeight: '',
    interval: '25',
  }
}

export function App() {
  const [values, setValues] = useState(initialValues)
  const [isEditing, setIsEditing] = useState(true)
  const [routeId, setRouteId] = useState<string | null>(null)
  const [checkpointIndex, setCheckpointIndex] = useState(0)
  const { mutate, data: plan, variables: request, error, isPending } = useTripPlan()
  const forecast = useCorridorForecast(plan, request)
  const isDesktop = useIsDesktop()

  const route = plan?.routes.find(({ id }) => id === routeId)

  function selectRoute(id: string, from: TripPlan | undefined = plan) {
    const next = from?.routes.find((option) => option.id === id)
    if (!next) return
    setRouteId(id)
    setCheckpointIndex(worstCheckpointIndex(next.checkpoints))
  }

  function compareRoutes(trip: TripRequest) {
    mutate(trip, {
      onSuccess: (result) => {
        const first = result.recommended_route_id ?? result.routes[0]?.id
        if (first) selectRoute(first, result)
        useForecastStore.getState().restart()
        setIsEditing(false)
        window.scrollTo({ top: 0 })
      },
    })
  }

  const forecastPanel = plan && route && request && (
    <ForecastPanel
      departureAt={request.departureAt}
      hours={forecast.data ? forecast.data.views.risk.length - 1 : hoursToForecast(plan.routes)}
      driveHours={driveHours(route)}
      isLoading={forecast.isFetching && !forecast.data}
      error={forecast.data ? null : forecast.error}
      onRetry={() => void forecast.refetch()}
    />
  )

  return (
    <div className="lg:h-dvh lg:overflow-hidden">
      <div className="sticky top-0 z-20 h-[36dvh] border-b lg:absolute lg:inset-0 lg:z-0 lg:h-auto lg:border-0">
        <Suspense fallback={null}>
          <TripMap
            plan={plan ?? null}
            forecast={forecast.data ?? null}
            selectedRouteId={routeId}
            selectedCheckpoint={checkpointIndex}
            onSelectRoute={selectRoute}
            onSelectCheckpoint={setCheckpointIndex}
          />
        </Suspense>
      </div>

      <main className="relative space-y-4 p-4 lg:pointer-events-none lg:z-10 lg:h-full">
        <div className="space-y-5 lg:pointer-events-auto lg:max-h-full lg:w-[400px] lg:overflow-y-auto lg:rounded-2xl lg:border lg:bg-card lg:p-5 lg:shadow-2xl lg:shadow-black/15 dark:lg:shadow-black/40">
          <header className="flex items-start justify-between gap-3">
            <div>
              <h1 className="text-lg font-semibold tracking-tight">Weather-Aware Truck Routing</h1>
              <p className="mt-1 text-sm text-muted-foreground">
                Find the safest route for your load and the weather ahead.
              </p>
            </div>
            <ThemeToggle />
          </header>

          {!isEditing && plan && request ? (
            <TripSummary
              plan={plan}
              request={request}
              onEdit={() => {
                setIsEditing(true)
                requestAnimationFrame(() => document.getElementById('origin')?.focus())
              }}
            />
          ) : (
            <TripForm
              values={values}
              onChange={setValues}
              onSubmit={compareRoutes}
              isPending={isPending}
            />
          )}

          {!isDesktop && !isEditing && forecastPanel}
          {isPending && <ResultsSkeleton />}
          {error && request && (
            <ErrorMessage message={error.message} onRetry={() => compareRoutes(request)} />
          )}
          {!isEditing && plan && request && routeId && (
            <RouteResults
              plan={plan}
              selectedRouteId={routeId}
              onSelectRoute={selectRoute}
              onRetry={() => compareRoutes(request)}
            />
          )}
        </div>

        {route && (
          <div className="space-y-3 lg:pointer-events-auto lg:absolute lg:right-4 lg:bottom-4 lg:left-[432px]">
            {isDesktop && forecastPanel}
            <CheckpointDock
              route={route}
              selectedIndex={checkpointIndex}
              onSelect={setCheckpointIndex}
            />
          </div>
        )}
      </main>
    </div>
  )
}
