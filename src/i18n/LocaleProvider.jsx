import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { getLocaleData, loadLocaleData } from './localeData.js'
import { loadLocaleFonts } from './localeFonts.js'
import { MAIN_SITE_ORIGIN, normalizeTheme, themeByHour, withNavigationPreferences } from '../lib/navigationPreferences.js'

export const LANGUAGES = [
  { code: 'vi', label: 'Tiếng Việt' }, { code: 'en', label: 'English' },
  { code: 'de', label: 'Deutsch' }, { code: 'fr', label: 'Français' },
  { code: 'ko', label: '한국어' }, { code: 'ja', label: '日本語' },
]
export const LANGUAGE_KEY = 'icue_news_lang'
export const THEME_KEY = 'icue-landing-theme'
export { MAIN_SITE_ORIGIN } from '../lib/navigationPreferences.js'
const LocaleContext = createContext(null)
const aliases = { vn: 'vi', gb: 'en', uk: 'en', kr: 'ko', jp: 'ja' }

export function normalizeLocale(value) {
  const base = String(value || '').trim().toLowerCase().replaceAll('_', '-').split('-')[0]
  const code = aliases[base] || base
  return LANGUAGES.some((l) => l.code === code) ? code : null
}

function readStorage(key) {
  try { return window.localStorage.getItem(key) } catch { return null }
}

function saveChosenTheme(theme) {
  try {
    if (theme) window.localStorage.setItem(THEME_KEY, theme)
    else window.localStorage.removeItem(THEME_KEY)
  } catch { /* Storage is optional. */ }
}

export function detectLocale() {
  if (typeof window === 'undefined') return 'vi'
  const params = new URLSearchParams(window.location.search)
  return normalizeLocale(params.get('lang') || params.get('site')) || normalizeLocale(readStorage(LANGUAGE_KEY)) || 'vi'
}

// Null when nobody has picked a theme: the page then follows the clock. A theme in the
// address counts for this visit only: whoever made the link picked it, not the visitor.
function detectChosenTheme() {
  if (typeof window === 'undefined') return null
  return normalizeTheme(new URLSearchParams(window.location.search).get('theme')) || normalizeTheme(readStorage(THEME_KEY))
}

export function LocaleProvider({ children, initialLocale, initialTheme, initialData }) {
  const [selection, updateSelection] = useState(() => {
    const locale = normalizeLocale(initialLocale) || detectLocale()
    return { locale, data: initialData || getLocaleData(locale) }
  })
  const { locale, data } = selection
  const [pendingLocale, setPendingLocale] = useState(null)
  const [loadFailed, setLoadFailed] = useState(null)
  const requestRef = useRef(0)
  const [chosenTheme, setChosenTheme] = useState(() => normalizeTheme(initialTheme) || detectChosenTheme())
  const [clockTheme, setClockTheme] = useState(() => themeByHour())
  const theme = chosenTheme || clockTheme
  const copy = data?.copy

  const selectLocale = useCallback((next, reflectUrl = true) => {
    const request = ++requestRef.current
    setPendingLocale(next)
    setLoadFailed(null)
    return Promise.all([loadLocaleData(next), loadLocaleFonts(next)]).then(([nextData]) => {
      if (request !== requestRef.current) return false
      updateSelection({ locale: next, data: nextData })
      setPendingLocale(null)
      if (reflectUrl) {
        const url = new URL(window.location.href)
        url.searchParams.delete('site')
        url.searchParams.set('lang', next)
        window.history.replaceState(window.history.state, '', url)
      }
      return true
    }).catch(() => {
      if (request === requestRef.current) { setPendingLocale(null); setLoadFailed(next) }
      return false
    })
  }, [])

  useEffect(() => {
    if (!data) selectLocale(locale, false)
  }, [data, locale, selectLocale])

  useEffect(() => {
    if (!copy) return
    document.documentElement.lang = locale
    document.title = copy.metaTitle
    document.querySelector('meta[name="description"]')?.setAttribute('content', copy.metaDescription)
    try { window.localStorage.setItem(LANGUAGE_KEY, locale) } catch { /* Storage is optional. */ }
  }, [locale, copy])

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    document.documentElement.style.colorScheme = theme
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#0c0f14' : '#f7f7f2')
  }, [theme])

  useEffect(() => {
    // A sleeping computer or a background tab can miss a minute, so returning checks at once.
    const readClock = () => setClockTheme(themeByHour())
    const timer = window.setInterval(readClock, 60_000)
    document.addEventListener('visibilitychange', readClock)
    return () => { window.clearInterval(timer); document.removeEventListener('visibilitychange', readClock) }
  }, [])

  useEffect(() => {
    const restore = () => { selectLocale(detectLocale(), false); setChosenTheme(detectChosenTheme()) }
    const syncStorage = (event) => {
      if (event.key === THEME_KEY) setChosenTheme(normalizeTheme(event.newValue))
    }
    window.addEventListener('popstate', restore)
    window.addEventListener('storage', syncStorage)
    return () => { window.removeEventListener('popstate', restore); window.removeEventListener('storage', syncStorage) }
  }, [selectLocale])

  const setLocale = (value) => {
    const next = normalizeLocale(value)
    if (!next) return
    selectLocale(next)
  }
  const navigationHref = (href) => withNavigationPreferences(href, { locale, theme })
  const site = (path) => navigationHref(new URL(path, MAIN_SITE_ORIGIN).href)
  // From automatic: the other theme first, so every first click shows, then this one, then automatic again.
  const stepTheme = () => {
    const next = chosenTheme === clockTheme ? null : theme === 'dark' ? 'light' : 'dark'
    setChosenTheme(next)
    saveChosenTheme(next)
    const url = new URL(window.location.href)
    if (url.searchParams.has('theme')) {
      if (next) url.searchParams.set('theme', next)
      else url.searchParams.delete('theme')
      window.history.replaceState(window.history.state, '', url)
    }
  }

  if (!data) return <div className="startup-status" role="status">ICUE{loadFailed && <button type="button" onClick={() => selectLocale(locale, false)} aria-label="Retry">↻</button>}</div>
  return <LocaleContext.Provider value={{ locale, pendingLocale, setLocale, theme, chosenTheme, stepTheme, copy, content: data.content, contact: data.contact, founder: data.founder, leadership: data.leadership, leadershipSources: data.leadershipSources, site, navigationHref }}>{children}{loadFailed && <button className="locale-retry" type="button" onClick={() => selectLocale(loadFailed)} aria-label={copy.ui.retry}>↻</button>}</LocaleContext.Provider>
}

export function useLocale() {
  return useContext(LocaleContext)
}
