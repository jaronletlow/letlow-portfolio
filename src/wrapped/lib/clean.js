import { detectColumns } from './columns'

// Some exports log lyric views and play-start markers next to real listens.
// They are not listens, so they are dropped no matter what duration they carry.
const IGNORED_EVENT_TYPES = /LYRIC|PLAY_START/i

// End reasons that mean the listener moved on before the song finished.
// Pauses, timeouts and app exits are deliberately not counted as skips.
const SKIP_REASONS = /SKIP|MANUALLY_SELECTED_PLAYBACK_OF_A_DIFF_ITEM/i

function text(row, column) {
  if (!column) return ''
  const value = row[column]
  return value == null ? '' : String(value).trim()
}

function number(row, column) {
  const raw = text(row, column)
  if (!raw) return NaN
  return Number(raw.replace(/,/g, ''))
}

/**
 * Parse the timestamp formats seen in Apple exports into epoch milliseconds.
 * ISO strings with a zone keep their zone; zone-less strings are read as local.
 */
export function parseTimestamp(raw) {
  if (raw == null) return NaN
  const value = String(raw).trim()
  if (!value) return NaN
  if (/^\d{10,13}$/.test(value)) {
    const n = Number(value)
    return value.length === 10 ? n * 1000 : n
  }
  // "2024-03-01 18:22:05" -> "2024-03-01T18:22:05" (Safari rejects the space)
  const iso = value.replace(/^(\d{4}-\d{2}-\d{2})[ ](\d)/, '$1T$2')
  const parsed = Date.parse(iso)
  return Number.isFinite(parsed) ? parsed : NaN
}

/** Decide whether a listen was a skip. Returns null when there's no way to tell. */
export function isSkip(endReason, playedMs, lengthMs) {
  if (endReason) return SKIP_REASONS.test(endReason)
  if (Number.isFinite(lengthMs) && lengthMs > 0) return playedMs < lengthMs * 0.5
  return null
}

/**
 * Turn one CSV row into a play record, or a string saying why it was dropped.
 * @returns {object|string}
 */
export function rowToPlay(row, mapping) {
  if (mapping.eventType && IGNORED_EVENT_TYPES.test(text(row, mapping.eventType))) {
    return 'ignoredEvent'
  }

  const track = text(row, mapping.track)
  if (!track) return 'noTrack'

  let start = parseTimestamp(text(row, mapping.start))
  const end = parseTimestamp(text(row, mapping.end))

  let playedMs = number(row, mapping.playedMs)
  if (!Number.isFinite(playedMs) && Number.isFinite(start) && Number.isFinite(end)) {
    playedMs = end - start
  }
  if (!Number.isFinite(playedMs) || playedMs <= 0) return 'noDuration'

  if (!Number.isFinite(start) && Number.isFinite(end)) start = end - playedMs
  if (!Number.isFinite(start)) return 'noTime'

  const lengthMs = number(row, mapping.lengthMs)
  const endReason = text(row, mapping.endReason)

  return {
    track,
    artist: text(row, mapping.artist),
    album: text(row, mapping.album),
    genre: text(row, mapping.genre),
    start,
    playedMs,
    lengthMs: Number.isFinite(lengthMs) && lengthMs > 0 ? lengthMs : 0,
    skipped: isSkip(endReason, playedMs, lengthMs),
  }
}

/**
 * Streaming-friendly accumulator: feed it headers once, then rows one by one.
 * The parser (worker or test) owns the I/O; this owns the rules.
 */
export function createCollector() {
  let columns = null
  const plays = []
  // Exact duplicates (same song, same start) show up when Apple logs an event twice.
  const seen = new Set()
  const counts = {
    rows: 0,
    kept: 0,
    duplicates: 0,
    ignoredEvent: 0,
    noTrack: 0,
    noDuration: 0,
    noTime: 0,
    noArtist: 0,
    artistsFilled: 0,
  }

  return {
    setHeaders(headers) {
      columns = detectColumns(headers)
      return columns
    },

    addRow(row) {
      counts.rows += 1
      const result = rowToPlay(row, columns.mapping)
      if (typeof result === 'string') {
        counts[result] += 1
        return
      }
      const key = `${result.track}\u0001${result.start}`
      if (seen.has(key)) {
        counts.duplicates += 1
        return
      }
      seen.add(key)
      counts.kept += 1
      plays.push(result)
    },

    finish() {
      const { filled, stillMissing } = fillMissingArtists(plays)
      counts.artistsFilled = filled
      counts.noArtist = stillMissing
      return { plays, columns, counts, warnings: buildWarnings(columns, counts) }
    },
  }
}

/**
 * Apple sometimes leaves the artist blank on some plays of a song but not
 * others. Borrow the artist from another play of the same song + album.
 * Mutates the plays in place.
 */
export function fillMissingArtists(plays) {
  const known = new Map()
  for (const play of plays) {
    if (play.artist && play.album) known.set(`${play.track}\u0001${play.album}`.toLowerCase(), play.artist)
  }
  let filled = 0
  let stillMissing = 0
  for (const play of plays) {
    if (play.artist) continue
    const artist = play.album ? known.get(`${play.track}\u0001${play.album}`.toLowerCase()) : undefined
    if (artist) {
      play.artist = artist
      filled += 1
    } else {
      stillMissing += 1
    }
  }
  return { filled, stillMissing }
}

export function buildWarnings(columns, counts) {
  const warnings = []
  if (!columns) return ['The file had no header row.']
  const { mapping } = columns
  if (!columns.usable) {
    warnings.push(
      "This doesn't look like Apple Music Play Activity: it needs a song name, a timestamp and a play duration.",
    )
  }
  if (counts.kept > 0) {
    const missingShare = counts.noArtist / counts.kept
    if (!mapping.artist) {
      warnings.push(
        'This export has no artist column, so artist stats are skipped and songs are grouped by album instead.',
      )
    } else if (missingShare > 0.2) {
      warnings.push(
        `${Math.round(missingShare * 100)}% of plays have no artist name (a known Apple export quirk), so artist stats only cover the rest.`,
      )
    }
  }
  if (!mapping.genre) warnings.push('No genre column in this export, so the genre slide is skipped.')
  if (!mapping.endReason && !mapping.lengthMs) {
    warnings.push("No end reason or track length in this export, so skips can't be measured.")
  }
  return warnings
}
