import {jointChoices} from './giunti-locali.js'
import {evidenceText} from './avvisi-giunti.js'
import {solid} from './conflitti-giunti.js'

export const pinLines='<svg aria-hidden="true"><path/><path/><path class="joint-conflicts"/><path class="joint-obstacle"/><circle class="joint-target" r="6" visibility="hidden"/></svg>'

// La punta della linea resta sulla lavorazione. Sposta solo il pulsante
// se due facce si sovrappongono in proiezione, anche dopo una rotazione.
export function projectPins(layer,items,project,width,height){
  const gap=width<500?25:28,pad=gap/2+2,placed=[]
  let lines='',selected='',marker,conflicts='',obstacle=''
  const inside=(x,y)=>x>=pad&&y>=pad&&x<=width-pad&&y<=height-pad
  for(const [i,q] of items.entries()){
    const btn=layer.children[i+1]
    if(layer.classList.contains('filtered')&&!q.problem&&q.custom?.mode!=='assembly'){btn.hidden=true;continue}
    const active=btn.getAttribute('aria-pressed')==='true',d=q.problem?.diagnosis
    const [u,v]=project(d?.point||q.point)
    if(active&&q.problem){
      marker=[u,v]
      if(d?.near){
        const [x,y]=project(d.near)
        obstacle='M'+u+' '+v+'L'+x+' '+y+'m-5 -5l10 10m0 -10l-10 10'
      }else if(d?.label==='Lunghezza del contatto'){
        const end=[...q.start]
        end[q.c.run]+=q.direction*q.c.length
        obstacle='M'+project(q.start).join(' ')+'L'+project(end).join(' ')
      }
    }
    btn.hidden=u<0||v<0||u>width||v>height
    if(btn.hidden)continue
    const [a,b]=project(q.pin)
    const distance=Math.hypot(a-u,b-v)||1
    const f=q.problem?32/distance:Math.min(1,18/distance)
    let x=Math.max(pad,Math.min(width-pad,u+(a-u)*f)),y=Math.max(pad,Math.min(height-pad,v+(b-v)*f))
    const free=(x,y)=>inside(x,y)&&(!q.problem||Math.hypot(x-u,y-v)>=gap)&&placed.every(([a,b])=>(x-a)**2+(y-b)**2>=gap**2)
    if(!free(x,y)){
      search: for(let n=1;n<=4;n++)for(let j=0;j<8*n;j++){
        const angle=Math.atan2(b-v,a-u)+j*Math.PI/(4*n)
        const X=x+Math.cos(angle)*n*(gap+1),Y=y+Math.sin(angle)*n*(gap+1)
        if(free(X,Y)){x=X;y=Y;break search}
      }
    }
    placed.push([x,y])
    btn.style.left=x+'px'
    btn.style.top=y+'px'
    const line='M'+u+' '+v+'L'+x+' '+y
    if(q.problem)conflicts+=line+'M'+u+' '+v+'m-2.5 0a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0 -5 0'
    else if(active||btn.classList.contains('paired'))selected+=line
    else lines+=line
  }
  const svg=layer.firstElementChild
  svg.children[0].setAttribute('d',lines)
  svg.children[1].setAttribute('d',selected)
  svg.querySelector('.joint-conflicts').setAttribute('d',conflicts)
  svg.querySelector('.joint-obstacle').setAttribute('d',obstacle)
  const target=svg.querySelector('.joint-target')
  if(target){
    target.setAttribute('visibility',marker?'visible':'hidden')
    if(marker){target.setAttribute('cx',marker[0]);target.setAttribute('cy',marker[1])}
  }
}

