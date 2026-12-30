import { create } from 'zustand'
import type { ForecastState } from '@/types'

export const FORECAST_HOURS = 48
const START = { hour: 0, isPlaying: false }

/**
 * The slider's position. The map listens to it directly, so moving the slider
 * repaints the heatmap without rendering the rest of the page.
 */
export const useForecastStore = create<ForecastState>()((set) => ({
  ...START,
  view: 'risk',
  setHour: (hour) => set({ hour }),
  setView: (view) => set({ view }),
  setPlaying: (isPlaying) => set({ isPlaying }),
  restart: () => set(START),
}))
