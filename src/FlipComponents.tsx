import { useMemo, useState } from 'react'
import { samplesPerUI } from './channel'
import { Axes, fx, fy } from './ChannelPlots'
import { echoComponents } from './eyeEcho'
import type { neckChannel } from './neckChannel'

const paths=[['direct','直达波'],['first','首回波'],['later','后续回波合计']] as const
const center=samplesPerUI
const millis=(v:number)=>(1000*v).toFixed(6)
const signed=(v:number)=>(v<0?'−':'+')+millis(Math.abs(v))

// All panels show the same samples from 0.375 to 0.625 UI and share a center marker.
export function FlipWaveform({before,after,label,difference=false}:{
  before:number[];after:number[];label:string;difference?:boolean
}) {
  const original=before.slice(center-4,center+5)
  const edited=after.slice(center-4,center+5)
  const traces=difference?[edited.map((v,j)=>v-original[j])]:[original,edited]
  const values=traces.flat()
  if(difference) values.push(0)
  const magnitude=Math.max(...values.map(Math.abs))
  const scale=magnitude>=.001?1000:magnitude>=.000001?1e6:1e9
  const unit=scale===1000?'mV':scale===1e6?'µV':'nV'
  const min=Math.min(...values)*scale,max=Math.max(...values)*scale
  const pad=Math.max((max-min)*.1,.001)
  const lo=min-pad,hi=max+pad
  const y=(volts:number)=>fy((volts*scale-lo)/(hi-lo))
  const decimals=Math.min(4,Math.max(0,1-Math.floor(Math.log10(hi-lo))))
  return <svg className="flip-waveform" viewBox="-24 -8 750 213" role="img" aria-label={label}>
    <Axes xs={['0.375','0.5','0.625']} ys={[lo,(lo+hi)/2,hi].map(v=>v.toFixed(decimals))} unit="UI"/>
    <text x="5" y="8" className="flip-unit">{unit}</text>
    <path className="nyquist-line" d="M365 18V158"/>
    {difference&&<path className="grid" d={`M50 ${y(0)}H680`}/>}
    {traces.map((trace,i)=>{
      const baseline=!difference&&i===0
      return <g key={i} stroke={baseline?'#aecaf3':'#b1f66e'} fill="none">
        <polyline strokeWidth="2" strokeDasharray={baseline?'6 4':undefined} points={trace.map((v,j)=>fx(j/(trace.length-1))+','+y(v)).join(' ')}/>
        <circle cx={fx(.5)} cy={y(trace[4])} r={baseline?5:3} strokeWidth="2"/>
      </g>
    })}
  </svg>
}

export function FlipComponents({model,length,rate,target,source,currentSource,originalTotal,editedTotal}:{
  model:ReturnType<typeof neckChannel>;length:number;rate:number;target:number;source:number;currentSource:number
  originalTotal:number;editedTotal:number
}) {
  const original=useMemo(()=>echoComponents(model,length,rate,target),[model,length,rate,target])
  const edited=useMemo(()=>echoComponents(model,length,rate,target,source),[model,length,rate,target,source])
  const [difference,setDifference]=useState(false)
  const sum=(components:typeof original)=>paths.reduce((v,[key])=>v+components[key][center],0)
  const rows=[...paths.map(([key,label])=>({label,before:original[key][center],after:edited[key][center]})),
    {label:'三项合计',before:sum(original),after:sum(edited)},
    {label:'完整通道',before:originalTotal,after:editedTotal}]
  return <section className="flip-components" aria-label="翻位电压分量">
    <div className="flip-title"><h3>#{target} 的电压变化来自哪一道波？</h3>
      <div className="switch" aria-label="分量显示方式">{[false,true].map(d=><button key={String(d)} aria-pressed={difference===d}
        onClick={()=>setDifference(d)}>{d?'只看变化量':'叠加翻转前后'}</button>)}</div></div>
    <p>{rate} Gb/s · {difference?'绿线为翻转后减原码型。':'蓝虚线为原码型，绿实线为翻转后。'} 三图横轴相同，纵轴分别缩放，圆点标出 0.5 UI。</p>
    <div className="path-traces">{paths.map(([key,label])=><figure key={key}>
      <figcaption>{label}</figcaption>
      <FlipWaveform before={original[key]} after={edited[key]} difference={difference} label={label+(difference?'电压差波形':'翻转前后波形')}/>
    </figure>)}</div>
    <table aria-label="中心电压分量收支"><thead><tr><th>0.5 UI 采样</th><th>原码型 / mV</th><th>翻转后 / mV</th><th>贡献 Δ / mV</th></tr></thead>
      <tbody>{rows.map(({label,before,after})=><tr key={label}><th>{label}</th><td>{millis(before)}</td><td>{millis(after)}</td>
        <td>{signed(after-before)}</td></tr>)}</tbody></table>
    <p>{source===currentSource?`首回波在采样中心读到的正是被翻转的 #${source}。`:
      `翻转的仍是 #${source}；首回波在当前中心读到 #${currentSource}，这一位保持原值。`}
      后续回波包含第二次及以后的所有内部往返。三项用未舍入值求和，与完整通道独立计算的读数对照。</p>
    <p>模型每 UI 取 32 点，极小差值对采样密度和有限带宽敏感。</p>
    <a className="channel-link" href="#neck-case" onClick={()=>window.scrollTo(0,0)}>进入工程诊断案例，判断哪些读数可信 →</a>
  </section>
}
