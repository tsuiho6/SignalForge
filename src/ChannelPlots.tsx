import type { eyeFromResponse } from './channel'

const chart = { left: 50, right: 680, top: 18, bottom: 158 }
export const db = (magnitude:number) => 20 * Math.log10(magnitude)
export const dbText = (n:number) => Number.isFinite(n) ? n.toFixed(1)+' dB' : '−∞ dB'
export const fx = (fraction:number) => chart.left + fraction*(chart.right-chart.left)
export const fy = (fraction:number) => chart.bottom - fraction*(chart.bottom-chart.top)

export function Axes({xs,ys,unit}:{xs:string[];ys:string[];unit:string}) {
  return <g className="chart-axes">{ys.map((v,i)=>{
    const y=fy(i/(ys.length-1))
    return <g key={i}><path d={`M50 ${y}H680`}/><text x="42" y={y+4} textAnchor="end">{v}</text></g>
  })}{xs.map((v,i)=>{
    const x=fx(i/(xs.length-1))
    return <g key={i}><path d={`M${x} 18V158`}/><text x={x} y="181" textAnchor="middle">{v}</text></g>
  })}<text x="707" y="199" textAnchor="end">{unit}</text></g>
}

export type EyeRail='minOne'|'maxZero'
export const railLabels={minOne:'最低的 1',maxZero:'最高的 0'} as const
export function EyePlot({eye,bottom,top,label,onPick,selected}:{
  eye:ReturnType<typeof eyeFromResponse>; bottom:number; top:number; label:string
  onPick?:(rail:EyeRail)=>void; selected?:EyeRail
}) {
  const voltsY=(v:number)=>fy((v-bottom)/(top-bottom))
  return <svg viewBox="0 0 720 205" role="img" aria-label={label}>
        <Axes xs={['−0.5','0','0.5','1','1.5']} ys={[bottom,(bottom+top)/2,top].map(v=>v.toFixed(2))} unit="UI"/>
        {eye.traces.map((t,i)=><polyline key={i} className="eye-trace" points={t.map((v,j)=>fx(j/(t.length-1)).toFixed(2)+','+voltsY(v).toFixed(2)).join(' ')}/>)}
        <path className="nyquist-line" d="M365 18v140"/>
        {eye.opening>0&&<path className="eye-height" d={`M359 ${voltsY(eye.minOne)}h12m-6 0V${voltsY(eye.maxZero)}m-6 0h12`}/>}
        {onPick&&(['minOne','maxZero'] as const).map(rail=>{
          const trace=eye.traces[rail==='minOne'?eye.minOneTrace:eye.maxZeroTrace]
          const d=trace.map((v,j)=>(j?'L':'M')+fx(j/(trace.length-1)).toFixed(2)+' '+voltsY(v).toFixed(2)).join('')
          return <g key={rail} className="rail-hit" onClick={()=>onPick(rail)}>
            <title>{label} · {railLabels[rail]}</title>
            <path d={d} fill="none" stroke="transparent" strokeWidth="14"/>
            <path d={d} fill="none" stroke="currentColor" strokeWidth={selected===rail?3:1} opacity={selected===rail?1:.5}/>
            <circle cx={fx(.5)} cy={voltsY(eye[rail])} r={selected===rail?5.5:4} fill={selected===rail?'white':'#111713'} stroke="currentColor" strokeWidth="2"/>
          </g>
        })}
      </svg>
}
