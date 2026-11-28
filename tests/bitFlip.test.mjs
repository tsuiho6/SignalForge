import test from 'node:test'
import assert from 'node:assert/strict'
import { eyeFromResponse, patternBit, patternIndex, samplesPerUI } from '../src/channel.ts'
import { echoTiming } from '../src/eyeEcho.ts'
import { neckChannel } from '../src/neckChannel.ts'

const model=neckChannel({start:113,length:200,width:.17})
const center=(eye,i)=>eye.traces[i][samplesPerUI]
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,`${a} vs ${b}`)
test('flipping the 5.5 Gb/s echo source and retaining that edit at 4 Gb/s re-ranks the entire word',()=>{
  const baseline=eyeFromResponse(model,5.5,.5)
  const target=baseline.minOneTrace
  const source=patternIndex(target+echoTiming(200,model.local.er,5.5).bitOffset)
  assert.equal(target,37);assert.equal(source,24);assert.equal(patternBit(source),0)
  for(const [rate,original,modified,rank,worst,nowSource] of [
    [5.5,471.5966096324,495.2031855627,34,41,24],
    [4,474.4053591510,474.4080610781,5,73,28]
  ]) {
    const before=eyeFromResponse(model,rate,.5)
    const after=eyeFromResponse(model,rate,.5,source)
    near(center(before,target)*1000,original);near(center(after,target)*1000,modified)
    const ones=after.traces.map((t,i)=>({i,v:t[samplesPerUI]}))
      .filter(({i})=>i===source || patternBit(i)===1).sort((a,b)=>a.v-b.v)
    assert.equal(ones.length,65);assert.equal(ones[rank-1].i,target)
    assert.equal(ones[0].i,worst);assert.equal(after.minOneTrace,worst)
    assert.equal(patternIndex(target+echoTiming(200,model.local.er,rate).bitOffset),nowSource)
  }
  assert.equal(patternBit(source),0)
  assert.deepEqual(eyeFromResponse(model,5.5,.5),baseline)
})

test('a one-bit edit produces the delayed signed single-bit response over the full periodic word',()=>{
  const before=eyeFromResponse(model,5.5,.5)
  // #127 is 0 and #0 is 1. Edits on opposite sides of the period boundary
  // give opposite responses one UI apart, with the DC shift of one altered bit.
  const raised=eyeFromResponse(model,5.5,.5,127)
  const lowered=eyeFromResponse(model,5.5,.5,0)
  let summed=0
  for(let i=0;i<128;i++) for(let j=0;j<samplesPerUI;j++) {
    const next=patternIndex(i+1)
    const delta=raised.traces[i][j]-before.traces[i][j]
    near(delta,before.traces[next][j]-lowered.traces[next][j])
    summed+=delta
  }
  near(summed/(128*samplesPerUI),.5/128)
})

test('flipped target bits are classified by their new values and invalid edit indices are rejected',()=>{
  const before=eyeFromResponse(model,5.5,.5)
  for(const id of [before.minOneTrace,before.maxZeroTrace]) {
    const after=eyeFromResponse(model,5.5,.5,id)
    const levels=after.traces.map((_,i)=>i===id?1-patternBit(i):patternBit(i))
    const centers=after.traces.map(t=>t[samplesPerUI])
    near(after.minOne,Math.min(...centers.filter((_,i)=>levels[i]===1)))
    near(after.maxZero,Math.max(...centers.filter((_,i)=>levels[i]===0)))
  }
  for(const id of [-1,128,.5,NaN]) assert.throws(()=>eyeFromResponse(model,4,.5,id),RangeError)
})
