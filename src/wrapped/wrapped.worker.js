// Parsing and number-crunching happen here so a tens-of-MB export never
// freezes the page. The cleaned plays stay in the worker; the page only asks
// for stats (and re-asks when the year or play threshold changes).
import { loadFile, parseCsv } from './lib/loadSource'
import { availableYears, computeStats, defaultYear } from './lib/stats'
import { generateSampleCsv } from './lib/sampleData'

// The demo is "this year so far" late in the year, otherwise last year in full,
// so it always has a complete-feeling story.
function demoCsv() {
  const now = new Date()
  const year = now.getMonth() >= 10 ? now.getFullYear() : now.getFullYear() - 1
  return generateSampleCsv({ year, seed: 7, scale: 0.9, until: now })
}

let plays = []

function post(message) {
  self.postMessage(message)
}

async function load(message) {
  const onProgress = (phase, ratio) => post({ type: 'progress', phase, ratio })
  let result
  if (message.type === 'file') {
    result = await loadFile(message.file, { onProgress })
  } else {
    const text = message.type === 'demo' ? demoCsv() : message.text
    const parsed = await parseCsv(text, { onProgress: (r) => onProgress('parsing', r) })
    result = { ...parsed, sourceName: message.type === 'demo' ? 'Demo listener (made-up data)' : message.name }
  }

  plays = result.plays
  const years = availableYears(plays)

  // Logged on purpose: it's the quickest way to check a new export's headers.
  console.info('[wrapped] detected column mapping', result.columns.mapping, result.counts)

  post({
    type: 'loaded',
    sourceName: result.sourceName,
    columns: result.columns,
    counts: result.counts,
    warnings: result.warnings,
    years,
    defaultYear: defaultYear(years),
  })
}

self.onmessage = async (event) => {
  const message = event.data
  try {
    if (message.type === 'file' || message.type === 'text' || message.type === 'demo') {
      await load(message)
    } else if (message.type === 'compute') {
      post({ type: 'progress', phase: 'crunching', ratio: 1 })
      const stats = computeStats(plays, { year: message.year, minPlaySeconds: message.minPlaySeconds })
      post({ type: 'stats', stats })
    }
  } catch (error) {
    post({ type: 'error', message: error?.message || String(error) })
  }
}
