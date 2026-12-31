// node test/check.js <scratch folder> <part> [video.mp4]: the site in hidden Edge. Exit code 1 when something fails.
// Parts: sizes, use, looks, intro, safari (two may run at the same time) and speed (alone, it measures time).
const fs = require('fs'), path = require('path'), launch = require('./edge.js')
require('./stamp.js')
const out = path.resolve(process.argv[2]), part = process.argv[3], video = process.argv[4]
const port = { sizes: 4191, use: 4192, looks: 4193, speed: 4194, intro: 4195, safari: 4197 }[part], url = `http://localhost:${port}/`
if (!port) throw new Error('Name a part: sizes, use, looks, intro, safari or speed.')
const server = require('./serve.js').listen(port, '127.0.0.1')
let failed = 0
const check = (name, ok, detail = '') => { if (!ok) failed++; console.log(ok ? 'pass' : 'FAIL', name, detail) }
const median = a => [...a].sort((x, y) => x - y)[a.length >> 1]
const click = value => `document.querySelector('[value="${value}"]').click()`
const ready = scene => `(async()=>{const m=await import(document.querySelector('[type=module]').src);for(let i=0;i<200&&(m.state().scene!=='${scene}'||!m.state().painted);i++)await new Promise(r=>setTimeout(r,25))})()`

// Runs in the page: what is cut off, overlaps, is too small or too pale.
const audit = `(()=>{
  const bad=[], W=document.documentElement.clientWidth, shown=e=>{const r=e.getBoundingClientRect(),c=getComputedStyle(e);return r.width>1&&r.height>1&&c.visibility!='hidden'}
  const name=e=>e.tagName+'.'+e.className+' '+(e.textContent||e.id).trim().slice(0,24)
  if(document.documentElement.scrollWidth>W) bad.push('sideways '+document.documentElement.scrollWidth)
  const lum=c=>{const v=c.map(x=>(x/=255)<=.04045?x/12.92:((x+.055)/1.055)**2.4);return .2126*v[0]+.7152*v[1]+.0722*v[2]+.05}
  const rgb=s=>s.match(/[\\d.]+/g).map(Number)
  let least=99,size=99,target=99
  for(const e of document.querySelectorAll('body *')){
    if(!shown(e)||e.closest('.hidden,.skip,noscript,svg'))continue
    const r=e.getBoundingClientRect()
    if(!e.closest('.stage')&&(r.left<-3.5||r.right>W+.5)) bad.push('outside '+name(e))
    if([...e.childNodes].some(n=>n.nodeType==3&&n.data.trim())){
      const c=getComputedStyle(e);size=Math.min(size,parseFloat(c.fontSize))
      let p=e,back=[11,11,11];while(p){const b=rgb(getComputedStyle(p).backgroundColor);if(b.length<4||b[3]>0){back=b.slice(0,3);break}p=p.parentElement}
      const a=lum(rgb(c.color).slice(0,3)),b=lum(back),q=Math.max(a,b)/Math.min(a,b);if(q<4.5)bad.push('pale '+q.toFixed(1)+' '+name(e));least=Math.min(least,q)
      if(e.scrollWidth>e.clientWidth+1&&e.clientWidth&&c.display!='inline')bad.push('cut '+name(e))
    }
  }
  const hits=[...document.querySelectorAll('a:not(.skip),button,summary,input[type=range],input[type=color],.check,.tabs label,.choice label')].filter(shown)
  for(const e of hits){const r=e.getBoundingClientRect();target=Math.min(target,r.height,r.width)
    for(const f of hits)if(e!==f&&!e.contains(f)&&!f.contains(e)){const q=f.getBoundingClientRect();if(Math.min(r.right,q.right)-Math.max(r.left,q.left)>1&&Math.min(r.bottom,q.bottom)-Math.max(r.top,q.top)>1)bad.push('overlap '+name(e)+' / '+name(f))}}
  if(size<12)bad.push('text '+size);if(target<24)bad.push('target '+target)
  const s=stage.getBoundingClientRect(),c=picture.getBoundingClientRect()
  if(c.left>s.left+1||c.right<s.right-1||s.height-c.height>40)bad.push('picture does not fill')
  return {bad:[...new Set(bad)],least:+least.toFixed(1),size,target:Math.round(target)}})()`

