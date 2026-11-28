import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { initial, simulate, type Line } from './physics'
import { NeckChannelLab } from './NeckChannelLab'
import { EyeSweepLab } from './EyeSweepLab'
import { neckChannelLink, neckDefaults, readNeckLink } from './neck'
import { NeckLab } from './NeckLab'
import { Scope,fmt } from './Scope'
import './style.css'
import { Knowledge } from './Knowledge'
import { lessons, type Trial } from './lessons'
import { PdnLab } from './PdnLab'
import { pdnDefaults } from './pdn'
import { ChannelLab } from './ChannelLab'
import { channelDefaults } from './channel'
import { Pcb } from './Pcb'
import { defaultStackup } from './microstrip'

function Topology({p}:{p:Line}) {
 return <section className="panel topology"><div className="diagram-head"><span>实验拓扑</span><small>TRANSMISSION LINE</small></div><svg viewBox="0 0 800 105" role="img" aria-label="阶跃电压源通过源阻抗和均匀传输线驱动终端负载">
 <defs><pattern id="hatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(37)"><line y2="7" stroke="#57724a" strokeWidth="1.5"/></pattern></defs>
 <g stroke="#899a86" strokeWidth="1.7" fill="none"><path d="M85 54H132l5 -7 8 14 8 -14 8 14 8 -14 7 7h75 M552 54h131v6 M683 83v7H65V73"/><circle cx="65" cy="54" r="19"/><path d="M52 60h10V49h15" stroke="#b1f66e"/>{p.rl===Infinity?<g><circle cx="683" cy="61" r="2"/><circle cx="683" cy="82" r="2"/></g>:p.rl===0?<path d="M683 60v24"/>:<rect x="678" y="60" width="10" height="23"/>}
 <path d="M244 43l23-9h288l-18 9z" fill="#374d32"/><path d="M244 43h293v23H244z" fill="url(#hatch)"/><path d="M537 43l18-9v24l-18 8z" fill="#243523"/><path d="M260 54h262" stroke="#b1f66e" strokeDasharray="6 4"/></g>
 <g fill="#c9d1c8" textAnchor="middle"><text x="67" y="21">阶跃源 {p.volts} V</text><text x="160" y="34">Rs {Number(p.rs.toFixed(2))} Ω</text><text x="396" y="22">Z₀ {Number(p.z0.toFixed(2))} Ω · {p.length} m</text><text x="677" y="32">RL {Number.isFinite(p.rl)?Number(p.rl.toFixed(2)):'∞'} Ω</text></g></svg></section>
}
function currentLab() {
 const hash = window.location.hash.slice(1).split('?')[0]
 return hash === 'pcb' || hash === 'guide' || hash === 'neck-case' || hash === 'blind-tdr' || hash === 'noisy-tdr' || hash === 'threshold-tdr' || hash === 'threshold-scan' || hash === 'threshold-validation' || hash === 'trigger-replay' || hash === 'channel' || hash === 'pdn' || hash === 'neck' || hash === 'neck-channel' || hash === 'neck-sweep' ? hash : 'tdr'
}
function App(){
 const [p,setP]=useState<Line>(initial), [lab,setLab]=useState(currentLab)
 const [neckSettings,setNeckSettings]=useState(()=>readNeckLink(window.location.hash)??neckDefaults)
 const [channelSettings,setChannelSettings]=useState(channelDefaults)
 const [pdnSettings,setPdnSettings]=useState(pdnDefaults)
 const [topic,setTopic]=useState(0)
 const [trial,setTrial]=useState<Trial|null>(null)
 function launch(selected:Trial) {
   const setup=selected.setup
   switch(setup.lab) {
     case 'tdr': setP(setup.line); break
     case 'pcb': setStack(setup.stack); setP(setup.line); break
     case 'channel': setStack(setup.stack); setChannelSettings(setup.settings); break
     case 'pdn': setPdnSettings(setup.settings); break
   }
   setTrial(selected)
   window.location.hash=setup.lab
   window.scrollTo(0,0)
 }
 const [stack,setStack]=useState(defaultStackup)
 useEffect(()=>{
  const navigate=()=>{
    const settings=readNeckLink(window.location.hash)
    if(settings) setNeckSettings(settings)
    setLab(currentLab())
  }
  window.addEventListener('hashchange',navigate)
  return ()=>window.removeEventListener('hashchange',navigate)
 },[])
 const lesson=lab==='guide'||lab==='neck-case'||lab==='blind-tdr'||lab==='noisy-tdr'||lab==='threshold-tdr'||lab==='threshold-scan'||lab==='threshold-validation'||lab==='trigger-replay', pcb=lab==='pcb', channel=lab==='channel', pdn=lab==='pdn', neck=lab==='neck', neckChannel=lab==='neck-channel', sweep=lab==='neck-sweep'
 const flipPreset=sweep && new URLSearchParams(window.location.hash.split('?')[1]).get('trial')==='flip'
 const presets=[['失配负载',15,100],['完全匹配',p.z0,p.z0],['开路',p.z0,Infinity],['短路',p.z0,0]] as const
 const m=simulate(p)
 function control(key:keyof Line,label:string,unit:string,min:number,max:number,step:number){
  return <label className="control" key={key}><span>{label}</span><output>{Number(p[key].toFixed(key==='er'?3:2))} <small>{unit}</small></output><input aria-label={label} type="range" min={min} max={max} step={step} value={p[key]} onChange={e=>setP({...p,[key]:+e.target.value})}/></label>
 }
 return <><header><div className="nav-inner"><div className="brand"><svg viewBox="0 0 36 36" aria-hidden="true"><rect width="36" height="36" rx="9" fill="#b1f66e"/><path d="M5 22h6l4-13 5 19 4-14 2 6h5" stroke="#182411" strokeWidth="2.6" fill="none" strokeLinejoin="round"/></svg>SignalForge</div><nav>{[['tdr','传输线 TDR'],['pcb','PCB 阻抗'],['channel','S 参数与眼图'],['pdn','PDN 电源'],['guide','知识中心']].map(([id,label])=><button key={id} aria-pressed={lab===id||(lesson&&id==='guide')||(neck&&id==='tdr')||((neckChannel||sweep)&&id==='channel')} onClick={()=>{setTrial(null);window.location.hash=id}}>{label}</button>)}</nav><span className="local">● <em>本地计算</em></span></div></header>
 <main><div className="eyebrow"><i/> {lesson?'ENGINEERING KNOWLEDGE':pdn?'POWER INTEGRITY LAB':'SIGNAL INTEGRITY LAB'}</div><div className="hero"><div><h1>{sweep?'数据速率与中心眼高':neckChannel?'局部颈缩的 S 参数与眼图':neck?'局部颈缩 TDR 实验台':pdn?'PDN 电源完整性实验台':channel?'S 参数与眼图实验台':pcb?'PCB 微带线阻抗实验台':lesson?'工程知识中心':'传输线与 TDR 实验台'}</h1><p>{sweep?'点选扫描曲线，对照两种颈缩长度与均匀线在同一速率下的眼图。':neckChannel?'改变颈缩长度，跟踪两个界面的干涉频率，比较同一串数据经过两条走线后的眼高。':neck?'移动局部高阻抗段，用两个界面的反射前沿定位缺陷。':pdn?'调整去耦支路，观察负载端阻抗与反谐振峰。':channel?'改变通道和端接，比较频域传输与接收端的采样余量。':pcb?'调整截面尺寸和基材，预测这条走线接入现有负载后的回波。':lab==='trigger-replay'?'放大异常采样，逐点检查两种规则的连续计数。':lab==='threshold-validation'?'锁定两组参数，在新一批噪声波形上检验误触发、漏检和确认延迟。':lab==='threshold-scan'?'扫描阈值和连续点数，在可行组合中比较确认速度。':lab==='threshold-tdr'?'用同一批带噪波形比较提前误触发与确认延迟。':lab==='noisy-tdr'?'用重复测量判断噪声对起点与长度估算的影响。':lab==='blind-tdr'?'在同一段未知走线上复测，比较上升时间对定位的影响。':lab==='neck-case'?'先作预测，再用波形、比特时序和采样精度核对工程判断。':lesson?'从工程问题出发，比较两组只改变一个条件的实验。':'改变端接与传输条件，观察阶跃信号如何传播、反射与叠加。'}</p></div>{!lesson&&<span className="modeltag">◇ &nbsp; {(neckChannel||sweep)?'无损三段传输线模型':pdn?'集中参数 RLC 模型':channel?'有损双端口模型':pcb?'准静态微带线模型':'无损传输线模型'}</span>}</div>
 {(lab==='tdr'||neck)&&<div className="neck-tabs"><a href="#tdr" aria-current={neck?undefined:'page'}>均匀传输线</a><a href="#neck" aria-current={neck?'page':undefined}>局部颈缩与缺陷定位</a></div>}
 {(channel||neckChannel||sweep)&&<div className="neck-tabs"><a href="#channel" aria-current={channel?'page':undefined}>均匀通道</a><a href={neckChannelLink(neckSettings)} aria-current={neckChannel?'page':undefined}>局部颈缩对照</a><a href={neckChannelLink(neckSettings,'neck-sweep')} aria-current={sweep?'page':undefined}>速率扫描与眼高</a></div>}
 {trial&&(trial.setup.lab===lab||(trial.setup.lab==='pcb'&&lab==='tdr'))&&<section className="lesson-prompt"><strong>验证实验 · {trial.label}</strong><p>{lessons[topic].measure} 载入参数的预期读数为 {trial.reading}。</p><button onClick={()=>{window.location.hash='guide';window.scrollTo(0,0)}}>回到问题，比较另一组</button></section>}
 {sweep?<EyeSweepLab key={String(flipPreset)} settings={neckSettings} flipPreset={flipPreset}/>:neckChannel?<NeckChannelLab settings={neckSettings} change={setNeckSettings}/>:neck?<NeckLab settings={neckSettings} change={setNeckSettings}/>:pdn?<PdnLab initialCursorHz={trial?.setup.lab==='pdn'?trial.setup.cursorHz:undefined} s={pdnSettings} change={setPdnSettings}/>:channel?<ChannelLab stack={stack} settings={channelSettings} change={setChannelSettings}/>:pcb?<Pcb stack={stack} change={setStack} line={p} apply={result=>{
   setP(previous=>({...previous,...result}))
   window.location.hash='tdr'
  }}/>:lesson?<Knowledge index={topic} page={lab} select={i=>{setTopic(i);setTrial(null)}} launch={launch}/>:
 <div className="bench"><div className="left"><Topology p={p}/><Scope m={m} rise={p.rise}/><div className="meters">{[['单程延迟',fmt(m.delay),'ns'],['首次回波',fmt(2*m.delay),'ns'],['负载反射系数',fmt(m.gl,3),'ΓL'],['发射幅度',fmt(m.launch,3),'V']].map(([s,v,u])=><div key={s}><small>{s}</small><strong>{v} <em>{u}</em></strong></div>)}</div>
 <section className="note"><h2>⌁ &nbsp; 波形解读</h2><p>入射波在 {fmt(m.delay)} ns 到达负载。{m.gl===0?'端接匹配，负载吸收入射波。':`负载产生${m.gl>0?'同':'反'}极性反射（${fmt(m.gl*m.launch,3)} V），在 ${fmt(2*m.delay)} ns 返回源端，使源端电压改变 ${fmt(m.launch*m.gl*(1+m.gs),3)} V。`}</p></section></div>
 <aside className="panel"><div className="panel-head"><h2><i>☷</i> 实验参数</h2><button className="reset" onClick={()=>setP({...initial})}>↺ 重置</button></div><div className="settings"><h3>端接预设</h3><div className="presets">{presets.map(([name,rs,rl])=><button key={name} aria-pressed={p.rs===rs&&p.rl===rl} onClick={()=>setP({...p,rs,rl})}>{name}</button>)}</div>
 <h3>传输线</h3>{control('z0','特性阻抗 Z₀','Ω',1,300,0.01)}{control('length','线路长度','m',.1,3,.05)}{control('er','有效介电常数','',1,10,.001)}
 <h3>激励与负载</h3>{control('rs','源阻抗 Rs','Ω',0,300,.01)}{Number.isFinite(p.rl)?control('rl','负载阻抗 RL','Ω',0,300,.01):<div className="open">负载阻抗 RL <button onClick={()=>setP({...p,rl:100})}>∞ Ω · 切换为电阻</button></div>}
 {control('volts','阶跃幅度','V',.1,3.3,.1)}{control('rise','上升时间（0–100%）','ns',0,5,.1)}</div></aside></div>}
 {!sweep&&!neckChannel&&!neck&&!lesson&&!pcb&&!channel&&!pdn&&<details className="limits"><summary>模型假设与计算边界</summary><p>采用均匀、无损、无色散的单段传输线，固定有效介电常数，纯电阻源与负载。激励为线性斜坡，0 ns 表示理想阶跃。显示 10 个单程传播时间内的反射叠加，纵轴为端口总电压。模型忽略连接器、导体损耗、介质损耗和探头带宽，适合研究反射机理；实际布板仍需场求解或测量验证。</p></details>}</main><footer>SignalForge <span>SI / PI VIRTUAL LABORATORY</span></footer></>
}
createRoot(document.getElementById('root')!).render(<App/>)

