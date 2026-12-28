export const MAIN_SITE_ORIGIN = 'https://vi.icue.vn'
const MAIN_SITE_HOSTS = new Set(['icue.vn', 'www.icue.vn', 'en.icue.vn', 'vn.icue.vn', 'vi.icue.vn'])
const PORTAL_HOSTS = new Set(['hr.icue.vn', 'contract.icue.vn'])

export function normalizeTheme(value) {
  return value === 'light' || value === 'dark' ? value : null
}

/** Light from 6:00 to 18:00 on the visitor's own clock. index.html repeats this before the first paint. */
export function themeByHour(now = new Date()) {
  const hour = now.getHours()
  return hour >= 6 && hour < 18 ? 'light' : 'dark'
}

/** Decorate ICUE navigation without changing anchors, downloads or third-party links. */
export function withNavigationPreferences(href, { locale, theme } = {}) {
  if (!href || href.startsWith('#') || !/^https?:\/\//i.test(href)) return href
  let url
  try { url = new URL(href) } catch { return href }
  const mainSite = MAIN_SITE_HOSTS.has(url.hostname)
  if (!mainSite && !PORTAL_HOSTS.has(url.hostname)) return href
  if (mainSite) {
    url.protocol = 'https:'
    url.host = new URL(MAIN_SITE_ORIGIN).host
    if (locale) url.searchParams.set('lang', locale)
  }
  if (normalizeTheme(theme) && !/\.(?:pdf|zip|docx?|xlsx?|png|jpe?g|webp|mp4)$/i.test(url.pathname)) url.searchParams.set('theme', theme)
  return url.href
}
