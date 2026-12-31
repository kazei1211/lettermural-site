import { Painter, draw, measure, patterns } from './engine.js'
import { SCENES } from './scenes.js'

const $ = id => document.getElementById(id)
const stage = $('stage'), canvas = $('picture'), small = $('original'), form = $('controls')
const screen = canvas.getContext('2d', { alpha: false }), aside = small.getContext('2d')
const sample = document.createElement('canvas').getContext('2d', { alpha: false, willReadFrequently: true })
const still = matchMedia('(prefers-reduced-motion: reduce)')
const color = text => parseInt(text.slice(1), 16)
const number = c => '#' + c.toString(16).padStart(6, '0')

let own = null // { source, width, height, video, url }
let scene = 'lighthouse', playing = !still.matches, seen = true
let time = 0.45, last = 0, wanted = 0
let cw, ch, cols, rows, atlas, ink, painter, image, points

// The letters side by side, as wide as their cell.
function letters() {
  const g = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
  g.canvas.width = cw; g.canvas.height = ch * 95
  g.font = `bold ${ch * 0.86}px Consolas, "Cascadia Mono", Menlo, "DejaVu Sans Mono", monospace`
  g.fillStyle = '#fff'
  const wide = cw / g.measureText('M').width
  for (let i = 0; i < 95; i++) {
    g.save(); g.beginPath(); g.rect(0, i * ch, cw, ch); g.clip()
    g.scale(wide, 1); g.fillText(String.fromCharCode(i + 32), 0, (i + 0.78) * ch); g.restore()
  }
  return g.getImageData(0, 0, cw, ch * 95).data.filter((_, i) => i % 4 === 3)
}

function look() {
  return {
    set: form.elements.set.value, colors: form.elements.colors.value, contrast: $('contrast').value / 100,
    pick: color($('pick').value), accent: color($('accent').value), tolerance: $('tolerance').value / 100 * 0.6, // scale of the program
  }
}

// Called when the size, the letters or their size change.
function fit() {
  const sharp = devicePixelRatio || 1, whole = Math.max(1, Math.round(sharp))
  cw = form.elements.size.value * whole; ch = cw * 2
  cols = Math.max(4, Math.ceil(stage.clientWidth * sharp / cw)); rows = Math.max(2, Math.floor(stage.clientHeight * sharp / ch))
  canvas.width = cols * cw; canvas.height = rows * ch
  canvas.style.width = canvas.width / sharp + 'px'; canvas.style.height = canvas.height / sharp + 'px'
  small.width = 288 * whole; small.height = Math.round(small.width * canvas.height / canvas.width)
  sample.canvas.width = cols * 2; sample.canvas.height = rows * 4
  sample.imageSmoothingQuality = aside.imageSmoothingQuality = 'high'
  const set = form.elements.set.value
  atlas = set === 'ascii' ? letters() : patterns(cw, ch, set === 'dots')
  ink = set === 'ascii' ? measure(atlas, cw, ch) : null
  image = screen.createImageData(canvas.width, canvas.height)
  points = new Uint32Array(image.data.buffer)
  painter = null
  paint()
}

// Fills a picture with the middle of the source.
function show(g) {
  const { width, height } = g.canvas, from = scene === 'own' ? own : { width: 1600, height: 900 }
  const scale = Math.max(width / from.width, height / from.height)
  g.setTransform(scale, 0, 0, scale, (width - from.width * scale) / 2, (height - from.height * scale) / 2)
  if (scene === 'own') g.drawImage(own.source, 0, 0, from.width, from.height)
  else SCENES[scene].draw(g, time)
  g.setTransform(1, 0, 0, 1, 0, 0)
}

function paint() {
  painter ??= new Painter(look(), cols, rows, ink)
  show(sample); show(aside)
  painter.paint(sample.getImageData(0, 0, cols * 2, rows * 4).data)
  draw(points, canvas.width, painter, atlas, cw, ch)
  screen.putImageData(image, 0, 0)
}

const moves = () => scene !== 'own' || Boolean(own.video)
// 15 pictures a second like the program; nothing runs while paused or out of view.
function run() {
  const on = playing && seen && !document.hidden && moves()
  if (own?.video) on && scene === 'own' ? own.source.play().catch(() => {}) : own.source.pause()
  if (on && !wanted) { last = performance.now(); wanted = requestAnimationFrame(step) }
  if (!on && wanted) { cancelAnimationFrame(wanted); wanted = 0 }
  $('play').textContent = playing ? 'Pause' : 'Play'
  $('play').disabled = !moves()
}
function step(now) {
  wanted = requestAnimationFrame(step)
  if (now - last < 1000 / 15 - 4) return
  time += Math.min(0.2, (now - last) / 1000); last = now
  paint()
}

