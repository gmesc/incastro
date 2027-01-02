import {icon} from './icons.js'
import {esc} from './shop-dati.js'
import {tones,mats,colourName,sheetColour,faceKeys,faceLabel,paintFaces,thicknessAxis} from './finiture.js'
import {sharedCoat,unitShift} from './pannelli-condivisi.js'
import {resolveZones,tonesOf,toneAt,hasZoneFace,groundTone} from './zone-colore.js'
import {faceKey,bayBox,bayAt,facesInside,brush,paintDiff,withPaint,setSheet,colouredRows,dropColour,clearColours} from './colore.js'
import {behindBack,behindNote} from './retro.js'

// Secchiello: colora a mano facce e pezzi toccati nel modello. Le pennellate
// restano in una bozza di sessione, visibile nel 3D; «Applica colore» le scrive
// nel progetto in un solo passaggio di cronologia, «Annulla bozza» le scarta.
// Lo stesso strumento serve il mobile sul banco e la composizione: riceve il
// contesto di chi lo ospita e non conosce né la scena né la pagina.
//   context()  {file,units:[{q,model,id,index,shared?}],model,combined}
//   index()    modulo scelto nel pannello (0 per il mobile singolo)
//   commit(f)  scrive il progetto: un passaggio, falso se rifiutato
//   coats(map) mostra la bozza nel modello; senza mappa torna al progetto
//   fronts(on) nasconde i frontali mentre si colora l'interno di un vano
//   tell(text) dice la pennellata appena data, dove non copre il modello