const clashNames={mortise:'Due mortase si incontrano',route:'La mortasa incontra la cava',mitre:'La mortasa raggiunge la costa a 45°'}
// Ogni conflitto ha il suo segnale: il fissaggio senza posto sul giunto,
// le mortase che si incontrano sul punto in cui si toccano.
function alertItems(model){
  const plan=model.connectors,whole=solid(model)
  const kits=plan?.missing.some(o=>o.ref&&!o.orphan)?jointChoices(plan,whole).filter(q=>q.problem&&(q.problem.stale||!model.issues?.some(s=>q.problem.detail?.endsWith(s)))):[]
  const clashes=model.conflictPins||(model.dominoConflicts||[]).map(o=>({kind:o.kind,part:o.part,point:(o.b||o.a).point}))
  return [...kits,...clashes.map((o,nth)=>({nth,point:o.point,pin:o.point.map((v,k)=>k===1?v+40:v),problem:{},kits:[],clash:clashNames[o.kind]+' su '+o.part}))]
}
// Che cosa c'è sul giunto, nelle parole del passo: connettori e tasselli.
export const pinCounts=(q,n=q.kits.length)=>[n?n+(n===1?' connettore':' connettori'):'',q.domino?q.domino.count+(q.domino.count===1?' tassello':' tasselli'):'']
// I bollini dei giunti che il passo aperto mette a schermo, con la stessa scelta di `draw`:
// la riga di aiuto ne parla solo se ci sono. Il modello non cambia dopo il calcolo.
const pinned=new WeakMap()
export function hasJointPins(model){
  if(!pinned.has(model))pinned.set(model,!!model.connectors?.opposites&&
    jointChoices(model.connectors,solid(model)).some(q=>!q.back&&!q.problem&&(q.kits.length||q.domino)))
  return pinned.get(model)
}
// Scelta di più giunti: finché c'è un `picker` i bollini dei giunti sono
// interruttori. Il clic aggiunge o toglie il giunto dalla scelta, senza aprirlo.
//   picker · {has(ref), toggle(ref)}
let picker=null
const painters=new Set()
export function pickJoints(next){
  picker=next
  for(const paint of painters)paint()
}
// Nel modello principale mostriamo solo i conflitti. Le posizioni sono
// quelle di Giunti 3D e seguono la camera anche a frontali chiusi.
export function jointAlerts(host){
  const layer=document.createElement('div')
  layer.className='joint-alerts'
  let last,items=[],shown=false,view=null
  function paint(){
    const on=!!picker&&shown
    layer.classList.toggle('joint-picking',on)
    for(const button of layer.querySelectorAll('button[data-joint]')){
      const q=button.dataset
      if(on){
        delete q.act
        button.setAttribute('aria-pressed',String(picker.has(q.joint)))
      }else{
        q.act='editJoints'
        button.removeAttribute('aria-pressed')
      }
    }
    // Le linee dei giunti scelti si ridisegnano subito, con l'inquadratura di prima.
    if(view&&items.length&&!layer.hidden)projectPins(layer,items,...view)
  }
  painters.add(paint)
  layer.addEventListener('click',e=>{
    const button=e.target.closest('button[data-joint]')
    if(button&&picker&&shown)picker.toggle(button.dataset.joint)
  })
  // Con il passo dei giunti aperto: un bollino per giunto, azzurro dove si
  // serra e arancio dove restano i soli tasselli. Altrimenti solo i conflitti.
  function draw(model,project,width,height,hide,all=false){
    if(last!==model||shown!==all){
      const plan=model.connectors
      last=model
      shown=all
      layer.remove()
      layer.classList.toggle('joint-preview',all)
      items=all&&plan?.opposites?[...jointChoices(plan,solid(model)).filter(q=>!q.back&&(q.problem||q.kits.length||q.domino)),...alertItems(model).filter(q=>q.clash)]:alertItems(model)
      if(items.length){
        layer.innerHTML=pinLines
        for(const q of items){
          const button=document.createElement('button'),n=q.kits.length
          button.type='button'
          // Il segnale apre lo stesso dettaglio della riga in «Da risolvere».
          button.dataset.act=q.problem?'showConflict':'editJoints'
          if(q.clash)button.dataset.nth=q.nth
          else if(q.problem)button.dataset.ref=q.ref
          else Object.assign(button.dataset,{edge:q.edge,face:q.face,kind:n?'clamp':'wood',joint:q.ref})
          button.textContent=q.problem?'!':n||q.domino.count
          button.title=q.clash||[q.edge+' ↔ '+q.face,...(q.problem?[q.problem.system,evidenceText(q.problem.diagnosis)||q.problem.detail||q.problem.reason]:
            pinCounts(q))].filter(Boolean).join(' · ')
          button.setAttribute('aria-label',(q.problem?'Mostra il conflitto · ':'Giunto ')+button.title)
          layer.append(button)
        }
        host.append(layer)
        view=null
        paint()
      }else layer.replaceChildren()
    }
    if(!items.length)return
    layer.hidden=!!hide
    view=[project,width,height]
    if(!hide)projectPins(layer,items,project,width,height)
  }
  return {draw,dispose:()=>{painters.delete(paint);layer.remove()}}
}
