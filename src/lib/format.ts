const dateTime = new Intl.DateTimeFormat(undefined, {
  day: "2-digit",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
})
const dateOnly = new Intl.DateTimeFormat(undefined, {
  day: "2-digit",
  month: "short",
  year: "numeric",
})
const weekday = new Intl.DateTimeFormat(undefined, { weekday: "short" })
const dayMonth = new Intl.DateTimeFormat(undefined, {
  day: "2-digit",
  month: "short",
})
const number = new Intl.NumberFormat()

export const formatDateTime = (iso: string) => dateTime.format(new Date(iso))
export const formatDate = (iso: string) => dateOnly.format(new Date(iso))
export const formatWeekday = (iso: string) => weekday.format(new Date(iso))
export const formatDayMonth = (iso: string) => dayMonth.format(new Date(iso))
export const formatNumber = (n: number) => number.format(n)

export function formatRelative(iso: string, now = Date.now()) {
  const diff = Math.round((now - new Date(iso).getTime()) / 1000)
  if (diff < 5) return "just now"
  if (diff < 60) return `${diff}s ago`
  const m = Math.floor(diff / 60)
  if (m < 60) return `${m}m ago`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h}h ago`
  const d = Math.floor(h / 24)
  return `${d}d ago`
}

export function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("")
}

const full = new Intl.DateTimeFormat(undefined, {
  weekday: "short",
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
})
const timeWithSeconds = new Intl.DateTimeFormat(undefined, {
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
})
const dayHeading = new Intl.DateTimeFormat(undefined, {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
})

export const formatFull = (iso: string) => full.format(new Date(iso))
export const formatTime = (iso: string) => timeWithSeconds.format(new Date(iso))

export function dayKey(iso: string) {
  const d = new Date(iso)
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`
}

export function formatDayHeading(iso: string, now = Date.now()) {
  const key = dayKey(iso)
  if (key === dayKey(new Date(now).toISOString())) return "Today"
  if (key === dayKey(new Date(now - 86_400_000).toISOString())) return "Yesterday"
  return dayHeading.format(new Date(iso))
}
