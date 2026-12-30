const timeFormat = new Intl.DateTimeFormat('en-US', {
  weekday: 'short',
  hour: 'numeric',
  minute: '2-digit',
})
const dateTimeFormat = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
})

export function formatDuration(seconds: number): string {
  const totalMinutes = Math.round(seconds / 60)
  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60
  return hours > 0 ? `${hours} h ${minutes} min` : `${minutes} min`
}

export function formatMiles(miles: number): string {
  return `${Math.round(miles).toLocaleString('en-US')} mi`
}

export function formatPounds(pounds: number): string {
  return `${pounds.toLocaleString('en-US')} lb`
}

/** For example "Thu 4:30 PM", in the viewer's time zone. */
export function formatEta(time: string | Date): string {
  return timeFormat.format(new Date(time))
}

export function hoursAfter(start: Date, hours: number): Date {
  return new Date(start.getTime() + hours * 60 * 60 * 1000)
}

/** For example "Dec 31, 4:30 PM", in the viewer's time zone. */
export function formatDateTime(date: Date): string {
  return dateTimeFormat.format(date)
}
