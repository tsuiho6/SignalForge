import { useEffect, useMemo, useRef, useState } from 'react'
import { channelDefaults, eyeFromResponse } from './channel'
import { EyePlot, railLabels, type EyeRail } from './ChannelPlots'
import { EyeTraceInspector } from './EyeTraceInspector'
import { scanNeckEyes, sweepCases, sweepRates } from './eyeSweep'
import { neckChannelLink, neckDefaults, speed } from './neck'
import './eyeSweep.css'

const colors=['#b1f66e','#f5b16b','#aecaf3']
const mv=(v:number, digits=1)=>(v*1000).toFixed(digits)
const left=51, right=786
const x=(rate:number)=>left+(rate-.5)/15.5*(right-left)

function SweepChart({scan, index, select}:{
  scan:ReturnType<typeof scanNeckEyes>; index:number; select:(index:number)=>void
}) {
  const {points,widest}=scan
  const current=points[index]
  const low=Math.floor(Math.min(...points.flatMap(p=>p.heights))*20)/20
  const high=Math.ceil(Math.max(...points.flatMap(p=>p.heights))*20)/20
  const y=(value:number)=>170-134*(value-low)/(high-low)
  const gapMax=Math.max(1,Math.ceil(widest.gap*1000))
  const gapY=(gap:number)=>255-40*gap*1000/gapMax
  return <svg className="sweep-chart" viewBox="0 0 810 290" role="img" aria-label="三条走线的中心眼高与两种颈缩的眼高差，横轴为数据速率"
    onClick={e=>{
      const matrix=e.currentTarget.getScreenCTM()
      if(!matrix) return
      const {x:local}=new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix.inverse())
      select(Math.max(0,Math.min(points.length-1,Math.round((local-left)/(right-left)*(points.length-1)))))
    }}>
    <g className="sweep-grid">{[low,(low+high)/2,high].map(v=><g key={v}><path d={`M${left} ${y(v)}H${right}`}/><text x={left-8} y={y(v)+4} textAnchor="end">{mv(v,0)}</text></g>)}
      {[0,gapMax].map(v=><g key={v}><path d={`M${left} ${gapY(v/1000)}H${right}`}/><text x={left-8} y={gapY(v/1000)+4} textAnchor="end">{v}</text></g>)}
      {[.5,4,8,12,16].map(rate=><g key={rate}><path d={`M${x(rate)} 36V170M${x(rate)} 215V255`}/><text x={x(rate)} y="274" textAnchor="middle">{rate}</text></g>)}
    </g>
    <text x={left} y="21">中心眼高 / mV</text><text x={left} y="200">100 与 200 mm 眼高差绝对值 / mV</text>
    <text x={right} y="288" textAnchor="end">数据速率 / Gb/s</text>
    <path className="nyquist-line" d={`M${x(current.rate)} 32V170M${x(current.rate)} 213V255`}/>
    {sweepCases.map(({label},i)=><polyline key={label} stroke={colors[i]} strokeDasharray={i===1?'6 4':undefined} fill="none" strokeWidth="2.2"
      points={points.map(p=>x(p.rate)+','+y(p.heights[i])).join(' ')}/>)}
    <polyline fill="none" stroke="#d4dad4" strokeWidth="1.8" points={points.map(p=>x(p.rate)+','+gapY(p.gap)).join(' ')}/>
    {current.heights.map((v,i)=><circle key={i} cx={x(current.rate)} cy={y(v)} r={5-i} fill={colors[i]}/>)}
    <circle cx={x(current.rate)} cy={gapY(current.gap)} r="3.7" fill="white"/>
    {widest.gap>0&&<circle cx={x(widest.rate)} cy={gapY(widest.gap)} r="6" fill="none" stroke="#f5b16b" strokeWidth="2"><title>扫描点最大差值 · {widest.rate} Gb/s</title></circle>}
  </svg>
}

