import test from 'node:test'
import assert from 'node:assert/strict'
import { microstrip, defaultStackup } from '../src/microstrip.ts'
import { simulate, initial } from '../src/physics.ts'

const estimate = changes => microstrip({...defaultStackup, ...changes})
const near = (a, b, tolerance) => assert.ok(Math.abs(a - b) <= tolerance, `${a} vs ${b}`)

test('W/h=2 on Dk 4.2 is a nominal 50 Ω geometry', () => {
  near(estimate({}).z0, 50, 1)
  near(estimate({}).er, 3.2, 0.02)
})
test('wider conductor and larger Dk lower impedance; thicker dielectric raises it', () => {
  const base = estimate({})
  assert.ok(estimate({width:0.8}).z0 < base.z0)
  assert.ok(estimate({height:0.4}).z0 > base.z0)
  assert.ok(estimate({dk:8}).z0 < base.z0)
  assert.ok(estimate({dk:8}).er > base.er)
})
test('uniformly scaled transverse dimensions preserve electrical results', () => {
  assert.deepEqual(estimate({width:0.8,height:0.4}), estimate({}))
})
test('air and extreme selectable stackups remain physical and fit TDR controls', () => {
  for (const width of [0.1,1.6]) for (const height of [0.08,0.8]) for (const dk of [1,10]) {
    const {er,z0} = estimate({width,height,dk})
    assert.ok(er >= 1 && er <= dk)
    assert.ok(z0 > 1 && z0 < 300)
  }
  near(estimate({width:1,height:1,dk:1}).z0, 126.4, 0.2)
})
test('invalid dimensions, material or unsupported aspect ratio rejected', () => {
  for (const args of [{width:0},{width:-1},{height:NaN},{height:0},{dk:Infinity},{dk:.9},{dk:128},{width:1000}])
    assert.throws(()=>estimate(args), RangeError)
})
test('31 Ω microstrip driving 50 Ω gives a positive first echo at its physical round trip', () => {
  const line = {...initial, rs:50, rl:50, rise:0, ...estimate({width:.8})}
  const model = simulate(line)
  near(model.gl, .231, .002)
  near(model.delay * 2, 12.323, .01)
  near(model.voltage(2*model.delay-1e-6,'source'), .385, .002)
  near(model.voltage(2*model.delay,'source'), .494, .002)
  near(simulate({...line,rl:line.z0}).gl, 0, 1e-12)
})

