import { ArrowLeft, ArrowUpDown, LoaderCircle, Route } from 'lucide-react'
import { useRef, useState } from 'react'
import type { FormEvent, KeyboardEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { DURATION, gsap, prefersReducedMotion, useGSAP } from '@/lib/motion'
import { tripRequestSchema } from '@/schemas/trip'
import type { TripFormErrors, TripFormField, TripFormProps } from '@/types'
import { DatePicker } from './DatePicker'
import { FormField } from './FormField'
import { PlacePicker } from './PlacePicker'

/** In the order they appear, so focus goes to the first invalid one. */
const FIELD_ORDER: TripFormField[] = [
  'origin',
  'destination',
  'date',
  'time',
  'loadWeight',
  'interval',
]

export function TripForm({ values, onChange, onSubmit, isPending, onBack }: TripFormProps) {
  const [errors, setErrors] = useState<TripFormErrors>({})
  const formRef = useRef<HTMLFormElement>(null)

  useGSAP(
    () => {
      if (prefersReducedMotion()) return
      gsap.from('[data-animate]', { y: 14, opacity: 0, duration: DURATION.base, stagger: 0.05 })
    },
    { scope: formRef },
  )

  function update<Field extends TripFormField>(field: Field, value: (typeof values)[Field]) {
    onChange({ ...values, [field]: value })
    setErrors((current) => ({ ...current, [field]: undefined }))
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const result = tripRequestSchema.safeParse(values)
    if (result.success) {
      setErrors({})
      onSubmit(result.data)
      return
    }
    const found: TripFormErrors = {}
    for (const field of FIELD_ORDER) {
      const issue = result.error.issues.find(({ path }) => path[0] === field)
      if (issue) found[field] = issue.message
    }
    setErrors(found)
    const firstInvalid = FIELD_ORDER.find((field) => found[field])
    if (firstInvalid) document.getElementById(firstInvalid)?.focus()
  }

  function handleKey(event: KeyboardEvent) {
    // An open list or calendar uses Escape to close itself first.
    if (event.key === 'Escape' && !event.defaultPrevented) onBack?.()
  }

  return (
    <form
      ref={formRef}
      noValidate
      onSubmit={handleSubmit}
      onKeyDown={handleKey}
      className="space-y-4"
    >
      {onBack && (
        <Button type="button" variant="ghost" className="-ml-2.5 h-11 lg:h-9" onClick={onBack}>
          <ArrowLeft aria-hidden />
          Back to results
        </Button>
      )}
      <div className="relative space-y-4">
        <PlacePicker
          id="origin"
          label="Origin"
          value={values.origin}
          error={errors.origin}
          onChange={(value) => update('origin', value)}
        />
        <PlacePicker
          id="destination"
          label="Destination"
          value={values.destination}
          error={errors.destination}
          onChange={(value) => update('destination', value)}
        />
        <Button
          type="button"
          variant="ghost"
          className="absolute -top-2.5 right-0 h-8 px-2 text-xs text-muted-foreground"
          onClick={() => {
            onChange({
              ...values,
              origin: values.destination,
              destination: values.origin,
            })
            setErrors({})
          }}
        >
          <ArrowUpDown aria-hidden />
          Swap
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <FormField id="date" label="Departure date" error={errors.date}>
          <DatePicker
            id="date"
            value={values.date}
            invalid={errors.date !== undefined}
            onChange={(value) => update('date', value)}
          />
        </FormField>
        <FormField id="time" label="Departure time" error={errors.time}>
          <Input
            id="time"
            type="time"
            className="h-11"
            value={values.time}
            aria-invalid={errors.time !== undefined}
            aria-describedby={errors.time ? 'time-error' : undefined}
            onChange={(event) => update('time', event.target.value)}
          />
        </FormField>
      </div>

      <FormField id="loadWeight" label="Load weight" error={errors.loadWeight}>
        <div className="relative">
          <Input
            id="loadWeight"
            inputMode="numeric"
            autoComplete="off"
            placeholder="42,000"
            className="h-11 pr-10 tabular-nums"
            value={values.loadWeight}
            aria-invalid={errors.loadWeight !== undefined}
            aria-describedby={errors.loadWeight ? 'loadWeight-error' : undefined}
            onChange={(event) => update('loadWeight', event.target.value)}
          />
          <span
            aria-hidden
            className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-muted-foreground"
          >
            lb
          </span>
        </div>
      </FormField>

      <div className="space-y-1.5" data-animate>
        <p id="interval-label" className="text-sm font-medium">
          Check weather every
        </p>
        <ToggleGroup
          type="single"
          variant="outline"
          spacing={0}
          className="grid w-full grid-cols-3"
          aria-labelledby="interval-label"
          value={values.interval}
          onValueChange={(value) => value && update('interval', value)}
        >
          {['10', '25', '50'].map((miles) => (
            <ToggleGroupItem
              key={miles}
              value={miles}
              className="h-11 data-[state=on]:bg-primary data-[state=on]:text-primary-foreground"
            >
              {miles} miles
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>

      <div data-animate>
        <Button
          type="submit"
          className="h-12 w-full text-base font-semibold"
          disabled={isPending}
        >
          {isPending ? (
            <LoaderCircle aria-hidden className="animate-spin motion-reduce:animate-none" />
          ) : (
            <Route aria-hidden />
          )}
          {isPending ? 'Comparing routes…' : 'Compare routes'}
        </Button>
      </div>
    </form>
  )
}
