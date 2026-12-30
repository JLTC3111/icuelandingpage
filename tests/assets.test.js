import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import { avifOf } from '../src/lib/photos.js'
import { FILE_SERVER } from '../src/lib/fileServer.js'

const root = new URL('../', import.meta.url)
const list = async (directory) => (await readdir(new URL(directory, root), { recursive: true })).map((name) => `/${directory}${name}`.replace('/public/', '/'))
const files = new Set([...await list('public/media/'), ...await list('public/fonts/'), ...await list('public/videos/')])
const missing = (urls) => [...new Set(urls)].filter((url) => !files.has(url)).sort()

test('every photo and font the page names exists', async () => {
  const sources = (await list('src/')).filter((name) => /\.(jsx?|css|json)$/.test(name))
  const text = await Promise.all(['/index.html', ...sources].map((name) => readFile(new URL(`.${name}`, root), 'utf8')))
  assert.deepEqual(missing(text.join('\n').match(/\/(?:media|fonts)\/[\w./-]+\.\w+/g)), [])
})

test('every photo shown on the page has its smaller AVIF copy (npm run assets:optimize)', async () => {
  const { locales } = JSON.parse(await readFile(new URL('src/data/siteContent.json', root), 'utf8'))
  const app = await readFile(new URL('src/App.jsx', root), 'utf8')
  const photos = [...app.match(/\/media\/[\w./-]+\.webp/g), ...Object.values(locales).flatMap((locale) => [
    ...locale.services.map((service) => service.img), ...locale.projects.map((project) => project.image),
    ...locale.people.map((person) => person.photo), ...locale.valuesGallery.groups.flat().map((photo) => photo.image),
  ])]
  assert.deepEqual(missing(photos.map(avifOf).filter(Boolean)), [])
})

test('every card video has both an AV1 and an H.264 copy (npm run videos:optimize)', () => {
  const recordings = [...files].filter((name) => /\.mp4$/.test(name) && !name.endsWith('.preview.mp4'))
  assert(recordings.length >= 6)
  assert.deepEqual(missing(recordings.flatMap((name) => ['.preview.mp4', '.av1.preview.mp4'].map((extension) => name.replace(/\.mp4$/, extension)))), [])
})

test('every card video is asked for at an address the file server has', async () => {
  const [app, redirects] = await Promise.all(['src/App.jsx', 'public/_redirects'].map((name) => readFile(new URL(name, root), 'utf8')))
  const folder = app.match(/<PlatformVideo [^>]*src=\{`\$\{FILE_SERVER\}(\/[\w/]+\/)\$\{videoLocale\}\/\$\{videoFiles\[i\]\}`\}/)?.[1]
  const lists = app.match(/const videoFiles = videoLocale === 'vi' \? \[([^\]]+)\] : \[([^\]]+)\]/)
  const addresses = ['vi', 'en'].flatMap((locale, i) => lists[i + 1].match(/[\w-]+\.preview\.mp4/g).map((file) => `${FILE_SERVER}${folder}${locale}/${file}`))
  assert.equal(addresses.length, 6)
  for (const address of addresses.flatMap((h264) => [h264, h264.replace('.preview.', '.av1.preview.')])) assert(redirects.includes(` ${address} `), address)
})
