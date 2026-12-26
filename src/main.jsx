import React from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import { detectLocale } from './i18n/LocaleProvider.jsx'
import { loadLocaleData } from './i18n/localeData.js'
import { loadLocaleFonts } from './i18n/localeFonts.js'
import './styles.css'
import './theme.css'

// A deploy replaces the hashed files, so a tab opened before it can no longer load
// the sections it deferred. Reload, but only once a newer build is really live:
// an offline reader keeps the page and its retry button.
window.addEventListener('vite:preloadError', async () => {
  const script = document.querySelector('script[type="module"][src]')?.getAttribute('src')
  const html = await fetch(window.location.pathname, { cache: 'no-store' }).then(response => response.ok ? response.text() : '').catch(() => '')
  if (script && html && !html.includes(script)) window.location.reload()
})

const root = createRoot(document.getElementById('root'))
const locale = detectLocale()
const render = initialData => root.render(<React.StrictMode><App initialLocale={locale} initialData={initialData} /></React.StrictMode>)
Promise.all([loadLocaleData(locale), loadLocaleFonts(locale)]).then(([data]) => render(data)).catch(() => render())
