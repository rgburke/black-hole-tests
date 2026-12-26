/**
 * The black hole in the browsers people have, on the systems they have them on:
 * GitHub's Macs, their iPhone and iPad simulators, and its Windows machines
 * (in the public repository black-hole-tests), or any other with their drivers. In
 * each it opens the page
 *
 * - as it is built, under the policy CloudFront sends, which should show the
 *   hole, or its still to whoever asks for less motion, or the aurora's layers
 *   where there is no GPU;
 * - watched, twice, with the hole drawn whether or not it would be: how soon it
 *   draws, how fast, how long its longest piece of work keeps the GPU, whether
 *   anything goes wrong, and whether it comes back from a lost context;
 * - without WebGL 2, with a shader that won't compile, and without scripts;
 * - and in use: made narrow or turned, left and come back to, dragged, and a
 *   link followed and *Back* pressed.
 *
 * It exits 1 if anything goes wrong in any of them, or if the words and links
 * aren't there to be seen and pressed (scripts/look.mjs). How fast it is it only
 * reports, for a machine shared with others is too uneven to be held to a speed.
 *
 *   node tools/black-hole/systems.mjs --browsers "chrome,edge,firefox,safari,ios 26.5 iPhone 17"
 *
 * "plain firefox" is only the first of those visits, and --only built,drawn,hobbled,used
 * only those named. --again 6 makes that many more, of a quarter of a minute, for
 * what goes wrong only now and then. --only aged is for a phone, and is asked for
 * by name: the page with its hole and the page without its script, each on the
 * phone as new and at the same ages, to tell the phone's own faults from the
 * hole's, in the order that --order gives them, as a phone is busiest when new.
 * Safari takes every address the page has to https, the machine's own too, so to
 * see the page as it is built it needs --certificate, a folder with one that it
 * trusts, for localhost: cert.pem, key.pem and the ca.pem that vouches for them.
 * --also names a site to open as it is, besides: https://richard-burke.com.
 *
 * No package: it speaks WebDriver to each browser's own driver, and a watched
 * page has a script put in before its own, which tells the server what it sees by
 * asking for a picture, as the CSP allows. Pictures go to the log as text, a line
 * to each piece.
 */
/* oxlint-disable no-await-in-loop -- a page at a time, and a poll at a time, on purpose */
import { execFile, execFileSync, spawn } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { createServer, request } from 'node:http'
import { createServer as createSafeServer } from 'node:https'
import { homedir, tmpdir } from 'node:os'
import { extname, join } from 'node:path'
import { createInterface } from 'node:readline'
import { lessSky, looks, pixels } from '../../scripts/look.mjs'

const given = { browsers: 'chrome', seconds: '30', size: '1600x900', scale: '', dist: 'dist', certificate: '', also: '', only: '', again: '0', ages: '100,157,207', order: 'hole,none' }
for (let i = 2; i < process.argv.length; i += 2) given[process.argv[i].slice(2)] = process.argv[i + 1]
const SECONDS = Number(given.seconds)
const [WIDTH, HEIGHT] = given.size.split('x').map(Number)
const { directives, headerOnly } = JSON.parse(readFileSync('csp.json', 'utf8'))
const SOFTWARE = /swiftshader|llvmpipe|softpipe|basic render|warp/i
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon' }
const wait = (ms) => new Promise((later) => setTimeout(later, ms))

/**
 * Run in the page before its own script. Where it draws in software, which the
 * page refuses by its name, it is given another; and it can be made to do without
 * WebGL 2, or with a slip in its fourth shader.
 */
function watch(software, without) {
  const seen = window.seen = { visit: location.search, renderer: '', hid: 0, first: 0, lost: 0, asked: 0, back: 0, errors: [], second: [], painting: 0, running: 0, stats: '' }
  const wrong = (what) => seen.errors.length < 8 && seen.errors.push(String(what).slice(0, 300))
  addEventListener('error', (e) => wrong(e.message))
  addEventListener('unhandledrejection', (e) => wrong(e.reason))
  document.addEventListener('securitypolicyviolation', (e) => wrong(`the CSP refused ${e.violatedDirective} ${e.blockedURI}`))
  const say = console.error
  console.error = (...all) => (wrong(all.join(' ')), say.apply(console, all))
  document.addEventListener('webglcontextlost', () => {
    if (seen.lost++) return
    const from = performance.now()
    setTimeout(function look() {
      if (hole()) seen.back = Math.round(performance.now() - from)
      else setTimeout(look, 50)
    }, 100)
  }, true)
  document.addEventListener('visibilitychange', () => document.hidden && seen.hid++)
  for (const type of ['pointerdown', 'pointerup', 'pointercancel', 'click']) addEventListener(type, (e) => (seen.pressed = `${seen.pressed ?? ''} ${type} ${Math.round(e.clientX)},${Math.round(e.clientY)} on ${e.target.closest?.('a')?.getAttribute('href') ?? e.target.className}`.slice(-300)), true)
  addEventListener('pointermove', () => (seen.turned ||= document.documentElement.classList.contains('steer--looks')))
  if (without === 'WebGL 2') {
    const { getContext } = HTMLCanvasElement.prototype
    HTMLCanvasElement.prototype.getContext = function (kind, ...more) {
      return kind === 'webgl2' ? null : getContext.call(this, kind, ...more)
    }
  }
  if (without === 'a shader') {
    const { shaderSource } = WebGL2RenderingContext.prototype
    let shaders = 0
    WebGL2RenderingContext.prototype.shaderSource = function (shader, text) {
      shaderSource.call(this, shader, ++shaders === 4 ? `${text}\na slip` : text)
    }
  }
  for (const K of [window.WebGLRenderingContext, window.WebGL2RenderingContext]) {
    if (!K) continue
    const get = K.prototype.getParameter
    K.prototype.getParameter = function (name) {
      const value = get.call(this, name)
      if (name !== 0x9246 && name !== 0x1f01) return value
      seen.renderer = value
      return software ? 'a stand-in GPU' : value
    }
  }
  // GitHub's machines ask for reduced motion, and would be shown the still.
  const media = window.matchMedia.bind(window)
  window.matchMedia = (query) => media(/reduced-motion/.test(query) ? (/no-preference/.test(query) ? 'all' : 'not all') : query)
  const hole = () => {
    const canvas = document.querySelector('.aurora--webgl .aurora__canvas')
    return canvas && `${canvas.width}x${canvas.height}` !== '300x150' ? canvas : null
  }
  // A CPU that draws one frame after another has no time left for its browser's
  // driver: on Windows a screenshot took half a minute. So it rests between them.
  if (software) {
    const [next, stop] = [window.requestAnimationFrame.bind(window), window.cancelAnimationFrame.bind(window)]
    const due = new Map()
    let id = 0
    window.requestAnimationFrame = (then) => {
      const mine = ++id
      const ask = () => {
        const frame = next((now) => due.delete(mine) && then(now))
        due.set(mine, () => stop(frame))
      }
      if (hole()) {
        const rest = setTimeout(ask, 300)
        due.set(mine, () => clearTimeout(rest))
      } else ask()
      return mine
    }
    window.cancelAnimationFrame = (mine) => {
      due.get(mine)?.()
      due.delete(mine)
    }
  }
  // How long each piece of work keeps the GPU, waiting its turn included.
  const sync = window.WebGL2RenderingContext?.prototype.fenceSync
  if (sync) WebGL2RenderingContext.prototype.fenceSync = function (...how) {
    const fence = sync.apply(this, how)
    const at = performance.now()
    const kind = hole() ? 'running' : 'painting'
    const ask = () => {
      if (!fence || !this.isSync(fence)) return
      seen[kind] = Math.max(seen[kind], Math.round(performance.now() - at))
      if (this.getSyncParameter(fence, this.SYNC_STATUS) !== this.SIGNALED) setTimeout(ask, 2)
    }
    setTimeout(ask, 1)
    return fence
  }
  let last = 0
  let began = 0
  let times = []
  requestAnimationFrame(function each(now) {
    requestAnimationFrame(each)
    if (!hole()) return
    seen.first ||= Math.round(performance.now())
    if (last) times.push(now - last)
    last = now
    began ||= now
    if (now - began < 1000) return
    seen.second.push([times.length, Math.round(Math.max(...times))])
    began = now
    times = []
  })
  const tell = () => {
    seen.stats = document.querySelector('output')?.textContent ?? ''
    seen.drawing = Boolean(hole())
    seen.at = Math.round(performance.now())
    seen.shown = document.visibilityState
    seen.size = [innerWidth, innerHeight]
    const link = document.querySelector('a[href="/elsewhere"]')?.getBoundingClientRect()
    seen.link = link && [link.left + link.width / 2, link.top + link.height / 2]
    new Image().src = `/heard?${encodeURIComponent(JSON.stringify(seen))}`
  }
  setInterval(tell, 1000)
  // The server says when to lose the context, by a picture's size, which the
  // page can always read: again each second, until it is lost. How long the
  // hole then took to return is back, in ms.
  setInterval(() => {
    const ask = new Image()
    ask.onload = () => {
      if (ask.naturalWidth !== 2 || seen.lost) return
      seen.asked++
      hole()?.getContext('webgl2').getExtension('WEBGL_lose_context')?.loseContext()
    }
    ask.src = `/lose.svg?${performance.now()}`
  }, 1000)
}

