import PropTypes from 'prop-types'
import { FiArrowLeft } from 'react-icons/fi'
import { FIELD_LABELS } from './lib/columns'
import { formatDate, formatHour, formatInt, formatOne, formatPercent, formatRange, monthName } from './lib/format'

// The "check my numbers" page: every stat in plain tables, plus how the file
// was read. Doubles as the accessible table view for every chart.

function Table({ caption, head, rows }) {
  if (!rows.length) return null
  return (
    <table className="wr-table">
      <caption>{caption}</caption>
      <thead>
        <tr>
          {head.map((h) => (
            <th key={h} scope="col">
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, i) => (
          <tr key={i}>
            {row.map((cell, j) => (
              <td key={j}>{cell}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  )
}
Table.propTypes = { caption: PropTypes.string, head: PropTypes.array.isRequired, rows: PropTypes.array.isRequired }

const ranked = (items, extra = () => []) =>
  items.map((item, i) => [i + 1, item.name, ...extra(item), formatInt(item.minutes), formatInt(item.plays)])

export default function DebugView({ info, stats, onBack }) {
  const s = stats
  const t = s.totals
  const count = info.counts

  return (
    <div className="wr-debug">
      <div className="wr-debug-inner">
        <button type="button" className="wr-linkbtn wr-debug-back" onClick={onBack}>
          <FiArrowLeft /> Back
        </button>
        <h2>All the numbers · {s.year}</h2>
        <p className="wr-debug-note">
          Minutes include every listen. A &quot;play&quot; only counts listens of at least {s.minPlaySeconds} seconds.
          Rankings are by minutes, then plays. All times are in your local time zone.
        </p>

        <Table
          caption="Totals"
          head={['Stat', 'Value']}
          rows={[
            ['Minutes listened', formatInt(t.minutes)],
            ['Hours / days', `${formatOne(t.hours)} h / ${formatOne(t.days)} days`],
            ['Listens (any length)', formatInt(t.events)],
            [`Plays (≥ ${s.minPlaySeconds}s)`, formatInt(t.plays)],
            ['Unique songs / artists / albums', `${formatInt(t.uniqueSongs)} / ${formatInt(t.uniqueArtists)} / ${formatInt(t.uniqueAlbums)}`],
            ['Days with listening', formatInt(t.activeDays)],
            ['Longest daily streak', `${formatInt(t.longestStreak)} days`],
            ['Plays with an artist name', formatPercent(s.artistCoverage)],
            ['Skip rate', s.skips.measurable ? `${formatPercent(s.skips.rate)} (${formatInt(s.skips.skipped)} of ${formatInt(s.skips.total)})` : 'not measurable'],
            ['Most skipped', s.skips.mostSkipped ? `${s.skips.mostSkipped.name} (${s.skips.mostSkipped.skips}/${s.skips.mostSkipped.listens})` : '—'],
            ['Song of the summer', s.songOfSummer ? `${s.songOfSummer.name} (${formatInt(s.songOfSummer.minutes)} min)` : '—'],
            ['#1 song first played', s.firstDiscovery ? formatDate(s.firstDiscovery.firstPlayed) : '—'],
            ['Most loyal artist', s.loyalty ? `${s.loyalty.name} (${s.loyalty.monthCount} months)` : '—'],
            ['Personality', s.personality ? s.personality.title : '—'],
            ['Busiest day', s.busiestDay ? `${formatDate(s.busiestDay.date)} · ${formatInt(s.busiestDay.minutes)} min · ${s.busiestDay.topSong?.name ?? ''}` : '—'],
          ]}
        />

        <Table caption="Top songs" head={['#', 'Song', 'Artist', 'Minutes', 'Plays']} rows={ranked(s.topSongs, (x) => [x.artist || '—'])} />
        <Table caption="Top artists" head={['#', 'Artist', 'Top song', 'Minutes', 'Plays']} rows={ranked(s.topArtists, (x) => [x.topSong ?? '—'])} />
        <Table caption="Top albums" head={['#', 'Album', 'Artist', 'Minutes', 'Plays']} rows={ranked(s.topAlbums, (x) => [x.artist || '—'])} />
        <Table caption="Top genres" head={['#', 'Genre', 'Share', 'Minutes', 'Plays']} rows={ranked(s.topGenres, (x) => [formatPercent(x.share)])} />
        <Table
          caption="By month"
          head={['Month', 'Minutes', 'Plays']}
          rows={s.months.map((m) => [monthName(m.month), formatInt(m.minutes), formatInt(m.plays)])}
        />
        <Table
          caption="Time of day"
          head={['Part of day', 'Hours', 'Minutes', 'Share']}
          rows={s.timeOfDay.map((b) => [b.label, b.range, formatInt(b.minutes), formatPercent(b.share)])}
        />
        <Table
          caption="By hour"
          head={['Hour', 'Minutes']}
          rows={s.hours.map((m, h) => [formatHour(h), formatInt(m)])}
        />
        <Table
          caption="Obsessions (spike, then drop-off)"
          head={['Song', 'Peak', 'Plays in peak', 'Plays after', 'Plays this year']}
          rows={s.obsessions.map((o) => [o.name, formatRange(o.peakStart, o.peakEnd), o.windowPlays, o.playsAfter, o.totalPlays])}
        />

        <h3>How your file was read</h3>
        <Table
          caption={`Detected columns · ${info.sourceName}`}
          head={['Field', 'Column in your file']}
          rows={Object.entries(info.columns.mapping).map(([field, column]) => [FIELD_LABELS[field] ?? field, column ?? '— not found'])}
        />
        <Table
          caption="Cleaning"
          head={['Rows', 'Count']}
          rows={[
            ['Rows read', formatInt(count.rows)],
            ['Kept', formatInt(count.kept)],
            ['Exact duplicates removed', formatInt(count.duplicates)],
            ['Lyric / play-start events ignored', formatInt(count.ignoredEvent)],
            ['No song name', formatInt(count.noTrack)],
            ['No play time (0 or less)', formatInt(count.noDuration)],
            ['No timestamp', formatInt(count.noTime)],
            ['Artist filled in from other plays', formatInt(count.artistsFilled)],
            ['Still missing an artist', formatInt(count.noArtist)],
          ]}
        />
        {info.warnings.length > 0 && (
          <ul className="wr-warnings">
            {info.warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}

DebugView.propTypes = { info: PropTypes.object.isRequired, stats: PropTypes.object.isRequired, onBack: PropTypes.func.isRequired }
