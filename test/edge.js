// Hidden Edge driven over the devtools protocol, for the tests in this folder: const b=await require("./edge.js")(profileFolder,extraFlag)
const{spawn}=require('child_process'),fs=require('fs');
module.exports=async(dir,extra)=>{const p=spawn('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',['--headless=new','--remote-debugging-port=0','--hide-scrollbars','--no-first-run','--user-data-dir='+dir,...(extra?[extra]:[]),'about:blank'],{stdio:'ignore'});
let port;for(let i=0;i<60&&!port;i++){await new Promise(r=>setTimeout(r,250));try{port=fs.readFileSync(dir+'/DevToolsActivePort','utf8').split('\n')[0]}catch{}}
const t=(await(await fetch(`http://127.0.0.1:${port}/json`)).json()).find(x=>x.type=='page');const ws=new WebSocket(t.webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);
process.on('exit',()=>p.kill());let id=0;const w=new Map(),errors=[],hook={};ws.onmessage=m=>{m=JSON.parse(m.data);hook[m.method]?.(m.params);if(m.id){w.get(m.id)(m);w.delete(m.id)}else if(m.method=='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text);else if(m.method=='Log.entryAdded'&&m.params.entry.level=='error')errors.push(m.params.entry.text)};
const s=(method,params={})=>new Promise((r,no)=>{const k=setTimeout(()=>no(Error('no answer in 15 s: '+JSON.stringify(params).slice(0,300))),15000);w.set(++id,m=>{clearTimeout(k);r(m)});ws.send(JSON.stringify({id,method,params}))});
await s('Page.enable');await s('Runtime.enable');await s('Log.enable');
const o={s,errors,hook,wait:ms=>new Promise(r=>setTimeout(r,ms)),
ev:async x=>{const r=await s('Runtime.evaluate',{expression:x,awaitPromise:true,returnByValue:true});if(r.result.exceptionDetails)throw Error(r.result.exceptionDetails.exception?.description);return r.result.result.value},
size:(width,height,dpr=1)=>s('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:dpr,mobile:false}),
go:async(u,opening)=>{await s('Page.navigate',{url:u});await o.wait(opening??900);if(opening==null)await o.ev(`dispatchEvent(new Event('wheel'));document.documentElement.classList.remove('typing')`)},
shot:async(f,full)=>{let c;if(full){const m=(await s('Page.getLayoutMetrics')).result.cssContentSize;c={clip:{x:0,y:0,width:m.width,height:m.height,scale:full===true?1:full},captureBeyondViewport:true}}const r=await s('Page.captureScreenshot',{format:'png',...c});fs.writeFileSync(f,Buffer.from(r.result.data,'base64'))},
key:async(key,code=key,vk=0,text)=>{await s('Input.dispatchKeyEvent',{type:'keyDown',key,code,windowsVirtualKeyCode:vk,text});await s('Input.dispatchKeyEvent',{type:'keyUp',key,code,windowsVirtualKeyCode:vk})},
mouse:(type,x,y,b='left')=>s('Input.dispatchMouseEvent',{type,x,y,button:b,buttons:type=='mouseReleased'?0:1,clickCount:1}),
close:()=>s('Browser.close')};return o};
