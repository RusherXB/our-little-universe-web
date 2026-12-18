import test from 'node:test'
import assert from 'node:assert/strict'
import {ZONES} from '../src/rpg/config.js'
import {confine,permitted,project,unproject} from '../src/rpg/travel.js'
test('chart, aerial and minimap share a reversible projection and locked borders',()=>{
  const state={discovered:['haven','sunlit-1']}
  const chart={half:100,id:1,zones:ZONES.slice(1,5),edges:[-50,0,50]}
  for(let x=-100;x<=100;x+=.25){
    assert.ok(Math.abs(unproject(project(x,100),100)-x)<1e-10)
    assert.equal(permitted(state,chart,x,0),x< -50)
  }
  const p={x:2,y:135,z:3}
  assert.equal(confine(state,chart,p).id,'sunlit-2')
  assert.ok(p.x< -50)
  state.unlockAllOverride=true
  assert.equal(permitted(state,chart,50,1),true)
})
