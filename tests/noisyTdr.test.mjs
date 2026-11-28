import test from 'node:test'
import assert from 'node:assert/strict'
import { neckResponse } from '../src/neck.ts'
import { baseSection,neckSection } from '../src/blindTdr.ts'
import { noisyCapture,errorGroups } from '../src/noisyTdr.ts'

const model=neckResponse(baseSection,neckSection,323,37,.15)
const clean=noisyCapture(model,0,2)
test('captures preserve geometry, sample interval and zero-noise baseline',()=>{
  assert.equal(clean.length,401)
  clean.forEach((v,i)=>assert.equal(v,model.reflected(i*.02)))
  const a=noisyCapture(model,4,123),b=noisyCapture(model,8,123)
  assert.deepEqual(a,noisyCapture(model,4,123))
  assert.notDeepEqual(a,noisyCapture(model,4,124))
  a.forEach((v,i)=>assert.ok(Math.abs((v-clean[i])*2-(b[i]-clean[i]))<1e-12))
})
test('additive noise has the requested ensemble RMS, in millivolts',()=>{
  const residual=Array.from({length:32},(_,i)=>noisyCapture(model,6,i*3571).map((v,j)=>1000*(v-clean[j]))).flat()
  const mean=residual.reduce((s,v)=>s+v,0)/residual.length
  const rms=Math.sqrt(residual.reduce((s,v)=>s+v*v,0)/residual.length)
  assert.ok(Math.abs(mean)<.2 && Math.abs(rms-6)<.2)
})
test('retains signed errors, groups by noise and rise, excludes missing lengths only',()=>{
  const record=(noise,rise,start,length)=>({noise,rise,start,length,a:2,b:length===null?null:2.4})
  const groups=errorGroups([record(4,1,324,null),record(0,.15,323,37),record(4,.15,321,34),
    record(4,.15,324,42),record(4,1,323,null)],{start:323,length:37})
  assert.deepEqual(groups.map(g=>[g.noise,g.rise,g.total,g.start,g.length]),[
    [0,.15,1,[0],[0]],[0,1,0,[],[]],[4,.15,2,[-2,1],[-3,5]],[4,1,2,[1,0],[]]])
})
