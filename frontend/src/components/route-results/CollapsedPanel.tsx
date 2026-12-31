import { ChevronUp } from 'lucide-react'
import { RiskBadge } from '@/components/RiskBadge'
import { Button } from '@/components/ui/button'
import { formatDuration, formatEta } from '@/lib/format'
import type { CollapsedPanelProps } from '@/types'

/** The trip panel folded down to one bar, so the map has the whole screen. */
export function CollapsedPanel({ plan, route, onExpand }: CollapsedPanelProps) {
  return (
    <section
      aria-label="Trip in brief"
      className="flex items-center gap-3 rounded-2xl border bg-card p-4 shadow-2xl shadow-black/15 dark:shadow-black/40"
    >
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm text-muted-foreground">
          {plan.origin.name} to {plan.destination.name}
        </p>
        <div className="mt-1 flex items-center gap-2">
          <p className="truncate font-semibold">{route.name}</p>
          <RiskBadge risk={route.worst_risk} />
        </div>
        <p className="mt-1 text-sm tabular-nums">
          <span className="font-semibold">{formatDuration(route.duration_seconds)}</span>
          <span className="text-muted-foreground"> · arrives {formatEta(route.arrival_at)}</span>
        </p>
      </div>
      {/* Focus lands here, on the button that undoes the collapse. */}
      <Button
        type="button"
        variant="outline"
        className="size-11 shrink-0"
        aria-label="Open the trip panel"
        autoFocus
        onClick={onExpand}
      >
        <ChevronUp aria-hidden />
      </Button>
    </section>
  )
}
