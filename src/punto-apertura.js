import {openerOptions} from './aperture.js'
import {worldId} from './quote-modello.js'

// Il riscontro è solidale all'anta. La proiezione usa la stessa matrice
// delle cerniere anche durante la rotazione e sui moduli posteriori.
export function pressurePoint(frame,unit,pose){
  const id=worldId(unit,pose.target),o=frame.model.parts.find(v=>v.id===id)
  if(!o)return
  const [x,y,z]=o.xyz,[w,,t]=o.size
  return frame.point([x+(o.turned?w-pose.dx:pose.dx),y+pose.dy,z+(o.turned?0:t)],id)
}
export function pressureControl(layer,api,viewer,guides,panel,arrow,chip){
  const mark=layer.querySelector('[data-direct=push]'),configure=layer.querySelector('[data-direct=configure]')
  const group=configure.parentElement
  let pick=null,fallback=false
  function dock(inCard){
    const target=inCard?group:layer
    if(mark.parentElement===target)return
    const focused=document.activeElement===mark
    target.append(mark)
    if(focused)mark.focus({preventScroll:true})
  }
  function select(unit,o){
    pick=null;fallback=false
    if(o?.role==='door'&&!o.drive&&!o.slide&&api.opening){
      const pose=unit.model.openers?.find(r=>r.target===o.id)
      pick={unit,pose,id:o.id}
      const name=pose?openerOptions[pose.product]:'Apertura a pressione'
      configure.textContent=name
      configure.title=pose?'Modifica posa · '+name:'Scegli un’apertura senza maniglia'
    }
    toggle(false)
  }
  function toggle(enabled){
    group.hidden=configure.hidden=!enabled||!pick
    mark.hidden=true
  }
  configure.onclick=()=>{if(pick)api.opening({index:pick.unit.index,target:pick.id})}
  mark.onclick=()=>{
    if(!pick?.pose)return
    const id=worldId(pick.unit,pick.id)
    api.press(id,api.extended(id)?0:100)
  }
  // Il punto sul disegno e il pulsante hanno la stessa azione. Sul
  // telefono il pulsante resta nella scheda anche ad anta aperta.
  guides.addEventListener('click',e=>{
    if(e.target.classList.contains('dq-press-hit'))mark.click()
  })
  function prepare(frame){
    if(configure.hidden||!pick?.pose||!api.press||!viewer.opening)return
    const pos=pressurePoint(frame,pick.unit,pick.pose)
    const visible=pos&&pos[0]>=0&&pos[1]>=0&&pos[0]<=frame.width&&pos[1]<=frame.height
    const id=worldId(pick.unit,pick.id)
    const on=api.extended(id),name=on?'Richiudi':'Premi'
    const title=(on?'Richiudi ':'Premi per aprire ')+id+' · '+openerOptions[pick.pose.product]
    if(mark.title!==title){
      mark.textContent=name;mark.setAttribute('aria-pressed',String(on))
      mark.title=mark.ariaLabel=title
    }
    mark.hidden=false
    dock(!panel.hidden&&(!visible||frame.width<610||frame.height<425||fallback))
    if(visible)return pos
    if(panel.hidden)mark.hidden=true
  }
  function draw(frame,pos){
    if(!pos)return
    const [x,y]=pos
    guides.insertAdjacentHTML('beforeend','<circle class="dq-press-dot" cx="'+x+'" cy="'+y+'" r="7"/>'+
      '<circle class="dq-press-hit" cx="'+x+'" cy="'+y+'" r="19"/>')
    if(mark.parentElement===group)return
    const blocked=(xx,yy)=>{
      for(const node of [arrow,chip,panel]){
        if(node.hidden)continue
        const w=node.offsetWidth,h=node.offsetHeight,left=node.offsetLeft-(node===panel?0:w/2),top=node.offsetTop-(node===panel?0:h/2)
        if(xx>left-46&&xx<left+w+46&&yy>top-24&&yy<top+h+24)return true
      }
      return false
    }
    const right=x>frame.width/2?1:-1
    const choices=[[55*right,0],[0,-46],[0,46],[-55*right,0],[58*right,-48],[58*right,48],[-58*right,50],[-58*right,-50]]
    const place=choices.map(([dx,dy])=>[x+dx,y+dy]).find(([xx,yy])=>xx>45&&xx<frame.width-45&&yy>56&&yy<frame.height-60&&!blocked(xx,yy))
    if(!place){
      if(panel.hidden)mark.hidden=true
      else{fallback=true;dock(true);viewer.refresh()}
      return
    }
    const [cx,cy]=place
    mark.style.left=cx+'px';mark.style.top=cy+'px'
    guides.insertAdjacentHTML('afterbegin','<path class="dq-press-line" d="M'+pos+' L'+place+'"/>')
  }
  return {toggle,select,prepare,draw}
}
