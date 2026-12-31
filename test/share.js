// node test/share.js <scratch folder>: makes share.png, the picture shown when the link is shared.
const server = require('./serve.js').listen(4198, '127.0.0.1')
;(async () => {
  const b = await require('./edge.js')(process.argv[2] + '/share' + Date.now())
  await b.size(1200, 630); await b.go('http://localhost:4198/')
  await b.ev(`(()=>{const s=document.getElementById('stage');document.body.style.overflow='hidden';
    s.style.cssText='position:fixed;inset:0;height:630px;margin:0;z-index:9;background:#0B0B0B';s.querySelector('.icons').remove();
    const t=document.createElement('div');t.style.cssText='position:absolute;left:56px;bottom:48px;font-size:26px;line-height:1.4;background:#0B0B0B;padding:12px 16px 12px 0';
    const h=document.createElement('b');h.textContent='LETTERMURAL';h.style.cssText='display:block;color:#F0384F;font-size:64px;line-height:1.1';
    t.append(h,'Your pictures and videos as a live wallpaper of letters');s.append(t)})()`)
  await b.ev(`(async()=>{const m=await import(document.querySelector('[type=module]').src);while(!m.state().painted)await new Promise(r=>setTimeout(r,10));play.click()})()`) // the fish from the side, at the start of the clip
  await b.ev(`document.querySelector('[value="selective"]').click();document.querySelector('[value="8"]').click()`)
  await b.wait(400); await b.shot(__dirname + '/../share.png')
  await b.close(); server.close(); process.exit()
})()
