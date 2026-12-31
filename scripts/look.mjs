/**
 * What a visitor sees of a page, by a screenshot's pixels: whether the name, the
 * line under it and the links are there, whole, light on dark, and able to be
 * pressed, and whether there is a background behind them. What a page says of
 * itself wouldn't do: a word can be in it, and be dark on dark, or under
 * something. For scripts/check-renderers.mjs, and tools/black-hole/systems.mjs.
 *
 * A page is asked a function, with something to give it, and gives what that
 * returns; and shoot gives its picture, a PNG in base 64. If the page doesn't
 * start in the picture's corner, as on an iPhone, origin says where it does.
 */
/* oxlint-disable no-await-in-loop -- a look at a time, on purpose */
import { inflateSync } from 'node:zlib'

const wait = (ms) => new Promise((later) => setTimeout(later, ms))

/**
 * Run in a page before its own script. The black hole's sky, which it paints on a
 * cube a tile at a time, takes a CPU most of a minute: one tile in 16 will do.
 * (Each is two draws, and the first tile's first comes before any is known to be
 * the sky's.)
 */
export function lessSky() {
  if (!window.WebGL2RenderingContext) return
  const { prototype } = WebGL2RenderingContext
  const { framebufferTexture2D, drawArrays } = prototype
  let sky = false
  let tile = 0
  prototype.framebufferTexture2D = function (...all) {
    sky = all[2] >= 0x8515 && all[2] <= 0x851a
    return framebufferTexture2D.apply(this, all)
  }
  prototype.drawArrays = function (...all) {
    if (!sky || ++tile % 32 < 2) drawArrays.apply(this, all)
  }
}

/**
 * Scrolls to the nth of the page's words and marks, or to its top, and says where
 * each of them is: its box, or its text's; whether that is all on the screen, the
 * page not having gone sideways to show it; and whether a press in the middle of
 * it would follow the link that it is part of. And what stands before the
 * background.
 */
const lie = (n) => {
  const { clientWidth, clientHeight } = document.documentElement
  const things = [...document.querySelectorAll('.hero__wordmark, .hero__tagline, .link__icon, .link__label, .link__detail')]
  if (n < 0) scrollTo(0, 0)
  else things[n]?.scrollIntoView({ block: 'center', behavior: 'instant' })
  return JSON.stringify({
    screen: [0, 0, clientWidth, clientHeight],
    across: innerWidth,
    over: document.documentElement.scrollWidth - clientWidth,
    things: things.map((thing) => {
      const text = document.createRange()
      text.selectNodeContents(thing)
      const { left, top, right, bottom } = (thing.matches('.hero__tagline, .link__label, .link__detail') ? text : thing).getBoundingClientRect()
      const link = thing.closest('a')
      return {
        what: `${link ? `${link.querySelector('.link__label')?.textContent}'s` : 'the'} ${thing.getAttribute('class').split('__')[1]}`,
        box: [left, top, right, bottom],
        // (A browser draws a sign of its own where a picture hasn't come.)
        there: thing.naturalWidth !== 0,
        whole: right > left && bottom > top && scrollX === 0 && left >= 0 && top >= 0 && right <= clientWidth && bottom <= clientHeight,
        leads: !link || document.elementFromPoint((left + right) / 2, (top + bottom) / 2)?.closest('a') === link,
      }
    }),
    front: [...document.querySelectorAll('.hero, .link, .controls')].map((e) => {
      const { left, top, right, bottom } = e.getBoundingClientRect()
      return [left, top, right, bottom]
    }),
  })
}

