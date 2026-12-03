import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { parseCsv } from './loadSource'
import { computeStats } from './stats'

// End-to-end over the generated sample exports (scripts/make-sample-csv.js).
const fixture = (name) => readFileSync(new URL(`../fixtures/${name}`, import.meta.url), 'utf8')

describe('sample exports', () => {
  it('modern columns: cleans junk rows and finds the planted stories', async () => {
    const { plays, columns, counts, warnings } = await parseCsv(fixture('sample-play-activity.csv'))
    expect(columns.usable).toBe(true)
    expect(columns.mapping.track).toBe('Song Name')
    expect(counts.duplicates).toBe(4)
    expect(counts.noTrack).toBeGreaterThanOrEqual(1)
    expect(counts.noDuration).toBe(2)
    expect(counts.ignoredEvent).toBe(1)
    expect(warnings).toEqual([])

    const stats = computeStats(plays, { year: 2025 })
    expect(stats.topSongs[0].name).toBe('Midnight Arcade')
    expect(stats.topArtists[0].name).toBe('Neon Harbor')
    expect(stats.firstDiscovery.beforeThisYear).toBe(true)
    expect(stats.songOfSummer.name).toBe('Luna de Agosto')
    expect(stats.busiestDay.date).toBe('2025-07-04')
    expect(stats.obsessions.map((o) => o.name)).toContain('Bad Idea (Good Time)')
    expect(stats.skips.mostSkipped.name).toBe('Late Fee')
    expect(stats.topGenres[0].name).toBe('Synthpop')
    expect(stats.personality.id).toBe('lateNight')
  })

  it('legacy columns: same songs, no genre', async () => {
    const { plays, columns, warnings } = await parseCsv(fixture('sample-play-activity-legacy.csv'))
    expect(columns.mapping).toMatchObject({ track: 'Content Name', artist: 'Container Artist Name', start: 'Event Received Timestamp' })
    expect(warnings.some((w) => w.includes('No genre column'))).toBe(true)
    const stats = computeStats(plays, { year: 2025 })
    expect(stats.topSongs[0].name).toBe('Midnight Arcade')
    expect(stats.topGenres).toEqual([])
  })

  it('minimal columns: no artist, start derived from end, skips from track length', async () => {
    const { plays, columns, warnings } = await parseCsv(fixture('sample-play-activity-minimal.csv'))
    expect(columns.mapping.track).toBe('content name')
    expect(columns.mapping.artist).toBeNull()
    expect(warnings.some((w) => w.includes('no artist column'))).toBe(true)
    const stats = computeStats(plays, { year: 2025 })
    expect(stats.topArtists).toEqual([])
    expect(stats.topSongs[0].name).toBe('Midnight Arcade')
    expect(stats.skips.measurable).toBe(true)
    expect(stats.skips.mostSkipped.name).toBe('Late Fee')
  })
})
