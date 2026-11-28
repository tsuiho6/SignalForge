import { useState } from 'react'
import { simulate } from './physics'
export type Model = ReturnType<typeof simulate>
export const green = '#b1f66e', amber = '#f5b16b'
export const fmt = (v:number, d=2) => Number.isFinite(v) ? v.toFixed(d) : '∞'

export function Scope({m,rise}:{m:Model;rise:number}) {
  const [mode,setMode]=useState('波形'), [pos,setPos]=useState(.34)
  const [visible,setVisible]=useState({source:true, load:true})
  const start=-.55*m.delay, end=m.duration
  const time=Math.min(end,start+pos*(end-start))
  const times=[...new Set([start,end,...m.events.flatMap(e=>[e.time, Math.min(end,e.time+rise)])])].sort((a,b)=>a-b)
  const ends=['source','load'] as const
  const pts=times.flatMap(t=>rise===0 && t>=0 ? [t-1e-9,t] : [t])
  const values=ends.flatMap(side=>pts.map(t=>m.voltage(t,side)))
  const unit=Math.max(.1,Math.ceil((Math.max(...values)-Math.min(...values))/4*10)/10)
  const low=Math.floor(Math.min(0,...values)/unit)*unit
  const high=Math.max(low+unit,Math.ceil(Math.max(...values)/unit)*unit)
  const x=(t:number)=>56+(t-start)/(end-start)*662
  const y=(v:number)=>205-(v-low)/(high-low)*165
  return <section className="panel scope"><div className="panel-head"><h2><i className="scope-icon">∿</i> 信号观测</h2><div className="switch">{['波形','反射路径'].map(v=><button key={v} aria-pressed={mode===v} onClick={()=>setMode(v)}>{v}</button>)}</div></div>
    {mode==='波形'? <><div className="legend">{ends.map((side,i)=><button aria-pressed={visible[side]} key={side} onClick={()=>setVisible({...visible,[side]:!visible[side]})}><b style={{background:i?amber:green}}/>CH{i+1} {i?'负载端':'源端'}</button>)}<span>V(t)</span></div>
    <svg className="plot" viewBox="0 0 740 245" role="img" aria-label="源端与负载端电压随时间变化" onPointerDown={e=>{const box=e.currentTarget.getBoundingClientRect();setPos(Math.min(1,Math.max(0,((e.clientX-box.left)/box.width*740-56)/662)))}}>
    <defs><pattern id="minor" width="16" height="14" patternUnits="userSpaceOnUse"><path d="M16 0H0V14" fill="none" stroke="#253029" strokeWidth=".55"/></pattern></defs>
    <rect x="56" y="40" width="662" height="165" fill="url(#minor)"/>
    {Array.from({length:Math.round((high-low)/unit)+1},(_,i)=>low+i*unit).map(v=><g key={v}><line x1="56" x2="718" y1={y(v)} y2={y(v)} className="grid"/><text x="45" y={y(v)+4} textAnchor="end">{fmt(v,1)}</text></g>)}
    {[0,2,4,6,8,10].map(k=><g key={k}><line x1={x(k*m.delay)} x2={x(k*m.delay)} y1="40" y2="205" className="grid"/><text x={x(k*m.delay)} y="227" textAnchor="middle">{fmt(k*m.delay,1)}</text></g>)}
    <text x="12" y="22">V</text><text x="715" y="19" textAnchor="end">t / ns</text>
    {ends.map((side,i)=>visible[side]&&<polyline key={side} points={pts.map(t=>x(t)+','+y(m.voltage(t,side))).join(' ')} fill="none" stroke={i?amber:green} strokeWidth="2.6" strokeLinejoin="round"/>)}
    <path d={`M${x(time)} 25V205`} stroke="#b6c4b8" strokeDasharray="3 4"/><path d={`M${x(time)-4} 21h8l-4 6z`} fill="#b6c4b8"/>
    {ends.map((side,i)=>visible[side]&&<circle key={side} cx={x(time)} cy={y(m.voltage(time,side))} r="4" fill={i?amber:green} stroke="#152018"/>)}</svg>
    <div className="cursor"><label>测量游标 <strong>{fmt(time)} ns</strong><input aria-label="测量游标" type="range" min="0" max="1" step=".001" value={pos} onChange={e=>setPos(+e.target.value)}/></label><span>CH1 <b>{fmt(m.voltage(time,'source'),3)} V</b></span><span>CH2 <b>{fmt(m.voltage(time,'load'),3)} V</b></span></div></> :
    <div className="lattice"><svg viewBox="0 0 700 320" role="img" aria-label="前六次行波的飞行时间和入射电压"><text x="115" y="22">源端</text><text x="508" y="22">负载端</text><path d="M130 34v263 M530 34v263" className="grid"/>{m.events.slice(1,7).map((e,i)=>{const sy=40+i*40, forward=i%2===0;return <g key={i}><path d={forward?`M130 ${sy}l400 40`:`M530 ${sy}l-400 40`} stroke={forward?green:amber} opacity={e.wave===0?.18:1}/><text x="320" y={sy+14} textAnchor="middle">{fmt(e.wave,3)} V</text><text x={forward?542:116} y={sy+44} textAnchor={forward?'start':'end'}>{fmt(e.time,1)} ns</text></g>})}</svg><p>时间向下递增。斜线标注入射波幅，端口电压增量为入射波幅 × (1 + Γ)。</p></div>}
    </section>
}

