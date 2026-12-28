import { Languages, Moon, Sun, SunMoon } from 'lucide-react'
import { LANGUAGES, useLocale } from '../i18n/LocaleProvider.jsx'

export default function LocaleControls({ className = '' }) {
  const { copy, locale, pendingLocale, setLocale, chosenTheme, stepTheme } = useLocale()
  const [ThemeIcon, themeLabel] = { light: [Sun, copy.ui.lightTheme], dark: [Moon, copy.ui.darkTheme] }[chosenTheme] || [SunMoon, copy.ui.autoTheme]
  return <div className={`locale-controls ${className}`}>
    <label className="language-control"><Languages size={16} aria-hidden="true" /><span className="sr-only">{copy.ui.language}</span><select value={pendingLocale || locale} aria-busy={Boolean(pendingLocale)} onChange={(event) => setLocale(event.target.value)} aria-label={copy.ui.language}>{LANGUAGES.map(language => <option key={language.code} value={language.code} lang={language.code}>{language.label}</option>)}</select></label>
    <button type="button" className="theme-toggle" onClick={stepTheme} aria-label={themeLabel} title={themeLabel}><ThemeIcon size={17} strokeWidth={1.5} /></button>
  </div>
}
