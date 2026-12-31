import test from 'node:test'
import assert from 'node:assert/strict'
import {drawQuestion} from '../rescue.js'

test('each set has all three sizes and only an equal row has no odd stitch',()=>{
  const bag=[]
  for(let round=0;round<20;round++){
    const set=Array.from({length:3},()=>drawQuestion(bag))
    assert.deepEqual(set.map(q=>q.kind).sort(),['同じ','大きい','小さい'])
    for(const {kind,answer} of set){
      if(kind==='同じ')assert.equal(answer,0)
      else assert.ok(Number.isInteger(answer) && answer>=1 && answer<=10)
    }
  }
})
