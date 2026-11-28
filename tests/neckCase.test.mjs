import test from 'node:test'
import assert from 'node:assert/strict'
import { caseGeometry, caseTdr, flipReading } from '../src/neckCase.ts'
import { neckChannelLink, readNeckLink } from '../src/neck.ts'

test('the case predicts a resolvable positive entry and a falling exit 2.31 ns later',()=>{
  assert.ok(caseTdr.events[0].delta>0 && caseTdr.events[1].delta<0)
  assert.ok(Math.abs(caseTdr.spacing-2.31)<.005)
  assert.ok(caseTdr.spacing>caseGeometry.rise)
})

test('the case carries its exact geometry to both labs',()=>{
  for(const link of [neckChannelLink(caseGeometry,'neck'),neckChannelLink(caseGeometry,'neck-sweep')+'&trial=flip']){
    assert.deepEqual(readNeckLink(link),caseGeometry)
  }
  assert.equal(readNeckLink('#neck?start=113'),null)
})

test('the fixed receiver sample responds to #24 at 5.5 Gb/s and the small 4 Gb/s residual shrinks with refinement',()=>{
  const fast=flipReading(5.5,32)
  assert.equal(fast.source,24)
  assert.ok(Math.abs(fast.deltaMv-23.606576)<1e-6)
  for(const [n,expected] of [[32,.002702],[64,.000401],[128,.000068]]){
    const row=flipReading(4,n)
    assert.equal(row.source,28)
    assert.ok(Math.abs(row.deltaMv-expected)<5e-7)
  }
})