/** How pages are served: watched, or as they were built; and, watched, what one does without, and whether most of its sky is left out. */
let watched = true
let without = ''
let quick = false
/** How often the page of this visit has been loaded, which is once, unless its browser gave it up; and what has been asked for since, and when. */
let loads = 0
let asked = []
/** How often a link has been followed. */
let followed = 0
/** What a page has asked for that isn't there. */
const missing = []
let software = false
let losing = false
let heard = null
let expected = ''
let shrunk = null
const answer = (request, response) => {
  const url = new URL(request.url, 'http://x')
  asked.push([Date.now(), url.pathname, !extname(url.pathname) && /^\?\d+$/.test(url.search) ? url.search : ''])
  const send = (type, body) => response.writeHead(200, { 'content-type': type, 'cache-control': 'no-store' }).end(body)
  if (url.pathname === '/watch.js') return send('text/javascript', `(${watch})(${software}, '${without}')${quick ? `;(${lessSky})()` : ''}`)
  if (url.pathname === '/lose.svg') return send('image/svg+xml', `<svg xmlns="http://www.w3.org/2000/svg" width="${losing ? 2 : 1}" height="1"/>`)
  if (url.pathname === '/heard') {
    // (A phone leaves the last visit's tab open, and still talking.)
    const said = JSON.parse(decodeURIComponent(url.search.slice(1)))
    if (said.visit === expected) heard = said
    return response.writeHead(204).end()
  }
  if (url.pathname === '/probe') return send('text/html', `<!doctype html><title>probe</title><script>
    const gl = document.createElement('canvas').getContext('webgl2'), info = gl?.getExtension('WEBGL_debug_renderer_info')
    new Image().src = '/heard?' + encodeURIComponent(JSON.stringify({ visit: location.search, renderer: gl ? String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)) : '', float: Boolean(gl?.getExtension('EXT_color_buffer_float')), screen: [screen.width, screen.height, devicePixelRatio, innerWidth, innerHeight].join(' '), reduced: matchMedia('(prefers-reduced-motion: reduce)').matches, agent: navigator.userAgent }))</script>`)
  if (url.pathname === '/words') return send('text/html', '<!doctype html><title>words</title><meta name="viewport" content="width=device-width, initial-scale=1"><body bgcolor="black"><p style="color: white; font: bold 24vw sans-serif; margin: 0">Words')
  if (url.pathname === '/blank') return send('text/html', `<!doctype html><title>blank</title><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><body bgcolor="black">${url.search ? `<script>(${mark})(true); new Image().src = '/heard?' + encodeURIComponent(JSON.stringify({ visit: location.search, size: [innerWidth, innerHeight] }))</script>` : ''}`)
  if (url.pathname === '/shot.png') return send('image/png', shrunk)
  if (url.pathname === '/shrink') return send('text/html', `<!doctype html><title>shrink</title><script>
    const i = new Image(); i.src = '/shot.png'; i.onload = () => { const c = document.createElement('canvas'), k = Math.min(1, 960 / i.width); c.width = i.width * k; c.height = i.height * k; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(i, 0, 0, c.width, c.height); fetch('/small', { method: 'POST', body: c.toDataURL('image/jpeg', 0.8) }) }</script>`)
  if (url.pathname === '/small') {
    let body = ''
    request.on('data', (more) => (body += more)).on('end', () => ((shrunk = body.split(',')[1]), response.writeHead(204).end()))
    return
  }
  if (url.pathname === '/elsewhere') return followed++, send('text/html', '<!doctype html><title>elsewhere</title><p>Somewhere else')
  const file = join(given.dist, extname(url.pathname) ? url.pathname : join(url.pathname, 'index.html'))
  const type = extname(file)
  if (!existsSync(file) || (watched && without === 'scripts' && type === '.js')) {
    missing.push(url.pathname)
    // (Or Back may bring the page that way, when it has them.)
    return response.writeHead(404, { 'cache-control': 'no-store' }).end()
  }
  if (type === '.html' && url.search === expected) loads++
  // (Asked for again each time, but not no-store, which would keep a page left
  // for another from being kept as it was, as the live one may be.)
  const headers = { 'content-type': TYPES[type] ?? '', 'cache-control': 'no-cache' }
  if (type !== '.html' || !watched) return response.writeHead(200, { ...headers, 'content-security-policy': [...directives, ...headerOnly].join('; ') }).end(readFileSync(file))
  // (Safari takes a site of the machine's own to https too. And for Back to come
  // back, a link has to open in the same tab, which needn't be GitHub's page.)
  const page = readFileSync(file, 'utf8')
    .replace(/;?\s*upgrade-insecure-requests/, '')
    .replace(/href="https:\/\/github\.com\/[^"]*" target="_blank"/, 'href="/elsewhere"')
    .replace('<head>', '<head><script src="/watch.js"></script>')
  response.writeHead(200, headers).end(page)
}
const server = createServer(answer)
await new Promise((up) => server.listen(0, up))
const origin = `http://localhost:${server.address().port}`
/** The same over https, for Safari. */
const pem = (name) => readFileSync(join(given.certificate, `${name}.pem`))
const safe = given.certificate ? createSafeServer({ key: pem('key'), cert: pem('cert') }, answer) : null
if (safe) await new Promise((up) => safe.listen(0, up))

