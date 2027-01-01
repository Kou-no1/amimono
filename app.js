import {installRescue,rescueEntry} from './rescue.js'
import {installPractice} from './tension.js'
import {measurement, prediction, targetLength, stitchGoal, formatLength, tensTable, bounds, invalidMeasure, goalReason} from './length.js'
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
 ['タッセルしおり','本の長さに合わせよう','本の高さより3cm長くなるまであもう。','本に当てて、上下から少し出るか見よう。','毛糸を12cmずつ5本切り、そろえて半分に折るよ。折った輪をしおりの端の目に通し、その輪に束の先を全部くぐらせて引こう。ふさの長さをそろえたら完成！'],
 ['ふんわりリボン','ちょうむすびにちょうせん','まずは35cmくらい。糸を切る前にちょうむすびをためそう。','左右の輪を作れる長さにしよう。','ひもの両端を交差させ、片方を下から通してひと結び。左右に輪を作り、輪どうしを同じように結ぼう。左右を少しずつ引いて大きさをそろえてね。'],
 ['ブレスレット','手首に合わせて作ろう','手首をゆったり一周する長さに、ちょう結び用の20cmを足してあもう。','むすび目を作る分の長さも残っているかな？','おうちの人と、指が2本入るくらいゆるくちょう結びしよう。すぐに外せるか確かめてね。運動やねるときは外そう。']
]
const videos=[
 ['糸とかぎ針の持ち方','MT5435DAAxY&t=92s','クロバー　1:32〜'],
 ['はじめの輪（作り目）','MT5435DAAxY&t=143s','クロバー　2:23〜'],
 ['くさり編みをゆっくり見る','HrkOh2xVPa8','sakura.crochet'],
 ['くさり編みの形を見てみよう','DYM2qsUIuJI','フェリシモ クチュリエ'],
 ['糸のしまつの基本','9KDW4ykzpfM','クロバー'],
 ['道具と毛糸の選び方','MT5435DAAxY&t=44s','クロバー　0:44〜']
]
// A step is one action (or one check); changing steps never changes storage.
const lessons=[
 ['好きな色の毛糸をえらぼう。','毛糸のラベルに合うかぎ針を用意。','えんぴつを持つ手で、針を軽く持とう。','反対の人さし指に糸をかけよう。','力をぬいて、糸を少しずつ送ろう。'],
 ['糸のはしを15cmくらい残そう。','玉につながる糸を上にして輪を作ろう。','輪から玉につながる糸を引き出そう。','新しい輪にかぎ針を入れよう。','下のむすび目をそっとしめよう。','玉の糸を引き、輪を針に合わせよう。','針がするっと動くかたしかめよう。'],
 ['輪に針を入れよう。','むすび目を親指と中指でつまもう。','玉の糸を針のくぼみにかけよう。','針先を少し下にして、糸を輪から出そう。','1目あんだら＋を1回おそう。','つまむ場所を針の近くへずらそう。','同じ動きで、くさりをのばそう。','Vの形を数えよう。針の輪は数えないよ。','はじめのむすび目も数えないよ。'],
 ['くさりを引っぱらず、机に置こう。','Vがならんだほうを上にしよう。','針のすぐ下から、Vを指で数えよう。','針の輪とはじめのむすび目は数えないよ。','Vを10こ見つけられたかな？'],
 ['あみ終わる長さかたしかめよう。','おうちの人と糸を15cm残して切ろう。','最後の輪を針で大きくのばそう。','切った糸の先を輪から引きぬこう。','糸の先を軽く引いてとめよう。','そっと引いてもほどけないかな？']
]
const hints=['肩の力をぬこう。糸を少し出してね。','輪が小さいときは、針の太いところに合わせて、少しゆるめよう。','針が通らないときは、針の太いところに合わせて、輪をゆるめよう。','5目ごとに短い色糸を通してね。','糸を切る前に、おうちの人と見よう。']
const safety='針とはさみは、おうちの人と使おう。'
const finishSteps=['おうちの人と糸を15cm残して切ろう。','最後の輪を針でのばそう。','切った糸の先を輪から引きぬこう。','糸の先を軽く引いてとめよう。','とじ針で両はしの糸を裏へ通そう。','少しおり返して、余った糸を切ろう。']
const workSteps=[
 ['毛糸を12cmずつ5本切ろう。','そろえて半分におろう。','輪をしおりのはしの目に通そう。','輪に糸の先を全部くぐらせよう。','糸を引き、ふさの長さをそろえよう。'],
 ['ひもの両はしを交差させよう。','片方を下から通してひとむすび。','左右に輪を作ろう。','輪どうしを同じようにむすぼう。','少しずつ引き、大きさをそろえよう。'],
 ['おうちの人とゆるくちょうむすび。','指が2本入るかたしかめよう。','すぐに外せるかたしかめよう。','運動やねるときは外そう。']
]
const goals=['はじめの輪を作ろう','くさり編みを5目','10目編んで数えよう','20目編んで糸をとめよう','好きな作品を完成させよう']
// Only child-facing instructional text gets reading aids; the certificate stays unchanged.
const readings={
 '目安':'めやす',
 'かぎ針':'かぎばり','とじ針':'とじばり','編み':'あみ','編む':'あむ','編ん':'あん','編め':'あめ',
 '針先':'はりさき','針':'はり','輪':'わ','練習':'れんしゅう','記録':'きろく','課題':'かだい',
 '認定証':'にんていしょう','印刷':'いんさつ','印':'しるし','抜':'ぬ','作品':'さくひん','合格':'ごうかく','級':'きゅう',
 '続け':'つづけ','仕上げ':'しあげ','動画':'どうが','左右':'さゆう','交差':'こうさ',
 '確認':'かくにん','机':'つくえ','肩':'かた','反対':'はんたい','裏':'うら','余った':'あまった',
 '好き':'すき','残':'のこ','最後':'さいご','完成':'かんせい','結び':'むすび','結ぶ':'むすぶ',
 '選び':'えらび','選ぶ':'えらぶ','目標':'もくひょう','基本':'きほん','一周':'いっしゅう',
 '別':'べつ','開く':'ひらく','目数':'めかず','手順':'てじゅん','用意':'ようい','親指':'おやゆび',
 '人さし指':'ひとさしゆび','中指':'なかゆび','手首':'てくび','運動':'うんどう','両はし':'りょうはし',
 '片方':'かたほう','力をぬく':'ちからをぬく','取り消す':'とりけす','置こう':'おこう'
}
const readingPattern=new RegExp(Object.keys(readings).sort((a,b)=>b.length-a.length).join('|'),'g')
const childText=t=>t.replace(readingPattern,word=>'<ruby>'+word+'<rt>'+readings[word]+'</rt></ruby>')
const video=i=>{let [name,url,author]=videos[i];return `<a class="video" href="https://www.youtube.com/watch?v=${url}" target="_blank" rel="noopener noreferrer">${ic('video')}<span>${childText(name)}<small>YouTube ・ ${author}</small></span>${ic('link')}</a>`}
const btn=(text,go,cls='cta')=>`<button class="${cls}" data-go="${go}">${text}</button>`
const photo=(i,cls='')=>`<img class="${cls}" src="./craft${i+1}.webp" alt="">`
const tasks=(j)=>ranks()[j].cells.filter(c=>c.need>(SK[c.i][2][j-1]||0))
const completed=i=>p().records.some(r=>r.skill===5&&r.value&&r.project===i)
const taskLink=(i,n)=>i===5?'works':'learn/'+i+'/'+n
const skillNames=['糸とかぎ針を持つ','はじめの輪を作る','くさりあみ','Vの形を10こ数える','さいごの糸をとめる','作品をひとつ作る']
const taskLabel=(i,n)=>i===2?'くさりあみを'+n+'目':skillNames[i]
const next=()=>{let t=ranks()[level()]?.missing[0];return t?taskLink(t.i,t.need):'works'}
const label=(j)=>j<5?RANK[j]+' にチャレンジ':'1級 クリア！'
const row=(left,title,detail,to,cls='')=>btn(`${left}<span>${title}<small>${detail}</small></span>${ic('arrow')}`,to,'item '+cls)
const badge=(x,done)=>`<span class="number ${done?'done':''}">${done?ic('check'):x}</span>`
const saved=i=>{const v=p().counts?.[i];return Number.isInteger(v)&&v>=0&&v<=9999?v:0}
function grid(){return `<div class="grid">${projects.map(([title,sub],i)=>btn(`${photo(i)}${completed(i)?'<span class="tag">✓ <ruby>完成<rt>かんせい</rt></ruby></span>':saved(i)?'<span class="tag">'+saved(i)+'目</span>':''}<div class="between"><span><strong>${childText(title)}</strong><small>${childText(sub)}</small></span><span class="arrow">${ic('arrow')}</span></div>`,'work/'+i,'card')).join('')}</div>`}
function home(){
 const resumed=p().records.length>0||Object.values(p().counts||{}).some(v=>v>0)
 return `<section class="play-hero">
 <div class="hero-yarn" aria-hidden="true"><span class="yarn-ball">🧶</span><span class="hero-chain">${Array.from({length:6},(_,j)=>'<span style="--delay:'+j+'">V</span>').join('')}</span></div>
 ${btn('<span>'+(resumed?'つづきから':'いっしょに<ruby>編<rt>あ</rt></ruby>む')+'</span>'+ic('arrow'),next(),'cta play-start')}
 </section>
 <div class="between sec"><h2>${ic('flower')}作りたいものをえらぼう</h2></div>${grid()}
 <div class="box between"><div><b>れんしゅうスタンプ　${days(p()).length}日</b><br><small>${level()?childText(RANK[level()-1])+'までクリア':'自分のペースで進もう'}</small></div>${btn('カードを見る'+ic('arrow'),'rank','ghost')}</div>`
}
function rank(){
 const j=level()
 return `<h1>チャレンジカード</h1>
 <div class="track">${ranks().map(r=>'<i class="'+(r.achieved?'hit':r.j===j?'current':'')+'"></i>').join('')}</div>
 ${ranks().map(r=>row(badge(childText(r.name),r.achieved),childText(r.name+'　'+goals[r.j]),childText(r.achieved?r.achievedOn+'　合格！　認定証を見る':(r.j===j?'つぎの目標　':'')+'あと'+r.missing.length+'課題'),'grade/'+r.j,r.j===j?'now':'')).join('')}`
}
function grade(j){
 const r=ranks()[j]
 return `${btn('‹ カードにもどる','rank','ghost')}<h1 class="noprint">${childText(r.name+'　'+goals[j])}</h1>
 ${r.achieved?`<div class="center certificate">${ic('rank')}　あみもの認定証<strong>${r.name} 合格</strong>${goals[j]}<p>すべての課題ができたね！</p>${r.achievedOn}　まなびたね<br><small>おうちでの自己認定</small></div><button class="outline" data-act="print"><span>${childText("認定証を印刷")}</span></button>`:''}
 <div class="noprint"><p>${childText("下の課題をひらいて、練習してみよう。")}</p>${r.cells.map(c=>row(badge(c.best>=c.need?'✓':'○',c.best>=c.need),childText(taskLabel(c.i,c.need)),(c.best>=c.need?'できた！':'れんしゅうする')+(c.i===2?'　ベスト '+c.best+'目':''),taskLink(c.i,c.need))).join('')}</div>`
}

