import test from 'node:test'
import assert from 'node:assert/strict'
import { initial, reflection, simulate } from '../src/physics.ts'
const near = (x, y) => assert.ok(Math.abs(x - y) < 1e-10, `${x} ≠ ${y}`)
const line = (args = {}, trips = 10) => simulate({ ...initial, rs: 50, rl: 50, rise: 0, ...args }, trips)
test('matched line launches half the source voltage and has no echo', () => {
  const m = line()
  near(m.voltage(0, 'source'), .5)
  near(m.voltage(m.delay - 1e-6, 'load'), 0)
  near(m.voltage(m.delay, 'load'), .5)
  near(m.voltage(m.duration, 'source'), .5)
})
for (const [z, gamma, level] of [[Infinity, 1, 1], [0, -1, 0], [150, .5, .75]]) {
  test(`termination ${z}: first echo polarity, magnitude and timing`, () => {
    const m = line({rl:z})
    near(m.gl, gamma)
    near(m.voltage(m.delay, 'load'), level)
    near(m.voltage(2*m.delay-1e-6, 'source'), .5)
    near(m.voltage(2*m.delay, 'source'), level)
  })
}
test('nonmatched source creates subsequent bounces and settles to DC divider', () => {
  const m = line({rs:25,rl:100}, 80)
  near(m.events[3].wave, m.launch * m.gs * m.gl)
  for (const end of ['load','source']) near(m.voltage(m.duration,end), .8)
})
test('ideal source clamps near-end voltage even with total reflection', () => {
  const m = line({rs:0,rl:Infinity})
  near(m.voltage(m.duration, 'source'),1)
  near(m.voltage(1.5*m.delay, 'load'),2)
  near(m.voltage(3.5*m.delay, 'load'),0)
})
test('propagation delay follows length and effective permittivity', () => {
  near(line({length:.299792458,er:1}).delay,1)
  near(line({length:.599584916,er:4}).delay,4)
})
test('finite ramp is causal, half height at half rise; slow edges superpose', () => {
  const m = line({rise:2})
  near(m.voltage(-1,'source'),0)
  near(m.voltage(m.delay+1,'load'),.25)
  const slow = line({length:.299792458, er:1, rise:4, rl:Infinity})
  near(slow.voltage(3,'source'),.5*.75+.5*.25)
})
test('invalid geometry, impedances and time windows rejected', () => {
  for (const args of [{z0:0},{rs:-1},{rs:Infinity},{rl:NaN},{length:0},{er:.9},{rise:-1}])
    assert.throws(()=>line(args),RangeError)
  assert.throws(()=>reflection(1, Infinity),RangeError)
  assert.throws(()=>line({},0),RangeError)
  assert.throws(()=>line().voltage(Infinity,'load'),RangeError)
})

