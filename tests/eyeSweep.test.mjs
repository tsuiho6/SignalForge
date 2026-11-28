import test from 'node:test'
import assert from 'node:assert/strict'
import { eyeFromResponse, samplesPerUI } from '../src/channel.ts'
import { scanNeckEyes } from '../src/eyeSweep.ts'
import { neckChannelLink, readNeckLink } from '../src/neck.ts'

const scan=scanNeckEyes(113,.17)
const mv=v=>(1000*v).toFixed(1)
test('the sweep covers every selectable rate and reproduces the previous 4 Gb/s readings',()=>{
  assert.deepEqual(scan.points.map(p=>p.rate),Array.from({length:32},(_,i)=>(i+1)/2))
  const at4=scan.points.find(p=>p.rate===4)
  assert.deepEqual(at4.heights.map(mv),['447.6','447.5','496.7'])
  assert.equal(mv(at4.gap),'0.1')
})

test('the marker maximizes the absolute neck-to-neck gap and all three eyes match their plotted heights',()=>{
  assert.equal(scan.widest.rate,5.5)
  assert.equal((scan.widest.gap*1000).toFixed(2),'3.33')
  for(const p of scan.points) {
    assert.equal(p.gap,Math.abs(p.heights[0]-p.heights[1]))
    assert.ok(scan.widest.gap>=p.gap)
  }
  for(const p of [scan.points[0],scan.widest,scan.points.at(-1)]) {
    scan.models.forEach((model,i)=>{
      const eye=eyeFromResponse(model,p.rate,.5)
      const centers=eye.traces.map(trace=>trace[samplesPerUI])
      const high=centers.filter(v=>v>.25), low=centers.filter(v=>v<.25)
      assert.ok(Math.abs(Math.min(...high)-Math.max(...low)-p.heights[i])<1e-12)
    })
  }
})

test('uniform widths give identical eyes and an exact tie at all scanned rates',()=>{
  const equal=scanNeckEyes(750,.4)
  for(const p of equal.points) {
    assert.equal(p.gap,0)
    assert.equal(p.heights[0],p.heights[2])
  }
  assert.equal(equal.widest.rate,.5)
})

test('a sweep deep link restores the same TDR geometry as the previous lab',()=>{
  const geometry={start:113,length:200,width:.17,rise:.8}
  const hash=neckChannelLink(geometry,'neck-sweep')
  assert.match(hash,/^#neck-sweep\?/)
  assert.deepEqual(readNeckLink(hash),geometry)
  assert.deepEqual(readNeckLink(neckChannelLink(geometry)),geometry)
})