const CHAIN_LIMIT=30
function chain(count,animate=false){
 const first=Math.max(1,count-CHAIN_LIMIT+1)
 return `<div class="chain-window" aria-hidden="true" data-total="${count}">
 ${first>1?'<span class="chain-ellipsis">…</span>':''}
 ${Array.from({length:Math.min(count,CHAIN_LIMIT)},(_,offset)=>{
  const number=first+offset
  return '<span class="chain-stitch'+(number%10===0?' tenth':'')+(animate&&number===count?' newest':'')+'" data-number="'+number+'">V'+(number%10===0?'<span class="chain-mark">'+number+'</span>':'')+'</span>'
 }).join('')}
 ${count===0?'<span class="chain-empty">＋で くさりが のびるよ</span>':''}
 </div>`
}
const counterTitle=(count,goal)=>'<span>あんだ目の数</span>'+(goal?'<span class="counter-goal">目あて '+goal+'目（'+(count>=goal?'たっせい！':'あと '+(goal-count)+'目')+'）</span>':'')
const counter=(id,n=0)=>`<div class="counter"><b>${counterTitle(saved(id),n)}</b><div class="row"><button class="round" aria-label="1目へらす" data-act="minus">−</button><output aria-live="polite" aria-atomic="true">${saved(id)} 目</output><span class="goal-notice" role="status"></span><button class="round" aria-label="1目ふやす" data-act="plus">＋</button></div>${chain(saved(id))}<small>1目あんだら ＋ をおそう。</small></div>`
const external='<small class="video-note">'+childText('おうちの人と見てね。YouTubeが別のタブで開くよ。')+'</small>'
const list=items=>'<ol>'+items.map(s=>'<li>'+childText(s)+'</li>').join('')+'</ol>'
const saveBtn=(name='できた！')=>`<div class="actions"><button class="cta" data-act="save">${ic('check')}<span>${childText(name)}</span></button><button class="outline" data-act="practice"><span>${childText("練習だけ記録")}</span></button></div>`
// Records are keyed by skill, not the target grade. Practice records count as prior experience.
function lessonSave(i,n){
 const count=saved(3),chainLesson=i===2
 const visible=step===lessons[i].length-1||p().records.some(r=>r.skill===i)||(chainLesson&&count>=n)
 return visible?saveBtn(chainLesson&&count<n?'目数を記録':'できた！'):''
}
const practiceEntry=origin=>`<button type="button" class="outline practice-entry" data-tension="${origin}">Vの大きさをそろえよう</button>`
function learn(i,n){
 const l=lessons[i],j=SK[i][2].indexOf(n),last=step===l.length-1
 return `${btn('‹ カードにもどる','grade/'+j,'ghost')}
 <section class="box lesson"><h1>${childText(taskLabel(i,n))}</h1>
 <div class="step-progress" aria-label="手順 ${step+1} / ${l.length}"><span>${step+1} / ${l.length}</span><div class="track">${l.map((_,k)=>'<i class="'+(k<step?'hit':k===step?'current':'')+'"></i>').join('')}</div></div>
 <h2 class="step-instruction" tabindex="-1">${childText(l[step])}</h2>
 ${i===2?counter(3,n):''}
 <div class="step-nav"><button class="outline" data-step="-1" ${step===0?'disabled':''}>‹ もどる</button>${last?'':'<button class="cta" data-step="1">つぎ ›</button>'}</div>
 ${i===2?practiceEntry("learn/2/"+n):""}
 <div class="lesson-records">${lessonSave(i,n)}</div>
 <a class="outline lesson-video" href="https://www.youtube.com/watch?v=${videos[i][1]}" target="_blank" rel="noopener noreferrer">${ic('video')} <span>${childText("動画を見る")}<small> ${videos[i][2]}</small></span> ${ic('link')}</a>
 ${external}
 <details><summary>こまったとき</summary><p>${childText(hints[i])}</p>${i===2?rescueEntry('lesson'):''}</details>
 <small class="safety">${childText(safety)}</small>
 ${i===2?'<div class="center"><button data-act="zero" class="ghost">目の数を0にもどす</button></div>':''}</section>`
}
// A project's temporary estimate never enters the record or backup model.
const lengthPlans = new Map()
const lengthKey = project => 'amimono-length-' + project
function planFor(project) {
  if (lengthPlans.has(project)) return lengthPlans.get(project)
  let plan = {}
  try {
    const data = JSON.parse(sessionStorage.getItem(lengthKey(project)))
    // Only use validated numeric fields, and recompute derived values.
    const invalid = data && invalidMeasure(project, data.sample, data.size)
    if (invalid) plan = {invalid}
    else if (data) {
      const target = targetLength(project, data.size)
      const goal = stitchGoal(target, data.sample)
      plan = {sample:data.sample, size:project===1 ? null : data.size, target}
      if (Number.isInteger(data.guess) && prediction(data.guess)) {
        plan.guess = data.guess
        if (data.goal === goal) plan.goal = goal
      }
    }
  } catch { /* Private browsing may block sessionStorage. */ }
  lengthPlans.set(project, plan)
  return plan
}
function setPlan(project, plan) {
  lengthPlans.set(project, plan)
  try {
    if (plan.sample) sessionStorage.setItem(lengthKey(project), JSON.stringify(plan))
    else sessionStorage.removeItem(lengthKey(project))
  } catch { /* Keep the in-memory plan for this page. */ }
}

