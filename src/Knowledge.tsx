import { lessons, type Trial } from './lessons'
import './knowledge.css'

export function Knowledge({index,select,launch}:{index:number;select:(i:number)=>void;launch:(trial:Trial)=>void}) {
  const lesson=lessons[index]
  return <div className="knowledge">
    <aside className="panel topic-index" aria-label="工程问题"><h2>选择问题</h2>
      {lessons.map((item,i)=><button key={item.id} aria-pressed={index===i} onClick={()=>select(i)}>
        <small>{item.domain}</small>{item.question}</button>)}</aside>
    <article className="panel lesson-reader" aria-labelledby="lesson-title">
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
    </article></div>
}

