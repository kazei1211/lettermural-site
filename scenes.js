// Three moving pictures drawn by code, 1600 x 900. The middle 720 are all a phone shows.
const TAU = Math.PI * 2
const noise = (x, y) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n) }
const soft = (x, y) => {
  const i = Math.floor(x), j = Math.floor(y), u = (x - i) ** 2 * (3 - 2 * (x - i)), v = (y - j) ** 2 * (3 - 2 * (y - j))
  const a = noise(i, j), b = noise(i + 1, j), c = noise(i, j + 1), d = noise(i + 1, j + 1)
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
}
const fade = (g, x0, y0, x1, y1, ...stops) => {
  const f = g.createLinearGradient(x0, y0, x1, y1)
  stops.forEach(([at, c]) => f.addColorStop(at, c))
  return f
}
const shape = (g, color, ...points) => {
  g.fillStyle = color; g.beginPath(); points.forEach(([x, y]) => g.lineTo(x, y)); g.fill()
}

function lighthouse(g, t) {
  const lamp = [830, 144]
  g.fillStyle = fade(g, 0, 0, 0, 640, [0, '#04060d'], [0.7, '#080e1a'], [1, '#111c2c'])
  g.fillRect(0, 0, 1600, 900)
  for (let i = 0; i < 90; i++) {
    const blink = 0.55 + 0.45 * Math.sin(t * (0.6 + noise(i, 3)) + i)
    g.fillStyle = `rgba(225,232,245,${blink * (0.4 + 0.6 * noise(i, 4))})`
    const s = 2 + 4 * noise(i, 5)
    g.fillRect(noise(i, 1) * 1600, noise(i, 2) * 520, s, s)
  }
  g.fillStyle = '#e9e4d2'; g.beginPath(); g.arc(520, 430, 62, 0, TAU); g.fill()
  g.fillStyle = '#c9c3b0'
  for (const [x, y, r] of [[498, 410, 14], [540, 450, 18], [536, 404, 8]]) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill() }

  // Sea: rows of small crests, brighter under the moon.
  g.fillStyle = fade(g, 0, 620, 0, 900, [0, '#0e1828'], [1, '#05080f']); g.fillRect(0, 620, 1600, 280)
  for (let row = 0; row < 15; row++) {
    const y = 628 + row * row * 1.25 + row * 2, step = 26 + row * 7
    for (let i = -1; i < 1600 / step + 1; i++) {
      const x = i * step + (row % 2) * step * 0.5 + Math.sin(t * 0.5 + row) * 12
      const lift = Math.sin(x * 0.012 + t * 1.3 + row * 1.7) + Math.sin(x * 0.031 - t * 0.9 + row)
      if (lift < 0.2) continue
      const moon = Math.exp(-(((x - 520) / (60 + row * 14)) ** 2))
      g.fillStyle = `rgba(${190 + moon * 50},${205 + moon * 25},225,${Math.min(1, lift * (0.12 + moon * 0.5))})`
      g.fillRect(x, y - lift * 3, step * 0.62, 2.5 + row * 0.35)
    }
  }

  // The beam turns: its length and light follow the angle.
  const a = t * 0.75
  for (const turn of [a, a + Math.PI]) {
    const side = Math.cos(turn), near = 0.5 + 0.5 * Math.sin(turn), x = lamp[0] + side * 1500, wide = 60 + 90 * Math.abs(side)
    g.fillStyle = fade(g, lamp[0], 0, x || 1, 0, [0, `rgba(255,240,200,${0.5 + near * 0.3})`], [0.45, 'rgba(255,236,190,.16)'], [1, 'rgba(255,236,190,0)'])
    g.beginPath(); g.moveTo(...lamp); g.lineTo(x, lamp[1] - wide - 20); g.lineTo(x, lamp[1] + wide); g.fill()
  }

  shape(g, '#10151c', [470, 720], [560, 668], [640, 652], [700, 610], [790, 590], [900, 594], [980, 640], [1060, 650], [1180, 716], [1240, 760], [430, 760])
  shape(g, '#3a444f', [640, 652], [700, 610], [790, 590], [810, 612], [740, 640], [700, 672])
  shape(g, '#2a323c', [900, 594], [980, 640], [1060, 650], [1000, 668], [930, 640])

  // Tower in white and red, light from the moon side.
  g.save(); g.translate(830, 600); g.scale(1.35, 1.35); g.translate(-830, -600)
  const at = y => { const p = (y - 320) / 280; return 38 + p * 24 }
  for (let i = 0; i < 5; i++) {
    const y0 = 320 + i * 56, y1 = y0 + 56, w0 = at(y0), w1 = at(y1)
    g.fillStyle = i % 2
      ? fade(g, 830 - w1, 0, 830 + w1, 0, [0, '#ff4a5c'], [0.45, '#ee2a40'], [1, '#7d0c1c'])
      : fade(g, 830 - w1, 0, 830 + w1, 0, [0, '#fbf8f0'], [0.45, '#dcd8cc'], [1, '#5e5d5a'])
    g.beginPath(); g.moveTo(830 - w0, y0); g.lineTo(830 + w0, y0); g.lineTo(830 + w1, y1); g.lineTo(830 - w1, y1); g.fill()
  }
  g.fillStyle = '#10141a'; g.fillRect(822, 410, 16, 24); g.fillRect(818, 556, 24, 44)
  g.fillStyle = '#c9c5b8'; g.fillRect(776, 306, 108, 14)
  g.fillStyle = '#fff3cf'; g.fillRect(804, 232, 52, 74)
  g.fillStyle = '#20262e'; for (const x of [804, 828, 852]) g.fillRect(x, 232, 4, 74)
  shape(g, '#f23046', [792, 232], [830, 186], [868, 232])
  g.restore()
  const flash = Math.max(0, Math.sin(a), Math.sin(a + Math.PI)) ** 6
  const glow = g.createRadialGradient(...lamp, 4, ...lamp, 110)
  glow.addColorStop(0, `rgba(255,246,214,${0.6 + 0.4 * flash})`); glow.addColorStop(1, 'rgba(255,246,214,0)')
  g.fillStyle = glow; g.beginPath(); g.arc(...lamp, 110, 0, TAU); g.fill()
}

