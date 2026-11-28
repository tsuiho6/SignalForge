import test from 'node:test'
import assert from 'node:assert/strict'
import { neckResponse, locateNeck, neckDefaults, speed } from '../src/neck.ts'
import { defaultStackup, microstrip } from '../src/microstrip.ts'

const normal={z0:50,er:4}, neck={z0:100,er:1}
const near=(a,b,tol=1e-10)=>assert.ok(Math.abs(a-b)<=tol,`${a} vs ${b}`)
test('separate flight times use the correct medium on each leg',()=>{
  const m=neckResponse(normal,neck,149.896229,149.896229,.4)
  near(m.first,2); near(m.second,3)
  near(m.reflected(1.99),0); near(m.reflected(2.2),1/12)
  near(m.reflected(2.9),1/6)
})
test('both transmissions and all internal bounces restore the DC matched baseline',()=>{
  const m=neckResponse(normal,neck,100,50,.2)
  near(m.events[0].delta,1/6)
  near(m.events[1].delta,-4/27)
  near(m.events[2].delta,-4/243)
  near(m.reflected(14),0,2e-12)
})
test('translating the narrow segment shifts both echoes equally without changing amplitude',()=>{
  const a=neckResponse(normal,neck,200,100,.4), b=neckResponse(normal,neck,350,100,.4)
  const shift=300/speed(normal.er)
  near(b.first-a.first,shift); near(b.second-a.second,shift)
  for(const dt of [0,.15,.55,.75,1.3]) near(a.reflected(a.first+dt),b.reflected(a.first+dt+shift))
})
test('short neck ramps overlap, long neck has a first plateau',()=>{
  const a=neckResponse(normal,neck,100,5,.4), b=neckResponse(normal,neck,100,120,.4)
  assert.equal(a.plateau,false); assert.equal(b.plateau,true)
  assert.ok(Math.max(...a.knots.map(t=>a.reflected(t)))<1/6)
  near(b.reflected(b.first+.4),1/6)
  near(b.second-a.second,230/speed(neck.er))
})
test('matched cross section and zero-length defect produce zero reflection',()=>{
  for(const m of [neckResponse(normal,normal,100,100,.4),neckResponse(normal,neck,100,0,.4)]){
    assert.equal(m.events.length,0); assert.equal(m.reflected(8),0); assert.equal(m.plateau,false)
  }
})
test('inverse measurement reconstructs known microstrip position and physical length',()=>{
  const base=microstrip(defaultStackup), local=microstrip({...defaultStackup,width:neckDefaults.width})
  const m=neckResponse(base,local,300,120,.4)
  const estimate=locateNeck(m.first,m.second,m.v0,m.v1)
  near(estimate.start,300); near(estimate.length,120)
  assert.notEqual(m.v0,m.v1)
  near(m.first,3.584,0.01); near(m.spacing,1.396,0.01)
})
test('invalid geometry, rise times and inverted time picks rejected',()=>{
  assert.throws(()=>neckResponse(normal,neck,900,200,.4),RangeError)
  assert.throws(()=>neckResponse(normal,neck,10,-2,.4),RangeError)
  assert.throws(()=>neckResponse(normal,neck,10,10,0),RangeError)
  assert.throws(()=>locateNeck(4,2,150,160),RangeError)
})
