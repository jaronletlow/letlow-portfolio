import { useEffect, useMemo, useRef, useState } from 'react'
import PropTypes from 'prop-types'
import { AnimatePresence, MotionConfig, motion } from 'framer-motion'
import { FiArrowLeft, FiLock, FiUploadCloud, FiX } from 'react-icons/fi'
import { SiApplemusic } from 'react-icons/si'
import './Wrapped.css'
import { useWrappedWorker } from './useWrappedWorker'
import { buildSlides } from './buildSlides'
import { Equalizer } from './ui'
import Story from './Story'
import DebugView from './DebugView'
import ErrorBoundary from './ErrorBoundary'
import { downloadBlob } from './exportImage'
import { formatInt } from './lib/format'

const PHASE_LABEL = {
  reading: 'Opening your file',
  unzipping: 'Digging through the ZIP',
  parsing: 'Reading every play',
  crunching: 'Crunching the numbers',
}

function UploadScreen({ onFile, onDemo, error }) {
  const [dragging, setDragging] = useState(false)
  const inputRef = useRef(null)
  const dragDepth = useRef(0)

  const pick = (files) => {
    const file = files?.[0]
    if (file) onFile(file)
  }

  const downloadSample = async () => {
    const { generateSampleCsv } = await import('./lib/sampleData')
    const csv = generateSampleCsv({ year: new Date().getFullYear() - 1, seed: 3, scale: 0.5 })
    downloadBlob(new Blob([csv], { type: 'text/csv' }), 'sample-play-activity.csv')
  }

  return (
    <div
      className={`wr-upload${dragging ? ' is-dragging' : ''}`}
      onDragEnter={(e) => {
        e.preventDefault()
        dragDepth.current += 1
        setDragging(true)
      }}
      onDragOver={(e) => e.preventDefault()}
      onDragLeave={() => {
        dragDepth.current -= 1
        if (dragDepth.current <= 0) setDragging(false)
      }}
      onDrop={(e) => {
        e.preventDefault()
        dragDepth.current = 0
        setDragging(false)
        pick(e.dataTransfer.files)
      }}
    >
      <motion.div className="wr-upload-inner" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
        <div className="wr-logo">
          <SiApplemusic />
        </div>
        <h1 className="wr-title">
          <span>Wrapped</span>
          <small>for Apple Music</small>
        </h1>
        <p className="wr-lede">
          Apple Music Replay has the numbers. This turns them into a story: one big stat per slide, tap through
          your year.
        </p>

        <button type="button" className="wr-dropzone" onClick={() => inputRef.current?.click()}>
          <FiUploadCloud className="wr-dropzone-icon" />
          <strong>{dragging ? 'Let go to load it' : 'Drop your Play Activity CSV here'}</strong>
          <span>or the whole Apple privacy export .zip · or click to browse</span>
        </button>
        <input
          ref={inputRef}
          type="file"
          accept=".csv,.zip,text/csv,application/zip"
          hidden
          onChange={(e) => {
            pick(e.target.files)
            e.target.value = ''
          }}
        />

        <p className="wr-privacy">
          <FiLock /> Everything runs in your browser. Your file never leaves your device.
        </p>
        {error && (
          <p className="wr-error" role="alert">
            {error}
          </p>
        )}

        <div className="wr-or">
          <span>no export handy?</span>
        </div>
        <motion.button type="button" className="wr-btn is-primary is-big" onClick={onDemo} whileTap={{ scale: 0.97 }}>
          Try it with a demo listener
        </motion.button>


        <details className="wr-howto">
          <summary>How do I get my listening data?</summary>
          <ol>
            <li>
              Go to <strong>privacy.apple.com</strong> and choose <em>Get a copy of your data</em>.
            </li>
            <li>
              Select only <strong>Apple Media Services</strong>, keep the default file size, and submit.
            </li>
            <li>Apple emails you a download link. It can take up to a week.</li>
            <li>
              Drop the ZIP here, or open <em>Apple Music Activity</em> and drop{' '}
              <strong>Apple Music Play Activity.csv</strong>.
            </li>
          </ol>
          <p>
            Skip the Music app&apos;s <em>File → Library → Export</em>: it only keeps running totals, not individual
            plays.
          </p>
          <button type="button" className="wr-linkbtn" onClick={downloadSample}>
            Download a fake sample CSV to try the upload
          </button>
        </details>
        <p className="wr-fineprint">Unofficial fan project. Not affiliated with Apple.</p>
      </motion.div>
    </div>
  )
}
UploadScreen.propTypes = { onFile: PropTypes.func.isRequired, onDemo: PropTypes.func.isRequired, error: PropTypes.string }

function LoadingScreen({ progress }) {
  const phase = progress?.phase ?? 'reading'
  const ratio = progress?.ratio ?? 0
  return (
    <div className="wr-loading" role="status" aria-live="polite">
      <Equalizer bars={7} />
      <p className="wr-loading-label">{PHASE_LABEL[phase] ?? 'Working'}…</p>
      <div className="wr-loading-bar">
        <motion.span animate={{ width: `${Math.round((phase === 'parsing' ? ratio : phase === 'crunching' ? 1 : 0.08) * 100)}%` }} />
      </div>
    </div>
  )
}
LoadingScreen.propTypes = { progress: PropTypes.object }

