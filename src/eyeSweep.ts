import { eyeFromResponse } from './channel.ts'
import { defaultStackup } from './microstrip.ts'
import { neckChannel } from './neckChannel.ts'

// Same rates, source and center sample as the single-rate neck experiment.
export const sweepRates = Array.from({length:32}, (_,i)=>(i+1)/2)
export const sweepCases = [
  {label:'100 mm 颈缩', length:100},
  {label:'200 mm 颈缩', length:200},
  {label:'均匀走线', length:0},
] as const

export function scanNeckEyes(start:number, width:number) {
  const reference=neckChannel({start,width:defaultStackup.width,length:0})
  const models=sweepCases.map(({length})=>length===0 || width===defaultStackup.width
    ? reference : neckChannel({start,width,length}))
  const points=sweepRates.map(rate=>{
    const heights=models.map(model=>eyeFromResponse(model,rate,.5).opening)
    return {rate,heights,gap:Math.abs(heights[0]-heights[1])}
  })
  // Compare the unrounded heights in volts. An exact tie keeps the lowest rate.
  const widest=points.reduce((best,p)=>p.gap>best.gap?p:best)
  return {models,points,widest}
}
