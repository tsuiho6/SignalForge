import { useMemo, useState } from 'react'
import { caseGeometry, caseLine, caseTdr as tdr, flipReading } from './neckCase'
import { neckChannelLink } from './neck'

const steps = [
  { title:'估算 TDR 回波', question:'源端先看到哪个方向的回波？两处前沿起点相隔多久？', options:['先向上，再向下','先向下，再向上','两个界面都向上'], correct:0 },
  { title:'定位历史比特', question:'把 #24 从 0 翻成 1，哪个速率下 #37 的中心电压变化更大？', options:['4 Gb/s','5.5 Gb/s','两个速率相同'], correct:1 },
  { title:'检验数值精度', question:'4 Gb/s、每 UI 32 点算出 +0.0027 mV。你会怎样判断这个读数？', options:['可以直接作为实板电压增量','增加显示小数位就能确认','加密采样，比较同一个电压差'], correct:2 }
]
const signed=(n:number)=>(n>=0?'+':'−')+Math.abs(n).toFixed(6)

function TdrEvidence() {
  const x=(t:number)=>48+100*t, y=(v:number)=>142-850*v
  const times=[...tdr.knots.filter(t=>t<6),6]
  return <>
    <svg className="case-wave" viewBox="0 0 690 186" role="img" aria-label="源端反射电压，入口回波上升，出口回波回落，两条虚线标记前沿起点">
      <text x="10" y="19">mV</text>
      {[0,50,100].map(mv=><g key={mv}><path className="grid" d={`M48 ${y(mv/1000)}H648`}/><text x="40" y={y(mv/1000)+4} textAnchor="end">{mv}</text></g>)}
      {[0,1,2,3,4,5,6].map(t=><text key={t} x={x(t)} y="167" textAnchor="middle">{t}</text>)}<text x="661" y="167">ns</text>
      {[[tdr.first,'入口'],[tdr.second,'出口']].map(([t,label])=><g key={label}><path d={`M${x(Number(t))} 34V143`} stroke="#aecaf3" strokeDasharray="4 4"/><text x={x(Number(t))} y="24" textAnchor="middle">{label}</text></g>)}
      <polyline points={times.map(t=>x(t)+','+y(tdr.reflected(t))).join(' ')} stroke="var(--lime)" strokeWidth="3" fill="none"/>
    </svg>
    <p>由宽入窄，阻抗从 {caseLine.normal.z0.toFixed(1)} Ω 升到 {caseLine.local.z0.toFixed(1)} Ω，入口反射为正。出口回到原线宽，返回源端的第二道回波让电压回落。图中已扣除匹配线的发射电压。</p>
    <p>入口回波始于 {tdr.first.toFixed(2)} ns，出口回波始于 {tdr.second.toFixed(2)} ns。两者相隔 2 × 200 / {tdr.v1.toFixed(1)} ≈ <strong>{tdr.spacing.toFixed(2)} ns</strong>，长于 0.80 ns 的激励上升时间，两个前沿之间能看到平台。</p>
    <a className="channel-link" href={neckChannelLink(caseGeometry,'neck')} target="_blank" rel="noreferrer">打开同工况 TDR，用双游标复测 ↗</a>
  </>
}