const scopes=[['face','Faccia'],['piece','Pezzo intero'],['vano','Interno del vano']]
const hows={
  face:'Tocca una faccia nel modello: si colora solo quella. Le quattro coste valgono insieme.',
  piece:'Tocca un pezzo nel modello: si colorano le due facce e le coste.',
  vano:'Facce intere · Tocca il vano o il frontale. Su cielo, fondo e schiena continui il colore si vede anche nei vani vicini.'
}
const erases={
  face:'Gomma: tocca una faccia dipinta a mano per toglierle il colore.',
  piece:'Gomma: tocca un pezzo per togliergli tutto il colore dato a mano.',
  vano:'Gomma · Rimuove la pittura dalle facce intere, anche dove proseguono nei vani vicini.'
}
// Codice del pezzo nel modello mostrato: nella composizione porta il modulo, o il nome del pannello in comune.
const label=(ctx,u,id)=>ctx.combined?u.shared?.[id]||u.id+'-'+id:id
// A chi appartiene un pezzo del modello: un pannello in comune ha più moduli; piani e fasce nessuno.
export function owners(ctx,id){
  if(!ctx.combined)return [{unit:0,id}]
  const u=ctx.units.find(u=>id.startsWith(u.id+'-'))
  if(u)return [{unit:u.index,id:id.slice(u.id.length+1)}]
  return ctx.units.flatMap(u=>Object.entries(u.shared||{}).filter(([,name])=>name===id).map(([local])=>({unit:u.index,id:local})))
}
// Posa di un modulo nella composizione, letta da un suo pezzo: lo scostamento e,
// nella fila posteriore, il mezzo giro. `local` porta un punto del modello mostrato
// nelle coordinate del modulo, dove `lo` e `hi` sono quelli dei suoi pezzi.
function poseOf(ctx,u){
  if(!ctx.combined)return {turned:false,shift:[0,0,0],local:v=>[...v]}
  if(u.shared&&Number.isFinite(u.x)){
    const shift=unitShift(u,ctx.model.D)
    return {turned:false,shift,local:v=>v.map((n,k)=>n-shift[k])}
  }
  for(const o of u.model.parts){
    const twin=ctx.model.parts.find(a=>a.id===u.id+'-'+o.id)
    if(!twin)continue
    if(!twin.turned){
      const shift=twin.xyz.map((v,k)=>v-o.xyz[k])
      return {turned:false,shift,local:v=>v.map((n,k)=>n-shift[k])}
    }
    // Il mezzo giro è la propria inversa: x e z si specchiano attorno al centro del modulo.
    const px=twin.xyz[0]+o.xyz[0]+o.size[0],pz=twin.xyz[2]+o.xyz[2]+o.size[2],dy=twin.xyz[1]-o.xyz[1]
    return {turned:true,local:v=>[px-v[0],v[1]-dy,pz-v[2]]}
  }
  return null
}
// Il vano a cui guarda la faccia toccata. Un frontale vale il vano che chiude.
export function vanoAt(ctx,face){
  const {part}=face,own=owners(ctx,face.id)
  if(part.bay!=null&&(part.role==='door'||part.drawer)&&own.length===1)return {unit:own[0].unit,bay:part.bay}
  for(const u of ctx.units){
    const pose=u.q.family||u.q.builtin||!u.model.openings?.length?null:poseOf(ctx,u)
    if(!pose)continue
    const at=pose.local(face.point)
    if(at[2]<-u.model.D-1||at[2]>1)continue
    // Dietro la schiena il punto non guarda un vano frontale: nessun vano, e chi colora lo dice.
    if(behindBack(u.model,at))return {unit:u.index,rear:true}
    // Un passo dentro l'aria su cui la faccia si affaccia.
    if(face.axis===0||face.axis===1)at[face.axis]+=(pose.turned&&face.axis===0?-face.side:face.side)*5
    const bay=bayAt(u.q,u.model,at)
    if(bay>=0)return {unit:u.index,bay}
  }
  return null
}
export function vanoFaces(ctx,{unit,bay}){
  const u=ctx.units[unit],pose=poseOf(ctx,u),box=bayBox(u.q,u.model,bay)
  if(!pose||!box)return []
  // Un modulo girato non ha pannelli in comune: le facce si leggono nel suo modello.
  if(pose.turned)return facesInside(box,u.model.parts).map(({id,face})=>({unit,id,face}))
  const world={min:box.min.map((v,k)=>v+pose.shift[k]),max:box.max.map((v,k)=>v+pose.shift[k])}
  return facesInside(world,ctx.model.parts).flatMap(({id,face})=>{
    const refs=owners(ctx,id)
    return refs.some(o=>o.unit===unit)?refs.map(o=>({...o,face})):[]
  })
}
const paintsOf=ctx=>Object.fromEntries(ctx.units.map(u=>[u.index,structuredClone(u.q.paint||{})]))
// Vernice per codice del pezzo mostrato: su un pannello in comune si sommano i moduli.
export function coatsOf(ctx,paints,preview=false){
  const map=new Map(),shared=new Map()
  for(const u of ctx.units)for(const [id,a] of Object.entries(paints[u.index]||{})){
    const name=label(ctx,u,id)
    if(u.shared?.[id]&&ctx.model){
      if(!shared.has(name))shared.set(name,[])
      shared.get(name).push({unit:u,coat:a})
      continue
    }
    const o=preview&&hasZoneFace(a)&&u.model.parts.find(v=>v.id===id)
    const coat=o?resolveZones(a,o,thicknessAxis(o),u.q,u.model):a
    map.set(name,{...map.get(name),...coat})
  }
  for(const [name,sources] of shared){
    const panel=ctx.model.parts.find(o=>o.id===name)
    if(panel)map.set(name,sharedCoat(panel,sources,ctx.model.D))
  }
  return map
}
const known=u=>new Set([...u.model.parts.map(o=>o.id),...Object.keys(u.shared||{})])
// Le voci colorate di tutto il progetto, con il modulo davanti nelle composizioni.
// Un pannello in comune è un pezzo solo: una voce, con la vernice di tutti i moduli che lo condividono.
function rowsOf(ctx){
  const byId=new Map(ctx.model.parts.map(o=>[o.id,o])),rows=[],common=new Map()
  for(const u of ctx.units){
    const lead=ctx.combined?u.id+' · ':''
    for(const r of colouredRows(u.q,u.model,id=>byId.get(label(ctx,u,id)))){
      const name=r.via==='hand'&&u.shared?.[r.id]
      if(!name)rows.push({...r,key:u.index+'|'+r.key,title:r.key==='sheet'?(ctx.combined?'Foglio di '+u.id:r.title):lead+r.title})
      else if(!common.has(name)){
        common.set(name,{via:'hand',key:'shared|'+name,id:name})
        rows.push(common.get(name))
      }
    }
  }
  const coats=common.size?coatsOf(ctx,paintsOf(ctx)):null
  for(const [name,row] of common){
    const o=byId.get(name),a=coats.get(name)
    Object.assign(row,{title:name+' · '+o.name,detail:paintFaces(o,a),colours:tonesOf(a)})
  }
  const c=ctx.combined&&ctx.file.cover
  if(c&&c.mode!=='none'&&c.tint)rows.push({via:'sheet',key:'cover',title:'Coprizoccolo',detail:mats[c.mat][0]+' · fascia delle basi',colours:[c.tint]})
  return rows
}
const count=(n,one,many)=>n+' '+(n===1?one:many)

