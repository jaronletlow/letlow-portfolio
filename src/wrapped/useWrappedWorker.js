import { useCallback, useEffect, useRef, useState } from 'react'

const INITIAL = { status: 'idle', progress: null, info: null, stats: null, error: null }

/**
 * Owns the parsing worker. status: idle → loading → ready (with info + stats),
 * or error. compute() re-runs the stats for another year/threshold.
 */
export function useWrappedWorker() {
  const workerRef = useRef(null)
  const [state, setState] = useState(INITIAL)

  const getWorker = useCallback(() => {
    if (workerRef.current) return workerRef.current
    const worker = new Worker(new URL('./wrapped.worker.js', import.meta.url), { type: 'module' })
    worker.onmessage = ({ data }) => {
      if (data.type === 'progress') {
        setState((s) => ({ ...s, progress: { phase: data.phase, ratio: data.ratio } }))
      } else if (data.type === 'loaded') {
        const info = { ...data }
        delete info.type
        setState((s) => ({ ...s, info }))
        if (info.years.length) {
          worker.postMessage({ type: 'compute', year: info.defaultYear, minPlaySeconds: 30 })
        } else {
          setState((s) => ({ ...s, status: 'ready', progress: null, stats: null }))
        }
      } else if (data.type === 'stats') {
        setState((s) => ({ ...s, status: 'ready', progress: null, stats: data.stats }))
      } else if (data.type === 'error') {
        setState((s) => ({ ...s, status: 'error', progress: null, error: data.message }))
      }
    }
    worker.onerror = (event) => {
      setState((s) => ({ ...s, status: 'error', progress: null, error: event.message || 'Something went wrong reading that file.' }))
    }
    workerRef.current = worker
    return worker
  }, [])

  const reset = useCallback(() => {
    // Dropping the worker also drops every parsed play from memory.
    workerRef.current?.terminate()
    workerRef.current = null
    setState(INITIAL)
  }, [])

  useEffect(() => reset, [reset])

  const begin = (message, extra = {}) => {
    workerRef.current?.terminate()
    workerRef.current = null
    setState({ ...INITIAL, status: 'loading', progress: { phase: 'reading', ratio: 0 }, ...extra })
    getWorker().postMessage(message)
  }

  return {
    ...state,
    loadFile: (file) => begin({ type: 'file', file }),
    loadText: (text, name) => begin({ type: 'text', text, name }),
    loadDemo: () => begin({ type: 'demo' }),
    compute: (year, minPlaySeconds) => {
      setState((s) => ({ ...s, status: 'computing' }))
      getWorker().postMessage({ type: 'compute', year, minPlaySeconds })
    },
    reset,
  }
}
