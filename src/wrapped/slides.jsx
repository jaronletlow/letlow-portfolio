import { useMemo, useState } from 'react'
import PropTypes from 'prop-types'
import { motion } from 'framer-motion'
import { CountUp, CoverArt } from './ui'
import { HourClock, MonthBars, MonthDots, ShareBars } from './charts'
import {
  daysBetween,
  formatDate,
  formatInt,
  formatOne,
  formatPercent,
  formatRange,
  formatWeekday,
  hashString,
  minuteComparisons,
  monthName,
} from './lib/format'

// ---------------------------------------------------------------------------
// Animation building blocks
// ---------------------------------------------------------------------------

const stagger = {
  hidden: {},
  show: { transition: { staggerChildren: 0.16, delayChildren: 0.2 } },
}

const rise = {
  hidden: { opacity: 0, y: 34 },
  show: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 130, damping: 18 } },
}

const pop = {
  hidden: { opacity: 0, scale: 0.6, rotate: -6 },
  show: { opacity: 1, scale: 1, rotate: 0, transition: { type: 'spring', stiffness: 200, damping: 14 } },
}

function Shell({ children, className = '' }) {
  return (
    <motion.div className={`wr-content ${className}`} variants={stagger} initial="hidden" animate="show">
      {children}
    </motion.div>
  )
}
Shell.propTypes = { children: PropTypes.node, className: PropTypes.string }

const Eyebrow = ({ children }) => (
  <motion.p className="wr-eyebrow" variants={rise}>
    {children}
  </motion.p>
)
Eyebrow.propTypes = { children: PropTypes.node }

const Big = ({ children, className = '' }) => (
  <motion.h2 className={`wr-big ${className}`} variants={pop}>
    {children}
  </motion.h2>
)
Big.propTypes = { children: PropTypes.node, className: PropTypes.string }

const Line = ({ children, className = '' }) => (
  <motion.p className={`wr-line ${className}`} variants={rise}>
    {children}
  </motion.p>
)
Line.propTypes = { children: PropTypes.node, className: PropTypes.string }

export function Backdrop({ theme }) {
  return (
    <div className="wr-backdrop" style={{ background: theme.bg }} aria-hidden="true">
      {theme.blobs.map((color, i) => (
        <motion.span
          key={i}
          className={`wr-blob wr-blob-${i}`}
          style={{ background: color }}
          animate={{ x: [0, 30 - i * 25, -20 + i * 10, 0], y: [0, -25 + i * 20, 35, 0], scale: [1, 1.15, 0.9, 1] }}
          transition={{ duration: 11 + i * 3, repeat: Infinity, ease: 'easeInOut' }}
        />
      ))}
    </div>
  )
}
Backdrop.propTypes = { theme: PropTypes.object.isRequired }

// ---------------------------------------------------------------------------
// Slides
// ---------------------------------------------------------------------------

export function IntroSlide({ year, isDemo }) {
  return (
    <Shell className="is-centered">
      <Eyebrow>{isDemo ? 'Demo listener · ' : ''}Apple Music Wrapped</Eyebrow>
      <motion.div className="wr-record" variants={pop} aria-hidden="true">
        <div className="wr-record-label" />
      </motion.div>
      <motion.h1 className="wr-year" variants={stagger}>
        {String(year)
          .split('')
          .map((digit, i) => (
            <motion.span key={i} variants={pop}>
              {digit}
            </motion.span>
          ))}
      </motion.h1>
      <Line>Your year in music, one stat at a time.</Line>
      <Line className="wr-hint">Tap to begin →</Line>
    </Shell>
  )
}
IntroSlide.propTypes = { year: PropTypes.number.isRequired, isDemo: PropTypes.bool }

