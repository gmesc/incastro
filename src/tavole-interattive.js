import {sheetViews} from './insieme.js'
import {directEditor} from './quote3d.js'
import {dimensions,singleUnit,editContext} from './quote-modello.js'
import {esc} from './shop-dati.js'
import {fmt} from './misure.js'

export function openingFor(p,o){
  if(!o||p.family)return
  if(o.bay!=null)return o.bay
  if(o.role==='divider'||o.role==='shelf'&&!p.rows)return Number(o.id.slice(1).split('.')[0])-1
}

// Il disegno è una seconda vista dello stesso strumento del 3D. Una
// scelta di piano cambia la sezione a video, mai i pezzi del progetto.
export function sheetEditor(page,p,m,ui,api){
  const area=page.querySelector('.tq-sheet'),unit=singleUnit(p,m)
  const context=editContext({file:p,model:m,units:[unit]})
  let id='',bay=api.bay,mode,render
  const byId=new Map(m.parts.map(o=>[o.id,o]))
  const modes=new Map(m.parts.map(o=>[o.id,dimensions(unit,o.id)]))
  const outer=m.parts.find(o=>modes.get(o.id).some(d=>d.key==='w'))?.id
  const base=m.parts.find(o=>modes.get(o.id).some(d=>d.key==='base'))?.id
  const bar=document.createElement('div')
  bar.className='tq-dock'
  bar.innerHTML='<div class="tq-choice"><select aria-label="Pannello da modificare" data-tq-select>'+
    '<option value="">Scegli un pannello</option>'+m.parts.map(o=>'<option value="'+esc(o.id)+'">'+esc(o.id+' · '+o.name)+'</option>').join('')+
    '</select><div class="tq-actions" hidden>'+ui.act('showPart','Nel modello','box','link','title="Mostra il pannello nel modello"')+
    ui.act('drawing','Tavola pezzo','ruler','link','title="Apri la tavola del pannello"')+'</div></div>'+
    '<div class="tq-host"><span class="tq-guide"></span></div>'
  area.before(bar)
  const selector=bar.querySelector('select'),links=bar.querySelector('.tq-actions')
  const host=bar.querySelector('.tq-host'),help=host.querySelector('.tq-guide')
  const refresh=()=>render?.()
  const controller=directEditor(host,{preview(){},refresh,measure(fn){render=fn;refresh()}},{
    diagram:draw,dismiss:()=>choose(''),commit:api.update,notify:api.notify
  })
  function draw({q,model},d,ids=[]){
    mode=d
    for(const a of links.children){
      a.dataset.id=id
      a.dataset.quote=d?.key||''
    }
    const selected=new Set([...ids,id])
    area.innerHTML=sheetViews(q,model,ui,{bay,id,mode})
    for(const shape of area.querySelectorAll('[data-tq-part]')){
      const k=shape.dataset.tqPart
      shape.toggleAttribute('data-tq-selected',selected.has(k))
    }
    for(const shape of area.querySelectorAll('[data-tq-mode]')){
      const {key,part}=resolve(shape.dataset.tqMode)
      if(!part||!modes.get(part)?.some(o=>o.key===key)){shape.removeAttribute('data-tq-mode');continue}
      shape.toggleAttribute('data-tq-selected',key===d?.key&&(part===id||['w','h','d','base'].includes(key)))
    }
  }
  function resolve(token){
    const [key,...rest]=token.split('.')
    return {key,part:rest.length?rest.join('.'):key==='base'?base:outer}
  }
  function choose(part,key,focus=false){
    const o=byId.get(part)
    id=o?.id||''
    bay=openingFor(p,o)??bay
    selector.value=id
    links.hidden=!id
    api.select(id,bay)
    const editable=!!modes.get(id)?.length
    help.hidden=editable
    if(!editable){
      controller.hide()
      draw(unit)
      help.textContent=o?'Misure finite · '+[o.a,o.b,o.t].map(fmt).join(' × ')+' mm. Apri la tavola del pezzo per le lavorazioni.':
        'Seleziona un pannello o una quota sul disegno. La sezione passa per il pezzo scelto.'
    }else{
      controller.select(context,id,key)
      if(focus){
        const field=host.querySelector('[data-direct-value]')
        field.focus({preventScroll:true});field.select()
      }
    }
  }
  area.addEventListener('click',e=>{
    const dim=e.target.closest('[data-tq-mode]'),o=e.target.closest('[data-tq-part]')
    if(dim){
      const {part,key}=resolve(dim.dataset.tqMode)
      choose(part,key,true)
    }else if(o)choose(o.dataset.tqPart)
  })
  const highlight=k=>{
    for(const o of area.querySelectorAll('[data-tq-part]'))o.toggleAttribute('data-tq-hover',o.dataset.tqPart===k)
  }
  area.addEventListener('pointerover',e=>highlight(e.target.closest('[data-tq-part]')?.dataset.tqPart))
  area.addEventListener('pointerleave',()=>highlight())
  selector.addEventListener('change',()=>choose(selector.value))
  choose(api.id,api.key)
  return {selection:()=>({id,bay,mode:modes.get(id)?.find(d=>d.key===mode?.key)}),dispose:controller.dispose}
}
