import { useEffect, useState } from 'react'
import PropTypes from 'prop-types'
import { useReducedMotion } from 'framer-motion'
import { formatInt, hashString } from './lib/format'

const easeOutExpo = (t) => (t >= 1 ? 1 : 1 - 2 ** (-10 * t))

function useCountUp(target, { duration = 1800, delay = 0 } = {}) {
  const reduce = useReducedMotion()
  const [value, setValue] = useState(reduce ? target : 0)

  useEffect(() => {
    if (reduce) {
      setValue(target)
      return undefined
    }
    let frame
    const startAt = performance.now() + delay
    const tick = (now) => {
      const progress = Math.min(1, Math.max(0, (now - startAt) / duration))
      setValue(target * easeOutExpo(progress))
      if (progress < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [target, duration, delay, reduce])

  return value
}

export function CountUp({ value, duration, delay, format = formatInt }) {
  const current = useCountUp(value, { duration, delay })
  // The final value rides along hidden, so a saved image never catches the
  // number halfway through counting (see .is-exporting in Wrapped.css).
  return (
    <span className="wr-countup">
      <span className="wr-countup-live">{format(current)}</span>
      <span className="wr-countup-final">{format(value)}</span>
    </span>
  )
}

CountUp.propTypes = {
  value: PropTypes.number.isRequired,
  duration: PropTypes.number,
  delay: PropTypes.number,
  format: PropTypes.func,
}

// No album art is available offline, so each name gets its own generated
// "cover": two colors and a pattern picked from a hash of the name.
const PATTERNS = [
  (a, b) => `repeating-radial-gradient(circle at 30% 70%, ${a} 0 10%, ${b} 10% 20%)`,
  (a, b) => `repeating-linear-gradient(135deg, ${a} 0 12%, ${b} 12% 24%)`,
  (a, b) => `radial-gradient(circle at 50% 110%, ${b} 0 45%, transparent 46%), linear-gradient(160deg, ${a}, ${b})`,
  (a, b) => `radial-gradient(${b} 22%, transparent 23%) 0 0 / 25% 25%, linear-gradient(200deg, ${a}, ${b})`,
  (a, b) => `conic-gradient(from 45deg at 50% 50%, ${a}, ${b}, ${a}, ${b}, ${a})`,
]

function coverStyle(name) {
  const h = hashString(name || '?')
  const hue = h % 360
  const a = `hsl(${hue} 85% 58%)`
  const b = `hsl(${(hue + 40 + ((h >>> 9) % 140)) % 360} 80% ${30 + ((h >>> 3) % 25)}%)`
  return { background: PATTERNS[(h >>> 5) % PATTERNS.length](a, b) }
}

function initials(name) {
  const words = String(name || '?')
    .replace(/[()[\]]/g, '')
    .split(/\s+/)
    .filter(Boolean)
  return (words.length > 1 ? words[0][0] + words[1][0] : (words[0] ?? '?').slice(0, 2)).toUpperCase()
}

export function CoverArt({ name, round = false, size, className = '' }) {
  return (
    <div
      className={`wr-cover${round ? ' is-round' : ''} ${className}`}
      style={{ ...coverStyle(name), ...(size ? { width: size, height: size } : null) }}
      aria-hidden="true"
    >
      <span>{initials(name)}</span>
    </div>
  )
}

CoverArt.propTypes = {
  name: PropTypes.string,
  round: PropTypes.bool,
  size: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  className: PropTypes.string,
}

export function Equalizer({ bars = 5 }) {
  return (
    <div className="wr-eq" aria-hidden="true">
      {Array.from({ length: bars }, (_, i) => (
        <span key={i} style={{ animationDelay: `${i * -0.17}s` }} />
      ))}
    </div>
  )
}

Equalizer.propTypes = { bars: PropTypes.number }
