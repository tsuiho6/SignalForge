import { noisyCapture, sampleNs } from './noisyTdr.ts'
import { baseSection, neckSection } from './blindTdr.ts'
import { neckResponse } from './neck.ts'

export const thresholdModel=neckResponse(baseSection,neckSection,323,37,1)
export function thresholdCaptures(batch:'selection'|'validation'='selection') {
  const offset=batch==='selection'?0:64
  return Array.from({length:64},(_,i)=>noisyCapture(thresholdModel,12,Math.imul(offset+i+1,0x9e3779b1)))
}

export type Crossing = {start:number; confirm:number}

export function nextRunCount(previous:number,sampleV:number,thresholdV:number) {
  return sampleV>thresholdV?previous+1:0
}

/** Indices of the first uninterrupted run strictly above the voltage threshold. */
export function firstRun(samples:readonly number[],thresholdV:number,count:number):Crossing|null {
  if(!Number.isInteger(count)||count<1||!Number.isFinite(thresholdV))throw new RangeError('Invalid threshold rule')
  let run=0
  for(let i=0;i<samples.length;i++){
    run=nextRunCount(run,samples[i],thresholdV)
    if(run===count)return {start:i-count+1,confirm:i}
  }
  return null
}

export function crossingStats(picks:readonly (Crossing|null)[],arrivalNs:number) {
  let early=0,miss=0
  const delays:number[]=[]
  for(const pick of picks){
    if(!pick){miss++;continue}
    const delay=pick.confirm*sampleNs-arrivalNs
    if(delay<0)early++
    else delays.push(delay)
  }
  delays.sort((a,b)=>a-b)
  const n=delays.length
  return {early,miss,after:n,median:n?(delays[(n-1)>>1]+delays[n>>1])/2:null}
}
