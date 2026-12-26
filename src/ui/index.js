import {distanceControls} from '../distance.js'
import './theme.css'
import { SKILLS, ZONES, SLOTS, SLOT_LABELS, RARITIES, MATERIALS } from '../rpg/config.js'
import { equipItem, unequipSlot, removeItem, stats, expForLevel } from '../rpg/progression.js'
import { isAccessible } from '../rpg/discovery.js'

const paths = {
  photo:'M4 12h8l4-5h8l4 5h8v21H4z M27 22a7 7 0 1 1-14 0 7 7 0 0 1 14 0',
  atlas:'M3 9l10-4 14 5 10-4v25l-10 4-14-5-10 4z M13 5v25M27 10v25',
  settings:'M20 3l4 6 8-1v7l6 5-6 5v7l-8-1-4 6-4-6-8 1v-7l-6-5 6-5V8l8 1z M26 20a6 6 0 1 1-12 0 6 6 0 0 1 12 0',
  mute:'M4 15h7L21 7v26l-10-8H4z M27 14q6 6 0 12M32 9q10 11 0 22',
  VoltArc:'M22 3 9 22h10l-3 15 15-22H21z M10 8l-5 8m24 14 6-10',
  StaticSurge:'M21 3 13 17h7l-1 9 8-14h-7z M11 20C-5 23 8 30 20 30S45 23 29 20 M6 29Q20 39 34 29',
  MendingPulse:'M20 34C5 23 4 19 7 13Q12 6 20 14Q28 6 33 13C36 19 35 23 20 34M20 17v9m-5-4.5h10M20 4v5',
  TempestPillar:'M20 4 12 18h8l-2 14 10-19h-8z M11 9C-6 5 9 4 14 4M29 6C47 10 29 14 29 14M11 18C-14 20 32 28 34 19 M10 30Q20 37 30 30',
  StormAegis:'M20 3 34 10Q34 27 20 37Q6 27 6 10z M20 10l3 6 5 3-5 2-3 7-3-7-5-2 5-3z',
  Ultimate:'M20 1 24 14 39 20 24 25 20 39 16 25 1 20 16 14z M20 15l3 5-3 5-3-5z M13 9Q20 5 27 9M32 14Q35 20 32 26M27 31Q20 35 13 31M8 26Q5 20 8 14M6 6l5 5M34 6l-5 5M6 34l5-5M34 34l-5-5',
  helm:'M4 11 12 19 20 7 28 19 36 11 32 28Q20 33 8 28z M10 24h20',
  upper:'M14 6 3 11 6 21 10 19 10 34 30 34 30 19 34 21 37 11 26 6Q20 19 14 6z M20 13v21M11 26h18',
  lower:'M10 6H30L33 34H23L20 17 17 34H7z M11 12h18M9 29h8M23 29h8',
  gloves:'M13 34l-1-7-6-13q2-5 7 3V8q2-4 4 0v7-10q2-4 4 0v10-9q2-4 4 0v10-7q4-5 4 2v10l-3 6v7z M13 27h13',
  shoes:'M17 5H33L31 30 27 34H5Q2 25 11 24L17 20z M16 11H32M6 30h25M16 20l4 3',
  backpack:'M7 17Q7 9 14 9H26Q33 9 33 17V34H7z M16 9q0-10 8 0 M7 14q12 14 26 0 M13 34V25H27V34',
  weapon:'M5 35 23 14 M18 8Q16 26 32 22 M29 3 36 11 28 18 22 12z M34 2l4 4',
  secondary:'M20 3 6 14 11 30 20 37 29 30 34 14z M7 14h26M11 30h18M20 17l4 5-4 5-4-5z',
  audio:'M9 31V9m11 22V9M31 31V9 M4 16h10M15 23h10M26 15h10',
  fullscreen:'M6 15V6h9M25 6h9v9M34 25v9h-9M15 34H6v-9',
  pause:'M14 9v22M26 9v22',
  chevron:'M11 16l9 9 9-9',
  sun:'M20 12a8 8 0 1 1 0 16 8 8 0 1 1 0-16M20 4v3M20 33v3M4 20h3M33 20h3M8.7 8.7l2.2 2.2M29.1 29.1l2.2 2.2M31.3 8.7l-2.2 2.2M10.9 29.1l-2.2 2.2',
  moon:'M25 6a14 14 0 1 0 9 23 11 11 0 1 1-9-23z'
}
const enamel={
  VoltArc:['#ffcd52','M21 7 13 20h10l-4 11 8-14h-8z','#fff4ac'],
  StaticSurge:['#7aeaff','M6 21Q2 29 20 28Q37 28 34 21Q42 33 20 33Q-2 33 6 21','#ffc46d'],
  MendingPulse:['#55dfa3','M17 16h6v4h4v5h-4v4h-6v-4h-4v-5h4z','#fff2b5'],
  TempestPillar:['#ab9cff','M21 3 12 20h7l-2 14 12-20h-9z','#ffe18b'],
  StormAegis:['#ffca62','M20 7 30 12Q29 25 20 32Q11 25 10 12Z M20 12l-3 6-4 2 4 2 3 6 3-6 4-2-4-2z','#469ce2'],
  Ultimate:['#ffd577','M20 7 23 17 33 20 23 23 20 33 17 23 7 20 17 17z','#fff3cd'],
  helm:['#ffc864','M20 14l4 7-4 5-4-5z','#29aba8'],
  upper:['#52bdb4','M11 24h18v5H11z M15 7l5 6 5-6-5 13z'],
  lower:['#7a92db','M10 8h20v4H10z M8 29h9v4H8z M23 29h9v4h-9z'],
  gloves:['#cc7c56','M12 26h15v6H12z'],
  shoes:['#b76e4e','M16 6h17v6H16z M6 29h25l-4 4H6z'],
  backpack:['#da8a5a','M8 14Q20 24 32 14V10H8Z M15 25h10v7H15z'],
  weapon:['#75dcf6','M6 36 4 34 21 16 24 19z M29 5l4 6-6 3z'],
  secondary:['#b599ff','M8 14 20 6l12 8-12 14z','#87e6fb'],
  gem:['#76dfce','M20 7 12 15 18 23 24 14z','#d1fff1'],
  dash:['#85dcff','M17 8 29 20 17 32h8l12-12L25 8z'],
  touch:['#ffd98b','M16 25h10v6H16z','#f59b77'],
  drop:['#54c5ff','M11 22Q12 32 20 30Q14 28 14 21Z','#d2f4ff'],
  leaf:['#80e499','M8 33 24 15 12 32z'],
  coin:['#ffbf4e','M20 10 26 20 20 30 14 20z','#fff1a1'],
  sun:['#ffd56b','M20 13a7 7 0 1 1 0 14 7 7 0 1 1 0-14','#fff4be'],
  moon:['#dbe6ff','M24 8a12 12 0 1 0 8 20 10 10 0 1 1-8-20z','#fff6d6']
}
Object.assign(paths,{
  dash:'M3 11h8l9 9-9 9H3l9-9z',
  touch:paths.gloves,gem:paths.secondary,
  drop:'M20 3C17 12 7 17 8 25A12 12 0 0 0 32 25C33 17 23 12 20 3Z',
  leaf:'M9 30Q0 10 34 5Q35 38 9 30Z',
  coin:'M20 3a17 17 0 1 1 0 34 17 17 0 1 1 0-34'
})
function icon(id){
  const [fill,trim,accent='#ffdc88']=enamel[id]||[]
  const simple=id==='sun'||id==='moon'
  return `<svg class="charm" viewBox="0 0 40 40" aria-hidden="true" stroke-linejoin="round" stroke-linecap="round">
    <path d="${paths[id]??paths.secondary}" fill="${fill||'none'}" stroke="${fill?(simple?fill:'#18374a'):'currentColor'}" stroke-width="${fill?(simple?3:2):2.5}"/>
    ${trim?`<path d="${trim}" fill="${accent}" fill-rule="evenodd"/>${simple?'':`<path d="M5 8h4M7 6v4" stroke="#fff1c6" stroke-width="2"/>`}`:''}</svg>`
}
const symbols={maxHp:'MendingPulse',maxMp:'drop',electricAtk:'VoltArc',healPower:'leaf',defense:'StormAegis',critRate:'Ultimate',critMult:'StaticSurge',moveSpeed:'shoes'}
const portrait=({hair,skin,scarf,coat})=>`<svg viewBox="0 0 60 60">
<circle fill="${coat}" cx="30" cy="30" r="30"/><path fill="${scarf}" d="M5 60Q10 29 56 48L60 60Z"/>
<ellipse fill="${skin}" cx="30" cy="29" rx="18" ry="19"/>
<path fill="${hair}" d="M6 54Q10 41 8 22C7 0 49 -3 51 20Q50 42 56 54L43 49Q50 31 41 19Q34 16 31 11Q28 18 18 21Q11 35 20 49Z"/>
<path stroke="#4b3132" stroke-linecap="round" stroke-width="3" d="M24 32v3m14-3v3"/><path d="M29 40q3 2 5 0" stroke="#4b3132" fill="none"/>
</svg>`
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
const btn=(act,text,c='',value='',extra='')=>`<button type="button" class="${c}" data-do="${act}" data-value="${esc(value)}" ${extra}>${text}</button>`
const close=(action='play')=>btn(action,'×','dismiss','','aria-label="Close"')
const palettes={skin:['c8865c','f5c69b','e2a579','97573c','683d34'],hair:['4b2c30','26232b','a45530','eebc74','c6d2df'],coat:['277e80','355891','486344','8e3d47','755993'],scarf:['e79c3e','ab485a','56beac','9d89ce','f4e7bd']}
const skillButtons=SKILLS.map((s,i)=>btn('cast',icon(s.id)+`<svg class="sweep" viewBox="0 0 40 40"><circle cx="20" cy="20" r="10" pathLength="100" stroke-dasharray="0 100" stroke-width="20" stroke="#031a22cc" fill="none"/></svg><b></b><kbd>${s.key}</kbd>`,'skill '+s.id,i,`data-tip="${i}" aria-label="${s.name}"`)).join('')
const meter=id=>`<div class="meter ${id}"><i></i><i></i><span></span></div>`
function creator(state,saved){
  return `<div id="turntable"></div><section class="card creator">${close('title')}
  <small>Haven Heartlands &nbsp; / &nbsp; New Journey</small><h2>Create Character</h2>
  <div class="row"><div class="archetype active">${portrait(state.appearance)}<strong>Sarah · Storm Mender</strong>Female · Electric AoE & Heal</div></div>
  <label class="row"><small>Name</small><input required type="text" minlength="2" maxlength="16" id="heroName" value="${esc(state.name)}" placeholder="2–16 characters"></label>
  <small>HUD portrait colors</small>
  ${Object.entries(palettes).map(([k,colors])=>`<div class="row palette"><span>${k}</span>${colors.map(hex=>btn('swatch','','swatch',k+':#'+hex,`style="background:#${hex}" aria-label="${k} ${hex}" aria-pressed="${state.appearance[k]==='#'+hex}"`)).join('')}</div>`).join('')}
  <small>Storm arts</small><div class="row">${skillButtons}</div>
  <small>Apprentice set</small><div class="row">${SLOTS.map((k,i)=>`<span title="${esc(state.items[i]?.name)}" class="chip">${icon(k)}</span>`).join('')}</div>
  ${saved?'<span>Beginning a new journey replaces your saved hero.</span>':''}
  ${btn('begin','Begin Journey','brass')}</section>`
}
function hud(state){
  return `<aside class="crest">${btn('gear','<img src="./models/hero/sarah/portrait.png" alt="Sarah"><b></b>','avatar')}<div><strong>${esc(state.name==='Zael'?'Sarah':state.name)}</strong>
  ${meter('hp')}${meter('mp')}${meter('xp')}</div></aside>
  <div class="bearing"><div id="compass"></div><i class="navpip" hidden></i><div id="boss" hidden><strong></strong>${meter('boss')}</div></div>
  <section id="region" class="glass"><span class="sky"></span><span class="label"></span></section>
  <nav class="utility">${[['photo','photo','Photo · F8'],['gear','backpack','Equipment · C'],['map','atlas','Atlas · M'],['mute','mute','Mute'],['pause','settings','Settings'],['fullscreen','fullscreen','Full screen'],['collapse','chevron','Loot feed']].map(([k,g,label])=>btn(k,icon(g),'round glass','',`title="${label}" aria-label="${label}"`)).join('')}</nav>
  <div class="mini"><div hidden></div><i>N</i><i>E</i><i>S</i><i>W</i>
  <button value="north" title="North lock" aria-pressed="true">✥</button><button value=".8" aria-label="Zoom in">+</button><button value="1.25" aria-label="Zoom out">−</button></div>
  <div class="dock row">${btn('dash',icon('dash')+'<kbd>Shift</kbd>','buddy','','aria-label="Dash"')}${skillButtons}${btn('interact',icon('touch')+'<kbd>E</kbd>','buddy','','aria-label="Interact"')}</div>
  <div class="hints">${['Ctrl Cursor','C Gear','M Atlas','X Tools'].map(p=>'<span><kbd>'+p.replace(' ','</kbd> ')+'</span>').join(' ')}</div>
  <div id="prompt" class="glass" data-do="interact" hidden></div>`
}
const descriptors={maxHp:'Max HP',maxMp:'Max MP',electricAtk:'Electric ATK',healPower:'Healing',defense:'Defense',critRate:'Crit rate',critMult:'Crit DMG',moveSpeed:'Speed'}
const stat=(k,v)=>k.startsWith('crit')?+(100*v).toFixed(2)+'%':+v.toFixed(2)
const equipped=(s,item)=>s.equipment[item.slot]===item.uid
function compare(s,item){
  if(!item)return ''
  const other=s.items.find(i=>s.equipment[item.slot]===i.uid)
  return `<div><strong style="color:${RARITIES[item.rarity]}">${esc(item.name)}</strong>
  <div>Lv. ${item.level} · ${item.rarity} ${item===other?' / Equipped':''}</div>
  ${Object.entries(item.bonuses).map(([k,v])=>{
    const delta=v-(other?.bonuses[k]||0)
    return `<span class="delta">${descriptors[k]??esc(k)} ${stat(k,v)} ${delta?`<b style="color:var(--${delta>0?'hp':'danger'})">${delta>0?'▲ +':'▼ ' }${stat(k,delta)}</b>`:''}</span> `
  }).join('')}</div>`
}
function cell(item,slot){
  const key=slot||item?.slot
  return btn('item',key?icon(key)+(slot?`<span>${SLOT_LABELS[key]}</span>`:'')+(item?`<b>${item.count??'Lv '+item.level}</b>`:''):'','cell',item?.uid||'',`style="--rarity:${RARITIES[item?.rarity]||'var(--muted)'}" ${item?'':'disabled'}`)
}
const pageSize=30
const folio=`<section class="card folio row">${close()}<div class="person"><h2></h2>
<div class="row"><div class="slots"></div><div id="turntable"></div><div class="slots"></div></div><div class="stats"></div></div><div id="bag"></div></section>`
function fillBag(root,s,{tab,rarity,sort,page,uid}){
  const st=stats(s)
  root.querySelector('h2').textContent=s.name+' · Lv. '+s.level
  root.querySelector('.stats').innerHTML=Object.entries(st).map(([k,v])=>`<div>${icon(symbols[k])}${descriptors[k]} <b>${stat(k,v)}</b></div>`).join('')
  root.querySelectorAll('.slots').forEach((el,i)=>el.innerHTML=(i?['lower','backpack','weapon','secondary']:['helm','upper','gloves','shoes']).map(slot=>cell(s.items.find(x=>x.uid===s.equipment[slot]),slot)).join(''))
  const ranks=Object.keys(RARITIES)
  const items=tab==='Materials'?[]:s.items.filter(i=>!equipped(s,i)&&(!rarity||i.rarity===rarity)).sort((a,b)=>sort?ranks.indexOf(b.rarity)-ranks.indexOf(a.rarity):b.level-a.level)
  if(tab!=='Equipment')for(const [id,name] of Object.entries(MATERIALS))if(s.materials[id])items.push({uid:id,name,count:s.materials[id],slot:'gem'})
  const last=Math.max(0,Math.ceil(items.length/pageSize)-1)
  page=Math.min(page,last)
  const item=s.items.find(i=>i.uid===uid)||items.find(i=>i.uid===uid)
  const worn=item&&equipped(s,item)
  root.querySelector('#bag').innerHTML=`<h2>Inventory <small class="coins">${icon("coin")}${s.gold.toLocaleString()}</small></h2>
  <div class="row tabs">${['Equipment','Materials','All'].map(t=>btn('tab',t==='Equipment'?'Gear':t,tab===t?'active':'',t)).join('')}
  ${btn('sort',sort?'↓ Rarity':'↓ Lv.')}<details class="tiers"><summary>${rarity||'Any tier'} ▾</summary><div>${['',...ranks].map(r=>btn('tier',r||'Any tier',r===rarity?'active':'',r)).join('')}</div></details>
  <select hidden aria-label="Filter rarity"  id="rarity"><option value="">Any tier</option>${ranks.map(r=>`<option ${rarity===r?'selected':''}>${r}</option>`).join('')}</select></div>
  <div class="cells">${Array.from({length:pageSize},(_,i)=>cell(items[page*pageSize+i])).join('')}</div>
  <div class="row pages">${btn('page','‹','',Math.max(0,page-1))} ${items.length} stored · ${page+1} / ${last+1} ${btn('page','›','',Math.min(last,page+1))}</div>
  <div class="row detail">${item?.count?icon('gem')+item.name+' × '+item.count:item?compare(s,item)+btn('wear',worn?'Unequip':'Equip','brass',uid,item.level>s.level?'disabled':'')+(worn?'':btn('discard','Discard','',uid)):icon('backpack')+'<span>Choose an item to compare it with your gear.</span>'}</div>`
}

