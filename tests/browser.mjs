import {chromium} from 'playwright-core'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const port=Number(process.env.PORT||5188),dev=port===5188
const dest=process.env.SHOTS||'.work/'+(dev?'rpgdev':'rpgprod')
fs.mkdirSync(dest,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--ignore-gpu-blocklist','--disable-gpu-vsync','--disable-frame-rate-limit','--use-angle=d3d11']})
try{
const page=await browser.newPage({viewport:{width:1440,height:900}})
const errors=[]
const error=x=>{console.log('FAIL',x);errors.push(x)}
page.on('console',m=>{if(['error','warning'].includes(m.type()))error(m.text().slice(0,1800))})
page.on('pageerror',e=>error(e.stack))
page.on('requestfailed',r=>error(r.url().slice(0,120)))
page.on('response',r=>{if(r.status()>=400)error(r.status()+' '+r.url())})
const url='http://localhost:'+port+'/'
await page.addInitScript(()=>{window.AudioContext=class extends AudioContext{constructor(...args){super(...args);window.audio=this}}})
await page.route(dev?'**/src/main.js*':url,async r=>{
 const f=await r.fetch(),code=await f.text()
 const hook='\nwindow.qa={get world(){return world},get motor(){return motor},get view(){return view},get chart(){return chart},get cursor(){return cursor},get mode(){return mode},state,emit,teleport,show,camera,renderer,settings};\n'
 await r.fulfill({response:f,body:dev?code+hook:code.replace(/(requestAnimationFrame\(loop\);?\s*)(<\/script>)/,'$1'+hook+'$2')})
})
const run=f=>page.evaluate(f)
const wait=ms=>page.waitForTimeout(ms)
const key=k=>page.keyboard.press(k)
const click=a=>page.locator('[data-do="'+a+'"]').first().click({timeout:4000})
const snap=async(name,ms=400)=>{
 await wait(ms)
 await page.screenshot({path:dest+'/'+name+'.png',timeout:9000})
 console.log(name)
}
await page.goto(url,{timeout:60000})
await page.waitForFunction(()=>window.qa,null,{timeout:15000})
await run(()=>qa.world.ready)
console.log(await run(()=>{
 const gl=qa.renderer.getContext()
 return [innerWidth,innerHeight,qa.settings.quality,gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)]
}))
await snap('title',1100)
await click('new')
await snap('create')
await click('begin')
await run(()=>qa.world.ready)
await snap('spawn',1050)
await key('c');await snap('folio');await key('c')
await key('x');await snap('tools');await key('x')
await key('Escape');await snap('pause');await key('Escape')
await key('Tab');await snap('chart')
await page.locator('#atlas input').check()
await page.locator('#chart').click({position:{x:342,y:342}})
assert.equal(await run(()=>qa.mode),'play')
await key('m');await snap('aerial');await key('m')
await run(()=>qa.teleport(-3.9,5.9))
await snap('chop');await key('e');await snap('stump',1500)
assert.equal(await run(()=>qa.state.materials.wood_log),1)
await run(()=>qa.teleport(-5,-43))
await snap('gate')
console.log('Audio',await run(()=>audio.state))
assert.equal(await run(()=>audio.state),'running')
assert.equal(errors.length,0)
} finally {await browser.close()}
