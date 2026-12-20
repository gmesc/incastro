// Script autonomo incluso nei fascicoli. Il sorgente viene acquisito prima
// di modificare la vista, così le copie non accumulano i disegni ingranditi.
document.addEventListener('DOMContentLoaded',()=>{
  const source='<!doctype html>\n'+document.documentElement.outerHTML
  const $=id=>document.getElementById(id)
  const all=(selector,root=document)=>Array.from(root.querySelectorAll(selector))
  const embedded=window!==window.parent
  const initial=JSON.parse(decodeURIComponent(document.body.dataset.record||'%7B%7D'))
  const key='incastro.laboratorio.v1.'+(initial.copy||document.body.dataset.rev)
  const phases=all('[data-phase]'),menus=all('.index')
  const cards=all('[data-card]').map(button=>{
    const id=button.dataset.card,article=$(id)
    return {id,button,article,phase:Number(button.dataset.group),tasks:all('input',article)}
  })
  const tasks=all('article input')
  const groups=phases.map((_,i)=>cards.filter(card=>card.phase===i))
  const last=groups.map(group=>group[0])
  const meter=document.querySelector('progress')
  let current,stored=initial
  try{stored=JSON.parse(localStorage.getItem(key))||initial}catch{}
  const completed=new Set(Array.isArray(stored.done)?stored.done:[])
  tasks.forEach(el=>el.checked=completed.has(el.id))
  $('text').value=stored.notes||''
  if(!embedded)$('save').querySelector('span').textContent='Salva copia'

  function snapshot(){
    return {card:current.id,done:tasks.filter(t=>t.checked).map(t=>t.id),notes:$('text').value}
  }
  function persist(){
    $('notes').classList.toggle('written',!!$('text').value)
    try{
      localStorage.setItem(key,JSON.stringify(snapshot()))
      $('status').textContent='Spunte e appunti salvati in locale'
    }catch{
      $('status').textContent='Memoria non disponibile. Salva una copia.'
    }
  }
  function copy(){
    const record=encodeURIComponent(JSON.stringify({...snapshot(),copy:Date.now()+'-'+Math.random().toString(36).slice(2)}))
    const html=source.replace(/<body data-rev="[^"]+" data-record="[^"]*"/,()=>`<body data-rev="${document.body.dataset.rev}" data-record="${record}"`)
    const a=document.createElement('a')
    a.href=URL.createObjectURL(new Blob([html],{type:'text/html;charset=utf-8'}))
    a.download=$('project').textContent.replace(/[^a-zA-ZÀ-ÿ0-9 _.-]/g,'_')+' - Laboratorio.html'
    document.body.append(a)
    a.click()
    a.remove()
    setTimeout(()=>URL.revokeObjectURL(a.href),30000)
  }
  function totals(){
    let count=0
    groups.forEach((group,i)=>{
      let done=0,total=0
      group.forEach(({button,tasks})=>{
        const n=tasks.filter(t=>t.checked).length
        const complete=tasks.length>0&&n===tasks.length
        button.classList.toggle('complete',complete)
        button.querySelector('small').textContent=complete?'✓':tasks.length?n+'/'+tasks.length:''
        done+=n
        total+=tasks.length
      })
      phases[i].querySelector('small').textContent=total?done+'/'+total:'—'
      phases[i].classList.toggle('complete',!!total&&total===done)
      count+=done
    })
    meter.max=tasks.length
    meter.value=count
    $('count').textContent=count+' / '+tasks.length
    $('todo').disabled=count===tasks.length
  }
  function line(article,index){
    all('[data-cut]',article).forEach(g=>g.classList.toggle('selected',g.dataset.cut===index))
    all('[data-line]',article).forEach(b=>b.setAttribute('aria-pressed',b.dataset.line===index))
  }
  function highlight(){
    const next=current.tasks.find(t=>!t.checked)
    line(current.article,next?.closest('.pass')?.dataset.pass)
  }
  function open(card){
    if(!card)return
    if(current){
      current.article.hidden=true
      current.button.removeAttribute('aria-current')
    }
    current=card
    const {phase,id,button,article}=card
    last[phase]=card
    phases.forEach((b,i)=>{
      b.setAttribute('aria-pressed',phase===i)
      menus[i].hidden=phase!==i
    })
    menus[phase].querySelector('select').value=id
    article.hidden=false
    button.setAttribute('aria-current','true')
    button.scrollIntoView({block:'nearest'})
    $('details').scrollTop=0
    $('position').textContent=(groups[phase].indexOf(card)+1)+' / '+groups[phase].length
    $('prev').disabled=card===cards[0]
    $('next').disabled=card===cards.at(-1)
    highlight()
    persist()
  }
  function byId(id){return cards.find(c=>c.id===id)}
  function firstPending(){
    const task=tasks.find(t=>!t.checked)
    if(!task)return
    open(byId(task.closest('article').id))
    task.focus({preventScroll:true})
    task.closest('label').scrollIntoView({block:'center'})
  }
  function enlarge(figure){
    const box=$('large'),svg=figure.querySelector(':scope > svg').cloneNode(true)
    // Il disegno ingrandito ha un proprio motivo per gli sfridi.
    for(const pattern of all('pattern',svg)){
      const id=pattern.id
      pattern.id='large-'+id
      all('[fill="url(#'+id+')"]',svg).forEach(el=>el.setAttribute('fill','url(#'+pattern.id+')'))
    }
    const container=box.querySelector('div')
    container.replaceChildren(svg)
    box.showModal()
    container.scrollTo(0,0)
  }
  $('save').onclick=copy
  $('notes').onclick=()=>$('memo').showModal()
  $('text').oninput=persist
  $('todo').onclick=firstPending
  $('prev').onclick=()=>open(cards[cards.indexOf(current)-1])
  $('next').onclick=()=>open(cards[cards.indexOf(current)+1])
  document.addEventListener('change',e=>{
    if(e.target.matches('select'))open(byId(e.target.value))
    if(e.target.matches('input')){
      totals()
      highlight()
      persist()
    }
  })
  document.addEventListener('click',e=>{
    const b=e.target.closest('button')
    if(b){
      const d=b.dataset
      if(d.phase!==undefined)open(last[d.phase])
      if(d.card||d.go)open(byId(d.card||d.go))
      if(d.line!==undefined){
        line(current.article,d.line)
        const figure=current.article.querySelector('figure')
        if(figure.getBoundingClientRect().top<$('details').getBoundingClientRect().top-1)enlarge(figure)
      }
      if(d.zoom!==undefined)enlarge(b.closest('figure'))
    }else if(e.target.closest('[data-piece]')){
      if($('large').open)$('large').close()
      open(byId('part-'+e.target.closest('[data-piece]').dataset.piece))
    }else if(e.target.closest('figure svg'))enlarge(e.target.closest('figure'))
  })
  document.addEventListener('keydown',e=>{
    if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='s'){e.preventDefault();copy()}
    if(e.target.matches('input,select,textarea')||document.querySelector('dialog[open]'))return
    if(e.key==='ArrowRight')$('next').click()
    if(e.key==='ArrowLeft')$('prev').click()
  })
  totals()
  open((embedded&&byId(window.name))||byId(stored.card)||cards[0])
})