const state = `(async()=>{const s=(await import(document.querySelector('[type=module]').src)).state();return {...s,letters:s.letters.reduce((a,b,i)=>(a*31+b*(i+1))>>>0,7),colors:s.colors.reduce((a,b,i)=>(a*31+b+i)>>>0,7),filled:s.letters.filter(v=>v).length,ink:s.colors.filter(v=>v===0xf0384f).length}})()`

async function start(...flags) {
  const b = await launch(out + '/' + part + Date.now(), ...flags)
  b.asked = []; b.hook['Network.requestWillBeSent'] = p => b.asked.push(p.request.url); await b.s('Network.enable')
  await b.size(1440, 900); await b.go(url); await b.ev(ready('fish'))
  return b
}
async function end(b) {
  const other = b.asked.filter(u => !/^(blob:|data:|about:)/.test(u) && !u.startsWith(url))
  check('nothing is loaded from elsewhere', !other.length, other.join(' ') || b.asked.length + ' requests')
  check('no errors in the console', !b.errors.length, b.errors.join('; '))
  await b.close()
}

const parts = {}
parts.speed = async () => {
  const b = await start()
  const opens = []
  for (let i = 0; i < 20; i++) {
    await b.s('Page.navigate', { url }); await b.wait(350)
    opens.push(await b.ev(`(async()=>{await import(document.querySelector('[type=module]').src);const p=performance.getEntriesByName('first-contentful-paint')[0];return Math.max(p?p.startTime:0,performance.getEntriesByType('navigation')[0].domContentLoadedEventEnd)})()`))
  }
  check('SPD1 20 loads to a picture', median(opens) < 1000 && Math.max(...opens) < 2000, `median ${Math.round(median(opens))} ms, worst ${Math.round(Math.max(...opens))} ms`)

  await b.s('Performance.enable')
  const busy = async (ms = 3000) => { const get = async () => Object.fromEntries((await b.s('Performance.getMetrics')).result.metrics.map(m => [m.name, m.value])); const a = await get(); await b.wait(ms); const z = await get(); return (z.TaskDuration - a.TaskDuration) / (z.Timestamp - a.Timestamp) * 100 }
  await b.s('Page.navigate', { url }); await b.wait(150); const opening = await busy(1700); check('main thread while the opening plays', opening < 70, opening.toFixed(1) + ' % of one core')
  await b.go(url)
  for (const scene of ['fish', 'fireworks', 'planet']) { await b.ev(click(scene)); await b.ev(ready(scene)); const p = await busy(); check(`main thread while ${scene} plays`, p < 35, p.toFixed(1) + ' % of one core') }
  await b.ev('play.click()'); const quiet = await busy(); check('IDL1 paused', quiet < 1.5, quiet.toFixed(1) + ' %')

  await end(b)
}

