import { useRef } from 'react'
import { useRiskColors } from '@/hooks/use-risk-colors'
import { formatEta } from '@/lib/format'
import { DURATION, gsap, prefersReducedMotion, useGSAP } from '@/lib/motion'
import { RISK_STYLES } from '@/lib/risk'
import type { Checkpoint } from '@/types'

/** Label for the chosen checkpoint. Decorative: the dock has the same details as text. */
export function CheckpointPin({ checkpoint }: { checkpoint: Checkpoint }) {
  const ringRef = useRef<HTMLSpanElement>(null)
  const { label, icon: Icon, rank } = RISK_STYLES[checkpoint.risk]
  const colors = useRiskColors()
  const fill = colors.fill[checkpoint.risk]
  const text = colors.text[checkpoint.risk]

  useGSAP(
    () => {
      if (prefersReducedMotion() || rank < RISK_STYLES.severe.rank) return
      gsap.fromTo(
        ringRef.current,
        { scale: 1, opacity: 0.9 },
        { scale: 2.6, opacity: 0, duration: DURATION.draw, delay: DURATION.quick },
      )
    },
    { dependencies: [checkpoint] },
  )

  return (
    <div className="pointer-events-none flex flex-col items-center" aria-hidden>
      <div className="flex items-center gap-1.5 rounded-lg border bg-popover px-2.5 py-1.5 text-xs whitespace-nowrap shadow-lg">
        <Icon className="size-3.5" style={{ color: text }} />
        <span className="font-semibold" style={{ color: text }}>
          {label}
        </span>
        <span className="text-popover-foreground tabular-nums">{formatEta(checkpoint.eta)}</span>
      </div>
      <span className="h-2 w-px bg-foreground/60" />
      <span className="relative -mb-2 size-4">
        <span
          ref={ringRef}
          className="absolute inset-0 rounded-full border-2 opacity-0"
          style={{ borderColor: fill }}
        />
        <span
          className="absolute inset-0 rounded-full border-2 border-foreground"
          style={{ backgroundColor: fill }}
        />
      </span>
    </div>
  )
}