const ball = 240, around = 720
let globe
// The surface is drawn once as a flat map; each picture only looks up which part is turned to us.
function make() {
  globe = document.createElement('canvas'); globe.width = globe.height = ball
  globe.g = globe.getContext('2d'); globe.data = globe.g.createImageData(ball, ball)
  globe.map = new Uint8Array(around * ball * 3); globe.spots = []
  for (let y = 0; y < ball; y++) {
    const v = (y + 0.5) / ball * 2 - 1
    for (let x = 0; x < around; x++) {
      // Two maps faded into each other, so that the ends meet.
      const lon = x / around * TAU, share = x / around
      const flow = l => soft(l * 3 + 40, v * 7 + 9) * 0.5 + soft(l * 9 + 40, v * 22) * 0.25
      const band = 0.5 + 0.5 * Math.sin(v * 17 + (flow(lon) * (1 - share) + flow(lon - TAU) * share) * 3.2)
      const storm = Math.max(0, 1 - Math.hypot((lon - 1.2) / 0.5, (v - 0.27) / 0.17)) ** 0.6
      ;[[150, 244, 226], [104, 226, 40], [78, 196, 34]].forEach(([low, high, red], i) => { globe.map[(y * around + x) * 3 + i] = (low + (high - low) * band) * (1 - storm) + red * storm })
    }
    for (let x = 0; x < ball; x++) {
      const u = (x + 0.5) / ball * 2 - 1, r = u * u + v * v
      if (r > 1) continue
      const z = Math.sqrt(1 - r), light = Math.max(0, -u * 0.62 - v * 0.38 + z * 0.68) ** 0.8 + 0.02
      globe.spots.push([(y * ball + x) * 4, y * around, Math.atan2(u, z) / TAU * around + around, light])
    }
  }
}
function planet(g, t) {
  g.fillStyle = '#05060a'; g.fillRect(0, 0, 1600, 900)
  for (let i = 0; i < 130; i++) {
    g.fillStyle = `rgba(230,235,245,${0.25 + 0.75 * noise(i, 7) ** 2})`
    const s = 2 + 5 * noise(i, 8) ** 3
    g.fillRect(noise(i, 9) * 1600, noise(i, 6) * 900, s, s)
  }
  if (!globe) make()
  const d = globe.data.data, turn = (t * 0.25 / TAU * around) % around
  for (const [to, row, at, light] of globe.spots) {
    const from = (row + Math.floor(at + turn) % around) * 3
    for (let i = 0; i < 3; i++) d[to + i] = globe.map[from + i] * light
    d[to + 3] = 255
  }
  globe.g.putImageData(globe.data, 0, 0)
  const ring = half => {
    g.save(); g.translate(800, 450); g.rotate(-0.28); g.beginPath(); g.rect(-900, half ? 0 : -300, 1800, 300); g.clip()
    for (const [r, w, c] of [[395, 26, '#8d8371'], [440, 46, '#cfc4ab'], [490, 14, '#6d6557'], [520, 22, '#a99d86']]) {
      g.strokeStyle = c; g.lineWidth = w * 0.6; g.beginPath(); g.ellipse(0, 0, r, r * 0.24, 0, 0, TAU); g.stroke()
    }
    g.restore()
  }
  ring(false)
  g.drawImage(globe, 520, 170, 560, 560)
  ring(true)
  const m = t * 0.22, mx = 800 + Math.cos(m) * 330, my = 180 - Math.sin(m) * 50
  if (Math.sin(m) < 0.6) { g.fillStyle = fade(g, mx - 26, 0, mx + 26, 0, [0, '#efeae0'], [1, '#2b2a28']); g.beginPath(); g.arc(mx, my, 26, 0, TAU); g.fill() }
}

