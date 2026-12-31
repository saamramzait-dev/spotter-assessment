import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { MIN_SEARCH_LENGTH, placeSearchSchema } from '@/schemas/trip'
import { getJson } from './client'

export function usePlaceSearch(text: string) {
  const query = text.trim()
  return useQuery({
    queryKey: ['places', query.toLowerCase()],
    queryFn: ({ signal }) =>
      getJson(`/api/places/?${new URLSearchParams({ q: query })}`, placeSearchSchema, signal),
    enabled: query.length >= MIN_SEARCH_LENGTH,
    staleTime: Infinity,
    placeholderData: keepPreviousData,
  })
}
