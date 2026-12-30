import { Badge } from '@/components/ui/badge'
import { useRiskColors } from '@/hooks/use-risk-colors'
import { RISK_STYLES } from '@/lib/risk'
import type { RiskBadgeProps } from '@/types'

export function RiskBadge({ risk }: RiskBadgeProps) {
  const { label, icon: Icon } = RISK_STYLES[risk]
  const color = useRiskColors().text[risk]
  return (
    <Badge
      variant="outline"
      style={{ color, borderColor: `${color}66`, backgroundColor: `${color}1a` }}
    >
      <Icon aria-hidden />
      {label}
    </Badge>
  )
}
