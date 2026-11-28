export type Capacitor = { uf: number; esrMohm: number; eslNh: number }
export type PdnSettings = { c1: Capacitor; c2: Capacitor; parallel: boolean; targetMohm: number }
export const pdnDefaults: PdnSettings = {
  c1: { uf: 10, esrMohm: 6, eslNh: 1 },
  c2: { uf: 0.1, esrMohm: 8, eslNh: 0.4 },
  parallel: false, targetMohm: 100
}
export const feed = { rMohm: 10, lNh: 2 }
export const band = { min: 1e4, max: 1e9 }
export function selfResonance(c: Capacitor) {
  return 1 / (2 * Math.PI * Math.sqrt(c.uf * 1e-6 * c.eslNh * 1e-9))
}

// The ideal supply is AC ground. Return the driving-point |Z| in milliohms.
export function networkImpedance(caps: Capacitor[]) {
  for (const c of caps) {
    if (![c.uf, c.esrMohm, c.eslNh].every(v => Number.isFinite(v) && v > 0))
      throw new RangeError('Expected positive finite C, ESR and ESL')
  }
  return (hz: number) => {
    if (!Number.isFinite(hz) || hz < 0) throw new RangeError('Expected a nonnegative frequency')
    if (hz === 0) return feed.rMohm
    const w = 2 * Math.PI * hz
    const r = feed.rMohm * 1e-3, x = w * feed.lNh * 1e-9
    let g = r / (r*r + x*x), b = -x / (r*r + x*x)
    for (const c of caps) {
      const esr = c.esrMohm * 1e-3
      const reactance = w * c.eslNh * 1e-9 - 1 / (w * c.uf * 1e-6)
      const den = esr*esr + reactance*reactance
      g += esr / den
      b -= reactance / den
    }
    return 1000 / Math.hypot(g, b)
  }
}

export function sweepPdn(c1: Capacitor, c2?: Capacitor) {
  const single = networkImpedance([c1])
  const active = c2 ? networkImpedance([c1,c2]) : single
  const points = Array.from({length: 2501}, (_, i) => {
    const hz = band.min * (band.max/band.min) ** (i/2500)
    return { hz, single: single(hz), active: active(hz) }
  })
  let peak: {hz: number; mohm: number; single: number} | null = null
  if (c2) {
    const resonances = [selfResonance(c1),selfResonance(c2)].sort((a,b)=>a-b)
    for (let i=1; i<points.length-1; i++) {
      const v = points[i].active
      if (v <= points[i-1].active || v <= points[i+1].active) continue
      let lo = points[i-1].hz, hi = points[i+1].hz
      // Refine the bracketed local maximum; band edges are never peaks.
      for (let j=0; j<36; j++) {
        const a = lo + (hi-lo)/3, b = hi - (hi-lo)/3
        if (active(a) < active(b)) lo = a
        else hi = b
      }
      const hz = (lo+hi)/2, mohm = active(hz)
      if (hz > resonances[0] && hz < resonances[1] && (!peak || mohm > peak.mohm))
        peak = {hz, mohm, single: single(hz)}
    }
  }
  return { points, peak }
}

