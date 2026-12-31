// The opening of the program (`Opening` in its src/tiles.rs) over the page, and the logo that breathes when pointed at.
// Everything is a function of time. Loaded in the head, so that the page is not seen before the opening covers it.
{
const root = document.documentElement
const BACK = '#0B0B0B', TEXT = '#F0EEEA', INK = '#F0384F', SURFACE = '#161513', DIVIDER = '#34312D', DARK = '#5F5B54'
const TONES = ['#F0EEEA', '#D8D4CD', '#C0BBB3', '#A8A39A', '#918C83', '#7A756D'], RAMP = ' .:-=+*#%@'
const FULL = 2, BRIEF = 0.55, HOLE = 1.6
// The logo: 10 x 14 cells, a post that dissolves toward its top and a foot in ink.
const MARK = ['#.#.', '....', '#.#.', '....', '#.#.', '.#.#', '#.#.', '.#.#'], SOLID = 8, WIDE = 10, HIGH = 14, POST = 4, FOOT = 10
// The name, cut out of the foot: width of a letter, then its openings, in sixths of a cell.
const L = [13, [5, 0, 8, 18]], E = [13, [5, 5, 8, 3], [5, 16, 8, 3]], T = [13, [0, 6, 4, 18], [9, 6, 4, 18]]
const R = [15, [5, 5, 5, 4], [5, 14, 5, 10], [13, 0, 2, 2], [13, 10, 2, 3]], M = [18, [5, 7, 2, 17], [11, 7, 2, 17], [8, 0, 2, 4]]
const U = [15, [5, 0, 5, 18]], A = [16, [5, 6, 6, 4], [5, 15, 6, 9], [0, 0, 3, 3], [13, 0, 3, 3]]
const NAME = [L, E, T, T, E, R, M, U, R, A, L], NAME_WIDE = NAME.reduce((sum, l) => sum + l[0], 0) / 6

const clamp = v => Math.min(1, Math.max(0, v)), part = (t, a, b) => clamp((t - a) / (b - a)), mix = (a, b, p) => a + (b - a) * p
const ease = (p, power) => 1 - (1 - clamp(p)) ** power
const hash = (a, b) => {
  let h = (Math.imul(a + 7, 73856093) ^ Math.imul(b + 3, 19349663)) >>> 0
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0
  return ((h ^ (h >>> 16)) & 255) / 256
}
// Draws in cells from a place, always on whole pixels.
const pen = (g, { x, y, cell }) => (a, b, w, h, color) => {
  const left = Math.round(x + a * cell), top = Math.round(y + b * cell)
  g.fillStyle = color
  g.fillRect(left, top, Math.max(1, Math.round(x + (a + w) * cell) - left), Math.max(1, Math.round(y + (b + h) * cell) - top))
}
const row = (box, r) => [...MARK[r]].forEach((v, c) => { if (v === '#') box(c, r, 1, 1, TEXT) })

/** One picture of the opening. `home` is the place of the logo in the page, all sizes in real pixels. */
function draw(g, w, h, scale, home, t, brief) {
  if (brief) t += FULL - BRIEF
  const s = Math.round(Math.min(64 * scale, Math.max(28 * scale, w / 27))), cols = Math.ceil(w / s), rows = Math.ceil(h / s)
  const cell = Math.min(s / 2, w * 0.86 / (POST + NAME_WIDE), h * 0.8 / HIGH)
  const left = Math.round((w - (brief ? WIDE : POST + NAME_WIDE) * cell) / 2), top = Math.round((h - HIGH * cell) / 2)
  const go = ease(part(t, 1.53, 1.82), 2.6), back = brief ? 1 : ease(part(t, 1.45, 1.55), 2.2), foot = mix(NAME_WIDE, WIDE - POST, back)
  const box = pen(g, { x: mix(left, home.x, go), y: mix(top, home.y, go), cell: mix(cell, home.cell, go) })
  g.fillStyle = BACK; g.fillRect(0, 0, w, h)
  if (!brief) field()
  if (t >= HOLE) ring()
  mark()

  // Three single tiles, a pause, then a flood of characters. The first tile lies where the post will stand.
  function field() {
    const tile = (x, y, color) => { g.fillStyle = color; g.fillRect(x * s, y * s, s - 1, s - 1) }
    const ax = Math.floor((left + cell) / s), ay = Math.floor((top + 12 * cell) / s)
    if (t <= 0.32) {
      if (t >= 0.04) tile(ax, ay, TEXT)
      if (t >= 0.14) tile(ax + 1, ay - 1, TEXT)
      if (t >= 0.24) tile(Math.floor(cols * 0.78), Math.floor(rows * 0.2), TEXT)
      return
    }
    // No characters beside logo and name, until these fly away.
    const near = (x, y, wide, from) => (x + 1) * s > left - cell && x * s < left + (wide + 1) * cell && (y + 1) * s > top + (from - 1) * cell && y * s < top + (HIGH + 1) * cell
    const quiet = (x, y) => go > 0 ? false : back > 0 ? near(x, y, POST + foot, 0) : t > 0.7 && near(x, y, POST, 0) || t > 0.8 && near(x, y, POST + foot, FOOT)
    const far = Math.hypot(Math.max(ax, cols - ax), Math.max(ay, rows - ay)) + 2, front = ease(part(t, 0.32, 0.72), 1.5) * far
    g.font = `700 ${Math.round(s * 0.6)}px Consolas,"Cascadia Mono",Menlo,"DejaVu Sans Mono",monospace`; g.textAlign = 'center'; g.textBaseline = 'middle'
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const since = front - Math.hypot(x - ax, y - ay) - hash(x, y) * 1.6
      if (since < 0 || quiet(x, y)) continue
      if (since < 1.3 && front < far) { tile(x, y, INK); continue }
      tile(x, y, SURFACE)
      const light = clamp(1.1 - Math.hypot((x / cols - 0.5) * 1.5, (y / rows - 0.5) * 1.7) + (hash(x, y + 40) - 0.5) * 0.35)
      g.fillStyle = light > 0.75 ? TONES[5] : light > 0.45 ? DARK : DIVIDER
      g.fillText(RAMP[Math.floor(light * 9.9)], x * s + s / 2, y * s + s / 2)
    }
  }

  // The hole opens where the logo has its place and leaves the page behind.
  function ring() {
    const cx = (home.x + 5 * home.cell) / s, cy = (home.y + 7 * home.cell) / s
    const reach = ease(part(t, HOLE, FULL), 1.4) * (Math.hypot(Math.max(cx, cols - cx), Math.max(cy, rows - cy)) + 4)
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const open = reach - Math.hypot(x + 0.5 - cx, y + 0.5 - cy) - hash(x, y) * 1.4
      if (open < 0) continue
      g.clearRect(x * s, y * s, s, s)
      if (open >= 2.2) continue
      const kind = hash(x, y + 90), gap = Math.round(s * (open < 1 ? 0.12 : 0.03)), side = s - 1 - 2 * gap, l = x * s + gap, o = y * s + gap
      if (open < 1) { g.fillStyle = BACK; g.fillRect(x * s, y * s, s, s) }
      g.fillStyle = kind < 0.2 ? INK : TONES[2 + Math.floor(kind * 4)]
      if (kind < 0.2 && open < 1) g.fillRect(l, o, side, side)
      else { g.fillRect(l, o, side, 1); g.fillRect(l, o + side - 1, side, 1); g.fillRect(l, o, 1, side); g.fillRect(l + side - 1, o, 1, side) }
    }
  }

  // The post shoots up, sinks and leaves its loose squares behind; the foot shoots across, is the name, and draws together.
  function mark() {
    const up = ease(part(t, 0.62, 0.76), 1.8), low = part(t, 0.76, 0.96), above = -top / cell - 1, below = (h - top) / cell
    if (up <= 0) return
    if (low <= 0) {
      const wide = t < 0.7 ? 1 : POST, high = (h / cell + 2) * up
      box((POST - wide) / 2, below - high, wide, high, TEXT)
    } else {
      const from = mix(above, SOLID, ease(low, 1.8)), to = mix(below, HIGH, ease(low / 0.6, 2.2))
      box(0, from, POST, to - from, TEXT)
      for (let r = Math.floor(above); r < SOLID && r + 1 <= from; r++) {
        if (r >= 0) row(box, r)
        else if (low < 1 && r % 2 === 0 && (r + 20) / 20 > (low - 0.6) * 2) { box(0, r, 1, 1, TEXT); box(2, r, 1, 1, TEXT) }
      }
    }
    const out = ease(part(t, 0.78, 0.88), 2.2), come = ease(part(t, 0.88, 1), 2.2), across = (w - left) / cell - POST
    if (out <= 0) return
    const high = t < 0.84 ? 1 : 4
    box(POST, FOOT + (4 - high) / 2, t < 0.88 ? across * out : mix(across, foot, come), high, INK)
    if (brief || come < 1 || back > 0) return
    let x = POST
    NAME.forEach(([wide, ...holes], i) => {
      if (t <= 1 + i * 0.012) return
      for (const [a, b, c, d] of holes) box(x + a / 6, FOOT + b / 6, c / 6, d / 6, BACK)
      box(x, FOOT, 0.16, 4, BACK)
      x += wide / 6
    })
  }
}

