// Bugs that were fixed once, and downloads that should not come back.
// Every check opens its own pages, so they run side by side.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { preview } from 'vite'

const desktop = { viewport: { width: 1440, height: 900 } }
const phone = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }
const server = await preview({ preview: { host: '127.0.0.1', port: 5193, strictPort: true } })
const origin = server.resolvedUrls.local[0]
const pageErrors = []
let browser

async function open(options, { query = '?lang=vi&theme=light', prepare } = {}) {
  const context = await browser.newContext(options)
  const page = await context.newPage()
  page.setDefaultTimeout(10_000)
  const requests = []
  page.on('request', request => requests.push(new URL(request.url()).pathname))
  page.on('pageerror', error => pageErrors.push(error.message))
  await prepare?.(page)
  await page.goto(`${origin}${query}`, { waitUntil: 'load' })
  await page.locator('#hero-title').waitFor()
  await page.waitForTimeout(400)
  return { context, page, requests }
}

const scrollTo = (page, top) => page.evaluate(top => window.scrollTo({ top, behavior: 'instant' }), top)

async function readPage(page) {
  for (let top = 0; top < await page.evaluate(() => document.documentElement.scrollHeight); top += 450) {
    await scrollTo(page, top)
    await page.waitForTimeout(90)
  }
}

// Twelve steps of (dx, dy) across the hero's landscape.
async function swipe(context, page, dx, dy) {
  const box = await page.locator('.hero-topography').boundingBox()
  const touch = await context.newCDPSession(page)
  const x = box.x + box.width * .22
  const y = box.y + box.height * .55
  const send = (type, ...touchPoints) => touch.send('Input.dispatchTouchEvent', { type, touchPoints })
  await send('touchStart', { x, y })
  for (let step = 1; step <= 12; step++) {
    await send('touchMove', { x: x + step * dx, y: y + step * dy })
    await page.waitForTimeout(16)
  }
  await send('touchEnd')
  await page.waitForTimeout(400)
}

