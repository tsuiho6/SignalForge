import test from 'node:test'
import assert from 'node:assert/strict'
import { lessons } from '../src/lessons.ts'
import { simulate } from '../src/physics.ts'
import { microstrip } from '../src/microstrip.ts'
import { eyeDiagram } from '../src/channel.ts'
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

