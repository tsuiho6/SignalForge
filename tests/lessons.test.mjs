import test from 'node:test'
import assert from 'node:assert/strict'
import { lessons } from '../src/lessons.ts'
import { simulate } from '../src/physics.ts'
import { microstrip } from '../src/microstrip.ts'
import { amplitude, channelResponse, eyeDiagram } from '../src/channel.ts'
import { networkImpedance, sweepPdn } from '../src/pdn.ts'

function setups(topic, target) {
  const lesson = lessons.find(item => item.id === topic)
  const pair = lesson.trials.map(trial => trial.setup)
  assert.equal(pair.length, 2)
  assert.ok(pair.every(setup => setup.lab === target))
  return pair
}
test('reflection lesson isolates RL and reproduces both source plateaus', () => {
  const [base, changed] = setups('reflection', 'tdr').map(s => s.line)
  assert.deepEqual(changed,{...base,rl:150})
  for (const [line,expected] of [[base,.5],[changed,.75]]) {
    const model=simulate(line)
    assert.equal((model.delay*2).toFixed(2),'13.34')
    assert.equal(model.voltage(10,'source'),.5)
    assert.equal(model.voltage(15,'source'),expected)
  }
})
test('eye lesson keeps the PCB and channel fixed while the center gap closes', () => {
  const [slow,fast]=setups('eye','channel')
  assert.deepEqual(fast.stack,slow.stack)
  assert.deepEqual(fast.settings,{...slow.settings,rate:8})
  const evaluate=s=>eyeDiagram({...microstrip(s.stack),...s.settings},s.settings.rate)
  assert.equal(Math.round(evaluate(slow).opening*1000),323)
  const result=evaluate(fast)
  assert.ok(result.minOne<result.maxZero)
  assert.equal(result.opening,0)
})
test('PDN lesson reads both networks at the same frequency and demonstrates ESR damping', () => {
  const [single,dual]=setups('antiresonance','pdn')
  assert.deepEqual(dual.settings,{...single.settings,parallel:true})
  assert.equal(single.cursorHz,dual.cursorHz)
  const {c1,c2,targetMohm}=dual.settings
  const v1=networkImpedance([c1])(single.cursorHz)
  const v2=networkImpedance([c1,c2])(dual.cursorHz)
  assert.equal(v1.toFixed(1),'64.1')
  assert.equal(v2.toFixed(1),'354.3')
  assert.ok(v1<targetMohm && v2>targetMohm)
  assert.equal(sweepPdn(c1,{...c2,esrMohm:60}).peak.mohm.toFixed(1),'88.8')
})

test('source termination predicts both far-end plateaus after the first and third flights', () => {
  const [matched, low] = setups('source-termination','tdr').map(s=>s.line)
  assert.deepEqual(low,{...matched,rs:25})
  const readings = l => [8,22].map(t => simulate(l).voltage(t,'load').toFixed(3))
  assert.deepEqual(readings(matched),['1.000','1.000'])
  assert.deepEqual(readings(low),['1.333','0.889'])
})

test('width lesson transfers the actual stackup into TDR and predicts time, polarity and step', () => {
  const readings = setups('width-echo','pcb').map(s=>{
    const m=simulate({...s.line,...microstrip(s.stack)})
    const before=m.voltage(2*m.delay-.01,'source'), after=m.voltage(2*m.delay+1,'source')
    return [m.gl.toFixed(3),(2*m.delay).toFixed(2),((after-before)*1000).toFixed(1)]
  })
  assert.deepEqual(readings,[['-0.184','11.63','-88.7'],['0.231','12.32','109.2']])
})

test('lossless lesson accounts for reflected and delivered power at the displayed marker', () => {
  const pairs=setups('lossless-s21','channel').map(s=>{
    const m=channelResponse({...microstrip(s.stack),...s.settings}).at(s.settings.rate/2)
    const reflected=amplitude(m.s11)**2, transmitted=amplitude(m.s21)**2
    assert.ok(Math.abs(reflected+transmitted-1)<1e-10)
    return [(100*reflected).toFixed(3),(10*Math.log10(transmitted)).toFixed(1)]
  })
  assert.deepEqual(pairs,[['42.461','-2.4'],['0.013','-0.0']])
})

test('damping lesson measures the same SRF and independently locates each network peak', () => {
  const readings=setups('damping-tradeoff','pdn').map(({settings:s,cursorHz})=>{
    assert.ok(s.parallel)
    const peak=sweepPdn(s.c1,s.c2).peak
    return [networkImpedance([s.c1,s.c2])(cursorHz).toFixed(1),peak.mohm.toFixed(1),(peak.hz/1e6).toFixed(2)]
  })
  assert.deepEqual(readings,[['8.0','354.3','15.39'],['51.3','88.8','15.19']])
})

