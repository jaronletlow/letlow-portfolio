// Apple has renamed the Play Activity columns between export versions, so the
// headers are matched against a list of candidates rather than hardcoded.
// Candidates are tried in order; the first header that exists wins.

export const FIELD_CANDIDATES = {
  track: ['Song Name', 'Content Name', 'Track Name', 'Title'],
  artist: ['Artist Name', 'Container Artist Name', 'Album Artist Name', 'Artist'],
  album: ['Album Name', 'Container Album Name', 'Container Name', 'Album'],
  start: ['Event Start Timestamp', 'Event Received Timestamp', 'Play Date', 'Timestamp'],
  end: ['Event End Timestamp'],
  playedMs: ['Play Duration Milliseconds', 'Play Duration In Milliseconds', 'Play Duration'],
  lengthMs: ['Media Duration In Milliseconds', 'Media Duration Milliseconds', 'Track Duration'],
  endReason: ['End Reason Type', 'End Reason'],
  genre: ['Genre', 'Genre Name'],
  eventType: ['Event Type'],
}

export const FIELD_LABELS = {
  track: 'Song',
  artist: 'Artist',
  album: 'Album',
  start: 'Start time',
  end: 'End time',
  playedMs: 'Played (ms)',
  lengthMs: 'Track length (ms)',
  endReason: 'End reason',
  genre: 'Genre',
  eventType: 'Event type',
}

// Case, spacing, underscores and a stray UTF-8 BOM all vary between exports
// (and between whatever tool last re-saved the CSV).
export function normalizeHeader(header) {
  return String(header ?? '')
    .replace(/^\uFEFF/, '')
    .replace(/[_\s]+/g, ' ')
    .trim()
    .toLowerCase()
}

/**
 * Map the CSV's headers to internal field names.
 * @param {string[]} headers
 * @returns {{ mapping: Record<string, string|null>, missing: string[], usable: boolean }}
 */
export function detectColumns(headers) {
  const byNormalized = new Map()
  for (const header of headers) {
    const key = normalizeHeader(header)
    if (key && !byNormalized.has(key)) byNormalized.set(key, header)
  }

  const mapping = {}
  for (const [field, candidates] of Object.entries(FIELD_CANDIDATES)) {
    mapping[field] = null
    for (const candidate of candidates) {
      const hit = byNormalized.get(normalizeHeader(candidate))
      if (hit !== undefined) {
        mapping[field] = hit
        break
      }
    }
  }

  const missing = Object.keys(FIELD_CANDIDATES).filter((field) => !mapping[field])
  // A song name, some way to place the play in time, and some way to know how
  // long it played are the minimum to compute anything.
  const usable =
    Boolean(mapping.track) &&
    Boolean(mapping.start || mapping.end) &&
    Boolean(mapping.playedMs || (mapping.start && mapping.end))

  return { mapping, missing, usable }
}
