import test from 'node:test'
import assert from 'node:assert/strict'
import { amplitude, channelResponse, eyeDiagram, samplesPerUI } from '../src/channel.ts'
import { microstrip, defaultStackup } from '../src/microstrip.ts'

const matched = { z0:50, er:1, length:0.299792458, loss:0, load:50 } // 1 ns flight
const near=(v,w,tol=1e-10)=>assert.ok(Math.abs(v-w)<=tol, `${v} differs from ${w}`)
test('matched lossless line is reflectionless and delays the transmitted wave by 1 ns',()=>{
  const {s11,s21}=channelResponse(matched).at(.25)
  near(amplitude(s11),0); near(s21[0],0); near(s21[1],-1)
})
test('matched line insertion loss scales with length and sqrt(f)',()=>{
  const m=channelResponse({...matched, length:.5,loss:8})
  for(const [ghz,expected] of [[0,0],[1,-4],[4,-8]]){
    near(20*Math.log10(amplitude(m.at(ghz).s21)),expected)
    near(amplitude(m.at(ghz).s11),0)
  }
})
test('quarter-wave transformer matches 50 Ω to 100 Ω; lossless power is conserved off-match',()=>{
  const m=channelResponse({...matched,z0:Math.sqrt(50*100),load:100})
  near(amplitude(m.at(.25).s11),0)
  for(const f of [0,.17,.25,.79,3]){
    const s=m.at(f)
    near(amplitude(s.s11)**2+amplitude(s.s21)**2,1)
  }
})
test('zero-length discontinuity returns the correct loaded DC gain independent of line Z₀',()=>{
  const m=channelResponse({...matched,z0:18,load:125,length:0,loss:12})
  const s=m.at(4)
  near(s.s11[0],75/175)
  near(s.s21[0]*.5*Math.sqrt(125/50),125/175)
})
test('passive PCB channel only dissipates incident power',()=>{
  const m=channelResponse({...matched,...microstrip(defaultStackup),load:25,loss:10})
  for(let f=.1;f<=8;f+=.1){
    const s=m.at(f)
    assert.ok(amplitude(s.s11)**2+amplitude(s.s21)**2<1)
  }
})
test('folded periodic eye has the loaded mean voltage and a nearly half-volt ideal opening',()=>{
  const eye=eyeDiagram(matched,1)
  assert.equal(eye.traces.length,128)
  near(eye.opening,.5,.01)
  for(const load of [25,50,100]){
    const e=eyeDiagram({...matched,load,loss:3},4)
    const samples=e.traces.flatMap(t=>t.slice(0,samplesPerUI))
    near(samples.reduce((a,b)=>a+b,0)/samples.length,.5*load/(50+load))
  }
})
test('aligned lossless matched eye is invariant to length; loss and rate can close it',()=>{
  near(eyeDiagram({...matched,length:1},4).opening,eyeDiagram(matched,4).opening)
  const lossy={...matched,length:.5,loss:8}
  const slow=eyeDiagram(lossy,1),fast=eyeDiagram(lossy,4)
  assert.ok(slow.opening<eyeDiagram(matched,1).opening)
  assert.ok(fast.opening < slow.opening-.1)
  assert.equal(eyeDiagram(lossy,16).opening,0)
})
test('rejects invalid line, rate and frequency inputs',()=>{
  for(const changes of [{er:.9},{length:-1},{loss:-1},{load:0},{load:Infinity},{z0:NaN}]){
    assert.throws(()=>channelResponse({...matched,...changes}),RangeError)
  }
  assert.throws(()=>channelResponse(matched).at(-1),RangeError)
  assert.throws(()=>eyeDiagram(matched,0),RangeError)
})

