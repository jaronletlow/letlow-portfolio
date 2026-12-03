import Papa from 'papaparse'

// A fake-but-plausible year of listening, with every story beat planted in it:
// a #1 song first heard the year before, a summer anthem, a couple of
// short-lived obsessions, a song you keep skipping, and one huge road-trip day.
// Everything is seeded, so the same options always produce the same CSV.
// All artists and songs are made up.

const CORE_CATALOG = [
  { artist: 'Neon Harbor', album: 'Afterglow Avenue', genre: 'Synthpop', pop: 10,
    songs: [['Midnight Arcade', 212, 9], ['Satellite Hearts', 238, 2], ['Chrome Summer', 201, 1.5], ['Polaroid Sky', 225, 1], ['Static Bloom', 249, 0.8]] },
  { artist: 'Juniper Vale', album: 'Paper Lanterns', genre: 'Indie Folk', pop: 7,
    songs: [['Woodsmoke', 244, 2], ['Letters to July', 198, 1.5], ['Riverbend', 263, 1], ['Small Hours', 187, 1]] },
  { artist: 'MXRA', album: 'Overtime', genre: 'Hip-Hop/Rap', pop: 6.5,
    songs: [['Run It Back', 176, 2], ['No Ceiling', 191, 1.5], ['Glass Elevator', 205, 1], ['Late Fee', 168, 1.6]] },
  { artist: 'The Velvet Static', album: 'Loud Weather', genre: 'Alternative', pop: 5,
    songs: [['Thunder Kids', 221, 1.5], ['Basement Shows', 247, 1], ['Rearview', 233, 1], ['Fault Lines', 259, 0.8]] },
  { artist: 'Lua Marín', album: 'Fuego Lento', genre: 'Latin', pop: 3,
    songs: [['Luna de Agosto', 203, 1], ['Calor', 189, 1], ['Bailando Sola', 214, 1]] },
  { artist: 'Kaito Blue', album: 'Rainy Window Beats', genre: 'Lo-Fi', pop: 4.5,
    songs: [['4am Study', 142, 1.5], ['Tea & Tape', 131, 1], ['Window Seat', 155, 1]] },
  { artist: 'Sable & the Sunsets', album: 'Honey Hours', genre: 'R&B/Soul', pop: 4,
    songs: [['Slow Burn', 236, 1.5], ['Gold Tooth Grin', 207, 1], ['Velour', 222, 1]] },
  { artist: 'Atlas Drive', album: 'Signal', genre: 'Electronic', pop: 3.5,
    songs: [['Overpass', 274, 1], ['Northbound', 291, 1], ['Pulse Width', 263, 1]] },
  { artist: 'Wren Calloway', album: 'Glitter Season', genre: 'Pop', pop: 3,
    songs: [['Main Character', 186, 1.5], ['Sugarcoat', 194, 1], ['Bad Idea (Good Time)', 178, 0]] },
  { artist: 'Dusty Gold', album: 'Two Lane Highway', genre: 'Country', pop: 1.5,
    songs: [['Gravel Road Gospel', 219, 1], ['Tailgate Moon', 231, 1]] },
  { artist: 'Orbit Club', album: 'Weekend Mode', genre: 'Dance', pop: 2,
    songs: [['Lights Up', 207, 1], ['Strobe', 196, 0]] },
  { artist: 'Hollis Grey', album: 'Blue Corners', genre: 'Jazz', pop: 1.5,
    songs: [['Smoke & Brass', 302, 1], ['After Hours', 284, 1]] },
]

