// The Japanese and Korean font rules are larger than the rest of the styles, so
// only those languages load them. Text falls back to system fonts on failure.
const faces = {
  ja: () => import('../cjk-ja.css'),
  ko: () => import('../cjk-ko.css'),
}

export function loadLocaleFonts(locale) {
  return faces[locale] ? faces[locale]().catch(() => {}) : Promise.resolve()
}
