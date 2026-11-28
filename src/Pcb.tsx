import { defaultStackup, microstrip, type Stackup } from './microstrip'
import { reflection, type Line } from './physics'
import './pcb.css'

function CrossSection({ width, height, dk }: Stackup) {
  const ground = 251, scale = 215, center = 322
  const top = ground - height * scale
  const left = center - width * scale / 2, right = center + width * scale / 2
  return <svg className="cross-section" viewBox="0 0 720 320" role="img"
    aria-label={`微带截面，线宽 ${width} mm，介质厚度 ${height} mm，介电常数 ${dk}`}>
    <defs>
      <pattern id="pcb-grid" width="18" height="18" patternUnits="userSpaceOnUse"><path d="M18 0H0V18" fill="none" stroke="#27332c" strokeWidth=".8"/></pattern>
      <pattern id="laminate" width="9" height="9" patternUnits="userSpaceOnUse"><path d="M-2 2l4-4M0 9l9-9M7 11l4-4" stroke="#9cd375" strokeOpacity=".19"/></pattern>
    </defs>
    <rect width="720" height="320" fill="url(#pcb-grid)"/>
    <text x="30" y="32" className="drawing-label">空气 · εr = 1</text>
    <rect x="42" y={top} width="513" height={ground-top} fill="#314933"/>
    <rect x="42" y={top} width="513" height={ground-top} fill="url(#laminate)"/>
    <path d={`M42 ${top}h513`} stroke="#8bb783"/>
    <path d={`M${left} ${top-3}H${right}`} stroke="#efa969" strokeWidth="6"/>
    <path d={`M${left} ${top-11}v-18m0 9H${right}m0 -9v18`} fill="none" stroke="#e9b382"/>
    <text x={center} y={top-36} textAnchor="middle" className="copper-text">W = {width.toFixed(2)} mm</text>
    <path d={`M565 ${top}h17m-9 0V${ground}m-8 0h17`} fill="none" stroke="#b1f66e"/>
    <text x="588" y={(top+ground)/2+5} className="height-text">h = {height.toFixed(2)} mm</text>
    <path d={`M42 ${ground+3}h513`} stroke="#efa969" strokeWidth="6"/>
    <text x="42" y="282" className="drawing-label">连续参考地</text><text x="555" y="282" textAnchor="end" className="drawing-label">基材 εr = {dk.toFixed(1)}</text>
  </svg>
}
type Props = {
  stack: Stackup; change: (stack: Stackup) => void; line: Line
  apply: (result: ReturnType<typeof microstrip>) => void
}
export function Pcb({ stack, change, line, apply }: Props) {
  const result = microstrip(stack)
  const gamma = reflection(line.rl, result.z0)
  const controls = [
    ['width','线宽 W','mm',0.1,1.6,0.01], ['height','介质厚度 h','mm',0.08,0.8,0.01],
    ['dk','基材介电常数 εr','',1,10,0.1]
  ] as const
  return <div className="bench pcb"><div className="left">
    <section className="panel"><div className="panel-head"><h2>微带线截面</h2><small>MICROSTRIP</small></div><CrossSection {...stack}/>
      <div className="section-key"><span><i/> 铜导体</span><span><i/> 基材</span><span>W 与 h 同比例 · 铜厚示意</span></div></section>
    <section className="note"><h2>为什么线宽会改变阻抗？</h2><p>保持基材和厚度不变，加宽走线会增大它与参考地之间的单位长度电容，特性阻抗随之下降。试着把 W 和 h 同时加倍：截面尺寸变了，宽高比不变，模型给出的阻抗也不变。</p></section>
    <details className="limits"><summary>微带线模型与适用范围</summary><p>采用 Hammerstad–Jensen 准静态近似：上方为空气，基材均匀，参考地无限宽，铜厚取零。忽略阻焊、侧向铜、损耗和频率色散。εr 是基材属性；εeff 描述空气与基材共同影响的传播速度。截面展示几何尺寸，导体厚度仅为显示而放大。</p></details>
    </div><aside className="panel"><div className="panel-head"><h2>叠层参数</h2><button className="reset" onClick={()=>change(defaultStackup)}>↺ 重置</button></div>
    <div className="pcb-controls">{controls.map(([key,label,unit,min,max,step])=><label className="control" key={key}><span>{label}</span><output>{stack[key].toFixed(key==='dk'?1:2)} {unit}</output><input type="range" aria-label={label} min={min} max={max} step={step} value={stack[key]} onChange={e=>change({...stack,[key]:+e.target.value})}/></label>)}</div>
    <section className="pcb-result"><span>特性阻抗 Z₀</span><strong>{result.z0.toFixed(2)} <small>Ω</small></strong>
    <dl><div><dt>有效介电常数 εeff</dt><dd>{result.er.toFixed(3)}</dd></div><div><dt>宽高比 W/h</dt><dd>{(stack.width/stack.height).toFixed(2)}</dd></div><div><dt>当前负载 RL</dt><dd>{line.rl===Infinity?'∞':line.rl} Ω</dd></div><div><dt>预计负载反射系数 ΓL</dt><dd>{gamma.toFixed(3)}</dd></div></dl>
    <button className="apply-line" onClick={()=>apply(result)}>带入 TDR 观察反射</button><p>更新 Z₀ 和 εeff，沿用当前 TDR 的端接、线长与激励。</p><a className="channel-link" href="#channel">用此截面观察 S 参数与眼图</a></section></aside></div>
}

