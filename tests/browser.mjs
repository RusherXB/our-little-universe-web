import {chromium} from 'playwright-core'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const port=Number(process.env.PORT||5188),dev=port===5188
const dest=process.env.SHOTS||'.work/'+(dev?'rpgdev':'rpgprod')
fs.mkdirSync(dest,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--ignore-gpu-blocklist',...(process.env.BENCH?['--disable-gpu-vsync','--disable-frame-rate-limit']:[]),'--use-angle=d3d11']})
try{
const page=await browser.newPage({viewport:{width:1440,height:900}})
const errors=[]
const error=x=>{console.log('FAIL',x);errors.push(x)}
page.on('console',m=>{if(['error','warning'].includes(m.type()))error(m.text().slice(0,1800))})
page.on('pageerror',e=>error(e.stack))
page.on('requestfailed',r=>error(r.url().slice(0,120)))
page.on('response',r=>{if(r.status()>=400)error(r.status()+' '+r.url())})
const url='http://localhost:'+port+'/'
await page.addInitScript(()=>{
  // Keep the captured pose still while Chromium encodes the compositor frame.
  const frame=window.requestAnimationFrame.bind(window)
  window.requestAnimationFrame=fn=>frame(function tick(now){
    if(window.still&&fn.name==='loop')setTimeout(()=>frame(tick),45)
    else fn(now)
  })
  window.AudioContext=class extends AudioContext{constructor(...args){super(...args);window.audio=this}}})
await page.route(dev?'**/src/main.js*':url,async r=>{
 const f=await r.fetch(),code=await f.text()
 const hook='\nwindow.qa={get world(){return world},get motor(){return motor},get view(){return view},get chart(){return chart},get cursor(){return cursor},get mode(){return mode},state,emit,teleport,show,camera,renderer,settings,combat,get hero(){return hero},get preview(){return preview},get turn(){return turn},set spin(v){spin=v},get time(){return t}};\n'
 await r.fulfill({response:f,body:dev?code+hook:code.replace(/(<\/script>)/,hook+'$1')})
})
const run=f=>page.evaluate(f)
const wait=ms=>page.waitForTimeout(ms)
const key=k=>page.keyboard.press(k)
const click=a=>page.locator('[data-do="'+a+'"]').first().click({timeout:4000})
const snap=async(name,ms=400)=>{
 await page.evaluate(duration=>new Promise(resolve=>{
   const to=qa.time+duration/1000
   const tick=()=>{
     if(qa.time<to)requestAnimationFrame(tick)
     else{window.still=true;resolve()}
   }
   tick()
 }),ms)
 await page.screenshot({path:dest+'/'+name+'.png',timeout:30000})
 await run(()=>window.still=false)
 console.log(name)
}
await page.goto(url,{timeout:60000})
await page.waitForFunction(()=>window.qa?.world,null,{timeout:15000})
await run(()=>qa.world.ready)
console.log(await run(()=>{
 const gl=qa.renderer.getContext()
 return [innerWidth,innerHeight,qa.settings.quality,gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)]
}))
if(!process.env.WORLD){
await snap('title',1100)
await click('new')
await snap('create')
for(const [name,x,y,z,d] of [['front',0,.92,4.45,0],['angle',0,.92,4.45,.78],['back',0,.92,4.45,3.14],['face',0,1.51,1.21,.08],['hand',-.29,.72,.92,-1.23]]){
  await page.evaluate(([x,y,z,d])=>{
    qa.spin=Math.PI+d
    const c=qa.turn.eye
    c.position.set(x,y,z)
    c.lookAt(x,y,0)
  },[x,y,z,d])
  await snap(name,210)
}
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
await run(()=>qa.teleport(-2.32,5.16,-.72))
await snap('chop');await key('e');await run(()=>{qa.view.yaw+=.8;qa.view.zoom=3.6});await snap('swing',360);await snap('stump',965)
assert.equal(await run(()=>qa.state.materials.wood_log),1)
await run(()=>qa.teleport(-5,-43))
await snap('gate')
await run(()=>{qa.teleport(19,8.6);qa.view.zoom=7.2;qa.view.pitch=.42})
await snap('training',930)
for(const [i,delay] of [380,490,640,1090,1400,1080].entries()){
  await run(()=>{qa.combat.skills.clear();qa.state.mp=95;qa.state.hp=70})
  await key(String(i+1))
  await snap('skill'+(i+1),delay-35)
  assert.ok(await page.evaluate(i=>qa.combat.skills.cooldowns[i]>0,i))
}
}
else{await click('new');await click('begin')}
await run(()=>qa.teleport(-7.5,-46))
await key('e')
assert.equal(await run(()=>qa.state.discovered.at(-1)),'sunlit-1')
await run(()=>qa.teleport(-5,-49.2))
await key('e')
assert.equal(await run(()=>qa.state.island),1)
await run(()=>qa.world.ready)
await key('Tab');await snap('cloudchart');await key('Tab')
await key('m');await snap('cloudview');await key('m')
await run(()=>{const a=qa.chart.stones[0];qa.teleport(a.x-1,a.z+1)})
await key('e')
assert.equal(await run(()=>qa.state.discovered.at(-1)),'sunlit-2')
await key('x')
await page.locator('#unlock').check()
await key('x')
for(let i=0;i<=5;i++){
  await page.evaluate(i=>qa.emit('travel',['haven','sunlit-1','emberleaf-1','azure-1','frostveil-1','tempest-1'][i]),i)
  await run(()=>qa.world.ready)
  assert.equal(await run(()=>qa.state.island),i)
  await run(()=>{qa.view.zoom=7;qa.view.pitch=.23})
  await snap('island'+i,930)
  await key('m');await snap('over'+i,280);await key('m')
  if(i){
    await page.evaluate(i=>{const c=qa.chart.centers[i===1?2:1];qa.teleport(c.x,c.z);qa.emit('time',i===4?.75:.25)},i)
    await snap('isleDetail'+i,480)
    await run(()=>qa.emit('time',.19))
  }
}
console.log('Audio',await run(()=>audio.state))
assert.equal(await run(()=>audio.state),'running')
assert.equal(errors.length,0)
} finally {await browser.close()}
