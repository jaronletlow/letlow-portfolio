// Pure functions from cleaned play records to every number the story shows.
// All dates are bucketed in the viewer's local time zone.

const DAY_MS = 86_400_000
const SUMMER_MONTHS = new Set([5, 6, 7]) // June, July, August (0-based)

export const DEFAULT_MIN_PLAY_SECONDS = 30
export const TOP_N = 10
const MIN_LISTENS_FOR_SKIP_RANK = 4

export const OBSESSION = {
  windowDays: 14, // the spike has to fit inside this many days...
  minWindowPlays: 5, // ...with at least this many plays...
  minShareOfYear: 0.5, // ...holding at least half the song's plays that year...
  afterDays: 28, // ...and in the following four weeks
  maxAfterRatio: 0.25, // plays fall to under a quarter of the spike.
}

const PERSONALITIES = {
  morning: {
    title: 'The Early Riser',
    blurb: "Your music starts before the coffee's done. Most of your listening happens before noon.",
  },
  afternoon: {
    title: 'The Daytime Groover',
    blurb: 'Your music gets you through the afternoon. Noon to 5pm is when you press play most.',
  },
  evening: {
    title: 'The Golden Hour Listener',
    blurb: 'You save the good stuff for the evening. 5pm to 10pm is your prime time.',
  },
  lateNight: {
    title: 'The Night Owl',
    blurb: 'Your best songs happen after 10pm. The rest of the world is asleep; you are not.',
  },
  balanced: {
    title: 'The Round-the-Clock Listener',
    blurb: "No prime time for you. Morning, noon or midnight, there's always something playing.",
  },
}

export const TIME_BUCKETS = [
  { id: 'morning', label: 'Morning', range: '5am–noon' },
  { id: 'afternoon', label: 'Afternoon', range: 'noon–5pm' },
  { id: 'evening', label: 'Evening', range: '5pm–10pm' },
  { id: 'lateNight', label: 'Late night', range: '10pm–5am' },
]

export function bucketForHour(hour) {
  if (hour >= 5 && hour < 12) return 'morning'
  if (hour >= 12 && hour < 17) return 'afternoon'
  if (hour >= 17 && hour < 22) return 'evening'
  return 'lateNight'
}

function pad(n) {
  return String(n).padStart(2, '0')
}