function fish(g, t, size, phase, patches) {
  const path = s => [800 + Math.sin(s * 0.42 + phase) * 270, 450 + Math.sin(s * 0.84 + phase * 1.7) * 235]
  const spine = [], n = 46
  for (let i = 0; i <= n; i++) {
    const u = i / n, s = t - u * 1.55 * size, [x, y] = path(s), [ax, ay] = path(s + 0.02)
    const a = Math.atan2(ay - y, ax - x), sway = Math.sin(t * 5 - u * 5 + phase) * 26 * u * u * size
    spine.push({ x: x - Math.sin(a) * sway, y: y + Math.cos(a) * sway, a, u, r: size * 58 * Math.sin(Math.PI * Math.min(1, u * 0.86 + 0.13)) ** 0.8 })
  }
  const fin = (i, side, long, back) => {
    const p = spine[i], flap = 0.25 * Math.sin(t * 3 + phase + side)
    g.save(); g.translate(p.x, p.y); g.rotate(p.a + side * (back + flap)); g.fillStyle = 'rgba(214,222,232,.6)'
    g.beginPath(); g.ellipse(0, 0, long * size, 20 * size, 0, 0, TAU); g.restore()
    g.save(); g.translate(p.x + Math.cos(p.a + side * back) * long * size * 0.8, p.y + Math.sin(p.a + side * back) * long * size * 0.8)
    g.rotate(p.a + side * (back + flap)); g.beginPath(); g.ellipse(0, 0, long * size * 0.75, 20 * size, 0, 0, TAU); g.fill(); g.restore()
  }
  fin(9, 1, 74, 2.1); fin(9, -1, 74, 2.1); fin(26, 1, 46, 2.4); fin(26, -1, 46, 2.4)
  const end = spine[n], tail = spine[n - 7], wave = Math.sin(t * 5 - 6 + phase) * 0.35
  for (const side of [-1, 1]) {
    const a = end.a + Math.PI + wave + side * 0.42
    shape(g, 'rgba(226,230,236,.8)', [tail.x, tail.y], [end.x + Math.cos(a) * 130 * size, end.y + Math.sin(a) * 130 * size], [end.x + Math.cos(a - side * 0.4) * 70 * size, end.y + Math.sin(a - side * 0.4) * 70 * size])
  }
  for (const [grow, up, tone] of [[1, 0, 0.62], [0.82, 5, 0.86], [0.5, 12, 1]])
    for (let i = n; i >= 0; i--) {
      const p = spine[i], red = patches.some(([a, b]) => p.u >= a && p.u <= b)
      const c = red ? [240, 36, 52] : [246, 242, 232]
      g.fillStyle = `rgb(${c.map(v => v * tone)})`
      g.beginPath(); g.arc(p.x - up * size * 0.5, p.y - up * size, p.r * grow, 0, TAU); g.fill()
    }
  const head = spine[3]
  g.fillStyle = '#0a0c10'
  for (const side of [-1, 1]) { g.beginPath(); g.arc(head.x - Math.sin(head.a) * side * 26 * size, head.y + Math.cos(head.a) * side * 26 * size, 6 * size, 0, TAU); g.fill() }
}

