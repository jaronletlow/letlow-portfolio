import { describe, expect, it } from 'vitest'
import { availableYears, bucketForHour, computeStats, defaultYear, findObsessions } from './stats'

// Tests run with TZ=UTC (see vitest.config.js), so Date.UTC == local time.
const at = (y, m, d, h = 12, min = 0) => Date.UTC(y, m - 1, d, h, min)
const MIN = 60_000

function play(track, artist, start, minutes = 3, extra = {}) {
  return {
    track,
    artist,
    album: extra.album ?? `${artist} LP`,
    genre: extra.genre ?? '',
    start,
    playedMs: minutes * MIN,
    lengthMs: extra.lengthMs ?? 3 * MIN,
    skipped: extra.skipped ?? false,
  }
}

const plays = [
  // Song A: 4 plays, 12 min. First heard in 2024.
  play('Song A', 'Alpha', at(2024, 11, 20)),
  play('Song A', 'Alpha', at(2025, 1, 5, 8)),
  play('Song A', 'Alpha', at(2025, 1, 6, 8)),
  play('Song A', 'Alpha', at(2025, 3, 1, 23)),
  play('Song A', 'Alpha', at(2025, 3, 1, 23, 30)),
  // Song B: longer song, 3 plays, 15 min -> #1 by minutes despite fewer plays.
  play('Song B', 'Beta', at(2025, 3, 1, 20), 5, { genre: 'Pop', lengthMs: 5 * MIN }),
  play('Song B', 'Beta', at(2025, 7, 10, 21), 5, { genre: 'Pop', lengthMs: 5 * MIN }),
  play('Song B', 'Beta', at(2025, 8, 15, 22), 5, { genre: 'Pop', lengthMs: 5 * MIN }),
  // Song C: summer-heavy, plus skipped short listens.
  play('Song C', 'Alpha', at(2025, 6, 1, 14), 3),
  play('Song C', 'Alpha', at(2025, 6, 2, 14), 3),
  play('Song C', 'Alpha', at(2025, 6, 3, 14), 0.25, { skipped: true }), // 15s: minutes count, play doesn't
  play('Song C', 'Alpha', at(2025, 6, 4, 14), 0.25, { skipped: true }),
  // Song D: no artist on the row.
  play('Song D', '', at(2025, 12, 31, 23, 50), 2, { album: 'Mystery' }),
]

describe('availableYears / defaultYear', () => {
  it('lists years newest first', () => {
    expect(availableYears(plays)).toEqual([
      { year: 2025, events: 12 },
      { year: 2024, events: 1 },
    ])
  })
  it('uses the current year when present, else the latest', () => {
    const years = availableYears(plays)
    expect(defaultYear(years, new Date(2025, 5, 1))).toBe(2025)
    expect(defaultYear(years, new Date(2027, 5, 1))).toBe(2025)
  })
})

