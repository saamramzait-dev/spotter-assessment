import { CalendarDays } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { MAX_DAYS_AHEAD } from '@/schemas/trip'
import type { DatePickerProps } from '@/types'

const dateFormat = new Intl.DateTimeFormat('en-US', {
  weekday: 'short',
  month: 'short',
  day: 'numeric',
})

export function DatePicker({ id, value, invalid, onChange }: DatePickerProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [today] = useState(() => new Date())
  const lastDay = new Date(today)
  lastDay.setDate(today.getDate() + MAX_DAYS_AHEAD)

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          className="h-11 w-full justify-start font-normal"
          aria-invalid={invalid}
          aria-describedby={invalid ? `${id}-error` : undefined}
        >
          <CalendarDays aria-hidden className="text-muted-foreground" />
          {value ? dateFormat.format(value) : 'Choose a date'}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="single"
          selected={value}
          defaultMonth={value ?? today}
          disabled={{ before: today, after: lastDay }}
          onSelect={(date) => {
            onChange(date)
            setIsOpen(false)
          }}
          className="[--cell-size:--spacing(10)]"
        />
      </PopoverContent>
    </Popover>
  )
}