function change() { painter = null; paint() }

function choose(name) {
  scene = name
  form.parentElement.querySelector(`[name=scene][value=${name}]`).checked = true
  if (name !== 'own') $('pick').value = SCENES[name].pick
  describe(); change(); run()
}

function describe() {
  const what = scene === 'own' ? 'Your file' : SCENES[scene].about
  canvas.setAttribute('aria-label', `${what}, drawn in ${{ ascii: 'letters', blocks: 'blocks', dots: 'dots' }[form.elements.set.value]}`)
  const selective = form.elements.colors.value === 'selective'
  stage.classList.toggle('picking', selective); $('selective').classList.toggle('off', !selective)
  $('contrast-out').value = $('contrast').value + ' %'; $('tolerance-out').value = $('tolerance').value + ' %'
}

let order = 0
async function open(file) {
  if (!file) return
  const mine = ++order, url = URL.createObjectURL(file)
  let next
  try {
    if (file.type === 'video/mp4') {
      const video = document.createElement('video')
      Object.assign(video, { muted: true, loop: true, playsInline: true, preload: 'auto' })
      await new Promise((done, fail) => { video.onloadeddata = done; video.onerror = fail; video.src = url })
      if (!video.videoWidth) throw new Error('no picture')
      next = { source: video, width: video.videoWidth, height: video.videoHeight, video: true, url }
    } else if (/^image\/(jpeg|png)$/.test(file.type)) {
      const full = await createImageBitmap(file), scale = Math.min(1, 2048 / Math.max(full.width, full.height))
      const source = document.createElement('canvas')
      source.width = Math.max(1, Math.round(full.width * scale)); source.height = Math.max(1, Math.round(full.height * scale))
      const g = source.getContext('2d', { alpha: false }); g.imageSmoothingQuality = 'high'
      g.drawImage(full, 0, 0, source.width, source.height); full.close()
      next = { source, width: source.width, height: source.height, url }
    } else throw new Error('other type')
  } catch {
    URL.revokeObjectURL(url)
    if (mine === order) $('message').textContent = `“${file.name}” cannot be read. Choose a JPG, a PNG or an MP4 with H.264.`
    return
  }
  if (mine !== order) return URL.revokeObjectURL(url)
  if (own) { if (own.video) { own.source.pause(); own.source.removeAttribute('src') } URL.revokeObjectURL(own.url) }
  own = next
  if (own.video) own.source.onseeked = () => { if (!wanted && scene === 'own') paint() }
  $('message').textContent = ''; $('own').hidden = false
  // The color of a drawn scene means nothing in another picture.
  if (form.elements.colors.value === 'selective') form.elements.colors.value = 'original'
  choose('own')
  $('demo').scrollIntoView({ block: 'start' })
}

$('choose').onclick = () => $('file').click()
$('file').onchange = e => { open(e.target.files[0]); e.target.value = '' }
addEventListener('dragover', e => e.preventDefault())
addEventListener('drop', e => { e.preventDefault(); open(e.dataTransfer.files[0]) })
$('scenes').onchange = e => choose(e.target.value)
$('play').onclick = () => { playing = !playing; run() }
$('show-icons').onchange = e => { $('icons').hidden = !e.target.checked }
form.onsubmit = e => e.preventDefault()
form.oninput = e => { describe(); if (e.target.name === 'size' || e.target.name === 'set') fit(); else if (e.target.id !== 'show-icons') change() }
canvas.onclick = e => {
  if (form.elements.colors.value !== 'selective') return
  const box = canvas.getBoundingClientRect()
  const x = Math.min(cols - 1, Math.floor((e.clientX - box.x) / box.width * cols)), y = Math.min(rows - 1, Math.floor((e.clientY - box.y) / box.height * rows))
  const p = sample.getImageData(0, 0, cols * 2, rows * 4).data
  $('pick').value = number(painter.average(p, y * cols + x)); change()
}
still.onchange = () => { playing = !still.matches; run() }
document.onvisibilitychange = run
new IntersectionObserver(([e]) => { seen = e.isIntersecting; run() }).observe(stage)
new ResizeObserver(fit).observe(stage)
// A reload keeps the choices of a form in some browsers; start the same for everybody.
form.reset(); document.querySelector('[name=scene]').checked = true; describe(); fit(); run()

// For the tests in test/.
export const state = () => ({ scene, playing, running: Boolean(wanted), cols, rows, time, letters: painter?.letters, colors: painter?.colors })