function ReadyScreen({ info, stats, computing, onCompute, onPlay, onDebug, onReset }) {
  const [minSeconds, setMinSeconds] = useState(stats?.minPlaySeconds ?? 30)
  const year = stats?.year ?? info.defaultYear
  const totalEvents = info.years.reduce((sum, y) => sum + y.events, 0)

  return (
    <div className="wr-ready">
      <motion.div className="wr-ready-inner" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
        <p className="wr-eyebrow">{info.sourceName.split(/[/›]/).pop().trim()}</p>
        {info.years.length ? (
          <>
            <h2 className="wr-ready-title">
              Found <span>{formatInt(totalEvents)}</span> listens
            </h2>
            <p className="wr-lede">
              {info.years.length > 1
                ? `From ${info.years[info.years.length - 1].year} to ${info.years[0].year}. Pick a year:`
                : `All from ${info.years[0].year}.`}
            </p>
            <div className="wr-years" role="radiogroup" aria-label="Year">
              {info.years.map((y) => (
                <button
                  key={y.year}
                  type="button"
                  role="radio"
                  aria-checked={y.year === year}
                  className={y.year === year ? 'is-active' : ''}
                  onClick={() => onCompute(y.year, minSeconds)}
                >
                  {y.year}
                  <small>{formatInt(y.events)}</small>
                </button>
              ))}
            </div>

            <label className="wr-threshold">
              <span>
                Count a play after <strong>{minSeconds}s</strong>
              </span>
              <input
                type="range"
                min={5}
                max={120}
                step={5}
                value={minSeconds}
                onChange={(e) => setMinSeconds(Number(e.target.value))}
                onPointerUp={() => onCompute(year, minSeconds)}
                onKeyUp={() => onCompute(year, minSeconds)}
              />
            </label>

            {info.warnings.length > 0 && (
              <ul className="wr-warnings">
                {info.warnings.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            )}

            <motion.button
              type="button"
              className="wr-btn is-primary is-big"
              onClick={onPlay}
              disabled={!stats || computing || !stats.totals.events}
              whileTap={{ scale: 0.97 }}
            >
              {computing ? 'Crunching…' : `Play my ${year} Wrapped`}
            </motion.button>
            <div className="wr-ready-links">
              <button type="button" className="wr-linkbtn" onClick={onDebug} disabled={!stats}>
                See all the numbers
              </button>
              <button type="button" className="wr-linkbtn" onClick={onReset}>
                Use a different file
              </button>
            </div>
          </>
        ) : (
          <>
            <h2 className="wr-ready-title">No plays found</h2>
            <ul className="wr-warnings">
              {(info.warnings.length ? info.warnings : ['Every row was empty or had no play time.']).map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
            <button type="button" className="wr-btn is-primary" onClick={onReset}>
              Try another file
            </button>
          </>
        )}
      </motion.div>
    </div>
  )
}
ReadyScreen.propTypes = {
  info: PropTypes.object.isRequired,
  stats: PropTypes.object,
  computing: PropTypes.bool,
  onCompute: PropTypes.func.isRequired,
  onPlay: PropTypes.func.isRequired,
  onDebug: PropTypes.func.isRequired,
  onReset: PropTypes.func.isRequired,
}

export default function WrappedApp({ onExit }) {
  const data = useWrappedWorker()
  const [view, setView] = useState('setup') // setup | story | debug
  const [isDemo, setIsDemo] = useState(false)
  const [debugReturn, setDebugReturn] = useState('setup')
  // Coming back from the numbers page lands on the summary card, not slide 1.
  const [storyStart, setStoryStart] = useState(0)

  const slides = useMemo(() => (data.stats ? buildSlides(data.stats, { isDemo }) : []), [data.stats, isDemo])

  // Escape closes the whole app from the setup screens (the story handles its own).
  useEffect(() => {
    if (view !== 'setup') return undefined
    const onKey = (e) => e.key === 'Escape' && onExit()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [view, onExit])

  const reset = () => {
    data.reset()
    setIsDemo(false)
    setView('setup')
  }

  const openDebug = (from) => {
    setDebugReturn(from)
    if (from === 'story') setStoryStart(slides.length - 1)
    setView('debug')
  }

  let screen
  if (view === 'story' && slides.length) {
    screen = (
      <Story
        key={`${data.stats.year}-${data.stats.minPlaySeconds}`}
        slides={slides}
        year={data.stats.year}
        onExit={() => setView('setup')}
        onOpenDebug={() => openDebug('story')}
        startAt={storyStart}
      />
    )
  } else if (view === 'debug' && data.stats) {
    screen = <DebugView info={data.info} stats={data.stats} onBack={() => setView(debugReturn)} />
  } else if (data.status === 'loading') {
    screen = <LoadingScreen progress={data.progress} />
  } else if ((data.status === 'ready' || data.status === 'computing') && data.info) {
    screen = (
      <ReadyScreen
        info={data.info}
        stats={data.stats}
        computing={data.status === 'computing'}
        onCompute={data.compute}
        onPlay={() => {
          setStoryStart(0)
          setView('story')
        }}
        onDebug={() => openDebug('setup')}
        onReset={reset}
      />
    )
  } else {
    screen = (
      <UploadScreen
        error={data.status === 'error' ? data.error : null}
        onFile={(file) => {
          setIsDemo(false)
          data.loadFile(file)
        }}
        onDemo={() => {
          setIsDemo(true)
          data.loadDemo()
        }}
      />
    )
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="wrapped-app">
        {view === 'setup' && (
          <button type="button" className="wr-exit" onClick={data.info ? reset : onExit} aria-label={data.info ? 'Back' : 'Back to the portfolio'}>
            {data.info ? <FiArrowLeft /> : <FiX />}
          </button>
        )}
        <AnimatePresence mode="wait">
          <motion.div
            key={view === 'story' ? 'story' : `${view}-${data.status === 'computing' ? 'ready' : data.status}`}
            className="wr-screen"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
          >
            <ErrorBoundary onReset={() => setView('setup')}>{screen}</ErrorBoundary>
          </motion.div>
        </AnimatePresence>
      </div>
    </MotionConfig>
  )
}

WrappedApp.propTypes = { onExit: PropTypes.func.isRequired }
