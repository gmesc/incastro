import {grid,note,group,select,number,cmd,kv,list,formatCount,alertText} from './scelte-ui.js'
import {icon} from './icons.js'
import {fmt,round} from './misure.js'
import {innerDepth,depth} from './mobile.js'
import {moduleCode,isWall} from './cucina.js'
import {smartGroups} from './schiene-smart.js'
import {rearSpace,rearBlock,rearCaption,rearCount,rearWidths,rearLevels,rearShelfId,rearMin,settleRear,rearIssue,dropRearChoices} from './retro.js'

// Interfaccia dei vani sul retro nel percorso unico: la riga in Scocca ›
// Schiena che trasforma lo spazio da «vuoto» a vani, e le due sezioni di
// Interni. Ogni comando passa da decide(q,'rear.…') con un solo passaggio.
const mm=v=>fmt(v)+' mm'
const go=(step,label,phase='interni')=>'<button type="button" class="decisionCmd" data-go="'+phase+'" data-step="'+step+'">'+icon('next',16)+label+'</button>'
const actions=(...list)=>'<div class="puActions">'+list.join('')+'</div>'
// Ciò che per ora resta fuori, detto una volta sola e senza enfasi.
export const rearLimits='Per ora sul retro ci sono solo divisori e ripiani fissi: cassetti, ante e accessori restano sul fronte. Con la schiena in scanalatura o divisa per vani lo spazio resta vuoto.'
// Il retro sta dietro il modello: un comando lo porta davanti a chi guarda.
// In una composizione la vista è quella dei moduli: lì il retro si vede ruotando.
const seeRear=combined=>combined?note('Nella composizione il retro si vede ruotando il modello.'):
  actions('<button type="button" class="decisionCmd" data-act="seeRear">'+icon('box',16)+'Guarda il retro</button>')
// Un giunto del retro che non trova posto ferma i tasselli di tutto il mobile:
// si dice qui, dove nasce, con la strada per le correzioni.
const trouble=m=>{
  const text=rearIssue(m)
  return text?'<div class="puRearIssue">'+alertText(text+' Finché resta questo avviso i tasselli del mobile non vengono calcolati.')+
    actions(go('clearance','Vai a Riepilogo › Interferenze','verifica'))+'</div>':''
}

// Vano del retro mostrato in «Ripiani sul retro». Lo sceglie il selettore
// della sezione oppure un clic sul retro del modello.
let chosen=0
export const chooseRearBay=i=>{chosen=Math.max(0,Math.trunc(+i)||0)}
export const rearBayOf=q=>Math.min(chosen,(q.rearSide?.bays.length||1)-1)

export const rearTag=q=>q.rearSide?' · retro a vani':''
export const centeredInset=q=>round((depth(q)-q.back)/2)
export function rearSection(q,combined=false){
  if(q.smartBack||q.backMode!=='dominoInner'||!q.back||q.builtin||q.family)return ''
  const rear=rearSpace(q),front=innerDepth(q),center=centeredInset(q)
  if(center<rearMin||front<=0)return ''
  const pieces=[['Frontale',round(q.d-depth(q))],['Vano anteriore',front],['Schiena',q.back],['Vano posteriore',rear]].filter(([,n])=>n>0)
  return '<div class="puDepth"><strong>Sezione · '+mm(q.d)+'</strong><div aria-hidden="true">'+
    pieces.map(([title,n])=>'<i'+(title==='Schiena'||title==='Frontale'?' data-wood':'')+' style="flex:'+n+'" title="'+title+' · '+mm(n)+'"></i>').join('')+
    '</div>'+pieces.map(([title,n])=>'<span data-measure>'+title+' <b>'+mm(n)+'</b></span>').join('')+
    '</div>'+actions(...(rear===center?[]:[cmd('centerBack','Centra la schiena · '+mm(center))]),
      ...(combined||!q.rearSide?[]:['<button type="button" class="decisionCmd" data-view="front">Fronte</button>',
      '<button type="button" class="decisionCmd" data-act="seeRear">Retro</button>']))+
    note((rear===center?'Luci uguali. ':'')+'Il rientro si misura dal bordo posteriore. Cambiando frontali resta fisso.')
}

