import test from 'node:test'
import assert from 'node:assert/strict'
import { thresholdCaptures } from '../src/thresholdTdr.ts'
import { replayRule } from '../src/triggerReplay.ts'

test('equality resets the count and later runs do not overwrite the first confirmation',()=>{
  const result=replayRule([.014,.015,.016,.014,.020,.021,.022,0],14,2)
  assert.deepEqual(result.counts,[0,1,2,0,1,2,3,0])
  assert.deepEqual(result.first,{start:1,confirm:2})
  assert.equal(replayRule([.014,.015,.014],14,2).first,null)
  assert.deepEqual(replayRule([.025],24,1).first,{start:0,confirm:0})
})

const captures=thresholdCaptures('validation')
test('record 21 has four samples between thresholds before the true return',()=>{
  const samples=captures[20],low=replayRule(samples,14,4),high=replayRule(samples,24,3)
  assert.deepEqual(samples.slice(76,80).map(v=>(v*1000).toFixed(3)),['16.448','15.575','15.349','16.982'])
  assert.deepEqual(low.counts.slice(75,81),[0,1,2,3,4,0])
  assert.deepEqual(high.counts.slice(75,81),[0,0,0,0,0,0])
  assert.deepEqual(low.first,{start:76,confirm:79})
  assert.deepEqual(high.first,{start:205,confirm:207})
})

test('record 52 starts the two counts a sample apart and confirms both at sample 96',()=>{
  const samples=captures[51],low=replayRule(samples,14,4),high=replayRule(samples,24,3)
  assert.deepEqual(samples.slice(93,97).map(v=>(v*1000).toFixed(3)),['19.758','25.952','34.549','26.142'])
  assert.deepEqual(low.counts.slice(92,98),[0,1,2,3,4,0])
  assert.deepEqual(high.counts.slice(92,98),[0,0,1,2,3,0])
  assert.deepEqual(low.first,{start:93,confirm:96})
  assert.deepEqual(high.first,{start:94,confirm:96})
})