export function MinutesSlide({ totals }) {
  const comparisons = minuteComparisons(totals.minutes)
  return (
    <Shell>
      <Eyebrow>This year you listened for</Eyebrow>
      <Big className="is-huge">
        <CountUp value={totals.minutes} duration={2200} delay={400} />
      </Big>
      <Line className="wr-unit">minutes</Line>
      <motion.div className="wr-chips" variants={stagger}>
        {totals.days >= 1 && (
          <motion.span className="wr-chip" variants={rise}>
            That&apos;s {formatOne(totals.days)} full days of nonstop music
          </motion.span>
        )}
        {comparisons.map((c) => (
          <motion.span key={c} className="wr-chip" variants={rise}>
            or {c}
          </motion.span>
        ))}
      </motion.div>
    </Shell>
  )
}
MinutesSlide.propTypes = { totals: PropTypes.object.isRequired }

export function VarietySlide({ totals, names }) {
  return (
    <Shell>
      <div className="wr-bubbles" aria-hidden="true">
        {names.map((name, i) => (
          <motion.span
            key={name}
            className="wr-bubble"
            style={{ left: `${(hashString(name) % 60) + 4}%`, top: `${14 + ((i * 37) % 76)}%` }}
            initial={{ opacity: 0, scale: 0.4 }}
            animate={{ opacity: [0, 0.6, 0.6, 0.35], scale: 1, y: [0, -18, 6, -10] }}
            transition={{ delay: 0.3 + i * 0.12, duration: 7, repeat: Infinity, repeatType: 'mirror' }}
          >
            {name}
          </motion.span>
        ))}
      </div>
      <Eyebrow>You played</Eyebrow>
      <Big className="is-huge">
        <CountUp value={totals.uniqueSongs} delay={300} />
      </Big>
      <Line className="wr-unit">different songs</Line>
      {totals.uniqueArtists > 0 && (
        <Line>
          by <strong className="wr-accent">{formatInt(totals.uniqueArtists)}</strong> different artists
        </Line>
      )}
      {totals.longestStreak > 1 && (
        <motion.div className="wr-chips" variants={rise}>
          <span className="wr-chip">
            Longest streak: <strong>{formatInt(totals.longestStreak)} days</strong> in a row
          </span>
        </motion.div>
      )}
    </Shell>
  )
}
VarietySlide.propTypes = { totals: PropTypes.object.isRequired, names: PropTypes.arrayOf(PropTypes.string).isRequired }

export function QuizSlide({ artists, year }) {
  const [picked, setPicked] = useState(null)
  const choices = useMemo(() => {
    const top = artists.slice(0, 3)
    return [...top].sort((a, b) => hashString(a.name + year) - hashString(b.name + year))
  }, [artists, year])
  const answer = artists[0].name
  const correct = picked === answer

  return (
    <Shell>
      <Eyebrow>Quick quiz</Eyebrow>
      <Big>Who was your #1 artist?</Big>
      <motion.div className="wr-quiz" variants={stagger} data-no-nav>
        {choices.map((artist) => {
          const state = picked == null ? '' : artist.name === answer ? ' is-right' : artist.name === picked ? ' is-wrong' : ' is-dim'
          return (
            <motion.button
              key={artist.name}
              type="button"
              className={`wr-quiz-choice${state}`}
              variants={rise}
              whileTap={{ scale: 0.96 }}
              disabled={picked != null}
              onClick={() => setPicked(artist.name)}
            >
              <CoverArt name={artist.name} round />
              <span>{artist.name}</span>
            </motion.button>
          )
        })}
      </motion.div>
      <motion.div className="wr-quiz-verdict" initial={false} animate={{ opacity: picked ? 1 : 0, y: picked ? 0 : 10 }}>
        {picked && (
          <>
            <p className="wr-line">
              <strong>{correct ? 'Nailed it.' : 'Plot twist!'}</strong>{' '}
              {correct ? 'You know yourself well.' : `It was ${answer}.`}
            </p>
            <p className="wr-hint">Tap to see the full ranking →</p>
          </>
        )}
      </motion.div>
    </Shell>
  )
}
QuizSlide.propTypes = { artists: PropTypes.array.isRequired, year: PropTypes.number.isRequired }

