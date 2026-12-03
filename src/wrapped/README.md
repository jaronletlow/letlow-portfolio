# Apple Music Wrapped

A Spotify Wrapped–style story built from your Apple Music listening history. Open it from the
"Apple Music Wrapped" button on the home page, or go straight to `/#wrapped`.

Everything runs in the browser. The CSV is never uploaded anywhere, and there's no backend or tracking.

## Getting the data

privacy.apple.com → *Get a copy of your data* → **Apple Media Services**. Apple emails a link
(up to ~7 days). Drop the whole ZIP (nested ZIPs are searched automatically) or
`Apple Music Activity/Apple Music Play Activity.csv`. Visitors without an export can use the demo.

## How it's put together

| File | Job |
|---|---|
| `lib/columns.js` | Maps whatever headers the export uses (`Song Name` / `Content Name`, …) to internal fields |
| `lib/clean.js` | Row → play record; drops empty/zero-length/lyric rows, de-dupes, fills blank artists |
| `lib/stats.js` | Pure functions: every stat for a year (top lists, months, obsessions, skips, …) |
| `lib/loadSource.js` | ZIP search + streaming Papa Parse into the cleaner |
| `wrapped.worker.js` | Runs loading and stats off the main thread; keeps the parsed plays |
| `lib/sampleData.js` | Seeded fake listener used by the demo and the test fixtures |
| `slides.jsx`, `buildSlides.js`, `themes.js` | One component per slide, which slides to show, per-slide gradients |
| `Story.jsx` | Story player: progress bars, tap/swipe/hold/keys, image export |
| `DebugView.jsx` | "All the numbers": every stat as plain tables, plus the detected column mapping |

Rules worth knowing: minutes count every listen; a *play* needs ≥ 30 s (adjustable on the
ready screen); rankings are by minutes, then plays; everything is bucketed in local time.

## Tests

```sh
npm test               # unit tests + end-to-end runs over the sample CSVs
npm run sample-data    # regenerate fixtures/sample-play-activity*.csv
```

The three fixtures use different column-name versions (modern, legacy, and a stripped-down one with
no artist column) so the header mapping and fallbacks stay covered.
