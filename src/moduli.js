import {recipes,kitchenExample,isWall,generateModule,newKitchen,readKitchen,configure,shellOf,assemble,kitchenRows,batchDrawings} from './cucina.js'
import {fmt,mats} from './mobile.js'
import {scene3D} from './scena.js'
import {drawing} from './tavola.js'
import {standaloneDrawings} from './tavole.js'
import {exportOBJ,encodeCSV} from './scambio.js'
import {kitchenBook} from './rapporti.js'
import {passText} from './seghe.js'

const key='incastro.cucina.v1'
function keepStock(q,current){
  q.stock={...current.stock}
  for(const k of ['fence','benchMax','cross'])q.estimate[k]=current.estimate[k]
  return q
}
const fits=[['between','Tra i fianchi'],['cover','Continuo']]
const digits=['w','h','d','base','t','back','n','doors','bays','space','level','gap','offset','depth','bit','clearance']
const total=q=>[q.w,q.h,q.d].map(fmt).join(' × ')
const access=(i,active)=>'data-index="'+i+'" aria-pressed="'+(i===active)+'"'
const recipeOptions=Object.entries(recipes).map(([k,r])=>[k,r.label])
const safe=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')

export function kitchenController(ui,app){
  const {field,select,act,section,table,cell,multi,warn}=ui
  const selectK=(k,label,v,choices)=>select('k.'+k,label,v,choices)
  const fieldK=(k,label,v,unit)=>field('k.'+k,label,v,null,unit)
  const choices=n=>Array.from({length:n+1},(_,i)=>[i,String(i)])
  let file,result,active=0,mode='shell',stored=false,open=false,highlight=true,sheet=0
  let viewer,host,failed=false,cache=null,cacheOpen,editedIndex=-1
  const past=[],future=[]
  const snapshot=()=>({file,active,mode,editedIndex})
  function ensure(){
    if(!file){
      try{
        const old=localStorage.getItem(key)
        if(old){file=readKitchen(JSON.parse(old));stored=true}
      }catch{app.notify('Composizione locale non disponibile. Puoi aprire un file cucina.')}
      file??=newKitchen(app.current())
    }
    result??=assemble(file)
    return result
  }
  function restore(state){
    ;({file,active,mode,editedIndex}=state)
    result=null;sheet=0;ensure()
    try{localStorage.setItem(key,JSON.stringify(file));stored=true}catch{stored=false}
    app.paint()
  }
  function commit(next,index=active,display=mode,editing=editedIndex){
    const clean=readKitchen(next)
    for(const {q} of clean.modules.slice(1))keepStock(q,clean.modules[0].q)
    if(file&&JSON.stringify(clean)===JSON.stringify(file)&&active===index&&mode===display){app.fields();return}
    if(file){past.push(snapshot());if(past.length>60)past.shift()}
    future.length=0
    restore({file:clean,active:index,mode:display,editedIndex:editing})
  }
  function apply(fn){
    try{fn()}catch(e){app.notify(e.message);app.fields()}
  }
  function undo(redo){
    const src=redo?future:past
    if(!src.length)return
    ;(redo?past:future).push(snapshot());restore(src.pop())
  }
  function change(k,value){
    apply(()=>{
      if(k==='mode'){mode=value;app.fields();return}
      if(k==='level'){commit({...file,level:value});return}
      const next=structuredClone(file),entry=next.modules[active]
      if(k==='type'){
        next.modules[active]={...generateModule(value,entry.q),space:entry.space}
        commit(next,active,value==='custom'?'outer':'shell',-1)
        return
      }
      if(digits.includes(k))value=Number(value)
      if(k==='fixed')value=!!Number(value)
      const params=['offset','depth','bit','clearance'].includes(k)?{groove:{[k]:value}}:{[k]:value}
      next.modules[active]=configure(entry,params,mode)
      commit(next)
    })
  }
  function fields(){
    ensure()
    const {q,type,space,id}=result.units[active],r=recipes[type]
    const {w,h,d}=mode==='shell'?shellOf(q):q
    const uniform=k=>q.bays.every(b=>b[k]===q.bays[0][k])
    const bayField=(k,label,opts)=>uniform(k)?selectK(k,label,q.bays[0][k],opts):
      '<p class="note">'+label+' diversi. Modifica i vani in Modello.</p>'
    const back=q.back?q.backMode:'none'
    return section(id+' · Modello iniziale',selectK('type','Tipo',type,recipeOptions)+
      '<p class="note">Cambiare tipo ripristina le quote e la struttura del modulo attivo.</p>')+
      section('Dimensioni',selectK('mode','Riferimento',mode,[['shell','Cassa'],['outer','Ingombro']])+
        fieldK('w','Larghezza',w)+
        (r.widths.length?'<div class="k-widths">'+multi(r.widths,v=>act('kWidth',v,null,'','data-width="'+v+'" aria-pressed="'+(v===w)+'"'))+'</div>':'')+
        fieldK('h','Altezza',h)+fieldK('d','Profondità',d)+(!isWall(type)?fieldK('base','Zoccolo',q.base):'')+
        '<p class="note">'+(mode==='shell'?'Cassa con schiena, senza zoccolo e ante. Ingombro ':'Ingombro con schiena, zoccolo e ante. Cassa ')+
        '<b>'+total(mode==='shell'?q:shellOf(q))+' mm</b>. Piano di lavoro escluso.</p>')+
      section('Struttura',fieldK('t','Spessore',q.t)+
        selectK('mat','Materiale',q.mat,Object.entries(mats).map(([k,v])=>[k,v[0]]))+
        selectK('bays','Vani',q.bays.length,choices(6).slice(1))+bayField('n','Ripiani per vano',choices(12))+
        bayField('doors','Ante per vano',[[0,'Nessuna'],[1,'Singola'],[2,'Doppia']])+
        selectK('fixed','Ripiani',+q.fixed,[[0,'Mobili'],[1,'Fissi']])+
        (q.bays.some(b=>b.doors)?fieldK('gap','Fuga ante',q.gap):'')+
        selectK('bottomFit','Fondo',q.bottomFit,fits)+selectK('topFit','Cielo',q.topFit,fits)+
        '<p class="note">Cambiando il numero di ripiani si uniformano le quote e i carichi.</p>')+
      section('Schiena e giunti',selectK('backMode','Schiena',back,[['none','Assente'],['applied','Applicata'],['groove','In cava']])+
        (q.back?fieldK('back','Spessore',q.back):'')+
        (q.backMode==='groove'?fieldK('offset','Lembo retro',q.groove.offset)+fieldK('depth','Profondità cava',q.groove.depth)+fieldK('bit','Fresa OF 1400',q.groove.bit)+fieldK('clearance','Gioco spessore',q.groove.clearance):'')+
        selectK('method','Giunti',q.method,[['domino','DOMINO'],['none','Esclusi']]))+
      section('Posizione',fieldK('space','Spazio a sinistra',space)+fieldK('level','Base dei pensili',file.level)+
        '<p class="note">Le due file iniziano a sinistra, con il retro alla parete. Lo spazio precede il modulo nella sua fila. Quota dei pensili dal pavimento.</p>')
  }

  function pick(i){
    if(!result.units[i]||i===active)return
    active=i;mode=file.modules[i].type==='custom'?'outer':'shell'
    app.paint()
  }
  function preview(){
    const u=result.units[active]
    return '<div class="card k-card"><div class="k-tools"><div><b>'+u.id+' · '+safe(u.q.name)+'</b><p>'+total(u.q)+' mm · '+u.model.parts.length+' pezzi · '+u.model.tenons.length+' tasselli</p></div><div>'+
      (failed||!app.webgl()?'':act('kFit','Inquadra','fit','link')+act('kFront','Fronte','box','link'))+
      act('kOpen',open?'Mostra ante':'Nascondi ante','doors','link')+
      (result.units.length>1?act('kHighlight','Evidenzia',null,'outline','aria-pressed="'+highlight+'"'):'')+'</div></div>'+
      '<div id="kStage"></div></div>'
  }
  function page(){
    const {view,model,units,layout,conflicts,issues,stock}=ensure()
    const blocked=conflicts.length||layout.unplaced.length
    const stop=blocked?'disabled title="Risolvi sovrapposizioni e pezzi fuori formato"':''
    const collisions=conflicts.length?warn(conflicts.slice(0,3).join(' ')+(conflicts.length>3?' Altre sovrapposizioni da correggere.':'')):''
    const excluded=layout.unplaced.length?warn('Fuori formato · '+layout.unplaced.join(', ')+'. Controlla il foglio di partenza.'):''
    const warnings=issues.length?warn('Giunti da verificare. '+issues.slice(0,2).join(' ')):''
    const activeUnit=units[active]
    const one=units.length===1
    const advice=units.some(u=>isWall(u.type))?'Verifica staffe, portata della parete e ancoraggi dei pensili. ':''
    const nav='<div class="head"><div><h1>Generatore di mobili</h1><p>'+units.length+(one?' modulo':' moduli')+' · '+total(view)+' mm · '+model.parts.length+' pannelli</p></div><div>'+
      act('settings','Misure','settings','outline mobileOnly')+act('kAdd','Aggiungi modulo','plus','outline')+act('kEdit','Apri '+activeUnit.id+' in Modello','box','primary')+'</div></div>'
    const list=table(['Modulo','Tipo','Ingombro L × H × P','X','Y','Pezzi','Tasselli'],multi(units,u=>
      '<tr data-kmodule="'+u.index+'" class="'+(u.index===active?'current':'')+'">'+cell(act('kPick',u.id,null,'link',access(u.index,active)))+
      cell(recipes[u.type].label)+cell(total(u.q))+cell(fmt(u.x))+cell(fmt(u.y))+cell(u.model.parts.length)+cell(u.model.issues.length?'Sospesi':u.model.tenons.length)+'</tr>'))
    const tools='<div class="k-tools"><h2>Composizione</h2><div>'+
      act('kLeft','Indietro',null,'link',!active?'disabled':'')+act('kRight','Avanti',null,'link',active===units.length-1?'disabled':'')+
      act('kCopy','Duplica','layers','link')+act('kRemove','Rimuovi','close','link',one?'disabled':'')+
      act('kReplace',active===editedIndex?'Aggiorna da Modello':'Sostituisci da Modello','reset','outline')+'</div></div>'
    const status=layout.sheets.length+' fogli · '+fmt(Math.round(layout.yield*1000)/10)+'% di resa'
    const layoutTools='<div class="k-tools"><div><h2>Taglio congiunto</h2><p>'+status+' · '+fmt(stock.w)+' × '+fmt(stock.h)+' mm · rifilo '+fmt(stock.trim)+' mm</p></div><div>'+
      act('kStock','Formato e sega','settings','link')+act('kCSV','Distinta','download','link',stop)+
      act('kOBJ','OBJ','box','link',conflicts.length?'disabled':'')+act('kDraw','Tavole HTML','ruler','outline',conflicts.length?'disabled':'')+
      act('print','Stampa tagli','print','primary',stop)+'</div></div>'
    const bottom='<div class="card k-card">'+layoutTools+(!blocked?cutView(layout,stock):'')+'</div>'
    return nav+collisions+excluded+warnings+preview()+'<div class="card k-card">'+tools+list+'</div>'+
      '<p class="k-foot">Due file indipendenti per moduli a terra e pensili. X da sinistra, Y dal pavimento. '+advice+
      'Le dimensioni sono nominali. Piano di lavoro, elettrodomestici, cerniere e ancoraggi sono esclusi.</p>'+bottom+
      '<p class="k-foot">La composizione ha il suo salvataggio. Apri un modulo in Modello per personalizzare i vani e i giunti. Torna qui e scegli Aggiorna da Modello per riportare le modifiche.</p>'
  }
  function cutView(layout,stock){
    const s=layout.sheets[sheet]
    if(!s)return ''
    const selector='<select id="kSheet" aria-label="Foglio di taglio">'+multi(layout.sheets,(q,i)=>'<option value="'+i+'" '+(i===sheet?'selected':'')+'>Foglio '+(i+1)+' · '+q.material+' · '+fmt(q.t)+' mm</option>')+'</select>'
    const cuts=table(['N.','Utensile','Origine X · Y','Rettangolo','Quota','Taglio'],multi(s.cuts,(cut,i)=>'<tr>'+[i+1,passText(stock,cut),fmt(cut.section.x)+' · '+fmt(cut.section.y),fmt(cut.section.w)+' × '+fmt(cut.section.h),fmt(cut.size)+(cut.axis==='x'?' da sinistra':' dall’alto'),cut.axis==='x'?'Verticale':'Orizzontale'].map(cell).join('')+'</tr>'))
    return '<div class="k-cut">'+selector+'<div class="k-sheet">'+drawing(s)+'</div><details><summary>Sequenza di taglio · '+s.cuts.length+' passate dopo il rifilo</summary><p>Origini dal foglio lordo. Quota sulla singola sezione fino all’inizio del solco.</p>'+cuts+'</details></div>'
  }

  function render(){
    const mount=document.getElementById('kStage')
    if(!mount)return
    const {units,model,view}=result
    if(!failed&&app.webgl()){
      try{
        if(!viewer){
          host=document.createElement('div')
          host.className='k-view'
          host.innerHTML='<svg data-dims aria-hidden="true"></svg><svg data-axes viewBox="0 0 72 72" aria-hidden="true"></svg>'
          mount.append(host)
          viewer=scene3D(host,id=>{
            if(typeof id==='string'&&id)pick(+id.slice(1,3)-1)
          },()=>{})
        }
        mount.append(host)
        viewer.resize()
        if(cache!==model||cacheOpen!==open){
          viewer.update(view,model,{dims:true,open,preview:true})
          cache=model;cacheOpen=open
        }
        viewer.select(highlight&&units.length>1?units[active].id:'')
        return
      }catch{failed=true}
    }
    const panels=[...model.parts].sort((a,b)=>a.xyz[2]-b.xyz[2])
    mount.innerHTML='<svg viewBox="0 0 '+view.w+' '+view.h+'" aria-label="Prospetto frontale della composizione" class="k-fallback">'+
      multi(panels,o=>(open&&o.role==='door')?'':'<rect x="'+o.xyz[0]+'" y="'+(view.h+model.originY-o.xyz[1]-o.size[1])+'" width="'+o.size[0]+'" height="'+o.size[1]+'" fill="'+(highlight&&active===o.module&&units.length>1?'#8bc6ae':mats[o.mat][1])+'" stroke="#59432f" stroke-width="2"/>')+'</svg>'
  }
  function offer(){
    app.modal('Aggiungi un mobile','<p>Misure della cassa in mm, nell’ordine larghezza, altezza e profondità. Puoi modificare ogni quota.</p>'+
      '<div class="k-choose">'+multi(recipeOptions,([type,label])=>{
        const r=recipes[type]
        return act('kNewUnit','<span><b>'+label+'</b><small>'+total(r)+' mm</small></span>',null,'template','data-type="'+type+'"')
      })+'</div>'+act('kInclude','Aggiungi il progetto aperto in Modello','plus','outline'))
  }
  function include(type){
    apply(()=>{
      const next=structuredClone(file)
      const entry=type?generateModule(type,next.modules[0].q):{type:'custom',q:structuredClone(app.current()),space:0}
      next.modules.push(entry)
      commit(next,next.modules.length-1,entry.type==='custom'?'outer':'shell')
      app.close()
    })
  }
  function move(delta){
    const i=active+delta
    if(i<0||i>=file.modules.length)return
    const next=structuredClone(file)
    ;[next.modules[active],next.modules[i]]=[next.modules[i],next.modules[active]]
    commit(next,i,mode,editedIndex===i?active:editedIndex===active?i:editedIndex)
  }
  function replace(){
    const next=structuredClone(file),entry=next.modules[active]
    const original=entry.q
    entry.q=structuredClone(app.current())
    const label=recipes[entry.type].label+' · '
    if(entry.q.name===label+fmt(original.w))entry.q.name=label+fmt(entry.q.w)
    keepStock(next.modules[0].q,file.modules[0].q)
    if(editedIndex!==active)entry.type='custom'
    commit(next,active,'outer',active)
    app.notify('Modulo aggiornato. Per annullare usa ⌘ Z.')
  }
  function edit(){
    editedIndex=active
    const q=structuredClone(file.modules[active].q)
    q.stock={...file.modules[0].q.stock}
    app.edit(q)
    app.notify('Modifica il mobile, poi torna in Cucina e scegli Aggiorna da Modello.')
  }
  function save(){
    saveAs('.cucina.incastro.json',JSON.stringify(file,null,2),'application/json')
  }
  function saveAs(suffix,data,type){
    app.saveFile(suffix,data,type,file.name)
  }
  function menu(){
    app.modal('Composizione cucina','<form id="kRename"><label>Nome della composizione<input aria-label="Nome composizione" name="name" maxlength="72" required value="'+safe(file.name)+'"></label><button class="primary">Rinomina</button></form>'+
      '<div class="filebuttons">'+act('open','Apri file','folder','outline')+act('save','Salva cucina','save','outline')+'</div>'+
      '<p>Il file cucina contiene tutti i moduli. La composizione e il singolo mobile hanno salvataggi e cronologie distinti.</p>'+
      '<div class="filebuttons">'+act('kNew','Nuova composizione','plus','outline')+act('kExample','Esempio di 5 moduli','box','outline')+'</div>'+
      '<p>Le misure proposte sono riferimenti dimensionali modificabili. Verifica i componenti reali e l’ingombro delle aperture.</p>')
  }
  function stockForm(){
    const q=file.modules[0].q,s=q.stock
    app.modal('Foglio comune e seghe','<form id="kStockForm">'+
      select('saw','Sega',s.saw,[['tsc','TSC 55'],['dewalt','DWE7492'],['mixed','TSC + DWE']])+
      field('w','Lunghezza',s.w)+field('h','Larghezza',s.h)+field('trim','Rifilo per lato',s.trim)+
      field('tsc','Solco TSC 55',s.tsc)+field('dewalt','Solco DWE7492',s.dewalt)+
      field('fence','Guida utile DWE',q.estimate.fence)+field('benchMax','Sezione max DWE',q.estimate.benchMax)+field('cross','Corsa trasversale',q.estimate.cross)+
      '<p>Le parti si raggruppano per materiale e spessore. In modalità mista controlla i limiti del banco. Corsa 0 esclude i tagli trasversali al banco.</p>'+
      '<p role="alert" class="k-error"></p><button class="primary">Applica a tutti i moduli</button></form>')
    const form=document.getElementById('kStockForm')
    for(const el of form.querySelectorAll('[data-field]')){
      el.dataset.kstock=el.dataset.field
      delete el.dataset.field
    }
  }
  function submit(form,number){
    const next=structuredClone(file)
    if(form.id==='kRename')next.name=form.elements.name.value.trim()
    else if(form.id==='kStockForm'){
      for(const el of form.querySelectorAll('[data-kstock]')){
        const k=el.dataset.kstock,v=k==='saw'?el.value:number(el.value)
        for(const {q} of next.modules)(Object.hasOwn(q.stock,k)?q.stock:q.estimate)[k]=v
      }
    }else return
    try{commit(next);app.close()}catch(e){
      const out=form.querySelector('.k-error')
      if(out)out.textContent=e.message
      else app.notify(e.message)
    }
  }
  function load(data){
    const next=readKitchen(data)
    ensure();commit(next,0,'shell',-1)
    app.enter()
  }
  function status(){
    const {conflicts,layout,view}=ensure()
    return {name:file.name,undo:!!past.length,redo:!!future.length,
      message:conflicts.length?'Moduli sovrapposti':layout.unplaced.length?'Pezzi fuori formato':stored?'Cucina salvata sul dispositivo':'Usa Salva per conservare la cucina',
      dims:total(view)+' mm',blocked:!!(conflicts.length||layout.unplaced.length)}
  }
  const actions={
    kAdd:offer,kNewUnit:b=>include(b.dataset.type),kInclude:()=>include(),
    kPick:b=>pick(+b.dataset.index),kWidth:b=>change('w',+b.dataset.width),
    kEdit:edit,kReplace:()=>apply(replace),kLeft:()=>move(-1),kRight:()=>move(1),
    kExample:()=>{commit(kitchenExample(),0,'shell',-1);app.close()},
    kNew:()=>{commit(newKitchen(app.current()),0,'shell',-1);app.close()},
    kStock:stockForm,
    kCopy:()=>apply(()=>{
      const next=structuredClone(file)
      next.modules.splice(active+1,0,{...structuredClone(next.modules[active]),space:0})
      commit(next,active+1,mode,editedIndex>active?editedIndex+1:editedIndex)
    }),
    kRemove:()=>{
      if(file.modules.length<2)return
      const next=structuredClone(file)
      next.modules.splice(active,1)
      commit(next,Math.min(active,next.modules.length-1),mode,editedIndex===active?-1:editedIndex>active?editedIndex-1:editedIndex)
    },
    kFit:()=>viewer?.fit('iso'),kFront:()=>viewer?.fit('front'),
    kOpen:()=>{open=!open;app.paint()},
    kHighlight:()=>{highlight=!highlight;app.paint()},
    kCSV:()=>saveAs(' - Taglio.csv',encodeCSV(kitchenRows(result)),'text/csv;charset=utf-8'),
    kOBJ:()=>saveAs(' - Mobili.obj',exportOBJ(result.model,result.model.tenons.length?'assembly':'panels'),'text/plain;charset=utf-8'),
    kDraw:()=>saveAs(' - Tavole.html',standaloneDrawings(file,batchDrawings(result)),'text/html;charset=utf-8')
  }
  return {fields,page,render,menu,load,status,actions,submit,change,undo,save,pick,
    chooseSheet:i=>{sheet=i;app.paint()},book:()=>kitchenBook(result)}
}
