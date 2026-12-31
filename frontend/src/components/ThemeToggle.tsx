import { Moon, Sun } from 'lucide-react'
import { useRef } from 'react'
import { Button } from '@/components/ui/button'
import { DURATION, gsap, prefersReducedMotion } from '@/lib/motion'
import { useTheme, useThemeStore } from '@/stores/theme-store'

export function ThemeToggle() {
  const theme = useTheme()
  const toggleTheme = useThemeStore((state) => state.toggleTheme)
  const iconRef = useRef<HTMLSpanElement>(null)

  function handleClick() {
    toggleTheme()
    if (prefersReducedMotion()) return
    gsap.fromTo(
      iconRef.current,
      { rotate: -90, scale: 0.6 },
      { rotate: 0, scale: 1, duration: DURATION.base },
    )
  }

  return (
    <Button
      type="button"
      variant="outline"
      className="size-11 shrink-0"
      aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
      onClick={handleClick}
    >
      <span ref={iconRef}>{theme === 'dark' ? <Sun aria-hidden /> : <Moon aria-hidden />}</span>
    </Button>
  )
}