/** Puts a picture in the log. */
const picture = (name, jpeg) => {
  const parts = jpeg.match(/.{1,8000}/g)
  for (const [i, part] of parts.entries()) console.log(`PICTURE ${name} ${i + 1}/${parts.length} ${part}`)
}
/** Waits until what the page says passes, and gives it. */
const until = async (passes, ms) => {
  for (const end = Date.now() + ms; Date.now() < end; await wait(200)) if (heard && passes(heard)) return heard
  return heard
}
/** Everything that is wrong, to be said again at the end, and to fail for. */
const wrong = []
const fails = (what) => (wrong.push(what), what)
/** Every page asked for since the visit began, and when, by its own visit's number: the tabs of those before it are still open on a phone. */
const tabs = (when) => {
  const all = Map.groupBy(asked.filter(([, , visit]) => visit), ([, path, visit]) => path + visit)
  return [...all].map(([page, times]) => `${page} at ${times.map(([at]) => when(at).toFixed(1)).join(' ')}`).join(', ')
}
/** Whether the page was loaded again, unasked: a browser that gives one up, for its memory or its time, may do so, and at last shows its own words instead. */
const reloaded = (name) => {
  if (loads < 2) return false
  const began = asked[0]?.[0]
  const since = (at) => (at - began) / 1000
  console.log(`  WRONG: ${fails(`${name}: loaded ${loads} times`)}: ${tabs(since)}; heard at ${asked.filter(([, path]) => path === '/heard').map(([at]) => since(at).toFixed(1)).join(' ')} s`)
  return true
}
const say = (name, h) => {
  if (!h) return console.log(fails(`${name}: heard nothing`))
  if (!h.drawing) fails(`${name}: not drawn`)
  if (h.lost) fails(`${name}: lost its context, unasked`)
  for (const error of h.errors) fails(`${name}: ${error}`)
  const good = h.second.slice(1)
  const pace = good.length ? `; ${good.map(([n]) => n).join(' ')} frames a second, worst gap ${Math.max(...good.map(([, w]) => w))} ms (first second: ${h.second[0]?.join(', worst ')})` : ''
  console.log(`${name}: ${h.drawing ? 'draws' : 'NOT DRAWN'}, first at ${h.first} ms${pace}\n  longest piece of work, ms: ${h.painting} painting, ${h.running} running; contexts lost ${h.lost}; ${h.shown}, hidden ${h.hid} times${h.errors.length ? `\n  WRONG: ${h.errors.join('\n  ')}` : ''}\n  ${h.stats.replaceAll('\n', '\n  ')}`)
}

/** What a page shows. (A canvas is 300x150 until it is used, and the layers are hidden until the script has decided.) */
const showing = () => {
  const canvas = document.querySelector('.aurora--webgl .aurora__canvas')
  if (canvas && `${canvas.width}x${canvas.height}` !== '300x150') return document.documentElement.classList.contains('paused') ? 'the still' : 'the hole'
  return document.querySelector('.aurora')?.hidden === false ? 'the layers' : 'no background yet'
}
/** Puts a white square in the page's top left corner, or takes it away. */
const mark = (on) => {
  document.querySelector('#mark')?.remove()
  if (!on) return
  const square = document.createElement('div')
  square.id = 'mark'
  Object.assign(square.style, { position: 'fixed', left: '0px', top: '0px', width: '40px', height: '40px', background: '#fff', zIndex: '2147483647' })
  document.documentElement.append(square)
}
/** Where that square starts in a picture of the page, or null. */
function cornerIn(png, across) {
  const { width, height, light } = pixels(png)
  const wide = 40 * (width / across)
  const white = (x, y) => light[y * width + x] > 0.95
  for (let y = 0; y < height - 1.1 * wide; y++) {
    for (let x = 0, run = 0; x < width; x++) {
      if (white(x, y)) run++
      else {
        const middle = x - (run >> 1)
        // (A square, and not some white bar of the browser's own.)
        if (Math.abs(run - wide) < 0.1 * wide && white(middle, Math.round(y + 0.9 * wide)) && !white(middle, Math.round(y + 1.1 * wide))) return [x - run, y]
        run = 0
      }
    }
  }
  return null
}
/** A place on the background with room to drag to its right, or null. */
const bare = () => {
  const clear = (x, y) => !document.elementFromPoint(x, y)?.closest('.hero, .link-grid, .controls')
  for (let y = innerHeight - 30; y > 30; y -= 20) for (let x = 20; x < innerWidth - 150; x += 20) if (clear(x, y) && clear(x + 120, y)) return JSON.stringify([x, y])
  return null
}
/** Drags the background from there, for a driver whose own hand holds no button down; and says whether the hole turned with it. */
const pull = (x, y) => {
  const move = (type, by, buttons) => document.elementFromPoint(x + by, y).dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 77, isPrimary: true, button: type === 'pointermove' ? -1 : 0, buttons, clientX: x + by, clientY: y }))
  move('pointerdown', 0, 1)
  for (let by = 10; by <= 120; by += 10) move('pointermove', by, 1)
  const turning = document.documentElement.classList.contains('steer--looks')
  move('pointerup', 120, 0)
  return turning
}
/** Waits until the page shows that, and gives what it does show. */
const comesTo = async (b, what, ms) => {
  let shows
  for (const end = Date.now() + ms; (shows = await b.ask(showing)) !== what && Date.now() < end; ) await wait(250)
  return shows
}

let visits = 0
/** Opens a page of the server's, as it is now set to serve it. */
async function visit(b, path, hash = '') {
  heard = null
  loads = 0
  asked = []
  expected = `?${++visits}`
  await b.go(`${origin}${path}${expected}${hash}`)
}
/** Pictures waiting to go to the log, by name. */
const pictures = []

/** The page as it is built, or as it is live: is it what someone with this machine should see? */
async function untouched(name, b, site, probe) {
  const should = !probe?.renderer || SOFTWARE.test(probe.renderer) ? 'the layers' : probe.reduced ? 'the still' : 'the hole'
  const label = `${name}, ${site === given.also ? 'live' : 'as built'}`
  watched = false
  missing.length = 0
  await b.said()
  const began = Date.now()
  await b.go(site)
  await comesTo(b, should, 45_000)
  const took = Date.now() - began
  // (It may yet think better of it.)
  await wait(3000)
  const shows = await b.ask(showing)
  const faults = await looks(b, should === 'the layers' ? 'aurora' : 'hole')
  if (shows !== should) faults.unshift(`shows ${shows}, not ${should}`)
  faults.push(...(await b.said()), ...missing.map((path) => `${path} isn't there`))
  pictures.push([label.replaceAll(/\W+/g, '-'), await b.picture()])
  watched = true
  console.log(`${label}: shows ${shows}, within ${took} ms${faults.length ? `\n  WRONG: ${faults.map((fault) => fails(`${label}: ${fault}`)).join('\n  ')}` : ', its words and links over it'}`)
}

/** Drawn, twice, whatever the machine asks for: its pace, what it looks like, and whether it comes back from a lost context. */
async function drawn(name, b, slow) {
  for (const label of ['first visit', 'second visit']) {
    losing = false
    await visit(b, '/', '#stats')
    const h = await until((x) => x.first || x.errors.length || x.stats.startsWith('not drawn'), 45_000 * slow)
    if (!h?.first) {
      say(`${name}, ${label}`, h)
      continue
    }
    if (label === 'first visit') {
      await wait(4000)
      pictures.push([`${name}-5s`, await b.picture()])
      await wait(1000 * SECONDS - 4000)
      pictures.push([`${name}-${SECONDS}s`, await b.picture()])
    } else await wait(12_000) // (a context lost within ten seconds of the first frame is given up on)
    say(`${name}, ${label}`, heard)
    if (b.memory) console.log(`  ${b.memory()}`)
    reloaded(`${name}, ${label}`)
    if (b.ask) for (const fault of await looks(b, 'hole')) console.log(`  WRONG: ${fails(`${name}, ${label}: ${fault}`)}`)
    if (label === 'first visit') continue
    losing = true
    const after = await until((x) => x.back, 15_000 * slow)
    const how = after.back ? `the hole again after ${after.back} ms` : fails(after.lost ? `${name}: not back, its context lost` : `${name}: its context never lost, asked ${after.asked} times, so whether it comes back isn't known`)
    console.log(`${name}, its context lost: ${how}; ${after.shown}, hidden ${after.hid} times; ${after.stats.split('\n')[0]}`)
    if (!after.back) {
      pictures.push([`${name}-not-back`, await b.picture()])
      console.log(`  the page is ${after.at} ms old, and first drew at ${after.first}; loaded ${loads} times`)
    }
    for (const error of after.errors) if (!h.errors.includes(error)) fails(`${name}, its context lost: ${error}`)
  }
  losing = false
}

