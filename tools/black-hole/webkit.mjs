/**
 * The page as built, in Safari's engine on a Mac, but not in its Safari: in the
 * WebKit that Playwright builds. Since December 2026 the Safari on GitHub's Macs,
 * on most days, draws nothing of any page, not a word on a plain one
 * (github.com/actions/runner-images/issues/15474), and nothing can be told from
 * it. This has the same engine, on the same Mac's GPU, and does draw there.
 *
 *   node tools/black-hole/webkit.mjs PLAYWRIGHT CERTIFICATE [dist]
 *
 * PLAYWRIGHT is a folder that has the package installed, with its WebKit: on a
 * machine thrown away afterwards, so that it is no dependency of the site's.
 * CERTIFICATE is what certificate.sh makes, for WebKit takes every address the page
 * has to https.
 *
 * It fails unless the words and links can be seen and pressed, over the hole, or
 * what should be there without it, and nothing is refused or reaches the console.
 * Its pictures go to the log as systems.mjs's do.
 */
/* oxlint-disable no-await-in-loop -- a page at a time, on purpose */
import { existsSync, readFileSync } from 'node:fs'
import { createServer } from 'node:https'
import { createRequire } from 'node:module'
import { extname, join, resolve } from 'node:path'
import { looks } from '../../scripts/look.mjs'

const [, , PLAYWRIGHT, CERTIFICATE, DIST = 'dist'] = process.argv
const playwright = createRequire(join(resolve(PLAYWRIGHT), 'x.js'))('playwright')
const { directives, headerOnly } = JSON.parse(readFileSync('csp.json', 'utf8'))
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.jpg': 'image/jpeg' }

const server = createServer({ key: readFileSync(join(CERTIFICATE, 'key.pem')), cert: readFileSync(join(CERTIFICATE, 'cert.pem')) }, (request, response) => {
  const path = new URL(request.url, 'http://x').pathname
  const file = join(DIST, extname(path) ? path : join(path, 'index.html'))
  if (!existsSync(file)) return response.writeHead(404).end()
  response.writeHead(200, { 'content-type': TYPES[extname(file)] ?? '', 'content-security-policy': [...directives, ...headerOnly].join('; ') }).end(readFileSync(file))
})
await new Promise((up) => server.listen(0, '127.0.0.1', up))
const origin = `https://localhost:${server.address().port}/`

/** Whether the renderer has the background, and has given its canvas a size. */
const drawing = () => {
  const canvas = document.querySelector('.aurora--webgl .aurora__canvas')
  return Boolean(canvas) && `${canvas.width}x${canvas.height}` !== '300x150'
}
/** Run before the page's own script, for one that is to do without WebGL. */
const refuse = () => {
  const { getContext } = HTMLCanvasElement.prototype
  HTMLCanvasElement.prototype.getContext = function (kind, ...more) {
    return kind.includes('webgl') ? null : getContext.call(this, kind, ...more)
  }
}
/** Takes the GPU away. */
const lose = () => {
  document.addEventListener('webglcontextlost', () => (window.lost = true), true)
  document.querySelector('.aurora__canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()
}
const frames = () =>
  new Promise((done) => {
    let n = 0
    const from = performance.now()
    const next = () => (performance.now() - from > 3000 ? done(Math.round(n / 3)) : (n++, requestAnimationFrame(next)))
    next()
  })

const DESKTOP = { viewport: { width: 1280, height: 800 } }
const { defaultBrowserType: _, ...PHONE } = playwright.devices['iPhone 15']
const MOVING = { reducedMotion: 'no-preference' }

let failed = false
const browser = await playwright.webkit.launch({ headless: false })
console.log(`WebKit ${browser.version()}, ${process.platform} ${process.arch}`)
// (Seconds before it is looked at. A GPU lost sooner than ten after the first frame the hole takes for its own doing, and stays away.)
/** @type {[string, object, 'hole' | 'aurora' | 'stars', number, (() => void)?][]} */
const visits = [
  ['desktop', { ...DESKTOP, ...MOVING }, 'hole', 25],
  ['desktop, less motion asked for', { ...DESKTOP, reducedMotion: 'reduce' }, 'hole', 12],
  ['phone', { ...PHONE, ...MOVING }, 'hole', 25],
  ['phone, without WebGL', { ...PHONE, ...MOVING }, 'aurora', 3, refuse],
  ['desktop, without scripts', { ...DESKTOP, javaScriptEnabled: false }, 'stars', 3],
]
for (const [name, options, background, seconds, before] of visits) {
  const context = await browser.newContext({ ...options, ignoreHTTPSErrors: true })
  const page = await context.newPage()
  const faults = []
  if (before) await page.addInitScript(before)
  // (For each picture Playwright adds a style of its own to the page, which the policy refuses, as it should. Before one, nothing may be.)
  let pictured = false
  page.on('console', (m) => {
    if (['error', 'warning'].includes(m.type()) && !(pictured && /apply a stylesheet/.test(m.text()))) faults.push(m.text())
  })
  page.on('pageerror', (error) => faults.push(String(error)))
  const shoot = async (type = 'png') => {
    pictured = true
    return (await page.screenshot(type === 'png' ? {} : { type, quality: 60, scale: 'css' })).toString('base64')
  }
  const seen = { ask: (what, given = '') => page.evaluate(`(${what})(${given})`), shoot }
  let found = ''
  try {
    const began = Date.now()
    await page.goto(origin)
    if (background === 'hole') {
      await page.waitForFunction(drawing, null, { timeout: 30_000 })
      found = `draws after ${Date.now() - began} ms, `
    }
    await page.waitForTimeout(seconds * 1000)
    if (background === 'hole') found += `${await page.evaluate(frames)} frames a second, `
    // (Without scripts the page can't be asked where its words are: Claude looks at the picture.)
    if (options.javaScriptEnabled !== false) faults.push(...(await looks(seen, background)))
    const jpeg = (await shoot('jpeg')).match(/.{1,8000}/g)
    for (const [i, part] of jpeg.entries()) console.log(`PICTURE webkit-${name.replaceAll(/\W+/g, '-')} ${i + 1}/${jpeg.length} ${part}`)
    if (background === 'hole') {
      await page.evaluate(lose)
      await page.waitForFunction(() => window.lost === true, null, { timeout: 10_000 })
      await page.waitForFunction(drawing, null, { timeout: 30_000 })
      await page.waitForTimeout(1000)
      if (await page.evaluate(drawing)) found += 'its GPU lost, draws again, '
      else faults.push('its GPU lost, it draws no more')
      // (Come back, it is far off again, and hardly lighter than its stars.)
      faults.push(...(await looks(seen, 'stars')).map((fault) => `its GPU lost, ${fault}`))
    }
  } catch (error) {
    faults.push(error.message.split('\n')[0])
  }
  if (faults.length) failed = true
  console.log(`${faults.length ? 'FAIL' : 'OK'}: ${name}: ${found}${faults.length ? `\n    ${faults.join('\n    ').slice(0, 1600)}` : 'its words and links over it'}`)
  await context.close()
}
await browser.close()
server.close()
process.exit(failed ? 1 : 0)
