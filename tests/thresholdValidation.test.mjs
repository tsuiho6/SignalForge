import test from 'node:test'
import assert from 'node:assert/strict'
import { thresholdCaptures, thresholdModel } from '../src/thresholdTdr.ts'
import { compareFixedRules } from '../src/thresholdValidation.ts'
import { sampleNs } from '../src/noisyTdr.ts'

test('validation batch is repeatable and all 128 waveforms are distinct',()=>{
  const old=thresholdCaptures(),fresh=thresholdCaptures('validation')
  assert.equal(old.length,64)
  assert.equal(fresh.length,64)
  assert.deepEqual(fresh,thresholdCaptures('validation'))
  assert.equal(new Set([...old,...fresh].map(w=>w.join(','))).size,128)
})

test('locked rules retain selection results and fail feasibility on new records',()=>{
  const old=compareFixedRules(thresholdCaptures())
  const fresh=compareFixedRules(thresholdCaptures('validation'))
  for(const [rule,early,expectedMedian] of [[old.baseline,[],301],[old.candidate,[],231],
    [fresh.baseline,[52],301],[fresh.candidate,[21,52],261]]){
    assert.deepEqual(rule.picks.flatMap((p,i)=>p&&p.confirm*sampleNs<thresholdModel.first?[i+1]:[]),early)
    assert.equal(rule.stats.early,early.length)
    assert.equal(rule.stats.after,64-early.length)
    assert.equal(rule.stats.miss,0)
    assert.equal(Math.round(rule.stats.median*1000),expectedMedian)
  }
  assert.equal(old.advantagePs,70)
  assert.equal(fresh.advantagePs,40)
})

test('a missing median never becomes a numeric advantage',()=>{
  const result=compareFixedRules([Array(401).fill(0)])
  for(const rule of [result.baseline,result.candidate]){
    assert.equal(rule.stats.miss,1)
    assert.equal(rule.stats.median,null)
  }
  assert.equal(result.advantagePs,null)
})
