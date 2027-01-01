import {esc} from './shop-dati.js'
import {fmt,massOf} from './misure.js'
import {icon} from './icons.js'
import {grid,note,extra,select,number,cmd,choice,names,alertText,kv,sheets} from './scelte-ui.js'
import {spessoriSchiena} from './finiture.js'
import {backOptions,backHint,passOptions,passNote,dominoMode} from './schiena.js'
import {backPass} from './domino.js'
import {backCells,smartGroups,smartCaption} from './schiene-smart.js'
import {activeBack,smartTypes,smartLayout} from './schiene-progetto.js'
import {allowSmart} from './decisioni.js'
import {isHanging} from './sospensioni.js'

function grooveFields(g,key){
  return grid(number(key+'depth','Profondità cava',g.depth)+number(key+'offset','Distanza della cava dal retro',g.offset)+
    number(key+'bit','Ø fresa',g.bit),3)+
    extra('Giochi e distacco dei ripiani',grid(number(key+'play','Gioco sul formato (totale)',g.play)+
      number(key+'clearance','Gioco sullo spessore',g.clearance)+number(key+'relief','Distacco dai ripiani',g.relief),3))
}
function pinArt(excess,proud){
  const end=proud?117:97
  return '<svg viewBox="0 0 132 66" aria-hidden="true"><g fill="#e5cdad" stroke="#8e7354" stroke-width="1">'+
    '<rect x="8" y="16" width="72" height="34" rx="1"/><rect x="80" y="5" width="17" height="56" rx="1"/></g>'+
    '<path d="M97 2V64" stroke="#284c5b" stroke-dasharray="3 2"/><path d="M'+end+' 26 H40 Q34 26 34 33 T40 40 H'+end+'Z" fill="#1376a1"/>'+
    (!proud&&excess?'<path d="M98 26h19v14H98" stroke="#ae5939" stroke-dasharray="3 2" fill="none"/>':'')+'</svg>'
}
export function endChoices(q,compact=false){
  const pass=backPass(q)
  if(!pass)return ''
  let html=''
  if(pass.excess)html+='<h3>Estremità sul retro</h3>'+grid(passOptions(pass).slice(1).map(([k,label])=>
    choice('pass',k,label,(k==='flush'?'Rifila dopo il montaggio.':'Lascia visibili i tasselli.')+' Profondità '+fmt(q.d+(k==='flush'?0:pass.excess))+' mm.',q.backEnd===k,pinArt(pass.excess,k==='proud'))).join(''))
  html+=note(esc(passNote(q,pass)))
  return compact&&pass.excess&&q.backEnd?extra('Estremità sul retro · '+names(q.backEnd,passOptions(pass)),html):html
}
const attribute=(i,active)=>'data-value="'+i+'" aria-pressed="'+(i===active)+'" style="--group:'+tint(i)+'"'
const tint=i=>i<0?'#74828c':['#096f9f','#167457','#8657a9','#b75b27','#416c90','#975678'][i%6]
// `one` è il percorso unico: lì le schiene leggere propongono gli spessori di
// listino del loro materiale. Una schiena interna con DOMINO è un pannello di
// struttura e ha solo il campo.
export function backEditor(q,m,index,one=false){
  const mode=activeBack(q),smart=mode==='smart',light=one?spessoriSchiena(q.finishes?.S1?.mat||q.mat):[]
  const listed=(key,val)=>sheets(key,light,val,undefined,'Spessori di listino per la schiena')
  const options=isHanging(q)?[['groove','In scanalatura']]:[...backOptions,...(allowSmart(q)?[['smart','Divisa per vani']]:[])]
  const multi=allowSmart(q)&&(q.rows?q.rows.bands.length>1:q.bays.some(b=>b.n>0))
  let html='<div class="backChoice">'+select('backMode','Montaggio',mode,options,isHanging(q))+
    (multi?cmd('mixed','DOMINO in basso, leggera in alto','title="DOMINO nella fila bassa e schiena leggera in cava sopra"','layers'):'')+'</div>'
  if(!smart){
    html+=note(backHint(mode))
    if(mode!=='none')html+=(mode==='dominoInner'?'':listed('back',q.back))+grid(number('back','Spessore schiena',q.back,'mm','Indica spessore')+
      (mode==='dominoInner'?number('backInset','Rientro dal retro',q.backInset||0):''))
    if(mode==='groove')html+=grooveFields(q.groove,'groove.')
    if(dominoMode(mode)){
      html+=note('Scelta automatica dei tasselli in base allo spessore e alle frese disponibili.')+endChoices(q)
    }
    if(multi&&!backPass(q))html+=note('Con DOMINO in basso, leggera in alto scegli una schiena DOMINO in basso e una leggera in scanalatura sopra. Puoi cambiare ogni gruppo.')
    return html
  }
  const groups=smartGroups(q),group=groups[index],key='smart.'+index+'.'
  const cells=backCells(q)
  html+='<div class="backGroups" role="group" aria-label="Gruppi di vani">'+groups.map((g,i)=>cmd('group','Gruppo '+(i+1)+' · '+
    names(g.kind,smartTypes),attribute(i,index))).join('')+
    (groups.length<cells.length?cmd('addGroup','Nuovo gruppo','','plus'):'')+'</div>'
  if(!group)return html
  const g=group
  html+=grid(select(key+'kind','Giunzione',g.kind,smartTypes)+select(key+'layout','Suddivisione',g.layout,smartLayout))+
    (g.kind==='domino'?'':listed(key+'t',g.t))+grid(number(key+'t','Spessore schiena',g.t,'mm','Indica spessore')+(g.kind!=='groove'?number(key+'inset','Rientro dal retro',g.inset||0):''))
  if(g.kind==='groove')html+=grooveFields(g.groove,key+'groove.')
  if(g.kind==='domino')html+=note(g.layout==='cells'?'I tasselli sono automatici sui quattro lati di ogni pannello.':
    'DOMINO automatici sul perimetro e sugli appoggi intermedi. Con rientro zero la schiena è a filo.')
  else if(g.kind==='manual')html+=note('Specifica i fissaggi in laboratorio. Le posizioni dei fori restano da definire.')
  html+='<div class="backTools">'+cmd('removeGroup',groups.length>1?'Elimina gruppo':'Rimuovi schiena','','minus')+'</div>'
  return html
}
export function backMap(q,index){
  const cells=backCells(q),groups=smartGroups(q),h=q.h-q.base,rows=Math.max(...cells.map(c=>+c.key.split('.')[1]))
  const pct=n=>fmt(n*100).replace(',','.')+'%'
  const selected=groups[index]?.cells||cells.map(c=>c.key)
  return '<div class="backMap"><div class="backMapHead"><strong>Gruppo '+(index+1)+' · '+selected.length+' di '+cells.length+' vani</strong>'+
    cmd('allCells','Tutti')+cmd('noCells','Svuota')+'</div>'+
    '<div class="backMapFrame"><div class="backMapGrid" style="--ratio:'+(q.w/h)+';--rows:'+rows+';--columns:'+Math.max(...cells.map(c=>+c.key.split('.')[0]))+'">'+
    cells.map(c=>{
      const owner=groups.findIndex(g=>!g.cells||g.cells.includes(c.key)),n=c.key.split('.'),g=groups[owner]
      const label='Fila '+n[1]+', vano '+n[0]+(g?', gruppo '+(owner+1)+' · '+names(g.kind,smartTypes):', senza schiena')
      return '<button type="button" data-do="cell" data-value="'+c.key+'" role="checkbox" aria-checked="'+(owner===index)+'" aria-label="'+esc(label)+'" title="'+esc(label+' · '+fmt(c.right-c.x)+' × '+fmt(c.high-c.y)+' mm')+
        '" style="--group:'+tint(owner)+';left:'+pct(c.x/q.w)+';bottom:'+pct((c.y-q.base)/h)+';width:'+pct((c.right-c.x)/q.w)+';height:'+pct((c.high-c.y)/h)+'"'+
        ' data-owned="'+(owner>=0)+'">'+(owner===index?icon('check',15):'')+'<span>'+(g?'G'+(owner+1):'–')+'</span></button>'
    }).join('')+'</div></div>'+
    '<div class="backLevel"><span>Intera fila</span>'+Array.from({length:rows},(_,i)=>cmd('row',String(i+1),'data-value="'+i+'" title="Fila '+(i+1)+' dal basso"')).join('')+'</div>'+
    note('Vista dal fronte. Seleziona un vano per assegnarlo al gruppo attivo. Selezionalo di nuovo per lasciarlo senza schiena.')+'</div>'
}
export function backResult(q,m){
  if(!m.smart)return ''
  const s=m.smart,backs=m.parts.filter(o=>o.role==='back'),groups=smartGroups(q)
  const kg=backs.reduce((t,o)=>t+massOf(o,q.load),0)
  return '<div class="backResult">'+(s.issues.length?alertText(s.issues[0]):'')+
    '<b>'+esc(smartCaption(m))+' · '+fmt(Math.round(kg*10)/10)+' kg stimati</b>'+
    extra('Dimensioni, appoggi e formato utile',kv(groups.map((g,i)=>['Gruppo '+(i+1)+' · '+names(g.kind,smartTypes),
      names(g.layout,smartLayout)+(g.kind==='groove'?' · lembo '+fmt(g.groove.offset)+' mm · profondità '+fmt(g.groove.depth)+' mm · fresa Ø '+fmt(g.groove.bit)+' mm':
        ' · rientro '+fmt(g.inset||0)+' mm')]))+
      kv(s.panels.map(o=>[o.id+' · G'+(o.index+1)+' · '+names(o.kind,smartTypes),
      [o.w,o.h,o.t].map(fmt).join(' × ')+' mm · '+o.edges.join(' / ')+' · foglio '+fmt(o.stock.w)+' × '+fmt(o.stock.h)]))+
      note('Giunte solo su appoggi esistenti. I pannelli continui si dividono se lo richiedono il formato o la posizione degli appoggi. La massa è stimata sui pannelli grezzi.'))+'</div>'
}
