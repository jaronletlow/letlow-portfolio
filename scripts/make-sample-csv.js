// Regenerates the fake Play Activity CSVs used by the tests:
//   node scripts/make-sample-csv.js
import { writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { generateSampleCsv } from '../src/wrapped/lib/sampleData.js'

process.env.TZ = 'UTC'

const outDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'wrapped', 'fixtures')
mkdirSync(outDir, { recursive: true })

const shared = { year: 2025, seed: 11, scale: 0.15 }
const files = {
  'sample-play-activity.csv': 'modern',
  'sample-play-activity-legacy.csv': 'legacy',
  'sample-play-activity-minimal.csv': 'minimal',
}

for (const [file, variant] of Object.entries(files)) {
  const csv = generateSampleCsv({ ...shared, variant })
  writeFileSync(join(outDir, file), csv)
  console.log(`${file}: ${csv.split('\n').length - 1} rows (${variant} columns)`)
}
