import test from 'node:test'
import assert from 'node:assert/strict'
import { amplitude, eyeFromResponse } from '../src/channel.ts'
import { neckChannelLink, neckDefaults, neckResponse, readNeckLink } from '../src/neck.ts'
import { neckChannel } from '../src/neckChannel.ts'

const near=(actual,expected,tol=1e-10)=>assert.ok(Math.abs(actual-expected)<tol,`${actual} vs ${expected}`)
const model=neckChannel(neckDefaults)
const reference=neckChannel({...neckDefaults,width:.4})

test('TDR link restores all four controls on a fresh open; incomplete or off-grid presets are ignored',()=>{
  const settings={start:113,length:200,width:.17,rise:.8}
  const url=neckChannelLink(settings)
  assert.deepEqual(readNeckLink(url),settings)
  for(const hash of ['#neck-channel',url.replace('&width=0.17',''),url.replace('width=0.17','width=0.175'),url.replace('length=200','length=999')])
    assert.equal(readNeckLink(hash),null)
})

test('quarter-wave reflection peak, transmission dip, then half-wave cancellation',()=>{
  const quarter=299.792458/(4*neckDefaults.length*Math.sqrt(model.local.er))
  near(model.firstPeakGHz,quarter)
  const ratio=(model.local.z0/model.normal.z0)**2
  const s=model.at(quarter)
  near(amplitude(s.s11),(ratio-1)/(ratio+1))
  near(amplitude(s.s21),2*Math.sqrt(ratio)/(1+ratio))
  for(const f of [0,2*quarter,4*quarter]) {
    near(amplitude(model.at(f).s11),0)
    near(amplitude(model.at(f).s21),1)
  }
  const longer=neckChannel({...neckDefaults,length:240})
  near(longer.firstPeakGHz,quarter/2)
  near(amplitude(longer.at(quarter/2).s11),amplitude(s.s11))
  near(amplitude(longer.at(quarter/2).s21),amplitude(s.s21))
})

test('moving the neck preserves complex transmission and shifts reflection phase by the round trip',()=>{
  const moved=neckChannel({...neckDefaults,start:500})
  for(const f of [.1,.43,1.5,8]) {
    const a=model.at(f), b=moved.at(f)
    const phase=2*Math.PI*f*400*Math.sqrt(model.normal.er)/299.792458
    near(b.s11[0],a.s11[0]*Math.cos(phase)+a.s11[1]*Math.sin(phase))
    near(b.s11[1],a.s11[1]*Math.cos(phase)-a.s11[0]*Math.sin(phase))
    near(b.s21[0],a.s21[0]); near(b.s21[1],a.s21[1])
    near(amplitude(b.s11)**2+amplitude(b.s21)**2,1)
  }
})

test('input reflection agrees with the near-end TDR echo train in magnitude and phase',()=>{
  const tdr=neckResponse(model.normal,model.local,neckDefaults.start,neckDefaults.length,neckDefaults.rise)
  for(const f of [.12,.5,1.3]) {
    const s=model.at(f)
    // TDR deltas are volts with ½ V incident. Omitted echoes lie beyond its 14 ns window.
    near(s.s11[0],tdr.events.reduce((v,e)=>v+2*e.delta*Math.cos(2*Math.PI*f*e.time),0),1e-9)
    near(s.s11[1],tdr.events.reduce((v,e)=>v-2*e.delta*Math.sin(2*Math.PI*f*e.time),0),1e-9)
  }
})

test('equal width or zero length reproduces the matched uniform complex response and eye',()=>{
  const refEye=eyeFromResponse(reference,4,.5)
  for(const settings of [{...neckDefaults,length:0},{...neckDefaults,width:.4,start:750,length:240}]) {
    const noDefect=neckChannel(settings)
    assert.equal(noDefect.firstPeakGHz,null)
    near(noDefect.delay,reference.delay)
    for(const f of [0,.12,2.8,8]) {
      const s=noDefect.at(f)
      const phase=2*Math.PI*f*1000*Math.sqrt(model.normal.er)/299.792458
      near(amplitude(s.s11),0); near(s.s21[0],Math.cos(phase)); near(s.s21[1],-Math.sin(phase))
    }
    const eye=eyeFromResponse(noDefect,4,.5)
    near(eye.opening,refEye.opening)
    eye.traces.forEach((row,i)=>row.forEach((v,j)=>near(v,refEye.traces[i][j])))
  }
  assert.ok(eyeFromResponse(model,4,.5).opening < refEye.opening-.01)
})

test('shortest neck can move the first peak out of band; invalid geometry is rejected',()=>{
  assert.ok(neckChannel({...neckDefaults,length:5}).firstPeakGHz>8)
  for(const bad of [{length:-1},{start:900,length:120},{width:0},{length:NaN}])
    assert.throws(()=>neckChannel({...neckDefaults,...bad}),RangeError)
})
