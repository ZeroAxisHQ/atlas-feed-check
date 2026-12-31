import { test } from 'node:test'
import assert from 'node:assert/strict'
import { check, sample as obs } from './check.mjs'
const first = ['1','0',0,50,45]
const two = (...times) => [first,['2','1',...times]]
test('synthetic replay summary',()=>{
  const {crossings, ...summary}=check(obs)
  assert.deepEqual(summary,{thresholdMs:5000,matched:9,intervals:7,breaks:1,skewP95Ms:40,maxSourceMs:7800,shared:3,longSource:2,receiptBoth:1,oneSided:0})
  assert.equal(crossings.length,3)
  const {kind,sourceMs,lateA,lateB}=crossings[0]
  assert.deepEqual([kind,sourceMs,lateA,lateB],['receipt-both',4900,30,70])
})
test('exact boundary is not late',()=>assert.equal(check(two(5000,5000,5000)).crossings.length,0))
test('one receipt over deadline',()=>assert.equal(check(two(4800,5001,5000)).oneSided,1))
test('a later source event crosses both deadlines',()=>assert.equal(check(two(5001,5001,5001)).longSource,1))
test('configurable limit',()=>assert.equal(check(obs,12000).shared,0))
test('skip an unlinked pair, then resume',()=>{
  const result=check([first,['4','3',8000,8001,8001],['5','4',8100,8110,8120]])
  assert.deepEqual([result.intervals,result.breaks,result.shared],[1,1,0])
})
test('no valid pair yields no maximum',()=>assert.equal(check([first,['4','3',8000,8001,8001]]).maxSourceMs,null))
test('reject duplicate and non-string IDs',()=>{
  assert.throws(()=>check([first,first]))
  assert.throws(()=>check([first,[2,'1',22,50,50]]))
})
test('reject invalid clocks',()=>{
  for(const row of [[15,20,19],[60,59,61],[77,88,Infinity],[NaN,99,99],[-1,50,60],[11,90.5,91]]) assert.throws(()=>check(two(...row)))
})
test('disallow invalid limits and malformed data',()=>{
  for(const x of [0,null,'5',1.3,3600001]) assert.throws(()=>check(obs,x))
  for(const rows of [[],[first],[first,{}],[first,[...first,1]]]) assert.throws(()=>check(rows))
})

for(const [limit,counts] of [
  [5000,[3,2,0,4]],[5050,[2,2,1,4]],[5100,[2,2,0,5]],
  [6000,[2,2,0,5]],[8000,[0,0,0,7]],[12000,[0,0,0,7]]
])test('replay parity at '+limit+' ms',()=>{
  const r=check(obs,limit)
  assert.deepEqual([r.shared,r.longSource,r.oneSided,r.intervals-r.shared-r.oneSided],counts)
})
test('40 ms of skew is enough for the collectors to disagree',()=>{
  const event=check(obs,5050).crossings.find(x=>x.kind==='receipt-one')
  assert.deepEqual([event.sourceMs,event.lateA,event.lateB],[4900,0,20])
})
