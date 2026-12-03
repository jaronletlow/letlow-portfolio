
import { Suspense, lazy, useEffect, useState } from 'react'
import { SiApplemusic } from 'react-icons/si'
import './App.css'
import SocialLink from './SocialLink'
import TextWave from './TextWave'
import PixelGame from './PixelGame'
import { readChallengeFromUrl } from './pixelCodec'

// Loaded on demand so its parsing/animation libraries don't slow the home page.
const WrappedApp = lazy(() => import('./wrapped/WrappedApp'))

// Read once at startup: someone arriving on a shared link should land in the
// game with nothing to click.
const incomingChallenge = readChallengeFromUrl()

// "#wrapped" is a shareable link straight into the Apple Music Wrapped app.
const WRAPPED_HASH = '#wrapped'
const isWrappedHash = () => window.location.hash === WRAPPED_HASH

function App() {
  const [playing, setPlaying] = useState(Boolean(incomingChallenge))
  const [wrapped, setWrapped] = useState(isWrappedHash)

  // Keep the hash and the view in sync, so the back button closes the app.
  useEffect(() => {
    const onHashChange = () => setWrapped(isWrappedHash())
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  const openWrapped = () => {
    window.location.hash = WRAPPED_HASH
    setWrapped(true)
  }

  const closeWrapped = () => {
    history.replaceState(null, '', window.location.pathname + window.location.search)
    setWrapped(false)
  }

  if (wrapped) {
    return (
      <Suspense fallback={<div className="wrapped-loading" aria-label="Loading" />}>
        <WrappedApp onExit={closeWrapped} />
      </Suspense>
    )
  }

  if (playing) {
    return (
      <PixelGame initialChallenge={incomingChallenge} onExit={() => setPlaying(false)} />
    )
  }

  return (
    <>
      <TextWave text="JaronLetlow" />
      <div className="social-container">
        <SocialLink social_name="Instagram" social_url="https://www.instagram.com/jaronletlow/" />
        <SocialLink social_name="Facebook" social_url="https://www.facebook.com/jaron.letlow" />
        <SocialLink social_name="Snapchat" social_url="https://snapchat.com/t/vXnug1zl" />
        <SocialLink social_name="LinkedIn" social_url="https://www.linkedin.com/in/jaron-letlow-3b60b9246/" />
        <SocialLink social_name="Email" social_url="mailto:jaron@jaronletlow.com" />
        <SocialLink social_name="GitHub" social_url="https://github.com/jaronletlow" />
        <button className="pixel-open-button" type="button" onClick={() => setPlaying(true)}>
          Guess the Pixel
        </button>
        <button className="wrapped-open-button" type="button" onClick={openWrapped}>
          <SiApplemusic />
          <span>Apple Music Wrapped</span>
        </button>
      </div>
    </>
  )
}

export default App
