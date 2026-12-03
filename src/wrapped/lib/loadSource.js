import Papa from 'papaparse'
import JSZip from 'jszip'
import { createCollector } from './clean'

const EXACT_NAME = /(^|\/)Apple Music Play Activity\.csv$/i
const LOOSE_NAME = /play.?activity[^/]*\.csv$/i

function looksLikeZip(name, firstBytes) {
  if (/\.zip$/i.test(name)) return true
  // "PK\x03\x04" local file header
  return firstBytes && firstBytes[0] === 0x50 && firstBytes[1] === 0x4b
}

/**
 * Find the Play Activity CSV in an export ZIP. Apple's export nests ZIPs inside
 * ZIPs, so inner archives are opened too (a few levels deep at most).
 * @returns {Promise<{ name: string, blob: Blob } | null>}
 */
export async function findPlayActivityCsv(zipInput, depth = 0) {
  const zip = await JSZip.loadAsync(zipInput)
  const files = Object.values(zip.files).filter((f) => !f.dir && !f.name.includes('__MACOSX'))

  const match = files.find((f) => EXACT_NAME.test(f.name)) ?? files.find((f) => LOOSE_NAME.test(f.name))
  if (match) return { name: match.name, blob: await match.async('blob') }

  if (depth >= 3) return null
  for (const inner of files.filter((f) => /\.zip$/i.test(f.name))) {
    const found = await findPlayActivityCsv(await inner.async('blob'), depth + 1)
    if (found) return { ...found, name: `${inner.name} › ${found.name}` }
  }
  return null
}

/**
 * Stream-parse a CSV (Blob or string) into cleaned plays.
 * Rows are handed to the collector chunk by chunk, so memory holds compact
 * play records rather than the whole parsed table.
 */
export function parseCsv(source, { onProgress } = {}) {
  const collector = createCollector()
  const size = typeof source === 'string' ? source.length : source.size
  let headersSet = false

  return new Promise((resolve, reject) => {
    Papa.parse(source, {
      header: true,
      skipEmptyLines: 'greedy',
      chunkSize: 1024 * 1024 * 2,
      chunk(results) {
        if (!headersSet) {
          collector.setHeaders(results.meta.fields ?? [])
          headersSet = true
        }
        for (const row of results.data) collector.addRow(row)
        if (onProgress && size) onProgress(Math.min(1, results.meta.cursor / size))
      },
      complete() {
        if (!headersSet) collector.setHeaders([])
        resolve(collector.finish())
      },
      error(err) {
        reject(err)
      },
    })
  })
}

/**
 * Load a dropped file (CSV or export ZIP) and return cleaned plays.
 * @param {Blob & { name?: string }} file
 */
export async function loadFile(file, { onProgress } = {}) {
  const name = file.name ?? 'upload'
  const head = new Uint8Array(await file.slice(0, 4).arrayBuffer())

  let csv = file
  let sourceName = name
  if (looksLikeZip(name, head)) {
    onProgress?.('unzipping', 0)
    const found = await findPlayActivityCsv(file)
    if (!found) {
      throw new Error(
        "Couldn't find “Apple Music Play Activity.csv” in that ZIP. Try unzipping it and dropping the CSV from the Apple Music Activity folder.",
      )
    }
    csv = found.blob
    sourceName = found.name
  }

  const result = await parseCsv(csv, { onProgress: (ratio) => onProgress?.('parsing', ratio) })
  return { ...result, sourceName }
}
