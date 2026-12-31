import { Truck } from 'lucide-react'

/** Where the truck is at the slider's hour. Decorative: the slider announces the time. */
export function TruckPin() {
  return (
    <div
      aria-hidden
      className="pointer-events-none flex size-8 items-center justify-center rounded-full border-2 border-background bg-foreground text-background shadow-lg"
    >
      <Truck className="size-4" />
    </div>
  )
}
