import test from 'node:test'
import assert from 'node:assert/strict'
import { eyeFromResponse, samplesPerUI } from '../src/channel.ts'
import { echoComponents, echoTiming } from '../src/eyeEcho.ts'
import { neckChannel } from '../src/neckChannel.ts'

const model=neckChannel({start:113,length:200,width:.17})
const near=(actual,expected,tol=1e-11)=>assert.ok(Math.abs(actual-expected)<tol,`${actual} vs ${expected}`)
test('all three path waveforms reconstruct the independent full channel at every folded sample',()=>{
  for(const [rate,target,flip] of [[5.5,37,undefined],[5.5,37,24],[4,37,undefined],[4,37,24],[16,0,127],[.5,127,0]]){
    const p=echoComponents(model,200,rate,target,flip)
    const total=eyeFromResponse(model,rate,.5,flip).traces[target]
    total.forEach((v,j)=>near(p.direct[j]+p.first[j]+p.later[j],v))
  }
})

test('source stays pinned at #24; signed center deltas in mV explain both flip trials',()=>{
  for(const [rate,source,expected] of [
    [5.5,24,[.001422491,23.605156618,-.000003178]],
    [4,28,[.001939252,.000768811,-.000006136]]
  ]){
    assert.equal(37+echoTiming(200,model.local.er,rate).bitOffset,source)
    const a=echoComponents(model,200,rate,37),b=echoComponents(model,200,rate,37,24)
    for(const [i,key] of ['direct','first','later'].entries()) {
      near(1000*(b[key][samplesPerUI]-a[key][samplesPerUI]),expected[i],1e-8)
    }
  }
})

test('with a one-UI round trip the tail equals the explicitly delayed sum starting at two round trips',()=>{
  const rate=1/echoTiming(200,model.local.er,1).delayNs
  const q=((model.local.z0-model.normal.z0)/(model.local.z0+model.normal.z0))**2
  const uniform=eyeFromResponse(neckChannel({start:113,length:0,width:.4}),rate,.5,127)
  const p=echoComponents(model,200,rate,0,127)
  for(let j=0;j<p.later.length;j++){
    let expected=0
    for(let n=2;n<=12;n++) expected+=(1-q)*q**n*uniform.traces[128-n][j]
    near(p.later[j],expected)
  }
})

test('matched geometry and zero-length necks leave only the direct waveform',()=>{
  for(const [length,width] of [[200,.4],[0,.17]]){
    const line=neckChannel({start:113,length,width})
    const p=echoComponents(line,length,4,37,24)
    assert.ok(p.first.every(v=>v===0) && p.later.every(v=>v===0))
    const total=eyeFromResponse(line,4,.5,24).traces[37]
    total.forEach((v,j)=>near(p.direct[j],v))
  }
})
