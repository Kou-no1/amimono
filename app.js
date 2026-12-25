import {parse,distinctBackups,KEY as engineKey,backupText,readBackup,StorageEngine,profile,fresh,rankData,days,best,today,addRecord,makeRecord,SK,RANK,ordered,longest} from './core.js'
const icons={
home:'<path d="M3 10 12 3l9 7v11h-6v-7H9v7H3Z"/>',
rank:'<circle cx="12" cy="9" r="7"/><path d="m8 15-2 7 6-3 6 3-2-7M9 9l2 2 4-4"/>',
video:'<rect x="2" y="5" width="20" height="14" rx="4"/><path d="m10 9 5 3-5 3Z" fill="currentColor"/>',
log:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18m-13 5 3 3 5-5"/>',
arrow:'<path d="m9 5 7 7-7 7"/>',link:'<path d="M5 19 19 5M7 5h12v12"/>',
star:'<path d="M10 2Q10 11 2 12q8 1 8 10 1-9 8-10-7-1-8-10Zm9 0v6m-3-3h6"/>',
flower:'<g fill="#f5a2b8" stroke="none">'+[0,72,144,216,288].map(a=>'<circle cx="12" cy="5.5" r="5.1" transform="rotate('+a+' 12 12)"/>').join('')+'<circle cx="12" cy="12" r="4.4" fill="#ffe29b"/></g>',
check:'<path d="m5 12 5 5L20 6"/>'
}
const ic=k=>'<svg class="icon" viewBox="0 0 24 24" aria-hidden="true" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none">'+icons[k]+'</svg>'
const engine=new StorageEngine(),temp=fresh(),main=document.querySelector('main'),warn=document.querySelector('#warn')
const p=()=>profile(engine.data||temp),ranks=()=>rankData(p()),level=()=>ranks().filter(r=>r.achieved).length
const projects=[
 ['タッセルしおり','本の長さに合わせよう','本の高さより3cm長くなるまで編もう。','本に当てて、上下から少し出るか見よう。','毛糸を12cmずつ5本切り、そろえて半分に折るよ。折った輪をしおりの端の目に通し、その輪に束の先を全部くぐらせて引こう。ふさの長さをそろえたら完成！'],
 ['ふんわりリボン','ちょう結びに挑戦','まずは35cmくらい。糸を切る前に一度ちょう結びを試そう。','結んだときに左右の輪が作れる長さにしよう。','ひもの両端を交差させ、片方を下から通してひと結び。左右に輪を作り、輪どうしを同じように結ぼう。左右を少しずつ引いて大きさをそろえてね。'],
 ['ブレスレット','手首に合わせて作ろう','手首をゆったり一周する長さに、ちょう結び用の20cmを足して編もう。','結び目を作る分の長さも残っているかな？','おうちの人と、指が2本入るくらいゆるくちょう結びしよう。すぐに外せるか確かめてね。運動やねるときは外そう。']
]
const videos=[
 ['糸とかぎ針の持ち方','MT5435DAAxY&t=92s','クロバー　1:32〜'],
 ['はじめの輪（作り目）','MT5435DAAxY&t=143s','クロバー　2:23〜'],
 ['くさり編みをゆっくり見る','HrkOh2xVPa8','sakura.crochet'],
 ['くさり編みの形を見てみよう','DYM2qsUIuJI','フェリシモ クチュリエ'],
 ['糸のしまつの基本','9KDW4ykzpfM','クロバー'],
 ['道具と毛糸の選び方','MT5435DAAxY&t=44s','クロバー　0:44〜']
]
const lessons=[
 ['好きな色の毛糸と、毛糸のラベルに書いてあるサイズのかぎ針を用意しよう。','いつもえんぴつを持つ手で、かぎ針を軽く持つよ。','反対の手の人さし指に、毛糸の玉につながる糸をかけよう。','力をぬいて、糸を少しずつ送れるかな？'],
 ['糸のはしを15cmくらい残して、毛糸の玉につながる糸を上に重ね、小さな輪を作るよ。','輪の中から、玉につながる糸を少しだけ引き出して、新しい輪を作ろう。','新しい輪にかぎ針を入れ、下の結び目をそっとしめよう。玉側の糸を引いて輪を針に合わせるよ。','針に輪がひとつあって、針がするっと動くかな？'],
 ['はじめの輪に針を入れたら、結び目を親指と中指でつまもう。','玉につながる糸をかぎ針ですくって、針のくぼみにかけるよ。','針先を少し下に向けて、糸を輪の中から引き出そう。これで1目！ 続けるときは、つまむ位置を針の近くへずらしてね。','下にできたVの形を数えてね。針にかかっている輪と最初の結び目は数えないよ。'],
 ['編んだくさりを、ひっぱらずに机に置いてみよう。','アルファベットの「V」がずらっとならんでいるほうを上にしよう。','針のすぐ下から、Vをひとつずつ指でさして数えよう。','最初の結び目と針にある輪を入れずに、Vを10こ見つけられたかな？'],
 ['ここで編み終わっていいか、長さを確かめよう。','おうちの人と、糸を15cmくらい残して切ろう。','最後の輪を針で大きく引きのばし、切った糸の先がすっかり抜けたら、糸の先を軽く引いてとめるよ。','そっと引いてもくさりがほどけないかな？']
]
const goals=['はじめの輪を作ろう','くさり編みを5目','10目編んで数えよう','20目編んで糸をとめよう','好きな作品を完成させよう']
const video=i=>{let [name,url,author]=videos[i];return `<a class="video" href="https://www.youtube.com/watch?v=${url}" target="_blank" rel="noopener noreferrer">${ic('video')}<span>${name}<small>YouTube ・ ${author}</small></span>${ic('link')}</a>`}
const btn=(text,go,cls='cta')=>`<button class="${cls}" data-go="${go}">${text}</button>`
const photo=(i,cls='')=>`<img class="${cls}" src="./craft${i+1}.webp" alt="">`
const tasks=(j)=>ranks()[j].cells.filter(c=>c.need>(SK[c.i][2][j-1]||0))
const completed=i=>p().records.some(r=>r.skill===5&&r.value&&r.project===i)
const taskLink=(i,n)=>i===5?'works':'learn/'+i+'/'+n
const taskLabel=(i,n)=>i===2?'くさり編みを'+n+'目':SK[i][0]
const next=()=>{let t=ranks()[level()]?.missing[0];return t?taskLink(t.i,t.need):'works'}
const label=(j)=>j<5?RANK[j]+' にチャレンジ':'1級 クリア！'
const row=(left,title,detail,to,cls='')=>btn(`${left}<span>${title}<small>${detail}</small></span>${ic('arrow')}`,to,'item '+cls)
const badge=(x,done)=>`<span class="number ${done?'done':''}">${done?ic('check'):x}</span>`
const saved=i=>{const v=p().counts?.[i];return Number.isInteger(v)&&v>=0&&v<=9999?v:0}
function grid(){return `<div class="grid">${projects.map(([title,sub],i)=>btn(`${photo(i)}${completed(i)?'<span class="tag">✓ 完成</span>':saved(i)?'<span class="tag">'+saved(i)+'目</span>':''}<div class="between"><span><strong>${title}</strong><small>${sub}</small></span><span class="arrow">${ic('arrow')}</span></div>`,'work/'+i,'card')).join('')}</div>`}
function home(){
 let j=level(),m=ranks()[j]?.missing[0],newbie=!p().records.length
 return `<section class="hero">${photo(-1)}<svg aria-hidden="true" class="stars" viewBox="0 0 480 320"><g fill="#fff6dc"><path d="M78 55q0 24-16 24 16 1 16 24 2-23 17-24-16-1-17-24M421 208q0 18-13 18 13 1 13 19 2-18 15-19-14 0-15-18M99 111l5 10-5 11-5-11Z"/></g><path d="M397 69C382 44 362 55 371 71L400 92Q432 58 413 53Q403 51 397 69Z" fill="none" stroke="#fff" stroke-width="4" stroke-linejoin="round"/></svg>
 <div><span class="tag">${ic('star')} ${label(j)}</span><h1>${newbie?'はじめてのかぎ針編み':goals[j]||'あみもの名人だね！'}</h1>
 <p>${newbie?'動画を見ながら、はじめの輪を作ってみよう！':m?''+(m.i===2?'いま '+saved(3)+'目　・　ベスト '+(best(p(),2)||0)+'目':'次の課題　'+taskLabel(m.i,m.need)):'ほかの作品にもチャレンジしてみよう。'}</p>
 ${btn((newbie?'レッスンをはじめる':m?'つづきから編む':'作品をえらぶ')+ic('arrow'),next())}</div></section>
 <div class="between sec"><h2>${ic('flower')}作りたいものをえらぼう</h2></div>${grid()}
 <div class="box between"><div><b>れんしゅうスタンプ　${days(p()).length}日</b><br><small>${level()?RANK[j-1]+'までクリア':'自分のペースで進めよう'}</small></div>${btn('カードを見る'+ic('arrow'),'rank','ghost')}</div>`
}
function rank(){
 const j=level()
 return `<h1>チャレンジカード</h1><p>できたことを記録して、5級から1級まで進もう。<br>先に記録した分も、前の級が終わると一緒に合格になるよ。</p>
 <div class="track">${ranks().map(r=>'<i class="'+(r.achieved?'hit':r.j===j?'current':'')+'"></i>').join('')}</div>
 ${ranks().map(r=>row(badge(r.name,r.achieved),r.name+'　'+goals[r.j],r.achieved?r.achievedOn+'　合格！　認定証を見る':(r.j===j?'つぎの目標　':'')+'あと'+r.missing.length+'課題','grade/'+r.j,r.j===j?'now':'')).join('')}<small>まなびたねの練習用の級です。自分で「できた！」を記録します。</small>`
}
function grade(j){
 const r=ranks()[j]
 return `${btn('‹ カードにもどる','rank','ghost')}<h1 class="noprint">${r.name}　${goals[j]}</h1>
 ${r.achieved?`<div class="center certificate">${ic('rank')}　あみもの認定証<strong>${r.name} 合格</strong>${goals[j]}<p>すべての課題ができたね！</p>${r.achievedOn}　まなびたね<br><small>おうちでの自己認定</small></div><button class="outline" data-act="print">認定証を印刷</button>`:''}
 <div class="noprint"><p>下の課題をひらいて、練習してみよう。</p>${r.cells.map(c=>row(badge(c.best>=c.need?'✓':'○',c.best>=c.need),taskLabel(c.i,c.need),(c.best>=c.need?'できた！':'れんしゅうする')+(c.i===2?'　ベスト '+c.best+'目':''),taskLink(c.i,c.need))).join('')}</div>`
}

