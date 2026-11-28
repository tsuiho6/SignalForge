import { windowNs, type neckResponse } from './neck'

type Cursor = 'A' | 'B'
type ScopeProps = {
  m:ReturnType<typeof neckResponse>; a:number; b:number
  setA:(t:number)=>void; setB:(t:number)=>void
  cursor:Cursor; select:(id:Cursor)=>void; endNs?:number
  samples?:readonly number[]
}
export function NeckScope({m,a,b,setA,setB,cursor,select,endNs=windowNs,samples}:ScopeProps) {
  const x=(t:number)=>55+t/endNs*710
  const low=samples?Math.min(-50,Math.floor(Math.min(...samples)*1000/50)*50):0
  const high=samples?Math.max(150,Math.ceil(Math.max(...samples)*1000/50)*50):200
  const y=(mv:number)=>213-(mv-low)*168/(high-low)
  const levels=Array.from({length:(high-low)/50+1},(_,i)=>low+i*50)
  const move=(t:number)=>(cursor==='A'?setA:setB)(Math.max(0,Math.min(endNs,Math.round(t*100)/100)))
  const times=[...m.knots.filter(t=>t<endNs),endNs]
  const points=samples?samples.map((v,i)=>x(endNs*i/(samples.length-1))+','+y(v*1000)):
    times.map(t=>x(t)+','+y(m.reflected(t)*1000))
  const tickStep=Math.ceil(endNs/8)
  const ticks=Array.from({length:1+Math.floor(endNs/tickStep)},(_,i)=>i*tickStep)
  return <section className="panel"><div className="panel-head"><h2>源端反射电压</h2><small>发射前沿起点 t = 0</small></div>
      <svg className="neck-wave" viewBox="0 0 800 260" role="img" aria-label="扣除无缺陷参考线后的源端反射波形与两个时间游标"
        onPointerDown={e=>{const box=e.currentTarget.getBoundingClientRect();move(((e.clientX-box.left)/box.width*800-55)/710*endNs)}}>
        <text x="8" y="18">mV</text><text x="786" y="250" textAnchor="end">ns</text>
        {levels.map(v=><g key={v}><path className="grid" d={`M55 ${y(v)}H765`}/><text x="46" y={y(v)+4} textAnchor="end">{v}</text></g>)}
        {ticks.map(t=><g key={t}><path className="grid" d={`M${x(t)} 34V225`}/><text x={x(t)} y="245" textAnchor="middle">{t}</text></g>)}
        <polyline points={points.join(' ')} fill="none" stroke="#b1f66e" strokeWidth="2.6"/>
        {([[a,'A','#b4cbff'],[b,'B','#f5b16b']] as const).map(([t,id,color])=>{return <g key={id}><path d={`M${x(t)} 32V225`} stroke={color} strokeDasharray="4 4"/><text x={x(t)} y="25" textAnchor="middle" style={{fill:color}}>{id}</text></g>})}
      </svg>
      <div className="neck-cursors"><div className="switch">{(['A','B'] as const).map(id=><button key={id} aria-pressed={cursor===id} onClick={()=>select(id)}>放置 {id}</button>)}</div>
        <span>点击曲线定位，或用滑块、方向键微调。</span></div>
      <div className="neck-cursors">{(['A','B'] as const).map(id=><label key={id}>{id} <output>{(id==='A'?a:b).toFixed(2)} ns</output>
        <input aria-label={'时间游标 '+id} type="range" min={0} max={endNs} step={.01} value={id==='A'?a:b} onChange={e=>(id==='A'?setA:setB)(+e.target.value)}/></label>)}</div></section>
}
