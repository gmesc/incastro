import {openerKey} from './aperture.js'
import {storage} from './runtime/storage.js'
import {family,families,thread,fastenerMates,engagement,unitCount} from './fissaggi.js'
import {pick,num,notice,toolDialog,bar,applyButton,numberOf,grid} from './strumenti-ui.js'
import {fmt} from './misure.js'
import {shopLibrary,shopJSON,groups,makersOf,filterShop,esc,chf,cash} from './shop-dati.js'
import {tableKey,useTableItem} from './famiglie.js'
import {encodeCSV} from './scambio.js'
import {technicalSearch} from './ricerca-tecnica.js'
import {assess,kitchenMatch,shopCup,usage,purchases,purchaseRows,associate,unlink,hardwareDraft,bayNumber} from './shop-progetto.js'
import {options,button,articleRow,detail} from './shop-schede.js'
import {compareDialog} from './fissaggi-confronto.js'
import {seatDialog} from './sedi.js'
import {editInventory} from './editor-inventario.js'
import {shopForms} from './shop-moduli.js'
import {shopViewer} from './shop3d.js'
import {materialEditor} from './materiali.js'
import {materialFor,toneName} from './finiture.js'
import {validate} from './mobile.js'
import {icon} from './icons.js'
import {installations,installedMap} from './shop-montaggi.js'

const filters=()=>({kind:'',familyKey:'',pitch:'',maker:'',query:'',order:'name',used:false,suitable:false})
const byId=id=>document.getElementById(id)
const narrow=()=>window.matchMedia('(max-width: 760px)').matches

// Mostra anche le finiture generiche e gli acquisti non più a catalogo
// quando l'utente chiede l'inventario del modello corrente.
export function projectArticles(library,p,m,part='',kitchen=null){
  const inUse=usage(p,m,library,kitchen)
  const rows=library.map(a=>{
    const used=inUse.get(a.id)||[]
    inUse.delete(a.id)
    const match=assess(a,p,m,a.kind==='board'?part:''),sites=kitchenMatch(a,kitchen)
    if(a.kind==='opener'&&sites.length)return {...a,used,match:{...match,ok:true,sites,reason:'Ante da provare nei moduli '+sites.join(', ')+'. Verifica appoggio e cerniere.'}}
    if(sites.length)return {...a,used,match:{...match,ok:true,sites,reason:'Quote compatibili in cucina · '+sites.join(', ')+'. Verifica dima, ingombri e attacchi reali.'}}
    return {...a,used,match}
  })
  for(const [id,used] of inUse){
    const offer=used[0].offer
    if(offer){
      const board=!offer.kind
      rows.push({...offer,kind:offer.kind||'board',mat:board?used[0].mat||m.parts.find(o=>o.id===used[0].target)?.mat||p.mat:undefined,
        cost:board&&offer.price!=null?cash(1e6*offer.price/(offer.w*offer.h)):offer.price,total:board?offer.price:null,
        unit:offer.unit||'m²',raw:{},used,missing:true,match:{ok:false,reason:'Articolo non più presente nello Shop. Prezzo e formato dal progetto.'}})
    }else{
      const o=m.parts.find(o=>o.id===used[0].target),f=materialFor(o,p)
      rows.push({...f,id,kind:'board',name:o.material,unit:'',raw:{},maker:'Incastro',cost:null,used,generic:true,
        match:{ok:false,reason:'Finitura generica del modello. Apri il pannello per associarlo a un articolo commerciale.'}})
    }
  }
  return rows
}

