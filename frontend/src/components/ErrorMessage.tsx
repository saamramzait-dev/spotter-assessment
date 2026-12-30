import { CircleX } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import type { ErrorMessageProps } from '@/types'

export function ErrorMessage({ message, onRetry }: ErrorMessageProps) {
  const ref = useRef<HTMLDivElement>(null)

  // On phones the form fills the screen, so bring the message into view.
  useEffect(() => {
    void ref.current?.scrollIntoView({ block: 'nearest' })
  }, [])

  return (
    <Alert ref={ref} variant="destructive" className="scroll-mb-4 border-destructive/40 bg-destructive/10">
      <CircleX />
      <AlertTitle>We couldn’t plan this trip</AlertTitle>
      <AlertDescription>
        <p>{message}</p>
        <Button type="button" variant="outline" className="mt-3 h-11 px-4" onClick={onRetry}>
          Try again
        </Button>
      </AlertDescription>
    </Alert>
  )
}
