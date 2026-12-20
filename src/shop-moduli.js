import {families} from './fissaggi.js'
import {deviceNames} from './incasso.js'
import {readShop,groups,shopLimit,esc,webAddress,chf} from './shop-dati.js'
import {proposeBoard} from './shop-progetto.js'
import {mats,plyCount} from './finiture.js'
import {fmt} from './misure.js'
import {paletteFields,bindPalette,boardOptions,scopeSelect} from './materiali.js'
import {options} from './shop-schede.js'

const dlg=()=>document.getElementById('dialog')
const close=()=>dlg().close()
const cancel=()=>'<button type="button" data-act="close" class="outline">Annulla</button>'
const end=label=>`<div role="alert" class="sh-error"></div><div class="sh-actions">${cancel()}<button type="submit" class="primary">${label}</button></div>`
function open(modal,title,content,submit){
  modal(title,`<form class="sh-form" id="shInput">${content}</form>`)
  const f=document.getElementById('shInput')
  f.onsubmit=e=>{
    e.preventDefault()
    try{if(submit(f,new FormData(f))!==false)close()}catch(err){f.querySelector('.sh-error').textContent=err.message}
  }
  return f
}
function numberField(key,label,value,attr=''){
  return `<label>${label}<input type="number" name="${key}" value="${value}" step="any" required ${attr}></label>`
}
const optional=(key,title,lo=.01,hi=5000)=>`<label>${title}<input type="number" name="${key}" min="${lo}" max="${hi}" step="any" placeholder="Da verificare"></label>`
function technicalFields(){
  return `<fieldset data-fastener><legend>Fissaggio · mm</legend>
    <div class="sh-fields"><label data-family>Famiglia<select name="family">${options(Object.entries(families).filter(([k])=>!['metric','wood'].includes(k)),'insert')}</select></label>
      <label data-thread>Filetto metrico<input name="thread" type="text" maxlength="10" placeholder="M6"></label>
      <label data-thread>Accoppiamento<select name="sex"><option value="interno">Interno</option><option value="esterno">Esterno</option></select></label>
      ${optional('diam','Ø esterno')+optional('length','Lunghezza')+optional('pitch','Passo filettatura')+
        optional('pilot','Ø preforo min.')+optional('maxPilot','Ø preforo max.')+optional('drill','Profondità min.')+
        optional('pieces','Pezzi per confezione',1,100000)}
    </div><p>Compila soltanto le quote della scheda. Il preforo dipende anche dal materiale.</p>
  </fieldset>
  <fieldset data-equipment><legend>Incasso · mm</legend>
    <div class="sh-fields"><label>Tipo<select name="device"></select></label>
      ${optional('ow','Larghezza')+optional('oh','Altezza')+optional('od','Profondità')+
        optional('lowW','Luce minima')+optional('highW','Luce massima')+optional('lowH','Altezza vano min.')+optional('highH','Altezza vano max.')+
        optional('lowD','Profondità vano min.')+optional('base','Larghezza base min.')+
        optional('cutX','Larghezza scasso')+optional('cutY','Profondità scasso')+optional('radius','Raggio scasso',0)+optional('bore','Ø foro rubinetto')}
      <label>Frontale<select name="frontLink"><option value="">Non specificato</option><option value="fixed">Fisso</option><option value="sliding">A traino</option></select></label>
    </div>
  </fieldset>`
}
function fillTechnical(raw,val){
  const add=(name,data)=>{
    const entries=Object.entries(data).filter(([,key])=>val(key)).map(([k,key])=>[k,+val(key)])
    if(entries.length)raw[name]={...raw[name],...Object.fromEntries(entries)}
  }
  const kind=raw.tipo_shop
  if(['connector','woodScrew','machineScrew'].includes(kind)){
    raw.famiglia=kind==='connector'?val('family'):kind==='machineScrew'?'metric':'wood'
    const thread=val('thread').toUpperCase().replaceAll(' ','').replace(',','.')
    if(thread){
      if(!/^M[1-9]\d{0,2}(?:\.\d{1,2})?$/.test(thread))throw Error('Scrivi il filetto nominale come M6 e indica il passo a parte.')
      raw.specifiche_tecniche={['filetto_'+(kind==='machineScrew'?'esterno':val('sex'))]:thread}
    }
    if(val('pieces')&&!Number.isInteger(+val('pieces')))throw Error('Indica un numero intero di pezzi per confezione.')
    if(val('maxPilot')&&(!val('pilot')||+val('maxPilot')<+val('pilot')))throw Error('Controlla i due limiti del preforo.')
    add('dimensioni',{diametro_mm:'diam',lunghezza_mm:'length'})
    add('specifiche_tecniche',{passo_mm:'pitch',pezzi_confezione:'pieces'})
    add('lavorazioni_montaggio',{preforo_min_mm:'pilot',preforo_max_mm:'maxPilot',profondita_min_mm:'drill'})
  }
  if(val('device')){
    raw.categoria_incastro=val('device')
    add('dimensioni',{larghezza_mm:'ow',altezza_mm:'oh',profondita_mm:'od'})
    add('lavorazioni_montaggio',{taglio_larghezza_mm:'cutX',taglio_profondita_mm:'cutY',raggio_mm:'radius',foro_diametro_mm:'bore'})
    add('incasso',{larghezza_min_mm:'lowW',larghezza_max_mm:'highW',altezza_min_mm:'lowH',altezza_max_mm:'highH',profondita_min_mm:'lowD',base_min_mm:'base'})
    if(val('frontLink')&&['fridge','dishwasher'].includes(raw.categoria_incastro))(raw.incasso??={}).frontale=val('frontLink')
    if(['W','H'].some(k=>val('low'+k)&&val('high'+k)&&+val('low'+k)>+val('high'+k)))throw Error('I minimi del vano non possono superare i massimi.')
  }
}
export function shopForms({modal,state,update,notify,library,refresh,showFinish}){
  function create(kind){
    const html=`<div class="sh-fields"><label>Categoria<select name="kind">${options(Object.entries(groups),kind)}</select></label>
      <label>Nome articolo<input name="name" required maxlength="160" placeholder="Materiale o modello"></label>
      <label>Produttore<input name="maker" maxlength="78"></label><label>Codice del produttore<input name="code" maxlength="78"></label>
      <label>Rivenditore<input name="seller" maxlength="90"></label>
      ${optional('cost','Prezzo CHF, IVA inclusa',0,1000000)}</div>
      <fieldset data-board><legend>Formato del foglio · prezzo al m²</legend><div class="sh-fields">
      ${numberField('w','Lunghezza mm',2500,'min="10" max="20000"')+numberField('h','Larghezza mm',1250,'min="10" max="20000"')+
        numberField('t','Spessore mm',state().p.t,'min="0.1" max="150"')}
      <label>Finitura 3D<select name="mat">${options(Object.entries(mats).map(([k,v])=>[k,v[0]]),state().p.mat)}</select></label>
      <label class="sh-check"><input name="grain" type="checkbox">Rispetta la vena</label>
      <label>Strati sul bordo<input type="number" name="layers" min="0" max="55" step="1" placeholder="Automatico"></label>
      </div></fieldset>
      <fieldset data-fitting><legend>Ferramenta</legend><label>Unità di vendita<input name="unit" value="1 pezzo" required maxlength="110"></label>
      <label>Forature, scassi e riferimenti in mm<textarea rows="3" name="work" maxlength="4000"></textarea></label></fieldset>
      ${technicalFields()}
      <label>Pagina del prodotto<input name="url" type="url" placeholder="https://…" maxlength="1400"></label>
      <label>Note tecniche<textarea rows="3" name="notes" maxlength="4000"></textarea></label>
      <p>Per una scheda dettagliata puoi anche importare un JSON o modificare i campi dopo il salvataggio.</p>${end('Aggiungi allo Shop')}`
    const form=open(modal,'Nuovo articolo',html,(f,data)=>{
      const val=k=>(data.get(k)||'').trim()
      const board=val('kind')==='board'
      if(val('url')&&!webAddress(val('url')))throw Error('Inserisci un collegamento HTTP o HTTPS valido.')
      const raw={id:'ART-'+crypto.randomUUID(),produttore:val('maker'),nome_rivenditore:val('seller'),codice_produttore_mpn:val('code')}
      if(val('url'))raw.url_prodotto=val('url')
      if(val('notes'))raw.info_aggiuntive={note:val('notes')}
      if(board){
        Object.assign(raw,{nome_materiale:val('name'),prezzo_al_m2:{con_iva_chf:val('cost')?+val('cost'):null},
          dimensioni_pannello_intero_mm:{lunghezza:+val('w'),larghezza:+val('h')},spessore_mm:+val('t'),
          finitura:val('mat'),vena:data.has('grain')})
        if(val('layers'))raw.strati=+val('layers')
        else if(raw.finitura==='betulla')raw.strati=plyCount(raw.spessore_mm)
      }else{
        Object.assign(raw,{tipo_shop:val('kind'),nome_modello:val('name'),prezzo:{con_iva_chf:val('cost')?+val('cost'):null,unita_vendita:val('unit')}})
        if(val('work'))raw.lavorazioni_montaggio={indicazioni:val('work')}
        fillTechnical(raw,val)
      }
      library.merge(readShop([raw]))
      refresh(raw.id,true)
      notify('Articolo aggiunto allo Shop locale.')
    })
    const controls=form.elements
    const sync=()=>{
      const k=controls.kind.value
      const equipment=k==='appliance'?['fridge','oven','dishwasher','hob']:['tap','hood','sink'].includes(k)?[k]:[]
      controls.device.innerHTML=options(equipment.map(n=>[n,deviceNames[n]]),equipment[0])
      for(const field of ['family','thread','sex','pitch']){
        const el=controls.namedItem(field)
        el.closest('label').hidden=el.disabled=k!=='connector'&&!(k==='machineScrew'&&['thread','pitch'].includes(field))
      }
      for(const [attr,enabled] of [['board',k==='board'],['fitting',k!=='board'],['equipment',equipment.length],['fastener',['connector','woodScrew','machineScrew'].includes(k)]]){
        const group=form.querySelector('[data-'+attr+']')
        group.hidden=group.disabled=!enabled
      }
    }
    controls.family.onchange=()=>{controls.sex.value=['insert','expansion','tNut','cross','sleeve','legPlate'].includes(controls.family.value)?'interno':'esterno'}
    controls.kind.onchange=sync
    controls.mat.onchange=()=>{controls.grain.checked=mats[controls.mat.value][2];controls.layers.value=''}
    controls.mat.onchange();sync();controls.namedItem('name').focus()
  }
  function edit(a){
    const html=`<p>Tutti i campi della scheda sono modificabili in formato JSON. Conserva ID e categoria. I progetti conservano prezzi e formati già assegnati finché non applichi di nuovo la scheda.</p>
      <label>Articolo<textarea name="raw" class="sh-json" spellcheck="false" required rows="15">${esc(JSON.stringify(a.raw,null,2))}</textarea></label>${end('Salva scheda')}`
    open(modal,'Modifica articolo',html,(f,data)=>{
      let raw
      try{raw=JSON.parse(data.get('raw'))}catch{throw Error('Correggi la sintassi JSON della scheda.')}
      const [item]=readShop({metadata:a.meta,prodotti:[raw]})
      if(item.id!==a.id||item.kind!==a.kind)throw Error('Mantieni ID e categoria oppure crea un nuovo articolo.')
      library.merge([item]);refresh(a.id,true);notify('Scheda aggiornata.')
    })
  }
  async function files(list){
    if(!list.length)return
    if(list.reduce((sum,f)=>sum+f.size,0)>shopLimit)throw Error('Limite di 4 MB per importazione.')
    const all=[]
    for(const file of list){
      try{all.push(...readShop(await file.text()))}catch(e){throw Error(file.name+' · '+e.message)}
    }
    if(new Set(all.map(a=>a.id)).size!==all.length)throw Error('Sono presenti ID duplicati tra i file selezionati.')
    const duplicate=all.filter(a=>library.rows.some(r=>r.id===a.id)).length
    if(all.some(a=>library.rows.some(r=>r.id===a.id&&r.kind!==a.kind)))throw Error('ID già usato da una categoria diversa.')
    const html=`<p>${all.length} schede lette da ${list.length} file. Aggiunte previste · ${all.length-duplicate}. Aggiornamenti · ${duplicate}.</p>
      <p>I dati restano in questo browser. Gli articoli con lo stesso ID verranno aggiornati nello Shop. Le assegnazioni del progetto restano invariate.</p>${end('Importa schede')}`
    open(modal,'Importa catalogo',html,()=>{
      library.merge(all);refresh(all[0].id,true)
      notify('Importazione completata · '+all.length+' articoli.')
    })
  }
  function remove(a){
    open(modal,'Rimuovi dallo Shop',`<p>${esc(a.name)}</p><p>Il progetto mantiene le misure, la finitura e i prezzi già assegnati. Le modifiche al catalogo sono locali e indipendenti da Annulla.</p>${end('Rimuovi articolo')}`,()=>{
      library.remove(a.id);refresh();notify('Articolo rimosso dallo Shop.')
    })
  }
  function assign(a,id){
    const {p,m}=state()
    const original=a.used?.find(o=>o.target===id&&o.mat===a.mat)
    let tint=original?.tint??a.tint
    const html=`<h3>${esc(a.name)}</h3>
      <div class="sh-fields"><label>Pannello<select name="target">${boardOptions(m,id)}</select></label>${scopeSelect(true)}</div>
      <label class="sh-check"><input type="checkbox" name="grain" ${(original?.grain??a.grain)?'checked':''}>Rispetta la vena su A</label>
      ${a.mat==='mdf'?paletteFields(tint):''}
      <div class="sh-proposal" aria-live="polite"></div>${end('Conferma assegnazione')}`
    const form=open(modal,'Assegna materiale',html,()=>{
      const {q,ids}=prepare()
      if(!update(q))throw Error('Assegnazione non valida. Controlla i parametri del mobile.')
      showFinish()
      notify('Materiale assegnato · '+ids.join(', ')+'. Piano di taglio aggiornato.')
    })
    const f=form.elements
    const prepare=()=>proposeBoard(p,m,a,f.target.value,f.scope.value,{grain:f.grain.checked,tint})
    function render(){
      const view=form.querySelector('.sh-proposal'),err=form.querySelector('.sh-error'),ok=form.querySelector('button[type=submit]')
      ok.disabled=true
      view.innerHTML='';err.textContent=''
      try{
        const {ids,changes,warnings,count,cost}=prepare()
        view.innerHTML=`<b>${ids.length} ${ids.length===1?'pezzo':'pezzi'} · ${ids.join(', ')}</b>
          <p>Totale per questo articolo nel piano di taglio · ${count} ${count===1?'foglio':'fogli'} · ${chf(cost)}</p>
          ${changes.length?`<p class="sh-attention">Lo spessore passerà a ${fmt(a.t)} mm anche per ${esc(changes.join(', '))}. Verranno ricalcolate misure e lavorazioni.</p>`:'<p>Spessori invariati.</p>'}
          ${warnings.length?'<p class="sh-attention">'+esc(warnings.join(' '))+'</p>':''}`
        ok.disabled=false
      }catch(e){err.textContent=e.message}
    }
    if(a.mat==='mdf')bindPalette(form,c=>{tint=c;render()})
    form.onchange=render
    render()
  }
  return {create,edit,remove,files,assign}
}