const lengthButton = (action,label,cls='outline') =>
  `<button type="button" class="${cls}" data-length="${action}"><span>${childText(label)}</span></button>`
function lengthFields(key, title, mm) {
  return `<fieldset><legend>${childText(title)}</legend>
    <label><input inputmode="numeric" name="${key}Cm" value="${mm ? Math.floor(mm/10) : ''}"> cm</label>
    <label><input inputmode="numeric" name="${key}Mm" value="${mm ? mm%10 : ''}"> mm</label>
  </fieldset>`
}
function measureForm(project, plan) {
  return `<h3 tabindex="-1">10目の長さを はかろう</h3>
    <div class="measure-art" role="img" aria-label="くさりを引っぱらずに置いて、はじめの10目をものさしの0からはかる図">
      <div aria-hidden="true">${'<i>V</i>'.repeat(10)}</div>
      <div class="ruler" aria-hidden="true">0</div>
    </div>
    <p>引っぱらずに おいてね。<br>はじめの10目を 0からはかろう。</p>
    ${lengthFields('sample','10目の長さ',plan.sample)}
    ${project===1 ? '' : project===0 ? lengthFields('size','本の高さ',plan.size)
      : childText('<p>おうちの人と、手首に毛糸を<br>ゆったりと一周させよう。<br>その毛糸を ものさしに当てよう。</p>') +
        lengthFields('size','手首に回した毛糸の長さ',plan.size)}
    <small>たとえば、4.5cm は 4cm 5mm だよ。</small>
    <button type="submit" class="cta">つぎへ ${ic('arrow')}</button>`
}
function guessForm(project, plan) {
  const rule = project===1 ? 'リボンは 35cm くらい' :
    (project===0 ? '本の高さ ' : '毛糸の長さ ') + formatLength(plan.size) + (project===0 ? ' ＋ 3cm' : ' ＋ 20cm')
  return `<h3 tabindex="-1">何目あむか よそうしよう</h3>
    <p>10目で ${formatLength(plan.sample)} だね。</p>
    <div class="aim">${rule}<strong>目あての長さ　${formatLength(plan.target)}</strong></div>
    <label class="guess">わたしのよそう <input name="guess" inputmode="numeric" value="${plan.guess || ''}"> 目</label>
    <button type="submit" class="cta">10目ずつの表を見る</button>
    ${lengthButton('measure','はかりなおす','ghost')}`
}
function tableView(plan) {
  const rows = tensTable(plan.target,plan.sample)
  return `<h3 tabindex="-1">10目ずつの表</h3>
    <p>わたしのよそう　${plan.guess}目</p>
    <div class="aim"><strong>目あての長さ　${formatLength(plan.target)}</strong></div>
    <p>目あての長さの すぐ近くは どれかな？</p>
    <table><thead><tr><th scope="col">目の数</th><th scope="col">くさりの長さ</th></tr></thead>
    <tbody>${rows.map(({stitches,mm},index) =>
      (index && stitches > rows[index-1].stitches+10 ? '<tr><td colspan="2">…</td></tr>' : '') +
      `<tr data-stitches="${stitches}"><th scope="row">${stitches}目</th><td><button type="button" data-length="compare" aria-pressed="false">${formatLength(mm)}</button></td></tr>`
    ).join('')}</tbody></table>
    <div class="comparison" role="status"></div>
    <div hidden>${lengthButton('reveal','目安を見る','cta')}</div>
    ${lengthButton('guess','よそうをかえる','ghost')}`
}
function intervalText(plan) {
  const {target,sample} = plan
  const {lower:below,upper} = bounds(target,sample)
  if (below===upper) return '表の '+below+'目と 同じ長さだね。'
  if (!below) return '10目より 短いね。'
  return below+'目と '+upper+'目の 間だね。'
}
function goalView(project, plan, count) {
  return `<h3 tabindex="-1">${childText('目安は だいたい '+plan.goal+'目')}</h3>
    <p>わたしのよそう　${plan.guess}目<br>目あての長さ　${formatLength(plan.target)}</p>
    <p class="goal-reason">${goalReason(plan.target,plan.sample)}</p>
    <p>糸の太さや あむ力で<br>長さは かわるよ。</p>
    <div class="fit">${fitText(project, plan, count)}</div>
    ${lengthButton('table','表にもどる','ghost')}
    ${lengthButton('measure','はかりなおす','ghost')}`
}
function fitText(project, plan, count) {
  if (count < plan.goal) return '上の ＋ で つづきをあもう。'
  return childText(['本に当てて、上下から少し出るかな？','糸を切る前に、ちょうむすびをためそう。','おうちの人と手首に合わせよう。指が2本入るかな？'][project] +
    ' 短かったら、もう少しあもう。')
}
function lengthView(project, count, mode) {
  const plan = planFor(project)
  if (count < 10 && !plan.sample) return '<div class="first-ten">まずは10目。長さをはかってみよう。</div>'
  if (mode==='measure' || !plan.sample) return measureForm(project,plan)
  if (mode==='guess' || !plan.guess) return guessForm(project,plan)
  if (mode==='table' || !plan.goal) return tableView(plan)
  return goalView(project,plan,count)
}

