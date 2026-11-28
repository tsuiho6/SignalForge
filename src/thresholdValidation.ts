import { crossingStats, firstRun, thresholdModel } from './thresholdTdr.ts'

// Freeze both settings before examining the validation batch.
export function compareFixedRules(captures:readonly (readonly number[])[]) {
  function evaluate(mv:number,n:number) {
    const picks=captures.map(samples=>firstRun(samples,mv/1000,n))
    return {mv,n,picks,stats:crossingStats(picks,thresholdModel.first)}
  }
  const baseline=evaluate(24,3),candidate=evaluate(14,4)
  const a=baseline.stats.median,b=candidate.stats.median
  return {baseline,candidate,advantagePs:a===null||b===null?null:Math.round((a-b)*1000)}
}
