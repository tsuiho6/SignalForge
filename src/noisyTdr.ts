import { fastRise, type measureDefect } from './blindTdr.ts'
import type { neckResponse } from './neck.ts'

export const repeats=3
export const rises=[fastRise,1] as const
export const captureNs=8
export const sampleNs=.02

// A seeded normal deviate at each sample. Cursor movements never resample a capture.
export function noisyCapture(model:ReturnType<typeof neckResponse>,rmsMv:number,seed:number) {
  let state=seed>>>0
  function uniform() {
    state=(Math.imul(1664525,state)+1013904223)>>>0
    return (state+.5)/4294967296
  }
  return Array.from({length:1+Math.round(captureNs/sampleNs)},(_,i)=>{
    const gaussian=Math.sqrt(-2*Math.log(uniform()))*Math.cos(2*Math.PI*uniform())
    return model.reflected(i*sampleNs)+gaussian*rmsMv/1000
  })
}

export type PickRecord=NonNullable<ReturnType<typeof measureDefect>> & {noise:number;rise:number}
export function errorGroups(records:PickRecord[],truth:{start:number;length:number}) {
  return [...new Set(records.map(r=>r.noise))].sort((a,b)=>a-b).flatMap(noise=>rises.map(rise=>{
    const group=records.filter(r=>r.noise===noise&&r.rise===rise)
    return {noise,rise,total:group.length,start:group.map(r=>r.start-truth.start),
      length:group.flatMap(r=>r.length===null?[]:[r.length-truth.length])}
  }))
}
