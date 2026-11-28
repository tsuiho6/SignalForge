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

// Matched outer sections: after removing nominal flight time the transfer is
// (1-q) Σ q^n exp(-jωnτ), q = Γ². Use the same TX, FFT bins and clock as the eye.
export function echoCopies(model:ReturnType<typeof neckChannel>, length:number, rate:number) {
  const timing=echoTiming(length,model.local.er,rate)
  const q=((model.local.z0-model.normal.z0)/(model.local.z0+model.normal.z0))**2
  const first=eyeFromResponse({delay:0,at(f){
    const phase=2*Math.PI*f*timing.delayNs
    return {s11:[0,0],s21:[Math.cos(phase),-Math.sin(phase)]}
  }},rate,.5*q*(1-q))
  return {timing,q,first:first.traces.map(trace=>trace[samplesPerUI])}
}
