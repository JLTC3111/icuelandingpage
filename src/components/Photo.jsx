import { avifOf } from '../lib/photos.js'

export default function Photo({ src, ...props }) {
  const avif = avifOf(src)
  return <picture>{avif && <source srcSet={avif} type="image/avif" />}<img src={src} {...props} /></picture>
}
