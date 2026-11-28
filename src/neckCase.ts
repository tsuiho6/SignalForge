import { eyeFromResponse, type EyeResolution } from './channel.ts'
import { echoTiming } from './eyeEcho.ts'
import { neckResponse } from './neck.ts'
import { neckChannel } from './neckChannel.ts'

export const caseGeometry = { start:113, length:200, width:0.17, rise:0.8 }
export const caseLine = neckChannel(caseGeometry)
export const caseTdr = neckResponse(caseLine.normal, caseLine.local, caseGeometry.start, caseGeometry.length, caseGeometry.rise)

// Pin both bit indices when changing rate or resolution.
export function flipReading(rate:number, resolution:EyeResolution) {
  const center=(flip?:number)=>eyeFromResponse(caseLine,rate,.5,flip,resolution).traces[37][resolution]
  const before=center(), after=center(24)
  const timing=echoTiming(caseGeometry.length,caseLine.local.er,rate)
  return { rate,resolution,delayUI:timing.delayUI,source:37+timing.bitOffset,deltaMv:(after-before)*1000 }
}
