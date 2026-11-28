import test from 'node:test'
import assert from 'node:assert/strict'
import { firstRun,crossingStats } from '../src/thresholdTdr.ts'
import { baseSection,neckSection } from '../src/blindTdr.ts'
import { neckResponse } from '../src/neck.ts'
import { noisyCapture } from '../src/noisyTdr.ts'

test('strict crossing counts from sample zero; equality or a dip breaks a run',()=>{
  const samples=[2,0,2,1,2,2,2]
  assert.deepEqual(firstRun(samples,1,1),{start:0,confirm:0})
  assert.deepEqual(firstRun(samples,1,3),{start:4,confirm:6})
  assert.equal(firstRun(samples,1,4),null)
  assert.equal(firstRun([],1,1),null)
  for(const n of [0,-1,1.5]) assert.throws(()=>firstRun(samples,1,n),RangeError)
})

test('scores confirmation time, counts missing separately and handles odd/even/empty delay sets',()=>{
  const picks=[{start:0,confirm:0},{start:1,confirm:2},{start:2,confirm:4},null]
  assert.deepEqual(crossingStats(picks,.04),{early:1,after:2,miss:1,median:.02})
  assert.deepEqual(crossingStats(picks.slice(1,2),.04),{early:0,after:1,miss:0,median:0})
  assert.deepEqual(crossingStats([null,picks[0]],.04),{early:1,after:0,miss:1,median:null})
})

test('default capture rejects the pre-arrival spike and waits two more sample intervals to confirm',()=>{
  const model=neckResponse(baseSection,neckSection,323,37,1)
  const trace=noisyCapture(model,12,0x9e3779b1)
  assert.deepEqual(firstRun(trace,.024,1),{start:151,confirm:151})
  assert.deepEqual(firstRun(trace,.024,3),{start:207,confirm:209})
  assert.equal(firstRun(trace,.1,1),null)
  assert.ok(151*.02<model.first && 207*.02>model.first)
})