export function rearLoss(source,draft){
  const before=source.modules||[{q:source}],after=draft.modules||[{q:draft}]
  if(before.length!==after.length)return []
  return before.flatMap(({q},i)=>{
    if(!q.rearSide||after[i].q.rearSide)return []
    const {bays,dividers,shelves}=rearCount(q),n=after[i].q
    const list=[formatCount(bays,'vano','vani'),dividers&&formatCount(dividers,'divisorio','divisori'),shelves&&formatCount(shelves,'ripiano','ripiani')].filter(Boolean)
    const name=source.modules?moduleCode(i)+' · ':''
    const why=n.backMode==='dominoInner'&&!n.smartBack?'Rientro '+mm(rearSpace(q))+' → '+mm(rearSpace(n))+'. ':''
    return [name+why+'Sul retro perderai '+new Intl.ListFormat('it').format(list)+'.']
  })
}
// Scocca › Schiena, sotto il rientro. Parla solo quando dietro la schiena c'è
// davvero dello spazio: una riga sola finché non basta, poi il comando.
// `wall` · il modulo è un pensile della composizione: al posto del comando c'è il motivo.
export function rearRow(q,m,wall=false){
  if(q.family||!q.back)return ''
  if(q.smartBack||q.backMode==='groove'){
    const behind=q.smartBack?Math.max(0,...smartGroups(q).map(g=>g.groove?.offset??g.inset??0)):q.groove.offset
    return behind>=rearMin?note('Dietro la schiena restano '+mm(behind)+'. I vani sul retro richiedono la schiena «Interna con DOMINO».'):''
  }
  const space=rearSpace(q)
  if(!space)return ''
  if(space<rearMin)return note('Dietro la schiena restano '+mm(space)+'. Per usare il retro servono almeno '+mm(rearMin)+' dietro la schiena.')
  const fact=state=>kv([['Spazio dietro la schiena',mm(space)+' · '+state]])
  if(q.rearSide)return '<div class="puRear" data-rear="on">'+fact(rearCaption(q))+
    actions(go('retroVani','Dividi in Interni'),cmd('rear','Torna vuoto','data-value="off"','reset'))+
    note('Divisori e ripiani sul retro seguono il rientro: sono profondi '+mm(space)+'.')+trouble(m)+'</div>'
  const why=rearBlock(q,wall)
  return '<div class="puRear" data-rear="off">'+fact('vuoto')+
    (why?note(why):actions(cmd('rear','Usa come vani sul retro','data-value="on"','plus'))+
      note('Lo spazio dietro S1 diventa un vano aperto sul retro. Poi lo dividi in Interni.'))+'</div>'
}
export const rearBaysValue=q=>formatCount(rearCount(q).bays,'vano','vani')
export const rearShelvesValue=q=>(n=>n?formatCount(n,'ripiano','ripiani'):'Nessun ripiano')(rearCount(q).shelves)
// Interni › Vani sul retro.
export function rearBays(q,m,combined=false){
  const R=q.rearSide,widths=rearWidths(q),n=widths.length
  return trouble(m)+grid(select('rear.bays','Numero di vani sul retro',n,list(1,6)))+
    group('Luce netta',grid(widths.map((w,i)=>number('rear.width.'+i,'Vano retro '+(i+1)+(i===n-1?' · residua':''),w,'mm','',i===n-1)).join('')))+
    (R.widths.length?actions(cmd('rear','Larghezze uniformi','data-value="uniformWidth" aria-label="Larghezze uniformi dei vani sul retro"','reset')):'')+
    note('Da sinistra a destra guardando il retro: il vano retro 1 tocca F2.'+(n>1?' I divisori DT vanno dal fondo al cielo. L’ultima luce si aggiorna da sola.':' Un solo vano lascia tutta la larghezza libera.'))+
    seeRear(combined)+note(rearLimits)
}
// Interni › Ripiani sul retro.
export function rearShelves(q,m,combined=false){
  const R=q.rearSide,i=rearBayOf(q),b=R.bays[i],levels=rearLevels(q,i)
  const picker=R.bays.length>1?'<div class="puActions" role="group" aria-label="Vano retro">'+R.bays.map((_,k)=>
    cmd('rear','Vano retro '+(k+1),'data-value="pick.'+k+'" aria-pressed="'+(k===i)+'"')).join('')+'</div>':''
  return trouble(m)+picker+seeRear(combined)+grid(select('rear.shelves.'+i,'Numero di ripiani · vano retro '+(i+1),b.n,list(0,12)))+
    (b.n?grid(levels.map((h,j)=>number('rear.board.'+rearShelfId(i,j),rearShelfId(i,j)+' · Quota dal fondo',h)).join(''))+
      (b.levels.length?actions(cmd('rear','Distribuisci in modo uniforme','data-value="uniformHeight.'+i+'" aria-label="Distribuisci in modo uniforme i ripiani del vano retro '+(i+1)+'"','reset')):'')+
      note('Le quote vanno dalla faccia superiore del fondo al bordo inferiore del ripiano. Profondità '+mm(rearSpace(q))+', come lo spazio dietro la schiena. Spessore e carico sono quelli generali.'):
      note('Il vano retro '+(i+1)+' è libero per tutta l’altezza.'))
}
// Dal valore del pulsante alla decisione da confermare. La scelta del vano
// da mostrare non tocca il progetto: restituisce null e basta ridisegnare.
export function rearCommand(value){
  const [name,a]=String(value).split('.')
  if(name==='pick'){chooseRearBay(a);return null}
  if(name==='on'||name==='off')return {key:'rear.on',value:name==='on',step:'smart'}
  return {key:'rear.'+value,value:true,step:name==='uniformWidth'?'retroVani':'retroRipiani'}
}
// Prima della conferma: dove la schiena non lascia più spazio i vani sul
// retro escono dalla bozza, nello stesso passaggio. Restituisce la frase da
// mostrare, vuota se non è cambiato nulla. Vale per il mobile e per i moduli.
// Nella composizione escono anche le scelte per giunto dei pezzi del retro
// che la bozza non ha più: «Torna vuoto», un vano o un ripiano in meno.
export function settleRearFile(source,draft){
  if(!draft?.modules)return settleRear(source?.modules?null:source,draft)
  const same=source?.modules?.length===draft.modules.length
  const text=draft.modules.map((a,i)=>{
    const text=settleRear(same?source.modules[i].q:null,a.q,isWall(a.type))
    return text&&draft.modules.length>1?moduleCode(i)+' · '+text:text
  }).filter(Boolean).join(' ')
  dropRearChoices(draft)
  return text
}
export const rearWords={retroVani:'retro dietro la schiena bifronte divisorio DT luce vano vuoto',retroRipiani:'retro dietro la schiena bifronte mensola quota RT'}