/** Opened over and over. */
async function again(name, b) {
  for (let i = 1; i <= Number(given.again); i++) {
    await visit(b, '/')
    await wait(16_000)
    console.log(`${name}, again: ${heard?.drawing ? 'draws' : fails(`${name}, again: not drawn`)}, after ${heard?.at} ms; ${heard?.second.map(([n]) => n).join(' ')} frames a second; contexts lost ${heard?.lost}${b.memory ? `; ${b.memory()}` : ''}`)
    reloaded(`${name}, again`)
  }
}

/** Without what it needs: do its words still stand, over whatever it has left? (That it says so in the console is as it should be.) */
async function hobbled(name, b) {
  for (const [what, background] of [['WebGL 2', 'aurora'], ['a shader', 'aurora'], ['scripts', 'stars']]) {
    without = what
    await visit(b, '/')
    const should = background === 'aurora' ? 'the layers' : 'no background yet'
    await comesTo(b, should, 20_000)
    await wait(1500)
    const shows = await b.ask(showing)
    const faults = await looks(b, background)
    if (shows !== should) faults.unshift(`shows ${shows}`)
    const label = `${name}, ${what === 'a shader' ? "with a shader that won't compile" : `without ${what}`}`
    console.log(`${label}: ${faults.length ? `WRONG: ${faults.map((fault) => fails(`${label}: ${fault}`)).join('\n  ')}` : `its words and links over ${background === 'aurora' ? 'the layers' : 'the stars'}`}`)
    pictures.push([label.replaceAll(/\W+/g, '-'), await b.picture()])
  }
  without = ''
}

/** In use: after each thing done to it, is the hole there, and the words, and nothing said? */
async function used(name, b, slow) {
  await visit(b, '/')
  await comesTo(b, 'the hole', 45_000 * slow)
  await wait(2000)
  const after = async (what, how) => {
    const label = `${name}, ${what}`
    const before = heard?.errors.length ?? 0
    let by
    try {
      by = await how()
    } catch (error) {
      // (Not everything can be done to a phone from outside, nor by WebKit's driver on Linux. What can't is said, and left to a real one.)
      return console.log(`${label}: ${b.partly ? "couldn't be tried" : `WRONG: ${fails(`${label}: couldn't be tried`)}`}: ${error.message}`)
    }
    const shows = await comesTo(b, 'the hole', 30_000 * slow)
    await wait(1200)
    // (Back again after starting afresh, it is far off, and hardly lighter than its stars.)
    const faults = await looks(b, 'stars')
    if (shows !== 'the hole') faults.unshift(`shows ${shows}`)
    faults.push(...(heard?.errors.slice(before) ?? []))
    console.log(`${label}${typeof by === 'string' ? by : ''}: ${faults.length ? `WRONG: ${faults.map((fault) => fails(`${label}: ${fault}`)).join('\n  ')}` : 'the hole, its words and links over it'}`)
    pictures.push([label.replaceAll(/\W+/g, '-'), await b.picture()])
    // (That is the phone's whole screen, its browser's own bubbles included; this, what was measured.)
    if (b.phone && what === 'turned') pictures.push([`${label.replaceAll(/\W+/g, '-')}-as-measured`, smaller(await b.shoot(), 'png')])
  }
  if (b.phone) {
    await after('turned', () => b.turn(true))
    await after('turned back', () => b.turn(false))
  } else {
    await after('made narrow', () => b.size(600, 800))
    await after('made wide again', () => b.size(WIDTH, HEIGHT))
  }
  await after('a link followed and Back pressed', () => b.follow('a[href="/elsewhere"]'))
  // (Longer than the ten seconds after which it lets go of what memory it can. A
  // phone is left for another app, which its driver doesn't survive: see phone.)
  if (!b.phone) await after('left and come back to', async () => {
    const hid = heard?.hid ?? 0
    const by = await b.away(13_000)
    await wait(1500)
    if (!(heard?.hid > hid)) throw new Error('it was never hidden')
    return by
  })
  // (Last, as a driver may never let go.)
  await after('dragged', async () => {
    const at = JSON.parse((await b.ask(bare)) ?? 'null')
    if (!at) throw new Error('no bare place to drag it by')
    // (On a phone Safari's driver presses and doesn't let go: held on a link, that brings up a preview of it. So a
    // script's hand does this there, and the link above; and a finger does both once the driver has gone: see touched.)
    if (!b.phone && (await b.drag(name, ...at))) return ''
    if (await b.ask(pull, at.join())) return ', by a hand of its own'
    throw new Error("it didn't turn with the hand")
  })
}

/** Whether this Mac trusts the certificate, which macOS 27 lets no script see to. */
const trusted = () => {
  try {
    execFileSync('security', ['verify-cert', '-c', join(given.certificate, 'cert.pem'), '-p', 'ssl', '-s', 'localhost'], { stdio: 'ignore' })
    return true
  } catch {
    return false
  }
}

/**
 * Whether a picture of the plainest page there is has its words in it. Safari's,
 * on one of GitHub's Macs, had no page's words, nor anything else but flat colours:
 * nothing can be told of a page from such pictures.
 */
async function sees(b) {
  await b.go(`${origin}/words`)
  await wait(1000)
  const { light } = pixels(await b.shoot())
  return light.filter((one) => one > 0.5).length > 0.01 * light.length
}

/** What a Mac's own log has against Safari since then. */
function complaints(since) {
  try {
    const said = execFileSync('log', ['show', '--start', new Date(since).toISOString().slice(0, 19).replace('T', ' ') + '+0000', '--style', 'compact', '--predicate', '(process == "Safari" OR process BEGINSWITH "com.apple.WebKit" OR process == "WindowServer" OR sender == "Sandbox") AND (messageType == error OR messageType == fault)'], { encoding: 'utf8', maxBuffer: 1e8, timeout: 60_000, stdio: ['ignore', 'pipe', 'ignore'] })
    // (Each kind of line once, with how often it came.)
    const kinds = Map.groupBy(said.split('\n').slice(1).filter(Boolean), (line) => line.slice(24).replace(/0x[0-9a-f]+|\d+/g, 'N').slice(0, 160))
    for (const [, lines] of [...kinds].toSorted(([, a], [, b]) => b.length - a.length).slice(0, 45)) console.log(`  the Mac's log, ${lines.length} times: ${lines[0].slice(0, 300)}`)
  } catch (error) {
    console.log(`  the Mac's log can't be read: ${error.message.slice(0, 200)}`)
  }
}