// A long tail of deep cuts so the demo has a believable number of unique
// songs and artists. Built from its own fixed seed so it never changes.
function longTail() {
  const rng = mulberry32(90210)
  const pick = (list) => list[Math.floor(rng() * list.length)]
  const first = ['Paper', 'Velvet', 'Golden', 'Hollow', 'Electric', 'Quiet', 'Silver', 'Wild', 'Lucky', 'Faded',
    'Copper', 'Glass', 'Crimson', 'Lunar', 'Coastal', 'Analog', 'Sleepy', 'Neon', 'Distant', 'Cosmic']
  const second = ['Moths', 'Tides', 'Engines', 'Parade', 'Comets', 'Ghosts', 'Rivers', 'Arcade', 'Lanterns',
    'Satellites', 'Foxes', 'Postcards', 'Machines', 'Gardens', 'Pilots', 'Daydreams', 'Orchids', 'Signals']
  const words = ['Heat', 'Echo', 'Drift', 'Ferris Wheel', 'Blue Hour', 'Overdrive', 'Rooftop', 'Paper Planes',
    'Static', 'Tidal', 'Honey', 'Mirror', 'Runaway', 'Weightless', 'Lowlight', 'Sunday', 'Velvet Rope',
    'Afterparty', 'Slow Motion', 'Shoreline', 'Cassette', 'Wildfire', 'Daylight', 'Kaleidoscope']
  const genres = ['Indie Pop', 'Alternative', 'Electronic', 'Hip-Hop/Rap', 'R&B/Soul', 'Pop', 'Rock', 'Dance', 'Singer/Songwriter']
  const used = new Set(CORE_CATALOG.map((e) => e.artist))
  const tail = []
  while (tail.length < 26) {
    const artist = `${pick(first)} ${pick(second)}`
    if (used.has(artist)) continue
    used.add(artist)
    const titles = new Set()
    const count = 2 + Math.floor(rng() * 4)
    while (titles.size < count) titles.add(rng() < 0.5 ? pick(words) : `${pick(words)} ${pick(['Song', 'Girl', 'Club', 'Dreams', 'Again', 'Tonight'])}`)
    tail.push({
      artist,
      album: `${pick(words)}${rng() < 0.4 ? ' EP' : ''}`,
      genre: pick(genres),
      pop: 0.25 + rng() * 0.35,
      songs: [...titles].map((t) => [t, 150 + Math.floor(rng() * 130), 1]),
    })
  }
  return tail
}

const CATALOG = [...CORE_CATALOG, ...longTail()]

// Per-hour weight for when a listening session starts: a commute bump in the
// morning and a big late-night lean.
const HOUR_WEIGHTS = [
  7, 4, 2, 0.6, 0.2, 0.3, 1, 3, 3.5, 1.6, 0.8, 1,
  1.4, 1.2, 1, 1.2, 1.6, 2.2, 2.6, 3, 3.6, 4.5, 8, 9,
]

const SKIP_CHANCE = { default: 0.13, 'Late Fee': 0.7 }

