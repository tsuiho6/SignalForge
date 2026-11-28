/** Matched source and termination, 1 V Thevenin step. Units: mm, ns, V. */
type Section = { z0: number; er: number }
export const neckDefaults = { start: 300, length: 120, width: 0.2, rise: 0.4 }
export const neckControls=[
  ['start','颈缩起点','mm',50,750,1],['length','颈缩长度','mm',5,240,1],
  ['width','局部线宽','mm',.10,.40,.01],['rise','上升时间（0–100%）','ns',.05,1,.05]
] as const

export function neckChannelLink(settings:typeof neckDefaults, lab:'neck'|'neck-channel'|'neck-sweep'='neck-channel') {
  const query=new URLSearchParams()
  for(const [key] of neckControls) query.set(key,String(settings[key]))
  return '#'+lab+'?'+query
}

export function readNeckLink(hash:string) {
  if(!hash.startsWith('#neck?')&&!hash.startsWith('#neck-channel?')&&!hash.startsWith('#neck-sweep?')) return null
  const query=new URLSearchParams(hash.slice(hash.indexOf('?')+1))
  const settings={...neckDefaults}
  for(const [key,,,min,max,step] of neckControls) {
    const v=Number(query.get(key))
    const ticks=(v-min)/step
    if(!Number.isFinite(v)||v<min||v>max||Math.abs(ticks-Math.round(ticks))>1e-8) return null
    settings[key]=v
  }
  return settings
}
export const windowNs = 14
export const speed = (er:number) => 299.792458 / Math.sqrt(er)

export function locateNeck(a:number, b:number, normalSpeed:number, neckSpeed:number) {
  if (![a,b,normalSpeed,neckSpeed].every(Number.isFinite) || a<0 || b<a || normalSpeed<=0 || neckSpeed<=0)
    throw new RangeError('Invalid edge times or speeds')
  return { start: a*normalSpeed/2, length: (b-a)*neckSpeed/2 }
}

export function neckResponse(normal:Section, narrow:Section, start:number, length:number, rise:number) {
  if (![normal.z0,narrow.z0,normal.er,narrow.er,start,length,rise].every(Number.isFinite) ||
      Math.min(normal.z0,narrow.z0)<=0 || Math.min(normal.er,narrow.er)<1 ||
      Math.min(start,length)<0 || start+length>1000 || rise<=0) throw new RangeError('Invalid line geometry')
  const v0=speed(normal.er), v1=speed(narrow.er)
  const first=2*start/v0, spacing=2*length/v1
  const gamma=(narrow.z0-normal.z0)/(narrow.z0+normal.z0)
  const events: {time:number; delta:number}[]=[]
  if (length>0 && gamma!==0) {
    events.push({time:first,delta:0.5*gamma})
    // Transmit through the near interface twice, reflect at the far interface.
    // Each extra internal round trip multiplies the voltage by gamma².
    let delta=-0.5*gamma*(1-gamma*gamma)
    for(let n=1;first+n*spacing<=windowNs && Math.abs(delta)>1e-12;n++) {
      events.push({time:first+n*spacing,delta})
      delta*=gamma*gamma
    }
  }
  function reflected(t:number) {
    return events.reduce((v,e)=>v+e.delta*Math.min(1,Math.max(0,(t-e.time)/rise)),0)
  }
  const knots=[...new Set([0,windowNs,...events.flatMap(e=>[e.time,e.time+rise])])]
    .filter(t=>t>=0&&t<=windowNs).sort((a,b)=>a-b)
  return {v0,v1,first,spacing,second:first+spacing,gamma,events,reflected,knots,
    plateau: gamma!==0 && length>0 && spacing>rise}
}