function ReceiverEvidence({precision}:{precision:boolean}) {
  const rows=useMemo(()=>precision?([32,64,128] as const).map(n=>flipReading(4,n)):[flipReading(4,32),flipReading(5.5,32)],[precision])
  return <>
    <table className="checkpoint-table"><caption>#24 翻转后，#37 在 0.5 UI 的中心电压变化</caption>
      <thead><tr><th>速率</th><th>点 / UI</th><th>回波延迟</th><th>首回波来源</th><th>ΔV / mV</th></tr></thead>
      <tbody>{rows.map(r=><tr key={r.rate+'-'+r.resolution}><th>{r.rate} Gb/s</th><td>{r.resolution}</td><td>{r.delayUI.toFixed(2)} UI</td><td>#{r.source}</td><td>{signed(r.deltaMv)}</td></tr>)}</tbody>
    </table>
    {precision?<><p>只改变每 UI 的采样点数，微小余量就明显改变。可以报告“在本模型中影响接近零”；要报告具体微伏数值，还需要证明它对采样密度足够稳定。</p>
      <h3>这块板可以签核了吗？</h3><p>手算核对了回波方向与时间，翻位检验了模型内的因果关系，采样加密检验了数值稳定性。要判断实板，还需用已知上升时间和参考面的 TDR 实测波形对照，检查损耗、带宽和界面寄生带来的偏差。</p></>:
    <><p>先对齐直达波，再从 #37 中心向前数一个颈缩内部往返时间。5.5 Gb/s 时落在 #24，4 Gb/s 时落在未改变的 #28。这里只追踪同一条 #37 轨迹，翻转后决定整只眼高度的轨迹可能换人。</p>
      <a className="channel-link" href={neckChannelLink(caseGeometry,'neck-sweep')+'&trial=flip'} target="_blank" rel="noreferrer">打开同工况眼图，翻转 #24 复测 ↗</a></>}
  </>
}

export function DiagnosticCase() {
  const [step,setStep]=useState(0),[choices,setChoices]=useState<Record<number,number>>({})
  const [estimate,setEstimate]=useState(''),[revealed,setRevealed]=useState(0)
  const item=steps[step], shown=step<revealed
  const estimateValid=estimate.trim()!=='' && Number.isFinite(Number(estimate)) && Number(estimate)>0
  const spacingClose=Math.abs(Number(estimate)-tdr.spacing)<=.1
  function restart(){setChoices({});setEstimate('');setStep(0);setRevealed(0)}
  return <article className="panel lesson-reader diagnostic" aria-label="局部颈缩工程诊断">
    <small>信号完整性 · 工程诊断案例</small><h2>一段颈缩能解释这张眼图吗？</h2>
    <p>一条 1 m 的 PCB 走线在距源端 113 mm 处从 0.40 mm 收窄到 0.17 mm，持续 200 mm 后恢复原宽。源端与负载均匹配正常线。你要审查这块虚拟板的仿真结果，判断哪些读数可以写进工程结论。</p>
    <div className="case-steps" aria-label="诊断步骤">{steps.map((s,i)=><button key={s.title} disabled={i>revealed} aria-current={i===step?'step':undefined} onClick={()=>setStep(i)}>{i+1} · {s.title}</button>)}</div>
    <h3>{item.question}</h3>
    <p>{step===0?`局部波速 ${tdr.v1.toFixed(1)} mm/ns。TDR 采用 0.80 ns 线性阶跃前沿。可从颈缩段的往返路程估算间隔。`:step===1?`接收端改用 40 ps（10–90%）发送前沿和周期码型。每 UI 是一个比特周期；#37 中心位于第 37.5 UI。用刚才的往返时间乘以速率，再从 37.5 减去这个延迟。`:'保持几何、速率、码型、翻转位和采样相位固定。选出最能检验这一小数值的方法。'}</p>
    <fieldset disabled={shown}><legend>我的预测</legend><div className="case-options">{item.options.map((s,i)=><label key={s}><input type="radio" name={'prediction-'+step} checked={choices[step]===i} onChange={()=>setChoices({...choices,[step]:i})}/>{s}</label>)}</div>
      {step===0&&<label className="case-estimate">预计前沿间隔 <input aria-label="预计前沿间隔" type="number" step="any" min="0" value={estimate} onChange={e=>setEstimate(e.target.value)}/> ns</label>}
    </fieldset>
    {!shown?<button className="action" disabled={choices[step]===undefined || (step===0&&!estimateValid)} onClick={()=>setRevealed(step+1)}>核对预测与证据</button>:
      <section className="case-evidence"><h3>{choices[step]===item.correct?'选项与参考判断一致':'回看预测'}{step===0?(spacingClose?' · 间隔估算吻合':' · 请复核往返时间'):''}</h3>
        <p>参考判断为「{item.options[item.correct]}」。{step===0&&`你的估算为 ${estimate} ns，按 ±0.10 ns 核对。`}</p>
        {step===0?<TdrEvidence/>:<ReceiverEvidence precision={step===2}/>}
        <div><button className="action" onClick={()=>step===2?restart():setStep(step+1)}>{step===2?'重新诊断':'进入下一步'}</button></div>
      </section>}
  </article>
}
