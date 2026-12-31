// Pictures to characters by the rules of Lettermural's converter (src/letters.rs and src/glyphs.rs).
// Differences: levels follow the picture slowly instead of being set once for the whole video,
// and original colors are not reduced to 254.

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
export const TEXT = 0xf0eeea
export const BACK = 0x0b0b0b

const linear = v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
const LINEAR = Float32Array.from({ length: 256 }, (_, i) => linear(i / 255))

// Lightness and two color directions (Oklab by Björn Ottosson). Color as 0xRRGGBB.
function oklab(c) {
  const r = LINEAR[c >> 16], g = LINEAR[(c >> 8) & 255], b = LINEAR[c & 255]
  const l = Math.cbrt(0.41222146 * r + 0.53633255 * g + 0.051445995 * b)
  const m = Math.cbrt(0.2119035 * r + 0.6806995 * g + 0.10739696 * b)
  const s = Math.cbrt(0.08830246 * r + 0.28171885 * g + 0.6299787 * b)
  return [
    0.21045426 * l + 0.7936178 * m - 0.004072047 * s,
    1.9779985 * l - 2.4285922 * m + 0.4505937 * s,
    0.025904037 * l + 0.78277177 * m - 0.80867577 * s,
  ]
}

// Hardly counts light and shadow: a red coat stays red in the shade.
export function distance(a, b) {
  const p = oklab(a), q = oklab(b)
  const pl = Math.max(p[0], 0.2), ql = Math.max(q[0], 0.2)
  return Math.hypot(p[1] / pl - q[1] / ql, p[2] / pl - q[2] / ql) + 0.2 * Math.abs(p[0] - q[0])
}

// The characters already are light and dark, so a dark color is lifted.
function lifted(c) {
  const top = Math.max(0.02, (c >> 16) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255) ** -0.65
  const up = v => Math.min(255, Math.round(v * top))
  return (up(c >> 16) << 16) | (up((c >> 8) & 255) << 8) | up(c & 255)
}

function gap(a, b) {
  const r = (a >> 16) - (b >> 16), g = ((a >> 8) & 255) - ((b >> 8) & 255), l = (a & 255) - (b & 255)
  return 2 * r * r + 4 * g * g + 3 * l * l
}

// 2 x 4 squares or dots per cell; the number of a character is its pattern, bit 0 top left.
export function patterns(cw, ch, round) {
  const w = cw / 2, h = ch / 4, radius = Math.min(w, h) * 0.42
  const out = new Uint8Array(256 * cw * ch)
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
    const col = Math.floor((x * 2) / cw), row = Math.floor((y * 4) / ch)
    const far = Math.hypot(x + 0.5 - (col + 0.5) * w, y + 0.5 - (row + 0.5) * h)
    const ink = round ? Math.min(1, Math.max(0, radius + 0.5 - far)) * 255 : 255
    for (let p = 0; p < 256; p++) if ((p >> (row * 2 + col)) & 1) out[p * cw * ch + y * cw + x] = ink
  }
  return out
}

// Ink of each character in the 8 parts of its cell, 0 to 1.
export function measure(atlas, cw, ch) {
  const count = atlas.length / (cw * ch), all = new Float32Array(count * 8), most = new Float32Array(8).fill(1)
  for (let i = 0; i < atlas.length; i++) {
    const x = i % cw, y = Math.floor(i / cw) % ch
    all[Math.floor(i / (cw * ch)) * 8 + Math.floor((y * 4) / ch) * 2 + Math.floor((x * 2) / cw)] += atlas[i]
  }
  for (let i = 0; i < all.length; i++) most[i % 8] = Math.max(most[i % 8], all[i])
  return all.map((v, i) => v / most[i % 8])
}

export class Painter {
  // look: { set: 'ascii' | 'blocks' | 'dots', colors: 'plain' | 'original' | 'selective', contrast, pick, tolerance, accent }
  constructor(look, cols, rows, ink) {
    Object.assign(this, { look, cols, rows, ink })
    this.letters = new Uint8Array(cols * rows)
    this.colors = new Uint32Array(cols * rows).fill(TEXT)
    this.light = new Float32Array(cols * rows * 8)
    this.zones = new Float32Array(8)
    this.seen = new Uint8Array(cols * rows * 8)
    this.drawn = new Float64Array(cols * rows).fill(-1)
  }

  // pixels: RGBA of a picture with 2 x 4 points per cell.
  paint(pixels) {
    const { light, look, cols } = this, bins = new Uint32Array(256)
    for (let i = 0; i < light.length; i++) {
      light[i] = (0.2126 * pixels[i * 4] + 0.7152 * pixels[i * 4 + 1] + 0.0722 * pixels[i * 4 + 2]) / 255
      bins[Math.round(light[i] * 255)]++
    }
    this.level(bins, light.length)
    const gain = 1 / (this.high - this.low)
    for (let i = 0; i < light.length; i++) {
      const v = ((light[i] - this.low) * gain - 0.5) * look.contrast + 0.5
      light[i] = v < 0 ? 0 : v > 1 ? 1 : v
    }
    for (let i = 0; i < this.letters.length; i++) {
      const letter = look.set === 'ascii' ? this.letter(i) : this.pattern(i)
      this.letters[i] = letter
      this.colors[i] = letter ? this.color(this.average(pixels, i), this.colors[i]) : TEXT
    }
    return cols
  }