function RankList({ items, round = false, subtitle }) {
  return (
    <motion.ol className="wr-ranklist" variants={stagger} start={2}>
      {items.map((item, i) => (
        <motion.li key={item.name + i} variants={rise}>
          <span className="wr-rank">{i + 2}</span>
          <CoverArt name={item.name} round={round} />
          <span className="wr-ranklist-text">
            <strong>{item.name}</strong>
            <small>{subtitle(item)}</small>
          </span>
        </motion.li>
      ))}
    </motion.ol>
  )
}
RankList.propTypes = { items: PropTypes.array.isRequired, round: PropTypes.bool, subtitle: PropTypes.func.isRequired }

export function TopArtistsSlide({ artists }) {
  const [first, ...rest] = artists.slice(0, 5)
  return (
    <Shell>
      <Eyebrow>Your top artists</Eyebrow>
      <motion.div className="wr-hero" variants={pop}>
        <CoverArt name={first.name} round className="is-hero" />
        <div>
          <span className="wr-rank is-first">#1</span>
          <h2 className="wr-hero-name">{first.name}</h2>
          <p className="wr-hero-meta">
            <CountUp value={first.minutes} delay={500} /> minutes
            {first.topSong ? ` · mostly “${first.topSong}”` : ''}
          </p>
        </div>
      </motion.div>
      <RankList items={rest} round subtitle={(a) => `${formatInt(a.minutes)} min · ${formatInt(a.plays)} plays`} />
    </Shell>
  )
}
TopArtistsSlide.propTypes = { artists: PropTypes.array.isRequired }

export function LoyaltySlide({ loyalty }) {
  const every = loyalty.monthCount === 12
  return (
    <Shell>
      <Eyebrow>Ride or die</Eyebrow>
      <motion.div variants={pop}>
        <CoverArt name={loyalty.name} round className="is-medium" />
      </motion.div>
      <Big>{loyalty.name}</Big>
      <Line>
        {every ? (
          <>
            showed up in <strong className="wr-accent">every single month</strong>. That&apos;s loyalty.
          </>
        ) : (
          <>
            showed up in <strong className="wr-accent">{loyalty.monthCount} of 12 months</strong>, more than anyone
            else.
          </>
        )}
      </Line>
      <motion.div variants={rise}>
        <MonthDots monthList={loyalty.monthList} />
      </motion.div>
    </Shell>
  )
}
LoyaltySlide.propTypes = { loyalty: PropTypes.object.isRequired }

export function TopSongsSlide({ songs }) {
  const [first, ...rest] = songs.slice(0, 5)
  return (
    <Shell>
      <Eyebrow>Your top songs</Eyebrow>
      <motion.div className="wr-hero" variants={pop}>
        <CoverArt name={first.album || first.name} className="is-hero" />
        <div>
          <span className="wr-rank is-first">#1</span>
          <h2 className="wr-hero-name">{first.name}</h2>
          <p className="wr-hero-meta">
            {first.artist ? `${first.artist} · ` : ''}
            <CountUp value={first.plays} delay={500} /> plays
          </p>
        </div>
      </motion.div>
      <RankList items={rest} subtitle={(s) => `${s.artist ? `${s.artist} · ` : ''}${formatInt(s.plays)} plays`} />
    </Shell>
  )
}
TopSongsSlide.propTypes = { songs: PropTypes.array.isRequired }

