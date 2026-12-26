// The page as built, in Playwright's own WebKit, which is Safari's engine: on this Mac's GPU, but not by its Safari.
import { existsSync, readFileSync } from 'node:fs'
import { createServer } from 'node:https'
import { createRequire } from 'node:module'
import { execFileSync } from 'node:child_process'
import { extname, join } from 'node:path'
import { looks } from '../scripts/look.mjs'
const playwright = createRequire(join(process.argv[2], 'x.js'))('playwright')
const [, , , certificate, which = 'webkit'] = process.argv
const { directives, headerOnly } = JSON.parse(readFileSync('csp.json', 'utf8'))
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.jpg': 'image/jpeg' }
const server = createServer({ key: readFileSync(join(certificate, 'key.pem')), cert: readFileSync(join(certificate, 'cert.pem')) }, (request, response) => {
  const path = new URL(request.url, 'http://x').pathname
  const file = join('dist', extname(path) ? path : join(path, 'index.html'))
  if (!existsSync(file)) return response.writeHead(404).end()
  response.writeHead(200, { 'content-type': TYPES[extname(file)] ?? '', 'content-security-policy': [...directives, ...headerOnly].join('; ') }).end(readFileSync(file))
})
await new Promise((up) => server.listen(0, '127.0.0.1', up))
const origin = `https://localhost:${server.address().port}/`
let failed = false
const browser = await playwright[which].launch({ headless: false })
console.log(`${which} ${browser.version()}`)
for (const [name, options, background, seconds] of [
  ['desktop', { viewport: { width: 1280, height: 800 }, reducedMotion: 'no-preference' }, 'hole', 25],
  ['desktop-still', { viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' }, 'hole', 4],
  ['phone', { ...playwright.devices['iPhone 15'], defaultBrowserType: undefined, reducedMotion: 'no-preference' }, 'hole', 25],
  ['no-scripts', { viewport: { width: 1280, height: 800 }, javaScriptEnabled: false }, 'stars', 1],
]) {
  const context = await browser.newContext({ ...options, ignoreHTTPSErrors: true })
  const page = await context.newPage()
  const faults = []
  // (caret: 'initial', or Playwright adds a style of its own to the page for each picture, which the policy refuses.)
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && faults.push(m.text()))
  page.on('pageerror', (e) => faults.push(String(e)))
  await page.goto(origin)
  const began = Date.now()
  const shoot = async () => (await page.screenshot({ caret: 'initial' })).toString('base64')
  if (options.javaScriptEnabled !== false) {
    await page.waitForFunction(() => { const c = document.querySelector('.aurora--webgl .aurora__canvas'); return c && `${c.width}x${c.height}` !== '300x150' }, null, { timeout: 30_000 }).catch(() => faults.push('nothing drawn'))
    console.log(`${name}: draws after ${Date.now() - began} ms, on ${await page.evaluate(() => { const gl = document.createElement('canvas').getContext('webgl2'); return `${gl?.getParameter(gl.RENDERER)}, less motion ${matchMedia('(prefers-reduced-motion: reduce)').matches}` })}`)
    await page.waitForTimeout(seconds * 1000)
    const frames = await page.evaluate(() => new Promise((done) => { let n = 0; const from = performance.now(); const f = () => (performance.now() - from > 3000 ? done((n / 3).toFixed(0)) : (n++, requestAnimationFrame(f))); f() }))
    console.log(`${name}: ${faults.length} complaints before any picture is taken`)
    faults.push(...(await looks({ ask: (what, given = '') => page.evaluate(`(${what})(${given})`), shoot }, background)))
    console.log(`${name}: ${frames} frames a second`)
  }
  if (faults.length) failed = true
  console.log(`${faults.length ? 'FAIL' : 'OK'}: ${name}${faults.map((f) => `\n    ${f}`).join('').slice(0, 1500)}`)
  await page.waitForTimeout(3000)
  const jpeg = (await page.screenshot({ type: 'jpeg', quality: 60, scale: 'css', caret: 'initial' })).toString('base64').match(/.{1,8000}/g)
  for (const [i, part] of jpeg.entries()) console.log(`PICTURE webkit-${name} ${i + 1}/${jpeg.length} ${part}`)
  await context.close()
}
await browser.close()
server.close()
process.exit(failed ? 1 : 0)
