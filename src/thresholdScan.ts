import { crossingStats, firstRun } from './thresholdTdr.ts'

export type ScanCell = ReturnType<typeof crossingStats> & {mv:number;n:number;eligible:boolean}
export const maxMv=100,maxN=12

export function scanThresholds(captures:readonly (readonly number[])[],arrivalNs:number) {
  const rows:ScanCell[][]=[]
  const ranked:ScanCell[]=[]
  for(let n=1;n<=maxN;n++){
    const row:ScanCell[]=[]
    for(let mv=0;mv<=maxMv;mv++){
      const picks=captures.map(samples=>firstRun(samples,mv/1000,n))
      const stats=crossingStats(picks,arrivalNs)
      const eligible=stats.after>0 && stats.early===0 && stats.miss===0
      const cell={n,mv,...stats,eligible}
      row.push(cell)
      if(eligible)ranked.push(cell)
    }
    rows.push(row)
  }
  // For a fixed arrival time, medians differ by multiples of 10 ps (half a sample).
  // Round only for comparison to ignore floating-point noise between exact ties.
  const score=(c:ScanCell)=>Math.round(c.median!*1000)
  ranked.sort((a,b)=>score(a)-score(b)||a.n-b.n||a.mv-b.mv)
  const best=ranked.filter(c=>score(c)===score(ranked[0]))
  return {rows,ranked,best}
}
