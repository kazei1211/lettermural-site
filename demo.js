import { Painter, draw, measure, patterns } from './engine.js'

// The clips of the demo with the color that is replaced at first, and the tolerance in percent.
const CLIPS = {
  fish: { pick: '#f0a83c', tolerance: 24, about: 'An orange fish swims in front of a reef' },
  fireworks: { pick: '#c08a4e', tolerance: 34, about: 'Fireworks at night' },
  planet: { pick: '#d9774a', tolerance: 30, about: 'A striped planet with rings between stars' },
}

const $ = id => document.getElementById(id)
const stage = $('stage'), canvas = $('picture'), small = $('original'), form = $('controls')
const screen = canvas.getContext('2d', { alpha: false }), aside = small.getContext('2d')
const sample = document.createElement('canvas').getContext('2d', { alpha: false, willReadFrequently: true })
const still = matchMedia('(prefers-reduced-motion: reduce)')
const color = text => parseInt(text.slice(1), 16)
const number = c => '#' + c.toString(16).padStart(6, '0')

let own = null, now = null // { source, width, height, video, url }: own file, picture on the stage. source is what is drawn, video the element
let scene = 'fish', playing = !still.matches, seen = true
let painted = 0, last = 0, wanted = 0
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
  const { width, height } = g.canvas, scale = Math.max(width / now.width, height / now.height)
  const w = now.width * scale, h = now.height * scale
  g.drawImage(now.source, (width - w) / 2, (height - h) / 2, w, h)
}

function paint() {
  if (!now?.source) return
  painted++
  painter ??= new Painter(look(), cols, rows, ink)
  show(sample); show(aside)
  painter.paint(sample.getImageData(0, 0, cols * 2, rows * 4).data)
  draw(points, canvas.width, painter, atlas, cw, ch)
  screen.putImageData(image, 0, 0)
}

const moves = () => Boolean(now?.video)
// 15 pictures a second like the program; nothing runs while paused or out of view.
function run() {
  const on = playing && seen && !document.hidden && moves()
  if (moves()) on ? now.video.play().catch(refused) : now.source === now.video && now.video.pause()
  if (on && !wanted) { last = performance.now(); wanted = requestAnimationFrame(step) }
  if (!on && wanted) { cancelAnimationFrame(wanted); wanted = 0 }
  $('play').textContent = playing ? 'Pause' : 'Play'
  $('play').disabled = !moves()
}
// Some browsers play nothing before a press, for example to save power.
function refused(e) { if (e.name === 'NotAllowedError') { hold(); run() } }
// Stopped by the browser, not by the visitor: goes on when a video comes.
let held = false
function hold() { if (playing) { playing = false; held = true } }
function resume() { if (held) { playing = true; held = false } }
function step(at) {
  wanted = requestAnimationFrame(step)
  if (at - last < 1000 / 15 - 4) return
  last = at
  paint()
}

function change() { painter = null; paint() }

// Safari on iPhone and iPad loads nothing before play(), plays only what is in the page, and may refuse or not answer
// without a press. So a clip that is not there soon is replaced by its still, until the video brings a picture.
function film(url, still) {
  const video = document.createElement('video'), item = { video, url, source: null }
  for (const name of ['muted', 'loop', 'playsinline']) video.setAttribute(name, '')
  video.muted = true; video.preload = 'auto'; video.tabIndex = -1
  video.setAttribute('aria-hidden', 'true')
  stage.prepend(video)
  return new Promise((done, fail) => {
    const arrived = () => {
      if (item.source === video || still && blank(video)) return
      if (!video.videoWidth) return video.onerror()
      if (item.source && now !== item) video.pause() // another clip was chosen meanwhile
      Object.assign(item, { source: video, width: video.videoWidth, height: video.videoHeight })
      if (now === item) { $('message').textContent = ''; resume(); change(); run() }
      done(item)
    }
    const wait = async () => {
      if (item.source) return
      if (still) {
        const picture = new Image()
        picture.src = still
        await picture.decode().catch(() => {})
        if (item.source) return
        if (picture.naturalWidth) Object.assign(item, { source: picture, width: picture.naturalWidth, height: picture.naturalHeight })
      }
      hold(); done(item)
    }
    video.onloadeddata = video.ontimeupdate = arrived
    video.onerror = () => { video.remove(); fail(new Error('no picture')) }
    video.onseeked = () => { if (!wanted && now === item) paint() }
    video.src = url
    video.play().catch(refused)
    setTimeout(wait, 600)
  })
}
// A video may say that it is ready and still give an empty picture.
function blank(video) {
  const g = document.createElement('canvas').getContext('2d')
  g.canvas.width = g.canvas.height = 16
  g.drawImage(video, 0, 0, 16, 16)
  return !g.getImageData(0, 0, 16, 16).data.some((v, i) => i % 4 < 3 && v)
}

const mark = name => { form.parentElement.querySelector(`[name=scene][value=${name}]`).checked = true }

// The last choice wins, also when an earlier clip or file is ready later. A clip is loaded once, when it is chosen.
let order = 0
async function choose(name) {
  const mine = ++order, clip = CLIPS[name]
  let next = own
  if (clip) {
    try { next = await (clip.ready ??= film(`/clips/${name}.mp4`, `/clips/${name}.jpg`)) } catch {
      clip.ready = null
      if (mine === order) { $('message').textContent = 'The clip cannot be loaded. Choose another one or your own file.'; mark(scene) }
      return
    }
    if (mine !== order) { if (next !== now) next.video.pause(); return }
    $('pick').value = clip.pick; $('tolerance').value = clip.tolerance
  }
  aim(false)
  if (moves()) now.video.pause()
  now = next; scene = name
  if (now.source === now.video) resume()
  $('message').textContent = now.source ? '' : 'Press Play to start your video.'
  mark(name); describe(); change(); run()
}

