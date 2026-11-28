import { eyeFromResponse, samplesPerUI } from './channel.ts'
import { speed } from './neck.ts'
import type { neckChannel } from './neckChannel.ts'

// Sample zero is the start of the selected bit after nominal flight-time alignment.
export function echoTiming(length:number, er:number, rate:number) {
  const delayNs=2*length/speed(er)
  const delayUI=delayNs*rate
  const arrival=delayUI*samplesPerUI
  const nearest=Math.round(arrival)
  const sourceUI=.5-delayUI
  const bitOffset=Math.floor(sourceUI)
  return {delayNs,delayUI,arrival,nearest,bitOffset,sourcePhase:sourceUI-bitOffset}
}

type Neck=ReturnType<typeof neckChannel>
type EchoPath='direct'|'first'|'later'
function roundTripGain(model:Neck, length:number) {
  return length===0?0:((model.local.z0-model.normal.z0)/(model.local.z0+model.normal.z0))**2
}

// Aligned transfer: (1-q) [1 + qz + (qz)^2/(1-qz)], z = exp(-jωτ).
// The tail is evaluated independently of the full channel at every FFT bin.
function pathEye(path:EchoPath, q:number, delayNs:number, rate:number, flippedBit?:number) {
  const gain=path==='direct'?1:path==='first'?q:q*q
  return eyeFromResponse({delay:0,at(f){
    if(path==='direct') return {s11:[0,0],s21:[1,0]}
    const phase=2*Math.PI*f*delayNs
    const re=Math.cos(phase),im=-Math.sin(phase)
    if(path==='first') return {s11:[0,0],s21:[re,im]}
    // z²/(1-qz) = (z²-qz)/|1-qz|² for |z|=1.
    const den=1-2*q*re+q*q
    return {s11:[0,0],s21:[(re*re-im*im-q*re)/den,(2*re-q)*im/den]}
  }},rate,.5*(1-q)*gain,flippedBit)
}

export function echoComponents(model:Neck,length:number,rate:number,target:number,flippedBit?:number) {
  const {delayNs}=echoTiming(length,model.local.er,rate)
  const q=roundTripGain(model,length)
  const trace=(path:EchoPath)=>pathEye(path,q,delayNs,rate,flippedBit).traces[target]
  return {direct:trace('direct'),first:trace('first'),later:trace('later')}
}

export function echoCopies(model:Neck, length:number, rate:number) {
  const timing=echoTiming(length,model.local.er,rate)
  const q=roundTripGain(model,length)
  const first=pathEye('first',q,timing.delayNs,rate)
  return {timing,q,first:first.traces.map(trace=>trace[samplesPerUI])}
}
