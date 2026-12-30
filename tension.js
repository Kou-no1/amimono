import {measurement, formatLength} from './length.js'

const key = 'amimono-tension'
const valid = mm => Number.isInteger(mm) && mm >= 20 && mm <= 150
export function readLength(cm, mm) {
  const value = measurement(cm, mm)
  return valid(value) ? value : null
}

export function compare(a,b) {
  if (!valid(a) || !valid(b)) return null
  return {difference:Math.abs(b-a), widths:[a,b].map(mm=>100*mm/Math.max(a,b))}
}

const guesses = ['長くなる','短くなる','同じくらい']
const tips = [
  ['きつい','針の太いところで、輪を作ろう。'],
  ['ゆるい','指にかけた糸を、少しだけ ぴんとしよう。'],
  ['ばらばら','つまむ場所を、針の近くに動かそう。'],
  ['そろってきた','その力で、つづけてみよう！']
]
const steps = [
  {title:'いつもの力で 10目あもう',note:'れんしゅう用の毛糸を使おう。<br>Vを指で 10こ数えよう。'},
  {title:'1回目の長さは？',measure:'first'},
  {title:'1回目のくさりを ほどこう',note:'針をぬいて、玉につながる糸を<br>ゆっくり 引いてね。'},
  {title:'長さは どうなるかな？',note:'つぎは 少しゆったり あむよ。<br>あむ前に よそうしよう。',choices:guesses},
  {title:'ゆったり 10目あもう',note:'同じ毛糸と 同じ針で、<br>少し力をぬいて あんでみよう。'},
  {title:'2回目の長さは？',measure:'second'},
  {title:'同じ10目で どうなった？',pair:['first','second']},
  {title:'手もとのVは どうかな？',note:'Vの大きさと、針の動きを見よう。',choices:tips.map(t=>t[0])},
  {title:'つぎの10目で ためそう'},
  {title:'さっきのくさりは ほどこう',note:'つぎは 1本のくさりでくらべるよ。'},
  {title:'はじめの10目を あもう',note:'Vの大きさを そろえてみよう。'},
  {title:'10目のところに 印をつけよう',note:'10こ目のVに 短い色糸を通そう。'},
  {title:'さらに10目 あもう',note:'同じ力で つづけよう。<br>印のあとに Vが10こあるかな？'},
  {title:'前半の10目を はかろう',note:'はじめから 印までだよ。',measure:'front'},
  {title:'後半の10目を はかろう',note:'印から おわりまでだよ。',measure:'back'},
  {title:'前半と後半を くらべよう',pair:['front','back']}
]
const originPattern = /^(work\/[012]|learn\/2\/(5|10|20))$/
export function restorePractice(data) {
  if (typeof data?.origin !== 'string' || !originPattern.test(data.origin) ||
      !Array.isArray(data.answers) || data.answers.length >= steps.length) return null
  const ok = data.answers.every((v,k)=>{
    const s = steps[k]
    if (s.measure) return valid(v)
    if (s.choices) return Number.isInteger(v) && v>=0 && v<s.choices.length
    return v===true
  })
  if (!ok) return null
  const draft = data.draft
  const state = {origin:data.origin,answers:data.answers,exit:data.exit===true}
  if (steps[data.answers.length].measure && Array.isArray(draft) && draft.length===2 &&
      draft.every(v=>typeof v==='string' && v.length<=16)) state.draft=draft
  return state
}

function comparison(pair,values) {
  const first = pair[0]==='first'
  const labels = first ? ['1回目','2回目'] : ['前半','後半']
  const lengths = pair.map(k=>values[k])
  const {difference,widths} = compare(...lengths)
  const result = difference===0 ? '同じ長さだね。' :
    labels[1]+'のほうが '+formatLength(difference)+(lengths[1]>lengths[0]?' 長いね。':' 短いね。')
  return `<div class="compare-yarn">
    ${lengths.map((mm,i)=>`<div class="between"><span>${labels[i]}・10目</span><b>${formatLength(mm)}</b></div>
      <div class="strand" aria-hidden="true" style="width:${widths[i]}%">${'<i></i>'.repeat(10)}</div>`).join('')}
    </div><p class="difference">${result}</p>
    <p>${first?'よそうと くらべてみよう。':'印のりょうがわのVも 見くらべよう。'}</p>`
}