const checks = {
  async 'swiping past the hero scrolls the page'() {
    for (const [dx, dy] of [[0, -25], [-6, -22]]) {
      const { context, page } = await open(phone)
      await swipe(context, page, dx, dy)
      assert(await page.evaluate(() => window.scrollY) > 100, 'The page scrolls')
      await context.close()
    }
  },

  async 'the hero landscape draws only in view, and holds still for reduced motion'() {
    const { context, page } = await open(desktop, { prepare: page => page.addInitScript(() => {
      window.__draws = 0
      const draw = WebGL2RenderingContext.prototype.drawArraysInstanced
      WebGL2RenderingContext.prototype.drawArraysInstanced = function (...args) { window.__draws++; return draw.apply(this, args) }
    }) })
    const draws = () => page.evaluate(async () => { window.__draws = 0; await new Promise(done => setTimeout(done, 400)); return window.__draws })
    for (const [top, moving] of [[0, true], [3000, false], [0, true]]) {
      await scrollTo(page, top)
      await page.waitForTimeout(250)
      assert.equal(await draws() > 0, moving, `Scrolled to ${top}`)
    }

    // The visitor changes the setting while the page is open, then points at the land.
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.waitForTimeout(1500)
    assert.equal(await draws(), 0)
    const hero = page.locator('.hero-topography')
    const picture = await hero.screenshot()
    await hero.hover({ position: { x: 330, y: 330 } })
    await page.waitForTimeout(700)
    assert(picture.equals(await hero.screenshot()), 'The pointer moves nothing')
    await context.close()
  },

  async 'the rail counter follows the reader both ways and reaches the footer'() {
    const { context, page } = await open(desktop)
    const counter = page.locator('.rail-section')
    const services = await page.evaluate(() => document.querySelector('#services').getBoundingClientRect().top + window.scrollY)
    const seen = []
    for (const top of [services - 450, services - 270, services - 450]) {
      await scrollTo(page, top)
      await page.waitForTimeout(250)
      seen.push(await counter.textContent())
    }
    assert.deepEqual(seen, ['01', '02', '01'])
    await readPage(page)
    await scrollTo(page, 1e6)
    await page.waitForTimeout(400)
    assert.equal(await counter.textContent(), '09')
    await context.close()
  },

  async 'the theme follows the local time until somebody picks one'() {
    // One moment, two places: 17:59 in Hanoi and 11:59 in Berlin. A device set to dark makes no difference.
    const oneMinuteToSix = { query: '', prepare: page => page.clock.install({ time: new Date('2026-12-28T10:59:00Z') }) }
    const theme = page => page.locator('html').getAttribute('data-theme')
    const saved = page => page.evaluate(() => localStorage.getItem('icue-landing-theme'))
    const [{ context, page }, berlin] = await Promise.all(['Asia/Ho_Chi_Minh', 'Europe/Berlin']
      .map(timezoneId => open({ ...desktop, timezoneId, colorScheme: 'dark' }, oneMinuteToSix)))
    assert.equal(await theme(page), 'light')
    for (const tab of [page, berlin.page]) await tab.clock.fastForward('02:00')
    assert.equal(await theme(page), 'dark', 'An open page switches at 18:00')
    assert.equal(await theme(berlin.page), 'light', 'It is noon in Berlin')
    assert.equal(await saved(page), null, 'A visit alone does not save a theme')

    // Whoever made a link with a theme in it picked that theme, not the visitor.
    const visit = async query => { await berlin.page.goto(`${origin}${query}`); await berlin.page.locator('#hero-title').waitFor() }
    await visit('?theme=dark')
    assert.equal(await theme(berlin.page), 'dark')
    await visit('')
    assert.equal(await theme(berlin.page), 'light', 'A theme from a link does not switch automatic off')

    const button = page.locator('.header-controls .theme-toggle')
    const steps = []
    for (let step = 0; step < 3; step++) {
      await button.click()
      steps.push([await theme(page), await saved(page)])
    }
    assert.deepEqual(steps, [['light', 'light'], ['dark', 'dark'], ['dark', null]], 'Light, dark, then automatic again')
    await page.clock.fastForward('12:00:00')
    assert.equal(await theme(page), 'light', 'Automatic again also means the next morning')

    await button.click()
    await page.reload()
    await page.locator('#hero-title').waitFor()
    assert.equal(await theme(page), 'dark', 'A picked theme is kept')
    await Promise.all([context.close(), berlin.context.close()])
  },

  async 'a tab left open across a deploy reloads itself once'() {
    const { context, page } = await open(desktop)
    let loads = 0
    page.on('load', () => loads++)
    await page.route(/\/assets\/ValueGallery-[^/]+\.js$/, route => loads ? route.continue() : route.fulfill({ status: 404 }))
    await page.route(url => url.pathname === '/', async route => {
      if (route.request().resourceType() === 'document') return route.continue()
      const response = await route.fetch()
      return route.fulfill({ response, body: (await response.text()).replace(/index-[\w-]+\.js/, 'index-newer.js') })
    })
    const reloaded = page.waitForEvent('load')
    await page.locator('#approach').scrollIntoViewIfNeeded()
    await reloaded
    await page.locator('#approach').scrollIntoViewIfNeeded()
    await page.locator('.ag-panel').first().waitFor()
    assert.equal(loads, 1)
    await context.close()
  },

  async 'a failed section offers a retry instead of reloading in a loop'() {
    const { context, page } = await open(desktop)
    let loads = 0
    page.on('load', () => loads++)
    await page.route(/\/assets\/ValueGallery-[^/]+\.js$/, route => route.fulfill({ status: 404 }))
    await page.locator('#approach').scrollIntoViewIfNeeded()
    await page.locator('.deferred-error button').waitFor()
    await page.waitForTimeout(1200)
    assert.equal(loads, 0)
    await context.close()
  },

  async 'opening a dialog moves nothing behind it'() {
    const { context, page } = await open(desktop)
    await page.addStyleTag({ content: 'html::-webkit-scrollbar{width:16px}' })
    await page.locator('#people').scrollIntoViewIfNeeded()
    await page.waitForTimeout(500)
    const measure = () => page.evaluate(() => [...document.querySelectorAll('#root *')]
      .filter(element => !element.closest('dialog, svg, canvas') && element.getClientRects().length)
      .map(element => { const { left, width } = element.getBoundingClientRect(); return [element.className || element.tagName, Math.round(left), Math.round(width)].join(' ') }))
    const before = await measure()
    assert.equal(await page.evaluate(() => window.innerWidth - document.documentElement.clientWidth), 16, 'The scrollbar takes up space')
    await page.locator('.person-card').first().press('Enter')
    await page.locator('.person-dialog[open]').waitFor()
    await page.waitForTimeout(500)
    const after = await measure()
    assert.deepEqual(after.filter((entry, index) => entry !== before[index]).slice(0, 8), [])
    await context.close()
  },

  async 'portraits are in color without a hover'() {
    const { context, page } = await open(phone)
    await page.locator('#people').scrollIntoViewIfNeeded()
    const filters = await page.locator('.person-photo img').evaluateAll(images => images.map(image => getComputedStyle(image).filter))
    assert.deepEqual([...new Set(filters)], ['none'])
    await context.close()
  },

  async 'the menu text is readable in both themes'() {
    for (const theme of ['light', 'dark']) {
      const { context, page } = await open(desktop, { query: `?lang=vi&theme=${theme}` })
      await page.locator('.menu-button').click()
      await page.locator('.staggered-menu-dialog[open]').waitFor()
      const weak = await page.locator('.staggered-menu-panel').evaluate(panel => {
        const luminance = color => color.match(/[\d.]+/g).slice(0, 3).map(part => part / 255)
          .map(part => part <= .04045 ? part / 12.92 : ((part + .055) / 1.055) ** 2.4)
          .reduce((sum, part, index) => sum + part * [.2126, .7152, .0722][index], 0)
        const background = luminance(getComputedStyle(panel).backgroundColor)
        return [...panel.querySelectorAll('*')]
          .filter(element => element.getClientRects().length && [...element.childNodes].some(node => node.nodeType === Node.TEXT_NODE && node.data.trim()))
          .map(element => {
            const text = luminance(getComputedStyle(element).color)
            return { name: element.className || element.tagName, contrast: (Math.max(text, background) + .05) / (Math.min(text, background) + .05) }
          })
          .filter(({ contrast }) => contrast < 4.5)
      })
      assert.deepEqual(weak, [], theme)
      await context.close()
    }
  },

  async 'reduced motion and data saving keep videos off until play is pressed'() {
    const saveData = page => page.addInitScript(() => Object.defineProperty(Object.getPrototypeOf(navigator.connection), 'saveData', { get: () => true }))
    for (const [options, prepare] of [[{ ...desktop, reducedMotion: 'reduce' }], [desktop, saveData]]) {
      const { context, page, requests } = await open(options, { prepare })
      await page.locator('.platform-grid').scrollIntoViewIfNeeded()
      await page.waitForTimeout(1200)
      assert.deepEqual(requests.filter(url => url.endsWith('.mp4')), [])
      // Hovering widens the card, which moves its button.
      await page.locator('.platform-card').first().hover()
      await page.locator('.platform-video-control').first().click()
      await page.waitForFunction(() => document.querySelector('video').currentTime > 0)
      assert.equal(new Set(requests.filter(url => url.endsWith('.mp4'))).size, 1, 'Only the chosen video downloads')
      await context.close()
    }
  },

  async 'a card plays the H.264 copy when the AV1 copy cannot be used'() {
    const broken = page => page.route('**/*.av1.preview.mp4', route => route.fulfill({ status: 404 }))
    const unsupported = page => page.addInitScript(() => { HTMLMediaElement.prototype.canPlayType = () => '' })
    for (const prepare of [broken, unsupported]) {
      const { context, page } = await open(desktop, { prepare })
      await page.locator('.platform-grid').scrollIntoViewIfNeeded()
      await page.waitForFunction(() => { const video = document.querySelector('video'); return !video.paused && video.currentTime > 0 })
      assert.match(await page.locator('video').first().evaluate(video => video.currentSrc), /icue-vn\.preview\.mp4$/)
      await context.close()
    }
  },

  async 'photos arrive once, as AVIF, and a service photo waits for its panel'() {
    const { context, page, requests } = await open(desktop)
    await readPage(page)
    await page.waitForTimeout(1500)
    const photos = [...new Set(requests.filter(url => url.startsWith('/media/')))]
    const twice = photos.filter(url => url.endsWith('.avif') && photos.some(other => other !== url && other.replace(/\.\w+$/, '') === url.replace(/\.\w+$/, '')))
    assert.deepEqual(twice, [], 'No photo downloads in two formats')
    assert(photos.filter(url => url.endsWith('.avif')).length > 10)
    assert.deepEqual(photos.filter(url => url.includes('/service-')), ['/media/service-1-840.avif'])
    await page.locator('.service-trigger').nth(1).click()
    await page.waitForFunction(() => { const image = document.querySelector('#service-panel-1 img'); return image?.complete && image.naturalWidth > 0 })
    assert(requests.includes('/media/service-2-840.avif'))
    await context.close()
  },

  async 'the photo viewer fetches the photos on either side'() {
    const { context, page, requests } = await open(desktop)
    await page.locator('#approach').scrollIntoViewIfNeeded()
    await page.locator('.ag-panel').first().focus()
    await page.waitForTimeout(1500)
    const before = requests.length
    await page.keyboard.press('Enter')
    await page.locator('.ag-lightbox[open] img').waitFor()
    await page.waitForTimeout(1500)
    const fetched = new Set(requests.slice(before).filter(url => url.startsWith('/media/')))
    assert.equal(fetched.size, 3, `The open photo and its two neighbours: ${[...fetched]}`)
    await context.close()
  },

  async 'only Japanese and Korean load the CJK font rules, and nothing loads twice'() {
    for (const [query, expected] of [['?lang=de', []], ['?lang=ja', ['cjk-ja']], ['?lang=ko', ['cjk-ko']]]) {
      const { context, requests } = await open(desktop, { query })
      const assets = requests.filter(url => url.startsWith('/assets/'))
      assert.deepEqual(assets.flatMap(url => url.match(/cjk-\w+/)?.[0] || []), expected)
      assert.equal(new Set(assets).size, assets.length, `Duplicate request: ${assets}`)
      await context.close()
    }
  },
}

const failures = []
try {
  browser = await chromium.launch({ headless: true, ignoreDefaultArgs: ['--hide-scrollbars'],
    ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: process.env.PLAYWRIGHT_CHANNEL || 'chrome' }),
  })
  const queue = Object.entries(checks)
  await Promise.all(Array.from({ length: 4 }, async () => {
    for (let next = queue.shift(); next; next = queue.shift()) {
      const [name, check] = next
      await check().then(() => console.log(`✔ ${name}`), error => { failures.push(name); console.error(`✖ ${name}\n${error.message}`) })
    }
  }))
  if (pageErrors.length) { failures.push('page errors'); console.error(`✖ the page threw errors\n${[...new Set(pageErrors)].join('\n')}`) }
} finally {
  await browser?.close()
  await new Promise(resolve => server.httpServer.close(resolve))
}
if (failures.length) process.exitCode = 1
else console.log(`Passed ${Object.keys(checks).length} regression checks.`)
