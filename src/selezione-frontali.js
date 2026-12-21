import {bayTitle} from './struttura.js'
import {fmt} from './misure.js'
import {levelsOf} from './mobile.js'
import {spaceName,spaceBounds,zoneAt,zoneName} from './spazi.js'
import {allSpaces} from './gruppi-frontali.js'
import {changeCover,coverRows} from './frontali-cassetti.js'

// I numeri crescono dal basso come in tavola. La prima casella è
// fisicamente quella più in alto, nello stesso ordine del prospetto.
export function openingBoxes(b){
  return '<fieldset class="openingBoxes"><legend>Posizione dei frontali</legend>'+
    (b.n?'<label class="allBoxes"><input type="checkbox" data-all-spaces><b>Tutto il vano</b><span data-counter-spaces></span></label>':'')+
    '<div class="openingRows">'+allSpaces(b).reverse().map(j=>
      '<label><input type="checkbox" name="opening" value="'+j+'">'+
      '<span>'+spaceName(j,b.n)+'</span><small></small></label>').join('')+'</div></fieldset>'
}
export function refreshBoxes(form,q,i,selection,cleared=false){
  const b=q.bays[i],levels=levelsOf(q,b),all=form.querySelector('[data-all-spaces]')
  if(all){
    const n=form.querySelectorAll('.openingRows input').length
    all.checked=selection.length===n
    all.indeterminate=selection.length>0&&!all.checked
    form.querySelector('[data-counter-spaces]').textContent=selection.length+' su '+n
  }
  for(const box of form.querySelectorAll('.openingRows input')){
    const j=+box.value,z=zoneAt(b,j),label=box.closest('label')
    box.checked=selection.includes(j)
    if(q.rows)label.querySelector('span').textContent=bayTitle(q,i)
    if(cleared){
      label.querySelector('small').textContent='Ripiani rimossi'
      continue
    }
    const {low,high}=spaceBounds(q,levels,j,j,i)
    const name=z?.last>z?.first?(z.doors===2?'Coppia unica':'Anta unica'):zoneName(z)
    label.querySelector('small').textContent=name+' · H '+fmt(high-low)+' mm'
  }
}
const diagram=(whole,drawer,pair=false)=>{
  const divider=(!whole?'<path d="M2 16H26"/>':'')+(pair?'<path d="M14 1V31"/>':'')
  const grip=drawer?'M10 24h8'+(whole?'':'M10 8h8'):pair?'M10 6v4m8-4v4'+(whole?'':'M10 22v4m8-4v4'):'M21 6v4'+(whole?'':'M21 22v4')
  return '<svg aria-hidden="true" viewBox="0 0 28 32" width="26" height="30" fill="none" stroke="currentColor" stroke-width="1.6">'+
    '<rect x="2" y="1" width="24" height="30" rx="1.5"/>'+divider+(whole?'<path stroke-dasharray="3 2" opacity=".45" d="M2 16H26"/>':'')+
    '<path d="'+grip+'" stroke-linecap="round" stroke-width="2.2"/></svg>'
}
export function distribution(drawers=false){
  const key=drawers?'cover':'layout'
  return '<fieldset class="frontGrouping" data-plan="'+key+'"><legend>'+(drawers?'Frontali dei cassetti':'Spazi contigui')+
    '</legend><div>'+['separate','joined'].map(k=>'<label><input type="radio" name="'+key+'" value="'+k+'"><span></span></label>').join('')+
    '</div></fieldset>'
}
export function showDistribution(form,key,value,isDouble=false,many=false){
  const drawer=key==='cover',holder=form.querySelector('[data-plan="'+key+'"]')
  for(const radio of holder.querySelectorAll('input')){
    const single=radio.value==='joined'
    radio.checked=radio.value===value
    const label=drawer?(single?'Frontale alto':'Separati'):isDouble?(single?(many?'Coppia per gruppo':'Coppia unica'):'Coppie separate'):
      single?(many?'Anta per gruppo':'Anta unica'):'Ante separate'
    const text=radio.nextElementSibling
    if(text.textContent!==label)text.innerHTML=diagram(single,drawer,isDouble)+label
  }
}

// Più frontali alti possono convivere nella stessa pila se gli intervalli
// non si sovrappongono. I numeri includono il cassetto portante.
export function stackControls(count,covers){
  if(!covers.length||count<2)return ''
  const select=(key,title,k,opts)=>'<label>'+title+'<select data-cover-'+key+'="'+k+'">'+
    opts.map(([n,t,sel])=>'<option value="'+n+'"'+(sel?' selected':'')+'>'+t+'</option>').join('')+'</select></label>'
  const rows=covers.map(([first,last],k)=>{
    const start=k?covers[k-1][1]+1:0,stop=covers[k+1]?.[0]??count
    const options=(n,offset,which)=>Array.from({length:n},(_,i)=>{
      const j=i+offset
      return [j+1,(j+1)+(j===0?' · più basso':j===count-1?' · più alto':''),j===which]
    })
    return '<div class="coverRow">'+select('start','Dal cassetto',k,options(stop-start-1,start,first))+
      select('end','Fino al cassetto',k,options(stop-first-1,first+1,last))+
      (covers.length>1?'<button type="button" data-drop-cover="'+k+'" aria-label="Separa i cassetti dal '+(first+1)+' al '+(last+1)+'">−</button>':'')+'</div>'
  }).join('')
  const next=freePair(count,covers)
  const [first,last]=covers[0]
  return rows+'<p>'+(covers.length===1?'Il '+(first+1)+'° porta il frontale. Aprilo prima '+
    (last-first===1?'dell’interno.':'dei '+(last-first)+' interni.'):'Estrai prima il cassetto più basso di ogni gruppo, poi gli interni.')+'</p>'+
    (next!=null?'<button type="button" class="link" data-add-cover>+ Altro frontale alto</button>':'')
}
function freePair(count,covers){
  const available=coverRows(count,covers).filter(([lo,hi])=>lo===hi).map(r=>r[0])
  return available.find(i=>available.includes(i+1))
}
export function editStack(count,covers,target){
  const {coverStart,coverEnd,addCover,dropCover}=target.dataset
  if(addCover!==undefined)return changeCover(count,covers,freePair(count,covers),2)
  if(dropCover!==undefined)return covers.filter((_,i)=>i!==Number(dropCover))
  const k=Number(coverStart??coverEnd)
  const [first,last]=covers[k]
  const next=coverStart!==undefined?+target.value-1:first
  const top=coverEnd!==undefined?+target.value-1:Math.max(last,next+1)
  return changeCover(count,covers.filter((_,i)=>i!==k),next,top-next+1)
}

export function drawerMotion(drawers,selected='',kitchen=false){
  if(!drawers.some(d=>d.coveredBy))return ''
  const id=kitchen?'kDrawerMotion':'hwDrawerMotion'
  return '<select id="'+id+'" aria-label="Prova l’apertura"><option value="">Tutti i frontali esterni</option>'+
    drawers.map(d=>{
      const name=d.coveredBy?'Interno dietro al '+(d.ownerIndex+1)+'°':d.coverCount?'Frontale alto':'Indipendente'
      return '<option value="'+d.face+'"'+(d.face===selected||d.code===selected?' selected':'')+'>'+(d.index+1)+'° · '+name+' · '+d.face+'</option>'
    }).join('')+'</select>'
}
