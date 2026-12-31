import { ChevronDown } from 'lucide-react'
import { lazy, Suspense, useRef, useState } from 'react'
import { useTripPlan } from '@/api/trips'
import { useCorridorForecast } from '@/api/weather'
import { CheckpointDock } from '@/components/checkpoint-dock/CheckpointDock'
import { ErrorMessage } from '@/components/ErrorMessage'
import { ForecastPanel } from '@/components/forecast/ForecastPanel'
import { CollapsedPanel } from '@/components/route-results/CollapsedPanel'
import { ResultsSkeleton } from '@/components/route-results/ResultsSkeleton'
import { RouteResults } from '@/components/route-results/RouteResults'
import { TripForm } from '@/components/trip-form/TripForm'
import { TripSummary } from '@/components/trip-form/TripSummary'
import { ThemeToggle } from '@/components/ThemeToggle'
import { Button } from '@/components/ui/button'
import { useIsDesktop } from '@/hooks/use-is-desktop'
import { driveHours, hoursToForecast } from '@/lib/forecast-hours'
import { DURATION, gsap, prefersReducedMotion, useGSAP } from '@/lib/motion'
import { worstCheckpointIndex } from '@/lib/risk'
import { useForecastStore } from '@/stores/forecast-store'
import type { TripFormValues, TripPlan, TripSearch } from '@/types'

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
  const [wantsCollapsed, setWantsCollapsed] = useState(false)
  const panelRef = useRef<HTMLDivElement>(null)
  const collapseRef = useRef<HTMLButtonElement>(null)
  const wasCollapsedRef = useRef(false)
  const [lastSearch, setLastSearch] = useState<TripSearch | null>(null)
  /** The last search that worked. It stays until another one does. */
  const [results, setResults] = useState<(TripSearch & { plan: TripPlan }) | null>(null)
  const { mutate, reset, error, isPending } = useTripPlan()
  const plan = results?.plan
  const request = results?.request
  const forecast = useCorridorForecast(plan, request)
  const isDesktop = useIsDesktop()

  const route = plan?.routes.find(({ id }) => id === routeId)
  const canCollapse = isDesktop && !isEditing && !isPending && route !== undefined
  const isCollapsed = canCollapse && wantsCollapsed

  // The panel stays on the page while collapsed, so it keeps its scroll position. `inert` switches it off.
  useGSAP(
    () => {
      // Opened again: keyboard users land on the button that collapses it.
      if (wasCollapsedRef.current && !isCollapsed) collapseRef.current?.focus({ preventScroll: true })
      wasCollapsedRef.current = isCollapsed
      gsap.to(panelRef.current, {
        yPercent: isCollapsed ? 60 : 0,
        opacity: isCollapsed ? 0 : 1,
        duration: prefersReducedMotion() ? 0 : DURATION.base,
        clearProps: isCollapsed ? '' : 'all',
      })
    },
    { dependencies: [isCollapsed] },
  )

  function selectRoute(id: string, from: TripPlan | undefined = plan) {
    const next = from?.routes.find((option) => option.id === id)
    if (!next) return
    setRouteId(id)
    setCheckpointIndex(worstCheckpointIndex(next.checkpoints))
  }

  function compareRoutes(search: TripSearch) {
    setLastSearch(search)
    mutate(search.request, {
      onSuccess: (found) => {
        setResults({ ...search, plan: found })
        const first = found.recommended_route_id ?? found.routes[0]?.id
        if (first) selectRoute(first, found)
        useForecastStore.getState().restart()
        setIsEditing(false)
        window.scrollTo({ top: 0 })
      },
    })
  }

  /** Leave the form as if it was never opened. Also gives up on a search that is still running. */
  function backToResults() {
    if (!results) return
    reset()
    setValues(results.values)
    setIsEditing(false)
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
            isPanelCollapsed={isCollapsed}
            onSelectRoute={selectRoute}
            onSelectCheckpoint={setCheckpointIndex}
          />
        </Suspense>
      </div>

      <main className="relative space-y-4 p-4 lg:space-y-0 lg:pointer-events-none lg:z-10 lg:h-full">
        <div
          ref={panelRef}
          inert={isCollapsed}
          className="space-y-5 lg:pointer-events-auto lg:ml-auto lg:max-h-full lg:w-[400px] lg:overflow-y-auto lg:rounded-2xl lg:border lg:bg-card lg:p-5 lg:shadow-2xl lg:shadow-black/15 dark:lg:shadow-black/40"
        >
          <header className="flex items-start justify-between gap-3">
            <div>
              <h1 className="text-xl font-semibold tracking-tight">Galeroute</h1>
              <p className="mt-1 text-sm text-muted-foreground">
                Weather-aware truck routing for your load and schedule.
              </p>
            </div>
            <div className="flex gap-2">
              <ThemeToggle />
              {canCollapse && (
                <Button
                  ref={collapseRef}
                  type="button"
                  variant="outline"
                  className="size-11"
                  aria-label="Collapse the trip panel"
                  onClick={() => setWantsCollapsed(true)}
                >
                  <ChevronDown aria-hidden />
                </Button>
              )}
            </div>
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
              onSubmit={(request) => compareRoutes({ request, values })}
              isPending={isPending}
              onBack={results ? backToResults : undefined}
            />
          )}

          {!isDesktop && !isEditing && forecastPanel}
          {isPending && <ResultsSkeleton />}
          {error && lastSearch && (
            <ErrorMessage message={error.message} onRetry={() => compareRoutes(lastSearch)} />
          )}
          {!isEditing && !isPending && results && routeId && (
            <RouteResults
              plan={results.plan}
              selectedRouteId={routeId}
              onSelectRoute={selectRoute}
              onRetry={() => compareRoutes(results)}
            />
          )}
        </div>

        {route && (
          <div className="space-y-3 lg:pointer-events-auto lg:absolute lg:right-[432px] lg:bottom-4 lg:left-4">
            {isDesktop && forecastPanel}
            <CheckpointDock
              route={route}
              selectedIndex={checkpointIndex}
              onSelect={setCheckpointIndex}
            />
          </div>
        )}

        {isCollapsed && plan && (
          <div className="pointer-events-auto absolute right-4 bottom-4 w-[400px] animate-in fade-in slide-in-from-bottom-6 duration-500 motion-reduce:animate-none">
            <CollapsedPanel plan={plan} route={route} onExpand={() => setWantsCollapsed(false)} />
          </div>
        )}
      </main>
    </div>
  )
}
