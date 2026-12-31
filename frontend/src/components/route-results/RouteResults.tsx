import { Ban, Hourglass } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { DURATION, gsap, prefersReducedMotion, useGSAP } from '@/lib/motion'
import type { RouteResultsProps } from '@/types'
import { RouteCard } from './RouteCard'

export function RouteResults({ plan, selectedRouteId, onSelectRoute, onRetry }: RouteResultsProps) {
  const containerRef = useRef<HTMLElement>(null)
  const headingRef = useRef<HTMLHeadingElement>(null)

  // The form has just been replaced, so give keyboard and screen reader users a place to land.
  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true })
  }, [plan])

  useGSAP(
    () => {
      if (prefersReducedMotion()) return
      gsap.from('[data-animate]', {
        y: 24,
        opacity: 0,
        duration: DURATION.base,
        stagger: 0.09,
        delay: 0.15,
      })
    },
    { scope: containerRef, dependencies: [plan] },
  )

  return (
    <section ref={containerRef} aria-labelledby="results-heading" className="space-y-3">
      <div>
        <h2
          id="results-heading"
          ref={headingRef}
          tabIndex={-1}
          className="text-lg font-semibold outline-none"
        >
          {plan.routes.length === 1 ? '1 route found' : `${plan.routes.length} routes compared`}
        </h2>
        {plan.recommended_route_id ? (
          <p className="text-sm text-muted-foreground">
            Best choice: {plan.recommendation_reason}
          </p>
        ) : (
          <Alert variant="destructive" className="mt-2 border-destructive/40 bg-destructive/10">
            <Ban />
            <AlertTitle>Don’t depart at this time</AlertTitle>
            <AlertDescription>
              {plan.recommendation_reason} Try a later departure. If wind is the problem, a
              lighter load may also help.
            </AlertDescription>
          </Alert>
        )}
      </div>
      {plan.routes.map((route) => (
        <RouteCard
          key={route.id}
          route={route}
          isRecommended={route.id === plan.recommended_route_id}
          isSelected={route.id === selectedRouteId}
          onSelect={() => onSelectRoute(route.id)}
        />
      ))}
      {plan.routes_incomplete && (
        <Alert>
          <Hourglass />
          <AlertTitle>Some routes may be missing</AlertTitle>
          <AlertDescription>
            <p>The routing service is busy. Try again in a minute to see every route.</p>
            <Button type="button" variant="outline" className="mt-3 h-11 px-4" onClick={onRetry}>
              Try again
            </Button>
          </AlertDescription>
        </Alert>
      )}
      <p className="text-xs text-muted-foreground">
        {plan.routes.length < 3 && !plan.routes_incomplete && 'No other truck routes here differ enough to compare. '}
        Driving time only, without rest stops. Times are in your time zone.
      </p>
    </section>
  )
}
