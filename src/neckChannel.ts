import { channelResponse } from './channel.ts'
import { microstrip, defaultStackup } from './microstrip.ts'
import { speed, type neckDefaults } from './neck.ts'

type Geometry = Pick<typeof neckDefaults, 'start' | 'length' | 'width'>
const normal = microstrip(defaultStackup)

// Move the reference planes from the two width steps to the PCB ports.
function delayed([re, im]: [number, number], phase: number): [number, number] {
  const cos = Math.cos(phase), sin = Math.sin(phase)
  return [re*cos + im*sin, im*cos - re*sin]
}

export function neckChannel({ start, length, width }: Geometry) {
  if (![start,length].every(Number.isFinite) || start < 0 || length < 0 || start+length > 1000)
    throw new RangeError('Invalid section lengths on a 1000 mm line')
  const local = microstrip({ ...defaultStackup, width })
  const middle = channelResponse({ ...local, length: length/1000, loss: 0, load: normal.z0 }, normal.z0)
  const normalSpeed = speed(normal.er)
  const outsideDelay = (1000-length)/normalSpeed
  const reflectionDelay = 2*start/normalSpeed
  return {
    normal, local, delay: outsideDelay + middle.delay,
    firstPeakGHz: length > 0 && local.z0 !== normal.z0 ? 1/(4*middle.delay) : null,
    at(ghz: number) {
      const { s11, s21 } = middle.at(ghz)
      const omega = 2*Math.PI*ghz
      return { s11: delayed(s11, omega*reflectionDelay), s21: delayed(s21, omega*outsideDelay) }
    }
  }
}
