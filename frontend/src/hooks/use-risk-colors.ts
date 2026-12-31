import { RISK_COLORS } from '@/lib/risk'
import { useTheme } from '@/stores/theme-store'
import type { RiskColors } from '@/types'

export function useRiskColors(): RiskColors {
  return RISK_COLORS[useTheme()]
}
