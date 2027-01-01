// node test/share.js <scratch folder>: makes lettermural.png, the picture for search results and shared links, and icon.png.
// No text in it, and the fish in the middle: Google advises against text and cuts a square out of the middle.
const server = require('./serve.js').listen(4198, '127.0.0.1')
;(async () => {
  const b = await require('./edge.js')(process.argv[2] + '/share' + Date.now())
  const save = async (name, clip) => require('fs').writeFileSync(`${__dirname}/../${name}`, Buffer.from((await b.s('Page.captureScreenshot', { format: 'png', clip: { scale: 1, ...clip } })).result.data, 'base64'))
  await b.size(192, 192); await b.go('http://localhost:4198/icon.svg', 300); await save('icon.png', { x: 0, y: 0, width: 192, height: 192 })
  await b.size(1200, 630, 2); await b.go('http://localhost:4198/')
  await b.ev(`(()=>{const s=document.getElementById('stage');document.body.style.overflow='hidden';
    s.style.cssText='position:fixed;inset:0;height:630px;margin:0;z-index:9;background:#0B0B0B';s.querySelector('.icons').remove()})()`)
  await b.ev(`(async()=>{const m=await import(document.querySelector('[type=module]').src);while(!m.state().painted)await new Promise(r=>setTimeout(r,10));play.click()})()`)
  await b.ev(`new Promise(r=>{const v=document.querySelector('#stage video');v.addEventListener('seeked',()=>setTimeout(r,200),{once:true});v.currentTime=0.1})`) // the fish from the side
  await b.ev(`document.querySelector('[value="selective"]').click();document.querySelector('[value="6"]').click()`); await b.wait(400)
  const [x, y] = await b.ev(`(async()=>{const s=(await import(document.querySelector('[type=module]').src)).state(),on=[...s.colors.keys()].filter(i=>s.colors[i]===0xf0384f&&s.letters[i]),mid=a=>a.sort((p,q)=>p-q)[a.length>>1];return [mid(on.map(i=>i%s.cols))/s.cols*1200,mid(on.map(i=>Math.floor(i/s.cols)))/s.rows*630]})()`)
  await save('lettermural.png', { x: Math.round(Math.min(600, Math.max(0, x - 300))), y: Math.round(Math.min(315, Math.max(0, y - 157))), width: 600, height: 315 })
  await b.close(); server.close(); process.exit()
})()