function describe() {
  const what = scene === 'own' ? 'Your file' : CLIPS[scene].about
  canvas.setAttribute('aria-label', `${what}, drawn in ${{ ascii: 'letters', blocks: 'blocks', dots: 'dots' }[form.elements.set.value]}`)
  const selective = form.elements.colors.value === 'selective'
  if (!selective) aim(false)
  $('selective').classList.toggle('off', !selective)
  $('contrast-out').value = $('contrast').value + ' %'; $('tolerance-out').value = $('tolerance').value + ' %'
}

// One press on the picture takes its color, only after the button Pick color, like in the program.
let aiming = false
function aim(on) {
  aiming = on
  $('aim').setAttribute('aria-pressed', on); stage.classList.toggle('picking', on)
  if (on) stage.scrollIntoView({ block: 'nearest' })
}

async function open(file) {
  if (!file) return
  const mine = ++order, url = URL.createObjectURL(file)
  let next
  try {
    if (file.type === 'video/mp4') {
      next = await film(url)
    } else if (/^image\/(jpeg|png|webp|gif|bmp)$/.test(file.type)) {
      const full = await createImageBitmap(file), scale = Math.min(1, 2048 / Math.max(full.width, full.height))
      const source = document.createElement('canvas')
      source.width = Math.max(1, Math.round(full.width * scale)); source.height = Math.max(1, Math.round(full.height * scale))
      const g = source.getContext('2d', { alpha: false }); g.imageSmoothingQuality = 'high'
      g.drawImage(full, 0, 0, source.width, source.height); full.close()
      next = { source, width: source.width, height: source.height, url }
    } else throw new Error('other type')
  } catch {
    URL.revokeObjectURL(url)
    if (mine === order) { $('message').textContent = `“${file.name}” cannot be read. Choose a picture (JPG, PNG, WebP, GIF, BMP) or an MP4 with H.264.`; mark(scene) }
    return
  }
  if (mine !== order) { next.video?.remove(); return URL.revokeObjectURL(url) }
  const old = own
  own = next; $('own').hidden = false
  // The color of a clip means nothing in another picture.
  if (form.elements.colors.value === 'selective') form.elements.colors.value = 'original'
  choose('own')
  if (old) { if (old.video) { old.video.onerror = null; old.video.removeAttribute('src'); old.video.remove() } URL.revokeObjectURL(old.url) }
  $('demo').scrollIntoView({ block: 'start' })
}

$('choose').onclick = () => $('file').click()
$('file').onchange = e => { open(e.target.files[0]); e.target.value = '' }
addEventListener('dragover', e => e.preventDefault())
addEventListener('drop', e => { e.preventDefault(); open(e.dataTransfer.files[0]) })
$('scenes').onchange = e => choose(e.target.value)
$('play').onclick = () => { playing = !playing; held = false; run() }
$('show-icons').onchange = e => { $('icons').hidden = !e.target.checked }
form.onsubmit = e => e.preventDefault()
form.oninput = e => { describe(); if (e.target.name === 'size' || e.target.name === 'set') fit(); else if (e.target.id !== 'show-icons') change() }
$('aim').onclick = () => aim(!aiming)
addEventListener('keydown', e => { if (e.key === 'Escape') aim(false) })
canvas.onclick = e => {
  if (!now?.source || !aiming) return
  aim(false)
  const box = canvas.getBoundingClientRect()
  const x = Math.min(cols - 1, Math.floor((e.clientX - box.x) / box.width * cols)), y = Math.min(rows - 1, Math.floor((e.clientY - box.y) / box.height * rows))
  const p = sample.getImageData(0, 0, cols * 2, rows * 4).data
  $('pick').value = number(painter.average(p, y * cols + x)); change()
}
still.onchange = () => { playing = !still.matches; run() }
document.onvisibilitychange = run
new IntersectionObserver(([e]) => { seen = e.isIntersecting; run() }).observe(stage)
new ResizeObserver(fit).observe(stage)
// The focus frame is for the keyboard only. A browser also shows it when any key is pressed after a click, such as Shift.
const frame = on => document.documentElement.classList.toggle('mouse', !on)
addEventListener('pointerdown', () => frame(false), true)
addEventListener('keydown', e => { if (/^(Tab|Arrow|Home|End|Page)/.test(e.key)) frame(true) }, true)
// The menu shows the part in the upper middle of the window; a pressed item stays lit until the visitor scrolls on.
const items = [...document.querySelectorAll('nav a')]
let pressed = items.find(a => a.hash === location.hash)
function follow() {
  const end = scrollY > 0 && scrollY + innerHeight >= document.documentElement.scrollHeight - 2
  const here = pressed ?? (end ? items.at(-1) : items.findLast(a => $(a.hash.slice(1)).getBoundingClientRect().top <= innerHeight * 0.4))
  for (const a of items) a === here ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')
  document.querySelector('header').classList.toggle('stuck', scrollY > 8)
}
for (const kind of ['wheel', 'touchmove', 'pointerdown', 'keydown']) addEventListener(kind, () => { pressed = null }, { passive: true, capture: true })
for (const a of items) a.addEventListener('click', () => { pressed = a; follow() })
addEventListener('scroll', follow, { passive: true }); addEventListener('resize', follow); follow()
// A reload keeps the choices of a form in some browsers; start the same for everybody.
form.reset(); mark(scene); describe(); fit(); run(); choose(scene)

// For the tests in test/.
export const state = () => ({ scene, playing, running: Boolean(wanted), cols, rows, painted, letters: painter?.letters, colors: painter?.colors })
