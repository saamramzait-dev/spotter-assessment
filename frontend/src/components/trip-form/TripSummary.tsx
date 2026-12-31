import { ArrowRight, Pencil } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { formatDateTime, formatPounds } from '@/lib/format'
import type { TripSummaryProps } from '@/types'

/** Replaces the form once there are results. */
export function TripSummary({ plan, request, onEdit }: TripSummaryProps) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl bg-muted p-3">
      <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-x-1.5 font-semibold">
          {plan.origin.name}
          <ArrowRight aria-label="to" className="size-4 text-primary" />
          {plan.destination.name}
        </p>
        <p className="mt-0.5 text-sm text-muted-foreground">
          {formatDateTime(request.departureAt)} · {formatPounds(request.loadWeight)}
        </p>
      </div>
      <Button type="button" variant="outline" className="h-11" onClick={onEdit}>
        <Pencil aria-hidden />
        Edit
      </Button>
    </div>
  )
}
