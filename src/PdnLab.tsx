import { useMemo, useState } from 'react'
import { band, feed, networkImpedance, pdnDefaults, selfResonance, sweepPdn, type Capacitor, type PdnSettings } from './pdn'
import './pdn.css'

const capacities = [.01,.022,.047,.1,.22,.47,1,2.2,4.7,10,22,47]
const freq = (hz:number) => hz < 1e6 ? (hz/1e3).toFixed(1)+' kHz' : (hz/1e6).toFixed(2)+' MHz'
const capLabel = (uf:number) => uf<1 ? Math.round(uf*1000)+' nF' : uf+' µF'
function CapControls({id,c,update}:{id:string;c:Capacitor;update:(v:Capacitor)=>void}) {
  return <div className="cap-controls"><label className="control"><span>容量</span><output>{capLabel(c.uf)}</output>
    <input aria-label={id+' 容量'} type="range" min={0} max={capacities.length-1} step={1} value={capacities.indexOf(c.uf)}
      aria-valuetext={capLabel(c.uf)} onChange={e=>update({...c,uf:capacities[+e.target.value]})}/></label>
    {([['esrMohm','ESR','mΩ',1,200,1],['eslNh','ESL','nH',.2,3,.1]] as const).map(([key,label,unit,min,max,step])=>
      <label key={key} className="control"><span>{label}</span><output>{c[key]} {unit}</output><input aria-label={id+' '+label} type="range" min={min} max={max} step={step} value={c[key]} onChange={e=>update({...c,[key]:+e.target.value})}/></label>)}
    <small>支路自谐振 {freq(selfResonance(c))}</small></div>
}