parts.sizes = async () => {
  const b = await start()
  for (const [w, h, d] of [[320, 568, 2], [360, 800, 3], [390, 844, 2], [599, 900, 1], [601, 900, 1], [768, 1024, 2], [999, 700, 1], [1001, 700, 1], [1119, 800, 1], [1121, 800, 1], [1280, 720, 1.5], [1440, 900, 1], [1000, 1000, 1], [2560, 720, 1], [3840, 2160, 1], [3840, 1080, 1], [600, 1600, 1], [427, 240, 3]]) {
    await b.size(w, h, d); await b.wait(150)
    const r = await b.ev(audit)
    check(`SIZ ${w} x ${h} at ${d * 100} %`, !r.bad.length, r.bad.join('; ') || `contrast ${r.least}, text ${r.size}, target ${r.target}`)
    if (w > 1000) { const q = await b.ev(`[play,choose,original,stage].map(e=>{const r=e.getBoundingClientRect();return [r.top,r.right,r.bottom].map(Math.round)})`), [p, c, o, g] = q; check(`buttons in line at the lower right at ${w}`, p[0] === c[0] && c[2] === o[2] && c[1] === g[1], JSON.stringify(q)) }
    if ([320, 768, 3840, 427].includes(w)) await b.shot(`${out}/size-${w}x${h}.png`, w < 800 ? 1 : 0)
  }
  const heap = async () => { await b.s('HeapProfiler.collectGarbage'); return (await b.ev('performance.memory.usedJSHeapSize')) / 1e6 }
  const before = await heap()
  for (let i = 0; i < 100; i++) await b.size(400 + (i * 397) % 1500, 400 + (i * 211) % 900)
  await b.size(1440, 900); await b.wait(400); const r = await b.ev(audit), after = await heap()
  check('SIZ4 100 sizes in a row', !r.bad.length && after - before < 15, `${before.toFixed(1)} to ${after.toFixed(1)} MB`)
  await end(b)
}

