import { useSyncExternalStore } from 'react'

const query = window.matchMedia('(min-width: 1024px)')

export const isDesktop = () => query.matches

export function useIsDesktop(): boolean {
  return useSyncExternalStore((onChange) => {
    query.addEventListener('change', onChange)
    return () => query.removeEventListener('change', onChange)
  }, isDesktop)
}
