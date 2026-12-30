import type { z } from 'zod'
import type { themeSchema } from '@/schemas/theme'

// Theme
export type Theme = z.infer<typeof themeSchema>
export type ThemeState = {
  /** Null until the user picks a theme. */
  choice: Theme | null
  device: Theme
  toggleTheme: () => void
}
