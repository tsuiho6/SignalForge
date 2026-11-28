import { useMemo, useRef, useState } from 'react'
import { sampleNs } from './noisyTdr'
import { maxMv, maxN, scanThresholds, type ScanCell } from './thresholdScan'
import { firstRun, thresholdCaptures, thresholdModel } from './thresholdTdr'
import { ThresholdPlot } from './ThresholdTdrCase'

const medianText=(ns:number|null)=>ns===null?'—':Math.round(ns*1000)+' ps'
const categories=[
  {label:'可行',color:'#7cbd78'}, {label:'有提前触发',color:'#b18b58'},
  {label:'有漏检',color:'#62798f'}, {label:'两者都有',color:'#997395'}
]
function category(c:ScanCell){return (c.early>0?1:0)+(c.miss>0?2:0)}

export function ThresholdScanCase(){
  const captures=useMemo(thresholdCaptures,[])
  const scan=useMemo(()=>scanThresholds(captures,thresholdModel.first),[captures])
  const [mv,setMv]=useState(24),[n,setN]=useState(3),[record,setRecord]=useState(0),[zoom,setZoom]=useState(false)
  const wavePanel=useRef<HTMLElement>(null)
  const selected=scan.rows[n-1][mv],baseline=scan.rows[2][24],winner=scan.best[0]
  const samples=captures[record],pick=firstRun(samples,mv/1000,n),single=firstRun(samples,mv/1000,1)
  const delay=pick?Math.round((pick.confirm*sampleNs-thresholdModel.first)*1000):null
  function selectCell(c:ScanCell){setMv(c.mv);setN(c.n)}
  function showWinner(){if(winner){selectCell(winner);wavePanel.current?.scrollIntoView({block:'start'})}}
  return <article className="panel lesson-reader diagnostic threshold-case">
    <small>工程诊断 05 · TDR 参数扫描</small><h2>能同时避开误触发和漏检，再早点确认吗？</h2>
    <p>沿用第四例的 64 条固定记录，12 mV RMS 噪声、1 ns 前沿，每 20 ps 采样。扫描 0–100 mV（步长 1 mV）与连续 1–12 点，每个组合在全部记录上使用同一规则。</p>
    <h3>哪些组合通过了全部 64 条记录？</h3>
    <div className="scan-summary"><strong>{scan.ranked.length} / {(maxMv+1)*maxN} 组可行</strong>
      {winner&&<button className="action" onClick={showWinner}>查看最快可行组合 · {medianText(winner.median)}</button>}</div>
    <p>提前确认数与 8 ns 窗内未检出数都为零才算可行。点击色格查看组合，白框标出当前选择。也可用下方滑块逐格比较。</p>
    <svg className="scan-map" viewBox="0 0 800 270" role="img" aria-label="阈值与连续点数的扫描图，横轴为毫伏，纵轴为连续点数">
      <text x="7" y="16">N</text>
      {scan.rows.map((row,i)=><g key={i}><text x="30" y={26+i*17+11} textAnchor="end">{i+1}</text>
        {row.map(c=><rect key={c.mv} x={40+c.mv*7} y={26+i*17} width={7} height={15} fill={categories[category(c)].color} onClick={()=>selectCell(c)}>
          <title>{c.mv} mV，N={c.n} · {categories[category(c)].label} · 提前 {c.early}，漏检 {c.miss}</title>
        </rect>)}</g>)}
      <rect x={40+mv*7} y={26+(n-1)*17} width="7" height="15" fill="none" stroke="white" strokeWidth="2" pointerEvents="none"/>
      {Array.from({length:11},(_,i)=><text key={i} x={43.5+i*70} y="249" textAnchor="middle">{i*10}</text>)}<text x="761" y="249">mV</text>
    </svg>
    <div className="scan-key">{categories.map(c=><span key={c.label}><i style={{background:c.color}}/>{c.label}</span>)}</div>
    <div className="threshold-controls">
      <label className="control"><span>正向阈值</span><output>{mv} mV</output><input type="range" aria-label="扫描阈值" min={0} max={maxMv} step={1} value={mv} onChange={e=>setMv(+e.target.value)}/></label>
      <label className="control"><span>连续越阈点数 N</span><output>{n} 点</output><input type="range" aria-label="扫描连续点数" min={1} max={maxN} step={1} value={n} onChange={e=>setN(+e.target.value)}/></label>
    </div>
    <div className="blind-results"><table className="checkpoint-table"><caption>64 条记录的确认结果</caption><thead><tr>
      {['组合','提前误触发','到达后确认','窗内未检出','延迟中位数'].map(h=><th key={h}>{h}</th>)}</tr></thead>
      <tbody>{[baseline,selected].map((c,i)=><tr key={i}><th>{i?'当前':'上一例'} · {c.mv} mV / {c.n} 点</th><td>{c.early}/64</td><td>{c.after}/64</td><td>{c.miss}/64</td><td>{medianText(c.median)}</td></tr>)}</tbody>
    </table></div>
    <p>{selected.eligible?`当前组合的 64 条记录全部在到达后确认。`:'当前组合有提前误触发或漏检，排除在最快组合评选之外。'}
      {winner&&`最快可行组合为 ${winner.mv} mV / ${winner.n} 点，相比上一例的中位数缩短 ${Math.round((baseline.median!-winner.median!)*1000)} ps。`}</p>
    <section ref={wavePanel} className="scan-wave" aria-label="当前组合的波形">
      <h3>波形复核 · {mv} mV / 连续 {n} 点</h3>
      <div className="threshold-toolbar"><label>采样记录 <select aria-label="采样记录" value={record} onChange={e=>setRecord(+e.target.value)}>
        {captures.map((_,i)=><option key={i} value={i}>{i+1} / {captures.length}</option>)}</select></label>
        <label><input type="checkbox" checked={zoom} onChange={e=>setZoom(e.target.checked)}/> {pick?'放大确认点附近':'放大真实 A 附近'}</label></div>
      <ThresholdPlot samples={samples} threshold={mv} one={single} multi={pick} zoom={zoom}/>
      <p className="threshold-key"><span>金色虚线 · 阈值</span><span>白色竖线 · 真实 A</span><span>橙色三角 · 单点首次越阈</span><span>青色圆环 · 所选规则确认</span></p>
      <p>第 {record+1} 条 · 真实 A 为 {thresholdModel.first.toFixed(3)} ns。{pick&&delay!==null?
        `合格段从 ${(pick.start*sampleNs).toFixed(2)} ns 开始，在 ${(pick.confirm*sampleNs).toFixed(2)} ns 确认，比真实 A ${delay<0?'早':'晚'} ${Math.abs(delay)} ps。`:'8 ns 内没有满足连续条件的采样段，本条没有确认时刻。'}</p>
    </section>
    <details className="limits"><summary>如何解读这次最优结果？</summary><p>每条波形从 0 ns 开始寻找第一次连续严格越阈，取连续段的最后一点作为确认时刻。延迟中位数仅使用到达后确认的记录；可行组合的中位数覆盖全部 64 条。单条波形可能早于或晚于这个中位数。这里用同一批有限样本选参并评分，要判断新波形上的表现，还需独立样本。</p></details>
    <p><a className="channel-link" href="#threshold-validation" onClick={()=>window.scrollTo(0,0)}>下一例：固定这两组参数，换 64 条新波形验证 →</a></p>
  </article>
}
