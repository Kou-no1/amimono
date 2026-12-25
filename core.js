/* Adapted from Kou-no1/nawatobi-card/core.js. Crochet curriculum, independent storage. */
export const KEY='manabitane-crochet-v1', BACKUP=KEY.replace('-v1','-before-restore-v1'), DUR=[30,60,120,180,300], TYPES=['count','timed','streak','practice'];

export const RANK=['5級','4級','3級','2級','1級'];
export const SK=[
 ['糸とかぎ針を持つ','持ち方',[1,1,1,1,1]],
 ['はじめの輪を作る','作り目',[1,1,1,1,1]],
 ['くさり編み','くさり編み',[0,5,10,20,20]],
 ['Vの形を10こ数える','目を数える',[0,0,1,1,1]],
 ['さいごの糸をとめる','糸をとめる',[0,0,0,1,1]],
 ['作品をひとつ作る','作品づくり',[0,0,0,0,1]]
];
export const id=()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);
export const clone=x=>JSON.parse(JSON.stringify(x));
export const fmt=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
export const today=()=>fmt(new Date());
export const dayNum=s=>Date.parse(s+'T00:00:00Z')/86400000;
function calendarDate(s){
 if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s)||s.startsWith('0000'))return false
 const d=new Date(s+'T00:00:00Z')
 return !isNaN(d)&&d.toISOString().slice(0,10)===s
}
export function dateOK(s,max=today()){return calendarDate(s)&&s<=max}
export const profile=(s,pid=s.active)=>s.profiles.find(p=>p.id===pid);
export const newProfile=(name='わたし')=>({id:id(),name,theme:'a',unlocked:false,records:[],earnedMedals:[]});
export function fresh(){let p=newProfile();return{version:1,active:p.id,profiles:[p]}}
export const days=p=>[...new Set(p.records.map(r=>r.date))].sort();
export const medals=p=>{const n=days(p).length;return [10,30,50,100].filter(x=>n>=x||(p.earnedMedals||[]).includes(x)||x===10&&p.unlocked)};
export const ordered=p=>p.records.slice().sort((a,b)=>a.date.localeCompare(b.date)||a.at-b.at||a.id.localeCompare(b.id));
export const records=(p,s,t='count',d=60)=>ordered(p).filter(r=>r.skill===s&&r.type===t&&(t!=='timed'||r.seconds===d));
export const best=(p,s,t='count',d=60)=>records(p,s,t,d).reduce((max,r)=>max===null?r.value:Math.max(max,r.value),null);
export function rankData(p){const by=Array.from({length:SK.length},()=>[]),bs=Array(SK.length).fill(0);for(const r of ordered(p))if(r.type==='count'){by[r.skill].push(r);bs[r.skill]=Math.max(bs[r.skill],r.value)}return RANK.map((name,j)=>{const cells=SK.map((s,i)=>({i,need:s[2][j],best:bs[i]})).filter(c=>c.need>0),missing=cells.filter(c=>c.best<c.need);return{name,j,cells,missing,achieved:!missing.length,achievedOn:missing.length?null:cells.map(c=>by[c.i].find(r=>r.value>=c.need).date).sort().at(-1)}})}
export function longest(p){let n=0,m=0,prev=-Infinity;for(const d of days(p)){let x=dayNum(d);n=x===prev+1?n+1:1;m=Math.max(n,m);prev=x}return m}
export function dayInfo(p){let map=new Map(),max=new Map();for(const r of ordered(p)){let x=map.get(r.date)||{rows:[],pb:false};x.rows.push(r);if(r.type!=='practice'){let k=r.skill+'-'+r.type+'-'+r.seconds,old=max.get(k);if(old!==undefined&&r.value>old)x.pb=true;max.set(k,Math.max(old??-1,r.value))}map.set(r.date,x)}return map}
const integer=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;
const strID=v=>typeof v==='string'&&v.length>0&&v.length<=256;
const object=v=>v&&typeof v==='object'&&!Array.isArray(v);
export function validate(raw){
 if(raw?.version>1)throw Error('新しい版のデータです。新しい版のアプリで開いてください。')
 if(!object(raw)||raw.version!==1)throw Error('未対応のバージョン、または形式です。');
 if(!Array.isArray(raw.profiles)||raw.profiles.length<1||raw.profiles.length>30)throw Error('プロフィールの数が正しくありません。');
 const pids=new Set(),rids=new Set();let count=0;
 for(const p of raw.profiles){if(!object(p)||!strID(p.id)||pids.has(p.id)||typeof p.name!=='string'||!p.name.trim()||p.name.length>24||!['a','b','c'].includes(p.theme)||typeof p.unlocked!=='boolean'||!Array.isArray(p.records)||p.records.length>100000)throw Error('プロフィールの形式またはIDが正しくありません。');pids.add(p.id);count+=p.records.length;if(count>100000)throw Error('記録が多すぎます。');
 if(p.counts!==undefined&&(!object(p.counts)||Object.entries(p.counts).some(([key,n])=>!['0','1','2','3'].includes(key)||!integer(n,0,9999))))throw Error('目数が正しくありません。')
 for(const r of p.records){
 if(r?.project!==undefined&&(r.skill!==5||!integer(r.project,0,2)))throw Error('作品番号が正しくありません。')
 if(!object(r)||!strID(r.id)||rids.has(r.id)||!calendarDate(r.date)||!integer(r.skill,0,SK.length-1)||!TYPES.includes(r.type)||!integer(r.value,0,100000)||!integer(r.at,0,Number.MAX_SAFE_INTEGER)||!integer(r.target,0,100000)||(r.type==='timed'?!DUR.includes(r.seconds):r.seconds!==0))throw Error('日付・回数・記録種別・IDのいずれかが正しくありません。');rids.add(r.id)}
 if(p.earnedMedals!==undefined&&(!Array.isArray(p.earnedMedals)||p.earnedMedals.some(n=>![10,30,50,100].includes(n))||new Set(p.earnedMedals).size!==p.earnedMedals.length))throw Error('記念メダルの形式が正しくありません。');
 if(p.theme!=='a'&&!p.unlocked&&days(p).length<10)throw Error('デザインの状態が正しくありません。');}
 if(!strID(raw.active)||!pids.has(raw.active))throw Error('使用中のプロフィールがありません。');
 const result=clone(raw);for(const p of result.profiles){if(days(p).length>=10)p.unlocked=true;p.earnedMedals=medals(p)}return result;
}
export function parse(raw){if(typeof raw!=='string'||raw.length>30*1024*1024)throw Error('JSONが大きすぎるか、不正です。');let obj;try{obj=JSON.parse(raw)}catch{throw Error('JSONが壊れています。')}return validate(obj)}
export function makeRecord(input){return {id:id(),at:Date.now(),target:0,seconds:0,...input}}
export function addRecord(s,pid,r){const p=profile(s,pid);if(!p||s.active!==pid)throw Error('計測した人と使用中の人が違います。');p.records.push(r);if(days(p).length>=10)p.unlocked=true;p.earnedMedals=medals(p);return s}
export function replaceRecord(s,pid,r){const p=profile(s,pid);if(!p||s.active!==pid)throw Error('入力した人と使用中の人が違います。');const index=p.records.findIndex(x=>x.id===r.id);if(index<0)throw Error('元の記録が見つかりません。');p.records[index]={...r,at:p.records[index].at};if(days(p).length>=10)p.unlocked=true;p.earnedMedals=medals(p);return s}
function backupKeys(storage){
 const keys=[]
 if(storage.getItem(BACKUP)!==null)keys.push({key:BACKUP,time:-1})
 for(let i=0;i<storage.length;i++){
  const key=storage.key(i)
  if(!key?.startsWith(BACKUP+'-'))continue
  const stamp=key.slice(BACKUP.length+1).split('-')[0]
  if(/^\d+$/.test(stamp)&&Number.isSafeInteger(+stamp))keys.push({key,time:+stamp})
 }
 return keys.sort((a,b)=>b.time-a.time||b.key.localeCompare(a.key))
}
export function readableBackups(storage){
 const entries=[]
 for(const {key} of backupKeys(storage)){
  const raw=storage.getItem(key)
  try{parse(raw)}catch{continue}
  entries.push({key,raw})
 }
 return entries
}
// Compare validated content, ignoring JSON whitespace and object key order.
function contentKey(raw){
 try{
  const data=parse(raw)
  const canonical=value=>Array.isArray(value)?value.map(canonical):
   object(value)?Object.fromEntries(Object.keys(value).sort().map(k=>[k,canonical(value[k])])):value
  return JSON.stringify(canonical(data))
 }catch{return null}
}
export function distinctBackups(storage,current=null){
 const seen=new Set()
 const currentKey=contentKey(current)
 if(currentKey!==null)seen.add(currentKey)
 return readableBackups(storage).filter(({raw})=>{
  const key=contentKey(raw)
  if(key===null||seen.has(key))return false
  seen.add(key)
  return true
 })
}
function stageBackup(storage,p,actual,now){
 if(p.backupKey&&storage.getItem(p.backupKey)===actual)return
 const latest=backupKeys(storage)[0]
 if(latest){
  const raw=storage.getItem(latest.key)
  const key=contentKey(actual)
  if(raw===actual||key!==null&&key===contentKey(raw)){
   p.backupKey=latest.key
   return
  }
 }
 const time=Math.max(now(),(latest?.time??0)+1)
 const key=latest?BACKUP+'-'+time+'-'+id():BACKUP
 if(storage.getItem(key)!==null)throw Error('退避先が使用中です。')
 p.backupKey=key
 storage.setItem(key,actual)
 if(storage.getItem(key)!==actual)throw Error('復元前の記録を退避できませんでした。')
}
function prune(storage){
 const keep=new Set(distinctBackups(storage).slice(0,3).map(x=>x.key))
 for(const {key,raw} of readableBackups(storage)){
  if(keep.has(key))continue
  if(storage.getItem(key)===raw)storage.removeItem(key)
 }
}
function newer(raw){
 try{return JSON.parse(raw)?.version>1}catch{return false}
}
/* All mutations, including restore, go through this engine. A failed candidate never becomes confirmed data. */
export class StorageEngine{
 constructor({storage=()=>globalThis.localStorage,locks=globalThis.navigator?.locks,now=()=>Date.now()}={}){this.storage=storage;this.locks=locks;this.now=now;this.raw=undefined;this.data=null;this.state='unread';this.reason='';this.pending=null;this.busy=false;this.readable=false;this.load()}
 load(){if(this.busy||this.pending)return false;let raw;try{raw=this.storage().getItem(KEY);this.readable=true}catch{this.readable=false;this.raw=undefined;this.state='safe';this.reason='端末の記録を読み取れません。';return false}this.raw=raw;try{this.data=raw===null?fresh():parse(raw);this.state=raw===null?'new':'ready';this.reason='';return true}catch(e){this.data=null;this.state='safe';this.reason=e.message;return false}}
 get newerVersion(){return !this.data&&newer(this.raw)}
 get writable(){return ['new','ready'].includes(this.state)&&!this.pending&&!this.busy}
 external(raw){if(raw!==this.raw){this.state='conflict';this.reason='別のタブで記録が変わりました。上書きせず、最新の記録を読み直してください。';return true}return false}
 async locked(fn){if(this.locks?.request)return this.locks.request(KEY+':write',{mode:'exclusive'},fn);return fn()}
 async commit(change,{restore=false}={}){
  if(this.busy||this.pending)return{ok:false,message:'保存処理中または未保存の変更があります。'}
  if(!restore&&!this.writable)return{ok:false,message:'安全モードまたは競合中です。'}
  if(restore&&this.state==='conflict')return{ok:false,message:'最新の記録を読み直してください。'}
  if(restore&&this.newerVersion)return{ok:false,message:'新しい版のデータは上書きできません。'}
  if(restore&&!this.readable)return{ok:false,message:'元の記録を読み取れないため復元できません。'}
  let next
  try{next=validate(change(clone(this.data)))}catch(e){return{ok:false,message:e.message}}
  this.pending={next,serialized:JSON.stringify(next),base:this.raw,restore,backupKey:null,attempted:false}
  return this.retry()
 }
 async retry(){
  if(this.busy||!this.pending)return{ok:false,message:'再試行できる変更がありません。'}
  this.busy=true
  const p=this.pending
  try{
   return await this.locked(()=>{
    const s=this.storage()
    let actual
    try{actual=s.getItem(KEY);this.readable=true}
    catch{this.readable=false;throw Error('元の記録を読み取れません。')}
    if(actual===p.serialized&&p.attempted)return this.accept(p,s)
    if(this.state==='conflict'||actual!==p.base){
     this.state='conflict'
     throw Error('別のタブで記録が変わりました。最新の記録を読み直してください。')
    }
    validate(p.next)
    if(JSON.stringify(p.next)!==p.serialized)throw Error('未保存データが変わりました。')
    if(p.restore&&actual!==null&&contentKey(actual)!==contentKey(p.serialized))
     stageBackup(s,p,actual,this.now)
    if(s.getItem(KEY)!==p.base){
     this.state='conflict'
     throw Error('保存直前に別タブの変更を検知しました。')
    }
    p.attempted=true
    s.setItem(KEY,p.serialized)
    if(s.getItem(KEY)!==p.serialized){
     this.state='conflict'
     throw Error('書込み後の確認ができませんでした。')
    }
    return this.accept(p,s)
   })
  }catch(e){
   this.reason=this.state==='conflict'?e.message:'記録を保存できません。元の記録を確認してから再試行してください。'
   return{ok:false,message:this.reason,detail:String(e.message)}
  }finally{this.busy=false}
 }
 accept(p,storage){
  // A cleanup failure must never retry an already confirmed replacement.
  if(p.restore){try{prune(storage)}catch{/* retain extra copies */}}
  this.data=p.next;this.raw=p.serialized;this.readable=true;this.pending=null;this.state='ready';this.reason='';return{ok:true,backupKey:p.backupKey}}
 discard(){if(this.busy)return false;if(this.pending?.attempted){this.state='conflict';this.reason='書込みの結果を確認するため、最新の記録を読み直してください。'}this.pending=null;return true}
}


// Only the transfer file has an envelope. Browser storage stays at version 1.
export function backupText(data){
 return JSON.stringify({app:KEY,data:validate(data)})
}
export function readBackup(text){
 let file
 try{file=JSON.parse(text)}catch{throw Error('壊れたファイルです。')}
 if(typeof file?.app!=='string')throw Error('壊れたファイルです。')
 if(file.app!==KEY)throw Error('別のアプリのファイルです。')
 if(file.data?.version>1)throw Error('新しい版のデータです。')
 try{return validate(file.data)}catch{throw Error('壊れたファイルです。')}
}
