import { useMemo, useState } from 'react'
import { baseSection, drawDefect, measureDefect, neckSection } from './blindTdr'
import { neckResponse } from './neck'
import { NeckScope } from './NeckScope'
import { captureNs, errorGroups, noisyCapture, repeats, rises, type PickRecord } from './noisyTdr'

const seedCapture=()=>Math.floor(Math.random()*4294967296)
const signed=(value:number)=>(value>=.05?'+':'')+(Math.abs(value)<.05?'0.0':value.toFixed(1))

function ErrorResults({records,truth}:{records:PickRecord[];truth:{start:number;length:number}}) {
  const groups=errorGroups(records,truth)
  const extent=Math.max(1,...groups.flatMap(g=>[...g.start,...g.length]).map(Math.abs))
  const bound=Math.ceil(extent)
  const x=(value:number)=>290+250*value/bound
  return <>
    <h3>揭晓 · 真实起点 {truth.start} mm，长度 {truth.length} mm</h3>
    <p>每个圆点是一笔游标读数，误差为估算值减真值。左右两侧分别表示低估和高估。两图共用刻度，纵向错开重合的读数。</p>
    {(['start','length'] as const).map(metric=><section key={metric} className="noise-distribution">
      <h4>{metric==='start'?'起点':'长度'}误差分布 <small>mm</small></h4>
      <div className="noise-axis"><span>噪声 RMS / 前沿</span><svg viewBox="0 0 580 28" aria-hidden="true">{[-bound,0,bound].map(v=><text key={v} x={x(v)} y="20" textAnchor="middle">{v}</text>)}</svg><span>有效数 · 均值 / 极差</span></div>
      {groups.map(g=>{
        const values=g[metric]
        const mean=values.length?signed(values.reduce((a,b)=>a+b,0)/values.length):'—'
        const spread=values.length>=2?(Math.max(...values)-Math.min(...values)).toFixed(1):'—'
        return <div className="noise-row" key={g.noise+'-'+g.rise}>
          <span>{g.noise} mV / {g.rise.toFixed(2)} ns</span>
          <svg viewBox="0 0 580 38" role="img" aria-label={values.length?'误差（mm） '+values.map(signed).join('，'):'本组无长度读数'}>
            <path d="M40 19H540 M290 1V37" className="grid"/>
            {values.map((v,i)=><circle key={i} cx={x(v)} cy={9+i%3*10} r="4" fill={g.rise===1?'#f5b16b':'#b1f66e'}/>)}
          </svg>
          <span>{values.length}/{g.total} · {mean} / {spread}</span>
        </div>})}
    </section>)}
    <h3>这次能报告长度吗？</h3>
    <p>{groups.map(g=>`${g.noise} mV、${g.rise.toFixed(2)} ns 下有 ${g.total-g.length.length}/${g.total} 次只报告起点`).join('；')}。</p>
    <p>极差是最大误差减最小误差，描述重复放置游标时读数散开了多少。若 A 稳定，而 B 的拐点无法重复辨认，或长度的波动已超过任务允许的误差，就只报告起点。若 A 也漂移，起点同样需要复测。平均误差明显偏离零时，即使极差很小，也应检查取点偏差。</p>
    <details className="limits"><summary>逐次核对游标与误差</summary><div className="blind-results"><table className="checkpoint-table">
      <thead><tr>{['次序','噪声 / 前沿','A / B（ns）','起点 / 误差（mm）','长度 / 误差（mm）'].map(h=><th key={h}>{h}</th>)}</tr></thead>
      <tbody>{records.map((r,i)=><tr key={i}><th>{i+1}</th><td>{r.noise} mV / {r.rise.toFixed(2)} ns</td><td>{r.a.toFixed(2)} / {r.b?.toFixed(2)??'未辨认'}</td><td>{r.start.toFixed(1)} / {signed(r.start-truth.start)}</td><td>{r.length===null?'未报告':r.length.toFixed(1)+' / '+signed(r.length-truth.length)}</td></tr>)}</tbody>
    </table></div></details>
  </>
}

