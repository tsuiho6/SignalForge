import test from 'node:test'
import assert from 'node:assert/strict'
import { scanThresholds } from '../src/thresholdScan.ts'
import { thresholdCaptures,thresholdModel } from '../src/thresholdTdr.ts'
import { sampleNs } from '../src/noisyTdr.ts'

test('scan reproduces case 04 and ranks the unique feasible minimum of the fixed batch',()=>{
  const scan=scanThresholds(thresholdCaptures(),thresholdModel.first)
  assert.equal(scan.rows.flat().length,1212)
  for(const cell of scan.rows.flat()) {
    assert.equal(cell.early+cell.after+cell.miss,64)
    assert.equal(cell.eligible,cell.after===64)
  }
  assert.equal(scan.rows[0][24].early,62)
  assert.equal(Math.round(scan.rows[2][24].median*1000),301)
  assert.equal(scan.rows[11][100].miss,64)
  assert.equal(scan.ranked.length,315)
  assert.deepEqual(scan.best.map(c=>[c.mv,c.n,Math.round(c.median*1000)]),[[14,4,231]])
})

test('first confirmation sets eligibility; median averages both middle records and ties are retained',()=>{
  const trace=(...mv)=>mv.map(x=>x/1000)
  const scan=scanThresholds([trace(1,0,4,4),trace(0,0,0,4)],2*sampleNs)
  assert.equal(scan.rows[0][0].eligible,false)
  assert.equal(scan.rows[1][2].eligible,false)
  assert.equal(scan.rows[0][4].miss,2)
  assert.ok(Math.abs(scan.rows[0][1].median-.01)<1e-12)
  assert.deepEqual(scan.best.map(c=>[c.mv,c.n]),[[1,1],[2,1],[3,1]])
  assert.deepEqual(scanThresholds([trace(0,0)],sampleNs).best,[])
})
