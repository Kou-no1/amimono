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

import {readableBackups, today} from '../core.js'
test('only confirmed restore prunes readable generations and legacy is oldest',async()=>{
 const original=JSON.stringify(fresh())
 const {store,map,engine:e}=fixture(original)
 Object.defineProperty(store,'length',{get:()=>map.size})
 store.key=i=>[...map.keys()][i]
 store.removeItem=k=>map.delete(k)
 const old=JSON.stringify(fresh())
 map.set(BACKUP,old)
 map.set(BACKUP+'-12-a',JSON.stringify(fresh()))
 map.set(BACKUP+'-9-b',JSON.stringify(fresh()))
 map.set(BACKUP+'-7-broken','{')
 map.set(BACKUP+'-10-new','{"version":2}')
 assert.equal(readableBackups(store).at(-1).raw,old)
 const write=store.setItem
 store.setItem=(k,v)=>{if(k===KEY)throw Error('quota');write(k,v)}
 assert.equal((await e.commit(()=>fresh(),{restore:true})).ok,false)
 assert.equal(map.get(KEY),original)
 assert.equal(readableBackups(store).length,4)
 assert.equal(map.get(BACKUP),old)
 store.setItem=write
 assert.equal((await e.retry()).ok,true)
 assert.deepEqual(readableBackups(store).map(x=>x.raw),[original,map.get(BACKUP+'-12-a'),map.get(BACKUP+'-9-b')])
 assert.equal(map.has(BACKUP),false)
 const prior=map.get(KEY)
 assert.equal((await e.commit(()=>JSON.parse(original),{restore:true})).ok,true)
 assert.equal(readableBackups(store)[0].raw,prior)
 assert.equal(readableBackups(store).length,3)
 assert.equal(map.get(BACKUP+'-7-broken'),'{')
 assert.equal(map.get(BACKUP+'-10-new'),'{"version":2}')
})
test('future calendar dates survive load, export, restore and ordinary saves',async()=>{
 const future=record(fresh(),0,1,'count',{date:'2400-02-29'})
 const {engine:e}=fixture(JSON.stringify(future))
 assert.equal(e.state,'ready')
 const imported=readBackup(backupText(e.data))
 assert.equal((await e.commit(()=>imported,{restore:true})).ok,true)
 assert.equal((await e.commit(s=>record(s,1,1,'count',{date:today()}))).ok,true)
 assert.equal(profile(e.data).records[0].date,'2400-02-29')
 for(const bad of ['2401-02-29','2400-2-29','2400-13-01']){
  profile(future).records[0].date=bad
  assert.throws(()=>backupText(future))
 }
})
test('classify invalid imports and prevent overwriting newer storage',async()=>{
 assert.throws(()=>readBackup('{'),/壊れたファイル/)
 assert.throws(()=>readBackup('{"app":"other"}'),/別のアプリ/)
 assert.throws(()=>readBackup(JSON.stringify({app:KEY,data:{version:2}})),/新しい版/)
 const raw='{"version":2}'
 const {engine:e,map}=fixture(raw)
 assert.equal((await e.commit(()=>fresh(),{restore:true})).ok,false)
 assert.equal(map.get(KEY),raw)
 assert.equal(map.has(BACKUP),false)
})