function settings({quality,channels,fromTitle,fx={}}){
  return `<section class="card settings">${close(fromTitle?'title':'play')}<h2>Settings</h2>
  <nav>${['Display','Camera & lens','Audio','Controls','World & hero'].map((n,i)=>btn('category',n,i===0?'active':'',i)).join('')}</nav>
  <article data-panel="3" hidden><small>Controls</small>
  ${[['W A S D','Move'],['Space','Jump · hold to glide'],['Shift','Dash'],['E','Interact'],['1 – 5 · Q','Storm arts'],['Tab · M','Chart · Aerial view'],['C · I','Equipment'],['Ctrl · X','Cursor · Explorer']].map(([k,t])=>`<p><kbd>${k}</kbd> ${t}</p>`).join('')}
  </article><article data-panel="0"><small>Graphics quality</small>
  <div class="segments">${['performance','balanced','cinematic'].map((q,i)=>btn('preset',['Perf','Balanced','Cinematic'][i],'',q,`aria-pressed="${quality===q}"`)).join('')}</div>
  <select hidden id="quality">${['cinematic','balanced','performance'].map(q=>`<option ${quality===q?'selected':''}>${q}</option>`).join('')}</select>
  </article><article data-panel="1" hidden><small>Exploration & portrait</small><div class="lensGrid">
  ${Object.entries({motionBlur:'Motion Blur',depthOfField:'Bokeh DoF',sunShafts:'Sun Shafts',contactAO:'Contact AO',dapple:'Dappled Light',vibrance:'Vibrance'}).map(([k,label])=>`<label><input type="checkbox" data-fx="${k}" ${fx[k]>0?'checked':''}> ${label}</label>`).join('')}
  </div><label class="row" style="font-size:12px">Blur strength<input type="range" id="blurStrength" value="${Math.round((fx.motionBlur??0)*100)}" min="0" max="100"><output>${Math.round((fx.motionBlur??0)*100)}</output></label>
  <small>F8 · Photo mode</small>
  ${[['depthOfField','DoF Strength'],['horizonBlur','Horizon blur'],['aperture','Aperture'],['focusMode','Focus Mode']].map(([k,name])=>`<label class="row" style="font-size:12px">${name}<input type="range" min="0" max="${k==='focusMode'?2:1}" step="${k==='focusMode'?1:.01}" data-lens="${k}" value="${fx[k]}"><output>${k==='focusMode'?['Auto','Far','Portrait'][fx[k]]:fx[k]}</output></label>`).join('')}
  </article><article data-panel="2" hidden><small>${icon("audio")} Audio mixer</small>${Object.entries(channels).map(([k,v])=>`<label class="row"><span>${k==='sfx'?'SFX':k[0].toUpperCase()+k.slice(1)}</span><input type="range" style="--progress:${Math.round(100*v)}%" data-bus="${k}" value="${Math.round(100*v)}"><output>${Math.round(v*100)}</output></label>`).join('')}
  ${btn('defaults','Reset Defaults')}</article>
  <article data-panel="4" hidden><small>Traveler</small><h2>Sarah</h2><p>Preview a local character with an embedded skeleton and textures.</p><input id="swap" type="file" accept=".glb,.vrm">${btn('restore','Restore Sarah')}<p>Open OLU Studio with F9 for lighting, weather and scene editing.</p></article>
  <div class="row">${fromTitle?btn('title','Back to Title','brass'):btn('title','Save & Title')+btn('gear','Equipment')+btn('play','Resume','brass')}</div></section>`
}
function tools(state,{speed,fly}){
  return `<section class="card tools">${close()}<h2>Explorer</h2>
  <small>Waystones</small>
  <select aria-label="Travel" id="travel"><option value="">Travel to…</option>${ZONES.map(z=>`<option value="${z.id}" ${isAccessible(state,z.island,z.id)?'':'disabled'}>${z.name}</option>`).join('')}</select>
  <small>Time of day</small><div class="row">${['Dawn','Day','Golden','Night'].map((name,i)=>btn('time',name,'',[.023,.25,.46,.75][i])).join('')}</div>
  <small>Movement</small><label class="row">Speed<input type="range" id="speed" style="--progress:${(speed-1)*25}%" value="${speed}" min="1" max="5" step=".5"><output>${speed}×</output></label>
  <label class="toggle"><span>Fly Mode</span><input type="checkbox" id="fly" ${fly?'checked':''}></label>
  <small>Progress</small><div class="row">${btn('exp','+ EXP')+btn('level','+ Level')+btn('sample','Sample Gear')}</div>
  <label class="toggle"><span>Unlock All Regions</span><input type="checkbox" id="unlock" ${state.unlockAllOverride?'checked':''}></label>
  <div class="row">${btn('reset','Reset Discovery')}${btn('studio','OLU Studio · F9','brass')}</div></section>`
}
function dungeon(s,d){
  return `<section class="card dungeon" style="--tint:${['','#69ceb8','#de8963','#6acfea','#b8dcfc','#bd93ee'][d.island]}">${close()}${icon('Ultimate')}
  <small>Dungeon · ${d.waves??3} waves · 1 guardian</small>
  <h2>${esc(d.name)}</h2><strong style="color:var(--${s.level<d.level?'danger':'heal'})">Recommended Lv. ${d.level}–${d.maxLevel}</strong>
  <p>${Object.values(MATERIALS)[1+d.island]} · Gold · EXP</p><p>Guardian reward · Rare or better gear</p>
  ${btn('enter','Enter Dungeon','brass')}</section>`
}