export function EyeSweepLab({settings,flipPreset}:{settings:typeof neckDefaults;flipPreset:boolean}) {
  const {start,width}=settings
  const scan=useMemo(()=>scanNeckEyes(start,width),[start,width])
  const [index,setIndex]=useState(sweepRates.indexOf(flipPreset?5.5:channelDefaults.rate))
  const [picked,pick]=useState<{line:number;rail:EyeRail}>({line:flipPreset?1:0,rail:'minOne'})
  const eyePanel=useRef<HTMLElement>(null)
  useEffect(()=>{if(flipPreset) eyePanel.current?.scrollIntoView({block:'start'})},[flipPreset])
  const current=scan.points[index]
  const eyes=useMemo(()=>scan.models.map(model=>eyeFromResponse(model,current.rate,.5)),[scan,current.rate])
  const bottom=Math.min(-.05,...eyes.flatMap(e=>e.traces.map(t=>Math.min(...t))))
  const top=Math.max(.55,...eyes.flatMap(e=>e.traces.map(t=>Math.max(...t))))
  const velocity=speed(scan.models[0].local.er)
  return <div className="channel sweep-lab">
    <div className="sweep-main"><section className="panel">
      <div className="panel-head"><h2>中心眼高随速率变化</h2><small>0.5 – 16 Gb/s · 步长 0.5</small></div>
      <div className="sweep-legend">{sweepCases.map(({label},i)=><span key={label}><i style={{borderColor:colors[i],borderTopStyle:i===1?'dashed':'solid'}}/>{label}</span>)}</div>
      <SweepChart scan={scan} index={index} select={setIndex}/>
      <label className="sweep-select">选取速率 <input type="range" aria-label="选取扫描速率" min=".5" max="16" step=".5" value={current.rate}
        onChange={e=>setIndex(sweepRates.indexOf(+e.target.value))}/><output>{current.rate} Gb/s</output></label>
    </section><aside className="panel">
      <div className="panel-head"><h2>两种颈缩相差多少？</h2></div>
      <div className="sweep-result"><small>{current.rate} Gb/s · 中心眼高差</small><strong>{mv(current.gap,2)} <small>mV</small></strong>
        <p>{scan.widest.gap===0?'全线等宽，所有扫描点的三条曲线重合。':`32 个扫描点中，最大差值为 ${mv(scan.widest.gap,2)} mV，出现在 ${scan.widest.rate} Gb/s。`}</p>
        <button className="action" onClick={()=>{
          setIndex(scan.points.indexOf(scan.widest))
          eyePanel.current?.scrollIntoView({block:'nearest'})
        }}>查看最大差值速率 · {scan.widest.rate} Gb/s</button>
      </div>
      <div className="port-note"><b>同一块板上的三条走线</b><p>总长 1 m，正常线宽 0.40 mm。两段颈缩均从 {start} mm 开始，宽 {width.toFixed(2)} mm。源和负载匹配正常线。</p>
        <a href={neckChannelLink(settings)}>返回颈缩频响与眼图 →</a></div>
    </aside></div>
    <section className="panel" ref={eyePanel}><div className="panel-head"><h2>{current.rate} Gb/s 的接收眼图</h2><small>中心采样 0.5 UI · 共用纵轴 / V</small></div>
      <div className="sweep-eyes">{sweepCases.map(({label},i)=><figure key={label} style={{color:colors[i]}}><figcaption>{label}<b>{mv(current.heights[i])} mV</b></figcaption>
        <EyePlot eye={eyes[i]} bottom={bottom} top={top} label={label+'接收眼图'}
          selected={picked.line===i?picked.rail:undefined} onPick={rail=>pick({line:i,rail})}/>
        <div className="rail-buttons">{(['minOne','maxZero'] as const).map(rail=><button key={rail}
          aria-label={label+' '+railLabels[rail]} aria-pressed={picked.line===i&&picked.rail===rail}
          onClick={()=>pick({line:i,rail})}>{railLabels[rail]} · {(eyes[i][rail]*1000).toFixed(2)} mV</button>)}</div>
      </figure>)}</div>
      <div className="chart-foot">1 UI = {(1000/current.rate).toFixed(1)} ps<span>颈缩内一次往返：100 mm 为 {(200/velocity*current.rate).toFixed(2)} UI，200 mm 为 {(400/velocity*current.rate).toFixed(2)} UI。</span></div>
    </section>
    <EyeTraceInspector key={start+'/'+width} models={scan.models} eyes={eyes} rate={current.rate} peak={scan.widest.rate}
      selectRate={r=>setIndex(sweepRates.indexOf(r))} line={picked.line} rail={picked.rail}/>
    <details className="limits"><summary>为什么峰谷频率翻倍，中心眼高却可能接近？</summary><p>频响峰谷由颈缩内部的往返延迟决定。眼高还取决于延迟回波落在哪一个比特，以及它在中心采样时遇到的前后码型。点击曲线选速率，对照三幅眼图的上、下轨迹与中心开口。</p>
      <p>沿用上一课的无损三段线、1 V 开路摆幅、40 ps 上升时间的 NRZ 发送器、128 位周期码型和每 UI 32 点的采样。每条线分别扣除单程延迟。扫描在离散速率上比较最低高电平与最高低电平之差；最大差值只适用于这些采样速率、码型与采样相位。TDR 的阶跃上升时间只用于返回 TDR 的工况。</p></details>
  </div>
}
