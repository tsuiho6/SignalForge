import { useEffect, useMemo, useState } from 'react'
import { sampleNs } from './noisyTdr'
import { thresholdCaptures, thresholdModel } from './thresholdTdr'
import { replayRule } from './triggerReplay'

const time=(i:number)=>(i*sampleNs).toFixed(2)
const routeRecord=()=>new URLSearchParams(window.location.hash.split('?')[1]).get('record')==='52'?52:21
type Rule=ReturnType<typeof replayRule>
function transition(rule:Rule,i:number){
  const prev=rule.counts[i-1]??0,now=rule.counts[i]
  const step=prev+' → '+now
  if(rule.first?.confirm===i)return step+' · 首次确认'
  if(now===0)return prev?step+' · 清零':'保持 0'
  return step+' · 累加'
}

function SampleWindow({samples,record}:{samples:number[];record:number}){
  const [base,low]=useMemo(()=>[replayRule(samples,24,3),replayRule(samples,14,4)],[samples])
  const first=low.first!,other=base.first!
  const [focus,setFocus]=useState(first.confirm),[i,select]=useState(first.start)
  const left=Math.max(0,focus-7),right=Math.min(samples.length-1,focus+4)
  const indices=Array.from({length:right-left+1},(_,j)=>left+j)
  const vs=indices.map(j=>samples[j]*1000)
  const min=Math.floor(Math.min(...vs,0)/10)*10-10,max=Math.ceil(Math.max(...vs,24)/10)*10+10
  const x=(j:number)=>54+688*(j-left)/(right-left),y=(v:number)=>186-150*(v-min)/(max-min)
  function focusOn(rule:Rule){setFocus(rule.first!.confirm);select(rule.first!.start)}
  return <>
    <p>验证批第 {record} 条，12 mV RMS 噪声、1 ns 前沿，真实回波 A 在 {thresholdModel.first.toFixed(3)} ns 到达。每两个相邻点相隔 20 ps。</p>
    <div className="threshold-toolbar"><strong>局部波形 · {time(left)}–{time(right)} ns</strong>
      {other.confirm!==first.confirm&&<div className="switch"><button aria-pressed={focus===first.confirm} onClick={()=>focusOn(low)}>误触发附近</button>
        <button aria-pressed={focus===other.confirm} onClick={()=>focusOn(base)}>24 mV 首次确认附近</button></div>}</div>
    <svg className="threshold-wave replay-wave" viewBox="0 0 800 225" role="img" aria-label="局部采样电压、14 和 24 mV 阈值以及当前采样点">
      <text x="8" y="21">mV</text><text x="760" y="214">ns</text>
      {Array.from({length:1+Math.floor((max-min)/20)},(_,k)=>min+k*20).map(v=><g key={v}><path className="grid" d={`M54 ${y(v)}H742`}/><text x="46" y={y(v)+4} textAnchor="end">{v}</text></g>)}
      {[base,low].map(r=><g key={r.mv}><path d={`M54 ${y(r.mv)}H742`} stroke={r.mv===24?'#ffab74':'#76dbe0'} strokeDasharray="6 4"/><text x="749" y={y(r.mv)+4}>{r.mv}</text></g>)}
      <path d={`M${x(i)} 26V190`} stroke="white" strokeDasharray="3 3"/>
      <polyline fill="none" stroke="#b1f66e" strokeWidth="2" points={indices.map(j=>x(j)+','+y(samples[j]*1000)).join(' ')}/>
      {indices.map((j,k)=><g key={j} onClick={()=>select(j)}><rect x={x(j)-18} y="26" width="36" height="167" fill="transparent"/>
        <circle cx={x(j)} cy={y(vs[k])} r={j===i?6:4} fill={j===i?'white':'#b1f66e'}/>{(k%2===0||j===right)&&<text x={x(j)} y="212" textAnchor="middle">{time(j)}</text>}
      </g>)}
    </svg>
    <div className="replay-controls"><button className="action" disabled={i===left} onClick={()=>select(i-1)}>上一点</button>
      <label>采样点 #{i}<input type="range" aria-label="回放采样点" min={left} max={right} value={i} onChange={e=>select(+e.target.value)}/></label>
      <button className="action" disabled={i===right} onClick={()=>select(i+1)}>下一点</button>
      <button className="action" onClick={()=>select(focus)}>跳到确认点</button></div>
    <div className="case-evidence" aria-live="polite"><strong>{time(i)} ns · {vs[i-left].toFixed(3)} mV</strong>
      <p>24 mV / 3 点：{transition(base,i)}　｜　14 mV / 4 点：{transition(low,i)}</p></div>
    <div className="blind-results"><table className="checkpoint-table replay-table"><caption>窗口内每个采样点 · 点编号可定位到波形</caption>
      <thead><tr>{['采样点','时刻 / ns','电压 / mV','24 mV / 3 点','14 mV / 4 点'].map(h=><th key={h}>{h}</th>)}</tr></thead>
      <tbody>{indices.map(j=><tr key={j} className={j===i?'current-sample':undefined}><th><button aria-label={'定位采样点 '+j} aria-pressed={i===j} onClick={()=>select(j)}>#{j}</button></th>
        <td>{time(j)}</td><td>{(samples[j]*1000).toFixed(3)}</td><td>{transition(base,j)}</td><td>{transition(low,j)}</td></tr>)}</tbody></table></div>
    <h3>为什么是这个点？</h3>
    <p>{record===21?
      `从 ${time(first.start)} 到 ${time(first.confirm)} ns 的四个点依次为 ${samples.slice(first.start,first.confirm+1).map(v=>(v*1000).toFixed(3)).join('、')} mV。四点全在两条阈值线之间，14 mV 计数升到 4，24 mV 计数始终为 0。高阈值组要到 ${time(other.confirm)} ns 才首次确认，已经晚于真实回波。`:
      `${time(first.start)} ns 的 ${(samples[first.start]*1000).toFixed(3)} mV 先让低阈值组记 1。到 ${time(other.start)} ns，电压升至 ${(samples[other.start]*1000).toFixed(3)} mV，高阈值组才开始计数。随后电压一直高于 24 mV，低阈值组的第 4 点恰好是高阈值组的第 3 点，两组都在 ${time(first.confirm)} ns 首次确认。`}</p>
    <p>计数从整条记录的第 0 点开始。电压严格高于阈值时加 1，等于或低于时清零。表中继续显示首次确认后的连续点数，后续清零不会撤销已经记录的首次确认。判定使用未舍入电压。</p>
  </>
}

export function TriggerReplayCase(){
  const [record,setRecord]=useState(routeRecord)
  useEffect(()=>{
    const sync=()=>setRecord(routeRecord())
    window.addEventListener('hashchange',sync)
    return ()=>window.removeEventListener('hashchange',sync)
  },[])
  const captures=useMemo(()=>thresholdCaptures('validation'),[])
  return <article className="panel lesson-reader diagnostic threshold-case">
    <small>工程诊断 07 · 误触发逐点回放</small><h2>是哪几个噪声点让计数达标？</h2>
    <div className="neck-tabs">{[21,52].map(id=><a key={id} aria-current={id===record?'page':undefined} href={'#trigger-replay?record='+id}>第 {id} 条</a>)}</div>
    <SampleWindow key={record} samples={captures[record-1]} record={record}/>
  </article>
}
