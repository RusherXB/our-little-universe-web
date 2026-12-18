import {addMaterial} from './progression.js'
import {isAccessible} from './discovery.js'

export function harvest(state, tree) {
  if (!tree || tree.felled || state.felled.includes(tree.id)) return false
  state.felled.push(tree.id)
  addMaterial(state,'wood_log')
  return true
}
export function zoneAt(chart,x){
  let i=0
  while(i<chart.edges.length && x>=chart.edges[i]) i++
  return chart.zones[i]
}
export function permitted(state,chart,x,z){
  return Math.max(Math.abs(x),Math.abs(z))<=chart.half && (chart.blocked?!chart.blocked(state,x,z):isAccessible(state,chart.id,zoneAt(chart,x).id))
}
export function confine(state,chart,p){
  const x=p.x,z=p.z
  let edge=chart.half
  for(let i=0;i<chart.edges.length;i++){
    if(!isAccessible(state,chart.id,chart.zones[i+1].id)){
      edge=chart.edges[i]-.75
      break
    }
  }
  p.x=Math.max(-chart.half,Math.min(edge,x))
  p.z=Math.max(-chart.half,Math.min(chart.half,z))
  return x>edge && edge!==chart.half ? zoneAt(chart,edge+1) : null
}
export const project=(x,half)=>.5+.5*x/half
export const unproject=(u,half)=>(u-.5)*2*half
