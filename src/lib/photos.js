// Every WebP photo shown on the page has a smaller AVIF beside it, written by
// scripts/optimize-assets.py. `npm test` reports any that is missing.
export const avifOf = (src) => src.endsWith('.webp') ? src.replace(/\.webp$/, '.avif') : undefined
