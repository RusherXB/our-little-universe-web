import { chromium } from 'playwright-core'
import {preview} from 'vite'
import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'

const dir='review/pass6/', run=process.argv[2]||'full', bench=run.startsWith('bench'), only=process.argv.slice(3)
const server=await preview({configLoader:'native',preview:{host:'127.0.0.1',port:5458}})
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--ignore-gpu-blocklist','--disable-gpu-vsync','--disable-frame-rate-limit','--use-angle=d3d11']})
const p=await browser.newPage({viewport:{width:1440,height:900}})
p.setDefaultTimeout(90000)
const report={checks:{},errors:[],stats:{}}, {checks,errors,stats}=report
const save=()=>writeFileSync(dir+run+'.json',JSON.stringify(report,null,2))

function error(msg){if(errors.length<20)console.error(msg);errors.push(msg)}
p.on('console',m=>{if(['error','warning'].includes(m.type()))error(m.type()+': '+m.text().slice(0,2800))})
p.on('pageerror',e=>error(e.stack||e.message))
p.on('requestfailed',r=>error(r.url()))
p.on('response',r=>{if(r.status()>=400)error(r.status()+' '+r.url())})

await p.route('**/assets/index-*.js',async r=>{
 const f=await r.fetch(),code=await f.text()
 const hook='window.qa={'+('settings hero chart world motor view renderer camera state studioHost room'.split(' ').map(k=>'get '+k+'(){return '+k+'}').join(','))+',show,get map(){return map},get mode(){return mode},navigable,river,board,teleport,emit,enter,exitRoom,interact,clock:v=>{t=v}};\n'
 await r.fulfill({response:f,body:code.replace('loadMender().then(',hook+'loadMender().then(')})
})
const wait=ms=>p.waitForTimeout(ms)
const go=(x,z,t,cam)=>p.evaluate(([x,z,t,cam])=>{
 qa.emit('time',t)
 if(x!=null&&!qa.teleport(x,z))throw Error('teleport failed')
 qa.studioHost.setStudioActive(!!cam)
 if(cam){const c=qa.camera;c.fov=cam[6]||50;c.position.set(...cam.slice(0,3));c.lookAt(...cam.slice(3,6));c.updateProjectionMatrix();c.updateMatrixWorld()}
},[x,z,t,cam])
const want=n=>!only.length||only.includes(n)
async function snap(n,ms=650){
 if(bench||!want(n))return
 await wait(ms)
 await p.screenshot({path:dir+(run==='before'?'before/':'')+n+'.png'})
 console.log(n)
}
const start=Date.now()
try{
  await p.goto(server.resolvedUrls.local[0])
  await p.waitForSelector('[data-do=new]')
  checks.cold=Date.now()-start
  await snap('title')
  if(bench)await p.waitForFunction(()=>performance.getEntriesByType('measure').filter(m=>m.name.startsWith('olu.warm')).length===5)
  checks.lazyChunkNotLoadedOnBoot=await p.evaluate(()=>!performance.getEntriesByType('resource').some(r=>/assets\/studio-.*\.js/.test(r.name)))
  checks.defaultSarah=await p.evaluate(()=>performance.getEntriesByType('resource').some(r=>r.name.endsWith('/hero/sarah/sarah.glb'))&&qa.hero.actions.size===28)
  console.log('Boot',checks);save()
  await p.locator('[data-do=new]').first().click()
  await p.locator('[data-do=begin]').first().click()
  await p.evaluate(()=>qa.world.ready)
  Object.assign(checks,await p.evaluate(()=>{
    qa.state.unlockAllOverride=true
    const gl=qa.renderer.getContext()
    return {quality:qa.settings.quality,gpu:gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),residents:qa.world.villagers.sites.length,audit:qa.world.audit(),
    levels:[[-69,-27,22],[-742,-453,25]].map(([x,z,L])=>Array.from({length:L+15},(_,i)=>Number(qa.chart.height(x,z+i-10).toFixed(2))))}
  }))
  console.log(checks.gpu,checks.residents,checks.levels,checks.audit.total,checks.audit.violations.slice(0,3));save()
  checks.ui={}
  async function bounds(name,selector){
    const results=await p.evaluate(selector=>[...document.querySelectorAll(selector)].map(n=>{
      const r=n.getBoundingClientRect()
      return r.width>0&&r.height>0&&r.left>=-1&&r.top>=-1&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1
    }),selector)
    checks.ui[name]=results
    assert.ok(results.length&&results.every(Boolean),name+' bounds '+JSON.stringify(results))
  }
  if(!bench){
    await snap('HUD')
    await bounds('hud1440','.crest,.utility,.dock')
    await p.keyboard.press('Escape')
    await snap('settings')
    await bounds('settings1440','.settings')
    await p.locator('[data-do=category][data-value="4"]').click()
    await snap('pick')
    for(const [width,height] of [[1280,720],[1920,1080]]){
      await p.setViewportSize({width,height})
      await snap('settings-'+width,520)
      await bounds('settings'+width,'.settings')
      await p.keyboard.press('Escape');await snap('HUD-'+width);await bounds('hud'+width,'.crest,.utility,.dock');await p.keyboard.press('Escape')
      await p.locator('[data-do=category][data-value="4"]').click()
    }
    await p.setViewportSize({width:1440,height:900})
    await p.keyboard.press('Escape')
    await p.keyboard.press('c')
    await snap('equipment')
    await p.keyboard.press('c')

    await p.keyboard.press('F8');await snap('photo');await p.keyboard.press('F8')
    await p.keyboard.press('m');await snap('atlas',1000);await p.keyboard.press('m')
    await p.evaluate(()=>qa.studioHost.setStudioCamera({hudHidden:true}))
    for(const [label,x,z,h,L] of [['Haven',-69,-27,5.8,22],['Sunlit',-742,-453,8.2,25]]){
      for(const [suffix,cam] of [['front',[x+2,4,z+L+12,x,2,z+L*.65,53]],['side',[x+21,9,z+L*.79,x,3,z+L*.43,61]],['above',[x,46,z+L*.46+1,x,0,z+L*.46,66]]]){
        await go(x+10,z+L,.32,cam);await snap(label+'-'+suffix,950)
      }
    }
    await go(132,42,.32,[130,11,43,114,4,31,54]);await snap('pasture')
    await go(131,34,.32,[128,5.1,35,125,4,30,55]);await snap('cow')
    await go(115,45,.32,[112,5,42,109,3.6,39,52]);await snap('chicken')
    await go(-5,-12,.32,[-7,2,-10,-11,0,-4,58]);await snap('ducks')
    await p.evaluate(()=>{qa.studioHost.setStudioActive(false);qa.studioHost.setStudioCamera({hudHidden:false})})
  }
  checks.warmup=await p.evaluate(()=>performance.getEntriesByType('measure').filter(m=>m.name.startsWith('olu.')).map(m=>[m.name,m.startTime,m.duration]))
  console.log('warmup',checks.warmup)
  for(const [name,x,z] of [['Haven',0,8],['Sunlit',-800,-420],['Emberleaf',520,-405],['Azure',765,470],['Frostveil',-385,-1050],['Tempest',1210,-910]]){
    stats[name]=await p.evaluate(async ([x,z])=>{
      const start=performance.now(),ok=qa.teleport(x,z)
      const d=[];let prev=start
      for(let i=0;i<180;i++){
        await new Promise(r=>requestAnimationFrame(r))
        const now=performance.now();d.push(now-prev);prev=now
      }
      const transition=Math.max(...d.slice(0,12))
      d.sort((a,b)=>a-b)
      return {ok,transition,fps:180000/(prev-start),p99:d[178],max:d[179],over50:d.filter(t=>t>50).length}
    },[x,z])
    console.log(name,stats[name]);save()
    if(!bench&&name==='Sunlit')await p.evaluate(()=>{qa.view.pitch=.56;qa.view.zoom=9;qa.view.yaw+=1.55})
    await snap('world-'+name,450)
  }
  if(!bench){
    checks.river=await p.evaluate(()=>{
       const bad=[]
       for(let z=-460;z<=480;z++){
         const x=qa.river(z)
         if(!qa.navigable(qa.chart,qa.state,qa.world.obstacles,x,z))bad.push(z)
       }
       return bad
    })
    checks.dungeons=await p.evaluate(async()=>{
      const results=[]
      for(const a of qa.chart.portals){
        qa.teleport(a.x,a.z,.91)
        const before=[...qa.motor.position.toArray(),qa.view.yaw]
        qa.interact()
        if(qa.mode!=='dungeon'){results.push([a.zone,qa.mode]);continue}
        await qa.enter()
        if(!qa.room){results.push([a.zone,'missing']);continue}
        qa.exitRoom()
        const after=[...qa.motor.position.toArray(),qa.view.yaw]
        results.push([a.zone,before.every((v,i)=>v===after[i]),before,after])
      }
      return results
    })

    assert.equal(checks.river.length,0)
    assert.equal(checks.dungeons.filter(r=>r[1]===true).length,16)
  }
  assert.equal(Object.values(stats).filter(row=>row.ok).length,6)
  assert.ok(checks.residents>=60)
  assert.ok(checks.defaultSarah&&checks.lazyChunkNotLoadedOnBoot)
  assert.equal(checks.audit.violations.length,0)
  assert.equal(errors.length,0)
}finally{save();await browser.close();server.httpServer.close()}