export function catalogue(api){
  const {state,notify,saveFile,update,navigate,hardware,modal}=api
  const library=shopLibrary(JSON.parse(byId('shop-seed').textContent),storage),viewer=shopViewer()
  const forms=shopForms({...api,library,refresh})
  const editor=materialEditor({...api,shop:(target,id)=>{
    part=target;sel=id||'';filter={...filters(),kind:'board'};focusDetail=!!id
    navigate('shop')
  }})
  let filter=filters(),part='',sel='',items=[],rows=[],host,focusDetail=false,paneTop=0
  const mounts=(p,m)=>installations(p,m,library.rows)
  function showArticle(row){
    filter={...filters(),used:true}
    part='';sel=row.id;focusDetail=true
    navigate('shop')
    renderDetail(row.target)
    byId('shList').querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest'})
  }
  const current=()=>rows.find(a=>a.id===sel)
  const root=()=>byId('shPage')
  function release(){
    viewer.release()
    if(root()){part='';focusDetail=false;paneTop=0}
    host=null
  }
  function refresh(id='',clear=false){
    if(!host)return
    if(clear){filter=filters();part=''}
    if(id){sel=id;focusDetail=true}
    mount(host)
    if(id)byId('shList')?.querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest'})
  }
  function mount(el){
    const {p,m}=state(),before=byId('shList')
    const scroll=before?.scrollTop||0
    paneTop=byId('shDetail')?.scrollTop||0
    host=el
    if(!m.parts.some(o=>o.id===part))part=''
    items=projectArticles(library.rows,p,m,part,api.activeKitchen?.())
    const links=mounts(p,m),mounted=installedMap(links)
    for(const a of items)if(a.kind!=='board'&&a.used.length){
      a.links=links.filter(r=>r.id===a.id).map(r=>({...r,active:r.places.some(c=>mounted.get(c.key)===r)}))
    }
    const makers=makersOf(items.filter(o=>filter.used||!o.missing&&!o.generic))
    if(!makers.includes(filter.maker))filter.maker=''
    const count=library.rows.length,boards=library.rows.filter(r=>r.kind==='board').length
    el.innerHTML=`<div id="shPage">
      <div class="sh-head">
        <div><h1>Shop</h1><p>${boards} pannelli · ${count-boards} articoli e accessori</p></div>
        <div class="sh-actions">
          ${button('new','Aggiungi','plus','primary')}
          ${button('fittingEditor','Editor ferramenta','edit')}
          ${button('import','Importa JSON','folder')}
          <input type="file" multiple hidden accept=".json,application/json" id="shFiles">
          <div class="sh-more">${button('more','•••','','outline','aria-label="Gestisci catalogo" aria-expanded="false"')}
            <div id="shMore" hidden>${button('shopping','Lista acquisti','list','')}
              ${button('export','Esporta JSON','download','',count?'':'disabled')}
              ${library.hasDefaults?button('restore','Recupera schede iniziali','reset',''):''}
            </div>
          </div>
        </div>
      </div>
      ${library.error?'<p role="alert" class="sh-error">'+esc(library.error)+'</p>':''}
      <div class="sh-bars">
        <label class="sh-search">${icon('list')}<input type="search" placeholder="Cerca nome, codice o caratteristica" aria-label="Cerca nello Shop" value="${esc(filter.query)}" id="shQuery"></label>
        <select aria-label="Categoria" id="shKind">${options([['','Tutte le categorie'],...Object.entries(groups)],filter.kind)}</select>
        <select aria-label="Produttore" id="shMaker">${options([['','Tutti i produttori'],...makers.map(a=>[a,a])],filter.maker)}</select>
        <select aria-label="Ordina per nome o prezzo" id="shOrder">${options([['name','Nome A–Z'],['nameDesc','Nome Z–A'],['price','Prezzo ↑'],['priceDesc','Prezzo ↓']],filter.order)}</select>
        <div class="sh-flags">
          ${button('used','In uso','','','aria-pressed="'+filter.used+'" title="Articoli e finiture in uso nel modello"')}
          ${button('suitable','Adatti','','','aria-pressed="'+filter.suitable+'" title="Adatti per le quote verificabili del modello"')}
          ${button('clear','','reset','','title="Azzera filtri" aria-label="Azzera filtri"')}
        </div>
      </div>
      <div id="shFasteners" hidden></div>
      <div class="sh-split">
        <div class="sh-left">
          <div class="sh-result"><span id="shCount" role="status"></span>${filter.used?button('shopping','Lista acquisti','list','link'):part?button('whole','Pannello '+part,'close','link','title="Torna al mobile intero"'):button('criteria','Criteri e prezzi','help','link')}</div>
          <div id="shList" aria-label="Articoli"></div>
        </div>
        <article id="shDetail" aria-label="Scheda articolo"></article>
      </div>
    </div>`
    root().onclick=click
    const onfilter=(id,key,type)=>{
      byId(id).addEventListener(type,e=>{filter[key]=e.target.value;focusDetail=false;renderList()})
    }
    onfilter('shQuery','query','input');onfilter('shKind','kind','change')
    onfilter('shMaker','maker','change');onfilter('shOrder','order','change')
    byId('shFiles').onchange=e=>{
      const list=Array.from(e.target.files);e.target.value=''
      forms.files(list).catch(e=>notify(e.message))
    }
    renderList(scroll)
    if(paneTop)byId('shDetail').scrollTop=paneTop
    el.scrollTop=0
  }
  function renderList(scroll=0){
    const extra=byId('shFasteners'),show=['connector','machineScrew','woodScrew'].includes(filter.kind)
    extra.hidden=!show
    if(!show){filter.familyKey='';filter.pitch=''}
    else{
      const stock=items.filter(a=>a.kind===filter.kind)
      const keys=Array.from(new Set(stock.map(family))).filter(Boolean)
      const threads=Array.from(new Set(stock.map(thread))).filter(Boolean).sort((a,b)=>a.localeCompare(b,'it',{numeric:true}))
      if(!keys.includes(filter.familyKey))filter.familyKey=''
      if(!threads.includes(filter.pitch))filter.pitch=''
      const id=document.activeElement?.id
      extra.innerHTML='<select id="shFamily" aria-label="Famiglia di fissaggi">'+options([['','Tutte le famiglie'],...keys.map(k=>[k,families[k]])],filter.familyKey)+'</select>'+
        (threads.length?'<select id="shThread" aria-label="Filetto metrico">'+options([['','Tutti i filetti'],...threads.map(k=>[k,k])],filter.pitch)+'</select>':'')+
        button('compareFix','Confronta','','outline','aria-label="Confronta i fissaggi filtrati"')
      extra.onchange=e=>{filter[e.target.id==='shFamily'?'familyKey':'pitch']=e.target.value;focusDetail=false;renderList()}
      if(['shFamily','shThread'].includes(id))byId(id)?.focus({preventScroll:true})
    }
    rows=filterShop(items.filter(o=>filter.used||!o.generic&&!o.missing),filter)
    if(show)extra.querySelector('[data-sh=compareFix]').disabled=!rows.length
    if(!current()){sel=rows[0]?.id||'';focusDetail=false;paneTop=0}
    byId('shCount').textContent=rows.length+(rows.length===1?' risultato':' risultati')+(filter.suitable?' · adatti per quote':'')
    const list=byId('shList')
    list.innerHTML=rows.length?rows.map(a=>articleRow(a,sel)).join(''):
      `<div class="sh-empty"><b>Nessun articolo</b><p>${library.rows.length?'Cambia la ricerca o i filtri.':'Importa una scheda JSON o aggiungi un articolo.'}</p>${button('clear','Azzera filtri','','link')}</div>`
    list.scrollTop=scroll
    renderDetail()
  }
  function subtotal(){
    const a=current(),n=byId('shQty')?.valueAsNumber
    if(!byId('shSubtotal'))return
    byId('shSubtotal').textContent=Number.isInteger(n)&&n>0&&n<=100000&&a.cost!=null?' · '+chf(cash(n*a.cost)):''
  }
  function renderDetail(chosen='',keep=false){
    const el=byId('shDetail'),a=current(),top=el.scrollTop
    root().classList.toggle('sh-inside',!!a&&focusDetail)
    viewer.release()
    if(!a){el.innerHTML='<div class="sh-empty">Seleziona un articolo per consultare dati e lavorazioni.</div>';return}
    const {m,p,sel:selected}=state()
    const chosenPart=a.kind==='board'&&m.parts.some(o=>o.id===(part||selected))?part||selected:''
    el.innerHTML=button('back','‹  Tutti i risultati','','link sh-back')+detail(a,state(),chosen||chosenPart)
    technicalSearch(el,{shop:true,sheet:shopCup(a,p,state().bay)})
    const pairs=el.querySelector('[data-mates]')
    if(pairs){
      if(api.activeKitchen?.())el.querySelector('[data-units]').innerHTML=button('units','Acquisti del modulo','kitchen','outline')
      const n=fastenerMates(a,library.rows).length
      if(n)pairs.innerHTML=button('mates','Confronta '+n+' abbinamenti '+esc(thread(a)),'joint','outline')
    }
    const target=byId('shTarget')
    if(target)target.onchange=()=>{
      if(a.kind==='board'){
        const check=assess(a,p,m,target.value)
        if(!narrow()||focusDetail)preview()
        const text=el.querySelector('.sh-match')
        text.classList.toggle('ok',check.ok);text.innerHTML=icon(check.ok?'check':'warning')+'<span>'+esc(check.reason)+'</span>'
      }else renderDetail(target.value,true)
    }
    if(byId('shQty')){byId('shQty').oninput=subtotal;subtotal()}
    if(target&&a.kind==='board'&&chosenPart)target.onchange()
    if(!narrow()||focusDetail)preview()
    el.scrollTop=keep?top:0
  }
  function preview(){
    const h=byId('sh3d'),a=current()
    if(!h?.clientWidth||!a)return
    const target=byId('shTarget')?.value
    const variant=a.kind==='board'&&a.used?.find(u=>u.target===target&&u.mat===a.mat)
    const sample=variant?{...a,tint:variant.tint,layers:variant.layers}:a
    const key=JSON.stringify([a.id,sample.tint,sample.layers])
    if(h.dataset.sample===key&&h.hasChildNodes())return
    h.dataset.sample=key
    const wrap=h.closest('.sh-figure')
    if(a.kind==='board')wrap.querySelector('[data-variant]').textContent='Campione indicativo'+
      (sample.mat==='mdf'&&sample.tint?' · '+toneName(sample.tint):'')
    wrap.classList.toggle('sh-no3d',!viewer.show(h,sample))
  }
  window.matchMedia('(max-width: 760px)').addEventListener('change',preview)
  function shopping(all=false){
    const {p,layout}=state(),kitchen=api.activeKitchen?.()
    const plan=all?kitchen.layout:layout
    const summary=all?purchases(null,plan,kitchen):purchases(p,plan)
    const grainWarnings=plan.grainErrors?.map(e=>'<p class="sh-error">Venatura '+esc(e.id)+' · '+esc(e.error)+'</p>').join('')||''
    const {list,total,unknown,generic,unplaced}=summary
    const lines=list.map(r=>`<div class="sh-buy"><div><b>${esc(r.name)}</b>
      <p>${esc([r.seller,r.sku||r.code,r.variant].filter(Boolean).join(' · '))}</p><p>${esc(r.targets.join(' · '))}</p>
      <p>${r.qty} × ${chf(r.price)} · ${esc(r.unit)}</p></div><b>${chf(r.subtotal)}</b></div>`).join('')
    modal('Lista acquisti',`<div class="sh-form" id="shPurchases">${kitchen?'<div class="sh-actions"><button id="shBuyScope" class="outline">'+(all?'Mostra il mobile':'Mostra la cucina')+'</button></div>':''}<h3>${esc(all?kitchen.view.name:p.name)} · ${chf(total)}</h3>
      <p>Fogli interi, ferramenta e incassi del progetto aperto, con i prezzi al momento dell’assegnazione. Il subtotale è indipendente dalla stima dell’assistente.</p>
      ${generic?'<p>Fogli senza articolo Shop esclusi · '+generic+'.</p>':''}
      ${unknown?'<p>Articoli senza prezzo esclusi dal subtotale · '+unknown+'.</p>':''}
      ${unplaced.length?'<p class="sh-error">Piano incompleto. Controlla i pezzi '+esc(unplaced.join(', '))+'.</p>'+grainWarnings:''}
      ${lines||'<p>Assegna un articolo dello Shop per inserirlo nella lista acquisti.</p>'}
      <div class="sh-actions"><button type="button" id="shBuyCSV" class="primary" ${list.length&&!unplaced.length?'':'disabled'}>${icon('download')}Esporta acquisti CSV</button></div></div>`)
    if(kitchen)byId('shBuyScope').onclick=()=>shopping(!all)
    byId('shBuyCSV').onclick=()=>saveFile(' - acquisti.csv',encodeCSV(purchaseRows(summary)),'text/csv;charset=utf-8',all?kitchen.view.name:p.name)
  }
  function changeProject(q,message){
    validate(q)
    if(update(q))notify(message)
  }
  function click(e){
    const b=e.target.closest('button'),cmd=b?.dataset.sh
    const more=byId('shMore')
    more.hidden=!(cmd==='more'&&more.hidden)
    root().querySelector('[data-sh=more]').setAttribute('aria-expanded',!more.hidden)
    if(!b)return
    if(b.dataset.article){
      byId('shList').querySelector('[aria-pressed=true]')?.setAttribute('aria-pressed',false)
      sel=b.dataset.article
      b.setAttribute('aria-pressed',true)
      focusDetail=true
      renderDetail()
      if(narrow())byId('shDetail').querySelector('h2').focus({preventScroll:true})
      return
    }
    const a=current(),{p,m,bay}=state(),target=byId('shTarget')?.value
    try{
      switch(cmd){
        case 'tableSpec':changeProject(useTableItem(p,tableKey(a.id)),'Configurazione e fabbisogno del tavolo aggiornati.');break
        case 'kitchen':if(state().kitchenSelected)api.kitchen(a);break
        case 'units':moduleOrder(api,a);break
        case 'seats':seatDialog(api,a);break
        case 'compareFix':compareDialog({...api,close:()=>byId('dialog').close()},rows,id=>refresh(id));break
        case 'mates':mateEditor(api,a,library.rows);break
        case 'used':
        case 'suitable':
          filter[cmd]=!filter[cmd];focusDetail=false
          if(cmd==='used'){mount(host);root().querySelector('[data-sh=used]').focus({preventScroll:true})}
          else{b.setAttribute('aria-pressed',filter[cmd]);renderList()}
          break
        case 'clear':filter=filters();part='';focusDetail=false;refresh();break
        case 'whole':part='';refresh();break
        case 'back':{
          focusDetail=false;root().classList.remove('sh-inside')
          const row=byId('shList').querySelector('[aria-pressed=true]')
          row?.focus({preventScroll:true});row?.scrollIntoView({block:'nearest'})
          break
        }
        case 'holes':{
          const spec=byId('shDetail').querySelector('.sh-specs')
          if(spec){
            spec.open=true
            spec.querySelector('summary').focus({preventScroll:true})
            spec.scrollIntoView({block:'start'})
          }
          break
        }
        case 'criteria':
          modal('Criteri dello Shop',`<div class="sh-form"><p><b>In uso</b> mostra le assegnazioni, le finiture generiche e i profili dell’editor riconosciuti per produttore e codice univoci. Per includere un profilo riconosciuto nella lista acquisti, aggiungilo al modello.</p>
            <p><b>Adatti</b> verifica la compatibilità dimensionale con almeno un pezzo o vano. Per il legno considera formato, vena, rifilo, lama e spessore attuale. Puoi assegnare altri spessori confermando il ricalcolo.</p>
            <p>Per la ferramenta contano le quote dichiarate e il tipo di montaggio. Per gli incassi il filtro considera anche le nicchie della cucina e gli scassi con quote dichiarate. I prodotti con un ingombro maggiore vanno provati nell’editor del piano. Una scheda incompleta può richiedere verifica manuale. Controlla gli abbinamenti, le portate, i fissaggi e i centri sulle istruzioni originali prima di lavorare.</p>
            <p><b>Prezzi in CHF</b> ordinati al m² per il legno, per unità di vendita per la ferramenta, IVA inclusa se dichiarata. Filtra per categoria per confrontare unità omogenee. Le schede sono locali e non aggiornano i prezzi in rete.</p>
            <p>L’anteprima 3D riproduce la forma generale. Le quote valide sono quelle della scheda tecnica verificata.</p></div>`)
          break
        case 'fittingEditor':case 'fittingEdit':editInventory({modal,library,refresh,notify},cmd==='fittingEdit'?a:null);break
        case 'new':forms.create(filter.kind||'board');break
        case 'edit':forms.edit(a);break
        case 'import':byId('shFiles').click();break
        case 'shopping':shopping();break
        case 'export':saveFile('.shop.json',shopJSON(library.rows),'application/json','Incastro');break
        case 'restore':{
          const count=library.rows.length
          library.restore();refresh('',true);notify('Schede recuperate · '+(library.rows.length-count)+'. Le altre restano invariate.')
          break
        }
        case 'remove':forms.remove(a);break
        case 'push':api.opening(openerKey(a.id));break
        case 'apply':forms.assign(a,target);break
        case 'mount':{
          const link=a.links.find(r=>r.target===b.dataset.target)
          if(link?.places.length)api.inspect(link)
          break
        }
        case 'attach':{
          const n=byId('shQty')
          if(n.reportValidity())changeProject(associate(p,a,n.valueAsNumber,target),'Articolo associato al progetto. Lavorazioni invariate.')
          break
        }
        case 'unlink':changeProject(unlink(p,a,b.dataset.target),a.kind==='board'?'Il pezzo segue di nuovo il materiale del mobile.':'Acquisto rimosso. Il profilo tecnico rimane nell’editor.');break
        case 'piece':editor.editFinish(b.dataset.target);break
        case 'editor':
        case 'configure':{
          const wall=['hanger','rail'].includes(a.kind),i=wall?bay:bayNumber(target)
          const {q,notes}=cmd==='editor'?hardwareDraft(p,m,a,i):{q:p,notes:[]}
          hardware({dataset:{bay:i,pensile:wall}},q,notes)
          break
        }
        case 'spinLeft':viewer.rotate(-.4,0);break
        case 'spinRight':viewer.rotate(.4,0);break
        case 'reset3d':viewer.reset();break
      }
    }catch(err){notify(err.message)}
  }
  function tableTools(){
    filter={...filters(),query:'tavoli'}
    part='';sel='';focusDetail=false
    mount(host)
  }
  return {mount,release,mounts,showArticle,tableTools,articles:()=>library.rows,...editor}
}

