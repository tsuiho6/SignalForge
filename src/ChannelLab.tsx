import { useMemo } from 'react'
import { amplitude, channelDefaults, channelResponse, eyeDiagram } from './channel'
import { microstrip, type Stackup } from './microstrip'
import './channel.css'

export type ChannelSettings = typeof channelDefaults
const chart = { left: 50, right: 680, top: 18, bottom: 158 }
const db = (magnitude:number) => 20 * Math.log10(magnitude)
const dbText = (n:number) => Number.isFinite(n) ? n.toFixed(1)+' dB' : '−∞ dB'
const fx = (fraction:number) => chart.left + fraction*(chart.right-chart.left)
const fy = (fraction:number) => chart.bottom - fraction*(chart.bottom-chart.top)

function Axes({xs,ys,unit}:{xs:string[];ys:string[];unit:string}) {
  return <g className="chart-axes">{ys.map((v,i)=>{
    const y=fy(i/(ys.length-1))
    return <g key={i}><path d={`M50 ${y}H680`}/><text x="42" y={y+4} textAnchor="end">{v}</text></g>
  })}{xs.map((v,i)=>{
    const x=fx(i/(xs.length-1))
    return <g key={i}><path d={`M${x} 18V158`}/><text x={x} y="181" textAnchor="middle">{v}</text></g>
  })}<text x="707" y="199" textAnchor="end">{unit}</text></g>
}

export function ChannelLab({stack,settings,change}:{
  stack: Stackup; settings: ChannelSettings; change: (s:ChannelSettings)=>void
}) {
  const {width,height,dk}=stack
  const {rate,length,loss,load}=settings
  const c=useMemo(()=>({...microstrip({width,height,dk}),length,loss,load}),[width,height,dk,length,loss,load])
  const model=useMemo(()=>channelResponse(c),[c])
  const curves=useMemo(()=>{
    const paths={s11:'',s21:''}
    const steps=Math.max(640, Math.ceil(16*model.delay*16))
    for(let i=0;i<=steps;i++){
      const response=model.at(i/steps*8)
      for(const key of ['s11','s21'] as const){
        const level=Math.max(-60,Math.min(0,db(amplitude(response[key]))))
        paths[key]+=(i?'L':'M')+fx(i/steps).toFixed(2)+' '+fy((level+60)/60).toFixed(2)
      }
    }
    return paths
  },[model])
  const eye=useMemo(()=>eyeDiagram(c,rate),[c,rate])
  const nyquist=model.at(rate/2)
  const bottom=Math.min(-.1,Math.floor(Math.min(...eye.traces.map(t=>Math.min(...t)))*10)/10)
  const top=Math.max(.8,Math.ceil(Math.max(...eye.traces.map(t=>Math.max(...t)))*10)/10)
  const voltsY=(v:number)=>fy((v-bottom)/(top-bottom))
  const controls=[
    ['length','线长','m',.05,1,.01],['loss','单程损耗 @ 1 GHz','dB/m',0,16,.25],
    ['load','接收端接 R₂','Ω',20,150,1],['rate','NRZ 数据速率','Gb/s',.5,16,.5]
  ] as const
  return <div className="bench channel"><div className="left">
    <section className="panel"><div className="panel-head"><h2>频率响应</h2><small>0 — 8 GHz</small></div>
      <div className="trace-key"><span>S11 · 输入反射</span><span>S21 · 正向传输</span><em>功率波幅度 / dB</em></div>
      <svg viewBox="0 0 720 205" role="img" aria-label="双端口 S11 与 S21 幅度频响"><Axes xs={['0','2','4','6','8']} ys={['−60','−45','−30','−15','0']} unit="GHz"/>
        <path className="nyquist-line" d={`M${fx(rate/16)} 18V158`}/>
        <path className="s11" d={curves.s11}/><path className="s21" d={curves.s21}/>
      </svg>
      <div className="chart-foot"><b>奈奎斯特频率 {(rate/2).toFixed(2)} GHz</b><span>S11 {dbText(db(amplitude(nyquist.s11)))}</span><span>S21 {dbText(db(amplitude(nyquist.s21)))}</span></div></section>
    <section className="panel"><div className="panel-head"><h2>接收端眼图</h2><small>NRZ · 2 UI</small></div>
      <svg viewBox="0 0 720 205" role="img" aria-label="同一通道的接收电压，128 个双比特窗口叠加">
        <Axes xs={['−0.5','0','0.5','1','1.5']} ys={[bottom,(bottom+top)/2,top].map(v=>v.toFixed(2))} unit="UI"/>
        {eye.traces.map((t,i)=><polyline key={i} className="eye-trace" points={t.map((v,j)=>fx(j/(t.length-1)).toFixed(2)+','+voltsY(v).toFixed(2)).join(' ')}/>)}
        <path className="nyquist-line" d="M365 18v140"/>
        {eye.opening>0&&<path className="eye-height" d={`M359 ${voltsY(eye.minOne)}h12m-6 0V${voltsY(eye.maxZero)}m-6 0h12`}/>}
      </svg>
      <div className="chart-foot"><b>中心眼高 {(eye.opening*1000).toFixed(0)} mV</b><span>1 UI = {(1000/rate).toFixed(1)} ps</span><span>纵轴 · 接收电压 / V</span></div></section>
    </div><aside className="panel"><div className="panel-head"><h2>通道参数</h2><button className="reset" onClick={()=>change(channelDefaults)}>↺ 重置</button></div>
    <div className="geometry-source"><small>当前 PCB 微带线</small><strong>{c.z0.toFixed(2)} Ω</strong><span>εeff {c.er.toFixed(3)} · W/h {width.toFixed(2)}/{height.toFixed(2)} mm</span><a href="#pcb">调整 PCB 截面</a></div>
    <div className="pcb-controls">{controls.map(([key,label,unit,min,max,step])=><label className="control" key={key}><span>{label}</span><output>{settings[key]} {unit}</output><input aria-label={label} type="range" min={min} max={max} step={step} value={settings[key]} onChange={e=>change({...settings,[key]:+e.target.value})}/></label>)}</div>
    <div className="port-note"><b>端口与端接</b><p>源端为 50 Ω。接收电阻同时作为端口 2 的参考阻抗。调节 R₂ 会改变 S 参数的归一化条件，也会改变眼图的实际负载。</p></div></aside>
    <details className="limits"><summary>模型、眼高与读图方法</summary><p>均匀单段线沿用 PCB 的准静态 Z₀ 和 εeff。传播损耗随 √f 和线长增加，并包含对应的相位滞后。频响曲线显示下限为 −60 dB，虚线标出数据速率的一半。</p><p>眼图用 1 V 开路摆幅、40 ps 上升时间的一阶发送器驱动相同的双端口模型。128 位周期码型（PRBS7 后补 0），每 UI 取 32 点。折叠时扣除标称飞行时间。中心眼高取 0.5 UI 处最低高电平减最高低电平，重叠显示为 0。结果仅代表这组码型与采样相位，忽略随机噪声、时钟抖动、均衡与接收机时钟恢复。</p></details>
  </div>
}

