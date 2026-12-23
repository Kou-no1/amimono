import test from 'node:test'
import assert from 'node:assert/strict'
import {KEY, BACKUP, StorageEngine, fresh, profile, makeRecord, addRecord, rankData, best, days, parse} from '../core.js'

const date='2026-01-01'
function record(s,skill,value=1,type='count',extra={}){
  return addRecord(s,s.active,makeRecord({date,skill,type,value,...extra}))
}
const grades=s=>rankData(profile(s)).filter(x=>x.achieved).map(x=>x.name)
function fixture(raw=null){
  const map=new Map([[KEY,raw]])
  const store={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)}
  return {map,store,engine:new StorageEngine({storage:()=>store,locks:null})}
}
test('v1 key and independent counters, including legacy profiles without counts',()=>{
  assert.equal(KEY,'manabitane-crochet-v1')
  const s=fresh()
  assert.deepEqual(parse(JSON.stringify(s)),s)
  profile(s).counts={0:0,1:23,2:9999,3:5}
  for(let project=0;project<3;project++) record(s,5,1,'count',{project})
  assert.deepEqual(parse(JSON.stringify(s)),s)
})
test('each grade requires its prerequisites, best survives a shorter attempt',()=>{
  const s=fresh()
  const steps=[[0,1,0],[1,1,1],[2,4,1],[2,5,2],[2,10,2],[3,1,3],[2,19,3],[4,1,3],[2,20,4],[2,1,4],[5,1,5]]
  for(const [skill,value,n] of steps){
    record(s,skill,value)
    assert.deepEqual(grades(s),['5級','4級','3級','2級','1級'].slice(0,n))
  }
  assert.equal(best(profile(s),2),20)
  profile(s).records.pop()
  assert.equal(grades(s).length,4)
})
test('practice only stamps once per day, early work counts later',()=>{
  const s=fresh()
  for(let i=0;i<6;i++)record(s,i,0,'practice')
  assert.deepEqual(grades(s),[])
  for(const i of [5,4,3,2,1])record(s,i,i===2?20:1)
  assert.deepEqual(grades(s),[])
  record(s,0)
  assert.equal(grades(s).length,5)
  assert.deepEqual(days(profile(s)),[date])
})
test('failed write stays pending, retry saves once',async()=>{
  const {store,engine:e,map}=fixture()
  const write=store.setItem
  store.setItem=()=>{throw Error('quota')}
  assert.equal((await e.commit(s=>record(s,0))).ok,false)
  assert.equal(profile(e.data).records.length,0)
  assert.equal(map.get(KEY),null)
  store.setItem=write
  assert.equal((await e.retry()).ok,true)
  assert.equal((await e.retry()).ok,false)
  assert.equal(profile(parse(map.get(KEY))).records.length,1)
})
test('second tab cannot overwrite newer records',async()=>{
  const {engine:e,map}=fixture()
  const other=JSON.stringify(fresh())
  map.set(KEY,other)
  assert.equal((await e.commit(s=>record(s,0))).ok,false)
  assert.equal(e.state,'conflict')
  assert.equal(map.get(KEY),other)
})
test('invalid original protected and backed up before explicit restore',async()=>{
  const {engine:e,map}=fixture('{')
  assert.equal(e.state,'safe')
  assert.equal((await e.commit(()=>fresh())).ok,false)
  assert.equal((await e.commit(()=>fresh(),{restore:true})).ok,true)
  assert.equal(map.get(BACKUP),'{')
})

import {backupText,readBackup} from '../core.js'
test('transfer round trip and invalid data rejection',()=>{
  const s=record(fresh(),5,1,'count',{project:2})
  profile(s).counts={0:7,3:32}
  assert.deepEqual(readBackup(backupText(s)),s)
  assert.throws(()=>readBackup(JSON.stringify(s)))
  assert.throws(()=>readBackup('{'))
  for(const counts of [{4:1},{0:-1},{1:10000},{2:1.5},null,[]]){
    const file=JSON.parse(backupText(s))
    profile(file.data).counts=counts
    assert.throws(()=>readBackup(JSON.stringify(file)))
  }
  profile(s).records[0].project=3
  assert.throws(()=>backupText(s))
})
test('failure to back up before restore prevents replacement',async()=>{
  const original=JSON.stringify(fresh())
  const {store,engine:e,map}=fixture(original)
  store.setItem=()=>{throw Error('quota')}
  assert.equal((await e.commit(()=>fresh(),{restore:true})).ok,false)
  assert.equal(map.get(KEY),original)
})
test('lost acknowledgement does not duplicate the record',async()=>{
  const {store,engine:e,map}=fixture()
  store.setItem=(k,v)=>{map.set(k,v);throw Error('unconfirmed')}
  assert.equal((await e.commit(s=>record(s,1))).ok,false)
  assert.equal((await e.retry()).ok,true)
  assert.equal(profile(e.data).records.length,1)
})