function mateEditor(api,a,library){
  const choices=fastenerMates(a,library),{p}=api.state(),units=api.activeKitchen?.()?.units||[]
  const where=()=>units[+form.elements.dest?.value-1]
  const form=toolDialog(api,'Abbinamenti · '+esc(thread(a)),'ixMates',
    '<h3>'+esc(a.name)+'</h3>'+(units.length?pick('dest','Aggiungi agli acquisti di',0,[[0,'Mobile · '+p.name],...units.map(u=>[u.index+1,u.id+' · '+u.q.name])]):'')+
    pick('pair','Controparte con lo stesso filetto nominale',choices[0].id,choices.map(o=>[o.id,o.name+' · '+o.maker+' · '+chf(o.cost)]))+
    grid(num('stack','Pacco attraversato',p.t)+num('extra','Rondelle e distanziali',0)+num('count','Abbinamenti',1,'pz'))+
    '<div data-pack></div>'+
    '<div data-summary aria-live="polite"></div>'+
    notice('Usa la lunghezza dal riferimento della testa indicato dal produttore. Verifica passo, materiale, coppia e tipo di accoppiamento. Il confronto non abilita fori automatici.')+
    bar(applyButton('Aggiungi le confezioni agli acquisti')),
    (cmd,el)=>{
      const unit=where(),source=unit?.q||p
      if(cmd==='change'&&el.name==='dest')form.elements.stack.value=fmt(source.t)
      const other=choices.find(o=>o.id===form.elements.pair.value)
      if(cmd==='save'){
        const count=quantity()
        const add=(q,item)=>associate(q,item,(q.fittings?.find(f=>f.id===item.id&&f.target==='mobile')?.qty||0)+Math.ceil(count/unitCount(item)))
        const q=add(add(source,a),other)
        validate(q)
        if(unit)api.saveUnit(unit.index,q)
        else if(!api.update(q))return
        document.getElementById('dialog').close()
        api.notify('Abbinamento aggiunto agli acquisti. Le quantità sono modificabili nello Shop.');return
      }
      render()
    })
  function quantity(){
    const count=numberOf(form.elements.count)
    if(!Number.isInteger(count)||count<1||count>100000)throw Error('Indica da 1 a 100000 abbinamenti interi.')
    return count
  }
  function render(){
    const other=choices.find(o=>o.id===form.elements.pair.value),target=form.querySelector('[data-summary]')
    const count=quantity()
    form.querySelector('[data-pack]').innerHTML=[a,other].map(item=>{
      const n=Math.ceil(count/unitCount(item))
      return notice(item.name+' · '+n+' × '+item.unit+' · '+chf(item.cost==null?null:n*item.cost))
    }).join('')+notice('Uso i pezzi per confezione riportati nella scheda. Se manca il dato conto una unità di vendita per abbinamento.')
    const [female,male]=a.raw.specifiche_tecniche?.filetto_interno?[a,other]:[other,a]
    if(!['insert','tNut','sleeve'].includes(family(female))||male.kind!=='machineScrew'||!male.raw.dimensioni?.lunghezza_mm){
      target.innerHTML=notice('Stesso filetto nominale. Per questo accoppiamento servono le quote della giunzione per calcolare la presa.')
      return
    }
    const r=engagement(female,male,numberOf(form.elements.stack),numberOf(form.elements.extra))
    target.innerHTML=notice('Penetrazione teorica '+fmt(r.reach)+' mm. '+(r.body?'Lunghezza del corpo '+fmt(r.body)+' mm. ':'')+r.limit,r.reach<=0||r.reach>r.body)
  }
  render()
}

