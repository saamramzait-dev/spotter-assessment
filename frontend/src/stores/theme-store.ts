import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { savedThemeSchema } from '@/schemas/theme'
import type { Theme, ThemeState } from '@/types'

/** Also read by the script in index.html that sets the theme before the first paint. */
const STORAGE_KEY = 'theme'
const BROWSER_BAR_COLORS: Record<Theme, string> = { light: '#f4f6fb', dark: '#0a0e1f' }

const deviceQuery = window.matchMedia('(prefers-color-scheme: dark)')
const deviceTheme = (): Theme => (deviceQuery.matches ? 'dark' : 'light')

const currentTheme = ({ choice, device }: ThemeState): Theme => choice ?? device

export const useThemeStore = create<ThemeState>()(
  persist(
    (set) => ({
      choice: null,
      device: deviceTheme(),
      toggleTheme: () =>
        set((state) => ({ choice: currentTheme(state) === 'dark' ? 'light' : 'dark' })),
    }),
    {
      name: STORAGE_KEY,
      partialize: ({ choice }) => ({ choice }),
      // Ignore anything unexpected in storage and follow the device instead.
      merge: (saved, initial) => {
        const parsed = savedThemeSchema.safeParse(saved)
        return parsed.success ? { ...initial, ...parsed.data } : initial
      },
    },
  ),
)

/** The theme in use: the user's choice, or the device setting until they choose. */
export function useTheme(): Theme {
  return useThemeStore(currentTheme)
}

/** Keep the page in step with the store, and the store in step with the device. */
export function startThemeSync(): void {
  const apply = (state: ThemeState) => {
    const theme = currentTheme(state)
    document.documentElement.classList.toggle('dark', theme === 'dark')
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', BROWSER_BAR_COLORS[theme])
  }
  apply(useThemeStore.getState())
  useThemeStore.subscribe(apply)
  deviceQuery.addEventListener('change', () => useThemeStore.setState({ device: deviceTheme() }))
}
