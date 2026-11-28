import { useState } from 'react'
import { defaultStackup, microstrip } from './microstrip'
import { locateNeck, neckChannelLink, neckControls, neckDefaults, neckResponse, windowNs } from './neck'
import './neck.css'

const normal=microstrip(defaultStackup)
const x=(t:number)=>55+t/windowNs*710
const y=(mv:number)=>213-mv*.84
const roundTime=(t:number)=>Math.max(0,Math.min(windowNs,Math.round(t*100)/100))

export function NeckLab({settings,change}:{settings:typeof neckDefaults; change:(s:typeof neckDefaults)=>void}) {
  const [unknown,setUnknown]=useState<typeof neckDefaults|null>(null),[checked,check]=useState(false)
  const blind=unknown!==null, s=unknown??settings
  const [a,setA]=useState(3),[b,setB]=useState(5),[cursor,select]=useState<'A'|'B'>('A')
  const narrow=microstrip({...defaultStackup,width:s.width})
  const m=neckResponse(normal,narrow,s.start,s.length,s.rise)
  const guess=b>a && m.gamma!==0?locateNeck(a,b,m.v0,m.v1):null
  const visible=!blind||checked
  const move=(t:number)=>{(cursor==='A'?setA:setB)(roundTime(t))}
  function mystery() {
    setUnknown({...neckDefaults,start:100+Math.floor(Math.random()*56)*10,length:70+Math.floor(Math.random()*13)*10})
    check(false);setA(1);setB(2);select('A')
  }
  function reset() {change(neckDefaults);setUnknown(null);check(false);setA(3);setB(5);select('A')}
  return <div className="bench neck"><div className="left">
    {!blind&&<section className="panel"><div className="panel-head"><h2>走线俯视图</h2><small>总长 1000 mm</small></div>
      <svg className="neck-board" viewBox="0 0 800 110" role="img" aria-label={`正常线、局部颈缩、正常线；颈缩起点 ${s.start} mm，长度 ${s.length} mm`}>
        <defs><pattern id="board-dots" width="12" height="12" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1" fill="#354237"/></pattern></defs>
        <rect width="800" height="110" fill="url(#board-dots)"/>
        <g transform="translate(48 50)"><rect x="0" y="-13" width={s.start*.7} height="26" fill="#db9c61"/>
          <rect x={s.start*.7} y={-13*s.width/.4} width={s.length*.7} height={26*s.width/.4} fill="#f8ca93"/>
          <rect x={(s.start+s.length)*.7} y="-13" width={(1000-s.start-s.length)*.7} height="26" fill="#db9c61"/>
          <path d={`M${s.start*.7} -26v55h${s.length*.7}v-55`} fill="none" stroke="#b1f66e" strokeDasharray="3 3"/>
        </g><text x="48" y="94">源端 · 0 mm</text><text x="748" y="94" textAnchor="end">匹配负载 · 1000 mm</text>
      </svg></section>}
    <section className="panel"><div className="panel-head"><h2>源端反射电压</h2><small>发射前沿起点 t = 0</small></div>
      <svg className="neck-wave" viewBox="0 0 800 260" role="img" aria-label="扣除无缺陷参考线后的源端反射波形与两个时间游标"
        onPointerDown={e=>{const box=e.currentTarget.getBoundingClientRect();move(((e.clientX-box.left)/box.width*800-55)/710*windowNs)}}>
        <text x="8" y="18">mV</text><text x="786" y="250" textAnchor="end">ns</text>
        {[0,50,100,150,200].map(v=><g key={v}><path className="grid" d={`M55 ${y(v)}H765`}/><text x="46" y={y(v)+4} textAnchor="end">{v}</text></g>)}
        {[0,2,4,6,8,10,12,14].map(t=><g key={t}><path className="grid" d={`M${x(t)} 34V225`}/><text x={x(t)} y="245" textAnchor="middle">{t}</text></g>)}
        <polyline points={m.knots.map(t=>x(t)+','+y(m.reflected(t)*1000)).join(' ')} fill="none" stroke="#b1f66e" strokeWidth="2.6"/>
        {([[a,'A','#b4cbff'],[b,'B','#f5b16b']] as const).map(([t,id,color])=>{return <g key={id}><path d={`M${x(t)} 32V225`} stroke={color} strokeDasharray="4 4"/><text x={x(t)} y="25" textAnchor="middle" style={{fill:color}}>{id}</text></g>})}
      </svg>
      <div className="neck-cursors"><div className="switch">{(['A','B'] as const).map(id=><button key={id} aria-pressed={cursor===id} onClick={()=>select(id)}>放置 {id}</button>)}</div>
        <span>点击曲线定位，或用滑块、方向键微调。</span></div>
      <div className="neck-cursors">{(['A','B'] as const).map(id=><label key={id}>{id} <output>{(id==='A'?a:b).toFixed(2)} ns</output>
        <input aria-label={'时间游标 '+id} type="range" min={0} max={windowNs} step={.01} value={id==='A'?a:b} onChange={e=>(id==='A'?setA:setB)(+e.target.value)}/></label>)}</div></section>
    <section className="panel neck-inverse"><h2>从回波反推缺陷</h2><p>把 A 放在正回波开始上升的拐点，B 放在第一次负回波开始改变斜率的拐点。使用前沿起点，勿将峰顶当作到达时刻。</p>
      {guess?<div className="neck-est"><span>估算起点 <b>{guess.start.toFixed(1)} mm</b></span><span>估算长度 <b>{guess.length.toFixed(1)} mm</b></span></div>:<p role="status">{m.gamma===0?'全线等宽，没有可供定位的回波。':'请将 B 放在 A 之后，再估算长度。'}</p>}
      <button className="action" disabled={!guess} onClick={()=>check(true)}>核对位置与长度</button>
      {checked&&guess&&<p role="status">设定起点 {s.start} mm，长度 {s.length} mm。起点误差 {(guess.start-s.start).toFixed(1)} mm，长度误差 {(guess.length-s.length).toFixed(1)} mm（估算 − 设定）。</p>}
    </section></div>
    <aside className="panel"><div className="panel-head"><h2>{blind?'盲测参数':'局部几何与激励'}</h2><button className="reset" onClick={reset}>↺ 重置</button></div>
      <div className="neck-settings">{!blind&&neckControls.map(([key,label,unit,min,max,step])=><label className="control" key={key}><span>{label}</span><output>{s[key]} {unit}</output>
        <input aria-label={label} type="range" min={min} max={max} step={step} value={s[key]} onChange={e=>{change({...s,[key]:+e.target.value});check(false)}}/></label>)}
        <p>两端均匹配正常线 {normal.z0.toFixed(2)} Ω；局部 {narrow.z0.toFixed(2)} Ω。正常段波速 {m.v0.toFixed(1)} mm/ns，局部 {m.v1.toFixed(1)} mm/ns。</p>
        {blind&&<p>几何位置已隐藏。1 V 阶跃，上升时间 {s.rise} ns，图中已扣除匹配线的发射波。</p>}
        <button className="action" onClick={mystery}>{blind?'换一个盲测缺陷':'生成未知缺陷，开始盲测'}</button>
        {visible&&<div><a className="channel-link" href={neckChannelLink(s)} onClick={()=>window.scrollTo(0,0)}>用这段颈缩比较 S 参数与眼图 →</a></div>}
      </div>
      {visible&&<div className="port-note"><b>{m.gamma===0?'等宽对照：没有界面回波':m.plateau?'第一前沿完成后才出现第二回波':'两道回波前沿重叠或刚好相接'}</b>
        <p>理论传播时刻 {m.first.toFixed(2)} / {m.second.toFixed(2)} ns。间隔 {m.spacing.toFixed(2)} ns，上升时间 {s.rise.toFixed(2)} ns。</p>
        <p>出现独立平台需长度大于 v局部 × tr / 2，即约 {(m.v1*s.rise/2).toFixed(1)} mm。这是本模型的前沿分离判据。</p></div>}
    </aside>
    <details className="limits"><summary>计算模型与定位公式</summary><p>正常线宽 0.40 mm，介质厚度 0.20 mm，εr = 4.2。两段截面分别用微带近似计算 Z₀ 与传播速度。激励为线性斜坡，源与负载匹配正常线；图上为源端总电压减去无缺陷匹配线的源端电压。第一个界面产生正反射，第二个界面产生负反射，并计入颈缩内部的多次往返。位置 = v正常 × tA / 2，长度 = v局部 × (tB − tA) / 2。有限上升时间会让拐点更难分辨；真实测量还受到带宽、噪声、损耗和界面寄生效应影响。</p></details>
  </div>
}
