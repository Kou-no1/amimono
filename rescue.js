const fixes = [
  ['針が通らない', 'かぎ針を そっと持ち上げて、輪を大きくしよう。', '輪を針の太いところに合わせよう。'],
  ['糸が引っかかる', '針先を少し下に向けよう。', 'ゆっくり引き抜こう。'],
  ['Vが見つからない', 'くさりを机に置こう。', 'Vがならんだ面を上にしよう。'],
  ['何目か分からない', 'はじめのむすび目と針の輪は数えないよ。', '5目ごとに色糸を通そう。'],
  ['あみすぎた', '針を抜こう。', '玉の糸をそっと引いて、1目ほどこう。', '輪に針をもどそう。'],
  ['針が外れた', '残っている輪に、針をそっともどそう。', '輪がねじれていないか見よう。'],
  ['くさりがねじれた', 'くさりを机に置こう。', 'はじめから じゅんに、Vの向きをそろえよう。']
]
const hints = {
  小さい:'針の太いところに輪を合わせて、少しゆるめよう。',
  大きい:'指にかけた糸を、少しだけ ぴんとしよう。',
  同じ:'その力で、つぎの1目もあんでみよう。'
}
const title='あれ？を じぶんで なおそう'
export const rescueEntry = origin =>
  `<button type="button" class="rescue-entry outline" aria-haspopup="dialog" data-rescue="${origin}">${title}</button>`

// Draw each kind once per set. Only the position of the odd stitch varies within a question.
export function drawQuestion(bag) {
  if(!bag.length)bag.push(...Object.keys(hints))
  const [kind]=bag.splice(Math.floor(Math.random()*bag.length),1)
  const answer=kind==='同じ'?0:1+Math.floor(Math.random()*10)
  return {kind,answer}
}

export function installRescue(main,readings) {
  const dialog=document.createElement('dialog')
  dialog.id='rescue'
  dialog.setAttribute('aria-labelledby','rescue-title')
  document.body.append(dialog)
  let entry,question
  const bag=[]
  const button=(action,label,cls='outline')=>
    `<button type="button" data-help="${action}" class="${cls}"><span>${readings(label)}</span></button>`

  function show(heading,content,menu=false) {
    dialog.innerHTML=`<div class="between">
      ${menu?'<b>こまったとき</b>':button('menu','‹ えらびなおす','ghost')}
      ${button('close','とじる ×','ghost')}</div>
      <h2 id="rescue-title" tabindex="-1">${readings(heading)}</h2>
      ${content}
      <p class="reassure">ほどいても だいじょうぶ。<br>何回でも やりなおせるよ。</p>`
    if(!dialog.open)dialog.showModal()
    dialog.scrollTop=0
    dialog.querySelector('h2').focus({preventScroll:true})
  }
  function menu() {
    show(title,`<div class="fix-list">${fixes.map(([name],i)=>button(i,name)).join('')}</div>
      ${button('play','どこがちがう？','cta')}`,true)
  }
  function instruction(text) {
    const cut=text.indexOf('、')+1
    if(!cut)return readings(text)
    return readings(text.slice(0,cut))+'<span class="phrase">'+readings(text.slice(cut))+'</span>'
  }
  function fix(index) {
    const [name,...steps]=fixes[index]
    const undo=index===4
    const showLimit=undo && entry.dataset.rescue==='work' && main.querySelector('.counter-goal')
    show(name,`
      ${showLimit?'<p class="stop-at">ほどくのは 目あての数まで</p>':''}
      <ol>${steps.map(step=>`<li><span>${instruction(step)}</span></li>`).join('')}</ol>
      ${undo?'<p>1目ほどいたら、この画面をとじて<br>アプリの「−」を1回おそう。</p>':''}
      ${button('close','あみものにもどる','cta')}`)
  }
  function play() {
    question=drawQuestion(bag)
    const stitches=Array.from({length:10},(_,i)=>{
      const n=i+1
      const size=n===question.answer?question.kind:'ふつう'
      const side=size==='小さい'?16:size==='大きい'?40:27
      return `<button type="button" data-pick="${n}" aria-label="${n}こ目のV、${size}">
        <svg aria-hidden="true" width="${side}" height="${side}" viewBox="0 0 40 40">
          <path d="M5 6 L20 34 L35 6" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
        </svg></button>`
    })
    show('どこがちがう？',`
      <p>大きさがちがう Vをおそう。<br>みんな同じことも あるよ。</p>
      <div class="v-picks">${stitches.join('')}</div>
      <button type="button" data-pick="0" class="outline">ぜんぶ そろっている</button>
      <p role="status"></p>
      <div class="solution">${button('reveal','こたえを見る','ghost')}</div>`)
  }
  function solve() {
    const {kind,answer}=question
    const result=answer?`${answer}こ目のVが ${kind}ね。`:'ぜんぶ そろっているね。'
    dialog.querySelector('[role=status]').textContent=''
    for(const pick of dialog.querySelectorAll('[data-pick]')){
      pick.disabled=true
      if(Number(pick.dataset.pick)===answer)pick.classList.add('found')
    }
    dialog.querySelector('.solution').innerHTML=`
      <div class="fix-advice" tabindex="-1"><b>${result}</b>
        <p>${instruction(hints[kind])}</p><strong>手もとのくさりも 見てみよう</strong></div>
      ${button('play','つぎのもんだい','cta')}`
    dialog.querySelector('.fix-advice').focus()
  }

  // Keep clicks away from the document's record handler. Leave the caller mounted.
  main.addEventListener('click',event=>{
    const opener=event.target.closest('[data-rescue]')
    if(!opener)return
    event.stopPropagation()
    entry=opener
    menu()
  })
  dialog.addEventListener('click',event=>{
    event.stopPropagation()
    const el=event.target.closest('button')
    if(!el || el.disabled)return
    const {help,pick}=el.dataset
    if(pick!==undefined){
      if(Number(pick)===question.answer)return solve()
      dialog.querySelector('[role=status]').textContent='もういちど 見てみよう'
      return
    }
    if(help==='menu')return menu()
    if(help==='close')return dialog.close()
    if(help==='play')return play()
    if(help==='reveal')return solve()
    fix(Number(help))
  })
  dialog.addEventListener('close',()=>{
    if(dialog.open)return
    dialog.replaceChildren()
    entry.focus({preventScroll:true})
  })
}
