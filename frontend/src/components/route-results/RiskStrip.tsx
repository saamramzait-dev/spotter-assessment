import { useRef } from 'react'
import { useRiskColors } from '@/hooks/use-risk-colors'
import { DURATION, gsap, prefersReducedMotion, useGSAP } from '@/lib/motion'
import { RISK_LEVELS, RISK_STYLES, riskSpans } from '@/lib/risk'
import { formatMiles } from '@/lib/format'
import type { RiskStripProps } from '@/types'

/** The route from start to finish, coloured by risk, with miles at each level below. */
export function RiskStrip({ route, isSelected }: RiskStripProps) {
  const colors = useRiskColors()
  const barRef = useRef<HTMLDivElement>(null)

  useGSAP(
    () => {
      if (!isSelected || prefersReducedMotion()) return
      gsap.from(barRef.current, { scaleX: 0, transformOrigin: 'left', duration: DURATION.base })
    },
    { dependencies: [isSelected, route] },
  )

  return (
    <div>
      <div className="h-2 overflow-hidden rounded-full bg-muted" aria-hidden>
        <div ref={barRef} className="flex h-full gap-px">
          {riskSpans(route.checkpoints).map(({ risk, start, end }) => (
            <span
              key={start}
              style={{ flexGrow: end - start, backgroundColor: colors.fill[risk] }}
            />
          ))}
        </div>
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
        {RISK_LEVELS.filter((risk) => route.miles_by_risk[risk] >= 0.5).map((risk) => (
          <li key={risk} className="flex items-center gap-1.5 tabular-nums">
            <span
              aria-hidden
              className="size-2 rounded-full"
              style={{ backgroundColor: colors.fill[risk] }}
            />
            {RISK_STYLES[risk].label} {formatMiles(route.miles_by_risk[risk])}
          </li>
        ))}
      </ul>
    </div>
  )
}
