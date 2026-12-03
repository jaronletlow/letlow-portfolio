import { useState } from 'react'
import PropTypes from 'prop-types'
import { motion } from 'framer-motion'
import { formatHour, formatInt, formatPercent, monthName } from './lib/format'

// All charts here are single-series: one ink color, with the headline datum
// picked out in the accent. Hovering or tapping a mark updates a readout line
// instead of a floating tooltip, which works the same on touch and mouse.

export function MonthBars({ months, highlight }) {
  const [active, setActive] = useState(highlight)
  const max = Math.max(1, ...months.map((m) => m.minutes))
  const shown = months[active ?? highlight] ?? null

  return (
    <div className="wr-monthbars" data-no-nav>
      <p className="wr-readout" aria-live="polite">
        {shown ? (
          <>
            <strong>{monthName(shown.month)}</strong> · {formatInt(shown.minutes)} min · {formatInt(shown.plays)} plays
          </>
        ) : (
          ' '
        )}
      </p>
      <div className="wr-monthbars-plot" role="list" onPointerLeave={() => setActive(highlight)}>
        {months.map((m, i) => (
          <button
            key={m.month}
            type="button"
            role="listitem"
            className={`wr-monthbar${i === highlight ? ' is-peak' : ''}${i === active ? ' is-active' : ''}`}
            aria-label={`${monthName(m.month)}: ${formatInt(m.minutes)} minutes`}
            onPointerEnter={() => setActive(i)}
            onFocus={() => setActive(i)}
            onClick={() => setActive(i)}
          >
            <span className="wr-monthbar-track">
              <motion.span
                className="wr-monthbar-fill"
                style={{ height: `${Math.max(1.5, (m.minutes / max) * 100)}%` }}
                initial={{ scaleY: 0 }}
                animate={{ scaleY: 1 }}
                transition={{ delay: 0.5 + i * 0.06, type: 'spring', stiffness: 120, damping: 16 }}
              />
            </span>
            <span className="wr-monthbar-label">{monthName(m.month, 'narrow')}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

MonthBars.propTypes = {
  months: PropTypes.arrayOf(
    PropTypes.shape({ month: PropTypes.number, minutes: PropTypes.number, plays: PropTypes.number }),
  ).isRequired,
  highlight: PropTypes.number,
}

// 24 bars radiating from the center like a clock face; midnight at the top.
export function HourClock({ hours, peakHour }) {
  const [active, setActive] = useState(peakHour)
  const max = Math.max(1, ...hours)
  const size = 200
  const c = size / 2
  const inner = 30
  const outer = 92

  const shown = active ?? peakHour

  return (
    <div className="wr-clock" data-no-nav>
      <svg viewBox={`-16 -16 ${size + 32} ${size + 32}`} role="img" aria-label="Minutes listened by hour of day">
        <circle cx={c} cy={c} r={outer} className="wr-clock-ring" />
        <circle cx={c} cy={c} r={inner - 6} className="wr-clock-ring" />
        {hours.map((minutes, hour) => {
          const angle = (hour / 24) * Math.PI * 2 - Math.PI / 2
          const len = inner + ((outer - inner) * minutes) / max
          const x1 = c + Math.cos(angle) * inner
          const y1 = c + Math.sin(angle) * inner
          const x2 = c + Math.cos(angle) * Math.max(inner + 2, len)
          const y2 = c + Math.sin(angle) * Math.max(inner + 2, len)
          return (
            <g key={hour} onPointerEnter={() => setActive(hour)} onClick={() => setActive(hour)}>
              {/* Fat invisible hit target, much bigger than the mark */}
              <line x1={c} y1={c} x2={c + Math.cos(angle) * outer} y2={c + Math.sin(angle) * outer} className="wr-clock-hit" />
              <motion.line
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                className={`wr-clock-bar${hour === peakHour ? ' is-peak' : ''}${hour === shown ? ' is-active' : ''}`}
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ delay: 0.4 + hour * 0.035, duration: 0.6, ease: 'easeOut' }}
              />
              <title>{`${formatHour(hour)}: ${formatInt(minutes)} minutes`}</title>
            </g>
          )
        })}
        {[0, 6, 12, 18].map((hour) => {
          const angle = (hour / 24) * Math.PI * 2 - Math.PI / 2
          return (
            <text key={hour} x={c + Math.cos(angle) * (outer + 11)} y={c + Math.sin(angle) * (outer + 11) + 3.5} className="wr-clock-label">
              {hour === 0 ? '12a' : hour === 12 ? '12p' : hour === 6 ? '6a' : '6p'}
            </text>
          )
        })}
      </svg>
      <p className="wr-readout" aria-live="polite">
        {shown != null ? (
          <>
            <strong>{formatHour(shown)}</strong> · {formatInt(hours[shown])} min
          </>
        ) : (
          ' '
        )}
      </p>
    </div>
  )
}

HourClock.propTypes = {
  hours: PropTypes.arrayOf(PropTypes.number).isRequired,
  peakHour: PropTypes.number,
}

export function ShareBars({ items, max = 5 }) {
  const top = items.slice(0, max)
  const biggest = Math.max(0.0001, ...top.map((g) => g.share))
  return (
    <ol className="wr-sharebars">
      {top.map((item, i) => (
        <li key={item.name}>
          <div className="wr-sharebars-text">
            <span>{item.name}</span>
            <span>{formatPercent(item.share)}</span>
          </div>
          <div className="wr-sharebars-track">
            <motion.div
              className={`wr-sharebars-fill${i === 0 ? ' is-peak' : ''}`}
              initial={{ width: 0 }}
              animate={{ width: `${(item.share / biggest) * 100}%` }}
              transition={{ delay: 0.5 + i * 0.12, duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
            />
          </div>
        </li>
      ))}
    </ol>
  )
}

ShareBars.propTypes = {
  items: PropTypes.arrayOf(PropTypes.shape({ name: PropTypes.string, share: PropTypes.number })).isRequired,
  max: PropTypes.number,
}

export function MonthDots({ monthList }) {
  const lit = new Set(monthList)
  return (
    <div className="wr-monthdots" aria-label={`${lit.size} of 12 months`}>
      {Array.from({ length: 12 }, (_, m) => (
        <motion.div
          key={m}
          className={`wr-monthdot${lit.has(m) ? ' is-lit' : ''}`}
          initial={{ scale: 0, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ delay: 0.6 + m * 0.08, type: 'spring', stiffness: 260, damping: 15 }}
        >
          {monthName(m, 'narrow')}
        </motion.div>
      ))}
    </div>
  )
}

MonthDots.propTypes = { monthList: PropTypes.arrayOf(PropTypes.number).isRequired }
