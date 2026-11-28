import { useMemo, useState } from 'react'
import { captureNs, sampleNs } from './noisyTdr'
import { crossingStats, firstRun, thresholdCaptures, thresholdModel as model, type Crossing } from './thresholdTdr'

const ps=(ns:number)=>Math.round(ns*1000)
const signed=(n:number)=>(n>0?'+':'')+n
const time=(index:number)=>(index*sampleNs).toFixed(2)+' ns'

export function ThresholdPlot({samples,threshold,one,multi,zoom,referenceMv}:{samples:number[];threshold:number;one:Crossing|null;multi:Crossing|null;zoom:boolean;referenceMv?:number}) {
  const center=multi?multi.confirm*sampleNs:model.first
  const lo=zoom?Math.min(captureNs-1,Math.max(0,center-.5)):0,hi=zoom?lo+1:captureNs
  const min=Math.min(-50,Math.floor(Math.min(...samples)*1000/25)*25)
  const max=Math.max(100,Math.ceil(Math.max(...samples)*1000/25)*25)
  const x=(t:number)=>52+708*(t-lo)/(hi-lo),y=(mv:number)=>210-172*(mv-min)/(max-min)
  const points=samples.map((v,i)=>x(i*sampleNs)+','+y(v*1000)).join(' ')
  return <svg className="threshold-wave" viewBox="0 0 800 250" role="img" aria-label="同一条带噪 TDR 波形、判定阈值、真实 A 及两种确认点">
    <defs><clipPath id="threshold-window"><rect x="52" y="30" width="708" height="185"/></clipPath></defs>
    <text x="8" y="23">mV</text><text x="772" y="234">ns</text>
    {Array.from({length:(max-min)/25+1},(_,i)=>min+i*25).map(v=><g key={v}><path className="grid" d={`M52 ${y(v)}H760`}/><text x="44" y={y(v)+4} textAnchor="end">{v}</text></g>)}
    {Array.from({length:zoom?6:9},(_,i)=>lo+i*(zoom ? 0.2 : 1)).map(t=><g key={t}><path className="grid" d={`M${x(t)} 30V215`}/><text x={x(t)} y="234" textAnchor="middle">{t.toFixed(zoom?2:0)}</text></g>)}
    <g clipPath="url(#threshold-window)">
      <polyline points={points} fill="none" stroke="#b1f66e" strokeWidth="1.7"/>
      {referenceMv!==undefined&&<path d={`M52 ${y(referenceMv)}H760`} stroke="#ffab74" strokeWidth="1.6" strokeDasharray="3 4"/>}
      <path d={`M52 ${y(threshold)}H760`} stroke={referenceMv===undefined?'#e9c770':'#76dbe0'} strokeWidth="1.6" strokeDasharray="7 4"/>
      <path d={`M${x(model.first)} 30V215`} stroke="#eee" strokeWidth="2" strokeDasharray="3 3"/>
      {multi&&samples.slice(multi.start,multi.confirm+1).map((v,i)=><circle key={i} cx={x((multi.start+i)*sampleNs)} cy={y(v*1000)} r="3" fill="#76dbe0"/>)}
      {multi&&<circle cx={x(multi.confirm*sampleNs)} cy={y(samples[multi.confirm]*1000)} r="7" fill="none" stroke="#76dbe0" strokeWidth="2"/>}
      {one&&<path transform={`translate(${x(one.confirm*sampleNs)},${y(samples[one.confirm]*1000)})`} d="M0 0l-5 -10h10z" fill="#ffab74"/>}
    </g>
  </svg>
}