let tool=null
export function secchiello(api){
  let colour='',scope='face',local=false,erasing=false,draft=null,aimed=false,last='',picked=''
  // Facce e pezzi della bozza come li mostra il modello: un pannello in comune conta una volta.
  const shown=paints=>Object.fromEntries(coatsOf(draft.ctx,paints))
  const drafted=()=>paintDiff(shown(draft.base),shown(draft.paints))
  // Annulla, un altro file o una modifica fatta altrove prevalgono sulla bozza.
  function sync(ctx=api.context()){
    if(draft&&draft.source!==ctx.file){
      const lost=drafted().faces
      draft=null
      api.coats(null)
      if(lost)api.notify('Bozza del colore scartata: il progetto è cambiato.')
    }
    return ctx
  }
  function show(text){
    api.coats(draft?coatsOf(api.context(),draft.paints,true):null)
    api.refresh()
    if(text)api.notify(text)
  }
  // La pennellata si legge nella bozza; l'avviso a comparsa solo dove non copre il modello.
  function stroke(text){
    last=text
    api.coats(coatsOf(api.context(),draft.paints,true))
    api.refresh()
    api.tell(text+' · in bozza')
  }
  const tone=()=>erasing?'gomma':colourName(colour)
  function paint(face,event){
    const ctx=sync(),own=owners(ctx,face.id)
    if(!own.length)return api.notify(face.id+' · '+face.part.name+': il secchiello colora i pezzi dei moduli. Il colore di questo pezzo si sceglie con il suo materiale.')
    const now=draft?.paints||paintsOf(ctx)
    // Alt + clic prende il colore già dato a quella faccia.
    if(event?.altKey){
      const c=coatsOf(ctx,now,true).get(face.id)?.[faceKey(face.part,face.axis,face.side)]
      const got=toneAt(c,face.part,thicknessAxis(face.part),face.point)
      if(!got)return api.notify('Su questa faccia non c’è colore a mano da prendere.')
      colour=got;erasing=false
      api.refresh()
      return api.notify('Colore preso · '+colourName(got))
    }
    if(!erasing&&!colour)colour=first(ctx)
    let faces,said
    if(scope==='vano'){
      const spot=vanoAt(ctx,face)
      if(!spot)return api.notify('Tocca una faccia interna del vano, oppure il suo frontale.')
      if(spot.rear)return api.notify(behindNote)
      faces=vanoFaces(ctx,spot)
      if(local){
        // La zona appartiene al solo vano scelto. L’eventuale fondo pieno
        // può essere scritto sul modulo vicino, soprattutto nei file precedenti.
        const existing=coatsOf(ctx,now)
        faces=faces.filter(f=>f.unit===spot.unit).map(f=>({...f,bay:spot.bay,
          base:groundTone(existing.get(label(ctx,ctx.units[f.unit],f.id))?.[f.face])}))
      }
      const unique=new Set(faces.map(f=>label(ctx,ctx.units[f.unit],f.id)+':'+f.face))
      said=(ctx.combined?ctx.units[spot.unit].id+' · ':'')+(local?'Solo il vano ':'Interno del vano ')+(spot.bay+1)+' · '+count(unique.size,'faccia','facce')
    }else{
      const keys=scope==='piece'?faceKeys:[faceKey(face.part,face.axis,face.side)]
      faces=own.flatMap(o=>keys.map(k=>({...o,face:k})))
      said=face.id+' · '+face.part.name+' · '+(scope==='piece'?'tutto il pezzo':faceLabel(face.part,keys[0]))
    }
    lay(ctx,faces,said)
  }
  // Una pennellata nella bozza, dal modello o dai comandi del pannello.
  function lay(ctx,faces,said){
    const now=draft?.paints||paintsOf(ctx),next={...now}
    for(const k of new Set(faces.map(f=>f.unit)))next[k]=brush(now[k],faces.filter(f=>f.unit===k),erasing?'':colour)
    if(!Object.keys(next).some(k=>paintDiff(now[k],next[k]).faces))
      return api.notify(erasing?said+' · nessun colore a mano da togliere':said+' · è già '+tone())
    draft??={source:ctx.file,ctx,base:now,paints:now,past:[]}
    draft.past.push(draft.paints)
    draft.paints=next
    api.reveal()
    const done=said+' · '+(erasing?'colore tolto':tone())
    // Tornata al progetto, la bozza si chiude: non resta nulla da applicare né da annullare.
    if(!drafted().faces){
      draft=null;last=''
      api.coats(null)
      api.refresh()
      return api.tell(done+' · la bozza è tornata al progetto')
    }
    stroke(done)
  }
  // Senza puntatore: il pezzo si sceglie dall'elenco e la faccia dal suo nome.
  const paintable=ctx=>ctx.model.parts.filter(o=>owners(ctx,o.id).length)
  const strokeName=(o,key)=>key==='all'?'Tutto il pezzo':key==='edge'?'Coste':'Faccia: '+faceLabel(o,key)
  function keyStroke(key){
    const ctx=sync(),part=paintable(ctx).find(o=>o.id===picked)
    if(!part)return
    if(!erasing&&!colour)colour=first(ctx)
    const keys=key==='all'?faceKeys:[key]
    lay(ctx,owners(ctx,part.id).flatMap(o=>keys.map(k=>({...o,face:k}))),part.id+' · '+part.name+' · '+(key==='all'?'tutto il pezzo':faceLabel(part,key)))
  }
  function apply(){
    const ctx=sync()
    if(!draft)return
    const {faces,pieces}=drafted(),kept=draft
    if(!faces)return cancel()
    let next
    if(ctx.combined){
      next=structuredClone(ctx.file)
      for(const u of ctx.units)next.modules[u.index].q=withPaint(u.q,draft.paints[u.index],known(u))
    }else next=withPaint(ctx.file,draft.paints[0],known(ctx.units[0]))
    draft=null
    if(api.commit(next)===false){draft=kept;return}
    api.coats(null)
    api.refresh()
    api.notify('Colore applicato · '+count(faces,'faccia','facce')+' su '+count(pieces,'pezzo','pezzi')+'. Annulla lo toglie in un passaggio.')
  }
  function cancel(){
    if(!draft)return
    draft=null
    show('Bozza annullata: il progetto non è cambiato.')
  }
  function back(){
    if(!draft)return
    draft.paints=draft.past.pop()
    if(!draft.past.length||!drafted().faces)draft=null
    last=''
    show('Ultima pennellata tolta.')
  }
  // Scelte che scrivono subito: un passaggio ciascuna. Con una bozza aperta aspettano.
  function direct(make,done){
    const ctx=sync()
    if(draft)return api.notify('Applica o annulla prima la bozza del secchiello.')
    const next=make(ctx)
    if(next&&api.commit(next)!==false)api.notify(done)
    api.refresh()
  }
  const inUnit=(ctx,index,change)=>{
    if(!ctx.combined)return change(ctx.file)
    const next=structuredClone(ctx.file)
    next.modules[index].q=change(next.modules[index].q)
    return next
  }
  function run(key,value){
    switch(key){
      case 'colour':colour=value;erasing=false;return api.refresh()
      case 'extent':local=value==='local';return api.refresh()
      case 'scope':scope=value;api.fronts(aimed&&scope==='vano');return api.refresh()
      case 'eraser':erasing=!erasing;return api.refresh()
      case 'apply':return apply()
      case 'cancel':return cancel()
      case 'back':return back()
      case 'stroke':return keyStroke(value)
      case 'sheet':return direct(ctx=>inUnit(ctx,api.index(),q=>setSheet(q,value)),
        value?'Foglio in '+colourName(value)+': i pezzi che seguono il materiale del mobile si tagliano da quel foglio.':'Foglio senza colore.')
      case 'drop':return direct(ctx=>{
        if(value==='cover')return {...structuredClone(ctx.file),cover:{...ctx.file.cover,tint:''}}
        if(value.startsWith('shared|')){
          const next=structuredClone(ctx.file)
          for(const o of owners(ctx,value.slice(7)))next.modules[o.unit].q=dropColour(next.modules[o.unit].q,'paint:'+o.id)
          return next
        }
        const at=value.indexOf('|')
        return inUnit(ctx,+value.slice(0,at),q=>dropColour(q,value.slice(at+1)))
      },'Colore tolto. Annulla lo rimette.')
      case 'clear':return direct(ctx=>clearColours(ctx.file),'Tolti tutti i colori. Annulla li rimette in un passaggio.')
    }
  }
  const first=ctx=>rowsOf(ctx).flatMap(r=>r.colours)[0]||tones[0]
  const swatch=c=>'<i class="pcDot" style="--tone:'+c+'"></i>'
  function html(s){
    const ctx=sync(s.ctx),rows=rowsOf(ctx),unit=ctx.units[s.index]||ctx.units[0],q=unit.q
    if(!colour)colour=first(ctx)
    const used=[...new Set([...rows.flatMap(r=>r.colours),...(draft?[...coatsOf(ctx,draft.paints).values()].flatMap(tonesOf):[])])]
    const chipTones=[...new Set([...used,...tones,colour])]
    const chips='<div class="pcChips" role="group" aria-label="Colore">'+chipTones.map(c=>'<button type="button" class="pcChip" data-paint="colour" data-value="'+c+'" aria-pressed="'+(c===colour)+
      '" title="'+esc(colourName(c))+'" aria-label="'+esc(colourName(c))+'">'+swatch(c)+'</button>').join('')+
      '<label class="pcOther"><span>Altro colore…</span><input type="color" data-paint="custom" value="'+colour+'"></label></div>'+
      '<p class="decisionNote pcChosen">Colore scelto: '+swatch(colour)+'<b>'+esc(colourName(colour))+'</b></p>'
    const sheet=sheetColour(q),who=ctx.combined?'di '+unit.id:'del mobile',busy=draft?' disabled':''
    const fromSheet='<section class="decisionGroup pcWay"><h3>'+icon('layers',16)+'Dal foglio già finito</h3>'+
      '<p class="decisionNote">Il colore arriva con il materiale: il pezzo intero si taglia da quel foglio.</p><div class="puActions">'+
      '<button type="button" class="decisionCmd" data-paint="sheet" data-value="'+colour+'" aria-pressed="'+(sheet===colour)+'"'+busy+'>'+swatch(colour)+'Foglio '+who+' in '+esc(colourName(colour))+'</button>'+
      '<button type="button" class="decisionCmd" data-paint="sheet" data-value="" aria-pressed="'+!sheet+'"'+busy+'>Nessun colore</button>'+
      (ctx.combined?'':'<button type="button" class="decisionCmd" data-act="finish">'+icon('material',16)+'Un solo pannello…</button>')+'</div></section>'
    const bays=ctx.units.some(u=>!u.q.family&&!u.q.builtin&&u.model.openings?.length)
    if(scope==='vano'&&!bays)scope='face'
    const d=draft&&drafted().faces?drafted():null
    // La stessa bozza, senza toccare il modello: un elenco dei pezzi e un comando per faccia.
    const pieces=paintable(ctx)
    if(!pieces.some(o=>o.id===picked))picked=pieces[0]?.id||''
    const chosen=pieces.find(o=>o.id===picked)
    const keys=chosen?'<details class="decisionExtra pcKeys"><summary>Colorare senza toccare il modello</summary>'+
      '<p class="decisionNote">Scegli il pezzo dall’elenco, poi la faccia: la pennellata va nella bozza qui sotto, con il colore scelto'+(erasing?' (ora è attiva la gomma)':'')+'.</p>'+
      '<div class="decisionGrid" style="--cols:1"><label class="decisionField"><span>Pezzo</span><select data-paint="piece">'+
        pieces.map(o=>'<option value="'+esc(o.id)+'"'+(o.id===picked?' selected':'')+'>'+esc(o.id+' · '+o.name)+'</option>').join('')+'</select></label></div>'+
      '<div class="puActions" role="group" aria-label="'+(erasing?'Togli il colore dal pezzo scelto':'Colora il pezzo scelto')+'">'+[...faceKeys,'all'].map(k=>
        '<button type="button" class="decisionCmd" data-paint="stroke" data-value="'+k+'">'+esc(strokeName(chosen,k))+'</button>').join('')+'</div></details>':''
    const byHand='<section class="decisionGroup pcWay"><h3>'+icon('bucket',16)+'A mano · secchiello</h3>'+
      '<p class="decisionNote">Il pezzo si taglia dal foglio grezzo e si dipinge dopo: in distinta resta la nota «Da dipingere».</p>'+
      '<div class="pcScopes" role="group" aria-label="Il secchiello colora">'+scopes.filter(([k])=>k!=='vano'||bays).map(([k,name])=>
        '<button type="button" class="decisionCmd" data-paint="scope" data-value="'+k+'" aria-pressed="'+(k===scope)+'">'+name+'</button>').join('')+
      '<button type="button" class="decisionCmd pcEraser" data-paint="eraser" aria-pressed="'+erasing+'">'+icon('eraser',16)+'Gomma</button></div>'+
      (scope==='vano'?'<div class="pcScopes" role="group" aria-label="Estensione del colore">'+
        '<button type="button" class="decisionCmd" data-paint="extent" data-value="full" aria-pressed="'+!local+'">Facce intere</button>'+
        '<button type="button" class="decisionCmd" data-paint="extent" data-value="local" aria-pressed="'+local+'">Solo il vano</button></div>':'')+
      '<p class="decisionNote pcHow">'+(scope==='vano'&&local?
        (erasing?'La gomma toglie il colore solo entro i bordi del vano.':'Il colore si ferma ai bordi del vano. La distinta riporta le quote di ogni zona.')+
        (ctx.units.some(u=>Object.keys(u.shared||{}).length)?' Sui pannelli condivisi ogni zona segue il vano del proprio modulo.':''):
        (erasing?erases:hows)[scope])+'</p>'+keys+
      '<div class="pcDraft"'+(d?' data-open':'')+'><p role="status">'+(d?'<b>Bozza</b> · '+count(d.faces,'faccia','facce')+' su '+count(d.pieces,'pezzo','pezzi')+', non ancora nel progetto.'+(last?'<br>Ultima: '+esc(last)+'.':''):'Nessuna pennellata in bozza.')+'</p>'+
      '<div class="puActions"><button type="button" class="decisionCmd puQuiet" data-paint="back"'+(d?'':' disabled')+'>'+icon('undo',16)+'Togli l’ultima</button>'+
      '<button type="button" class="decisionCmd" data-paint="cancel"'+(d?'':' disabled')+'>Annulla bozza</button>'+
      '<button type="button" class="decisionCmd pcApply" data-paint="apply"'+(d?'':' disabled')+'>'+icon('check',16)+'Applica colore</button></div></div></section>'
    const line=r=>'<li>'+r.colours.map(swatch).join('')+'<span><b>'+esc(r.title)+'</b><small>'+esc(r.detail+(r.via==='hand'?'':' · '+r.colours.map(colourName).join(', ')))+'</small></span>'+
      (r.fixed?'':'<button type="button" class="decisionCmd puQuiet" data-paint="drop" data-value="'+esc(r.key)+'" aria-label="Togli il colore: '+esc(r.title)+'"'+busy+'>'+icon('close',14)+'Togli</button>')+'</li>'
    const block=(via,name,hint)=>{
      const list=rows.filter(r=>r.via===via)
      return list.length?'<h4>'+name+' · '+list.length+'</h4>'+(hint?'<p class="decisionNote">'+hint+'</p>':'')+'<ul class="pcRows" data-via="'+via+'">'+list.map(line).join('')+'</ul>':''
    }
    const list='<section class="decisionGroup pcList"><h3>'+(ctx.combined?'Colorato in questa composizione':'Colorato in questo mobile')+'</h3>'+
      (rows.length?block('sheet','Dal foglio','Sono fogli già finiti: nel piano di taglio questi pezzi stanno su un foglio a parte. Se li dipingi tu, togli il colore qui e usa il secchiello.')+
        block('hand','A mano','')+block('idle','Non in uso','Dati di colore che il progetto porta e che il modello non mostra. «Togli» li cancella.')+(draft?'<p class="decisionNote">Per togliere un colore dall’elenco applica o annulla prima la bozza.</p>':'')+
        '<div class="puActions"><button type="button" class="decisionCmd" data-paint="clear"'+busy+'>'+icon('eraser',16)+'Togli tutti i colori</button></div>':
        '<p class="decisionNote">Nessun colore: ogni pezzo ha la finitura del suo materiale.</p>')+'</section>'
    return '<div class="pcColour">'+chips+fromSheet+byHand+list+'</div>'
  }
  function value(s){
    const rows=rowsOf(s.ctx),[sheet,hand,idle]=['sheet','hand','idle'].map(via=>rows.filter(r=>r.via===via).length)
    return ([sheet&&'Dal foglio: '+count(sheet,'voce','voci'),hand&&'A mano: '+count(hand,'pezzo','pezzi'),idle&&'Non in uso: '+count(idle,'voce','voci')].filter(Boolean).join(' · ')||'Nessun colore')+
      (draft&&draft.source===s.ctx.file?' · bozza da applicare':'')
  }
  if(api.root){
    api.root.addEventListener('click',e=>{
      const b=e.target.closest?.('button[data-paint]')
      if(b&&!b.disabled)run(b.dataset.paint,b.dataset.value)
    })
    api.root.addEventListener('change',e=>{
      const key=e.target.dataset?.paint
      if(key==='piece'){
        // Le etichette delle facce seguono il pezzo; ridisegnare il pannello toglierebbe il fuoco all'elenco.
        e.stopPropagation()
        picked=e.target.value
        const part=paintable(api.context()).find(o=>o.id===picked)
        if(part)for(const b of api.root.querySelectorAll('button[data-paint=stroke]'))b.textContent=strokeName(part,b.dataset.value)
        return
      }
      if(key!=='custom')return
      e.stopPropagation()
      run('colour',e.target.value)
    })
  }
  return tool={paint,html,value,run,sync:()=>{sync()},pick(id){picked=id},
    // Il modo «colore» è attivo o no: l'interno del vano si colora a frontali nascosti.
    aim(on){aimed=on;api.fronts(on&&scope==='vano')},
    state:()=>({colour,scope,erasing,draft:draft?drafted():null})}
}
// Agganci del percorso: la sezione «Colore e finitura» e il suo valore in testata.
export const colourStep=s=>tool?tool.html(s):'<p class="decisionNote">Colore non disponibile in questa vista.</p>'
export const colourValue=(q,m,s)=>tool?tool.value(s):''
