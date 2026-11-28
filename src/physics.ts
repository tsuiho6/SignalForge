/** Units at this boundary: ohms, volts, metres, nanoseconds. */
export type Line = {
  z0: number; rs: number; rl: number; length: number; er: number; volts: number; rise: number
}
export const initial: Line = { z0: 50, rs: 15, rl: 100, length: 1, er: 4, volts: 1, rise: 0.4 }
export type Arrival = { time: number; end: 'source' | 'load'; delta: number; wave: number }

export function reflection(z: number, z0: number) {
  if (!Number.isFinite(z0) || z0 <= 0 || Number.isNaN(z) || z < 0) throw new RangeError('Invalid impedance')
  return z === Infinity ? 1 : (z - z0) / (z + z0)
}

export function simulate(p: Line, trips = 10) {
  const { z0, rs, rl, length, er, volts, rise } = p
  if (![rs, length, er, volts, rise].every(Number.isFinite) || length <= 0 || er < 1 || rise < 0 ||
      !Number.isInteger(trips) || trips < 1 || trips > 1000) throw new RangeError('Invalid line or observation window')
  const gs = reflection(rs, z0), gl = reflection(rl, z0)
  const delay = length * Math.sqrt(er) / 0.299792458
  const launch = volts * z0 / (rs + z0)
  const events: Arrival[] = [{ time: 0, end: 'source', delta: launch, wave: launch }]
  let wave = launch
  for (let n = 1; n <= trips; n++) {
    const load = n % 2 === 1
    const gamma = load ? gl : gs
    events.push({ time: n * delay, end: load ? 'load' : 'source', delta: wave * (1 + gamma), wave })
    wave *= gamma
  }
  // Each wavefront is a delayed copy of the same 0–100% linear ramp.
  function voltage(t: number, end: Arrival['end']) {
    if (!Number.isFinite(t) || t > trips * delay) throw new RangeError('Time outside simulated window')
    return events.reduce((v, e) => {
      if (e.end !== end || t < e.time) return v
      return v + e.delta * (rise === 0 ? 1 : Math.min(1, (t - e.time) / rise))
    }, 0)
  }
  return { gs, gl, delay, launch, events, voltage, duration: trips * delay }
}

