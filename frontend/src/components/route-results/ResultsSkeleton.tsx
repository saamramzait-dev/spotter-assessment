import { Skeleton } from '@/components/ui/skeleton'

export function ResultsSkeleton() {
  return (
    <div role="status" className="space-y-3">
      <span className="sr-only">Comparing routes</span>
      {[0, 1, 2].map((index) => (
        <Skeleton key={index} className="h-36 rounded-xl motion-reduce:animate-none" />
      ))}
    </div>
  )
}