// Keep the lesson or project mounted, including any unsubmitted measurements.
export function installPractice({readings,fields,returnTo}) {
  const dialog=document.createElement('dialog')
  dialog.id='tension'
  dialog.setAttribute('aria-labelledby','practice-title')
  document.body.append(dialog)
  const button=(action,label,cls='outline')=>
    `<button type="button" class="${cls}" data-practice="${action}"><span>${label}</span></button>`
  let state
  function persist() {
    try {
      if(state) sessionStorage.setItem(key,JSON.stringify(state))
      else sessionStorage.removeItem(key)
    } catch { /* Continue in this dialog when storage is unavailable. */ }
  }
  function paint() {
    persist()
    const {origin,answers,exit}=state
    const work=origin.startsWith('work/')
    const index=answers.length
    const s=steps[index]
    const part=index<7?1:index<9?2:3
    const last=index===steps.length-1
    const values={}
    answers.forEach((v,j)=>{if(steps[j].measure)values[steps[j].measure]=v})
    let content=''
    if(work && index===0) content+='<p class="protect">作品のとちゅうなら、<br>作品の輪に短い色糸を通してから、針を抜こう。<br>作品は ほどかないよ。</p>'
    if(s.note) content+='<p>'+s.note+'</p>'
    if(index===8) content+='<p class="protect">'+tips[answers[7]][1]+'</p>'
    if(index===6) content+='<p>わたしのよそう　'+guesses[answers[3]]+'</p>'
    if(s.pair) content+=comparison(s.pair,values)
    if(s.measure) {
      content+='<p>引っぱらずに 机に置こう。<br>はじめのむすび目と、針の輪は 入れないよ。</p>'
    }
    const restore=work?'作品を休ませていたら、<br>作品の輪を針にもどしてから、<br>色糸を抜こう。':'れんしゅうの毛糸を かたづけよう。'
    dialog.innerHTML=`<div class="practice-tag">Vの大きさをそろえよう　${exit?'おしまい':['① 力と長さ','② Vを見る','③ 20目'][part-1]}</div>
      <h2 tabindex="-1" id="practice-title">${readings(exit?'もとにもどろう':s.title)}</h2>
      ${exit ? '<p class="protect">'+readings(restore)+'</p>'+button('close',work?'作品にもどる':'レッスンにもどる','cta')+button('stay','まだつづける','ghost') :
        readings(content)+
        (s.measure ? `<form>${fields('ten','10目の長さ')}<p role="alert"></p><button class="cta" type="submit">${steps[index+1].pair?'くらべる':'つぎへ'}</button></form>` :
         s.choices ? '<div class="choices">'+s.choices.map((c,j)=>button(j,c)).join('')+'</div>' :
         button(last?'exit':'next',last?'れんしゅうを おわる':'つぎへ','cta'))+
        '<div class="practice-nav">'+(index?button('back','‹ もどる','ghost'):'')+(last?'':button('exit','ここでおわる','ghost'))+'</div>'}
      <small>${readings('針は おうちの人と使おう。')}</small>`
    if(!exit && state.draft) {
      const {tenCm,tenMm}=dialog.querySelector('form').elements
      ;[tenCm.value,tenMm.value]=state.draft
    }
    if(!dialog.open) dialog.showModal()
    dialog.scrollTop=0
    dialog.querySelector('h2').focus({preventScroll:true})
  }
  function advance(value) {
    delete state.draft
    state.answers.push(value)
    paint()
  }
  document.addEventListener('click',event=>{
    const open=event.target.closest('[data-tension]')
    if(!open)return
    state??={origin:open.dataset.tension,answers:[],exit:false}
    paint()
  })
  dialog.addEventListener('click',event=>{
    // Rendering the next step detaches the clicked button before document handlers run.
    event.stopPropagation()
    const action=event.target.closest('[data-practice]')?.dataset.practice
    if(!action)return
    if(action==='close'){
      state=null
      persist()
      dialog.close()
      dialog.replaceChildren()
      return
    }
    if(action==='next')return advance(true)
    if(action==='back'){
      delete state.draft
      const previous=state.answers.pop()
      if(steps[state.answers.length].measure){
        state.draft=[String(Math.floor(previous/10)),String(previous%10)]
      }
    }
    else if(action==='exit')state.exit=true
    else if(action==='stay')state.exit=false
    else return advance(Number(action))
    paint()
  })
  function requestExit(event) {
    event.preventDefault()
    if(!state || state.exit)return
    state.exit=true
    paint()
  }
  // Repeated native dismissals can produce a non-cancelable cancel event.
  document.addEventListener('keydown',event=>{
    if(dialog.open && event.key==='Escape' && !event.isComposing)requestExit(event)
  },true)
  dialog.addEventListener('cancel',requestExit)
  dialog.addEventListener('close',()=>{
    // Only the explicit return button clears state before closing.
    if(state && !dialog.open)paint()
  })
  dialog.addEventListener('submit',event=>{
    event.preventDefault()
    const form=event.target
    const {tenCm,tenMm}=form.elements
    const mm=readLength(tenCm.value,tenMm.value)
    if(mm!==null)return advance(mm)
    form.querySelector('[role=alert]').textContent='はかりなおしてみよう。2〜15cmだよ。mmは0〜9で入れてね。'
    const input=/^0*[0-9]?$/.test(tenMm.value.normalize('NFKC').trim())?tenCm:tenMm
    input.setAttribute('aria-invalid','true')
    input.focus()
  })
  dialog.addEventListener('input',event=>{
    const form=event.target.form
    const {tenCm,tenMm}=form.elements
    state.draft=[tenCm.value,tenMm.value]
    persist()
    form.querySelector('[role=alert]').textContent=''
    form.querySelector('[aria-invalid]')?.removeAttribute('aria-invalid')
  })
  try {state=restorePractice(JSON.parse(sessionStorage.getItem(key)))} catch { /* Start fresh. */ }
  if(state){
    returnTo(state.origin)
    document.querySelector('[data-tension]')?.focus()
    paint()
  }
}