function showLength(mode) {
  const form = main.querySelector('.length-plan')
  form.innerHTML = lengthView(i,saved(i),mode)
  const title = form.querySelector('h3')
  title?.focus({preventScroll:true})
  const spot = planFor(i).goal && !mode ? main.querySelector('.counter') : form
  spot.scrollIntoView({block:'start'})
}
function lengthError(form, field, message) {
  const input = form.elements[field]
  const error = document.createElement('p')
  error.id = 'length-error'
  error.role = 'alert'
  error.textContent = message
  input.setAttribute('aria-invalid','true')
  input.setAttribute('aria-describedby',error.id)
  form.querySelector('[type=submit]').before(error)
  input.focus()
}
function remeasure(form, key) {
  const range = key==='sample' ? '2〜15cm' : i===0 ? '5〜45cm' : '8〜25cm'
  const mm = form.elements[key+'Mm'].value.normalize('NFKC').trim()
  const field = key + (mm && !/^0*[0-9]$/.test(mm) ? 'Mm' : 'Cm')
  lengthError(form,field,'はかりなおしてみよう。'+range+'で入れてね。')
}
function checkRestoredMeasure() {
  if (page!=='work') return
  const plan = planFor(i)
  const form = main.querySelector('.length-plan')
  if (plan.invalid && form.elements.sampleCm) {
    remeasure(form,plan.invalid)
    setPlan(i,{})
  }
}
function clearLengthError(form) {
  form.querySelector('#length-error')?.remove()
  for (const input of form.querySelectorAll('[aria-invalid]')) {
    input.removeAttribute('aria-invalid')
    input.removeAttribute('aria-describedby')
  }
}
main.addEventListener('input', event => {
  if (event.target.form?.matches('.length-plan')) clearLengthError(event.target.form)
})
main.addEventListener('submit', event => {
  const form = event.target
  if (!form.matches('.length-plan')) return
  event.preventDefault()
  clearLengthError(form)
  const value = name => form.elements[name].value
  if (form.elements.guess) {
    const guess = prediction(value('guess'))
    if (!guess) return lengthError(form,'guess','1〜9999の数を入れてね。小数は使えないよ。')
    const {sample,size,target} = planFor(i)
    setPlan(i,{sample,size,target,guess})
  } else {
    const read = key => measurement(value(key+'Cm'),value(key+'Mm'))
    const sample = read('sample'), size = i===1 ? null : read('size')
    const invalid = invalidMeasure(i,sample,size)
    if (invalid) return remeasure(form,invalid)
    const target = targetLength(i,size)
    if (!stitchGoal(target,sample)) return lengthError(form,'sampleCm','10000目いじょうになるよ。入れた長さをたしかめよう。')
    setPlan(i,{sample,size,target})
  }
  main.querySelector('.counter b').innerHTML = counterTitle(saved(i),0)
  const notice = main.querySelector('.goal-notice')
  notice.textContent = ''
  delete notice.dataset.announced
  showLength()
})
function lengthAction(button) {
  const action = button.dataset.length, plan = planFor(i)
  if (action==='compare') {
    const form = button.form
    form.querySelectorAll('[aria-pressed]').forEach(el=>el.setAttribute('aria-pressed',String(el===button)))
    const {lower,upper} = bounds(plan.target,plan.sample)
    const chosen = Number(button.closest('tr').dataset.stitches)
    const near = chosen===lower || chosen===upper
    for (const row of form.querySelectorAll('tbody tr[data-stitches]')) {
      const stitches = Number(row.dataset.stitches)
      row.classList.toggle('near',near && (stitches===lower || stitches===upper))
    }
    form.querySelector('.comparison').textContent = near ? intervalText(plan)
      : chosen < lower ? '目あてより短いね' : '目あてより長いね'
    form.querySelector('[data-length=reveal]').parentElement.hidden = !near
    return
  }
  if (action==='reveal') {
    if (button.parentElement.hidden) return
    const goal = stitchGoal(plan.target,plan.sample)
    setPlan(i,{...plan,goal})
    main.querySelector('.counter b').innerHTML = counterTitle(saved(i),goal)
    showLength()
    return
  }
  showLength(action)
}
function refreshLength(project, before, count, reset) {
  const form = main.querySelector('.length-plan')
  if (reset) setPlan(project,{})
  const plan = planFor(project)
  if (reset || (!plan.sample && (before<10)!==(count<10))) {
    form.innerHTML = lengthView(project,count)
    checkRestoredMeasure()
  }
  const fit = form.querySelector('.fit')
  if (fit && (before<plan.goal)!==(count<plan.goal)) fit.innerHTML = fitText(project,plan,count)
  return plan.goal || 0
}