export function DiscoverySlide({ discovery, year, plays }) {
  const yearStart = new Date(year, 0, 1).getTime()
  const days = Math.abs(daysBetween(yearStart, discovery.firstPlayed))
  return (
    <Shell>
      <div className="wr-stars" aria-hidden="true">
        {Array.from({ length: 24 }, (_, i) => (
          <motion.i
            key={i}
            style={{ left: `${(i * 41) % 100}%`, top: `${(i * 67) % 100}%` }}
            animate={{ opacity: [0.2, 1, 0.2] }}
            transition={{ duration: 2 + (i % 5) * 0.6, repeat: Infinity, delay: i * 0.13 }}
          />
        ))}
      </div>
      <Eyebrow>Where it all started</Eyebrow>
      <Line>
        You first played <strong>“{discovery.name}”</strong> on
      </Line>
      <Big className="wr-date">{formatDate(discovery.firstPlayed)}</Big>
      <Line>
        {discovery.beforeThisYear
          ? `That was ${formatInt(days)} days before ${year} even started. It stuck around.`
          : days === 0
            ? 'Day one of the year. It never left.'
            : `${formatInt(days)} days into the year. Then it took over.`}
      </Line>
      <motion.div className="wr-chips" variants={rise}>
        <span className="wr-chip">
          {formatInt(plays)} plays in {year}
        </span>
      </motion.div>
    </Shell>
  )
}
DiscoverySlide.propTypes = { discovery: PropTypes.object.isRequired, year: PropTypes.number.isRequired, plays: PropTypes.number }

export function TopAlbumsSlide({ albums }) {
  const top = albums.slice(0, 4)
  return (
    <Shell>
      <Eyebrow>Albums on heavy rotation</Eyebrow>
      <motion.div className="wr-albumgrid" variants={stagger}>
        {top.map((album, i) => (
          <motion.figure key={album.name + i} variants={pop} className={i === 0 ? 'is-first' : ''}>
            <CoverArt name={album.name} />
            <figcaption>
              <strong>
                {i + 1}. {album.name}
              </strong>
              <small>{album.artist ? `${album.artist} · ` : ''}{formatInt(album.minutes)} min</small>
            </figcaption>
          </motion.figure>
        ))}
      </motion.div>
    </Shell>
  )
}
TopAlbumsSlide.propTypes = { albums: PropTypes.array.isRequired }

export function GenresSlide({ genres }) {
  return (
    <Shell>
      <Eyebrow>Your sound</Eyebrow>
      <Big>{genres[0].name}</Big>
      <Line>
        made up <strong>{formatPercent(genres[0].share)}</strong> of your listening.
      </Line>
      <motion.div variants={rise}>
        <ShareBars items={genres} />
      </motion.div>
    </Shell>
  )
}
GenresSlide.propTypes = { genres: PropTypes.array.isRequired }

export function MonthsSlide({ months, biggestMonth }) {
  return (
    <Shell>
      <Eyebrow>Your year, month by month</Eyebrow>
      <Big>{monthName(biggestMonth.month)}</Big>
      <Line>
        was your biggest month, with <strong>{formatInt(biggestMonth.minutes)}</strong> minutes.
      </Line>
      <motion.div variants={rise} className="wr-grow">
        <MonthBars months={months} highlight={biggestMonth.month} />
      </motion.div>
    </Shell>
  )
}
MonthsSlide.propTypes = { months: PropTypes.array.isRequired, biggestMonth: PropTypes.object.isRequired }

export function BusiestDaySlide({ day }) {
  const date = new Date(`${day.date}T12:00:00`)
  return (
    <Shell>
      <Eyebrow>Your biggest day</Eyebrow>
      <motion.div className="wr-calendar" variants={pop}>
        <div className="wr-calendar-top">{date.toLocaleDateString(undefined, { month: 'long' })}</div>
        <div className="wr-calendar-day">{date.getDate()}</div>
        <div className="wr-calendar-weekday">{formatWeekday(day.date)}</div>
      </motion.div>
      <Line>
        You listened for <strong className="wr-accent">{formatOne(day.minutes / 60)} hours</strong> that day.
      </Line>
      {day.topSong && (
        <motion.div className="wr-chips" variants={rise}>
          <span className="wr-chip">
            On repeat: <strong>{day.topSong.name}</strong> ({day.topSong.plays}×)
          </span>
        </motion.div>
      )}
    </Shell>
  )
}
BusiestDaySlide.propTypes = { day: PropTypes.object.isRequired }

