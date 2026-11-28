import { firstRun, nextRunCount } from './thresholdTdr.ts'

export function replayRule(samples:readonly number[],mv:number,n:number){
  const threshold=mv/1000
  let count=0
  const counts=samples.map(v=>{
    count=nextRunCount(count,v,threshold)
    return count
  })
  return {mv,n,counts,first:firstRun(samples,threshold,n)}
}
