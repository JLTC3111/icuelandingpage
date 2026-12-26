import { useEffect, useRef, useState } from 'react'
import { Pause, Play } from 'lucide-react'
import './PlatformVideo.css'

// AV1 needs far fewer bytes for the same picture. Devices that cannot play it
// (mostly older iPhones and Macs) get the H.264 copy.
const AV1 = 'video/mp4; codecs="av01.0.04M.08"'
const av1Of = (src) => src.replace(/\.preview\.mp4$/, '.av1.preview.mp4')
const prefersNoAutoplay = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches || Boolean(navigator.connection?.saveData)

export default function PlatformVideo({ src, label, labels }) {
  const videoRef = useRef(null)
  const inViewRef = useRef(false)
  const userPausedRef = useRef(false)
  const [source, setSource] = useState(null)
  const [playing, setPlaying] = useState(false)
  const [failed, setFailed] = useState(false)

  const resume = () => {
    const video = videoRef.current
    if (!video?.getAttribute('src') || userPausedRef.current || !inViewRef.current || document.hidden) return
    video.muted = true
    video.play()?.catch(() => setPlaying(false))
  }

  const prepareSource = () => setSource((current) => current || (videoRef.current.canPlayType(AV1) ? av1Of(src) : src))

  useEffect(() => {
    const video = videoRef.current
    // With reduced motion or data saving on, the photo behind the video stays
    // and nothing downloads until somebody presses play.
    if (prefersNoAutoplay()) userPausedRef.current = true
    // Source discovery, rather than just playback, is deferred. The card's own
    // photo shows through until the first frame, so the video needs no poster.
    const prepare = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      if (!userPausedRef.current) prepareSource()
      prepare.disconnect()
    }, { rootMargin: '300px 0px' })
    prepare.observe(video)
    const sync = () => {
      if (inViewRef.current && !document.hidden && !userPausedRef.current) resume()
      else video.pause()
    }
    const observer = new IntersectionObserver(([entry]) => {
      inViewRef.current = entry.isIntersecting
      sync()
    }, { rootMargin: '0px', threshold: .05 })
    observer.observe(video)
    document.addEventListener('visibilitychange', sync)
    return () => {
      observer.disconnect()
      prepare.disconnect()
      document.removeEventListener('visibilitychange', sync)
      video.pause()
    }
  }, [])

  // Play was pressed, or the AV1 copy failed, while the card was already in view.
  // Preloading may stop after the metadata, so do not wait for the video to be ready.
  useEffect(() => { if (source) resume() }, [source])

  const toggle = () => {
    const video = videoRef.current
    if (video.paused) {
      userPausedRef.current = false
      prepareSource()
      resume()
    } else {
      userPausedRef.current = true
      video.pause()
    }
  }
  const action = (playing ? labels.pausePreview : labels.playPreview).replace('{platform}', label)
  const Icon = playing ? Pause : Play

  return <>
    <video ref={videoRef} className={`platform-preview-video${failed ? ' has-error' : ''}`} src={source || undefined} muted loop playsInline preload={source ? 'metadata' : 'none'} aria-label={labels.previewLabel.replace('{platform}', label)} onCanPlay={resume} onPlay={() => {
      if (!inViewRef.current || document.hidden || userPausedRef.current) videoRef.current.pause()
      else setPlaying(true)
    }} onPause={() => setPlaying(false)} onError={() => {
      setPlaying(false)
      if (source === src) setFailed(true)
      else setSource(src)
    }} />
    <button type="button" className="platform-video-control" onClick={toggle} aria-label={action} title={action} disabled={failed}>
      <Icon size={18} fill="currentColor" strokeWidth={1.5} aria-hidden="true" />
    </button>
  </>
}
