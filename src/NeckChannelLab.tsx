import { useMemo, useState } from 'react'
import { amplitude, channelDefaults, eyeFromResponse } from './channel'
import { Axes, EyePlot, db, dbText, fx, fy } from './ChannelPlots'
import { defaultStackup } from './microstrip'
import { neckDefaults } from './neck'
import { neckChannel } from './neckChannel'
import './channel.css'

const uniform = neckChannel({...neckDefaults, width:defaultStackup.width})
const band = 8 // GHz
const floors = {s11:-60, s21:-3}
const ordinate = (level:number, floor:number) => fy(1-Math.max(0, Math.min(1, level/floor)))

function Spectrum({model}:{model:ReturnType<typeof neckChannel>}) {
  const peak = model.firstPeakGHz
  const paths = useMemo(()=>{
    const frequencies = new Set(Array.from({length:801},(_,i)=>i/100))
    // Include exact quarter- and half-wave points between display samples.
    if (peak!==null) for(let i=1;i*peak<=band;i++) frequencies.add(i*peak)
    const traces={s11:'',s21:''}
    for(const f of [...frequencies].sort((a,b)=>a-b)) {
      const s=model.at(f)
      for(const key of ['s11','s21'] as const) {
        const y=ordinate(db(amplitude(s[key])),floors[key])
        traces[key]+=(f===0?'M':'L')+fx(f/band).toFixed(2)+' '+y.toFixed(2)
      }
    }
    return traces
  },[model,peak])
  return <section className="panel"><div className="panel-head"><h2>两个界面的频率响应</h2><small>0 – 8 GHz</small></div>
    <div className="neck-pair">{(['s11','s21'] as const).map(key=>{
      const label=key==='s11'?'S11 · 输入反射':'S21 · 正向传输'
      const floor=floors[key]
      return <figure key={key}><figcaption>{label}<small>dB</small></figcaption>
        <svg viewBox="0 0 720 205" role="img" aria-label={label+'幅度随频率变化'}>
          <Axes xs={['0','2','4','6','8']} ys={[floor,floor/2,0].map(String)} unit="GHz"/>
          <path className={key} d={paths[key]}/>
          {peak!==null && peak<=band && <circle cx={fx(peak/band)} cy={ordinate(db(amplitude(model.at(peak)[key])),floor)} r="4.5" fill="white"/>}
        </svg>
        <div className="chart-foot">{peak===null?'等宽对照 · '+(key==='s11'?'无反射':'0 dB 传输'):
          (key==='s11'?'首个反射峰':'首个传输谷')+'　'+peak.toFixed(3)+' GHz · '+dbText(db(amplitude(model.at(peak)[key])))+(peak>band?'（图外）':'')}</div>
      </figure>
    })}</div>
  </section>
}

export function NeckChannelLab({settings,change}:{settings:typeof neckDefaults;change:(s:typeof neckDefaults)=>void}) {
  const [rate,setRate]=useState(channelDefaults.rate)
  const model=useMemo(()=>neckChannel(settings),[settings])
  const eye=useMemo(()=>eyeFromResponse(model,rate,.5),[model,rate])
  const reference=useMemo(()=>eyeFromResponse(uniform,rate,.5),[rate])
  const eyes=[eye,reference]
  const bottom=Math.min(-.05,...eyes.flatMap(e=>e.traces.map(t=>Math.min(...t))))
  const top=Math.max(.55,...eyes.flatMap(e=>e.traces.map(t=>Math.max(...t))))
  const end=1000-settings.start-settings.length
  return <div className="bench channel neck-channel"><div className="left">
    <Spectrum model={model}/>
    <section className="panel"><div className="panel-head"><h2>接收端眼图对照</h2><small>{rate} Gb/s · 共用电压刻度</small></div>
      <div className="neck-pair">{eyes.map((e,i)=><figure key={i}><figcaption>{i?'均匀走线':'局部颈缩'}<small>V</small></figcaption>
        <EyePlot eye={e} bottom={bottom} top={top} label={(i?'均匀走线':'局部颈缩')+'接收眼图'}/>
        <div className="chart-foot">中心眼高 <b>{(e.opening*1000).toFixed(1)} mV</b></div></figure>)}</div>
      <div className="chart-foot">中心采样 0.5 UI <span>1 UI = {(1000/rate).toFixed(1)} ps</span><span>相同码型、发送器与端接</span></div>
    </section>
    </div><aside className="panel"><div className="panel-head"><h2>走线与激励</h2><small>总长 1000 mm</small></div>
      <div className="geometry-source"><small>TDR 走线 · 起点 {settings.start} mm</small>
        <div className="neck-strip" aria-hidden="true"><i style={{flex:settings.start}}/><i style={{flex:settings.length,height:18*settings.width/defaultStackup.width}}/><i style={{flex:end}}/></div>
        <span>正常段 {settings.start} mm ／ 颈缩 {settings.length} mm ／ 正常段 {end} mm</span>
        <span>正常线 {defaultStackup.width.toFixed(2)} mm · {model.normal.z0.toFixed(2)} Ω<br/>颈缩线 {settings.width.toFixed(2)} mm · {model.local.z0.toFixed(2)} Ω</span>
        <a href="#neck" onClick={()=>window.scrollTo(0,0)}>在 TDR 调整位置与线宽 →</a>
      </div>
      <div className="pcb-controls"><label className="control"><span>颈缩长度</span><output>{settings.length} mm</output>
        <input aria-label="颈缩长度" type="range" min="5" max="240" step="1" value={settings.length} onChange={e=>change({...settings,length:+e.target.value})}/></label>
        <label className="control"><span>NRZ 数据速率</span><output>{rate} Gb/s</output>
          <input aria-label="NRZ 数据速率" type="range" min=".5" max="16" step=".5" value={rate} onChange={e=>setRate(+e.target.value)}/></label></div>
      <div className="port-note"><b>为什么峰谷会移动？</b><p>颈缩段长达四分之一波长时，两个界面的回波同相叠加，S11 出现首个峰，S21 同时出现谷。长度加倍，这组峰谷的频率减半。</p>
        <p>颈缩内部的往返回波也会叠到后续比特上。用右侧的均匀线眼图作基准，观察相同速率下的中心眼高。</p></div>
    </aside>
    <details className="limits"><summary>模型、端口与对照条件</summary><p>沿用 TDR 的基板（h = 0.20 mm，εr = 4.2）、各段宽度与传播速度。两端都匹配正常线。三段均无损，计算包含颈缩内的多次反射；均匀对照采用相同总长的正常线。忽略宽度突变处的寄生电容、电感、辐射和频散。</p>
      <p>S11 显示下限为 −60 dB。首峰频率为 v颈缩 / (4ℓ)，其两倍处回波抵消。平移颈缩只改变输入反射的相位。两幅眼图分别用各自的复数 S21 和单程延迟折叠，使用相同 1 V 开路摆幅、40 ps 上升时间的一阶发送器及 128 位周期 NRZ 码型。眼高只反映该码型在中心采样时刻的电压余量。</p></details>
  </div>
}
