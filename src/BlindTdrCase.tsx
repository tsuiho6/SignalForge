import { useState } from 'react'
import { baseSection, drawDefect, fastRise, measureDefect, neckSection, slowMin } from './blindTdr'
import { neckResponse } from './neck'
import { NeckScope } from './NeckScope'
import './neck.css'

type Reading = NonNullable<ReturnType<typeof measureDefect>> & {rise:number}
const mm=(n:number)=>n.toFixed(1)+' mm'
const error=(n:number)=>Math.abs(n)<0.05?'0.0 mm':(n>0?'+':'')+mm(n)

export function BlindTdrCase() {
  const [defect,setDefect]=useState(drawDefect)
  const [records,record]=useState<Reading[]>([])
  const [rise,setRise]=useState(fastRise)
  const [a,setA]=useState<number|null>(null),[b,setB]=useState<number|null>(null)
  const [cursor,select]=useState<'A'|'B'>('A'),[unclear,setUnclear]=useState(false)
  const stage=records.length
  const m=neckResponse(baseSection,neckSection,defect.start,defect.length,rise)
  const reading=a===null || (b===null&&!unclear)?null:measureDefect(a,unclear?null:b,m.v0,m.v1)
  function resetPicks(){setA(null);setB(null);select('A');setUnclear(false)}
  function save(){
    if(!reading || stage===2 || (stage===1 && rise<slowMin)) return
    record([...records,{...reading,rise}])
    if(stage===0) resetPicks()
  }
  function restart(){setDefect(drawDefect());record([]);setRise(fastRise);resetPicks()}
  return <article className="panel lesson-reader diagnostic blind-tdr">
    <small>工程诊断 02 · TDR 盲测</small><h2>两个回波挤在一起，还能量出颈缩长度吗？</h2>
    <p>一条 1 m 的匹配走线中藏着一段颈缩。两次测量用同一块虚拟板。正常段波速 {m.v0.toFixed(1)} mm/ns，颈缩段波速 {m.v1.toFixed(1)} mm/ns。</p>
    <div className="case-steps blind-steps" aria-label="测量进度">{['快前沿定位','放慢前沿复测','揭晓与误差'].map((label,i)=><span key={label} aria-current={i===stage?'step':undefined}>{i+1} · {label}</span>)}</div>
    {stage<2?<><h3>{stage===0?'第一次测量 · 快前沿':'第二次测量 · 调节上升时间'}</h3>
      {stage===0?<p>当前上升时间为 {fastRise.toFixed(2)} ns。选「放置 A」，点击第一个前沿刚开始上升的位置；再用 B 标记第二道回波开始改变斜率的位置。可用方向键微调。</p>:
      <><p>拖动滑块观察平台怎样变窄，再在 0.80–1.00 ns 之间选一点重新放置游标。若只能辨认第一个前沿，可以只报起点。</p>
        <label className="control blind-rise"><span>上升时间（0–100%）</span><output>{rise.toFixed(2)} ns</output>
        <input aria-label="盲测上升时间" type="range" min={fastRise} max={1} step={.05} value={rise} onChange={e=>{setRise(Number(e.target.value));resetPicks()}}/></label></>}
      <div className="neck"><NeckScope m={m} endNs={8} a={a??0} b={b??8} cursor={cursor} select={select}
        setA={setA} setB={v=>{setB(v);setUnclear(false)}}/></div>
      <p>A {a===null?'待放置':a.toFixed(2)+' ns'}　·　B {unclear?'无法辨认':b===null?'待放置':b.toFixed(2)+' ns'}</p>
      {stage===1&&<label className="blind-unclear"><input type="checkbox" checked={unclear} onChange={e=>setUnclear(e.target.checked)}/> 无法可靠定位 B，只报告起点</label>}
      <div className="neck-est"><span>估算起点 <b>{a===null?'—':mm(a*m.v0/2)}</b></span>
        <span>估算长度 <b>{reading?.length==null?'—':mm(reading.length)}</b></span></div>
      <p>{a!==null&&b!==null&&!unclear&&b<=a?'B 要放在 A 之后。':'起点 = 正常段波速 × A / 2　·　长度 = 颈缩段波速 × (B − A) / 2'}</p>
      {reading&&reading.b!==null&&<p>你量到的间隔是 {(reading.b-reading.a).toFixed(2)} ns。和 {rise.toFixed(2)} ns 的上升时间比较，再看波形上是否有独立平台。</p>}
      <button className="action" disabled={!reading||(stage===1&&rise<slowMin)} onClick={save}>{stage===0?'记录快前沿估算，开始复测':'记录复测并揭晓'}</button>
    </>:<><h3>真实起点 {defect.start} mm，颈缩长度 {defect.length} mm</h3>
      <div className="blind-results"><table className="checkpoint-table"><caption>两次独立读数 · 误差为估算值减真实值</caption>
        <thead><tr>{['上升时间','A / B（ns）','估算起点','起点误差','估算长度','长度误差'].map(col=><th key={col}>{col}</th>)}</tr></thead>
        <tbody>{records.map(r=><tr key={r.rise}><th>{r.rise.toFixed(2)} ns</th><td>{r.a.toFixed(2)} / {r.b?.toFixed(2)??'未辨认'}</td><td>{mm(r.start)}</td><td>{error(r.start-defect.start)}</td><td>{r.length===null?'未报告':mm(r.length)}</td><td>{r.length===null?'—':error(r.length-defect.length)}</td></tr>)}</tbody>
      </table></div>
      <h3>怎样判断这两次估算？</h3>
      <p>理论前沿位于 {m.first.toFixed(2)} 和 {m.second.toFixed(2)} ns，间隔 {m.spacing.toFixed(2)} ns。快前沿完成后还有 {(m.spacing-fastRise).toFixed(2)} ns 的独立平台。慢前沿需要 {rise.toFixed(2)} ns，出口回波到达时入口前沿仍在上升。</p>
      <p>A 取决于第一个回波何时出现，长度却取决于两个游标之差。把 B 单独错放 0.10 ns，长度就会偏移 {mm(m.v1*.10/2)}。理想线性斜坡在重叠时仍可能看出拐点，慢前沿偶尔量得很准；单次误差小，仍不足以说明这个长度在有噪声的实测中也可重复。</p>
      <button className="action" onClick={restart}>换一个缺陷重新盲测</button>
    </>}
    <details className="limits"><summary>测量条件与模型边界</summary><p>阶跃源 1 V，两端匹配正常线。图中显示扣除均匀参考线后的源端反射电压。按无损传输线叠加局部段内的多次往返，两个截面的波速分别计算。此例采用理想线性前沿，未加入示波器带宽、探头寄生和噪声。</p></details>
  </article>
}