function koi(g, t) {
  g.fillStyle = '#071017'; g.fillRect(0, 0, 1600, 900)
  // Light on the ground of the pond.
  g.lineCap = 'round'
  for (let i = 0; i < 15; i++) {
    g.strokeStyle = `rgba(120,165,175,${0.1 + 0.12 * noise(i, 2)})`; g.lineWidth = 7 + 9 * noise(i, 3)
    g.beginPath()
    for (let x = -20; x <= 1620; x += 40) g.lineTo(x, i * 66 + Math.sin(x * 0.011 + t * 0.7 + i * 2) * 24 + Math.sin(x * 0.027 - t * 0.5 + i) * 14)
    g.stroke()
  }
  fish(g, t * 0.8 + 20, 0.8, 3.4, [[0.3, 0.52], [0.74, 0.86]])
  fish(g, t + 20, 1.15, 0, [[0.06, 0.24], [0.42, 0.66]])
  for (const [x, y, r, s] of [[330, 190, 105, 0], [1290, 700, 130, 2], [1230, 170, 78, 4], [250, 730, 88, 5]]) {
    const dx = x + Math.sin(t * 0.4 + s) * 8
    g.fillStyle = '#3f6b48'; g.beginPath(); g.moveTo(dx, y); g.arc(dx, y, r, 0.35 + s, 0.35 + s + TAU - 0.5); g.fill()
    g.strokeStyle = '#6d9a70'; g.lineWidth = 4
    for (let k = 0; k < 7; k++) { const a = 0.7 + s + k * 0.83; g.beginPath(); g.moveTo(dx, y); g.lineTo(dx + Math.cos(a) * r * 0.85, y + Math.sin(a) * r * 0.85); g.stroke() }
  }
  for (let i = 0; i < 3; i++) {
    const age = (t * 0.35 + i / 3) % 1, [x, y] = [[560, 330], [1010, 610], [860, 200]][i]
    g.strokeStyle = `rgba(200,220,225,${0.5 * (1 - age)})`; g.lineWidth = 5; g.beginPath(); g.arc(x, y, 12 + age * 120, 0, TAU); g.stroke()
  }
}

export const SCENES = {
  lighthouse: { draw: lighthouse, pick: '#ee2a40', about: 'A lighthouse at night, its beam turns over the sea' },
  planet: { draw: planet, pick: '#c02a24', about: 'A turning planet with rings and a red storm' },
  koi: { draw: koi, pick: '#e8283a', about: 'Two red and white koi swim in a pond' },
}