const counter=(id,n=0)=>`<div class="counter"><b>編んだ目の数${n?'　目標 '+n+'目':''}</b><div class="row"><button class="round" aria-label="1目へらす" data-act="minus">−</button><output aria-live="polite">${saved(id)} 目</output><button class="round" aria-label="1目ふやす" data-act="plus">＋</button></div><small>1目編んだら ＋ を押してね。</small></div>`
const external='<small>おうちの人と見てね。YouTubeが別のタブで開くよ。</small>'
const list=items=>'<ol>'+items.map(s=>'<li>'+s+'</li>').join('')+'</ol>'
const saveBtn=(name='できた！')=>`<div class="actions"><button class="cta" data-act="save">${ic('check')}${name}</button><button class="outline" data-act="practice">練習だけ記録</button></div>`
function learn(i,n){
 const l=lessons[i],j=SK[i][2].indexOf(n)
 return `${btn('‹ '+RANK[j]+'の課題','grade/'+j,'ghost')}
 <section class="box"><span class="tag">${RANK[j]}　かぎ針編み</span><h1>${taskLabel(i,n)}</h1>${video(i)}${external}
 ${list(l.slice(0,3))}<b>できたかチェック</b><p>${l[3]}</p>
 ${i===2?counter(3,n)+'<small>目標の途中でも記録できるよ。前の続きなら、そのまま目を足してね。</small>':''}
 <details><summary>うまくいかないときは？</summary><p>${['肩の力をぬいてみよう。毛糸を玉から少し出すと、動かしやすくなるよ。','輪が小さくなりすぎたら、針の太いところに合わせて、少しゆるめよう。','針が通らないときは、糸を引く力を少し弱めて、輪をゆったり作ろう。','5目ごとに別の色の短い糸を通しておくと、数えなおしやすいよ。','糸を切る前に、おうちの人と動画を見て試そう。'][i]}</p></details>
 ${saveBtn(i===2?'目数を記録':'できた！')}
 ${i===2?'<div class="center"><button data-act="zero" class="ghost">カウンターを0にもどす</button></div>':''}</section>`
}
function work(i){
 let [name,sub,len,fit,finish]=projects[i]
 return `${btn('‹ 作品をえらぶ','works','ghost')}<section class="box">${photo(i,'cover')}<h2>${name}</h2><p>毛糸・かぎ針・はさみ・とじ針${i===0?'・本':''}を用意しよう。針とはさみはおうちの人と使ってね。</p>
 <details><summary>① はじめの輪を作る</summary>${list(lessons[1].slice(0,3))}${video(1)}</details>
 <h3 style="margin-top:20px">② くさり編みを続けよう</h3><p>${len}</p>${video(2)}${counter(i)}<p>${fit}</p>
 <h3>③ 仕上げよう</h3>${list([lessons[4][1],lessons[4][2],'とじ針で両はしの糸をくさりの裏に何目かくぐらせ、少し折り返してから余りを切ろう。',finish])}${video(4)}${external}
 ${saveBtn('作品ができた！')}<div class="center"><button class="ghost" data-act="zero">カウンターを0にもどす</button></div></section>`
}
function log(){
 const ds=days(p()),history=ordered(p()).reverse()
 return `<h1>わたしのきろく</h1><div class="box"><h2>${ic('log')}練習した日　${ds.length}日</h2><p>最長 ${longest(p())}日連続　・　くさり編みのベスト ${best(p(),2)||0}目</p><div class="stamps">${ds.length?ds.slice(-14).map(d=>'<span>'+ic('flower')+' '+d.slice(5).replace('-','/')+'</span>').join(''):'練習を記録すると、ここにお花が咲くよ。'}</div></div>
 <h2>これまでの練習</h2>${history.length?history.map((r,i)=>`<div class="between item"><span>${r.skill===5?projects[r.project]?.[0]||'作品づくり':SK[r.skill][0]}<small style="display:block">${r.date}　${r.type==='practice'?'練習したよ':r.skill===2?r.value+'目':'できた！'}</small></span><button data-remove="${i}" class="ghost">取り消す</button></div>`).join(''):btn('はじめてのレッスンへ',next(),'ghost')}`
}
let page='home',i=0,n=0,message='',busy=false
function render(){
 const menu=[['home','ホーム'],['rank','チャレンジカード'],['video','お手本動画'],['log','きろく']]
 const group=({grade:'rank',learn:'rank',work:'home',works:'home',success:'log'})[page]||page
 document.querySelector('nav').innerHTML=menu.map(([key,t])=>btn(ic(key)+t,key,key===group?'active':'')).join('')
 let views={home,rank,grade:()=>grade(i),learn:()=>learn(i,n),work:()=>work(i),log,
 works:()=>'<h1>作品をえらぼう</h1><p>くさり編みで作れるよ。完成したら1級の作品づくりにチェックがつくよ。</p>'+grid(),
 video:()=>'<h1>お手本動画</h1><p>'+external+'</p>'+[5,0,1,2,3,4].map(video).join('')+'<p class="muted">クロバーの道具・持ち方・作り目は、シュシュの動画の一部だよ。見たいところだけまねしてね。</p>'+btn('練習してみる',next()),
 success:()=>`<div class="box center">${photo(-1,'reward')}<h1>${message}</h1><p>練習スタンプ　${days(p()).length}日目</p><div class="actions">${btn(level()===5?'作品をえらぶ':'次の課題へ',next())}${btn('カードを見る','rank','outline')}</div>${level()?btn(RANK[level()-1]+'の認定証を見る','grade/'+(level()-1),'ghost'):''}</div>`}
 main.innerHTML=page==='home'?home():'<div class="narrow">'+views[page]()+'</div>'
 showStatus()
}
function go(path){const parts=path.split('/');page=parts[0];i=Number(parts[1]||0);n=Number(parts[2]||0);render();window.scrollTo(0,0);main.focus({preventScroll:true})}
const hasRaw=()=>!engine.data&&typeof engine.raw==='string'
function showStatus(note=''){
 warn.textContent=note||engine.reason
 const action=(act,label)=>{
  const button=document.createElement('button')
  button.className='outline'
  button.dataset.act=act
  button.textContent=label
  warn.append(button)
 }
 if(engine.pending){
  if(engine.state!=='conflict')action('retry','もう一度保存')
 }
 const exportLabel=engine.pending?.restore?'今の記録を保存する':
  hasRaw()?'元の保存値をそのまま保存する':'記録を保存する'
 document.querySelector('footer [data-act="export"]').textContent=exportLabel
 if(engine.pending||hasRaw())action('export',engine.pending&&!engine.pending.restore?'未保存分を含めて保存用ファイルを作る':exportLabel)
 if(!engine.writable&&!engine.newerVersion)action('reload','最新の記録を読み直す')
 if(!engine.newerVersion&&engine.state==='safe'&&engine.readable&&!engine.pending)action('import','ファイルから復元')
 document.querySelectorAll('[data-act="rollback"],[data-act="import"],main [data-act],main [data-remove]').forEach(el=>{
  if(['import','rollback'].includes(el.dataset.act)){
   el.hidden=engine.newerVersion
   el.disabled=el.hidden||!engine.readable||!!engine.pending||engine.state==='conflict'
  }
  else if(el.dataset.act!=='print')el.disabled=!engine.writable
 })
}
function problem(message){
 showStatus(message)
 warn.scrollIntoView({block:'center'})
}
async function update(fn){
 const res=await engine.commit(s=>{fn(profile(s),s);return s})
 if(!res.ok)problem(res.message)
 return res.ok
}
function download(){
 let raw=hasRaw()?engine.raw:null
 let data=engine.pending?.next||engine.data
 if(engine.pending?.restore){
  try{raw=engine.storage().getItem(engineKey)}
  catch{return problem('今の記録を読み取れません。')}
  data=null
  if(raw!==null){
   try{data=parse(raw);raw=null}catch{/* preserve the exact stored text */}
  }
 }
 if(raw===null&&!data)return problem('保存できる記録がありません。')
 const link=document.createElement('a')
 link.href=URL.createObjectURL(new Blob([raw??backupText(data)],{type:raw!==null?'text/plain;charset=utf-8':'application/json'}))
 link.download=raw!==null?'amimono-raw-'+today()+'.txt':'amimono-'+today()+'.json'
 link.click()
 setTimeout(()=>URL.revokeObjectURL(link.href),30000)
}
window.addEventListener('beforeunload',event=>{
 if(!engine.pending)return
 event.preventDefault()
 event.returnValue=true
})
function recordSummary(data){
 let count=0,last=''
 for(const person of data.profiles){
  count+=person.records.length
  for(const record of person.records)if(record.date>last)last=record.date
 }
 return count+'件　最後の日付 '+(last||'なし')
}
async function restore(data,title){
 if(!confirm(title+'\n記録 '+recordSummary(data)+'\n今の記録も端末に退避します。続けますか？'))return
 const result=await engine.commit(()=>data,{restore:true})
 if(result.ok){go('home');showStatus('記録を復元しました。')}
 else problem(result.message)
}
async function rollback(){
 try{
  const storage=engine.storage()
  const entries=distinctBackups(storage,storage.getItem(engineKey)).slice(0,3)
  if(!entries.length)return problem('読める退避記録がありません。')
  let choice=entries.length===1?'1':prompt('復元前にもどす（新しい順）\n'+entries.map(({raw},i)=>{
   const data=parse(raw)
   return (i+1)+'　'+recordSummary(data)
  }).join('\n')+'\n番号を選んでください。','1')
  if(choice===null)return
  choice=choice.normalize('NFKC').trim()
  if(!/^[1-3]$/.test(choice)||!entries[choice-1])return problem('一覧の番号を選んでください。')
  await restore(parse(entries[choice-1].raw),'復元前の記録にもどします。')
 }catch{problem('退避記録を読み取れません。')}
}
const picker=document.querySelector('#backup')
picker.addEventListener('change',async()=>{
 const file=picker.files[0]
 picker.value=''
 if(!file||busy||engine.newerVersion)return
 busy=true
 try{
  if(file.size>30*1024*1024)return problem('ファイルが大きすぎます。')
  await restore(readBackup(await file.text()),'ファイルの内容に入れ替えます。')
 }catch(error){problem(error.message||'壊れたファイルです。')}
 finally{busy=false}
})
window.addEventListener('storage',event=>{
 if(event.storageArea===localStorage&&(event.key===null||event.key===engineKey)){
  if(engine.external(event.newValue))showStatus()
 }
})
document.addEventListener('click',async e=>{
 const el=e.target.closest('button');if(!el||busy)return
 const {go:path,act,remove}=el.dataset
 if(path)return go(path)
 if(act==='print')return window.print()
 busy=true
 try{
 if(act==='export')return download()
 if(act==='rollback')return await rollback()
 if(act==='import')return picker.click()
 if(act==='reload'){
  if(engine.pending&&!confirm('保存できていない変更を捨てて、読み直しますか？'))return
  engine.discard()
  engine.load()
  go('home')
  return
 }
 if(act==='retry'){
  const result=await engine.retry()
  if(result.ok){render();showStatus('保存できたよ。')}
  else problem(result.message)
  return
 }
 if(remove!=null){
  const r=ordered(p()).reverse()[+remove]
  if(confirm('この記録を取り消す？ 級と練習日も計算しなおすよ。')&&await update(q=>q.records=q.records.filter(x=>x.id!==r.id)))render()
  return
 }
 const workMode=page==='work',k=workMode?i:3,count=saved(k)
 if(['plus','minus','zero'].includes(act)){
  if(act==='zero'&&count&&!confirm('数えている目を0にもどす？ 保存したベストは残るよ。'))return
  let num=act==='zero'?0:Math.min(9999,Math.max(0,count+(act==='plus'?1:-1)))
  if(await update(q=>{q.counts??={};q.counts[k]=num}))document.querySelector('output').textContent=num+' 目'
  return
 }
 const practice=act==='practice',old=level(),skill=workMode?5:i
 if(!practice&&skill===2&&!count){alert('編めた目の数を ＋ で入れてね。');return}
 let value=practice?0:skill===2?count:1
 if(await update((q,s)=>{
  const record=(skill,value,extra={})=>addRecord(s,q.id,makeRecord({skill,value,date:today(),type:practice?'practice':'count',...extra}))
  record(skill,value,workMode?{project:i}:{})
  if(workMode&&!practice&&count)record(2,count)
 })){
 message=level()>old?RANK[level()-1]+' 合格！':practice?'練習を記録したよ！':skill===2?count+'目、編めたね！':'できたね！'
 go('success')
 }
 }finally{busy=false}
})
render()