export function TimeOfDaySlide({ personality, timeOfDay, hours, peakHour }) {
  return (
    <Shell>
      <Eyebrow>Your listening personality</Eyebrow>
      <Big>{personality.title}</Big>
      <Line className="wr-small">{personality.blurb}</Line>
      <motion.div variants={rise}>
        <HourClock hours={hours} peakHour={peakHour} />
      </motion.div>
      <motion.div className="wr-buckets" variants={rise}>
        {timeOfDay.map((b) => (
          <div key={b.id} className={b.id === personality.id ? 'is-peak' : ''}>
            <strong>{formatPercent(b.share)}</strong>
            <span>{b.label}</span>
          </div>
        ))}
      </motion.div>
    </Shell>
  )
}
TimeOfDaySlide.propTypes = {
  personality: PropTypes.object.isRequired,
  timeOfDay: PropTypes.array.isRequired,
  hours: PropTypes.array.isRequired,
  peakHour: PropTypes.number,
}

export function ObsessionsSlide({ obsessions }) {
  return (
    <Shell>
      <Eyebrow>Phases you went through</Eyebrow>
      <Big>Remember these?</Big>
      <motion.div className="wr-obsessions" variants={stagger}>
        {obsessions.map((o) => {
          const span = Math.max(1, daysBetween(o.peakStart, o.peakEnd) + 1)
          return (
            <motion.div key={o.name} className="wr-obsession" variants={rise}>
              <CoverArt name={o.name} />
              <div>
                <strong>{o.name}</strong>
                {o.artist && <small>{o.artist}</small>}
                <p>
                  <b>{o.windowPlays} plays</b> in {span} days ({formatRange(o.peakStart, o.peakEnd)}),{' '}
                  {o.playsAfter === 0 ? 'then never again' : 'then barely a peep'}.
                </p>
              </div>
            </motion.div>
          )
        })}
      </motion.div>
    </Shell>
  )
}
ObsessionsSlide.propTypes = { obsessions: PropTypes.array.isRequired }

export function SummerSlide({ song }) {
  return (
    <Shell className="is-centered">
      <motion.div
        className="wr-sun"
        aria-hidden="true"
        initial={{ y: 120, opacity: 0 }}
        animate={{ y: 0, opacity: 1, rotate: 360 }}
        transition={{ y: { type: 'spring', stiffness: 60, damping: 14 }, opacity: { duration: 0.6 }, rotate: { duration: 40, repeat: Infinity, ease: 'linear' } }}
      />
      <Eyebrow>Your song of the summer</Eyebrow>
      <Big>{song.name}</Big>
      {song.artist && <Line>{song.artist}</Line>}
      <motion.div className="wr-chips" variants={rise}>
        <span className="wr-chip">{formatInt(song.plays)} plays between June and August</span>
      </motion.div>
    </Shell>
  )
}
SummerSlide.propTypes = { song: PropTypes.object.isRequired }

export function SkipsSlide({ skips }) {
  const verdict =
    skips.rate < 0.1
      ? 'You let songs finish. Respect.'
      : skips.rate < 0.25
        ? 'Picky, but fair.'
        : 'You know what you want, and it isn’t this song.'
  return (
    <Shell>
      <Eyebrow>Skip happens</Eyebrow>
      <Line>You skipped</Line>
      <Big className="is-huge">
        <CountUp value={skips.rate * 100} delay={300} format={(v) => `${Math.round(v)}%`} />
      </Big>
      <Line>of the songs you started. {verdict}</Line>
      {skips.mostSkipped && (
        <motion.div className="wr-skipcard" variants={rise}>
          <CoverArt name={skips.mostSkipped.name} />
          <div>
            <small>The song you can&apos;t commit to</small>
            <strong>{skips.mostSkipped.name}</strong>
            <span>
              skipped {skips.mostSkipped.skips} of {skips.mostSkipped.listens} times
            </span>
          </div>
        </motion.div>
      )}
    </Shell>
  )
}
SkipsSlide.propTypes = { skips: PropTypes.object.isRequired }

