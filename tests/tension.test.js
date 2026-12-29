import test from 'node:test'
import assert from 'node:assert/strict'
import {readLength,compare,restorePractice} from '../tension.js'

test('practice accepts both limits, full-width digits and a blank mm unit',()=>{
  for(const [cm,mm,value] of [['２','０',20],['２','１',21],['14','９',149],['15','',150]]) {
    assert.equal(readLength(cm,mm),value)
  }
})
test('practice rejects out-of-range and malformed units',()=>{
  for(const pair of [['',''],['0','0'],['1','9'],['15','1'],['16',''],['-2','0'],['3','-1'],['3.5',''],['3','10'],['４','１．５']]){
    assert.equal(readLength(...pair),null)
  }
})
test('comparison keeps integer differences including zero and one mm, on one scale',()=>{
  for(let a=20;a<=150;a++)for(let b=20;b<=150;b++){
    const {difference,widths:[x,y]}=compare(a,b)
    assert.equal(difference,Math.abs(a-b))
    assert.equal(Math.max(x,y),100)
    assert.ok(Math.abs(x*b-y*a)<1e-8)
  }
  assert.equal(compare(151,20),null)
})
test('session resume validates the route, required order, choices and measurements',()=>{
  const resume=(answers,origin='work/0')=>restorePractice({answers,origin})
  assert.ok(resume([true,60,true,0,true,61],'learn/2/10'))
  for(const answers of [[true,19],[true,151],[true,60,true,3],[true,60,true,true],Array(16).fill(true)]) {
    assert.equal(resume(answers),null)
  }
  assert.equal(resume([],'work/3'),null)
  assert.equal(restorePractice(null),null)
})