export function createUI(root,emit){
  let state,mode,bag,view,tip,feedEl,toastEl,timer,cache,collapsed=false
  const $=selector=>root.querySelector(selector)
  const fill=()=>fillBag(view,state,bag)
  function show(next,s,o={}){
    state=s; mode=next
    cache={}
    const screens={
      title:()=>`<section class="title"><img src="./astrolabe.svg" alt=""><h1>Our Little<br><em>Universe</em></h1><div class="rule">✦</div>${o.saved?btn('continue','Continue','brass'):''}${btn('new','New Journey',o.saved?'':'brass')}${btn('pause',icon('settings')+' Settings')}</section>`,
      create:()=>creator(s,o.saved),play:()=>hud(s),gear:()=>folio,tools:()=>tools(s,o),pause:()=>settings(o),dungeon:()=>dungeon(s,o.dungeon)
    }
    if(!view){
      root.insertAdjacentHTML('afterbegin','<div id="screen"></div><div class="glass" id="toast" hidden></div><div id="feed"></div><div class="glass" id="tip" hidden></div>')
      view=$('#screen');tip=$('#tip');feedEl=$('#feed');toastEl=$('#toast')
    }
    tip.hidden=true
    if(next!=='play')toastEl.hidden=true
    feedEl.hidden=mode!=='play'||collapsed
    view.className='mode-'+mode
    view.innerHTML=screens[mode]?.()||''
    for(const range of view.querySelectorAll('input[type=range]')){
      const track=()=>range.style.setProperty('--progress',100*(range.value-range.min)/((Number(range.max)||100)-range.min)+'%')
      range.addEventListener('input',track)
      track()
    }
    if(next==='pause')$('[data-panel="0"]').append(distanceControls().panel)
    if(next==='gear'){bag={tab:'Equipment',rarity:'',page:0};fill()}
    if(next==='play'){
      cache.slots=[...view.querySelectorAll('.skill')].map(el=>({el,circle:el.querySelector('.sweep circle'),num:el.querySelector('b')}))
      cache.compass=$('#compass')
      cache.pip=$('.navpip')
      const collapseBtn=view.querySelector('[data-do=collapse]')
      if(collapseBtn)collapseBtn.setAttribute('aria-expanded',String(!collapsed))
      for(let i=-3;i<12;i++){
        const tick=document.createElement('b');tick.style.left=(i*84)+'px'
        tick.textContent=['N','E','S','W'][(i+4)%4];cache.compass.append(tick)
      }
    }
  }
  root.addEventListener('click',e=>{
    const openTiers=root.querySelector('details.tiers[open]')
    if(openTiers&&!e.target.closest('details.tiers'))openTiers.open=false
    const b=e.target.closest('[data-do]')
    if(!b)return
    const {do:a,value:v}=b.dataset
    tip.hidden=true
    if(a==='category'){
      view.querySelectorAll('[data-panel]').forEach(el=>el.hidden=el.dataset.panel!==v)
      view.querySelectorAll('nav button').forEach(el=>el.classList.toggle('active',el===b))
      return
    }
    if(a==='restore')return emit('swap',null)
    if(a==='preset'||a==='tier'){
      if(a==='tier'&&openTiers)openTiers.open=false
      const control=$(a==='preset'?'#quality':'#rarity')
      control.value=v
      control.dispatchEvent(new Event('change',{bubbles:true}))
      return
    }
    if(a==='swatch'){
      const [k,col]=v.split(':')
      state.appearance[k]=col
      b.parentElement.querySelectorAll('button').forEach(el=>el.setAttribute('aria-pressed',el===b))
      $('.archetype.active svg').outerHTML=portrait(state.appearance)
      return emit('change')
    }
    if(a==='collapse'){
      collapsed=!collapsed
      feedEl.hidden=collapsed
      b.setAttribute('aria-expanded',String(!collapsed))
      return
    }
    if(a==='begin'){
      const name=$('#heroName').value.trim()
      if(name.length<2||name.length>16)return
      state.name=name
    }
    if(mode==='gear'&&['wear','discard','tab','page','sort','item'].includes(a)){
      if(a==='wear'||a==='discard'){
        const item=state.items.find(i=>i.uid===v)
        if(a==='discard'){removeItem(state,v);bag.uid=null}
        else if(equipped(state,item))unequipSlot(state,item.slot)
        else equipItem(state,v)
        emit('change')
      }
      if(a==='tab'){bag.tab=v;bag.page=0;bag.uid=null}
      if(a==='page')bag.page=+v
      if(a==='sort')bag.sort=!bag.sort
      if(a==='item')bag.uid=v
      return fill()
    }
    if(a==='cast'&&mode!=='play')return
    emit(a,a==='cast'||a==='time'?+v:v)
  })
  root.addEventListener('input',({target:t})=>{
    if(t.type==='range')t.style.setProperty('--progress',100*(+t.value-Number(t.min))/(Number(t.max||100)-Number(t.min))+'%')
    if(t.id==='sunclock')emit('time',+t.value)
    if(t.dataset.lens){
      const k=t.dataset.lens
      emit('fx',{[k]:+t.value})
      t.nextElementSibling.value=k==='focusMode'?['Auto','Far','Portrait'][t.value]:t.value
      if(k==='depthOfField'&&$('[data-fx=depthOfField]'))$('[data-fx=depthOfField]').checked=+t.value>0
    }
    if(t.dataset.fx){
      const k=t.dataset.fx,v=t.checked?(k==='motionBlur'?.46:k==='depthOfField'?.64:1):0
      emit('fx',{[k]:v})
      if(k==='motionBlur'){
        const slider=$('#blurStrength')
        slider.value=v*100;slider.nextElementSibling.value=slider.value
      }
    }
    if(t.id==='blurStrength'){
      t.nextElementSibling.value=t.value
      $('[data-fx=motionBlur]').checked=+t.value>0
      emit('fx',{motionBlur:+t.value/100})
    }
    if(t.dataset.bus){t.nextElementSibling.value=t.value;emit('audio',[t.dataset.bus,+t.value/100])}
    if(t.id==='heroName')$('[data-do="begin"]').disabled=t.value.trim().length<2
    if(t.id==='speed'){t.nextElementSibling.value=t.value+'×';emit('speed',+t.value)}
  })
  root.addEventListener('change',({target:t})=>{
    if(t.id==='swap'&&t.files[0])emit('swap',t.files[0])
    if(t.id==='quality')for(const b of root.querySelectorAll('[data-do=preset]'))b.setAttribute('aria-pressed',b.dataset.value===t.value)
    if(t.id==='rarity'){bag.rarity=t.value;bag.page=0;fill()}
    if(t.id==='quality'||t.id==='travel'&&t.value)emit(t.id,t.value)
    if(t.id==='unlock'||t.id==='fly'){
      emit(t.id,t.checked)
      if(t.id==='unlock')for(const opt of root.querySelectorAll('#travel option[value]:not([value=""])')){
        const z=ZONES.find(z=>z.id===opt.value)
        opt.disabled=!isAccessible(state,z.island,z.id)
      }
    }
  })
  root.addEventListener('pointerover',e=>{
    const b=e.target.closest('.skill,.cell')
    if(!b||b.disabled){tip.hidden=true;return}
    const skill=SKILLS[b.dataset.tip]
    if(skill)tip.innerHTML=`<div><strong>${skill.name}</strong><p>${skill.description}</p><small>${skill.mp} MP · ${skill.cooldown}s cooldown</small></div>`
    else{
      const item=state.items.find(i=>i.uid===b.dataset.value)
      const other=item&&state.items.find(i=>i.uid===state.equipment[item.slot])
      tip.innerHTML=item?compare(state,item)+(other!==item?compare(state,other):''):MATERIALS[b.dataset.value]||''
    }
    const box=b.getBoundingClientRect()
    tip.hidden=false
    tip.style.left=Math.max(10,Math.min(innerWidth-tip.offsetWidth-10,box.left))+'px'
    tip.style.top=(box.top>tip.offsetHeight+16?box.top-tip.offsetHeight-8:box.bottom+8)+'px'
  })
  root.addEventListener('pointerout',()=>{tip.hidden=true})
  function bar(id,n,max){
    if(cache[id]===n+'/'+max)return
    cache[id]=n+'/'+max
    const el=$('.meter.'+id)
    el.style.setProperty('--fill',Math.max(0,Math.min(1,n/max)))
    const text=`${Math.ceil(n)} / ${max}`
    if(id==='xp')el.title='EXP '+text
    else el.lastElementChild.textContent=text
  }
  function update({state:s,region,day,yaw,boss,cooldowns,waypoint,position}){
    if(mode!=='play')return
    if(cache.level!==s.level){
      cache.level=s.level;cache.stats=stats(s)
      $('.avatar b').textContent='Lv. '+s.level
    }
    bar('hp',s.hp,cache.stats.maxHp);bar('mp',s.mp,cache.stats.maxMp)
    bar('xp',s.level===100?1:s.exp,s.level===100?1:expForLevel(s.level))
    const isDay=day>.5
    if(isDay!==cache.isDay){
      cache.isDay=isDay
      root.dataset.sky=isDay?'day':'night'
      $('#region .sky').innerHTML=icon(isDay?'sun':'moon')
      $('.mini').classList.toggle('night',!isDay)
    }
    if(region!==cache.label){
      cache.label=region
      $('#region .label').textContent=region
      $('.mini div').textContent=region.split(' ·')[0]
    }
    if(cache.yaw!==yaw){cache.yaw=yaw;cache.compass.style.setProperty("--scroll",`${-((yaw/(2*Math.PI)%1+1)%1)*336}px`)}
    cache.pip.hidden=!waypoint
    if(waypoint){
      const bearing=Math.atan2(waypoint.x-position.x,position.z-waypoint.z)-yaw
      cache.pip.style.left=(165+Math.atan2(Math.sin(bearing),Math.cos(bearing))*48)+'px'
      cache.pip.textContent=waypoint.icon||'◆'
    }
    if(cache.boss!==boss?.name){
      cache.boss=boss?.name
      $('#boss').hidden=!boss
      if(boss)$('#boss strong').textContent='♛ '+boss.name
    }
    if(boss)bar('boss',boss.hp,boss.maxHp)
    cache.slots.forEach(({el,circle,num},i)=>{
      const cd=Math.max(0,cooldowns?.[i]||0),skill=SKILLS[i]
      if(cache[i]===cd&&cache.mpValue===s.mp)return
      cache[i]=cd
      circle.setAttribute('stroke-dasharray',100*cd/skill.cooldown+' 100')
      num.textContent=cd?cd.toFixed(1):''
      el.classList.toggle('low',s.mp<skill.mp)
    })
    cache.mpValue=s.mp
  }
  function toast(text){
    if(mode!=='play'&&mode!=='tools'&&mode!=='map')return
    toastEl.textContent='✦  '+text+'  ✦'
    toastEl.hidden=false;clearTimeout(timer)
    timer=setTimeout(()=>toastEl.hidden=true,2600)
  }
  function feed(text){
    const el=document.createElement('div')
    el.textContent=text;el.className='glass';feedEl.prepend(el)
    if(feedEl.children.length>4)feedEl.lastChild.remove()
    setTimeout(()=>el.remove(),3200)
  }
  function prompt(text,x,y){
    const el=$('#prompt')
    if(!el)return
    el.hidden=!text
    if(!text)return
    el.textContent='[E] '+text
    el.style.left=x+'px';el.style.top=y+'px'
  }
  function dialogue({name,line}){
    $('.dialogue')?.remove()
    const card=document.createElement('aside')
    card.className='dialogue glass'
    card.innerHTML=`<img src="./astrolabe.svg" alt=""><div><strong>${esc(name)}</strong><p>${esc(line)}</p></div>`
    view.append(card)
    setTimeout(()=>card.remove(),4500)
  }
  function photo(active,phase,fx){
    $('.photo')?.remove()
    if(!active)return
    root.insertAdjacentHTML('beforeend',`<aside class="photo"><div class="guides"></div><section class="glass">
    <strong>Portrait</strong><label>Time of day <input id="sunclock" type="range" min="0" max="1" step=".001" value="${phase}"></label>
    <label>Bokeh <input type="range" min="0" max="1" step=".01" data-lens="depthOfField" value="${fx.depthOfField}"><output>${fx.depthOfField}</output></label>
    <button id="clean">Hide guides</button>${btn('photo','Exit · F8')}</section></aside>`)
    $('#clean').onclick=()=>$('.photo').hidden=true
  }
  return {show,update,toast,feed,prompt,dialogue,photo}
}
