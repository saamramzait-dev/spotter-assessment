import type { ScaleTicksProps } from '@/types'

/** Labels centred on their place along a scale. The outer two stay inside the edges. */
export function ScaleTicks({ ticks }: ScaleTicksProps) {
  return (
    <div className="relative h-4 text-xs whitespace-nowrap text-muted-foreground tabular-nums">
      {ticks.map(({ label, share }) => (
        <span
          key={label}
          className="absolute flex w-0 justify-center first:justify-start last:justify-end"
          style={{ left: `${share * 100}%` }}
        >
          {label}
        </span>
      ))}
    </div>
  )
}