export function PdnLab({s,change,initialCursorHz=1e7}:{initialCursorHz?:number;s:PdnSettings;change:(s:PdnSettings)=>void}) {
  const {c1,c2,parallel,targetMohm}=s
  const [cursor,setCursor]=useState(Math.log10(initialCursorHz))
  const {points,peak}=useMemo(()=>sweepPdn(c1,parallel?c2:undefined),[c1,c2,parallel])
  const hz=10**cursor
  const baseline=networkImpedance([c1])(hz)
  const measured=parallel?networkImpedance([c1,c2])(hz):baseline
  const minExp=Math.floor(Math.log10(Math.min(targetMohm,...points.map(p=>Math.min(p.single,p.active)))))
  const maxExp=Math.ceil(Math.log10(Math.max(peak?.mohm??0,targetMohm,...points.map(p=>Math.max(p.single,p.active)))))
  const x=(f:number)=>56+(Math.log10(f)-Math.log10(band.min))*126
  const y=(m:number)=>243-(Math.log10(m)-minExp)/(maxExp-minExp)*214
  const path=(key:'active'|'single')=>points.map((p,i)=>(i?'L':'M')+x(p.hz).toFixed(2)+' '+y(p[key]).toFixed(2)).join('')
  const over=peak && peak.mohm>targetMohm
  return <div className="bench pdn"><div className="left">
    <section className="panel"><div className="panel-head"><h2>负载端阻抗</h2><small>10 kHz — 1 GHz</small></div>
      <div className="pdn-key"><span>{parallel?'C1 ∥ C2':'仅 C1'}</span>{parallel&&<span>仅 C1 对照</span>}<span className="goal-key">目标 {targetMohm} mΩ</span></div>
      <svg viewBox="0 0 728 288" role="img" aria-label="PDN 端口阻抗随频率的双对数曲线，含目标阻抗线" onPointerDown={e=>{
        const box=e.currentTarget.getBoundingClientRect()
        setCursor(Math.max(4,Math.min(9,4+((e.clientX-box.left)/box.width*728-56)/126)))
      }}>
        <text x="14" y="17">|Z| / mΩ</text>
        {Array.from({length:maxExp-minExp+1},(_,i)=>10**(minExp+i)).map(v=><g key={v}><path className="grid" d={`M56 ${y(v)}H686`}/><text x="50" y={y(v)+4} textAnchor="end">{v}</text></g>)}
        {['10 k','100 k','1 M','10 M','100 M','1 G'].map((v,i)=><g key={v}><path className="grid" d={`M${56+i*126} 29V243`}/><text x={56+i*126} y="266" textAnchor="middle">{v}</text></g>)}<text x="714" y="283" textAnchor="end">Hz</text>
        <path className="target-line" d={`M56 ${y(targetMohm)}H686`}/>
        {parallel&&<path className="base-line" d={path('single')}/>}<path className="active-line" d={path('active')}/>
        <path className="nyquist-line" d={`M${x(hz)} 29V243`}/><circle cx={x(hz)} cy={y(measured)} r="4" fill="#b1f66e"/>
        {peak&&<circle cx={x(peak.hz)} cy={y(peak.mohm)} r="5" stroke="#f5b16b" strokeWidth="2" fill="#172018"/>}
      </svg>
      <div className="pdn-cursor"><label>测量游标 <strong>{freq(hz)}</strong><input aria-label="阻抗频率游标" type="range" min="4" max="9" step=".001" value={cursor} onChange={e=>setCursor(+e.target.value)}/></label>
      <span>当前 {measured.toFixed(1)} mΩ{parallel&&` · 仅 C1 ${baseline.toFixed(1)} mΩ`}</span></div></section>
    <section className={'note peak-note'+(over?' above':'')}><h2>{!parallel?'并联前的基线':peak?(over?'反谐振峰超过目标':'反谐振峰未超过目标'):'两颗电容的自谐振频率之间无可辨峰'}</h2>
      {peak?<><div className="peak-value">{peak.mohm.toFixed(1)} <small>mΩ</small><span>@ {freq(peak.hz)}</span></div>
      <p>同频仅 C1 时为 {peak.single.toFixed(1)} mΩ。并联后的峰值为目标的 {(peak.mohm/targetMohm).toFixed(2)} 倍。</p><button className="action" onClick={()=>setCursor(Math.log10(peak.hz))}>游标移至峰值</button></>:
      <p>{parallel?'相近的自谐振频率或较强阻尼都可能使峰不明显。仍可用游标对照整个频带与目标线。':'先调整 C1，观察阻抗谷的位置。再接入 C2，对比同一频率下的两条曲线。'}</p>}</section>
    <section className="panel pdn-model"><h2>负载看到的网络</h2>
      <div className="network-strip"><b>电源路径</b><span>R + L</span><em>∥</em><b>C1</b><span>串联 RLC</span>{parallel&&<><em>∥</em><b>C2</b><span>串联 RLC</span></>}</div>
      <p>电源路径固定为 {feed.rMohm} mΩ 和 {feed.lNh} nH 串联。目标阻抗可取允许的电压变化除以负载电流变化，例如 50 mV / 0.5 A = 100 mΩ。</p>
    </section></div>
    <aside className="panel"><div className="panel-head"><h2>去耦网络</h2><button className="reset" onClick={()=>{change(pdnDefaults);setCursor(7)}}>↺ 重置</button></div>
      <div className="pdn-settings"><h3>C1 · 主去耦电容</h3><CapControls id="C1" c={c1} update={v=>change({...s,c1:v})}/>
      <label className="parallel-switch"><input type="checkbox" checked={parallel} onChange={e=>change({...s,parallel:e.target.checked})}/>并联第二颗电容 C2</label>
      {parallel&&<CapControls id="C2" c={c2} update={v=>change({...s,c2:v})}/>}
      <label className="control pdn-target"><span>目标阻抗</span><output>{targetMohm} mΩ</output><input aria-label="目标阻抗" type="range" min="5" max="500" step="1" value={targetMohm} onChange={e=>change({...s,targetMohm:+e.target.value})}/></label></div></aside>
    <details className="limits"><summary>模型假设与峰值判定</summary><p>固定小信号电源阻抗，每个电容用恒定的有效容量、ESR 和含安装路径的 ESL 表示。通过复导纳并联计算负载端 |Z|。两支路一端呈感性、另一端呈容性时，电纳可能抵消并抬高阻抗。读数取两颗电容自谐振频率之间最高的局部峰；电源路径产生的其他峰和高频末端上升仍显示在曲线上。峰值判定只针对该峰。忽略稳压器环路、平面腔体、互感、偏压和温度依赖，高频部分用于观察集中参数模型的趋势。</p></details>
  </div>
}

