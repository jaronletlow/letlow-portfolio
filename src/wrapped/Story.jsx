import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import PropTypes from 'prop-types'
import { AnimatePresence, motion } from 'framer-motion'
import { FiChevronLeft, FiChevronRight, FiDownload, FiPause, FiPlay, FiX } from 'react-icons/fi'
import { Backdrop } from './slides'
import { canShareFiles, downloadBlob, nodeToPng, shareBlob } from './exportImage'

const HOLD_MS = 220 // press longer than this and it's a pause, not a tap
const SWIPE_PX = 45

// Targets that should keep their own click behaviour instead of navigating.
const INTERACTIVE = 'button, a, input, select, label, [data-no-nav]'

const slideVariants = {
  enter: (dir) => ({ opacity: 0, x: dir * 70, scale: 1.04 }),
  center: { opacity: 1, x: 0, scale: 1, transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] } },
  exit: (dir) => ({ opacity: 0, x: dir * -70, scale: 0.96, transition: { duration: 0.35, ease: 'easeIn' } }),
}

export default function Story({ slides, year, onExit, onOpenDebug, startAt = 0 }) {
  const [index, setIndex] = useState(() => Math.min(startAt, slides.length - 1))
  const [direction, setDirection] = useState(1)
  const [paused, setPaused] = useState(false)
  const [holding, setHolding] = useState(false)
  const [busy, setBusy] = useState(false)
  const [toast, setToast] = useState(null)
  const [runId, setRunId] = useState(0)

  const slideRef = useRef(null)
  const press = useRef(null)
  const holdTimer = useRef(null)
  const shareable = useMemo(() => canShareFiles(), [])

  const slide = slides[index]
  const isLast = index === slides.length - 1
  const autoplay = slide.duration != null
  const stopped = paused || holding || busy

  const go = useCallback(
    (delta) => {
      setIndex((current) => {
        const next = Math.min(slides.length - 1, Math.max(0, current + delta))
        if (next !== current) setDirection(delta > 0 ? 1 : -1)
        return next
      })
    },
    [slides.length],
  )

  const flash = (message) => {
    setToast(message)
    setTimeout(() => setToast(null), 2200)
  }

  const exportCurrent = async (mode) => {
    if (!slideRef.current) return
    setBusy(true)
    const name = `wrapped-${year}-${slide.id}.png`
    // Lets CSS drop room reserved for on-screen buttons from the picture.
    const node = slideRef.current
    node.classList.add('is-exporting')
    try {
      const blob = await nodeToPng(node)
      if (mode === 'share') {
        try {
          await shareBlob(blob, name, `My ${year} in music`)
        } catch (error) {
          // Safari forgets the tap if rendering took a while; save it instead.
          if (error?.name !== 'NotAllowedError') throw error
          downloadBlob(blob, name)
          flash('Saved!')
        }
      } else {
        downloadBlob(blob, name)
        flash('Saved!')
      }
    } catch (error) {
      // Closing the share sheet throws AbortError; that's not a failure.
      if (error?.name !== 'AbortError') flash("Couldn't save the image. Try a screenshot instead.")
    } finally {
      node.classList.remove('is-exporting')
      setBusy(false)
    }
  }

  const controls = {
    busy,
    canShare: shareable,
    download: () => exportCurrent('download'),
    share: () => exportCurrent('share'),
    replay: () => {
      setDirection(-1)
      setIndex(0)
      setPaused(false)
      setRunId((n) => n + 1)
    },
    openDebug: onOpenDebug,
  }

  // Keyboard: arrows to move, space to pause, escape to leave.
  useEffect(() => {
    const onKey = (event) => {
      if (event.target.closest?.('input, select, textarea')) return
      if (event.key === 'ArrowRight') go(1)
      else if (event.key === 'ArrowLeft') go(-1)
      else if (event.key === ' ') {
        event.preventDefault()
        setPaused((p) => !p)
      } else if (event.key === 'Escape') onExit()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [go, onExit])

  useEffect(() => () => clearTimeout(holdTimer.current), [])

  const onPointerDown = (event) => {
    if (event.button !== 0 || event.target.closest(INTERACTIVE)) return
    press.current = { x: event.clientX, y: event.clientY, held: false }
    clearTimeout(holdTimer.current)
    holdTimer.current = setTimeout(() => {
      if (press.current) {
        press.current.held = true
        setHolding(true)
      }
    }, HOLD_MS)
  }

  const onPointerUp = (event) => {
    clearTimeout(holdTimer.current)
    const start = press.current
    press.current = null
    if (!start) return
    setHolding(false)

    const dx = event.clientX - start.x
    const dy = event.clientY - start.y
    if (Math.abs(dx) > SWIPE_PX && Math.abs(dx) > Math.abs(dy)) {
      go(dx < 0 ? 1 : -1)
      return
    }
    if (dy > 120 && Math.abs(dy) > Math.abs(dx)) {
      onExit() // swipe down to close, like stories
      return
    }
    if (start.held) return

    const rect = event.currentTarget.getBoundingClientRect()
    const x = (event.clientX - rect.left) / rect.width
    go(x < 0.3 ? -1 : 1)
  }

  const onPointerCancel = () => {
    clearTimeout(holdTimer.current)
    press.current = null
    setHolding(false)
  }

  const { Component, props, theme } = slide

  return (
    <div className="wr-story" style={{ '--stage': theme.bg }}>
      <button type="button" className="wr-side-nav is-prev" onClick={() => go(-1)} disabled={index === 0} aria-label="Previous slide">
        <FiChevronLeft />
      </button>

      <div
        className="wr-frame"
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        onContextMenu={(e) => e.preventDefault()}
      >
        <AnimatePresence initial={false} custom={direction}>
          <motion.section
            key={`${slide.id}-${runId}`}
            // Callback ref: the outgoing slide unmounts after the new one mounts,
            // and an object ref would be nulled at that moment.
            ref={(el) => {
              if (el) slideRef.current = el
            }}
            className="wr-slide"
            custom={direction}
            variants={slideVariants}
            initial="enter"
            animate="center"
            exit="exit"
            style={{
              '--ink': theme.ink,
              '--ink-inverse': theme.ink === '#fff' ? '#111' : '#fff',
              '--accent': theme.accent,
              '--accent-ink': theme.accentInk ?? '#111',
              color: theme.ink,
            }}
            aria-roledescription="slide"
            aria-label={`${index + 1} of ${slides.length}`}
          >
            <Backdrop theme={theme} />
            <Component {...props} controls={controls} />
            {!isLast && <div className="wr-watermark">{year} Wrapped</div>}
          </motion.section>
        </AnimatePresence>

        <div className="wr-chrome" data-no-export>
          <div className="wr-progress" role="progressbar" aria-valuemin={1} aria-valuemax={slides.length} aria-valuenow={index + 1}>
            {slides.map((s, i) => (
              <span key={s.id} className="wr-progress-seg">
                {i < index && <span className="wr-progress-fill is-done" />}
                {i === index &&
                  (autoplay ? (
                    <span
                      key={`${runId}-${i}`}
                      className="wr-progress-fill is-running"
                      style={{ animationDuration: `${s.duration}ms`, animationPlayState: stopped ? 'paused' : 'running' }}
                      onAnimationEnd={() => go(1)}
                    />
                  ) : (
                    <span className="wr-progress-fill is-done" />
                  ))}
              </span>
            ))}
          </div>
          <div className="wr-chrome-row" style={{ color: theme.ink }}>
            <span className="wr-chrome-title">{year} Wrapped</span>
            <div className="wr-chrome-buttons" data-no-nav>
              {autoplay && (
                <button type="button" onClick={() => setPaused((p) => !p)} aria-label={paused ? 'Play' : 'Pause'}>
                  {paused ? <FiPlay /> : <FiPause />}
                </button>
              )}
              {!isLast && (
                <button type="button" onClick={() => exportCurrent('download')} disabled={busy} aria-label="Download this slide as an image">
                  <FiDownload />
                </button>
              )}
              <button type="button" onClick={onExit} aria-label="Close">
                <FiX />
              </button>
            </div>
          </div>
        </div>

        <AnimatePresence>
          {(holding || (paused && autoplay)) && (
            <motion.div className="wr-paused" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} data-no-export>
              <FiPause /> Paused
            </motion.div>
          )}
          {toast && (
            <motion.div className="wr-toast" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} data-no-export>
              {toast}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <button type="button" className="wr-side-nav is-next" onClick={() => go(1)} disabled={isLast} aria-label="Next slide">
        <FiChevronRight />
      </button>
    </div>
  )
}

Story.propTypes = {
  slides: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string.isRequired,
      theme: PropTypes.object.isRequired,
      Component: PropTypes.elementType.isRequired,
      props: PropTypes.object,
      duration: PropTypes.number,
    }),
  ).isRequired,
  year: PropTypes.number.isRequired,
  onExit: PropTypes.func.isRequired,
  onOpenDebug: PropTypes.func.isRequired,
  startAt: PropTypes.number,
}