/** Everything that is looked at in a browser. False if it has no WebGL to look at. */
async function look(name, b, plain) {
  if (b.ask && !(await sees(b))) {
    fails(`${name}: its pictures leave out the words of any page, so nothing can be told from them. Run it again`)
    console.log(`WRONG: ${wrong.at(-1)}`)
    picture(`${name}-words`.replaceAll(/\W+/g, '-'), process.platform === 'darwin' ? await b.picture() : await shrink(b, await b.picture()))
    if (process.platform === 'darwin') {
      // (And what is on the Mac's own screen, by another hand.)
      try {
        execFileSync('screencapture', ['-x', '-t', 'png', join(tmpdir(), 'picture.png')], { timeout: 20_000 })
        picture('the-screen', smaller('', 'png'))
      } catch (error) {
        console.log(`  its screen can't be seen: ${error.message}`)
      }
    }
    return true
  }
  await visit(b, '/probe')
  const probe = await until(() => true, 30_000)
  console.log(`${name}: ${JSON.stringify(probe)}`)
  /** One part of it, if it is asked for: what goes wrong in it is no reason to go without the others. */
  const part = async (what, how) => {
    if (given.only && !given.only.split(',').includes(what)) return
    try {
      await how()
    } catch (error) {
      console.log(fails(`${name}, ${what}: ${error.message}`))
    }
    watched = true
    without = ''
    losing = false
    // (After each part, or a run cut short would have none to show.)
    try {
      while (pictures.length) picture(pictures[0][0], process.platform === 'darwin' ? pictures[0][1] : await shrink(b, pictures[0][1])), pictures.shift()
    } catch (error) {
      console.log(`its pictures are still to come: ${error.message}`)
    }
  }
  if (b.ask) {
    await b.go(`${origin}/blank`)
    await b.origin()
  }
  const built = b.safe ? safe && (b.phone || b.partly || trusted()) && `https://localhost:${safe.address().port}` : origin
  if (!built) console.log(`${name}: it would take the page as built to https, where it trusts nothing of this machine's${given.also ? '; the live one will do' : fails(', so it is not looked at')}`)
  for (const site of [built, given.also]) if (site && b.ask) await part('built', () => untouched(name, b, site, probe))
  if (!plain) {
    if (!probe?.renderer) return false
    software = SOFTWARE.test(probe.renderer)
    const slow = software ? 4 : 1
    await part('drawn', () => drawn(name, b, slow))
    await part('again', () => again(name, b))
    quick = software
    if (b.ask) {
      await part('hobbled', () => hobbled(name, b))
      await part('used', () => used(name, b, slow))
    }
    quick = false
  }
  return true
}
/** Makes a JPEG of a PNG, no wider than the log has room for, in the browser itself. */
async function shrink(b, png) {
  shrunk = Buffer.from(png, 'base64')
  await b.go(`${origin}/shrink`)
  for (let i = 0; i < 100 && typeof shrunk !== 'string'; i++) await wait(100)
  return typeof shrunk === 'string' ? shrunk : ''
}
/** The same on a Mac, by its own means. */
function smaller(image, type) {
  const file = join(tmpdir(), `picture.${type}`)
  const jpeg = join(tmpdir(), 'smaller.jpg')
  if (image) writeFileSync(file, Buffer.from(image, 'base64'))
  execFileSync('sips', ['-Z', '1000', '-s', 'format', 'jpeg', '-s', 'formatOptions', '80', file, '--out', jpeg], { stdio: 'ignore' })
  return readFileSync(jpeg).toString('base64')
}