export function ThresholdTdrCase(){
  const [threshold,setThreshold]=useState(24),[count,setCount]=useState(3)
  const [index,setIndex]=useState(0),[zoom,setZoom]=useState(false)
  const captures=useMemo(thresholdCaptures,[])
  const rules=[{name:'首次越阈',n:1},{name:`连续 ${count} 点`,n:count}].map(rule=>{
    const picks=captures.map(samples=>firstRun(samples,threshold/1000,rule.n))
    return {...rule,pick:picks[index],stats:crossingStats(picks,model.first)}
  })
  const one=rules[0].pick,multi=rules[1].pick
  return <article className="panel lesson-reader diagnostic threshold-case">
    <small>工程诊断 04 · TDR 触发判定</small><h2>越过阈值，什么时候才算看到回波？</h2>
    <p>沿用上一例的板和激励。噪声为 12 mV RMS，前沿为 1 ns，每 20 ps 采样一次。两种规则从 0 ns 扫描同一条原始波形，每条只取第一次确认。</p>
    <div className="threshold-controls">
      <label className="control"><span>正向阈值</span><output>{threshold} mV</output><input aria-label="正向阈值" type="range" min={0} max={100} step={1} value={threshold} onChange={e=>setThreshold(Number(e.target.value))}/></label>
      <label className="control"><span>连续越阈点数 N</span><output>{count} 点</output><input aria-label="连续越阈点数" type="range" min={1} max={12} step={1} value={count} onChange={e=>setCount(Number(e.target.value))}/></label>
    </div>
    <div className="threshold-toolbar"><label>采样记录 <select aria-label="采样记录" value={index} onChange={e=>setIndex(Number(e.target.value))}>{captures.map((_,i)=><option key={i} value={i}>{i+1} / {captures.length}</option>)}</select></label>
      <label><input type="checkbox" checked={zoom} onChange={e=>setZoom(e.target.checked)}/> {multi?'放大连续确认点附近':'放大真实 A 附近'}</label></div>
    <ThresholdPlot samples={captures[index]} threshold={threshold} one={one} multi={multi} zoom={zoom}/>
    <p className="threshold-key"><span>金色虚线 · 阈值</span><span>白色竖线 · 真实 A</span><span>橙色三角 · 首次越阈</span><span>青点 · 连续越阈，圆环 · 确认</span></p>
    <div className="blind-results"><table className="checkpoint-table"><caption>当前波形 · 真实 A = {model.first.toFixed(3)} ns</caption>
      <thead><tr>{['判法','首个合格点','确认时刻','确认 − 真实 A','位置偏差','结果'].map(h=><th key={h}>{h}</th>)}</tr></thead>
      <tbody>{rules.map(({name,pick})=>{
        const delta=pick?pick.confirm*sampleNs-model.first:null
        return <tr key={name}><th>{name}</th><td>{pick?time(pick.start):'—'}</td><td>{pick?time(pick.confirm):'—'}</td>
          <td>{delta===null?'—':signed(ps(delta))+' ps'}</td><td>{delta===null?'—':signed(Number((model.v0*delta/2).toFixed(1)))+' mm'}</td>
          <td>{delta===null?'窗内未检出':delta<0?'到达前误触发':'到达后确认'}</td></tr>
      })}</tbody></table></div>
    <p>{multi&&one?`当前记录中，连续规则比单点规则晚确认 ${ps((multi.confirm-one.confirm)*sampleNs)} ps。其中，等齐这一串的 ${count} 个点花了 ${ps((count-1)*sampleNs)} ps。`:
      '窗内未检出的判法没有 A 读数。可降低阈值或减少连续点数，再观察同一条波形。'}</p>
    <h3>提前触发少了多少，又等了多久？</h3>
    <p>下表对同一批 64 条固定噪声记录成对重算。提前确认计为误触发；未检出单独计数。延迟中位数只统计在真实 A 到达后（含到达时刻）确认的记录。</p>
    <div className="blind-results"><table className="checkpoint-table"><caption>64 条波形的成对比较</caption>
      <thead><tr>{['判法','提前误触发','到达后确认','窗内未检出','确认延迟中位数'].map(h=><th key={h}>{h}</th>)}</tr></thead>
      <tbody>{rules.map(({name,stats})=><tr key={name}><th>{name}</th><td>{stats.early} / 64</td><td>{stats.after} / 64</td><td>{stats.miss} / 64</td><td>{stats.median===null?'—':ps(stats.median)+' ps'}</td></tr>)}</tbody></table></div>
    <details className="limits"><summary>怎样解释确认延迟？</summary><p>严格超过阈值才计数，回落到阈值或以下就重新计数。首个合格点是最终满足连续条件的那一串的开头，实时确认要等到最后一个点。确认点相对真实 A 的偏差还包含前沿爬升到阈值的时间，以及噪声打断连续段后重新等待的时间。若用确认时刻估位置，偏差为正常段波速 × 时间偏差 / 2。</p>
      <p>固定记录是按同工况重新生成的独立采样点高斯噪声模拟，采集窗为 8 ns。到达后确认只说明时序关系。有限样本中的零次误触发不能保证实测中没有误触发；带宽限制和相关噪声会改变连续越阈的机会。</p></details>
    <p><a className="channel-link" href="#threshold-scan" onClick={()=>window.scrollTo(0,0)}>下一例：扫描这 64 条记录，找出确认最快的可行组合 →</a></p>
  </article>
}
