import {storage as disk} from './runtime/storage.js'
import {poseName} from './posa.js'
import {fieldMap,profileData} from './editorferramenta.js'
import {wallFamilies,checkedWallProfile,formWallProfile} from './profilipensili.js'
import {hangingDefaults} from './sospensioni.js'
import {specDefaults,specText,wallType} from './compatibilita.js'
import {checkHardware,drawerDefaults,hingeDefaults,concealedDefaults} from './ferramenta.js'
import {fmt,franchi} from './misure.js'
import {readNum,parsePattern} from './quoteprofilo.js'

const storage='incastro.ferramenta.v1'
const format='incastro-ferramenta'
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const fail=message=>{throw Error(message)}
const family=q=>wallType(q.type)?wallFamilies[q.type]:q.type==='hinge'?'Cerniera':q.hidden?'A scomparsa':'Laterale'
const label=q=>[q.spec.maker,q.spec.code,q.name].filter(Boolean).join(' · ')
const record=q=>!!q&&typeof q==='object'&&!Array.isArray(q)
function range(n,min,max,label,step=.1){
  if(!Number.isFinite(n)||n<min||n>max||Math.abs(n/step-Math.round(n/step))>1e-6)
    fail('Valore non valido nel profilo. '+label+'.')
}
export function checkedProfile(raw){
  if(!record(raw)||!specText(raw.name)||!raw.name.trim()||!['guide','hinge','hanger','rail'].includes(raw.type)||
    typeof raw.hidden!=='boolean'||raw.hidden&&raw.type!=='guide'||!record(raw.values))
    fail('Profilo non valido.')
  const {type,hidden}=raw,name=raw.name.trim(),fields=fieldMap(type,hidden)
  const r=drawerDefaults(),h=hingeDefaults(),c=concealedDefaults()
  if(Object.keys(raw.values).some(k=>!Object.hasOwn(fields,k)))fail('Parametro del profilo sconosciuto.')
  const spec=specDefaults(type)
  if(raw.spec!==undefined){
    if(!record(raw.spec))fail('Dati di catalogo non validi.')
    for(const key of Object.keys(spec))if(Object.hasOwn(raw.spec,key))spec[key]=raw.spec[key]
  }
  spec.name=name
  if(wallType(type))return checkedWallProfile(raw,spec,range)
  for(const key of Object.keys(fields)){
    const [pre,k]=key.split('.'),s=raw.values[key]
    if(typeof s!=='string'||s.length>500)fail('Manca una quota valida per '+k+'.')
    const owner=pre==='c'?c:pre==='r'?r:h
    owner[k]=k.endsWith('Holes')?parsePattern(s):readNum(s)
  }
  for(const [owner,prefix] of [[r,'case'],[r,'box'],[c,'clip']]){
    const list=owner[prefix+'Holes']
    if(list.length)owner[prefix+'N']=list.length
  }
  if(hidden)r.concealed=c
  const owner=type==='hinge'?h:r
  owner.spec=spec
  const bay=type==='hinge'?{doors:1,hinge:h}:{doors:0,drawers:r}
  checkHardware(bay,range)
  return {name,...profileData(bay,type)}
}
export const catalogJSON=profiles=>JSON.stringify({format,version:1,currency:'CHF',profiles:profiles.map(checkedProfile)},null,2)
export function wallCatalog(){
  return catalogJSON(Object.entries(wallFamilies).map(([type,name])=>({name:name+' · generico',...profileData(hangingDefaults(),type)})))
}
export function genericCatalog(internal=false){
  const guide=drawerDefaults()
  const profiles=[
    ['Guida laterale',{drawers:guide},'guide'],
    ['Guida a scomparsa',{drawers:{...guide,concealed:concealedDefaults()}},'guide'],
    ['Cerniera a tazza',{hinge:hingeDefaults()},'hinge']
  ]
  return catalogJSON(profiles.map(([name,bay,type])=>{
    const q=profileData(bay,type)
    if(internal){
      q.spec.mount='inset'
      name=type==='hinge'?'Cerniera a tazza per anta interna · a filo':name+' · a filo'
    }
    return {name,...q}
  }))
}
export function importCatalog(text,current=[]){
  let data
  try{data=JSON.parse(text)}catch{fail('Il file non è un JSON leggibile.')}
  if(data?.format!==format||data.version!==1||data.currency!=='CHF'||!Array.isArray(data.profiles)||!data.profiles.length||data.profiles.length>500)
    fail('Usa un catalogo o un profilo Incastro in CHF, da 1 a 500 voci.')
  const list=current.slice()
  let duplicates=0
  for(const raw of data.profiles){
    const q=checkedProfile(raw)
    const base=q.name.slice(0,60)
    let n=2,previous
    while((previous=list.find(p=>p.type===q.type&&p.name===q.name))){
      if(JSON.stringify(previous)===JSON.stringify(q))break
      q.spec.name=q.name=base+' ('+n+')'
      n++
    }
    if(previous)duplicates++
    else list.push(q)
  }
  if(list.length>500)fail('Il catalogo può contenere fino a 500 profili.')
  return {list,duplicates,added:list.length-current.length}
}
export function readSpec(type,profile,get){
  const spec=specDefaults(type)
  for(const k of Object.keys(spec)){
    const value=get(type+'.'+k)
    if(value!=null)spec[k]=typeof spec[k]==='string'?value.trim():readNum(value)
  }
  if(Object.values(spec).some(v=>v!==''&&v!==0))profile.spec=spec
  const extra=get(type+'.extraKg')
  if(extra!=null&&readNum(extra)!==0)profile.extraKg=readNum(extra)
}
export function specForm(type,profile){
  const hinge=type==='hinge',s={...specDefaults(type),...profile?.spec,extraKg:profile?.extraKg||0}
  const field=(key,title,unit='mm')=>{
    const text=typeof s[key]==='string'
    return '<label>'+title+'<span><input type="text" name="'+type+'.'+key+'" '+(text?'maxlength="70"':'inputmode="decimal"')+' value="'+
      (text?esc(s[key]):fmt(s[key]))+'">'+(text?'':'<small>'+unit+'</small>')+'</span></label>'
  }
  if(wallType(type)){
    const hanger=type==='hanger'
    return '<details class="hw-spec" id="spec-'+type+'"><summary>Produttore, prezzo e limiti · '+wallFamilies[type].toLowerCase()+'</summary>'+
      '<div class="hw-cols">'+field('maker','Produttore')+field('code','Codice articolo')+field('name','Nome del profilo')+
      field('price',hanger?'Prezzo coppia':'Prezzo binario','CHF')+
      (hanger?field('minT','Sp. fianco min.')+field('maxT','Sp. fianco max.'):field('minWidth','Lunghezza min.')+field('maxWidth','Lunghezza max.'))+
      field('maxKg',hanger?'Portata coppia dichiarata':'Portata dichiarata','kg')+'</div>'+
      '<p>0 per dati mancanti. Le portate di catalogo sono informative. Verifica le condizioni indicate dal produttore.</p></details>'
  }
  const options=[['','Generica · verifica posa'],['overlay',hinge?'Per anta sovrapposta':'Per frontale sovrapposto'],
    ['inset',hinge?'Per anta interna · a filo':'Per frontale interno · a filo']]
  return '<div class="hw-cols"><label>Posa prevista dal profilo<select name="'+type+'.mount">'+
    options.map(([k,name])=>'<option value="'+k+'"'+(s.mount===k?' selected':'')+'>'+name+'</option>').join('')+'</select></label>'+
    '<div id="hw-'+type+'-internal">'+(hinge?field('insetShift','Correzione basetta a filo'):field('minReveal','Fuga frontale min.'))+'</div></div>'+
    (hinge?'<div id="hw-plate-space">'+
      '<div class="hw-cols">'+field('plateFront','Ingombro verso l’anta')+'</div>'+
      '<p>Dall’asse della basetta al punto più avanzato di basetta e braccio chiusi. A 0 il modello usa 12 mm. Sostituiscili con la misura del profilo reale.</p></div>':'')+
    '<details class="hw-spec" id="spec-'+type+'"><summary>Produttore, prezzo e limiti · '+(hinge?'cerniere':'guide')+'</summary>'+
    '<div class="hw-cols">'+field('maker','Produttore')+field('code','Codice articolo')+field('name','Nome del profilo')+
    field('price',hinge?'Prezzo con basetta':'Prezzo coppia','CHF')+
    field('minT',hinge?'Sp. anta minimo':'Sp. sponda minimo')+field('maxT',hinge?'Sp. anta massimo':'Sp. sponda massimo')+
    field('minWidth',hinge?'Larghezza anta min.':'Larghezza cassa min.')+field('maxWidth',hinge?'Larghezza anta max.':'Larghezza cassa max.')+
    field('minGap',hinge?'Fuga minima':'Gioco laterale min.')+field('maxGap',hinge?'Fuga massima':'Gioco laterale max.')+
    field('maxKg',hinge?'Portata per anta':'Portata per coppia','kg')+
    field('maxOpen',hinge?'Apertura massima':'Corsa massima',hinge?'°':'mm')+
    (hinge?field('ratedCount','Cerniere per portata','pz'):'')+field('extraKg',hinge?'Peso extra per anta':'Carico per cassetto','kg')+'</div>'+
    '<p>Inserisci i limiti della scheda. Con 0 il limite resta sconosciuto e il prezzo usa la tariffa generale. Nel peso extra includi ferramenta e contenuto. Rimane nel vano.</p></details>'
}
export function libraryForm(type,profile){
  const name=wallType(type)?wallFamilies[type].toLowerCase():type==='guide'?'guide':'cerniere'
  return specForm(type,profile)+'<details class="hw-library" data-library="'+type+'"><summary>Profili salvati · '+name+'</summary>'+
    '<div class="hw-row"><select aria-label="Profili '+name+'"></select><button type="button" data-use>Carica</button><button type="button" class="link" data-remove>Elimina</button></div>'+
    '<div class="hw-row"><button type="button" data-update class="link">Aggiorna profilo selezionato</button></div>'+
    '<div class="hw-row"><input placeholder="Nome del profilo" aria-label="Nome profilo '+name+'" maxlength="70"><button type="button" data-save>Salva profilo</button></div>'+
    '<p role="status">Assegna un nome per salvare una copia. Il catalogo è locale al browser.</p></details>'
}
export function catalogPanel(){
  return '<section class="hw-catalog" id="hw-catalog" hidden><h3>Catalogo ferramenta</h3>'+
    '<p>Filtra i profili salvati per produttore o tipo. Ogni profilo contiene le quote e i limiti tecnici. I PDF di origine restano fuori dal catalogo.</p>'+
    '<div class="hw-filters"><input type="search" aria-label="Cerca nel catalogo" placeholder="Nome, marca o codice">'+
    '<select aria-label="Produttore" data-maker></select><select aria-label="Famiglia" data-family><option value="">Tutti i tipi</option>'+
    '<option>Laterale</option><option>A scomparsa</option><option>Cerniera</option><option>Attaccaglia</option><option>Binario pensile</option></select></div>'+
    '<div class="hw-row"><div><button type="button" class="outline" data-open-json>Importa JSON</button> <input type="file" accept=".json,application/json" hidden data-json>'+
    '<button type="button" class="outline" data-all>Esporta catalogo</button></div><span data-total></span></div>'+
    '<div class="hw-row"><button type="button" class="link" data-defaults>Aggiungi 3 profili generici</button><button type="button" class="link" data-insets>Aggiungi 3 profili a filo</button><button type="button" class="link" data-walls>Aggiungi 2 profili pensili</button><small>Quote di esempio da verificare</small></div>'+
    '<p role="status" data-msg></p><div data-entries></div>'+
    '<div class="hw-row"><button type="button" data-create="guide">Configura guida</button><button type="button" data-create="hinge">Configura cerniera</button><button type="button" data-create="hanger">Attaccaglia</button><button type="button" data-create="rail">Binario pensile</button></div>'+
    '</section>'
}
function save(list){
  const url=URL.createObjectURL(new Blob([catalogJSON(list)],{type:'application/json'}))
  const a=document.createElement('a')
  a.href=url;a.download=(list.length===1?'Profilo':'Catalogo')+'.ferramenta.json'
  a.click();setTimeout(()=>URL.revokeObjectURL(url),2500)
}
export function savedProfiles(){
  const saved=JSON.parse(disk.getItem(storage)||'[]')
  if(!Array.isArray(saved)||saved.length>500)fail('Archivio dei profili non valido.')
  return saved.map(checkedProfile)
}
export function profileLibrary(form,preview,i,switchView,activate){
  const catalog=form.querySelector('#hw-catalog'),field=k=>form.elements.namedItem(k)
  const find=s=>catalog.querySelector(s),brand=find('[data-maker]'),familyPick=find('[data-family]'),query=find('[type=search]')
  const groups=[...form.querySelectorAll('[data-library]')]
  const message=(s,where=find('[data-msg]'),err=false)=>{where.textContent=s;where.classList.toggle('hw-error',err)}
  let list=[],storageOK=true
  function render(){
    const filter=query.value.toLowerCase().trim()
    const results=list.map((q,i)=>({q,i})).filter(({q})=>
      (!brand.value||(q.spec.maker||'Generico')===brand.value)&&(!familyPick.value||family(q)===familyPick.value)&&label(q).toLowerCase().includes(filter))
    find('[data-total]').textContent=results.length+' di '+list.length+' profili'
    find('[data-all]').disabled=!list.length
    find('[data-entries]').innerHTML=results.length?results.map(({q,i})=>
      '<div class="hw-entry"><div><b>'+esc(q.name)+'</b><small>'+esc([family(q),q.spec.mount?poseName(q.spec.mount):'',q.spec.maker||'Generico',q.spec.code,q.spec.price?franchi(q.spec.price):wallType(q.type)?'Prezzo da inserire':'Prezzo generale'].filter(Boolean).join(' · '))+'</small></div>'+
      '<div><button type="button" class="link" data-export="'+i+'">JSON</button> <button type="button" class="outline" data-pick-profile="'+i+'">Usa profilo</button></div></div>').join(''):
      '<p>'+(list.length?'Nessun risultato. Prova altri filtri.':'Catalogo vuoto. Configura la ferramenta, indica il produttore e apri Profili salvati per aggiungerla. Puoi anche importare un catalogo JSON.')+'</p>'
  }
  function fill(){
    for(const g of groups){
      const type=g.dataset.library,pick=g.querySelector('select'),options=list.filter(q=>q.type===type)
      pick.replaceChildren(...options.map(q=>new Option(label(q),q.name)))
      if(!options.length)pick.add(new Option('Nessun profilo',''))
      g.querySelector('[data-remove]').textContent='Elimina'
      g.querySelector('[data-update]').hidden=!options.length
      g.querySelector('[data-update]').textContent='Aggiorna profilo selezionato'
      g.querySelector('[data-remove]').disabled=g.querySelector('[data-use]').disabled=pick.disabled=!options.length
    }
    const makers=[...new Set(list.map(q=>q.spec.maker||'Generico'))].sort()
    brand.replaceChildren(new Option('Tutti i produttori',''),...makers.map(q=>new Option(q,q)))
    render()
  }
  function write(next){
    if(next.length>500)fail('Limite di 500 profili raggiunto.')
    if(!storageOK)fail('Archivio non disponibile. Verifica i dati locali del browser.')
    disk.setItem(storage,JSON.stringify(next))
    list=next;fill()
  }
  function apply(q){
    activate(q.type,q.hidden)
    if(q.spec.mount)field(q.type==='guide'?'f.drawer':'f.door').value=q.spec.mount
    for(const [k,v] of Object.entries(q.values))field(k).value=v
    for(const [k,v] of Object.entries(q.spec))field(q.type+'.'+k).value=typeof v==='number'?fmt(v):v
    if(q.type==='guide')field('runner').value=q.hidden?'hidden':'side'
    form.querySelector('[data-library="'+q.type+'"] select').value=q.name
    switchView(wallType(q.type)?'wall':'edit')
    preview()
    const spec=form.querySelector('#spec-'+q.type)
    spec.open=true
    spec.scrollIntoView({block:'start'})
  }
  function merge(json){
    const result=importCatalog(json,list)
    familyPick.value=query.value=''
    write(result.list)
    message('Profili aggiunti '+result.added+' · duplicati ignorati '+result.duplicates+'.')
  }
  try{list=savedProfiles()}catch{storageOK=false;message('Archivio non disponibile o non valido. I profili esistenti restano invariati.',undefined,true)}
  fill()
  catalog.addEventListener('input',e=>{e.stopPropagation();if(e.target!==find('[data-json]'))render()})
  catalog.addEventListener('click',e=>{
    const b=e.target.closest('button')
    if(!b)return
    const d=b.dataset
    if('defaults' in d||'insets' in d||'walls' in d){
      try{merge('walls' in d?wallCatalog():genericCatalog('insets' in d))}catch(err){message(err.message,undefined,true)}
    }
    if('all' in d)save(list)
    if('export' in d)save([list[d.export]])
    if('openJson' in d)find('[data-json]').click()
    if('pickProfile' in d)apply(list[d.pickProfile])
    if(d.create){
      activate(d.create,d.create==='guide'&&field('runner').value==='hidden')
      switchView(wallType(d.create)?'wall':'edit');preview()
      const spec=form.querySelector('#spec-'+d.create)
      spec.open=true;spec.scrollIntoView({block:'start'})
    }
  })
  find('[data-json]').onchange=async e=>{
    const file=e.target.files[0];e.target.value=''
    if(!file)return
    try{
      if(file.size>2000000)fail('Il file supera i 2 MB.')
      const text=await file.text()
      if(form.isConnected&&form.closest('dialog').open)merge(text)
    }catch(err){message(err.message,undefined,true)}
  }
  for(const group of groups){
    const type=group.dataset.library,name=group.querySelector('input'),pick=group.querySelector('select')
    const note=group.querySelector('p'),remove=group.querySelector('[data-remove]')
    const update=group.querySelector('[data-update]'),updateLabel=update.textContent
    const reset=()=>{remove.textContent='Elimina';update.textContent=updateLabel}
    form.addEventListener('input',reset)
    pick.onchange=reset
    group.addEventListener('click',e=>{
      const b=e.target.closest('button')
      if(!b)return
      try{
        const q=list.find(q=>q.type===type&&q.name===pick.value)
        if(b!==update)update.textContent=updateLabel
        if(b!==remove)remove.textContent='Elimina'
        if(b.hasAttribute('data-save')||b===update){
          const title=b===update?q?.name:name.value.trim()||field(type+'.name').value.trim()
          if(!title)fail('Inserisci il nome del profilo.')
          if(b!==update&&list.some(v=>v.type===type&&v.name===title))fail('Nome già in uso. Assegna un altro nome alla copia o aggiorna il profilo selezionato.')
          let data
          if(wallType(type))data=formWallProfile(type,k=>field(k).value)
          else{
            const {next,m}=preview()
            if(!m||m.hardwareIssues.length)fail('Correggi le quote prima di salvare il profilo.')
            data=profileData(next.bays[i],type)
          }
          const revised=checkedProfile({name:title,...data})
          if(b===update&&update.textContent===updateLabel){
            update.textContent='Conferma aggiornamento'
            message('Sostituisci “'+title+'” con i dati attuali. I progetti che lo usano restano invariati.',note)
            return
          }
          write(b===update?list.map(v=>v===q?revised:v):[...list,revised])
          field(type+'.name').value=title
          pick.value=title;name.value=''
          message('Profilo salvato nel browser.',note)
          preview()
        }else if(!q)fail('Profilo non disponibile.')
        else if(b.hasAttribute('data-use')){
          apply(q)
          message('Profilo caricato. Controlla le quote e premi Applica.',note)
        }else if(b===remove){
          if(remove.textContent==='Elimina'){remove.textContent='Conferma';message('Conferma per eliminare “'+q.name+'”.',note);return}
          write(list.filter(v=>v!==q))
          message('Profilo eliminato dal browser.',note)
        }
      }catch(err){message(err.message,note,true)}
    })
  }
}
