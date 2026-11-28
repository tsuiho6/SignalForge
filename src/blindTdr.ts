import { defaultStackup, microstrip } from './microstrip.ts'
import { locateNeck } from './neck.ts'

export const baseSection = microstrip(defaultStackup)
export const neckSection = microstrip({...defaultStackup,width:0.17})
export const fastRise = 0.15
export const slowMin = 0.80

export function drawDefect() {
  // Every draw has a plateau at 0.15 ns and overlapping fronts at 0.80 ns.
  return {start:120+Math.floor(Math.random()*321),length:34+Math.floor(Math.random()*31)}
}

export function measureDefect(a:number,b:number|null,v0:number,v1:number) {
  if(b!==null && b<=a) return null
  const position=locateNeck(a,b??a,v0,v1)
  return {a,b,start:position.start,length:b===null?null:position.length}
}
