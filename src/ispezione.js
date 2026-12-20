import {esc} from './shop-dati.js'
import {fmt} from './misure.js'

function choices(list,current){
  return list.map(([value,title])=>`<option value="${esc(value)}" ${value===current?'selected':''}>${esc(title)}</option>`).join('')
}

export function mountPanel(rows,flags,{act,iconAct}){
  const {install:a,mountKey:key,aperture:v=0}=flags
  const place=a.places.find(o=>o.key===key)
  const positions=a.places.map(c=>[c.key,c.label])
  const list=rows.map((r,i)=>[String(i),r.label+' · '+r.maker+' '+r.code+' · '+r.name])
  const n=positions.length
  const bores=place?place.holes:a.places.flatMap(o=>o.holes)
  const mobile=a.kind==='hinge'||a.kind==='guide'||(place?place.movable:a.places.some(q=>q.movable))
  const total=bores.length
  return `<div class="mt-top">
    <select id="mtArticle" title="${esc(a.name)}" aria-label="Ferramenta associata">${choices(list,String(rows.indexOf(a)))}</select>
    ${act('mountShop','Shop','diagonal','link')}
    ${iconAct('exitDetail','Chiudi vista ferramenta','close')}
    </div>
    <div class="mt-row">
      <select id="mtPlace" aria-label="Inquadra il montaggio">${choices([['','Mobile intero · '+n+(n===1?' posizione':' posizioni')],...positions],key)}</select>
      ${mobile?act('mountPlay',v?'Chiudi':'Apri','','outline')+
        '<input id="mtRange" aria-label="Apertura della ferramenta" type="range" min="0" max="100" value="'+v+'"><output id="mtRead" for="mtRange"></output>':''}
      ${bores.length?'<select id="mtDrawing" aria-label="Apri la tavola di una foratura">'+choices([['','Tavole'],...bores.map(h=>[h.id,h.part+' · '+h.label+' · '+h.id])],'')+'</select>':''}
    </div>
    <div class="mt-info">${total?total+(total===1?' foro · ':' fori · '):''}Forma indicativa${a.note?' · <b>'+esc(a.note)+'</b>':''}</div>`
}

export function readOpening(m,flags,value){
  const {install:a,mountKey:key}=flags
  if(!a)return value+'%'
  const place=a.places.find(o=>o.key===key)||a.places[0]
  if(a.kind==='hinge'){
    const door=m.parts.find(o=>o.id===place.part)
    return fmt(Math.round((door?.angle||90)*value)/100)+'°'
  }
  const guide=m.slides.find(o=>o.group===place.key)
  return guide?fmt(Math.round(guide.travel*value)/100)+' mm':value+'%'
}

// Gli stessi riferimenti H… della tavola restano agganciati alla faccia
// del pannello, anche quando il gruppo mobile ruota o trasla.
export function holeLabels(host,place){
  if(!place?.holes.length)return
  const layer=document.createElement('div')
  layer.className='mt-bores'
  const items=place.holes.map(h=>{
    const b=document.createElement('button')
    b.dataset.act='drawing'
    b.dataset.id=h.part
    b.dataset.hole=h.id
    b.textContent=h.id
    b.title='Tavola '+h.part+' · '+h.label+' · Ø '+fmt(h.d)+' × '+fmt(h.depth)+' mm'+(h.flare?' · svasatura 90° Ø '+fmt(h.flare):'')
    b.setAttribute('aria-label',h.id+' · '+b.title)
    layer.append(b)
    return {h,b}
  })
  host.append(layer)
  return {
    clear(){layer.remove()},
    draw(svg,project,width,limit,shown){
      layer.hidden=!shown
      if(!shown)return
      const used=[],lines=[]
      for(const {h,b} of items){
        const [x,y]=project(h)
        b.hidden=x<0||x>width||y<0||y>limit
        if(b.hidden)continue
        const sign=x<width/2?-1:1
        const dy=({case:-1,box:1,clip:1,hook:1})[h.kind]
        const deltas=dy?[[0,dy],[.8,dy],[-.8,dy],[0,-dy]]:[[sign,0],[sign,-.7],[sign,.7],[0,-1],[0,1]]
        const radius=width<520?39:65
        let at
        for(const [u,v] of deltas){
          const X=Math.min(width-28,Math.max(28,x+radius*u))
          const Y=Math.min(limit-15,Math.max(22,y+radius*v))
          if(Math.hypot(x-X,y-Y)<26||used.some(([a,b])=>Math.abs(X-a)<52&&Math.abs(Y-b)<30))continue
          at=[X,Y];break
        }
        b.hidden=!at
        if(at){
          used.push(at)
          b.style.transform=`translate(${at[0]}px,${at[1]}px) translate(-50%,-50%)`
          lines.push(`<path d="M${x} ${y} L${at.join(' ')}"/>`)
        }
        lines.push(`<circle cx="${x}" cy="${y}" r="3.5"/>`)
      }
      svg.innerHTML='<g class="mt-lines">'+lines.join('')+'</g>'
    }
  }
}