/** A screenshot's pixels: how light each is, from 0 to 1, as light is measured. (A PNG, eight bits a channel, or on a Mac sixteen, of which the first eight do.) */
export function pixels(base64) {
  const png = Buffer.from(base64, 'base64')
  const width = png.readUInt32BE(16)
  const height = png.readUInt32BE(20)
  const deep = png[24] / 8
  const size = deep * { 2: 3, 6: 4 }[png[25]]
  if (!(deep === 1 || deep === 2) || !size || png[28]) throw new Error('a screenshot of a kind not looked for')
  const data = []
  for (let at = 8, long; at < png.length; at += 12 + long) {
    long = png.readUInt32BE(at)
    if (png.toString('latin1', at + 4, at + 8) === 'IDAT') data.push(png.subarray(at + 8, at + 8 + long))
  }
  const raw = inflateSync(Buffer.concat(data))
  const row = width * size
  const out = Buffer.alloc(row * height)
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (row + 1)]
    for (let x = 0; x < row; x++) {
      const at = y * row + x
      const left = x < size ? 0 : out[at - size]
      const up = y ? out[at - row] : 0
      const corner = x < size || !y ? 0 : out[at - row - size]
      const near = left + up - corner
      const [a, b, c] = [Math.abs(near - left), Math.abs(near - up), Math.abs(near - corner)]
      out[at] = raw[at + y + 1] + [0, left, up, (left + up) >> 1, a <= b && a <= c ? left : b <= c ? up : corner][filter]
    }
  }
  const linear = Float32Array.from({ length: 256 }, (_, v) => (v <= 10 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4))
  const light = new Float32Array(width * height)
  for (let i = 0; i < light.length; i++) light[i] = 0.2126 * linear[out[i * size]] + 0.7152 * linear[out[i * size + deep]] + 0.0722 * linear[out[i * size + 2 * deep]]
  return { width, height, light }
}

/**
 * How much of the background has light in it, at the least, by what it should
 * be: the picture of the hole about a third, the hole itself about 3%, in so small
 * a window; and its opening stars, alone, 0.06% there and 0.15% on a screen of
 * any size.
 */
const LIGHT = { picture: 0.1, hole: 0.005, stars: 0.0003 }
/** How many words and marks a page has: the name, the line under it, and three for each link. */
const THINGS = 11

/** Whether a pixel is in a box, or as good as. */
const within = ([left, top, right, bottom]) => (x, y) => x >= left - 2 && x < right + 2 && y >= top - 2 && y < bottom + 2
/**
 * What is wrong with what a page shows, by the pixels of a screenshot: a word or
 * a mark that can't be seen, whole and light on dark, or a link that can't be
 * pressed; or a background that is one flat colour, or not what it should be.
 */
async function amiss(page, background) {
  const found = new Set()
  const faults = []
  for (let n = -1; n < THINGS; n++) {
    if (found.has(n)) continue
    const { screen, across, over, things, front } = JSON.parse((await page.ask(lie, n)) ?? '{"things":[]}')
    if (things.length !== THINGS) return [`it has ${things.length} words and marks, not ${THINGS}`]
    const { width, height, light } = pixels(await page.shoot())
    const sharp = width / across // pixels to each of the page's
    const [aside, down] = (await page.origin?.()) ?? [0, 0]
    /** The light of the pixels in a box, those within any of the others left out. */
    const lights = (box, others = []) => {
      const [left, top, right, bottom] = box.map((side, i) => side * sharp + (i % 2 ? down : aside))
      const all = []
      for (let y = Math.round(top); y < Math.min(bottom, height); y++) for (let x = Math.round(left); x < Math.min(right, width); x++) if (!others.some((other) => other((x - aside) / sharp, (y - down) / sharp))) all.push(light[y * width + x])
      return all
    }
    if (n < 0) {
      if (over > 0) faults.push(`it scrolls sideways, by ${over} pixels`)
      const behind = lights(screen, front.map(within)).toSorted((a, b) => a - b)
      const middling = behind[behind.length >> 1]
      const lit = behind.filter((v) => v > middling + 0.01).length / behind.length
      if (!(lit > LIGHT[background])) faults.push(`its background has light in ${(100 * lit).toFixed(2)}% of it, too little for the ${background}`)
    }
    for (const [i, { what, box, there, whole, leads }] of things.entries()) {
      if (found.has(i) || (!whole && i !== n)) continue
      const all = lights(box)
      const lit = all.filter((v) => v > 0.3).length / all.length
      found.add(i)
      if (!there) faults.push(`${what} hasn't come`)
      else if (!whole) faults.push(`${what} isn't all on the screen`)
      else if (!(lit > 0.04 && lit < 0.8)) faults.push(`${what} can't be seen: ${(100 * lit).toFixed(1)}% of it is light`)
      else if (!leads) faults.push(`${what} is under something, and can't be pressed`)
    }
  }
  return faults
}
/** What is still wrong once the page has had time to come up. */
export async function looks(page, background) {
  let faults
  for (const end = Date.now() + 20_000; (faults = await amiss(page, background)).length && Date.now() < end; ) await wait(250)
  return faults
}