/** The logo breathes once: its loose squares flow up by two cells, then it stands as before. */
function breathe(g, { x, y }, cell, t) {
  const box = pen(g, { x: x + 3 * cell, y: y + cell, cell }), d = 2 * ease(t / 0.5, 1.6) % 2
  const small = (c, r, z) => { if (z > 0) box(c + (1 - z) / 2, r + (1 - z) / 2, z, z, TEXT) }
  g.fillStyle = BACK; g.fillRect(0, 0, g.canvas.width, g.canvas.height)
  for (const c of [0, 2]) for (let r = d > 0 ? 8 : 6; r >= 0; r -= 2) small(c, Math.max(r - d, 0), r < d ? 1 + r - d : 1)
  for (const c of [1, 3]) for (const r of [9, 7, 5]) small(c, r - d, r - d < 5 ? clamp((r - d - 3) / 2) : 1)
  box(0, SOLID, POST, HIGH - SOLID, TEXT); box(POST, FOOT, WIDE - POST, 4, INK)
}

const still = matchMedia('(prefers-reduced-motion:reduce)')
// Nothing is stored about the visitor: the short form is for a reload, the way back and a link to a part of the page.
const brief = location.hash !== '' || performance.getEntriesByType('navigation')[0]?.type !== 'navigate'
if (!still.matches) root.classList.add('covered', 'opening')