export function localDayKey(ms) {
  const d = new Date(ms)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

// Day number that ignores DST shifts, for counting consecutive days.
function dayNumber(dayKey) {
  const [y, m, d] = dayKey.split('-').map(Number)
  return Math.round(Date.UTC(y, m - 1, d) / DAY_MS)
}

export function songKey(play) {
  return `${play.track.toLowerCase()}\u0001${(play.artist || play.album).toLowerCase()}`
}

function albumKey(play) {
  return `${play.album.toLowerCase()}\u0001${play.artist.toLowerCase()}`
}

const toMinutes = (ms) => ms / 60_000

// Minutes first, plays as the tiebreak, then name so ties are stable.
function byMinutesThenPlays(a, b) {
  return b.ms - a.ms || b.plays - a.plays || a.name.localeCompare(b.name)
}

function bump(map, key, init, play, counted) {
  let entry = map.get(key)
  if (!entry) {
    entry = { ...init, ms: 0, plays: 0 }
    map.set(key, entry)
  }
  entry.ms += play.playedMs
  if (counted) entry.plays += 1
  return entry
}

function publicEntry(entry, extra = {}) {
  return { name: entry.name, minutes: toMinutes(entry.ms), plays: entry.plays, ...extra }
}

/** Years present in the data, newest first, with play counts. */
export function availableYears(plays) {
  const counts = new Map()
  for (const play of plays) {
    const year = new Date(play.start).getFullYear()
    counts.set(year, (counts.get(year) ?? 0) + 1)
  }
  return [...counts.entries()]
    .sort((a, b) => b[0] - a[0])
    .map(([year, events]) => ({ year, events }))
}

/** The current year when it has data, otherwise the most recent year that does. */
export function defaultYear(years, now = new Date()) {
  if (!years.length) return now.getFullYear()
  const current = now.getFullYear()
  return years.some((y) => y.year === current) ? current : years[0].year
}

/**
 * Find songs that spiked hard in a short window and then fell away.
 * @param {Map<string, {name:string, artist:string, times:number[]}>} songs counted-play times per song
 * @param {number} dataEnd timestamp of the newest play in the whole dataset
 */
export function findObsessions(songs, dataEnd, rules = OBSESSION) {
  const windowMs = rules.windowDays * DAY_MS
  const afterMs = rules.afterDays * DAY_MS
  const found = []

  for (const song of songs.values()) {
    const times = song.times
    if (times.length < rules.minWindowPlays) continue
    times.sort((a, b) => a - b)

    // Two-pointer sweep for the densest window.
    let best = { count: 0, from: 0, to: 0 }
    let left = 0
    for (let right = 0; right < times.length; right += 1) {
      while (times[right] - times[left] > windowMs) left += 1
      const count = right - left + 1
      if (count > best.count) best = { count, from: left, to: right }
    }

    if (best.count < rules.minWindowPlays) continue
    if (best.count / times.length < rules.minShareOfYear) continue

    const peakStart = times[best.from]
    const peakEnd = times[best.to]
    // Can't call it a drop-off if the data stops before we could see one.
    if (peakEnd + afterMs > dataEnd) continue

    let after = 0
    for (let i = best.to + 1; i < times.length && times[i] <= peakEnd + afterMs; i += 1) after += 1
    if (after >= best.count * rules.maxAfterRatio) continue

    found.push({
      name: song.name,
      artist: song.artist,
      peakStart,
      peakEnd,
      windowPlays: best.count,
      playsAfter: after,
      totalPlays: times.length,
    })
  }

  return found.sort((a, b) => b.windowPlays - a.windowPlays || a.name.localeCompare(b.name)).slice(0, 3)
}

/**
 * Compute every stat for one year.
 * @param {Array} allPlays cleaned plays across all years (needed for "first discovery")
 * @param {{ year: number, minPlaySeconds?: number }} options
 */
export function computeStats(allPlays, { year, minPlaySeconds = DEFAULT_MIN_PLAY_SECONDS }) {
  const minPlayMs = minPlaySeconds * 1000
  const songs = new Map()
  const artists = new Map()
  const albums = new Map()
  const genres = new Map()
  const days = new Map()
  const summer = new Map()
  const songTimes = new Map()
  const firstSeen = new Map() // song key -> earliest start across every year

  const months = Array.from({ length: 12 }, (_, month) => ({ month, ms: 0, plays: 0 }))
  const hours = Array.from({ length: 24 }, () => 0)

  let events = 0
  let counted = 0
  let totalMs = 0
  let withArtist = 0
  let skipKnown = 0
  let skipped = 0
  let dataEnd = -Infinity

  for (const play of allPlays) {
    const key = songKey(play)
    const earliest = firstSeen.get(key)
    if (earliest === undefined || play.start < earliest) firstSeen.set(key, play.start)
    if (play.start > dataEnd) dataEnd = play.start

    const date = new Date(play.start)
    if (date.getFullYear() !== year) continue

    events += 1
    totalMs += play.playedMs
    const isCounted = play.playedMs >= minPlayMs
    if (isCounted) counted += 1

    const month = date.getMonth()
    months[month].ms += play.playedMs
    if (isCounted) months[month].plays += 1
    hours[date.getHours()] += play.playedMs

    const song = bump(
      songs,
      key,
      { name: play.track, artist: play.artist, album: play.album, skips: 0, skipKnown: 0 },
      play,
      isCounted,
    )
    if (play.skipped !== null) {
      skipKnown += 1
      song.skipKnown += 1
      if (play.skipped) {
        skipped += 1
        song.skips += 1
      }
    }

    if (play.artist) {
      withArtist += 1
      const artist = bump(
        artists,
        play.artist.toLowerCase(),
        { name: play.artist, months: new Set(), songMs: new Map() },
        play,
        isCounted,
      )
      if (isCounted) artist.months.add(month)
      artist.songMs.set(key, (artist.songMs.get(key) ?? 0) + play.playedMs)
    }

    if (play.album) bump(albums, albumKey(play), { name: play.album, artist: play.artist }, play, isCounted)
    if (play.genre) bump(genres, play.genre.toLowerCase(), { name: play.genre }, play, isCounted)

    const dayKey = localDayKey(play.start)
    const day = bump(days, dayKey, { name: dayKey, songs: new Map() }, play, isCounted)
    const daySong = day.songs.get(key) ?? { ms: 0, plays: 0 }
    daySong.ms += play.playedMs
    if (isCounted) daySong.plays += 1
    day.songs.set(key, daySong)

    if (SUMMER_MONTHS.has(month)) {
      bump(summer, key, { name: play.track, artist: play.artist }, play, isCounted)
    }

    if (isCounted) {
      let entry = songTimes.get(key)
      if (!entry) {
        entry = { name: play.track, artist: play.artist, times: [] }
        songTimes.set(key, entry)
      }
      entry.times.push(play.start)
    }
  }

  const songList = [...songs.entries()].map(([key, s]) => ({ key, ...s })).sort(byMinutesThenPlays)
  const artistList = [...artists.values()].sort(byMinutesThenPlays)
  const albumList = [...albums.values()].sort(byMinutesThenPlays)
  const genreList = [...genres.values()].sort(byMinutesThenPlays)

  const topSongs = songList.slice(0, TOP_N).map((s) => publicEntry(s, { artist: s.artist, album: s.album }))

  const topArtists = artistList.slice(0, TOP_N).map((a) => {
    let bestKey = null
    let bestMs = -1
    for (const [k, ms] of a.songMs) {
      if (ms > bestMs) {
        bestMs = ms
        bestKey = k
      }
    }
    return publicEntry(a, { topSong: songs.get(bestKey)?.name ?? null })
  })

  const topAlbums = albumList.slice(0, TOP_N).map((a) => publicEntry(a, { artist: a.artist }))

  const genreMs = genreList.reduce((sum, g) => sum + g.ms, 0)
  const topGenres = genreList
    .slice(0, TOP_N)
    .map((g) => publicEntry(g, { share: genreMs ? g.ms / genreMs : 0 }))

  // Months
  const monthStats = months.map((m) => ({ month: m.month, minutes: toMinutes(m.ms), plays: m.plays }))
  const biggestMonth = events
    ? monthStats.reduce((best, m) => (m.minutes > best.minutes ? m : best), monthStats[0])
    : null

  // Busiest day and what was on repeat that day
  let busiestDay = null
  for (const day of days.values()) {
    if (!busiestDay || day.ms > busiestDay.ms) busiestDay = day
  }
  if (busiestDay) {
    let topKey = null
    let top = null
    for (const [k, s] of busiestDay.songs) {
      if (!top || s.plays > top.plays || (s.plays === top.plays && s.ms > top.ms)) {
        top = s
        topKey = k
      }
    }
    const song = songs.get(topKey)
    busiestDay = {
      date: busiestDay.name,
      minutes: toMinutes(busiestDay.ms),
      plays: busiestDay.plays,
      topSong: song ? { name: song.name, artist: song.artist, plays: top.plays, minutes: toMinutes(top.ms) } : null,
    }
  }

  // Listening streak: longest run of consecutive days with any listening
  const dayNumbers = [...days.keys()].map(dayNumber).sort((a, b) => a - b)
  let longestStreak = 0
  let run = 0
  for (let i = 0; i < dayNumbers.length; i += 1) {
    run = i > 0 && dayNumbers[i] === dayNumbers[i - 1] + 1 ? run + 1 : 1
    longestStreak = Math.max(longestStreak, run)
  }

  // Time of day
  const bucketMs = { morning: 0, afternoon: 0, evening: 0, lateNight: 0 }
  hours.forEach((ms, hour) => {
    bucketMs[bucketForHour(hour)] += ms
  })
  const timeOfDay = TIME_BUCKETS.map((b) => ({
    ...b,
    minutes: toMinutes(bucketMs[b.id]),
    share: totalMs ? bucketMs[b.id] / totalMs : 0,
  }))
  const dominant = timeOfDay.reduce((best, b) => (b.share > best.share ? b : best), timeOfDay[0])
  const personalityId = !totalMs ? null : dominant.share >= 0.35 ? dominant.id : 'balanced'
  const personality = personalityId ? { id: personalityId, ...PERSONALITIES[personalityId] } : null
  const peakHour = totalMs ? hours.indexOf(Math.max(...hours)) : null

  // Song of the summer
  const summerTop = [...summer.values()].sort(byMinutesThenPlays)[0]
  const songOfSummer = summerTop ? publicEntry(summerTop, { artist: summerTop.artist }) : null

  // Skips. "Most skipped" is by skip rate, not count: by count it's nearly
  // always just your most-played song. A few listens are needed to qualify.
  let mostSkipped = null
  const skipRate = (s) => s.skips / s.skipKnown
  for (const s of songList) {
    if (s.skips < 2 || s.skipKnown < MIN_LISTENS_FOR_SKIP_RANK) continue
    if (
      !mostSkipped ||
      skipRate(s) > skipRate(mostSkipped) ||
      (skipRate(s) === skipRate(mostSkipped) && s.skips > mostSkipped.skips)
    ) {
      mostSkipped = s
    }
  }
  const skips = {
    measurable: skipKnown > 0,
    rate: skipKnown ? skipped / skipKnown : 0,
    skipped,
    total: skipKnown,
    mostSkipped: mostSkipped
      ? { name: mostSkipped.name, artist: mostSkipped.artist, skips: mostSkipped.skips, listens: mostSkipped.skipKnown }
      : null,
  }

  // First discovery of the #1 song
  const number1 = songList[0]
  const firstDiscovery = number1
    ? {
        name: number1.name,
        artist: number1.artist,
        firstPlayed: firstSeen.get(number1.key),
        beforeThisYear: new Date(firstSeen.get(number1.key)).getFullYear() < year,
      }
    : null

  // Loyalty: the artist who showed up in the most different months
  let loyal = null
  for (const a of artistList) {
    if (!loyal || a.months.size > loyal.months.size || (a.months.size === loyal.months.size && a.ms > loyal.ms)) {
      loyal = a
    }
  }
  const loyalty =
    loyal && loyal.months.size
      ? publicEntry(loyal, { monthCount: loyal.months.size, monthList: [...loyal.months].sort((a, b) => a - b) })
      : null

  const uniqueSongs = songList.filter((s) => s.plays > 0).length
  const uniqueArtists = artistList.filter((a) => a.plays > 0).length

  return {
    year,
    minPlaySeconds,
    totals: {
      events,
      plays: counted,
      minutes: toMinutes(totalMs),
      hours: totalMs / 3_600_000,
      days: totalMs / DAY_MS,
      uniqueSongs,
      uniqueArtists,
      uniqueAlbums: albumList.filter((a) => a.plays > 0).length,
      activeDays: days.size,
      longestStreak,
    },
    artistCoverage: events ? withArtist / events : 0,
    topSongs,
    topArtists,
    topAlbums,
    topGenres,
    months: monthStats,
    biggestMonth,
    busiestDay,
    hours: hours.map(toMinutes),
    peakHour,
    timeOfDay,
    personality,
    obsessions: findObsessions(songTimes, dataEnd),
    songOfSummer,
    skips,
    firstDiscovery,
    loyalty,
  }
}
