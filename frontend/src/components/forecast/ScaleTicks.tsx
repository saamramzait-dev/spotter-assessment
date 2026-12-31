import type { ScaleTicksProps } from '@/types'

/** Labels at even steps, each centred on its place. The outer two stay inside the edges. */
export function ScaleTicks({ labels }: ScaleTicksProps) {
  return (
    <div className="flex justify-between text-xs whitespace-nowrap text-muted-foreground tabular-nums">
      {labels.map((label) => (
        <span key={label} className="flex w-0 justify-center first:justify-start last:justify-end">
          {label}
        </span>
      ))}
    </div>
  )
}
