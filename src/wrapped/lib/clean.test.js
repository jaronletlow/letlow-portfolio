import { describe, expect, it } from 'vitest'
import { createCollector, isSkip, parseTimestamp, rowToPlay } from './clean'
import { detectColumns } from './columns'

describe('parseTimestamp', () => {
  it('reads ISO strings with a zone', () => {
    expect(parseTimestamp('2025-03-01T12:00:00.000Z')).toBe(Date.UTC(2025, 2, 1, 12))
  })
  it('reads space-separated local timestamps', () => {
    expect(parseTimestamp('2025-03-01 12:30:00')).toBe(new Date(2025, 2, 1, 12, 30).getTime())
  })
  it('reads epoch seconds and milliseconds', () => {
    expect(parseTimestamp('1735689600')).toBe(1735689600000)
    expect(parseTimestamp('1735689600000')).toBe(1735689600000)
  })
  it('returns NaN for junk', () => {
    expect(parseTimestamp('')).toBeNaN()
    expect(parseTimestamp('not a date')).toBeNaN()
    expect(parseTimestamp(undefined)).toBeNaN()
  })
})

describe('isSkip', () => {
  it('uses the end reason when there is one', () => {
    expect(isSkip('TRACK_SKIPPED_FORWARDS', 10_000, 200_000)).toBe(true)
    expect(isSkip('MANUALLY_SELECTED_PLAYBACK_OF_A_DIFF_ITEM', 10_000, 200_000)).toBe(true)
    expect(isSkip('NATURAL_END_OF_TRACK', 200_000, 200_000)).toBe(false)
    expect(isSkip('PLAYBACK_MANUALLY_PAUSED', 20_000, 200_000)).toBe(false)
  })
  it('falls back to "played under half the track"', () => {
    expect(isSkip('', 50_000, 200_000)).toBe(true)
    expect(isSkip('', 150_000, 200_000)).toBe(false)
  })
  it('returns null when it cannot tell', () => {
    expect(isSkip('', 50_000, 0)).toBeNull()
  })
})

const HEADERS = ['Song Name', 'Artist Name', 'Event Start Timestamp', 'Event End Timestamp', 'Play Duration Milliseconds', 'Event Type']
const { mapping } = detectColumns(HEADERS)
const row = (overrides = {}) => ({
  'Song Name': 'Song A',
  'Artist Name': 'Artist A',
  'Event Start Timestamp': '2025-05-01T10:00:00Z',
  'Event End Timestamp': '2025-05-01T10:03:00Z',
  'Play Duration Milliseconds': '180000',
  'Event Type': 'PLAY_END',
  ...overrides,
})

describe('rowToPlay', () => {
  it('builds a play record', () => {
    expect(rowToPlay(row(), mapping)).toMatchObject({
      track: 'Song A',
      artist: 'Artist A',
      start: Date.UTC(2025, 4, 1, 10),
      playedMs: 180000,
      skipped: null,
    })
  })
  it('drops rows with no song name or no positive duration', () => {
    expect(rowToPlay(row({ 'Song Name': '  ' }), mapping)).toBe('noTrack')
    expect(rowToPlay(row({ 'Play Duration Milliseconds': '0' }), mapping)).toBe('noDuration')
    expect(rowToPlay(row({ 'Play Duration Milliseconds': '-50' }), mapping)).toBe('noDuration')
  })
  it('drops lyric and play-start events', () => {
    expect(rowToPlay(row({ 'Event Type': 'LYRIC_DISPLAY' }), mapping)).toBe('ignoredEvent')
    expect(rowToPlay(row({ 'Event Type': 'PLAY_START' }), mapping)).toBe('ignoredEvent')
  })
  it('derives duration from start/end and start from end/duration', () => {
    expect(rowToPlay(row({ 'Play Duration Milliseconds': '' }), mapping).playedMs).toBe(180000)
    expect(rowToPlay(row({ 'Event Start Timestamp': '' }), mapping).start).toBe(Date.UTC(2025, 4, 1, 10))
  })
  it('keeps plays with a blank artist', () => {
    expect(rowToPlay(row({ 'Artist Name': '' }), mapping).artist).toBe('')
  })
})

describe('createCollector', () => {
  it('de-duplicates exact repeats and counts what it dropped', () => {
    const collector = createCollector()
    collector.setHeaders(HEADERS)
    collector.addRow(row())
    collector.addRow(row()) // exact duplicate
    collector.addRow(row({ 'Event Start Timestamp': '2025-05-01T11:00:00Z' })) // same song, new play
    collector.addRow(row({ 'Song Name': '' }))
    collector.addRow(row({ 'Play Duration Milliseconds': '0' }))
    collector.addRow(row({ 'Artist Name': '', 'Event Start Timestamp': '2025-05-02T11:00:00Z' }))

    const { plays, counts } = collector.finish()
    expect(plays).toHaveLength(3)
    expect(counts).toMatchObject({ rows: 6, kept: 3, duplicates: 1, noTrack: 1, noDuration: 1, noArtist: 1 })
  })

  it('warns when lots of artists are missing', () => {
    const collector = createCollector()
    collector.setHeaders(HEADERS)
    collector.addRow(row({ 'Artist Name': '' }))
    collector.addRow(row({ 'Artist Name': '', 'Event Start Timestamp': '2025-06-01T10:00:00Z' }))
    collector.addRow(row({ 'Event Start Timestamp': '2025-07-01T10:00:00Z' }))
    const { warnings } = collector.finish()
    expect(warnings.some((w) => w.includes('67% of plays have no artist'))).toBe(true)
  })
})
