import test from 'node:test'
import assert from 'node:assert/strict'
import {measurement, prediction, targetLength, stitchGoal, formatLength, tensTable, bounds, invalidMeasure, goalReason} from '../length.js'

test('cm and mm accept full-width digits and an omitted zero unit', () => {
  assert.equal(measurement(' ４ ','５'),45)
  assert.equal(measurement('','３'),3)
  assert.equal(measurement('30',''),300)
  assert.equal(measurement('0','5'),5)
  assert.equal(measurement('999','9'),9999)
  assert.equal(prediction('９９９９'),9999)
  assert.deepEqual([5,40,45].map(formatLength),['5mm','4cm','4cm 5mm'])
})
test('invalid lengths and predictions are never silently rounded or clipped', () => {
  for(const bad of ['-1','+2','4.5','４．５','10000','1e2','3cm','Infinity','1 2','9'.repeat(400)]) {
    assert.equal(measurement(bad,'1'),null)
    assert.equal(measurement('1',bad),null)
    assert.equal(prediction(bad),null)
  }
  for(const bad of ['',' ','0','０']) {
    assert.equal(measurement(bad,'0'),null)
    assert.equal(prediction(bad),null)
  }
  assert.equal(measurement('1000',''),null)
  assert.equal(measurement('1','10'),null)
})
test('all three projects use the specified allowances', () => {
  assert.equal(targetLength(0,150),180)
  assert.equal(targetLength(1),350)
  assert.equal(targetLength(2,140),340)
  assert.equal(targetLength(2,0),null)
  assert.equal(targetLength(0,null),null)
})
test('integer stitch goal is the smallest count covering the target', () => {
  assert.equal(stitchGoal(54,45),12)
  assert.equal(stitchGoal(55,45),13)
  for (const sample of [1,3,7,45,50,78,90,9999]) {
    for(let target=1;target<=10199;target++) {
      const n=stitchGoal(target,sample)
      if(10*target>9999*sample) assert.equal(n,null)
      else assert.ok((n-1)*sample<10*target && 10*target<=n*sample)
    }
  }
})
test('goal boundary and zero or invalid measurement', () => {
  assert.equal(stitchGoal(9999,10),9999)
  assert.equal(stitchGoal(1000,1),null)
  assert.equal(stitchGoal(1001,1),null)
  for(const invalid of [0,-1,1.5,null,NaN,Infinity]) {
    assert.equal(stitchGoal(350,invalid),null)
    assert.equal(stitchGoal(invalid,45),null)
  }
})
test('ten-stitch table includes the interval, exact matches and bounded large cases', () => {
  assert.deepEqual(bounds(54,45),{lower:10,upper:20})
  assert.deepEqual(bounds(180,60),{lower:30,upper:30})
  assert.deepEqual(bounds(30,60),{lower:0,upper:10})
  assert.deepEqual(tensTable(54,45).map(r=>r.mm),[45,90,135])
  assert.deepEqual(tensTable(180,60)[2],{stitches:30,mm:180})
  assert.equal(tensTable(30,60)[0].mm,60)
  const rows=tensTable(9999,10)
  assert.ok(rows.length<=6)
  assert.deepEqual(rows.map(r=>r.stitches),[10,20,30,9980,9990,10000])
  assert.deepEqual(tensTable(1000,1),[])
})

for (const [label,project,low,high] of [
  ['10 stitches',1,20,150], ['book',0,50,450], ['wrist',2,80,250]
]) {
  test(label+' accepts both endpoints and rejects 1 mm beyond them', () => {
    const check = mm => project===1 ? invalidMeasure(1,mm,null) : invalidMeasure(project,60,mm)
    for (const n of [low,low+1,high-1,high]) assert.equal(check(n),null)
    for (const n of [low-1,high+1,low+0.5,String(low),null,NaN]) {
      assert.equal(check(n),project===1 ? 'sample' : 'size')
    }
  })
}
test('reason uses the previous whole group and the remaining integer mm', () => {
  assert.equal(goalReason(190,60),'30目で18cm。あと1cmだから、2目くらい ふやすよ。')
  assert.equal(goalReason(114,95),'10目で9cm 5mm。あと1cm 9mmだから、2目くらい ふやすよ。')
  assert.equal(goalReason(181,60),'30目で18cm。あと1mmだから、1目くらい ふやすよ。')
})
test('exact and shorter-than-one-group reasons have no zero adjustment', () => {
  assert.equal(goalReason(350,70),'50目で ちょうど35cmになるよ。')
  assert.equal(goalReason(80,100),'10目で10cmだから、2目くらい へらすと近いよ。')
  assert.equal(goalReason(99,100),'10目で10cm。目あてより1mmだけ長いよ。')
})
