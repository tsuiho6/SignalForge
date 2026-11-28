import { lessons, type Trial } from './lessons'
import { DiagnosticCase } from './DiagnosticCase'
import { BlindTdrCase } from './BlindTdrCase'
import { NoisyTdrCase } from './NoisyTdrCase'
import { ThresholdTdrCase } from './ThresholdTdrCase'
import { ThresholdScanCase } from './ThresholdScanCase'
import { ThresholdValidationCase } from './ThresholdValidationCase'
import { TriggerReplayCase } from './TriggerReplayCase'
import './knowledge.css'

export function Knowledge({index,select,launch,page}:{index:number;select:(i:number)=>void;launch:(trial:Trial)=>void;page:'guide'|'neck-case'|'blind-tdr'|'noisy-tdr'|'threshold-tdr'|'threshold-scan'|'threshold-validation'|'trigger-replay'}) {
  const lesson=lessons[index]
  return <div className="knowledge">
    <aside className="panel topic-index" aria-label="工程问题"><h2>选择问题</h2>
      <a className="case-entry" href="#neck-case" aria-current={page==='neck-case'?'page':undefined}>工程诊断 · 审查一段局部颈缩</a>
      <a className="case-entry" href="#blind-tdr" aria-current={page==='blind-tdr'?'page':undefined}>工程诊断 · 双游标盲测颈缩</a>
      <a className="case-entry" href="#noisy-tdr" aria-current={page==='noisy-tdr'?'page':undefined}>工程诊断 · 噪声下的定位重复性</a>
      <a className="case-entry" href="#threshold-tdr" aria-current={page==='threshold-tdr'?'page':undefined}>工程诊断 · 越阈确认与误触发</a>
      <a className="case-entry" href="#threshold-scan" aria-current={page==='threshold-scan'?'page':undefined}>工程诊断 · 扫描最快可行组合</a>
      <a className="case-entry" href="#threshold-validation" aria-current={page==='threshold-validation'?'page':undefined}>工程诊断 · 固定参数换批验证</a>
      <a className="case-entry" href="#trigger-replay" aria-current={page==='trigger-replay'?'page':undefined}>工程诊断 · 误触发逐点回放</a>
      {lessons.map((item,i)=><button key={item.id} aria-pressed={page==='guide'&&index===i} onClick={()=>{select(i);window.location.hash='guide'}}>
        <small>{item.domain}</small>{item.question}</button>)}</aside>
    {page==='trigger-replay'?<TriggerReplayCase/>:page==='threshold-validation'?<ThresholdValidationCase/>:page==='threshold-scan'?<ThresholdScanCase/>:page==='threshold-tdr'?<ThresholdTdrCase/>:page==='noisy-tdr'?<NoisyTdrCase/>:page==='blind-tdr'?<BlindTdrCase/>:page==='neck-case'?<DiagnosticCase/>:<article className="panel lesson-reader" aria-labelledby="lesson-title">
      <small>{lesson.domain}</small><h2 id="lesson-title">{lesson.question}</h2>
      {lesson.explanation.map(p=><p key={p}>{p}</p>)}<div className="lesson-equation">{lesson.equation}</div>
      <section className="lesson-experiment"><h3>用实验验证</h3><p>{lesson.conditions}</p><p>{lesson.measure}</p>
        <div className="lesson-pair">{lesson.trials.map(trial=><div key={trial.label}>
          <h4>{trial.label}</h4><span>预期读数</span><strong>{trial.reading}</strong>
          <button className="action" aria-label={'载入实验：'+trial.label} onClick={()=>launch(trial)}>载入这组参数</button>
        </div>)}</div>
        {lesson.checkpoints&&<table className="checkpoint-table"><caption>实验记录对照</caption>
          <thead><tr><th scope="col">读数位置</th>{lesson.trials.map(t=><th scope="col" key={t.label}>{t.label}</th>)}</tr></thead>
          <tbody>{lesson.checkpoints.map(([metric,a,b])=><tr key={metric}><th scope="row">{metric}</th><td>{a}</td><td>{b}</td></tr>)}</tbody>
        </table>}</section>
      <h3>再改变一个条件</h3><p>{lesson.followup}</p>
      {lesson.id==='width-echo'&&<p><a className="channel-link" href="#neck">继续实验：把整段换宽改成局部颈缩，测量两个界面的回波</a></p>}
      <details className="limits"><summary>结论的适用范围</summary><p>{lesson.limit}</p></details>
    </article>}</div>
}

