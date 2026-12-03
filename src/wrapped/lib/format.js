const intFormat = new Intl.NumberFormat()

export function formatInt(n) {
  return intFormat.format(Math.round(n))
}

export function formatPercent(share) {
  return `${Math.round(share * 100)}%`
}

export function formatOne(n) {
  return n >= 10 ? formatInt(n) : (Math.round(n * 10) / 10).toString()
}

export function monthName(month, style = 'long') {
  return new Date(2000, month, 1).toLocaleString(undefined, { month: style })
}

function toDate(value) {
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [y, m, d] = value.split('-').map(Number)
    return new Date(y, m - 1, d)
  }
  return new Date(value)
}

export function formatDate(value, options = { month: 'long', day: 'numeric', year: 'numeric' }) {
  return toDate(value).toLocaleDateString(undefined, options)
}

export function formatWeekday(value) {
  return toDate(value).toLocaleDateString(undefined, { weekday: 'long' })
}

export function formatHour(hour) {
  const suffix = hour < 12 ? 'am' : 'pm'
  const h = hour % 12 === 0 ? 12 : hour % 12
  return `${h}${suffix}`
}

export function formatRange(fromMs, toMs) {
  const from = new Date(fromMs)
  const to = new Date(toMs)
  const sameMonth = from.getMonth() === to.getMonth()
  const start = from.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
  const end = sameMonth ? to.getDate() : to.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
  return `${start}–${end}`
}

export function daysBetween(fromMs, toMs) {
  return Math.round((toMs - fromMs) / 86_400_000)
}

// Fun ways to make a pile of minutes feel real. Each picks a scale; we show
// the ones that land on a satisfying number.
const COMPARISONS = [
  { minutes: 330, one: 'cross-country flight', many: 'cross-country flights' },
  { minutes: 600, one: 'season of a TV show binged', many: 'seasons of TV binged back to back' },
  { minutes: 2520, one: 'drive from coast to coast', many: 'drives from coast to coast' },
  { minutes: 90, one: 'feature-length movie', many: 'feature-length movies' },
  { minutes: 8, one: 'soft-boiled egg', many: 'soft-boiled eggs' },
]

export function minuteComparisons(minutes, count = 2) {
  return COMPARISONS.map((c) => ({ ...c, times: minutes / c.minutes }))
    .filter((c) => c.times >= 2)
    .sort((a, b) => Math.abs(Math.log10(a.times) - 1.6) - Math.abs(Math.log10(b.times) - 1.6))
    .slice(0, count)
    .map((c) => `${formatInt(c.times)} ${c.many}`)
}

/** Stable small hash, used for picking cover-art colors and quiz order. */
export function hashString(value) {
  let h = 2166136261
  for (let i = 0; i < value.length; i += 1) {
    h ^= value.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}
