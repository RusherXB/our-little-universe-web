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
 const hook='\nwindow.qa={get world(){return world},get motor(){return motor},get view(){return view},get chart(){return chart},get cursor(){return cursor},get mode(){return mode},state,emit,teleport,show,camera,renderer,settings,combat,get room(){return room},get hero(){return hero},get preview(){return preview},get turn(){return turn},set spin(v){spin=v},get time(){return t}};\n'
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
if(process.env.ROOM||process.env.BENCH){
 await click('new');await click('begin');await run(()=>qa.emit('unlock',true));await key('x')
}else{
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
await key('Control')
assert.equal(await run(()=>qa.cursor),true)
await key('Control')
await wait(120)
assert.equal(await run(()=>qa.cursor),false)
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
await run(()=>{const a=qa.chart.stones.find(s=>s.zone==='sunlit-2');qa.teleport(a.x-1,a.z+1)})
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
    await page.evaluate(i=>{const c=qa.chart.centers.filter(c=>c.island===i)[i===1?2:1];qa.teleport(c.x,c.z);qa.emit('time',i===4?.75:.25)},i)
    await snap('isleDetail'+i,480)
    await run(()=>qa.emit('time',.19))
  }
}
}
const enterRoom=async(zone,index,showCard=false)=>{
 await page.evaluate(([zone,index])=>{
   qa.emit('travel',zone)
   const a=qa.chart.portals.find(p=>p.zone===zone)
   qa.teleport(a.x,a.z+2.65)
 },[zone,index])
 await run(()=>qa.world.ready)
 const origin=await run(()=>[qa.motor.position.x,qa.motor.position.z])
 if(showCard)await snap('portal',800)
 await key('e')
 assert.equal(await run(()=>qa.mode),'dungeon')
 if(showCard)await snap('entry')
 await click('enter')
 await page.waitForFunction(()=>qa.room,null,{timeout:18000})
 return origin
}
if(process.env.BENCH){
 const measure=async label=>{
   await wait(1150)
   const [frames,ms]=await run(()=>new Promise(resolve=>{
     const start=performance.now()
     let frames=0
     function sample(){
       frames++
       const elapsed=performance.now()-start
       if(elapsed>=3000)resolve([frames,elapsed])
       else requestAnimationFrame(sample)
     }
     requestAnimationFrame(sample)
   }))
   console.log('BENCH',label,frames,ms,(1000*frames/ms).toFixed(2))
 }
 for(const zone of ['haven','sunlit-1','emberleaf-1','azure-1','frostveil-1','tempest-1']){
   await page.evaluate(id=>qa.emit('travel',id),zone)
   await run(()=>qa.world.ready)
   await measure(zone)
 }
 await enterRoom('sunlit-1',0)
 await measure('grotto')
}else{
 // Drive the same public spell actions as the keyboard, respecting live
 // mana and cooldowns throughout the level-one clear.
 const defeat=async phase=>{
   await page.waitForFunction(phase=>{
     if(!qa.room)throw Error('Unexpected defeat')
     const alive=qa.room.battle.enemies.filter(e=>e.hp>0)
     if(!alive.length||phase==='pack'&&qa.room.battle.boss)return true
     const near=alive.some(e=>e.position.distanceTo(qa.motor.position)<6)
     const spells=[[2,26],[3,32],[1,22],[0,12]]
     for(const [i,cost] of spells){
       if(i===2&&qa.state.hp>55||i===1&&!near||qa.combat.skills.cooldowns[i]>0||qa.state.mp<cost)continue
       qa.emit('cast',i)
       break
     }
     return false
   },phase,{polling:250,timeout:90000})
 }
 const origin=await enterRoom('sunlit-1',0,true)
 await snap('grotto',1120)
 await run(()=>qa.teleport(0,2.4))
 await snap('telegraph',730)
 await key('2');await snap('surge',460)
 await key('1');await snap('loot',400)
 await defeat('pack')
 await page.waitForFunction(()=>qa.room.battle.enemies.some(e=>e.type==='golem'),null,{timeout:45000})
 await snap('secondWave',390)
 await key('4')
 await snap('field',1250)
 await key('1')
 await defeat('pack')
 await snap('levelup',1350)
 await page.waitForFunction(()=>qa.room.battle.boss,null,{timeout:30000})
 await snap('boss',910)
 await page.waitForFunction(()=>qa.state.mp>=55&&qa.combat.skills.cooldowns[5]===0)
 await key('q');await snap('celestial',1140)
 await defeat('boss')
 await snap('guardianLoot',980)
 await run(()=>qa.teleport(0,2.6))
 await snap('chest',980)
 await key('e')
 assert.ok(await run(()=>qa.room.run.opened))
 await snap('reward',440)
 await run(()=>qa.teleport(0,11.75,Math.PI))
 await snap('exit',500)
 await key('e')
 assert.equal(await run(()=>!!qa.room),false)
 assert.deepEqual(await run(()=>[qa.motor.position.x,qa.motor.position.z]),origin)
 const inventory=await run(()=>[qa.state.level,qa.state.items.length,qa.state.gold])
 assert.ok(inventory[0]>1&&inventory[1]>8&&inventory[2]>0)
 console.log('Rewards',inventory)
 await key('i');await snap('inventory',1150);await key('i')
 await enterRoom('tempest-3',2)
 await snap('crown',1350)
 await run(()=>{qa.teleport(0,2)})
 await key('5');await snap('crownBattle',950)
 await page.waitForFunction(()=>!qa.room,null,{timeout:70000})
 assert.equal(await run(()=>qa.state.island),0)
 assert.deepEqual(await run(()=>[qa.state.level,qa.state.items.length,qa.state.gold]),inventory)
 await snap('recovery',910)
}

console.log('Audio',await run(()=>audio.state))
assert.equal(await run(()=>audio.state),'running')
assert.equal(errors.length,0)
} finally {await browser.close()}
