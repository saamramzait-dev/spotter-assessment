import { cn } from 'cn'
import { ShieldCheck } from 'lucide-react'
import { AnimatedNumber } from '@/components/AnimatedNumber'
import { RiskBadge } from '@/components/RiskBadge'
import { formatDuration, formatEta, formatMiles } from '@/lib/format'
import type { RouteCardProps } from '@/types'
import { RiskStrip } from './RiskStrip'

export function RouteCard({ route, isRecommended, isSelected, onSelect }: RouteCardProps) {
  return (
    <button
      type="button"
      aria-pressed={isSelected}
      onClick={onSelect}
      data-animate
      className={cn(
        'block w-full rounded-xl border bg-card p-4 text-left outline-none transition-colors',
        'hover:border-primary/50 focus-visible:ring-3 focus-visible:ring-ring/60',
        isSelected && 'border-primary bg-accent/50 hover:border-primary',
      )}
    >
      {isRecommended && (
        <span className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-primary">
          <ShieldCheck aria-hidden className="size-4" />
          Recommended
        </span>
      )}
      <span className="flex items-start justify-between gap-3">
        <span className="font-semibold">{route.name}</span>
        <RiskBadge risk={route.worst_risk} />
      </span>
      <span className="mt-2 mb-3 flex flex-wrap items-baseline gap-x-3 tabular-nums">
        <span className="text-2xl font-semibold tracking-tight">
          <AnimatedNumber value={route.duration_seconds} format={formatDuration} />
        </span>
        <span className="text-sm text-muted-foreground">
          <AnimatedNumber value={route.distance_miles} format={formatMiles} /> · arrives{' '}
          {formatEta(route.arrival_at)}
        </span>
      </span>
      <RiskStrip route={route} isSelected={isSelected} />
    </button>
  )
}
