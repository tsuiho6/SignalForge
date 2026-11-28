import { useMemo, useState } from 'react'
import { sampleNs } from './noisyTdr'
import { thresholdCaptures, thresholdModel, type Crossing } from './thresholdTdr'
import { compareFixedRules } from './thresholdValidation'
import { ThresholdPlot } from './ThresholdTdrCase'

const batches=['selection','validation'] as const
const names={selection:'选参批',validation:'验证批'}
function outcome(p:Crossing|null) {
  if(!p)return '窗内未检出'
  return p.confirm*sampleNs<thresholdModel.first?'提前误触发':'到达后确认'
}
function difference(ps:number|null){
  if(ps===null)return '无法比较中位数'
  return ps===0?'两组中位数相同':`14 mV / 4 点${ps>0?'快':'慢'} ${Math.abs(ps)} ps`
}

export function ThresholdValidationCase(){
  const [batch,setBatch]=useState<typeof batches[number]>('validation')
  const [record,setRecord]=useState(0),[zoom,setZoom]=useState(false)
  const data=useMemo(()=>{
    function load(id:typeof batch){
      const samples=thresholdCaptures(id)
      return {samples,...compareFixedRules(samples)}
    }
    return {selection:load('selection'),validation:load('validation')}
  },[])
  const current=data[batch],{baseline,candidate}=current
  const flagged=current.samples.map((_,i)=>i).filter(i=>
    outcome(baseline.picks[i])!=='到达后确认'||outcome(candidate.picks[i])!=='到达后确认')
  function switchBatch(id:typeof batch){setBatch(id);setRecord(0)}
  const replayRecord=batch==='validation'&&record===51?52:21
  return <article className="panel lesson-reader diagnostic threshold-case">
    <small>工程诊断 06 · 独立批次验证</small><h2>上批最快的参数，在新波形上还能通过吗？</h2>
    <p>锁定 24 mV / 连续 3 点和 14 mV / 连续 4 点。保持同一块板、12 mV RMS 噪声、1 ns 前沿及 20 ps 采样间隔，只更换 64 条记录的噪声。每条原始波形同时交给两种规则。</p>
    <div className="blind-results"><table className="checkpoint-table"><caption>两批各 64 条 · 确认延迟相对真实回波 A</caption>
      <thead><tr>{['批次','固定参数','提前误触发','窗内未检出','到达后确认','延迟中位数','零误触发且零漏检'].map(h=><th key={h}>{h}</th>)}</tr></thead>
      <tbody>{batches.flatMap(id=>[data[id].baseline,data[id].candidate].map(({mv,n,stats})=>
        <tr key={id+mv}><th>{names[id]}</th><td>{mv} mV / {n} 点</td><td>{stats.early}/64</td><td>{stats.miss}/64</td><td>{stats.after}/64</td>
          <td>{stats.median===null?'—':Math.round(stats.median*1000)+' ps'}</td><td>{stats.after===64?'通过':'未通过'}</td></tr>))}</tbody>
    </table></div>
    <div className="case-evidence"><p>选参批：{difference(data.selection.advantagePs)}。验证批：{difference(data.validation.advantagePs)}。</p>
      <p>中位数只统计到达后确认的记录，参与笔数见表。新批中较快的规则仍须单独检查误触发和漏检，才能判断是否延续第五例的可行性。</p></div>
    <h3>在同一条波形上复核两次确认</h3>
    <div className="threshold-toolbar"><label>波形批次 <select aria-label="波形批次" value={batch} onChange={e=>switchBatch(e.target.value as typeof batch)}>
      {batches.map(id=><option key={id} value={id}>{names[id]}</option>)}</select></label>
      <label>采样记录 <select aria-label="采样记录" value={record} onChange={e=>setRecord(+e.target.value)}>
        {current.samples.map((_,i)=><option key={i} value={i}>{i+1} / 64</option>)}</select></label>
      <label><input type="checkbox" checked={zoom} onChange={e=>setZoom(e.target.checked)}/> 放大 14 mV 规则确认点附近</label></div>
    <p className="validation-flags">异常记录 {flagged.length?flagged.map(i=><button className="action" key={i} aria-pressed={record===i} onClick={()=>setRecord(i)}>第 {i+1} 条</button>):' · 本批两种规则均无提前触发或漏检。'}</p>
    <ThresholdPlot samples={current.samples[record]} threshold={candidate.mv} referenceMv={baseline.mv} one={baseline.picks[record]} multi={candidate.picks[record]} zoom={zoom}/>
    <p className="threshold-key validation-key"><span>橙色虚线与三角 · 24 mV / 3 点</span><span>白色竖线 · 真实 A</span><span>青色虚线与圆环 · 14 mV / 4 点</span></p>
    <div className="blind-results"><table className="checkpoint-table"><caption>{names[batch]}第 {record+1} 条 · 真实 A 为 {thresholdModel.first.toFixed(3)} ns</caption>
      <thead><tr>{['固定参数','合格段起点','确认时刻','确认 − 真实 A','判定'].map(h=><th key={h}>{h}</th>)}</tr></thead>
      <tbody>{[baseline,candidate].map(rule=>{
        const p=rule.picks[record],ps=p?Math.round((p.confirm*sampleNs-thresholdModel.first)*1000):null
        return <tr key={rule.mv}><th>{rule.mv} mV / {rule.n} 点</th><td>{p?(p.start*sampleNs).toFixed(2)+' ns':'—'}</td><td>{p?(p.confirm*sampleNs).toFixed(2)+' ns':'—'}</td>
          <td>{ps===null?'—':(ps>0?'+':'')+ps+' ps'}</td><td>{outcome(p)}</td></tr>
      })}</tbody></table></div>
    <details className="limits"><summary>这次能判断什么？</summary><p>验证批沿用同一噪声生成器，顺次使用后续 64 个种子，与第五例的选参记录分开。严格越阈、首次连续段确认和 8 ns 观察窗均沿用上一例。两组中位数之差按各自到达后确认的子集计算。这个实验检验两套固定规则在新样本上的表现；要给全部 1,212 组排出新名次，需要另做扫描。有限模拟样本也无法确定实板上的长期误触发率。</p></details>
    <p><a className="channel-link" href={'#trigger-replay?record='+replayRecord} onClick={()=>window.scrollTo(0,0)}>下一例：逐点回放第 {replayRecord} 条的误触发 →</a></p>
  </article>
}
