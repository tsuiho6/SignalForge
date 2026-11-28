import test from 'node:test'
import assert from 'node:assert/strict'
import { eyeFromResponse, patternBit, patternIndex, samplesPerUI } from '../src/channel.ts'
import { echoTiming, echoCopies } from '../src/eyeEcho.ts'
import { neckChannel } from '../src/neckChannel.ts'

const model=length=>neckChannel({start:113,width:.17,length})
const near=(a,b,tol=1e-9)=>assert.ok(Math.abs(a-b)<tol,`${a} vs ${b}`)
test('limiting trace IDs select the true extrema of the labelled transmitted bits',()=>{
  for(const [rate,length,one,zero] of [[5.5,100,5,86],[5.5,200,37,26],[4,100,27,122],[4,200,73,102]]) {
    const e=eyeFromResponse(model(length),rate,.5)
    assert.deepEqual([e.minOneTrace,e.maxZeroTrace],[one,zero])
    assert.equal(patternBit(one),1); assert.equal(patternBit(zero),0)
    const centers=e.traces.map(t=>t[samplesPerUI])
    assert.equal(centers[one],Math.min(...centers.filter((_,b)=>patternBit(b)===1)))
    assert.equal(centers[zero],Math.max(...centers.filter((_,b)=>patternBit(b)===0)))
    near(centers[one]-centers[zero],e.opening)
  }
  assert.equal(patternIndex(-1),127); assert.equal(patternBit(-1),0)
  assert.equal(patternIndex(128),0); assert.equal(patternBit(128),1)
})

test('forward arrival samples and backward source bits use distinct time origins',()=>{
  for(const [rate,length,nearest,offset,phase] of [[5.5,100,204,-6,.134],[5.5,200,407,-13,.768],[4,100,148,-5,.870],[4,200,296,-9,.240]]) {
    const t=echoTiming(length,model(length).local.er,rate)
    assert.equal(t.nearest,nearest); assert.equal(t.bitOffset,offset)
    near(t.sourcePhase,phase,.001)
    near(t.bitOffset+t.sourcePhase+t.delayUI,.5)
    near(t.arrival,t.delayNs*rate*32)
  }
  // The nearest sample can roll over into the next UI even though the arrival is fractional.
  const wrap=echoTiming(299.792458/2,1,31.8/32)
  assert.equal(wrap.nearest,32); assert.equal(wrap.nearest%32,0)
})

test('an integer-UI internal round trip selects the previous bit, including the cyclic boundary',()=>{
  const m=model(100)
  const rate=1/echoTiming(100,m.local.er,1).delayNs
  const {q,first}=echoCopies(m,100,rate)
  const uniform=eyeFromResponse(model(0),rate,.5)
  const received=eyeFromResponse(m,rate,.5)
  for(let b=0;b<128;b++) {
    const sample=n=>uniform.traces[patternIndex(b-n)][32]
    near(first[b],q*(1-q)*sample(1))
    let total=0
    for(let n=0;n<12;n++) total+=(1-q)*q**n*sample(n)
    near(total,received.traces[b][32])
  }
})

test('a matched width has no echo replica',()=>{
  const copies=echoCopies(neckChannel({start:113,length:100,width:.4}),100,5.5)
  assert.equal(copies.q,0)
  assert.ok(copies.first.every(v=>v===0))
})
