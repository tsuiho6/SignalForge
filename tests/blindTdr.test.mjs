import test from 'node:test'
import assert from 'node:assert/strict'
import { baseSection, drawDefect, fastRise, measureDefect, neckSection, slowMin } from '../src/blindTdr.ts'
import { neckResponse,windowNs } from '../src/neck.ts'

test('all supported blind case extremes have a visible fast plateau and overlapping slow fronts',()=>{
  for(const start of [120,440]) for(const length of [34,64]){
    const response=rise=>neckResponse(baseSection,neckSection,start,length,rise)
    const fast=response(fastRise), slow=response(slowMin)
    assert.ok(fast.plateau && !slow.plateau)
    assert.ok(slow.second+1<windowNs)
    assert.equal(fast.first,slow.first)
    assert.equal(fast.second,slow.second)
    assert.ok(slow.reflected(slow.second)<fast.reflected(fast.second))
    const perfect=measureDefect(fast.first,fast.second,fast.v0,fast.v1)
    assert.ok(Math.abs(perfect.start-start)<1e-9 && Math.abs(perfect.length-length)<1e-9)
  }
  const d=drawDefect()
  assert.ok(d.start>=120 && d.start<=440 && d.length>=34 && d.length<=64)
})

test('one identifiable edge yields only position; reversed or coincident picks cannot produce an estimate',()=>{
  assert.deepEqual(measureDefect(2,null,160,170),{a:2,b:null,start:160,length:null})
  assert.equal(measureDefect(2,2,160,170),null)
  assert.equal(measureDefect(2,1,160,170),null)
  const initial=measureDefect(2,3,160,170), shifted=measureDefect(2,3.1,160,170)
  assert.equal(shifted.start,initial.start)
  assert.ok(Math.abs(shifted.length-initial.length-8.5)<1e-9)
})
