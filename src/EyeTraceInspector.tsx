import { useMemo } from 'react'
import { patternBit, patternIndex, samplesPerUI, type eyeFromResponse } from './channel'
import { railLabels, type EyeRail } from './ChannelPlots'
import { echoCopies } from './eyeEcho'
import { BitFlipTrial } from './BitFlipTrial'
import { sweepCases } from './eyeSweep'
import type { neckChannel } from './neckChannel'

const mV=(v:number)=>(v*1000).toFixed(2)
const signed=(v:number)=>(v>=0?'+':'−')+mV(Math.abs(v))

export function EyeTraceInspector({eyes,models,rate,peak,selectRate,line,rail}:{
  eyes:ReturnType<typeof eyeFromResponse>[];models:ReturnType<typeof neckChannel>[]
  rate:number;peak:number;selectRate:(r:number)=>void;line:number;rail:EyeRail
}) {
  const eye=eyes[line]
  const bit=rail==='minOne'?eye.minOneTrace:eye.maxZeroTrace
  const copies=useMemo(()=>models.slice(0,2).map((m,i)=>echoCopies(m,sweepCases[i].length,rate)),[models,rate])
  const hasEcho=copies[0].q>0
  const firstOffset=hasEcho?Math.min(...copies.map(c=>c.timing.bitOffset))-1:-2
  const offsets=Array.from({length:2-firstOffset},(_,i)=>firstOffset+i)
  const highDelta=eyes[0].minOne-eyes[1].minOne
  const lowDelta=eyes[0].maxZero-eyes[1].maxZero
  const limitingBits=eyes.slice(0,2).map(e=>rail==='minOne'?e.minOneTrace:e.maxZeroTrace)
  return <section className="panel trace-inspector">
    <div className="panel-head"><h2>轨迹与回波溯源</h2>
      <div className="switch" aria-label="对比速率">{[...new Set([peak,4])].map(r=><button key={r}
        aria-pressed={rate===r} onClick={()=>selectRate(r)}>{r} Gb/s</button>)}</div></div>
    <div className="trace-context"><h3>{sweepCases[line].label} · {railLabels[rail]}</h3>
      <p>原码型第 <b>#{bit}</b> 位，中心采样 <b>{mV(eye[rail])} mV</b>。下方按发送顺序排列，编号 0–127 循环；边框标出当前位，100 / 200 标出在该中心时刻贡献首个回波的历史位。</p>
      <div className="bit-history" aria-label="所选轨迹的发送比特序列">{offsets.map(offset=>{
        const tags=hasEcho?copies.flatMap((c,i)=>c.timing.bitOffset===offset?[sweepCases[i].length]:[]):[]
        return <div key={offset} className={offset===0?'bit-now':tags.length?'bit-echo':''}>
          <small>#{patternIndex(bit+offset)}</small><b>{patternBit(bit+offset)}</b><span>{offset===0?'当前':tags.join('/')}</span>
        </div>
      })}</div>
    </div>
    {hasEcho && line<2 && <BitFlipTrial key={line+'-'+rail}
      eye={eye} model={models[line]} length={sweepCases[line].length} rate={rate} bit={bit}
      offset={copies[line].timing.bitOffset} rail={rail} selectRate={selectRate}/>}
    {hasEcho?<><div className="trace-context"><h3>第一道接收端回波落在哪个采样点？</h3>
      <p>以直达副本的比特起点为第 0 点，每 UI 取 32 点，中心在第 16 点。左侧读出同一比特边界经过一次内部往返后的到达位置，右侧从当前中心反查它叠加的是哪一位。</p></div>
      <svg className="echo-ruler" viewBox="0 0 640 87" role="img" aria-label="两条颈缩首个回波的位内到达相位与中心采样点">
        {Array.from({length:samplesPerUI+1},(_,k)=><g key={k}><path d={`M${94+16*k} 23v40`} className={k===16?'nyquist-line':'grid'} opacity={k%8===0?1:.3}/>
          {k%8===0&&<text x={94+16*k} y="78" textAnchor="middle">{k}</text>}</g>)}
        <text x="350" y="15" textAnchor="middle">中心采样</text>
        {copies.map(({timing:t},i)=><g key={i}><text x="16" y={33+i*23}>{sweepCases[i].length} mm</text>
          <path className="grid" d={`M94 ${29+i*23}h512`}/>
          <circle cx={94+16*(t.arrival%samplesPerUI)} cy={29+i*23} r="5" fill={i?'#f5b16b':'#b1f66e'}/></g>)}
      </svg>
      <div className="echo-scroll"><table><thead><tr><th>颈缩</th><th>额外延迟</th><th>到达点 → 最近点</th><th>折回一个 UI</th><th>中心采样的回波来源</th></tr></thead>
        <tbody>{copies.map(({timing:t},i)=><tr key={i}><th>{sweepCases[i].length} mm</th><td>{t.delayNs.toFixed(3)} ns · {t.delayUI.toFixed(3)} UI</td>
          <td>{t.arrival.toFixed(2)} → <b>{t.nearest}</b></td><td>点 {t.nearest%samplesPerUI}（0–31）</td>
          <td>#{patternIndex(bit+t.bitOffset)} = {patternBit(bit+t.bitOffset)} · 位内 {t.sourcePhase.toFixed(3)} UI</td></tr>)}</tbody>
      </table></div>
      <div className="trace-context"><h3>同一位 #{bit} 的中心电压从哪里来？</h3>
        <p>直达副本与各次回波都经过同一发送器。在另一条走线上，这一位的中心电压可能高于最低“1”或低于最高“0”。</p></div>
      <div className="echo-scroll"><table><thead><tr><th>走线</th><th>直达 / mV</th><th>首次回波 / mV</th><th>后续回波合计 / mV</th><th>接收总计 / mV</th></tr></thead>
        <tbody>{copies.map(({q,first},i)=>{
          const direct=(1-q)*eyes[2].traces[bit][samplesPerUI], total=eyes[i].traces[bit][samplesPerUI]
          return <tr key={i}><th>{sweepCases[i].length} mm</th><td>{mV(direct)}</td><td>{mV(first[bit])}</td>
            <td>{mV(total-direct-first[bit])}</td><td><b>{mV(total)}</b></td></tr>
        })}</tbody></table></div></>:<p className="trace-context">全线等宽，两个界面的反射系数为零，只有直达副本。</p>}
    <div className="port-note"><b>{rate} Gb/s 的眼高差由哪一侧决定？</b>
      <p>用 100 mm 减去 200 mm，各自最低“1”的电压差为 {signed(highDelta)} mV，最高“0”的电压差为 {signed(lowDelta)} mV。前者减去后者，中心眼高相差 {mV(Math.abs(eyes[0].opening-eyes[1].opening))} mV。每条线的两个极值分别从全部 128 位中选取。</p>
      {hasEcho&&<p>比较两条线各自{railLabels[rail]}的轨迹：{limitingBits.map((b,i)=>
        `${sweepCases[i].length} mm 的 #${b}（前一位 ${patternBit(b-1)}）直达分量为 ${mV((1-copies[i].q)*eyes[2].traces[b][samplesPerUI])} mV`).join('，')}。回波延迟改变了哪些历史位叠到中心，决定极值的码型也可能随速率改变。</p>}
    </div>
  </section>
}
