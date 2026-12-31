import { MapPin } from 'lucide-react'
import { useState } from 'react'
import { usePlaceSearch } from '@/api/places'
import { Button } from '@/components/ui/button'
import { Command, CommandInput, CommandItem, CommandList } from '@/components/ui/command'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { MIN_SEARCH_LENGTH } from '@/schemas/trip'
import type { PlacePickerProps } from '@/types'
import { FormField } from './FormField'

const TYPING_PAUSE_MS = 250

export function PlacePicker({ id, label, value, error, onChange }: PlacePickerProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [text, setText] = useState('')
  const settledText = useDebouncedValue(text, TYPING_PAUSE_MS)
  const search = usePlaceSearch(settledText)

  const isTooShort = text.trim().length < MIN_SEARCH_LENGTH
  const isWaiting = text !== settledText || search.isFetching
  const places = isTooShort ? [] : (search.data?.places ?? [])

  let message: string | null = null
  if (isTooShort) message = `Type at least ${MIN_SEARCH_LENGTH} letters.`
  else if (search.error && !isWaiting) message = search.error.message
  else if (places.length === 0) message = isWaiting ? 'Searching…' : 'No US places match that.'

  return (
    <FormField id={id} label={label} error={error}>
      <Popover open={isOpen} onOpenChange={setIsOpen}>
        <PopoverTrigger asChild>
          <Button
            id={id}
            type="button"
            variant="outline"
            className="h-11 w-full justify-start font-normal"
            aria-invalid={error !== undefined}
            aria-describedby={error ? `${id}-error` : undefined}
          >
            <MapPin aria-hidden className="text-muted-foreground" />
            <span className={value ? 'truncate' : 'text-muted-foreground'}>
              {value?.name ?? 'Search city or address'}
            </span>
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-(--radix-popover-trigger-width) p-0" align="start">
          {/* Results are already matched by the server. */}
          <Command shouldFilter={false} label={label}>
            <CommandInput
              value={text}
              onValueChange={setText}
              placeholder="City, address or truck stop"
            />
            <CommandList aria-busy={isWaiting}>
              {message && (
                <p role="status" className="p-4 text-center text-sm text-muted-foreground">
                  {message}
                </p>
              )}
              {places.map((place) => (
                <CommandItem
                  key={place.id}
                  value={place.id}
                  className="min-h-11"
                  onSelect={() => {
                    onChange(place)
                    setIsOpen(false)
                    setText('')
                  }}
                >
                  {place.name}
                </CommandItem>
              ))}
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
    </FormField>
  )
}
