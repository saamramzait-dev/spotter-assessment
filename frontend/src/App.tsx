import { ThemeToggle } from '@/components/ThemeToggle'

export function App() {
  return (
    <main className="p-5">
      <h1 className="text-lg font-semibold tracking-tight">Weather-Aware Truck Routing</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Find the safest route for your load and the weather ahead.
      </p>
      <ThemeToggle />
    </main>
  )
}
