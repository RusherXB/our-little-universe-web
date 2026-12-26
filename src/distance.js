// Metres in world space. Keep the same controls across game and Studio.
export const bounds={
  range:['Render Distance',180,2400,10,1200],
  unlimited:['Unlimited'],
  flora:['Grass & flora',40,160,4,104],
  shadows:['Shadow distance',28,112,2,52],
  detail:['Detail / LOD bias',.6,1.6,.05,1],
  clarity:['Atmospheric clarity',0,1,.05,.5]
}
export function normalize(p={}){
  const out={}
  for(const [k,[,min,max,,def]] of Object.entries(bounds))
    out[k]=min===undefined?p[k]===true:Number.isFinite(p[k])?Math.max(min,Math.min(max,p[k])):def
  return out
}
export const distance=normalize()
if(typeof window!=='undefined'){
  try{Object.assign(distance,normalize(JSON.parse(window.localStorage.getItem('olu.distance')||'{}')))}catch{}
}
export const floraRadius={value:distance.flora}
export const horizon={value:distance.unlimited?10000:distance.range}
export function distanceControls(){
  const panel=document.createElement('div')
  panel.className='distances'
  function sync(){
    for(const input of panel.querySelectorAll('input')){
      const k=input.name
      if(k==='unlimited')input.checked=distance[k]
      else{
        input.value=distance[k]
        input.style.setProperty('--progress',100*(input.value-input.min)/(input.max-input.min)+'%')
        input.disabled=k==='range'&&distance.unlimited
        input.nextElementSibling.value=input.disabled?'∞ Unlimited':input.value+(k==='detail'?'×':k==='clarity'?'':' m')
      }
    }
  }
  for(const [k,[name,min,max,step]] of Object.entries(bounds)){
    const label=document.createElement('label')
    label.className='row'
    label.innerHTML='<span>'+name+'</span>'+(min===undefined?'<input type="checkbox">':'<input type="range" min="'+min+'" max="'+max+'" step="'+step+'"><output></output>')
    const input=label.querySelector('input')
    input.name=k
    input.dataset.testid='distance-'+k
    input.oninput=()=>{
      distance[k]=min===undefined?input.checked:input.valueAsNumber
      floraRadius.value=distance.flora
      sync()
      try{localStorage.setItem('olu.distance',JSON.stringify(distance))}catch{}
    }
    panel.append(label)
  }
  sync()
  return {panel,sync}
}