import {distinctBackups} from '../core.js'
function historyFixture(raw){
 const f=fixture(raw)
 Object.defineProperty(f.store,'length',{get:()=>f.map.size})
 f.store.key=i=>[...f.map.keys()][i]
 f.store.removeItem=k=>f.map.delete(k)
 return f
}
function fiftyRecords(){
 const s=fresh()
 for(let i=0;i<50;i++)record(s,0)
 return s
}
test('four identical restores retain the original fifty records and reuse the newest backup',async()=>{
 const original=JSON.stringify(fiftyRecords())
 const {engine:e,store,map}=historyFixture(original)
 const file=backupText(fresh())
 for(let i=0;i<4;i++){
  assert.equal((await e.commit(()=>readBackup(file),{restore:true})).ok,true)
 }
 assert.equal(map.get(BACKUP),original)
 assert.equal(readableBackups(store).length,1)
 assert.equal(distinctBackups(store,map.get(KEY)).length,1)
 assert.equal(profile(parse(distinctBackups(store,map.get(KEY))[0].raw)).records.length,50)
})
test('three failed discarded restores reuse the backup and preserve older distinct history',async()=>{
 const original=JSON.stringify(fiftyRecords())
 const {engine:e,store,map}=historyFixture(original)
 const old1=JSON.stringify(fresh()),old2=JSON.stringify(fresh())
 map.set(BACKUP,old1)
 map.set(BACKUP+'-1-old',old2)
 const candidate=fresh()
 const write=store.setItem
 let backupWrites=0
 store.setItem=(k,v)=>{if(k===KEY)throw Error('quota');backupWrites++;write(k,v)}
 for(let i=0;i<3;i++){
  assert.equal((await e.commit(()=>candidate,{restore:true})).ok,false)
  assert.equal(map.get(KEY),original)
  assert.equal(map.get(BACKUP),old1)
  assert.equal(map.get(BACKUP+'-1-old'),old2)
  assert.equal(e.discard(),true)
  assert.equal(e.load(),true)
 }
 assert.equal(backupWrites,1)
 store.setItem=write
 assert.equal((await e.commit(()=>candidate,{restore:true})).ok,true)
 assert.deepEqual(readableBackups(store).map(x=>x.raw),[original,old2,old1])
})
test('prune retains three distinct contents including when duplicates differ in formatting; unreadable values untouched',async()=>{
 const a=fresh(),b=fresh(),c=fresh(),d=fresh()
 const raw=JSON.stringify(a)
 const {engine:e,store,map}=historyFixture(raw)
 map.set(BACKUP,JSON.stringify(d))
 map.set(BACKUP+'-1-old',JSON.stringify(c))
 map.set(BACKUP+'-2-b',JSON.stringify(b))
 map.set(BACKUP+'-3-b-duplicate',JSON.stringify(b,null,2))
 map.set(BACKUP+'-4-a',JSON.stringify({profiles:a.profiles,active:a.active,version:1},null,2))
 map.set(BACKUP+'-5-broken','{')
 map.set(BACKUP+'-6-new','{"version":2}')
 assert.deepEqual(distinctBackups(store,raw).map(x=>parse(x.raw)),[b,c,d])
 assert.equal((await e.commit(()=>fresh(),{restore:true})).ok,true)
 assert.deepEqual(readableBackups(store).map(x=>parse(x.raw)),[a,b,c])
 assert.equal(map.get(BACKUP+'-5-broken'),'{')
 assert.equal(map.get(BACKUP+'-6-new'),'{"version":2}')
 assert.equal(map.has(BACKUP+'-2-b'),false)
 assert.equal(map.has(BACKUP),false)
})

test('restoring identical four records preserves all three older generations',async()=>{
 const make=n=>{
  const s=fresh()
  for(let i=0;i<n;i++)record(s,0)
  return s
 }
 const current=make(4)
 const original=JSON.stringify(current)
 const {engine:e,store,map}=historyFixture(original)
 map.set(BACKUP,JSON.stringify(make(10)))
 map.set(BACKUP+'-1-old',JSON.stringify(make(20)))
 map.set(BACKUP+'-2-new',JSON.stringify(make(30)))
 const before=readableBackups(store)
 const write=store.setItem
 let backupWrites=0
 store.setItem=(k,v)=>{if(k!==KEY)backupWrites++;write(k,v)}
 const file=backupText(current)
 assert.equal((await e.commit(()=>readBackup(file),{restore:true})).ok,true)
 assert.equal(map.get(KEY),original)
 assert.equal(backupWrites,0)
 assert.deepEqual(readableBackups(store),before)
 assert.deepEqual(readableBackups(store).map(x=>profile(parse(x.raw)).records.length),[30,20,10])
})
