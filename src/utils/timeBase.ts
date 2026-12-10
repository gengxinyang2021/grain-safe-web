import dayjs from 'dayjs'

export function relDateTime(offsetMinutes: number): string {
  return dayjs().add(offsetMinutes, 'minute').format('YYYY-MM-DD HH:mm:ss')
}

export function relShortDateTime(offsetMinutes: number): string {
  return dayjs().add(offsetMinutes, 'minute').format('YYYY-MM-DD HH:mm')
}

export function relDate(offsetDays: number): string {
  return dayjs().add(offsetDays, 'day').format('YYYY-MM-DD')
}

export function relTimeOnly(offsetMinutes: number): string {
  return dayjs().add(offsetMinutes, 'minute').format('HH:mm:ss')
}

export function buildDynamicHourlySeries(
  base: number,
  delta: number,
  currentVal?: number
): { time: string; value: number }[] {
  const points: { time: string; value: number }[] = []
  for (let i = 7; i >= 0; i -= 1) {
    const label = dayjs().subtract(i, 'hour').format('HH:00')
    const val =
      i === 0 && currentVal !== undefined
        ? currentVal
        : Number((base + Math.sin((7 - i) * 0.9) * delta).toFixed(2))
    points.push({ time: label, value: Math.max(0, val) })
  }
  return points
}

export function isWithinHours(dateTimeStr: string, hours: number): boolean {
  const parsed = dayjs(dateTimeStr)
  if (!parsed.isValid()) return false
  return dayjs().diff(parsed, 'minute') <= hours * 60
}