describe('computeStats', () => {
  const stats = computeStats(plays, { year: 2025 })

  it('totals minutes from every listen but plays only from 30s+ listens', () => {
    expect(stats.totals.events).toBe(12)
    expect(stats.totals.plays).toBe(10)
    expect(stats.totals.minutes).toBeCloseTo(12 + 15 + 6.5 + 2)
  })

  it('ranks songs by minutes, then plays', () => {
    expect(stats.topSongs.map((s) => s.name)).toEqual(['Song B', 'Song A', 'Song C', 'Song D'])
    expect(stats.topSongs[0]).toMatchObject({ artist: 'Beta', plays: 3, minutes: 15 })
    expect(stats.topSongs[2]).toMatchObject({ plays: 2, minutes: 6.5 })
  })

  it('ranks artists and skips rows without one', () => {
    expect(stats.topArtists.map((a) => [a.name, a.minutes])).toEqual([
      ['Alpha', 18.5],
      ['Beta', 15],
    ])
    expect(stats.topArtists[0].topSong).toBe('Song A')
    expect(stats.artistCoverage).toBeCloseTo(11 / 12)
  })

  it('counts unique songs and artists with at least one real play', () => {
    expect(stats.totals.uniqueSongs).toBe(4)
    expect(stats.totals.uniqueArtists).toBe(2)
  })

  it('ranks genres only from rows that have one', () => {
    expect(stats.topGenres).toEqual([{ name: 'Pop', minutes: 15, plays: 3, share: 1 }])
  })

  it('builds the monthly chart and biggest month', () => {
    expect(stats.months[2].minutes).toBeCloseTo(11) // March: 3 + 3 + 5
    expect(stats.biggestMonth.month).toBe(2)
  })

  it('finds the busiest day and its top song', () => {
    expect(stats.busiestDay).toMatchObject({ date: '2025-03-01', minutes: 11 })
    expect(stats.busiestDay.topSong.name).toBe('Song A')
  })

  it('profiles time of day', () => {
    expect(bucketForHour(4)).toBe('lateNight')
    expect(bucketForHour(5)).toBe('morning')
    expect(bucketForHour(12)).toBe('afternoon')
    expect(bucketForHour(17)).toBe('evening')
    expect(bucketForHour(22)).toBe('lateNight')
    const late = stats.timeOfDay.find((b) => b.id === 'lateNight')
    expect(late.minutes).toBeCloseTo(3 + 3 + 5 + 2) // 23:00, 23:30, 22:00 (Aug), 23:50
    expect(stats.personality.id).toBe('lateNight')
  })

  it('picks the song of the summer from June to August', () => {
    expect(stats.songOfSummer).toMatchObject({ name: 'Song B', minutes: 10 })
  })

  it('measures skips', () => {
    expect(stats.skips).toMatchObject({ measurable: true, skipped: 2, total: 12 })
    expect(stats.skips.mostSkipped).toMatchObject({ name: 'Song C', skips: 2 })
  })

  it('finds when the #1 song was first heard, across years', () => {
    expect(stats.firstDiscovery).toMatchObject({ name: 'Song B', firstPlayed: at(2025, 3, 1, 20), beforeThisYear: false })
    const a = computeStats(plays.filter((p) => p.track !== 'Song B'), { year: 2025 })
    expect(a.firstDiscovery).toMatchObject({ name: 'Song A', firstPlayed: at(2024, 11, 20), beforeThisYear: true })
  })

  it('finds the most loyal artist by distinct months', () => {
    // Alpha: Jan, Mar, Jun (the skipped June plays are under 30s but the real ones count)
    expect(stats.loyalty).toMatchObject({ name: 'Alpha', monthCount: 3, monthList: [0, 2, 5] })
  })

  it('computes the longest streak of consecutive days', () => {
    expect(stats.totals.longestStreak).toBe(4) // June 1–4
  })

  it('respects a custom play threshold', () => {
    const strict = computeStats(plays, { year: 2025, minPlaySeconds: 240 })
    expect(strict.totals.plays).toBe(3) // only Song B's 5-minute plays
    expect(strict.totals.minutes).toBeCloseTo(stats.totals.minutes)
  })

  it('handles a year with no data', () => {
    const empty = computeStats(plays, { year: 2019 })
    expect(empty.totals.events).toBe(0)
    expect(empty.topSongs).toEqual([])
    expect(empty.biggestMonth).toBeNull()
    expect(empty.busiestDay).toBeNull()
    expect(empty.personality).toBeNull()
    expect(empty.firstDiscovery).toBeNull()
    expect(empty.loyalty).toBeNull()
  })
})

describe('findObsessions', () => {
  const day = (n) => at(2025, 1, 1) + n * 86_400_000

  it('finds a spike followed by a drop-off', () => {
    const songs = new Map([
      ['loop', { name: 'Loop', artist: 'X', times: [1, 2, 3, 4, 5, 6].map(day) }],
      // Steady listening is not an obsession.
      ['steady', { name: 'Steady', artist: 'Y', times: Array.from({ length: 20 }, (_, i) => day(i * 15)) }],
    ])
    const result = findObsessions(songs, day(300))
    expect(result).toHaveLength(1)
    expect(result[0]).toMatchObject({ name: 'Loop', windowPlays: 6, playsAfter: 0 })
  })

  it('needs a real drop-off afterwards', () => {
    const times = [...[1, 2, 3, 4, 5, 6], ...[20, 21, 22, 23, 24]].map(day)
    expect(findObsessions(new Map([['s', { name: 'S', artist: '', times }]]), day(300))).toEqual([])
  })

  it("ignores spikes too close to the end of the data to judge", () => {
    const times = [1, 2, 3, 4, 5, 6].map(day)
    expect(findObsessions(new Map([['s', { name: 'S', artist: '', times }]]), day(20))).toEqual([])
  })
})
