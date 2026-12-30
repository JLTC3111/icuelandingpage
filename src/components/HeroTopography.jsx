import { useSyncExternalStore } from 'react'
import { useLocale } from '../i18n/LocaleProvider.jsx'
import Topography from './Topography.jsx'
import './HeroTopography.css'

// Dark ink on the light theme, glowing lines on the dark one. The glow hardly
// shows in ink and draws the land a second time, so the light theme skips it.
const LOOKS = {
  light: { color: '#2f6b4f', brightness: 1.8, glow: 0, lightMode: true },
  dark: { color: '#5fd0ae', brightness: 1.3 },
}

const watch = (query) => {
  const media = window.matchMedia(query)
  const subscribe = (notify) => {
    media.addEventListener('change', notify)
    return () => media.removeEventListener('change', notify)
  }
  return [subscribe, () => media.matches]
}
const reducedMotion = watch('(prefers-reduced-motion: reduce)')
const phone = watch('(max-width: 640px)')
const denseScreen = watch('(min-resolution: 1.5dppx)')

export default function HeroTopography() {
  const { theme } = useLocale()
  const still = useSyncExternalStore(...reducedMotion)
  // The panel is half as tall on a phone, where 22 lines run into each other.
  const lineCount = useSyncExternalStore(...phone) ? 16 : 22
  // Finer than 1.5 looks the same and takes the GPU 30 to 60% longer. Topography
  // draws at exactly the density it is given, so other screens keep their own.
  const dpr = useSyncExternalStore(...denseScreen) ? 1.5 : undefined
  // Topography checks for reduced motion once, when it mounts, and then only stops
  // its own drift. The key applies a later change; the pointer has to rest as well.
  return <Topography key={still} className="hero-topography" mouseInteraction={!still} lineCount={lineCount} dpr={dpr} {...LOOKS[theme]} />
}
