import { describe, expect, it } from 'vitest'
import { detectColumns, normalizeHeader } from './columns'

describe('normalizeHeader', () => {
  it('ignores BOM, case, underscores and extra spaces', () => {
    expect(normalizeHeader('﻿Song  Name ')).toBe('song name')
    expect(normalizeHeader('container_album_name')).toBe('container album name')
  })
})

describe('detectColumns', () => {
  it('maps the modern export headers', () => {
    const { mapping, usable } = detectColumns([
      'Apple Id Number', 'Song Name', 'Artist Name', 'Album Name', 'Genre', 'Event Start Timestamp',
      'Event End Timestamp', 'Play Duration Milliseconds', 'Media Duration In Milliseconds', 'End Reason Type',
    ])
    expect(usable).toBe(true)
    expect(mapping).toMatchObject({
      track: 'Song Name',
      artist: 'Artist Name',
      album: 'Album Name',
      start: 'Event Start Timestamp',
      end: 'Event End Timestamp',
      playedMs: 'Play Duration Milliseconds',
      lengthMs: 'Media Duration In Milliseconds',
      endReason: 'End Reason Type',
      genre: 'Genre',
    })
  })

  it('falls back to the older Content/Container names', () => {
    const { mapping, missing, usable } = detectColumns([
      'Content Name', 'Container Artist Name', 'Container Album Name', 'Event Received Timestamp',
      'Play Duration Milliseconds',
    ])
    expect(usable).toBe(true)
    expect(mapping.track).toBe('Content Name')
    expect(mapping.artist).toBe('Container Artist Name')
    expect(mapping.album).toBe('Container Album Name')
    expect(mapping.start).toBe('Event Received Timestamp')
    expect(missing).toEqual(expect.arrayContaining(['genre', 'endReason', 'lengthMs']))
  })

  it('prefers the first candidate when several exist', () => {
    const { mapping } = detectColumns(['Content Name', 'Song Name', 'Event Received Timestamp', 'Event Start Timestamp', 'Play Duration Milliseconds'])
    expect(mapping.track).toBe('Song Name')
    expect(mapping.start).toBe('Event Start Timestamp')
  })

  it('keeps the original header spelling so rows can be read', () => {
    const { mapping } = detectColumns(['﻿content name', 'EVENT END TIMESTAMP', 'play_duration_milliseconds'])
    expect(mapping.track).toBe('﻿content name')
    expect(mapping.end).toBe('EVENT END TIMESTAMP')
    expect(mapping.playedMs).toBe('play_duration_milliseconds')
  })

  it('flags files that are not play activity', () => {
    expect(detectColumns(['Name', 'Email']).usable).toBe(false)
    expect(detectColumns(['Song Name', 'Play Duration Milliseconds']).usable).toBe(false)
    // No duration column, but start + end is enough to derive one.
    expect(detectColumns(['Song Name', 'Event Start Timestamp', 'Event End Timestamp']).usable).toBe(true)
  })
})