export function SummaryCard({ stats, host }) {
  const { totals, topArtists, topSongs, topAlbums, topGenres, personality, year } = stats
  const leftTitle = topArtists.length ? 'Top artists' : 'Top albums'
  const left = (topArtists.length ? topArtists : topAlbums).slice(0, 5)
  return (
    <Shell className="wr-summary">
      <motion.header variants={rise}>
        <span className="wr-summary-kicker">Apple Music Wrapped</span>
        <span className="wr-summary-year">{year}</span>
      </motion.header>
      <motion.div className="wr-summary-hero" variants={pop}>
        <CoverArt name={left[0]?.name} round={Boolean(topArtists.length)} className="is-hero" />
      </motion.div>
      <motion.div className="wr-summary-cols" variants={rise}>
        <div>
          <h3>{leftTitle}</h3>
          <ol>
            {left.map((a) => (
              <li key={a.name}>{a.name}</li>
            ))}
          </ol>
        </div>
        <div>
          <h3>Top songs</h3>
          <ol>
            {topSongs.slice(0, 5).map((s) => (
              <li key={s.name + s.artist}>{s.name}</li>
            ))}
          </ol>
        </div>
      </motion.div>
      <motion.div className="wr-summary-stats" variants={rise}>
        <div>
          <h3>Minutes listened</h3>
          <strong>{formatInt(totals.minutes)}</strong>
        </div>
        <div>
          <h3>{topGenres.length ? 'Top genre' : 'Personality'}</h3>
          <strong className="is-text">{topGenres.length ? topGenres[0].name : personality?.title.replace(/^The /, '')}</strong>
        </div>
      </motion.div>
      <motion.footer variants={rise}>{host ? `made at ${host}` : 'your year in music'}</motion.footer>
    </Shell>
  )
}
SummaryCard.propTypes = { stats: PropTypes.object.isRequired, host: PropTypes.string }

export function SummarySlide({ stats, controls }) {
  return (
    <>
      <Confetti />
      <SummaryCard stats={stats} host={typeof window !== 'undefined' ? window.location.host : ''} />
      <div className="wr-summary-actions" data-no-export data-no-nav>
        <button type="button" className="wr-btn is-primary" onClick={controls.download} disabled={controls.busy}>
          {controls.busy ? 'Saving…' : 'Download image'}
        </button>
        {controls.canShare && (
          <button type="button" className="wr-btn" onClick={controls.share} disabled={controls.busy}>
            Share
          </button>
        )}
        <button type="button" className="wr-btn" onClick={controls.replay}>
          Replay
        </button>
        <button type="button" className="wr-btn" onClick={controls.openDebug}>
          All the numbers
        </button>
      </div>
    </>
  )
}
SummarySlide.propTypes = { stats: PropTypes.object.isRequired, controls: PropTypes.object.isRequired }

const CONFETTI_COLORS = ['#ffe066', '#ff2d55', '#7df9ff', '#d4ff3a', '#ffffff', '#c084fc']
function Confetti() {
  const pieces = useMemo(
    () =>
      Array.from({ length: 36 }, (_, i) => ({
        left: (i * 29) % 100,
        delay: (i % 12) * 0.07,
        rotate: (i * 47) % 360,
        drift: ((i * 13) % 40) - 20,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
      })),
    [],
  )
  return (
    <div className="wr-confetti" aria-hidden="true" data-no-export>
      {pieces.map((p, i) => (
        <motion.i
          key={i}
          style={{ left: `${p.left}%`, background: p.color }}
          initial={{ top: '-6%', opacity: 1, rotate: 0 }}
          animate={{ top: '108%', x: p.drift * 4, opacity: [1, 1, 0], rotate: p.rotate * 3 }}
          transition={{ duration: 2.6, delay: p.delay, ease: [0.2, 0.6, 0.4, 1] }}
        />
      ))}
    </div>
  )
}
