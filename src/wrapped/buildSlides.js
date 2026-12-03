import { THEMES } from './themes'
import {
  BusiestDaySlide,
  DiscoverySlide,
  GenresSlide,
  IntroSlide,
  LoyaltySlide,
  MinutesSlide,
  MonthsSlide,
  ObsessionsSlide,
  QuizSlide,
  SkipsSlide,
  SummarySlide,
  SummerSlide,
  TimeOfDaySlide,
  TopAlbumsSlide,
  TopArtistsSlide,
  TopSongsSlide,
  VarietySlide,
} from './slides'

// Assemble the story for a stats object. Slides without data are left out.

export function buildSlides(stats, { isDemo = false } = {}) {
  const s = stats
  const slides = []
  const add = (id, theme, Component, props, duration = 7000) =>
    slides.push({ id, theme: THEMES[theme], Component, props, duration })

  add('intro', 'intro', IntroSlide, { year: s.year, isDemo }, 5000)
  add('minutes', 'minutes', MinutesSlide, { totals: s.totals })
  add('variety', 'variety', VarietySlide, { totals: s.totals, names: s.topSongs.slice(0, 10).map((x) => x.name) })
  if (s.topArtists.length >= 3) add('quiz', 'quiz', QuizSlide, { artists: s.topArtists, year: s.year }, null)
  if (s.topArtists.length) add('artists', 'artists', TopArtistsSlide, { artists: s.topArtists }, 8500)
  if (s.loyalty && s.loyalty.monthCount >= 2) add('loyalty', 'loyalty', LoyaltySlide, { loyalty: s.loyalty })
  if (s.topSongs.length) add('songs', 'songs', TopSongsSlide, { songs: s.topSongs }, 8500)
  if (s.firstDiscovery) {
    add('discovery', 'discovery', DiscoverySlide, { discovery: s.firstDiscovery, year: s.year, plays: s.topSongs[0].plays })
  }
  if (s.topAlbums.length) add('albums', 'albums', TopAlbumsSlide, { albums: s.topAlbums })
  if (s.topGenres.length) add('genres', 'genres', GenresSlide, { genres: s.topGenres })
  if (s.biggestMonth) add('months', 'months', MonthsSlide, { months: s.months, biggestMonth: s.biggestMonth }, 8000)
  if (s.busiestDay) add('busiest', 'busiest', BusiestDaySlide, { day: s.busiestDay })
  if (s.personality) {
    add('time', s.personality.id, TimeOfDaySlide, {
      personality: s.personality,
      timeOfDay: s.timeOfDay,
      hours: s.hours,
      peakHour: s.peakHour,
    }, 8500)
  }
  if (s.obsessions.length) add('obsessions', 'obsessions', ObsessionsSlide, { obsessions: s.obsessions }, 8000)
  if (s.songOfSummer) add('summer', 'summer', SummerSlide, { song: s.songOfSummer })
  if (s.skips.measurable && s.skips.total >= 20) add('skips', 'skips', SkipsSlide, { skips: s.skips })
  add('summary', 'summary', SummarySlide, { stats: s }, null)

  return slides
}