parts.use = async () => {
  const b = await start()
  // Every set, size and color shows something else; the picture never goes empty.
  await b.ev('play.click()')
  const seen = new Set()
  for (const scene of ['fish', 'fireworks', 'planet']) for (const set of ['ascii', 'blocks', 'dots']) for (const colors of ['plain', 'original', 'selective']) {
    await b.ev([scene, set, colors].map(click).join(';')); await b.ev(ready(scene)); const s = await b.ev(state)
    seen.add(await b.ev(`crypto.subtle.digest('SHA-1',new TextEncoder().encode(picture.toDataURL())).then(d=>[...new Uint8Array(d)].join())`)); if (s.filled < 200 || (colors === 'selective' && !s.ink)) check(`picture ${scene} ${set} ${colors}`, false, `${s.filled} filled, ${s.ink} in ink`)
  }
  check('27 combinations are all different', seen.size === 27, seen.size)

  const long = await b.ev(`(async()=>{let worst=0;const pick=['ascii','blocks','dots','6','8','12','plain','original','selective','fish','planet','fireworks'];
    for(let i=0;i<300;i++){const v=pick[(i*7+(i>>3))%12],t=performance.now();document.querySelector('[value="'+v+'"]').click();worst=Math.max(worst,performance.now()-t);if(i%10==0)await new Promise(r=>setTimeout(r))}
    for(const v of ['fireworks','dots','12','plain'])document.querySelector('[value="'+v+'"]').click();return worst})()`)
  await b.ev(ready('fireworks')); const last = await b.ev(state)
  check('STA1 300 fast changes, the last one wins', last.scene === 'fireworks' && last.cols === Math.ceil(await b.ev('stage.clientWidth') / 12) && last.ink === 0, `${last.scene}, ${last.cols} columns`)
  check('STA2 longest block', long < 100, Math.round(long) + ' ms')

  await b.ev([click('fish'), click('ascii'), click('6'), click('selective')].join(';')); await b.ev(ready('fish'))
  await b.ev(`(()=>{const i=document.getElementById('accent');i.value='#3a7bff';i.dispatchEvent(new Event('input',{bubbles:true}))})()`)
  const blue = await b.ev(`(async()=>(await import(document.querySelector('[type=module]').src)).state().colors.filter(v=>v===0x3a7bff).length)()`)
  check('new color replaces the red', blue > 50, blue + ' letters')
  const place = await b.ev(`(async()=>{stage.scrollIntoView({block:'center',behavior:'instant'});const s=(await import(document.querySelector('[type=module]').src)).state(),on=[...s.colors.keys()].filter(i=>s.colors[i]===0x3a7bff&&s.letters[i]),i=on[on.length>>1],r=picture.getBoundingClientRect();return [r.x+(i%s.cols+.5)/s.cols*r.width,r.y+(Math.floor(i/s.cols)+.5)/s.rows*r.height]})()`)
  const hit = async () => { const was = await b.ev('document.getElementById("pick").value'); await b.mouse('mousePressed', ...place); await b.mouse('mouseReleased', ...place); return was !== await b.ev('document.getElementById("pick").value') }
  check('a press on the picture changes nothing by itself', !await hit())
  await b.ev('aim.click()'); await b.key('Escape', 'Escape', 27); check('Escape ends picking', !await hit())
  await b.ev(`document.getElementById('pick').value='#000001';aim.click()`); check('after Pick color it takes the color, once', await hit() && !await hit())
  const pick = await b.ev('document.getElementById("pick").value')
  check('press picks a color from the picture (fish)', parseInt(pick.slice(1, 3), 16) - parseInt(pick.slice(5), 16) > 80, pick)

  // Pause and view: nothing may go on.
  const idle = async () => { const a = (await b.ev(state)).painted; await b.wait(500); return (await b.ev(state)).painted - a }
  check('FBK pause stops it', await idle() === 0)
  await b.ev('play.click();scrollTo({top:0,behavior:"instant"})'); await b.wait(300)
  check('plays again', await idle() > 3)
  await b.ev('scrollTo({top:document.body.scrollHeight,behavior:"instant"})'); await b.wait(400)
  check('IDL out of view nothing runs', await idle() === 0 && !(await b.ev(state)).running)
  await b.ev('scrollTo({top:0,behavior:"instant"})'); await b.wait(300)

  // Files.
  const give = async file => { const doc = await b.s('DOM.getDocument'), n = await b.s('DOM.querySelector', { nodeId: doc.result.root.nodeId, selector: '#file' }); await b.s('DOM.setFileInputFiles', { nodeId: n.result.nodeId, files: [file] }); await b.wait(900) }
  await b.s('DOM.enable'); fs.writeFileSync(out + '/broken.png', 'no picture'); fs.writeFileSync(out + '/<b>x.gif'.replace(/[<>]/g, '_'), 'GIF89a')
  await give(out + '/broken.png'); check('CON2 broken file: a sentence, the old picture stays', (await b.ev('message.textContent')).includes('cannot be read') && (await b.ev(state)).scene === 'fish', await b.ev('message.textContent'))
  await give(out + '/_b_x.gif'); check('other type refused', (await b.ev('message.textContent')).includes('_b_x.gif'))
  await give(path.resolve(__dirname, '../app.png')); let s = await b.ev(state)
  check('own picture shown, nothing runs', s.scene === 'own' && s.filled > 200 && !s.running && await b.ev('play.disabled && !message.textContent && !own.hidden'))
  await b.shot(out + '/own.png')
  if (video) { await give(video); await b.ev(`play.textContent==='Play'&&play.click();new Promise(r=>{const k=setInterval(()=>{if(!play.disabled){clearInterval(k);r()}},50);setTimeout(r,8000)})`); s = await b.ev(state); await b.wait(1500); const t = await b.ev(state); check('own video plays', s.running && t.letters !== s.letters); await b.ev(click('planet')) }
  else console.log('unchecked own video, no file given')

  // The header stays, the menu follows.
  const lit = `[...document.querySelectorAll('nav [aria-current]')].map(a=>a.hash).join()`
  for (const [w, h] of [[1440, 900], [390, 844]]) {
    await b.size(w, h); await b.ev('scrollTo({top:0,behavior:"instant"})'); await b.wait(150)
    await b.ev('dispatchEvent(new Event("wheel"));dispatchEvent(new Event("scroll"))'); const none = await b.ev(lit), on = [], by = []
    for (const id of ['use', 'cost', 'private', 'release']) {
      await b.ev(`document.documentElement.style.scrollBehavior='auto';document.querySelector('nav a[href="#${id}"]').click()`); await b.wait(120)
      on.push(await b.ev(`${lit}==='#${id}'&&(()=>{const m=document.querySelector('nav').getBoundingClientRect(),t=document.querySelector('#${id} h2').getBoundingClientRect();return m.top>=0&&m.bottom<120&&t.top>=m.bottom&&t.bottom<innerHeight})()`))
      await b.ev(`dispatchEvent(new Event('wheel'));scrollTo({top:document.getElementById('${id}').getBoundingClientRect().top+scrollY-innerHeight*.3,behavior:'instant'})`); await b.wait(120)
      by.push(await b.ev(lit))
    }
    check(`menu at ${w}: press goes there, heading free`, none === '' && on.every(Boolean), on.join())
    check(`menu at ${w}: follows scrolling`, by.slice(0, 2).join() === '#use,#cost' && by[3] === '#release', by.join())
  }
  await b.size(1440, 900)

  // Keyboard only.
  await b.go(url); check('starts in original colors', await b.ev(`document.querySelector('[value="original"]').checked`)); await b.ev(click('selective')); const met = []
  for (let i = 0; i < 40; i++) { await b.key('Tab', 'Tab', 9); const e = await b.ev(`(()=>{const e=document.activeElement;if(e===document.body)return '';const v=e.matches('.tabs input,.choice input')?e.nextElementSibling:e,c=getComputedStyle(v);return (e.id||e.name||e.textContent.trim())+'|'+(c.outlineStyle!='none'&&parseFloat(c.outlineWidth)>=2||e.type=='color'||e.type=='range')})()`); if (!e) break; met.push(e) }
  const names = met.map(m => m.split('|')[0])
  check('STA4 Tab reaches every control, focus is seen', ['choose', 'scene', 'play', 'set', 'size', 'colors', 'contrast', 'pick', 'aim', 'accent', 'tolerance', 'show-icons'].every(n => names.includes(n)) && met.every(m => m.endsWith('true')), names.length + ' stops')
  await b.ev('play.scrollIntoView({block:"center",behavior:"instant"});document.activeElement.blur()'); const at = await b.ev(`(()=>{const r=play.getBoundingClientRect();return [r.x+20,r.y+20]})()`)
  await b.mouse('mousePressed', ...at); await b.mouse('mouseReleased', ...at)
  check('no focus frame after a mouse click', await b.ev(`document.activeElement===play&&getComputedStyle(play).outlineStyle=='none'`))
  const plain = await b.ev(`(()=>{controls.scrollIntoView({block:'center',behavior:'instant'});const r=document.querySelector('[value="plain"]+span').getBoundingClientRect();return [r.x+10,r.y+20]})()`)
  const frame = `getComputedStyle(document.querySelector('[value="plain"]+span')).outlineStyle`
  await b.mouse('mousePressed', ...plain); await b.mouse('mouseReleased', ...plain); await b.key('Shift', 'ShiftLeft', 16)
  check('no focus frame after a click and Shift', await b.ev(`document.activeElement.value==='plain'&&${frame}=='none'`))
  await b.key('ArrowRight', 'ArrowRight', 39); await b.key('ArrowLeft', 'ArrowLeft', 37)
  check('focus frame is back with the arrow keys', await b.ev(`document.activeElement.value==='plain'&&${frame}!='none'`))

  await end(b)
}

