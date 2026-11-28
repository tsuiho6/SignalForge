import { useMemo, useState } from 'react'
import { eyeFromResponse, patternBit, patternIndex, samplesPerUI } from './channel'
import { Axes, fx, fy, railLabels, type EyeRail } from './ChannelPlots'
import type { neckChannel } from './neckChannel'

type Eye=ReturnType<typeof eyeFromResponse>
type PinnedFlip={target:number;source:number;rate:number}
const mV=(volts:number)=>(volts*1000).toFixed(4)

function centerRank(eye:Eye, target:number, flippedBit?:number) {
  const level=patternBit(target)
  const volts=eye.traces[target][samplesPerUI]
  let rank=1
  for(const [i,trace] of eye.traces.entries()) {
    const bit=i===flippedBit?1-patternBit(i):patternBit(i)
    if(bit===level && (level?trace[samplesPerUI]<volts:trace[samplesPerUI]>volts)) rank++
  }
  return {volts,rank,worst:level?eye.minOneTrace:eye.maxZeroTrace}
}

function CenterOverlay({original,edited,target}:{original:Eye;edited:Eye;target:number}) {
  // A folded trace starts at -0.5 UI; sample 32 therefore represents +0.5 UI.
  const traces=[original,edited].map(e=>e.traces[target].slice(samplesPerUI-4,samplesPerUI+5).map(v=>1000*v))
  const low=Math.floor(Math.min(...traces.flat())-1),high=Math.ceil(Math.max(...traces.flat())+1)
  const y=(value:number)=>fy((value-low)/(high-low))
  return <svg viewBox="0 0 720 205" role="img" aria-label={`第 ${target} 位翻转前后中心附近的电压轨迹`}>
    <Axes xs={['0.375','0.5','0.625']} ys={[low,(low+high)/2,high].map(v=>v.toFixed(1))} unit="UI"/>
    <path className="nyquist-line" d="M365 18V158"/>
    {traces.map((t,i)=><g key={i} stroke={i?'#b1f66e':'#aecaf3'} fill="none">
      <polyline strokeWidth="2" strokeDasharray={i?undefined:'6 4'} points={t.map((v,j)=>fx(j/(t.length-1))+','+y(v)).join(' ')}/>
      <circle cx={fx(.5)} cy={y(t[4])} r={i?3:5} strokeWidth="2"/>
    </g>)}
  </svg>
}

export function BitFlipTrial({eye,model,length,rate,bit,offset,rail,selectRate}:{
  eye:Eye;model:ReturnType<typeof neckChannel>;length:number;rate:number;bit:number;offset:number
  rail:EyeRail;selectRate:(r:number)=>void
}) {
  const [pinned,pin]=useState<PinnedFlip|null>(null)
  const target=pinned?.target??bit
  const currentSource=patternIndex(target+offset)
  const source=pinned?.source??currentSource
  const value=patternBit(source)
  const edited=useMemo(()=>pinned?eyeFromResponse(model,rate,.5,pinned.source):null,[model,rate,pinned])
  const before=centerRank(eye,target)
  const after=edited?centerRank(edited,target,source):null
  const delta=after?after.volts-before.volts:0
  return <section className="bit-flip" aria-label="历史比特翻转实验">
    <div className="flip-title"><h3>翻转一个历史比特</h3><small>{length} mm 颈缩 · {rate} Gb/s</small></div>
    {pinned?<p>固定观察 <b>#{target}</b>，保留在 {pinned.rate} Gb/s 翻转的 <b>#{source}（{value} → {1-value}）</b>。当前速率下，#{target} 的首回波来源是 <b>#{currentSource}</b>。</p>:
      <p>当前{railLabels[rail]}是 <b>#{target}</b>，中心电压为 {mV(before.volts)} mV。翻转它的首回波来源位 <b>#{source}</b>，比较同一位在两种周期码型下的接收电压。</p>}
    <div className="flip-actions">{pinned?<><button className="action" onClick={()=>pin(null)}>撤销翻转</button>
      <div className="switch" aria-label="固定翻位对比速率">{[...new Set([pinned.rate,4])].map(r=><button key={r}
        aria-pressed={rate===r} onClick={()=>selectRate(r)}>{r} Gb/s 对照</button>)}</div></>:
      <button className="action" disabled={source===target} onClick={()=>pin({target,source,rate})}>翻转 #{source}（{value} → {1-value}）</button>}
      <small>修改 128 位重复码型中的一位，每个周期生效。</small>
    </div>
    {edited&&after&&<div className="flip-results"><div>
      <div className="flip-delta"><span>#{target} 中心电压变化</span><strong>{delta>=0?'+':'−'}{mV(Math.abs(delta))} mV</strong></div>
      <table><thead><tr><th>码型</th><th>#{target} 中心 / mV</th><th>#{target} 排名</th><th>{railLabels[rail]}</th></tr></thead>
        <tbody>{[before,after].map((row,i)=><tr key={i}><th>{i?'翻转后':'原码型'}</th><td>{mV(row.volts)}</td><td>第 {row.rank} 名</td><td>#{row.worst}</td></tr>)}</tbody></table>
      <p>按全部“{patternBit(target)}”位的中心电压{patternBit(target)?'从低到高':'从高到低'}排序。两行都经过完整通道计算，采样相位同为 0.5 UI。</p>
    </div><figure><figcaption>#{target} 中心附近 / mV <small>蓝虚线 原码型 · 绿实线 翻转后</small></figcaption>
      <CenterOverlay original={eye} edited={edited} target={target}/></figure></div>}
  </section>
}
