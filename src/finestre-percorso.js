// I controlli sono quelli degli editor esistenti. Raggruppiamo soltanto
// i nodi di primo livello, senza clonare i campi né creare form annidati.
const beside={
  ixRoom:'[data-map],[data-live],.ix-row:has([data-ix="plan"])',
  ixPosition:'[data-preview]',
  ixCover:'[data-preview]',
  ixTop:'[data-plot],[data-plot]+.ix-note,[data-base],[data-live]',
  ixGlue:'[data-live],[data-checks],[data-readiness]',
  ixTolerance:'[data-live]',
  ixPlan:'[data-summary],[data-pick],[data-jobs]'
}
function splitForm(form,selector){
  const controls=[...form.children].filter(e=>!e.matches('.ix-bar,.ix-error'))
  const secondary=controls.filter(el=>el.matches(selector))
  if(!secondary.length||secondary.length===controls.length)return
  const pair=document.createElement('div')
  pair.className='pathDuo'
  const main=document.createElement('div'),study=document.createElement('div')
  form.prepend(pair)
  pair.append(main,study)
  for(const el of controls)(secondary.includes(el)?study:main).append(el)
}

function island(form,keep){
  const inputs=form.querySelector('.im-controls')
  const heading=inputs?.querySelector('h3:nth-of-type(2)')
  if(!inputs)return
  if(heading){
    const group=document.createElement('details')
    group.className='pathSeats'
    group.open=keep
    const summary=document.createElement('summary')
    summary.textContent=heading.textContent
    group.append(summary)
    while(heading.nextElementSibling)group.append(heading.nextElementSibling)
    heading.replaceWith(group)
  }
  const margins=inputs.querySelector('[name=left]')?.closest('.ix-grid')
  for(let el=margins;el;el=el.nextElementSibling)el.classList.add('pathMargins')
}

// Sul telefono il riquadro resta orizzontale. Si alternano le colonne
// con un comando esplicito, mantenendo gli stessi campi e la bozza.
function compactViews(dialog,form,previous){
  const setup=[['fields','Dati'],['ends','Estremità'],['preview','Anteprima']]
  const pages={
    pathEdit:setup,chooseBack:setup,
    fittingChoice:[...(form.querySelector('[name=system]')?[['fields','Sistema']]:[['fields','Spazi'],['position','Frontali']]),
      ['profiles','Ferramenta'],['preview','Anteprima']],
    ixIsland:[['fields','Piano'],['margins','Sbalzi'],['preview','Anteprima']],
    ixAssembly:[['fields','Vista 3D'],['step','Passaggio'],['notes','Note']],
    ixMotion:[['fields','Vista 3D'],['step','Aperture'],['notes','Note']]
  }[form.id]||(form.querySelector('.pathDuo')?[['fields','Parametri'],['preview',form.id==='ixPlan'?'Operazioni':'Risultato']]:null)
  if(!pages)return
  const row=document.createElement('div')
  row.className='pathViews'
  row.setAttribute('role','group')
  row.setAttribute('aria-label','Contenuto del dettaglio')
  const body=dialog.querySelector('.modalbody')
  body.before(row)
  for(const [key,label] of pages){
    const button=document.createElement('button')
    button.type='button'
    button.dataset.pane=key
    button.textContent=label
    button.onclick=()=>show(key)
    row.append(button)
  }
  function show(key){
    if(key==='ends'&&!form.querySelector('.passChoices'))key='fields'
    form.dataset.pane=key
    for(const b of row.children)b.setAttribute('aria-pressed',String(b.dataset.pane===key))
    body.scrollTop=0
  }
  show(previous?.[0]===form.id?previous[1]:'fields')
  form.addEventListener('invalid',e=>{
    if(!row.offsetHeight||e.target.getClientRects().length)return
    const el=e.target,extra=el.closest('.pathSeats')
    if(extra)extra.open=true
    if(el.closest('[data-back-choice]'))show('ends')
    else if(el.closest('.pathSample,.im-study,.pathDuo>div:last-child'))show('preview')
    else if(el.closest('[data-stack],.pickWhere .pickGrid,.frontGrouping'))show('position')
    else if(el.closest('.pickWhich'))show('profiles')
    else if(el.closest('.pathMargins'))show('margins')
    else if(el.closest('.ix-view-side'))show('step')
    else show('fields')
  },true)
}

export function landscapeTools(dialog,keepSeats,previous){
  const form=dialog.querySelector('form')
  if(!form)return
  if(form.id==='ixIsland')island(form,keepSeats)
  if(Object.hasOwn(beside,form.id))splitForm(form,beside[form.id])
  compactViews(dialog,form,previous)
}
