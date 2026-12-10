import dayjs from 'dayjs'

export function formatDateTime(value?: string | number | Date): string {
  if (!value) return '-'
  return dayjs(value).format('YYYY-MM-DD HH:mm:ss')
}

export function formatShortTime(value?: string | number | Date): string {
  if (!value) return '-'
  return dayjs(value).format('MM-DD HH:mm')
}

export function nowDateTime(): string {
  return dayjs().format('YYYY-MM-DD HH:mm:ss')
}

export function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase()
  return `${prefix}-${dayjs().format('HHmmss')}-${rand}`
}
