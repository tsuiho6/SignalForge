import test from 'node:test'
import assert from 'node:assert/strict'
import { band, feed, pdnDefaults, networkImpedance, selfResonance, sweepPdn } from '../src/pdn.ts'
const {c1,c2} = pdnDefaults
const near=(actual,expected,tol=1e-9)=>assert.ok(Math.abs(actual-expected)<=tol,`${actual} vs ${expected}`)

test('open decouplers at DC leave the feed resistance; feed alone follows series RL',()=>{
  near(networkImpedance([c1,c2])(0),10)
  near(networkImpedance([])(1e7),Math.hypot(10,2*Math.PI*1e7*feed.lNh*1e-6))
})
test('single capacitor at self-resonance is an ESR shunt on the feed',()=>{
  const f=selfResonance(c1)
  near(f/1e6,1.59155,.00001)
  const x=2*Math.PI*f*feed.lNh*1e-6
  const expected=c1.esrMohm*Math.hypot(feed.rMohm,x)/Math.hypot(feed.rMohm+c1.esrMohm,x)
  near(networkImpedance([c1])(f),expected)
  near(selfResonance({...c1,uf:4*c1.uf}),f/2)
  near(selfResonance({...c1,eslNh:4*c1.eslNh}),f/2)
})
test('identical parallel branches equal a single doubled C with halved ESR and ESL',()=>{
  const twin=networkImpedance([c1,c1])
  const equivalent=networkImpedance([{uf:c1.uf*2,esrMohm:c1.esrMohm/2,eslNh:c1.eslNh/2}])
  for(const f of [1e4,1e6,1e7,1e9]) near(twin(f),equivalent(f))
  assert.equal(sweepPdn(c1,c1).peak,null)
})
test('single-cap reference is unchanged when C2 is connected or disconnected',()=>{
  const before=sweepPdn(c1), after=sweepPdn(c1,c2)
  assert.equal(before.peak,null)
  assert.equal(before.points[0].hz,band.min)
  assert.equal(before.points.at(-1).hz,band.max)
  before.points.forEach((p,i)=>near(p.active,after.points[i].single))
})
test('default peak lies between both SRFs, above target and above the single-cap baseline',()=>{
  const {peak}=sweepPdn(c1,c2), net=networkImpedance([c1,c2])
  assert.ok(peak && selfResonance(c1)<peak.hz && peak.hz<selfResonance(c2))
  assert.ok(net(peak.hz*.999)<peak.mohm && net(peak.hz*1.001)<peak.mohm)
  near(peak.hz/1e6,15.39,.01); near(peak.mohm,354.3,.1)
  assert.ok(peak.mohm>pdnDefaults.targetMohm && peak.single<pdnDefaults.targetMohm)
  near(sweepPdn(c2,c1).peak.mohm,peak.mohm,1e-6)
})
test('increased ESR damps the local peak below target and can remove it entirely',()=>{
  near(sweepPdn(c1,{...c2,esrMohm:60}).peak.mohm,88.8,.1)
  assert.equal(sweepPdn(c1,{...c2,esrMohm:200}).peak,null)
})
test('positive finite branch parameters and nonnegative finite frequencies required',()=>{
  for(const bad of [{uf:0},{uf:NaN},{esrMohm:-1},{eslNh:Infinity}])
    assert.throws(()=>networkImpedance([{...c1,...bad}]),RangeError)
  for(const f of [-1,NaN,Infinity]) assert.throws(()=>networkImpedance([c1])(f),RangeError)
})

