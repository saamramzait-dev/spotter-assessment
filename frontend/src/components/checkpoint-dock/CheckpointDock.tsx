import { cn } from 'cn'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { ToggleGroup } from 'radix-ui'
import { useEffect, useRef } from 'react'
import { RiskBadge } from '@/components/RiskBadge'
import { Button } from '@/components/ui/button'
import { useRiskColors } from '@/hooks/use-risk-colors'
import { formatEta, formatMiles } from '@/lib/format'
import { DURATION, gsap, prefersReducedMotion, useGSAP } from '@/lib/motion'
import { RISK_STYLES } from '@/lib/risk'
import type { CheckpointDockProps } from '@/types'
import { Readout } from './Readout'

/** Every checkpoint on the selected route: taller and warmer bars mean higher risk. */
export function CheckpointDock({ route, selectedIndex, onSelect }: CheckpointDockProps) {
  const colors = useRiskColors()
  const stripRef = useRef<HTMLDivElement>(null)
  const checkpoint = route.checkpoints[selectedIndex]
  const lastIndex = route.checkpoints.length - 1

  useGSAP(
    () => {
      if (prefersReducedMotion()) return
      // One sweep over the whole strip: long routes have hundreds of bars.
      gsap.fromTo(
        '[data-bars]',
        { clipPath: 'inset(0% 100% 0% 0%)' },
        { clipPath: 'inset(0% 0% 0% 0%)', duration: DURATION.base, clearProps: 'clipPath' },
      )
    },
    { scope: stripRef, dependencies: [route] },
  )

  // Keep the chosen bar visible when the strip scrolls sideways, without moving the page.
  useEffect(() => {
    const strip = stripRef.current
    const bar = strip?.querySelector<HTMLElement>('[data-state=on]')
    if (!strip || !bar) return
    strip.scrollTo({ left: bar.offsetLeft - strip.clientWidth / 2 })
  }, [selectedIndex, route])

  if (!checkpoint) return null

  return (
    <section
      aria-label={`Weather checkpoints on ${route.name}`}
      className="rounded-2xl border bg-card p-4 shadow-2xl shadow-black/15 dark:shadow-black/40"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div className="flex items-center gap-3" aria-live="polite">
          <p className="text-lg font-semibold tabular-nums">Mile {Math.round(checkpoint.mile)}</p>
          <RiskBadge risk={checkpoint.risk} />
        </div>
        <dl className="order-last grid w-full grid-cols-3 gap-x-6 gap-y-3 sm:order-none sm:flex sm:w-auto">
          <Readout label="ETA" value={formatEta(checkpoint.eta)} />
          <Readout label="Wind" value={`${Math.round(checkpoint.wind_mph)} mph`} />
          <Readout label="Gusts" value={`${Math.round(checkpoint.gust_mph)} mph`} />
          <Readout label="Rain" value={`${checkpoint.rain_in_per_hr.toFixed(2)} in/hr`} />
          <Readout label="Snow" value={`${checkpoint.snow_in_per_hr.toFixed(1)} in/hr`} />
        </dl>
        <div className="flex gap-1">
          <Button
            type="button"
            variant="outline"
            className="size-11"
            aria-label="Previous checkpoint"
            disabled={selectedIndex === 0}
            onClick={() => onSelect(selectedIndex - 1)}
          >
            <ChevronLeft />
          </Button>
          <Button
            type="button"
            variant="outline"
            className="size-11"
            aria-label="Next checkpoint"
            disabled={selectedIndex === lastIndex}
            onClick={() => onSelect(selectedIndex + 1)}
          >
            <ChevronRight />
          </Button>
        </div>
      </div>

      <div ref={stripRef} className="relative mt-3 overflow-x-auto pb-1">
        <ToggleGroup.Root
          type="single"
          data-bars
          aria-label="Checkpoints"
          value={String(selectedIndex)}
          onValueChange={(value) => value && onSelect(Number(value))}
          className="flex h-16 min-w-full items-end"
        >
          {route.checkpoints.map((item, index) => {
            const { label, rank } = RISK_STYLES[item.risk]
            return (
              <ToggleGroup.Item
                key={item.mile}
                value={String(index)}
                aria-label={`Mile ${Math.round(item.mile)}, ${formatEta(item.eta)}, ${label} risk`}
                className="group flex h-full min-w-2.5 flex-1 items-end rounded-sm px-px outline-none hover:bg-accent/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset data-[state=on]:bg-accent"
              >
                <span
                  className={cn(
                    'w-full rounded-[3px]',
                    'opacity-65 group-hover:opacity-100 group-data-[state=on]:opacity-100',
                  )}
                  style={{ height: `${20 + rank * 20}%`, backgroundColor: colors.fill[item.risk] }}
                />
              </ToggleGroup.Item>
            )
          })}
        </ToggleGroup.Root>
      </div>
      <div className="mt-1 flex justify-between text-xs text-muted-foreground tabular-nums" aria-hidden>
        <span>Start</span>
        <span>{formatMiles(route.distance_miles)}</span>
      </div>
    </section>
  )
}