function moduleOrder(api,a){
  const units=api.activeKitchen().units
  const options=units.map(u=>[u.index,u.id+' · '+u.q.name])
  const current=u=>u.q.fittings?.find(f=>f.id===a.id&&f.target==='mobile')
  const first=units.find(current)||units[0]
  const form=toolDialog(api,'Acquisti della cucina','ixOrder',
    '<h3>'+esc(a.name)+'</h3>'+grid(pick('unit','Cassa di destinazione',first.index,options)+num('qty','Unità di vendita',current(first)?.qty||1,'pz'),2)+
    '<div data-summary aria-live="polite"></div>'+notice('La quantità indicata sostituisce quella del modulo. Mantieni sincronizzate le sedi già tracciate. Per rimuovere una voce senza sedi indica zero.')+
    bar(applyButton('Aggiorna il modulo')),(cmd,el)=>{
      const u=units[+form.elements.unit.value],old=current(u)
      if(cmd==='change'&&el.name==='unit')form.elements.qty.value=old?.qty||1
      const qty=numberOf(form.elements.qty)
      if(!Number.isInteger(qty)||qty<0||qty>100000)throw Error('Indica da 0 a 100000 unità intere.')
      update(u,qty)
      if(cmd!=='save')return
      if(old?.inserts&&old.inserts.seats.length>qty*unitCount(a))throw Error('Rivedi prima le sedi previste per il modulo.')
      if(!old&&!qty)throw Error('Articolo assente nel modulo.')
      const q=qty?associate(u.q,a,qty):unlink(u.q,a,'mobile')
      validate(q)
      api.saveUnit(u.index,q)
      document.getElementById('dialog').close()
      api.notify('Acquisti aggiornati · '+u.id)
    })
  function update(u,n){
    const old=current(u)
    form.querySelector('[data-summary]').innerHTML=notice('Nel modulo · '+(old?.qty||0)+' unità'+(old?.inserts?' · '+old.inserts.seats.length+' sedi':'')+
      '. Nuova quantità · '+n+' × '+a.unit+' · '+(n?chf(a.cost==null?null:n*a.cost):'Rimuovi'))
  }
  update(first,current(first)?.qty||1)
}
