import { Ban, CircleAlert, CircleCheck, OctagonAlert, TriangleAlert } from 'lucide-react'
import type { Checkpoint, RiskColors, RiskLevel, RiskSpan, RiskStyle, Theme } from '@/types'

export const RISK_LEVELS: readonly RiskLevel[] = ['low', 'moderate', 'high', 'severe', 'no_travel']

export const RISK_STYLES: Record<RiskLevel, RiskStyle> = {
  low: { label: 'Low', icon: CircleCheck, rank: 0 },
  moderate: { label: 'Moderate', icon: CircleAlert, rank: 1 },
  high: { label: 'High', icon: TriangleAlert, rank: 2 },
  severe: { label: 'Severe', icon: OctagonAlert, rank: 3 },
  no_travel: { label: 'No Travel', icon: Ban, rank: 4 },
}

const DARK_COLORS: Record<RiskLevel, string> = {
  low: '#3ddc97',
  moderate: '#f7d154',
  high: '#ff9a3d',
  severe: '#ff5c6c',
  no_travel: '#e879ff',
}

/**
 * `fill` is for routes and bars, `text` for labels and their icons.
 * On light panels a yellow dark enough to read looks brown as a line, so the two differ.
 */
export const RISK_COLORS: Record<Theme, RiskColors> = {
  light: {
    fill: {
      low: '#12a066',
      moderate: '#e3a900',
      high: '#f0700f',
      severe: '#d3163b',
      no_travel: '#a02bd1',
    },
    text: {
      low: '#0a6e43',
      moderate: '#7a5600',
      high: '#a03f00',
      severe: '#b81a35',
      no_travel: '#8a1fae',
    },
  },
  dark: { fill: DARK_COLORS, text: DARK_COLORS },
}

/** Index of the first checkpoint with the highest risk. */
export function worstCheckpointIndex(checkpoints: Checkpoint[]): number {
  let worst = 0
  checkpoints.forEach((checkpoint, index) => {
    const current = checkpoints[worst]
    if (current && RISK_STYLES[checkpoint.risk].rank > RISK_STYLES[current.risk].rank) worst = index
  })
  return worst
}

/**
 * Stretches of equal risk along a route, as shares of its distance.
 * Each checkpoint speaks for the road up to halfway to its neighbours.
 */
export function riskSpans(checkpoints: Checkpoint[]): RiskSpan[] {
  const total = checkpoints.at(-1)?.mile ?? 0
  const spans: RiskSpan[] = []
  checkpoints.forEach((checkpoint, index) => {
    const next = checkpoints[index + 1]
    const end = next ? (checkpoint.mile + next.mile) / 2 / total : 1
    const last = spans.at(-1)
    if (last?.risk === checkpoint.risk) last.end = end
    else spans.push({ risk: checkpoint.risk, start: last?.end ?? 0, end })
  })
  return spans
}