export function NoisyTdrCase() {
  // Start with the board whose two readings were both 37.2 mm in case 02.
  const [truth,setTruth]=useState({start:323,length:37})
  const [noise,setNoise]=useState(4),[seed,setSeed]=useState(seedCapture)
  const [records,setRecords]=useState<PickRecord[]>([])
  const [phase,setPhase]=useState<'measure'|'review'|'revealed'>('measure')
  const [a,setA]=useState<number|null>(null),[b,setB]=useState<number|null>(null)
  const [cursor,select]=useState<'A'|'B'>('A'),[omit,setOmit]=useState(false)
  const index=records.length%(2*repeats),rise=rises[index%2]
  const model=useMemo(()=>neckResponse(baseSection,neckSection,truth.start,truth.length,rise),[truth,rise])
  const samples=useMemo(()=>noisyCapture(model,noise,seed),[model,noise,seed])
  const reading=a===null||(b===null&&!omit)?null:measureDefect(a,omit?null:b,model.v0,model.v1)
  function resetPicks(){setA(null);setB(null);select('A');setOmit(false)}
  function record(){
    if(!reading)return
    setRecords([...records,{...reading,rise,noise}]);resetPicks();setSeed(seedCapture())
    if(index===repeats*2-1)setPhase('review')
  }
  function freshBlind(){
    setTruth(drawDefect());setRecords([]);setPhase('measure');resetPicks();setSeed(seedCapture())
  }
  return <article className="panel lesson-reader diagnostic blind-tdr">
    <small>工程诊断 03 · TDR 重复测量</small><h2>两次都量出 37.2 mm，长度就可靠吗？</h2>
    {phase==='measure'?<>
      <p>先在同一缺陷上交替测量快、慢前沿，各测 {repeats} 次。每次采集都换一份噪声，放置游标时波形保持静止。一组结束后可换噪声强度继续比较，再一起揭晓。</p>
      <label className="control blind-rise"><span>电压噪声（RMS）{index!==0?' · 本组已锁定':''}</span><output>{noise} mV</output>
        <input type="range" aria-label="电压噪声 RMS" min={0} max={12} step={1} disabled={index!==0} value={noise} onChange={e=>{setNoise(Number(e.target.value));resetPicks()}}/></label>
      <h3>第 {Math.floor(records.length/(2*repeats))+1} 组 · {rise.toFixed(2)} ns {rise===1?'慢':'快'}前沿 · 第 {Math.floor(index/2)+1}/{repeats} 次</h3>
      <p>把 A 放在入口回波起点，B 放在出口回波开始改变斜率的拐点。每次按当前波形独立取点。</p>
      <div className="neck"><NeckScope m={model} endNs={captureNs} samples={samples} a={a??0} b={b??captureNs} cursor={cursor} select={select}
        setA={setA} setB={v=>{setB(v);setOmit(false)}}/></div>
      <label className="blind-unclear"><input type="checkbox" checked={omit} onChange={e=>setOmit(e.target.checked)}/> 无法可靠定位 B，只报告起点</label>
      <div className="neck-est"><span>估算起点 <b>{a===null?'—':(a*model.v0/2).toFixed(1)+' mm'}</b></span><span>估算长度 <b>{reading?.length==null?'—':reading.length.toFixed(1)+' mm'}</b></span></div>
      <p>{a===null?'请先放置 A。':omit?'此次仅保留起点读数。':b===null?'请放置 B，或选择只报告起点。':b<=a?'B 应在 A 之后。':`双游标间隔 ${(b-a).toFixed(2)} ns。`}</p>
      <button className="action" disabled={!reading} onClick={record}>{index===repeats*2-1?'保存本次，完成本组':'保存本次，采集下一条'}</button>
    </>:phase==='review'?<>
      <h3>{noise} mV RMS · 本组测量完成</h3>
      <p>两个前沿各有 {repeats} 次记录。可在同一缺陷上增加另一组，例如用 0 mV 作为无噪声对照。揭晓前保留全部读数。</p>
      <div className="case-options"><button className="action" onClick={()=>setPhase('revealed')}>揭晓真值与误差分布</button>
        <button className="action" onClick={()=>setPhase('measure')}>同一缺陷再测一组</button></div>
    </>:<><ErrorResults records={records} truth={truth}/><button className="action" onClick={freshBlind}>换一个未知缺陷重新盲测</button>
      <p><a className="channel-link" href="#threshold-tdr" onClick={()=>window.scrollTo(0,0)}>下一例：在 12 mV、1 ns 下比较两种越阈判法 →</a></p></>}
    <details className="limits"><summary>采样、噪声与判断边界</summary><p>无损、两端匹配，1 V 线性阶跃，沿用两段截面的传播速度。每 0.02 ns 采样一次，在源端反射电压上叠加独立零均值高斯噪声，滑块设置其理论标准差。0 mV 提供无噪声基线。模型忽略带宽限制、相关噪声与触发抖动。每点代表一次人工读数，小样本用来观察重复性，不能确定通用的噪声门限。</p></details>
  </article>
}