// The opening, with a clock that is moved by hand.
parts.intro = async () => {
  let b = await launch(out + '/intro' + Date.now())
  const held = { source: `{let q=[],now=1;window.requestAnimationFrame=f=>q.push(f);window.step=s=>{const end=now+s*1000;do{now=Math.min(end,now+10);const r=q;q=[];r.forEach(f=>f(now))}while(now<end)}}` }
  const { result: { identifier } } = await b.s('Page.addScriptToEvaluateOnNewDocument', held)
  const logo = async () => (await b.s('Page.captureScreenshot', { format: 'png', clip: { ...await b.ev('(({x,y,width,height})=>({x,y,width,height}))(document.querySelector(".brand img").getBoundingClientRect())'), scale: 1 } })).result.data
  const there = `!!document.querySelector('.opening-picture')`, classes = 'document.documentElement.className'
  for (const [w, h, d] of [[1440, 900, 1], [1440, 900, 1.25], [1440, 900, 1.5], [390, 844, 3]]) {
    await b.size(w, h, d); await b.go(url, 500); const covered = await b.ev(classes)
    await b.ev('step(0);step(1.9)'); const flying = await logo(), on = await b.ev(there); await b.ev('step(.2)')
    check(`opening at ${w} x ${d}: covers, lands exactly, leaves`, covered === 'covered opening' && on && !await b.ev(there) && await b.ev(classes) === 'typing' && flying === await logo(), covered)
    const rest = await logo(); await b.ev(`document.querySelector('.brand').dispatchEvent(new Event('pointerenter'));step(0)`); const first = await logo()
    await b.ev('step(.2)'); const mid = await logo(); await b.ev('step(.4)')
    check(`logo at ${w} x ${d}: breathes once from rest to rest`, first === rest && mid !== rest && rest === await logo() && !await b.ev(`!!document.querySelector('.brand canvas')`))
  }
  await b.size(1440, 900)
  for (const kind of ['keydown', 'pointerdown', 'wheel', 'touchmove']) { await b.go(url, 500); await b.ev(`step(.5);dispatchEvent(new Event('${kind}'))`); check(kind + ' ends the opening', !await b.ev(there) && await b.ev(classes) !== 'opening') }
  await b.s('Page.reload'); await b.wait(500); await b.ev('step(0);step(.5)'); const short = await b.ev(there); await b.ev('step(.1)'); check('short form after a reload', short && !await b.ev(there))
  await b.s('Page.removeScriptToEvaluateOnNewDocument', { identifier })
  // In real time.
  await b.s('Page.navigate', { url }); await b.wait(150)
  const took = await b.ev(`(async()=>{let n=0,worst=0,l=performance.now();const s=l;while(${there}||${classes}.includes('opening')){await new Promise(requestAnimationFrame);const t=performance.now();worst=Math.max(worst,t-l);l=t;n++}return [l-s,n,worst].map(Math.round)})()`)
  check('opening takes about two seconds', took[0] > 1000 && took[0] < 2600, `${took[0]} ms, ${took[1]} pictures, longest wait ${took[2]} ms`)
  await b.wait(400); const typing = await b.ev(`parseFloat(getComputedStyle(document.querySelector('.typed'),'::after').left)`); await b.wait(2300)
  check('the word is typed and the cursor leaves', typing > 0 && await b.ev(`getComputedStyle(document.querySelector('.typed'),'::after').content`) === 'none', typing + ' px')
  check('no errors in the console', !b.errors.length, b.errors.join('; ')); await b.close()
  b = await launch(out + '/calm' + Date.now()); await b.s('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] }); await b.go(url, 300)
  check('reduced motion: no opening, no typing', !await b.ev(there) && await b.ev(`!/covered|opening|typing/.test(${classes})`)); await b.close()
}

// How Safari on iPhone and iPad treats a video, copied in Edge: nothing is loaded before play(). With Low Power Mode
// play() needs a press; or it does not answer without one, loads late, or gives an empty picture at first. Not Safari itself.
parts.safari = async () => {
  for (const name of ['iPhone', 'Low Power Mode', 'no answer', 'late', 'empty at first']) {
    const saving = name === 'Low Power Mode' || name === 'no answer', slow = name === 'late' || name === 'empty at first'
    const b = await launch(out + '/safari-' + name.replaceAll(' ', '') + Date.now())
    await b.s('Page.addScriptToEvaluateOnNewDocument', { source: `{
      const media = HTMLMediaElement.prototype, src = Object.getOwnPropertyDescriptor(media, 'src'), play = media.play, waiting = new WeakMap(), kind = '${name}'
      const refuse = () => Promise.reject(new DOMException('', 'NotAllowedError'))
      Object.defineProperty(media, 'src', { get: src.get, set(v) { waiting.set(this, v) } })
      media.play = function () {
        if (!this.isConnected || !this.hasAttribute('muted') || !this.hasAttribute('playsinline')) return refuse()
        if (${saving} && !navigator.userActivation.isActive) return kind === 'no answer' ? new Promise(() => {}) : refuse()
        if (!waiting.has(this)) return play.call(this)
        const load = () => { if (waiting.has(this)) { src.set.call(this, waiting.get(this)); waiting.delete(this) } return play.call(this) }
        return kind === 'late' ? new Promise(r => setTimeout(r, 2500)).then(load) : load()
      }
      const draw = CanvasRenderingContext2D.prototype.drawImage
      if (kind === 'empty at first') CanvasRenderingContext2D.prototype.drawImage = function (what, ...rest) { if (!(what instanceof HTMLVideoElement) || what.currentTime > 2.5) draw.call(this, what, ...rest) }
    }` })
    await b.size(390, 844, 2); await b.go(url); await b.wait(700)
    const at = async () => b.ev(`(async()=>{const s=(await import(document.querySelector('[type=module]').src)).state();return {painted:s.painted,running:s.running,filled:s.letters?.filter(v=>v).length??0,button:play.textContent,off:play.disabled,said:message.textContent}})()`)
    const press = async id => { const [x, y] = await b.ev(`(()=>{${id}.scrollIntoView({block:'center',behavior:'instant'});const r=${id}.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()`); await b.mouse('mousePressed', x, y); await b.mouse('mouseReleased', x, y); await b.wait(700) }
    const stands = saving || slow
    let s = await at(); check(name + ': a picture without a press', s.filled > 200 && s.running === !stands && s.button === (stands ? 'Play' : 'Pause') && !s.off && !s.said, JSON.stringify(s))
    if (saving) await press('play')
    if (slow) await b.wait(2200)
    s = await at(); const before = s.painted; await b.wait(500)
    check(name + ': plays' + (saving ? ' after the press' : slow ? ' by itself later' : ''), s.running && s.button === 'Pause' && (await at()).painted > before + 3, JSON.stringify(s))
    await b.ev(click('planet')); await b.wait(900); s = await at(); check(name + ': next clip', s.filled > 200, JSON.stringify(s))
    check(name + ': no errors', !b.errors.length, b.errors.join('; ')); await b.close()
  }
}

parts.looks = async () => {
  let b = await start(), s
  await b.go(url + 'nothing/here'); check('404 page in its own look', (await b.ev('document.title')).startsWith('Page not found') && (await b.ev('getComputedStyle(document.body).backgroundColor')) === 'rgb(11, 11, 11)' && await b.ev('document.documentElement.scrollWidth<=innerWidth'))
  await b.shot(out + '/404.png')
  await b.close()

  b = await launch(out + '/still' + Date.now()); await b.s('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] }); await b.size(1440, 900); await b.go(url); await b.ev(ready('fish'))
  s = await b.ev(state); check('ACC3 reduced motion: stands still, shows a picture', !s.running && s.filled > 200 && await b.ev('play.textContent') === 'Play'); await b.close()

  b = await launch(out + '/big' + Date.now(), '--blink-settings=defaultFontSize=32')
  for (const [w, h] of [[1440, 900], [640, 900], [320, 640]]) { await b.size(w, h); await b.go(url); const r = await b.ev(audit); check(`SIZ3 text 200 % at ${w}`, !r.bad.length && r.size >= 25, r.bad.join('; ') || 'smallest ' + r.size); await b.shot(`${out}/big-${w}.png`, .5) }
  await b.close()

  b = await launch(out + '/contrast' + Date.now(), '--force-high-contrast'); await b.size(1440, 900); await b.go(url); await b.shot(out + '/contrast.png', .6)
  check('high contrast active, see contrast.png', await b.ev(`matchMedia('(forced-colors: active)').matches`)); await b.close()
}

parts[part]().then(() => {
  server.close(); console.log(failed ? failed + ' failed' : 'all passed'); process.exit(failed ? 1 : 0)
}).catch(e => { console.error(e); process.exit(1) })