const windows = process.platform === 'win32'
const exe = (folder, name) => (folder ? join(folder, name + (windows ? '.exe' : '')) : name)
const chromium = (kind) => (args) => ({ [`${kind.split(':')[0]}:loggingPrefs`]: { browser: 'ALL' }, [`${kind}Options`]: { args: [`--window-size=${WIDTH},${HEIGHT}`, ...(given.scale ? [`--force-device-scale-factor=${given.scale}`] : []), '--no-first-run', ...args], ...(process.env.CHROME && { binary: process.env.CHROME }) } })
const SOFT = windows ? ['--ignore-gpu-blocklist', '--use-angle=d3d11-warp'] : ['--ignore-gpu-blocklist', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox']
const BROWSERS = {
  chrome: { driver: exe(process.env.CHROMEWEBDRIVER, 'chromedriver'), port: '--port=', name: 'chrome', options: chromium('goog:chrome'), tries: [[], SOFT], gpu: 'chrome://gpu' },
  edge: { driver: exe(process.env.EDGEWEBDRIVER, 'msedgedriver'), port: '--port=', name: 'MicrosoftEdge', options: chromium('ms:edge'), tries: [[], SOFT], gpu: 'edge://gpu' },
  firefox: { driver: exe(process.env.GECKOWEBDRIVER, 'geckodriver'), port: '--port=', name: 'firefox', options: (prefs) => ({ 'moz:firefoxOptions': { prefs: Object.assign({}, ...prefs), args: ['-width', String(WIDTH), '-height', String(HEIGHT)], ...(process.env.FIREFOX && { binary: process.env.FIREFOX }) } }), tries: [[], [{ 'webgl.force-enabled': true }]] },
  safari: { driver: '/usr/bin/safaridriver', port: '--port=', name: 'safari', options: () => ({}), tries: [[]] },
  // Safari's engine, on Linux, to try a change to this on for nothing: Ubuntu's webkit2gtk-driver.
  webkit: { driver: 'WebKitWebDriver', port: '--port=', name: 'MiniBrowser', options: () => ({ acceptInsecureCerts: true, 'webkitgtk:browserOptions': { binary: process.env.WEBKIT, args: ['--automation'] } }), tries: [[]] },
}

/** Asks a driver, over a connection made for it: fetch keeps one, and a request sent just as Safari's driver closes it is lost. */
const told = (port, method, path, body) =>
  new Promise((done, lost) => {
    const headers = body ? { 'content-type': 'application/json', 'content-length': Buffer.byteLength(body) } : {}
    const asking = request({ host: 'localhost', port, method, path, headers, agent: false, signal: AbortSignal.timeout(120_000) }, (response) => {
      const parts = []
      response.on('data', (part) => parts.push(part)).on('error', lost).on('end', () => done(Buffer.concat(parts).toString()))
    })
    asking.on('error', lost).end(body)
  })

/** (Each run has its own ports, so that two can go on at once.) */
let at = 10000 + (process.pid % 4000) * 10
/** Starts a driver, and a browser by it, and gives what can be done with it. */
async function open(driver, port, wants) {
  const here = ++at
  const running = spawn(driver, [port + here], { stdio: 'ignore' })
  const gone = new Promise((_, lost) => running.on('error', lost))
  gone.catch(() => {})
  const ask = async (method, path, body) => {
    const { value } = JSON.parse(await told(here, method, path, body && JSON.stringify(body)))
    if (value?.error) throw new Error(`${path.split('/').slice(3).join('/')}: ${value.error}: ${String(value.message).slice(0, 400)}`)
    return value
  }
  try {
    const up = async () => {
      for (let i = 0; i < 100; i++, await wait(200)) if (await ask('GET', '/status').catch(() => null)) return
      throw new Error(`${driver} didn't answer`)
    }
    await Promise.race([up(), gone])
    const { sessionId, capabilities } = await ask('POST', '/session', { capabilities: { alwaysMatch: wants } })
    const it = `/session/${sessionId}`
    const run = (script) => ask('POST', `${it}/execute/sync`, { script, args: [] })
    const shoot = () => ask('GET', `${it}/screenshot`)
    return {
      capabilities,
      safe: /safari|MiniBrowser/.test(wants.browserName),
      partly: wants.browserName === 'MiniBrowser',
      run,
      shoot,
      picture: async () => (process.platform === 'darwin' ? smaller(await shoot(), 'png') : shoot()),
      go: (url) => ask('POST', `${it}/url`, { url }),
      ask: (what, given = '') => run(`return (${what})(${given})`),
      /** Where the page starts in its picture, by the width it has: found on a page with nothing else on it, if that can be. */
      origins: {},
      async origin() {
        const across = await this.ask(() => innerWidth)
        if (this.origins[across]) return this.origins[across]
        await this.ask(mark, 'true')
        await wait(300)
        const corner = cornerIn(await shoot(), across)
        await this.ask(mark, 'false')
        console.log(`(the page starts at ${corner ?? 'no place that could be found'} in a picture of it, ${across} wide)`)
        return (this.origins[across] = corner ?? [0, 0])
      },
      size: (width, height) => ask('POST', `${it}/window/rect`, { x: 0, y: 0, width, height }),
      /** What the browser itself has said against the page since it was last asked. (Only Chrome and Edge can be asked.) */
      said: async () => (wants['goog:loggingPrefs'] || wants['ms:loggingPrefs'] ? (await ask('POST', `${it}/se/log`, { type: 'browser' })).filter(({ level }) => level === 'SEVERE').map(({ message }) => message) : []),
      /** Another tab, for that long. */
      async away(ms) {
        const back = await ask('GET', `${it}/window`)
        const { handle } = await ask('POST', `${it}/window/new`, { type: 'tab' })
        await ask('POST', `${it}/window`, { handle })
        await wait(ms)
        await ask('DELETE', `${it}/window`)
        await ask('POST', `${it}/window`, { handle: back })
        await wait(1500)
        if (await this.ask(() => window.seen.hid)) return ''
        // (Safari may open one behind it.)
        await this.hide(ms)
        return ', put away and brought back'
      },
      /** The window put away, for that long. */
      async hide(ms) {
        const { x, y, width, height } = await ask('GET', `${it}/window/rect`)
        await ask('POST', `${it}/window/minimize`, {})
        await wait(ms)
        await ask('POST', `${it}/window/rect`, { x, y, width, height })
      },
      /** Draws the page that way by the background, and says whether the hole turned with it. */
      async drag(name, x, y) {
        const to = (px, duration) => ({ type: 'pointerMove', origin: 'viewport', x: px, y, duration })
        const hand = { type: 'pointer', id: 'hand', parameters: { pointerType: 'mouse' } }
        const does = (...actions) => ask('POST', `${it}/actions`, { actions: [{ ...hand, actions }] })
        await does(to(x, 0), { type: 'pointerDown', button: 0 }, to(x + 60, 200), to(x + 120, 200))
        const turning = await this.ask(() => document.documentElement.classList.contains('steer--looks'))
        // (While it is held the words step aside, for the hole to have the screen.)
        if (turning) {
          await wait(800)
          pictures.push([`${name}-held`, await this.picture()])
        }
        await does({ type: 'pointerUp', button: 0 })
        await ask('DELETE', `${it}/actions`)
        return turning
      },
      async follow(link) {
        const found = await ask('POST', `${it}/element`, { using: 'css selector', value: link })
        const there = async () => {
          for (let i = 0; i < 30; i++, await wait(200)) if ((await ask('GET', `${it}/url`)).endsWith('/elsewhere')) return true
          return false
        }
        let by = ''
        if (!this.phone) await ask('POST', `${it}/element/${Object.values(found)[0]}/click`, {}).catch(() => {})
        if (this.phone || !(await there())) {
          by = ', by a press of its own'
          await run(`document.querySelector('${link}').click()`)
          if (!(await there())) throw new Error("the link wasn't followed")
        }
        await wait(1500)
        await ask('POST', `${it}/back`, {})
        return by
      },
      async close() {
        await ask('DELETE', it).catch(() => {})
        running.kill()
      },
    }
  } catch (error) {
    running.kill()
    throw error
  }
}

async function drive(which, plain) {
  const { driver, port, name, options, tries, gpu } = BROWSERS[which]
  for (const flags of plain ? tries.slice(0, 1) : tries) {
    let b
    try {
      b = await open(driver, port, { browserName: name, ...options(flags) })
      console.log(`\n== ${which} ${b.capabilities.browserVersion}, ${process.platform} ${process.arch}${flags.length ? `, with ${JSON.stringify(flags)}` : ''}`)
      if (b.safe) await b.size(WIDTH, HEIGHT)
      if (which === 'safari') {
        // (On 26 December GitHub's Macs refused it the memory that it draws any page into, its own drawing process not
        // running. Waiting, another size, and a new window didn't help; this has it use that process, or not.)
        const began = Date.now()
        for (const use of ['true', 'false']) {
          if (await sees(b)) break
          if (use === 'true') complaints(began)
          console.log(`safari shows no page's words; its processes: ${execFileSync('sh', ['-c', 'ps -Ao comm= | grep -o "com.apple.WebKit[A-Za-z.]*$" | sort | uniq -c | tr -s " " | tr "\\n" ","'], { encoding: 'utf8' })}`)
          await b.close()
          execFileSync('sh', ['-c', `pkill -x Safari; pkill -f com.apple.WebKit; defaults write -g WebKitDebugUseGPUProcessForDOMRenderingEnabled -bool ${use}; sleep 5`])
          b = await open(driver, port, { browserName: name, ...options(flags) })
          await b.size(WIDTH, HEIGHT)
          console.log(`another opened, its drawing process ${use === 'true' ? 'asked for' : 'declined'}: ${(await sees(b)) ? 'it shows them' : 'still none'}`)
        }
      }
      const ran = await look(which, b, plain)
      if (gpu && !plain) {
        await b.go(gpu)
        await wait(4000)
        const report = String(await b.run('const all = (n) => [...n.childNodes].map((c) => (c.nodeName === "STYLE" ? "" : c.shadowRoot ? all(c.shadowRoot) : c.nodeType === 3 ? c.data : all(c) + (/^(DIV|LI|TR|P|H\\d)$/.test(c.nodeName) ? "\\n" : " "))).join(""); return all(document.body)'))
        const lines = report.split('\n').map((l) => l.trim().replace(/\s+/g, ' ')).filter(Boolean)
        console.log(lines.filter((l) => /^(\* )?(WebGL|Compositing|GL_RENDERER|GPU0|GPU process crash|Operating system) ?:/i.test(l) || /GpuProcessHost|ERROR|WARNING|context lost/i.test(l)).slice(0, 40).map((l) => `  gpu: ${l.slice(0, 260)}`).join('\n'))
      }
      if (ran) return true
    } catch (error) {
      console.log(`${which}: ${error.message}`)
      if (b) fails(`${which}: ${error.message}`)
    } finally {
      await b?.close()
    }
  }
  return false
}

/**
 * An iPhone or an iPad, in Xcode's simulator: its own Safari, on this Mac's GPU,
 * by Safari's driver. If the driver can't open it, it is sent to each address by
 * the simulator instead: it can then be looked at, but not asked, nor used.
 */
async function phone(version, model) {
  const run = (...args) => execFileSync('xcrun', ['simctl', ...args], { encoding: 'utf8', maxBuffer: 1e8, timeout: 300_000, stdio: ['ignore', 'pipe', 'pipe'] })
  const { devices } = JSON.parse(run('list', 'devices', 'available', '-j'))
  const all = Object.entries(devices).filter(([os]) => os.includes('.iOS-')).flatMap(([os, some]) => some.map((one) => ({ ...one, os: os.split('.iOS-')[1].replaceAll('-', '.') })))
  const { udid } = all.find((one) => one.os === version && one.name === model) ?? {}
  if (!udid) throw new Error(`no such simulator, only ${all.map((one) => `${one.os} ${one.name}`).join(', ')}`)
  const name = `${model}, iOS ${version}`
  console.log(`\n== ${name}`)
  let began, told, listening
  const age = (at = Date.now()) => (at - began) / 1000
  const start = () => {
    began = Date.now()
    run('boot', udid)
    run('bootstatus', udid, '-b')
    console.log(`started in ${Math.round(age())} s`)
    if (given.certificate) run('keychain', udid, 'add-root-cert', join(given.certificate, 'ca.pem'))
    // What Safari and WebKit say on it meanwhile of a page that is given up.
    const mine = (told = [])
    listening = spawn('xcrun', ['simctl', 'spawn', udid, 'log', 'stream', '--style', 'compact', '--predicate', `subsystem != "com.apple.UIKit" AND (process == "MobileSafari" OR process BEGINSWITH "com.apple.WebKit" OR (process == "runningboardd" AND eventMessage CONTAINS "WebKit")) AND (${['terminat', 'crash', 'memory limit', 'memory pressure', 'jetsam', 'unresponsive', 'reload', 'exceeded'].map((word) => `eventMessage CONTAINS[c] "${word}"`).join(' OR ')})`], { stdio: ['ignore', 'pipe', 'ignore'] })
    listening.on('error', () => {})
    createInterface({ input: listening.stdout }).on('line', (line) => mine.push(`at ${age().toFixed(0)} s: ${line}`))
  }
  start()
  /** That, and what the Mac reports of anything that crashed. */
  const aftermath = () => {
    for (const line of [...told.slice(0, 150), ...told.slice(150).slice(-150)]) console.log(`  its log: ${line.slice(0, 330)}`)
    const reports = join(homedir(), 'Library/Logs/DiagnosticReports')
    for (const file of existsSync(reports) ? readdirSync(reports) : []) {
      if (statSync(join(reports, file)).mtimeMs < began || !file.endsWith('.ips')) continue
      const text = readFileSync(join(reports, file), 'utf8')
      let report
      try {
        report = JSON.parse(text.slice(text.indexOf('\n')))
      } catch {
        // (One still being written says at its top, at least, what crashed.)
        console.log(`  crashed: ${file}: ${text.slice(0, 900)}`)
        continue
      }
      const { procName, exception, termination, asi, faultingThread, threads = [] } = report
      console.log(`  crashed: ${file}: ${JSON.stringify({ procName, exception, termination, asi }).slice(0, 900)}\n    ${(threads[faultingThread]?.frames ?? []).slice(0, 16).map(({ symbol, imageOffset }) => symbol ?? imageOffset).join('\n    ')}`)
    }
  }
  /** The simulator's window, which is in Xcode, and may not be known by its name. */
  const onScreen = () => {
    const xcode = join(execFileSync('xcode-select', ['-p'], { encoding: 'utf8' }).trim(), '..')
    // (Xcode 27.1 has none in Developer/Applications, where it always was. If it has one at all, this finds it.)
    const apps = execFileSync('find', [xcode, '-maxdepth', '5', '-name', '*.app', '-prune'], { encoding: 'utf8', timeout: 30_000 }).trim().split('\n')
    const app = apps.find((one) => one.endsWith('/Simulator.app'))
    if (!app) throw new Error(`no Simulator in ${xcode}, only ${apps.map((one) => one.slice(xcode.length + 1)).join(', ')}`)
    execFileSync('open', ['-a', app, '--args', '-CurrentDeviceUDID', udid], { timeout: 20_000 })
  }
  const faults = wrong.length
  const itself = {
    phone: true,
    partly: true,
    async picture() {
      run('io', udid, 'screenshot', '--type=png', join(tmpdir(), 'picture.png'))
      return smaller('', 'png')
    },
    /** How much memory its browser's processes hold, each by its number, which is another's once one has gone. */
    memory: () =>
      execFileSync('ps', ['-axo', 'pid=,rss=,comm='], { encoding: 'utf8' })
        .split('\n')
        .filter((line) => /simruntime|CoreSimulator/i.test(line) && /WebContent|WebKit\.(GPU|Networking)|MobileSafari$/.test(line))
        .map((line) => line.trim().match(/^(\d+)\s+(\d+)\s+.*?([^./]+)$/))
        .map(([, pid, rss, what]) => `${what} ${pid} ${Math.round(rss / 1024)} MB`)
        .join(', '),
    /** Rotates it, as someone at the Mac would, and sees that it has. */
    async turn(over) {
      onScreen()
      await wait(over ? 6000 : 500)
      execFileSync('osascript', ['-e', 'tell application "Simulator" to activate', '-e', 'delay 0.5', '-e', `tell application "System Events" to key code ${over ? 123 : 124} using command down`], { timeout: 20_000, stdio: 'pipe' })
      await wait(2500)
      if ((await this.ask(() => innerWidth > innerHeight)) !== over) throw new Error("it didn't turn")
    },
  }
  const itsOwn = { ...itself, said: () => [], go: async (url) => void run('openurl', udid, url) }
  if (given.only.split(',').includes('aged')) {
    try {
      return await aged()
    } finally {
      // (Left running, it would keep the machine, and the bill, until its time is up.)
      listening.kill()
      run('shutdown', udid)
    }
  }
  let b
  const wants = { browserName: 'safari', platformName: 'iOS', 'safari:useSimulator': true }
  for (const [how, more, before] of [
    ['by its number', { 'safari:deviceUDID': udid }, () => {}],
    ['with its Safari open', { 'safari:deviceUDID': udid }, () => run('launch', udid, 'com.apple.mobilesafari')],
    ['by its name', { 'safari:deviceName': model, 'safari:platformVersion': version }, () => {}],
    ['on the screen', { 'safari:deviceUDID': udid }, () => onScreen()],
  ]) {
    try {
      before()
      b = await open('/usr/bin/safaridriver', '--port=', { ...wants, ...more })
      console.log(`driven, ${how}`)
      break
    } catch (error) {
      console.log(`not driven, ${how}: ${error.message}`)
    }
  }
  if (!b) fails(`${name}: its Safari can't be driven, only looked at`)
  try {
    if (b) console.log(JSON.stringify(b.capabilities))
    const driven = b && { ...b, ...itself }
    // (Turning it over and back puts away the tip that a new phone's Safari has over the page.)
    if (driven) await driven.go(`${origin}/blank`).then(() => driven.turn(true)).then(() => driven.turn(false)).catch((error) => console.log(`it can't be turned: ${error.message}`))
    const ran = await look(name, driven ?? itsOwn, false)
    await b?.close()
    if (ran && (!given.only || given.only.includes('used'))) {
      const corner = await starts().catch((error) => console.log(`where the page starts couldn't be found: ${error.message}`))
      await left(name, itsOwn)
      await touched(name, itsOwn, corner).catch((error) => console.log(`${name}, touched: couldn't be tried: ${error.message}`))
    }
    for (const [label, image] of pictures.splice(0)) picture(label, image)
    return ran
  } finally {
    await b?.close()
    listening.kill()
    if (wrong.length > faults) {
      try {
        aftermath()
      } catch (error) {
        console.log(`  no more is known: ${error.message}`)
      }
    }
    run('shutdown', udid)
    // (Or the next phone would have this one's window beside its own.)
    try {
      execFileSync('osascript', ['-e', 'quit application "Simulator"'], { timeout: 20_000, stdio: 'ignore' })
    } catch {}
  }

  /**
   * The page as the phone ages, and then, on the same phone as new, the page
   * without its script at the same ages, or the other way round (--order): each
   * opened twice. What befalls both is the phone's doing, or the Mac's, whose own
   * state is noted every five seconds.
   */
  async function aged() {
    const [first, second, last] = given.ages.split(',').map(Number)
    /** Sent to an address, which it may be too slow to say it has opened: how often it did is counted by the server. */
    const slowly = { ...itsOwn, go: (url) => itsOwn.go(url).catch((error) => console.log(`  at ${age().toFixed(0)} s, slow to open a page: ${error.message.split('\n')[0]}`)) }
    const comes = (then) => wait(Math.max(0, 1000 * (then - age())))
    for (const [turn, which] of given.order.split(',').entries()) {
      const what = which === 'hole' ? 'with the hole' : 'without its script'
      if (turn) {
        listening.kill()
        run('shutdown', udid)
        run('erase', udid)
        start()
      }
      const noted = []
      const note = setInterval(() => {
        const at = Date.now()
        execFile('sh', ['-c', 'ps -Ao pcpu=,comm= -r | head -4; sysctl -n vm.loadavg vm.swapusage kern.memorystatus_vm_pressure_level; memory_pressure -Q | tail -1'], { timeout: 60_000 }, (error, said) => {
          const [a, b, c, d, load, swap, pressure, free] = String(said).trim().split('\n').map((line) => line.trim().replace(/\s+/g, ' '))
          noted.push(`at ${age(at).toFixed(0)} s, told in ${Date.now() - at} ms: load ${load}; swap ${swap?.match(/used = (\S+)/)?.[1]}, pressure ${pressure}, ${free?.match(/\d+%/)?.[0]} free; ${[a, b, c, d].map((line) => line?.replace(/ \S.*\//, ' ')).join(', ')}`)
        })
      }, 5000)
      try {
        // (GitHub's Macs can be too busy with a phone just started for it to open its first page: it is asked again.)
        let probe
        for (let go = 1; !probe && go <= 5; go++) {
          await visit(slowly, '/probe')
          probe = await until(() => true, 60_000)
        }
        if (!probe) throw new Error('it opens no page at all')
        without = which === 'hole' ? '' : 'scripts'
        console.log(`${name}, ${what}, from ${age().toFixed(0)} s: ${JSON.stringify(probe)}`)
        software = SOFTWARE.test(probe?.renderer)
        // (A Mac with too much to do may take longer to start the phone than the first of these: they are all as much later then.)
        const late = Math.max(0, Math.ceil(age()) - first)
        if (late) console.log(`${name}, ${what}: ready ${late} s late, so opened as much later`)
        for (const [from, to] of [[first + late, second + late], [second + late, last + late]]) {
          await comes(from)
          await visit(slowly, '/')
          await comes(to)
          const said = asked.filter(([, one]) => one === '/heard').map(([when]) => age(when))
          const silent = [...said, to].map((when, i) => [when - (said[i - 1] ?? from), when]).toSorted(([a], [b]) => b - a)[0]
          console.log(`${name}, ${what}, opened at ${from} s: loaded ${loads} times: ${tabs(age)}; ${heard?.drawing ? 'draws' : 'NOT DRAWN'}, ${heard?.shown}; silent for ${silent?.[0].toFixed(1)} s at most, until ${silent?.[1].toFixed(1)}\n  ${heard?.second.map(([n]) => n).join(' ')} frames a second, worst gap ${Math.max(0, ...(heard?.second ?? []).map(([, gap]) => gap))} ms; contexts lost ${heard?.lost}; ${heard?.errors.join('; ')}\n  ${itself.memory()}`)
          if (loads !== 1) fails(`${name}, ${what}, opened at ${from} s: loaded ${loads} times`)
          if (Boolean(heard?.drawing) !== (which === 'hole')) fails(`${name}, ${what}, opened at ${from} s: ${heard?.drawing ? '' : 'not '}drawn`)
          run('io', udid, 'screenshot', '--type=png', join(tmpdir(), 'picture.png'))
          picture(`${name}-${what}-${from}s`.replaceAll(/\W+/g, '-'), smaller('', 'png'))
        }
      } finally {
        without = ''
        clearInterval(note)
        for (const line of noted) console.log(`  the Mac ${line}`)
        aftermath()
      }
    }
    // (While it is there: a finger, which finds out whether this Xcode has a Simulator.)
    const corner = await starts().catch((error) => console.log(`where the page starts couldn't be found: ${error.message}`))
    await visit(itsOwn, '/')
    await until((x) => x.first, 45_000)
    await touched(name, itsOwn, corner).catch((error) => console.log(`${name}, touched: couldn't be tried: ${error.message}`))
    for (const [label, image] of pictures.splice(0)) picture(label, image)
    return true
  }

  /** Left for another app, for longer than the ten seconds after which it lets go of what memory it can, and come back to. */
  async function left(label, it) {
    await visit(it, '/')
    await until((x) => x.first, 45_000)
    await wait(5000)
    pictures.push([`${label}-before-it-is-left`, await it.picture()])
    run('launch', udid, 'com.apple.Preferences')
    await wait(13_000)
    run('launch', udid, 'com.apple.mobilesafari')
    await wait(4000)
    const h = await until((x) => x.hid && x.drawing && x.shown === 'visible', 15_000)
    const well = h?.hid && h.drawing && h.shown === 'visible' && !h.errors.length
    reloaded(`${label}, left for another app and come back to`)
    console.log(`${label}, left for another app and come back to: ${well ? 'the hole' : `WRONG: ${fails(`${label}, left for another app and come back to: ${h?.drawing ? '' : 'not '}drawn, ${h?.shown}, hidden ${h?.hid} times, ${h?.errors}`)}`}`)
    pictures.push([`${label}-come-back-to`, await it.picture()])
  }

  /** Where the page starts on the phone's screen, without the driver, and how big that is: in the screen's pixels. */
  async function starts() {
    await visit(itsOwn, '/blank')
    const { size } = (await until((x) => x.size, 20_000)) ?? {}
    if (!size) throw new Error('nothing was heard of it')
    await wait(3000)
    run('io', udid, 'screenshot', '--type=png', join(tmpdir(), 'mark.png'))
    const png = readFileSync(join(tmpdir(), 'mark.png'))
    const [width, height] = [png.readUInt32BE(16), png.readUInt32BE(20)]
    const at = cornerIn(png.toString('base64'), size[0])
    if (!at) throw new Error('its mark is nowhere to be seen')
    console.log(`(the page starts at ${at} on its screen, of ${width}x${height})`)
    return { at, width, height }
  }

  /** Dragged and tapped by a finger, or as good as: the Mac's mouse, on the simulator's window (finger.js). */
  async function touched(label, it, corner) {
    const finger = async ([x, y], across) => {
      const { at, width, height } = corner
      const dot = width / heard.size[0]
      const args = [height / width, (at[0] + x * dot) / width, (at[1] + y * dot) / height, ...(across ? [(across * dot) / width] : [])]
      const said = execFileSync('osascript', ['-l', 'JavaScript', new URL('finger.js', import.meta.url).pathname, ...args.map(String)], { encoding: 'utf8', timeout: 30_000, stdio: 'pipe' })
      await wait(2500)
      console.log(`  a finger at ${args.map((one) => one.toFixed(3)).join(' ')}: ${said.trim().slice(0, 1500)}; the page's: ${heard.pressed ?? 'none'}`)
    }
    if (!corner || !heard?.link) throw new Error('nowhere to put a finger')
    onScreen()
    await wait(2000)
    // (By the sky, clear of the words and of Safari's bar.)
    await finger([0.25 * heard.size[0], 0.3 * heard.size[1]], 120)
    pictures.push([`${label}-dragged-by-a-finger`, await it.picture()])
    if (!heard.pressed) {
      execFileSync('screencapture', ['-x', join(tmpdir(), 'picture.png')], { timeout: 20_000 })
      pictures.push([`${label}-the-Mac-itself`, smaller('', 'png')])
      throw new Error('no finger reached the page')
    }
    console.log(`${label}, dragged by a finger: ${heard.turned ? 'the hole turns' : `WRONG: ${fails(`${label}: the hole doesn't turn with a finger`)}`}`)
    // (One that a link needs two of would be the page's fault: iOS takes the first for a hover, if it makes anything appear.)
    const before = followed
    let taps = 0
    while (followed === before && taps++ < 2) await finger(heard.link)
    console.log(`${label}, a link tapped by a finger: ${followed > before && taps < 2 ? 'followed' : `WRONG: ${fails(`${label}: a link is ${followed > before ? 'followed at the second tap' : 'not followed'}`)}`}`)
    pictures.push([`${label}-tapped`, await it.picture()])
  }
}

for (const which of given.browsers.split(',')) {
  const [, plain, name] = which.match(/^(plain )?(.*)$/)
  const [, version, model] = name.match(/^ios (\S+) (.+)$/) ?? []
  try {
    if (!(await (version ? phone(version, model) : drive(name, Boolean(plain))))) fails(`${which}: no WebGL to be had`)
  } catch (error) {
    console.log(fails(`${which}: ${error.message}`))
  }
}
// (Those of a browser that was lost, which on a Mac are JPEGs already.)
if (process.platform === 'darwin') for (const [label, image] of pictures) picture(label, image)
console.log(wrong.length ? `\nWRONG:\n${wrong.map((what) => `  ${what}`).join('\n')}` : '\nOK: everywhere it was looked at, whatever was done to it')
for (const one of [server, safe]) {
  one?.close()
  one?.closeAllConnections()
}
// (Not process.exit, which would cut off what the log has still to be given.)
process.exitCode = wrong.length ? 1 : 0