function work(i){
 let [name,sub,len,fit]=projects[i]
 return `${btn(childText('‹ 作品をえらぶ'),'works','ghost')}<section class="box">${photo(i,'cover')}<h2>${name}</h2><p>${childText("毛糸・かぎ針・はさみ・とじ針"+(i===0?"・本":"")+"を用意しよう。針とはさみはおうちの人と使ってね。")}</p>
 <details><summary>${childText("① はじめの輪を作る")}</summary>${list(lessons[1])}${video(1)}</details>
 <h3 style="margin-top:20px">${childText("② くさり編みを続けよう")}</h3><p>${childText(len)}</p>${video(2)}${counter(i,planFor(i).goal)}
 <form class="length-plan" aria-label="長さと目の数" autocomplete="off">${lengthView(i,saved(i))}</form>
 ${practiceEntry("work/"+i)}
 ${rescueEntry("work")}
 <p class="fit-tip${i===0?" book-tip":""}">${childText(fit)}</p>
 <h3>${childText("③ 仕上げよう")}</h3>${list([...finishSteps,...workSteps[i]])}${video(4)}${external}
 ${saveBtn('作品ができた！')}<div class="center"><button class="ghost" data-act="zero">カウンターを0にもどす</button></div></section>`
}
function log(){
 const ds=days(p()),history=ordered(p()).reverse()
 return `<h1>わたしのきろく</h1><div class="box"><h2>${ic('log')}れんしゅうした日　${ds.length}日</h2><p>一番長く ${longest(p())}日つづけた　・　くさりあみのベスト ${best(p(),2)||0}目</p><div class="stamps">${ds.length?ds.slice(-14).map(d=>'<span>'+ic('flower')+' '+d.slice(5).replace('-','/')+'</span>').join(''):childText('れんしゅうを記録すると、ここにお花がさくよ。')}</div></div>
 <h2>これまでのれんしゅう</h2>${history.length?history.map((r,i)=>`<div class="between item"><span>${childText(r.skill===5?projects[r.project]?.[0]||'作品づくり':skillNames[r.skill])}<small style="display:block">${r.date}　${r.type==='practice'?'れんしゅうしたよ':r.skill===2?r.value+'目':'できた！'}</small></span><button data-remove="${i}" class="ghost"><span>${childText("取り消す")}</span></button></div>`).join(''):btn('はじめてのレッスンへ',next(),'ghost')}`
}
let page='home',i=0,n=0,step=0,message='',busy=false,shownStitchHint=false
function render(){
 const menu=[['home','ホーム'],['rank','チャレンジカード'],['video','お手本動画'],['log','きろく']]
 const group=({grade:'rank',learn:'rank',work:'home',works:'home',success:'log'})[page]||page
 document.querySelector('nav').innerHTML=menu.map(([key,t])=>btn(ic(key)+'<span>'+childText(t)+'</span>',key,key===group?'active':'')).join('')
 let views={home,rank,grade:()=>grade(i),learn:()=>learn(i,n),work:()=>work(i),log,
 works:()=>'<h1>'+childText('作品をえらぼう')+'</h1><p>くさりあみで作ろう。</p>'+grid(),
 video:()=>'<h1>'+childText('お手本動画')+'</h1><p>'+external+'</p>'+[5,0,1,2,3,4].map(video).join('')+'<p class="muted">'+childText('クロバーの道具・持ち方・作り目は、シュシュの動画の一部だよ。見たいところだけまねしてね。')+'</p>'+btn(childText('練習してみる'),next()),
 success:()=>`<div class="box center">${photo(-1,'reward')}<h1>${childText(message)}</h1><p>れんしゅうスタンプ　${days(p()).length}日目</p><div class="actions">${btn(childText(level()===5?'作品をえらぶ':'次の課題へ'),next())}${btn('カードを見る','rank','outline')}</div>${level()?btn(childText(RANK[level()-1]+'の認定証を見る'),'grade/'+(level()-1),'ghost'):''}</div>`}
 main.innerHTML=page==='home'?home():'<div class="narrow">'+views[page]()+'</div>'
 showStatus()
}
function maybeShowStitchHint(before,after){
 if(before===0&&after===1&&!shownStitchHint){
  shownStitchHint=true
  document.querySelector('#stitch-hint').showModal()
 }
}
function go(path){const parts=path.split('/');page=parts[0];i=Number(parts[1]||0);n=Number(parts[2]||0);step=0;render();window.scrollTo(0,0);main.focus({preventScroll:true});checkRestoredMeasure()}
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
 const {go:path,act,remove,step:direction}=el.dataset
 if(el.dataset.tension)return
 if(el.dataset.length)return lengthAction(el)
 if(el.type==='submit'&&el.form?.matches('.length-plan'))return
 if(direction&&page==='learn'){step=Math.max(0,Math.min(lessons[i].length-1,step+Number(direction)));render();main.querySelector('.step-instruction').focus({preventScroll:true});return}
 if(act==='close-hint'){document.querySelector('#stitch-hint').close();return}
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
  const firstCount=engine.pending&&!engine.pending.restore&&[0,1,2,3].some(k=>saved(k)===0&&profile(engine.pending.next).counts?.[k]===1)
  const result=await engine.retry()
  if(result.ok){render();showStatus('保存できたよ。');if(firstCount)maybeShowStitchHint(0,1)}
  else problem(result.message)
  return
 }
 if(remove!=null){
  const r=ordered(p()).reverse()[+remove]
  if(confirm('このきろくを取り消す？ きゅうとれんしゅう日も計算しなおすよ。')&&await update(q=>q.records=q.records.filter(x=>x.id!==r.id)))render()
  return
 }
 const workMode=page==='work',k=workMode?i:3,count=saved(k)
 if(['plus','minus','zero'].includes(act)){
  if(act==='zero'&&count&&!confirm('数えている目を0にもどす？ きろくしたベストはのこるよ。'))return
  let num=act==='zero'?0:Math.min(9999,Math.max(0,count+(act==='plus'?1:-1)))
  if(await update(q=>{q.counts??={};q.counts[k]=num})){
   const counterEl=main.querySelector('.counter')
   counterEl.querySelector('output').textContent=num+' 目'
   counterEl.querySelector('.chain-window').outerHTML=chain(num,num>count)
   const goal=workMode?refreshLength(i,count,num,act==='zero'):n
   counterEl.querySelector('b').innerHTML=counterTitle(num,goal)
   // Keep the running remainder and fit advice out of the live announcement.
   const notice=counterEl.querySelector('.goal-notice')
   if(act==='zero')delete notice.dataset.announced
   if(goal && count<goal && num>=goal && !notice.dataset.announced){
    notice.textContent='目あてに とどいたよ！'
    notice.dataset.announced='true'
   }else if(notice.textContent)notice.textContent=''
   if(page==='learn'){
    main.querySelector('.lesson-records').innerHTML=lessonSave(i,n)
    main.querySelectorAll('.lesson-records [data-act]').forEach(button=>button.disabled=!engine.writable)
   }
   maybeShowStitchHint(count,num)
  }
  return
 }
 const practice=act==='practice',old=level(),skill=workMode?5:i
 if(!practice&&skill===2&&!count){alert('あめた目の数を ＋ で入れてね。');return}
 let value=practice?0:skill===2?count:1
 if(await update((q,s)=>{
  const record=(skill,value,extra={})=>addRecord(s,q.id,makeRecord({skill,value,date:today(),type:practice?'practice':'count',...extra}))
  record(skill,value,workMode?{project:i}:{})
  if(workMode&&!practice&&count)record(2,count)
 })){
 message=level()>old?RANK[level()-1]+' 合格！':practice?'れんしゅうを記録したよ！':skill===2?count+'目、編めたね！':'できたね！'
 go('success')
 }
 }finally{busy=false}
})
render()

installPractice({readings:childText,fields:lengthFields,returnTo:go})
installRescue(main,childText)