  // Darkest and lightest 2 % become black and white.
  level(bins, count) {
    const at = share => { let sum = 0, i = 0; while (i < 255 && (sum += bins[i]) <= count * share) i++; return i / 255 }
    let low = at(0.02), high = at(0.98)
    if (high - low <= 0.05) [low, high] = [0, 1]
    const step = this.high === undefined ? 1 : 0.05
    this.low = (this.low ?? 0) + (low - (this.low ?? 0)) * step
    this.high = (this.high ?? 0) + (high - (this.high ?? 0)) * step
  }

  average(pixels, i) {
    const w = this.cols * 2, at = Math.floor(i / this.cols) * 4 * w + (i % this.cols) * 2
    let r = 0, g = 0, b = 0
    for (let k = 0; k < 8; k++) {
      const p = (at + (k >> 1) * w + (k & 1)) * 4
      r += pixels[p]; g += pixels[p + 1]; b += pixels[p + 2]
    }
    return ((r >> 3) << 16) | ((g >> 3) << 8) | (b >> 3)
  }

  letter(i) {
    const { light, zones, ink, cols } = this, w = cols * 2, h = this.rows * 4
    const col = i % cols, row = Math.floor(i / cols)
    // Mixes letters alike in brightness by a fixed pattern, so soft areas form no bands.
    const mix = 1 + 0.5 * ((BAYER[(row % 4) * 4 + (col % 4)] + 0.5) / 16 - 0.5)
    for (let k = 0; k < 8; k++) {
      const x = col * 2 + (k & 1), y = row * 4 + (k >> 1), v = light[y * w + x]
      // Pushed down when a neighbor is brighter: crisp outlines.
      let most = v
      for (let yy = Math.max(0, y - 1); yy < Math.min(h, y + 2); yy++)
        for (let xx = Math.max(0, x - 1); xx < Math.min(w, x + 2); xx++) most = Math.max(most, light[yy * w + xx])
      zones[k] = most > 0 ? Math.min(1, ((v * v) / most) * mix) : 0
    }
    // The same as last time: the same letter.
    let same = true
    for (let k = 0; k < 8; k++) {
      const key = Math.round(zones[k] * 31)
      if (key !== this.seen[i * 8 + k]) { this.seen[i * 8 + k] = key; same = false }
    }
    if (same) return this.letters[i]
    let best = 0, least = Infinity, kept = 0
    for (let n = 0; n < ink.length / 8; n++) {
      let miss = 0
      for (let k = 0; k < 8; k++) miss += (ink[n * 8 + k] - zones[k]) ** 2
      if (n === this.letters[i]) kept = miss
      if (miss < least) [best, least] = [n, miss]
    }
    // Keeps the last letter unless another is clearly better: still things stay still.
    return kept < least * 1.25 + 0.01 ? this.letters[i] : best
  }

  pattern(i) {
    const { light, cols } = this, old = this.letters[i]
    let bits = 0
    for (let k = 0; k < 8; k++) {
      const x = (i % cols) * 2 + (k & 1), y = Math.floor(i / cols) * 4 + (k >> 1)
      const threshold = (BAYER[(y % 4) * 4 + (x % 4)] + 0.5) / 16 + ((old >> k) & 1 ? -0.015 : 0.015)
      if (light[y * cols * 2 + x] ** 1.6 > threshold) bits |= 1 << k
    }
    return bits
  }

  color(c, old) {
    const { colors, pick, tolerance, accent } = this.look
    if (colors === 'plain') return TEXT
    if (colors === 'original') { const up = lifted(c); return gap(up, old) < 150 ? old : up }
    return distance(c, pick) <= (old === accent ? tolerance * 1.1 : tolerance) ? accent : TEXT
  }
}

// Draws the characters that changed into the 32-bit points of a picture `width` wide.
export function draw(out, width, painter, atlas, cw, ch) {
  const { letters, colors, cols, drawn } = painter, back = 0xff0b0b0b
  for (let i = 0; i < letters.length; i++) {
    const now = letters[i] * 0x1000000 + colors[i]
    if (now === drawn[i]) continue
    drawn[i] = now
    const c = colors[i], r = c >> 16, g = (c >> 8) & 255, b = c & 255
    let from = letters[i] * cw * ch, to = Math.floor(i / cols) * ch * width + (i % cols) * cw
    for (let y = 0; y < ch; y++, to += width) for (let x = 0; x < cw; x++) {
      const ink = atlas[from++]
      out[to + x] = !ink ? back : (0xff000000 | ((11 + ((b - 11) * ink) / 255) << 16) | ((11 + ((g - 11) * ink) / 255) << 8) | (11 + ((r - 11) * ink) / 255)) >>> 0
    }
  }
}