function mulberry32(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function weightedPick(rng, items, weightOf) {
  const total = items.reduce((sum, item) => sum + weightOf(item), 0)
  let roll = rng() * total
  for (const item of items) {
    roll -= weightOf(item)
    if (roll <= 0) return item
  }
  return items[items.length - 1]
}

function findSong(title) {
  for (const entry of CATALOG) {
    const song = entry.songs.find(([name]) => name === title)
    if (song) return { entry, song }
  }
  throw new Error(`Unknown sample song: ${title}`)
}

/**
 * Generate play events as plain objects, one per listen.
 * @param {{ year?: number, seed?: number, scale?: number, until?: Date }} options
 *   scale: share of days that get any listening (1 = every day)
 *   until: stop generating after this moment (so a demo never "plays" in the future)
 */
export function generateSamplePlays({ year = new Date().getFullYear(), seed = 2024, scale = 1, until } = {}) {
  const rng = mulberry32(seed)
  const cutoff = until ? until.getTime() : Infinity
  const plays = []

  const listen = (entry, [title, seconds], startMs, { forceFull = false, forceSkip = false } = {}) => {
    const lengthMs = seconds * 1000
    const skipChance = SKIP_CHANCE[title] ?? SKIP_CHANCE.default
    const skipped = forceSkip || (!forceFull && rng() < skipChance)
    const playedMs = skipped ? Math.round(4000 + rng() * 40000) : lengthMs
    plays.push({
      track: title,
      artist: entry.artist,
      album: entry.album,
      genre: entry.genre,
      start: startMs,
      playedMs,
      lengthMs,
      endReason: skipped ? 'TRACK_SKIPPED_FORWARDS' : 'NATURAL_END_OF_TRACK',
    })
    return startMs + playedMs + Math.round(rng() * 4000)
  }

  const session = (startMs, tracks, boost = null) => {
    let cursor = startMs
    let current = weightedPick(rng, CATALOG, (e) => e.pop)
    for (let i = 0; i < tracks && cursor < cutoff; i += 1) {
      // Albums get listened through in runs, so stick with the artist sometimes.
      if (rng() > 0.45) current = weightedPick(rng, CATALOG, (e) => e.pop)
      let pick = { entry: current, song: weightedPick(rng, current.songs, (s) => s[2]) }
      if (pick.song[2] === 0) continue // planted songs only appear where planted
      if (boost && rng() < boost.chance) pick = findSong(boost.title)
      cursor = listen(pick.entry, pick.song, cursor)
    }
  }

  const at = (month, day, hour, minute = 0) => new Date(year, month, day, hour, minute).getTime()

  // Ordinary days
  for (let day = new Date(year, 0, 1); day.getFullYear() === year; day.setDate(day.getDate() + 1)) {
    if (rng() > scale) continue
    const weekend = day.getDay() === 0 || day.getDay() === 6
    const month = day.getMonth()
    const sessions = 1 + Math.floor(rng() * (weekend ? 3 : 2.4))
    for (let s = 0; s < sessions; s += 1) {
      const hour = Number(weightedPick(rng, HOUR_WEIGHTS.map((w, h) => [h, w]), (x) => x[1])[0])
      const start = new Date(day.getFullYear(), month, day.getDate(), hour, Math.floor(rng() * 60)).getTime()
      const summer = month >= 5 && month <= 7
      session(start, 3 + Math.floor(rng() * 9), summer ? { title: 'Luna de Agosto', chance: 0.2 } : null)
    }
  }

  // The #1 song was found late last year.
  const arcade = findSong('Midnight Arcade')
  listen(arcade.entry, arcade.song, new Date(year - 1, 10, 17, 23, 12).getTime(), { forceFull: true })
  listen(arcade.entry, arcade.song, new Date(year - 1, 11, 2, 22, 40).getTime(), { forceFull: true })

  // Planted spikes shrink with the rest of the data so they don't swamp a small sample.
  const dense = scale >= 0.5

  // Obsession #1: ten days of "Bad Idea (Good Time)" on loop in March, then nothing.
  const badIdea = findSong('Bad Idea (Good Time)')
  for (let d = 0; d < 10; d += 1) {
    for (let k = 0; k < (dense ? 3 + Math.floor(rng() * 3) : 1); k += 1) {
      listen(badIdea.entry, badIdea.song, at(2, 6 + d, 8 + k * 4, Math.floor(rng() * 40)), { forceFull: true })
    }
  }
  listen(badIdea.entry, badIdea.song, at(4, 21, 18), { forceFull: true })

  // Obsession #2: "Strobe" for a week in October.
  const strobe = findSong('Strobe')
  for (let d = 0; d < 7; d += 1) {
    for (let k = 0; k < (dense ? 2 + Math.floor(rng() * 2) : 1); k += 1) {
      listen(strobe.entry, strobe.song, at(9, 9 + d, 19 + k, Math.floor(rng() * 50)), { forceFull: true })
    }
  }

  // The road trip: one enormous day in July.
  session(at(6, 4, 9, 5), 48, { title: 'Chrome Summer', chance: 0.12 })
  session(at(6, 4, 15, 30), 40, { title: 'Luna de Agosto', chance: 0.1 })

  return plays.filter((p) => p.start < cutoff).sort((a, b) => a.start - b.start)
}

const VARIANTS = {
  // Recent exports
  modern: {
    columns: [
      'Apple Id Number', 'Song Name', 'Artist Name', 'Album Name', 'Genre', 'Event Type',
      'Event Start Timestamp', 'Event End Timestamp', 'Play Duration Milliseconds',
      'Media Duration In Milliseconds', 'End Reason Type', 'Source Type', 'Store Country Name',
    ],
    row: (p, rng) => ({
      'Apple Id Number': '000000000',
      'Song Name': p.track,
      // Apple sometimes leaves the artist blank; mimic that on a few rows.
      'Artist Name': rng() < 0.04 ? '' : p.artist,
      'Album Name': p.album,
      Genre: p.genre,
      'Event Type': 'PLAY_END',
      'Event Start Timestamp': new Date(p.start).toISOString(),
      'Event End Timestamp': new Date(p.start + p.playedMs).toISOString(),
      'Play Duration Milliseconds': p.playedMs,
      'Media Duration In Milliseconds': p.lengthMs,
      'End Reason Type': p.endReason,
      'Source Type': 'IPHONE',
      'Store Country Name': 'United States',
    }),
  },
  // Older exports: "Content"/"Container" names, received timestamps, no genre.
  legacy: {
    columns: [
      'Content Name', 'Container Artist Name', 'Container Album Name', 'Event Received Timestamp',
      'Play Duration Milliseconds', 'End Reason Type', 'Media Type',
    ],
    row: (p) => ({
      'Content Name': p.track,
      'Container Artist Name': p.artist,
      'Container Album Name': p.album,
      'Event Received Timestamp': new Date(p.start).toISOString(),
      'Play Duration Milliseconds': p.playedMs,
      'End Reason Type': p.endReason,
      'Media Type': 'AUDIO',
    }),
  },
  // A stripped-down file: odd header casing, a BOM, no artist, no start time,
  // no end reason. Skips have to be inferred from track length.
  minimal: {
    bom: true,
    columns: ['content name', 'container_album_name', 'EVENT END TIMESTAMP', 'Play Duration Milliseconds', 'Media Duration In Milliseconds'],
    row: (p) => ({
      'content name': p.track,
      container_album_name: p.album,
      'EVENT END TIMESTAMP': new Date(p.start + p.playedMs).toISOString(),
      'Play Duration Milliseconds': p.playedMs,
      'Media Duration In Milliseconds': p.lengthMs,
    }),
  },
}

/**
 * Generate a CSV in the shape of an Apple Music Play Activity export,
 * including the junk rows real exports have (duplicates, blanks, zero-length
 * events, lyric views) so the cleaning rules get exercised.
 */
export function generateSampleCsv({ variant = 'modern', junk = true, ...options } = {}) {
  const spec = VARIANTS[variant]
  if (!spec) throw new Error(`Unknown sample variant: ${variant}`)
  const rng = mulberry32((options.seed ?? 2024) + 7)
  const rows = generateSamplePlays(options).map((p) => spec.row(p, rng))

  if (junk && rows.length > 10) {
    const blank = Object.fromEntries(spec.columns.map((c) => [c, '']))
    const trackCol = spec.columns.find((c) => /content name|song name/i.test(c))
    const durationCol = 'Play Duration Milliseconds'
    for (let i = 0; i < 4; i += 1) {
      const at = Math.floor(rng() * rows.length)
      rows.splice(at, 0, { ...rows[at] }) // exact duplicate
    }
    rows.push({ ...rows[3], [trackCol]: '' }) // no song name
    rows.push({ ...rows[5], [durationCol]: 0 }) // zero-length
    rows.push({ ...rows[6], [durationCol]: -1200 }) // negative duration
    if (spec.columns.includes('Event Type')) {
      rows.push({ ...rows[8], 'Event Type': 'LYRIC_DISPLAY', 'Event Start Timestamp': new Date(0).toISOString() })
    }
    rows.push(blank)
  }

  const csv = Papa.unparse({ fields: spec.columns, data: rows.map((r) => spec.columns.map((c) => r[c] ?? '')) })
  return spec.bom ? `\uFEFF${csv}` : csv
}