document.addEventListener('DOMContentLoaded', () => {
  const brand = document.querySelector('.brand'), logo = brand.querySelector('img')
  const surface = parent => {
    const c = document.createElement('canvas')
    c.setAttribute('aria-hidden', 'true'); parent.append(c)
    return c
  }
  const resize = (c, w, h) => { if (c.width !== w || c.height !== h) { c.width = w; c.height = h } }

  if (root.classList.contains('opening')) open()
  function open() {
    const canvas = surface(document.body), g = canvas.getContext('2d'), stop = new AbortController()
    canvas.className = 'opening-picture'
    const end = () => { stop.abort(); canvas.remove(); root.classList.replace('opening', 'typing'); root.classList.remove('covered') }
    for (const kind of ['keydown', 'pointerdown', 'wheel', 'touchmove', 'dragenter']) addEventListener(kind, end, { signal: stop.signal, passive: true })
    if (!g) return end()
    let t = 0, last
    requestAnimationFrame(function frame(now) {
      if (stop.signal.aborted) return
      // A slow picture makes the opening longer, it does not skip a part.
      t += Math.min(0.05, (now - (last ?? now)) / 1000); last = now
      const scale = devicePixelRatio, at = logo.getBoundingClientRect(), cell = at.width / 16 * scale
      // The logo is not in view, as on a phone further down the page: nothing to fly to.
      if (t >= (brief ? BRIEF : FULL) || at.bottom <= 0) return end()
      resize(canvas, Math.round(canvas.clientWidth * scale), Math.round(canvas.clientHeight * scale))
      draw(g, canvas.width, canvas.height, scale, { x: at.x * scale + 3 * cell, y: at.y * scale + cell, cell }, t, brief)
      root.classList.remove('covered')
      requestAnimationFrame(frame)
    })
  }

  document.querySelector('.typed')?.addEventListener('animationend', e => { if (e.animationName === 'blink') root.classList.remove('typing') })

  let breath
  const wake = () => {
    if (breath || still.matches || root.classList.contains('opening')) return
    const canvas = breath = surface(brand), g = canvas.getContext('2d')
    let start
    requestAnimationFrame(function frame(now) {
      const t = (now - (start ??= now)) / 1000
      if (t >= 0.5) { canvas.remove(); breath = null; return }
      resize(canvas, Math.round(32 * devicePixelRatio), Math.round(32 * devicePixelRatio))
      // The logo of the page may start between two pixels, where a canvas would be blurred.
      const at = logo.getBoundingClientRect(), past = v => v * devicePixelRatio - Math.round(v * devicePixelRatio)
      canvas.style.translate = `${-past(at.x) / devicePixelRatio}px ${-past(at.y) / devicePixelRatio}px`
      breathe(g, { x: past(at.x), y: past(at.y) }, at.width / 16 * devicePixelRatio, t)
      requestAnimationFrame(frame)
    })
  }
  brand.addEventListener('pointerenter', wake); brand.addEventListener('focus', wake)
})
}
